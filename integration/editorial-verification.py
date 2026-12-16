#!/usr/bin/env python3
"""Exact-input editorial audit reuse and bounded, independent viewport workers.

Full workflows may reuse a successful exact fingerprint unless explicitly
forced cold; no partial matches.
"""
import hashlib
import importlib.metadata
import json
import os
import platform
from pathlib import Path
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
WIDTHS = (1280, 390)
SCHEMA = 1

def runner_identity():
    # Only normalize disposable GitHub-hosted machines with a known image.
    # Unknown environments retain the original machine-specific identity.
    image = os.environ.get('ImageOS', '')
    version = os.environ.get('ImageVersion', '')
    if (os.environ.get('GITHUB_ACTIONS') == 'true'
            and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
            and image and version):
        return json.dumps(['github-hosted', image, version, os.environ.get('RUNNER_OS', ''),
                           os.environ.get('RUNNER_ARCH', '')]).encode()
    return json.dumps(['machine', os.environ.get('RUNNER_NAME', ''), platform.node()]).encode()


def fingerprint(root, *, diagnostics=False):
    from playwright.sync_api import sync_playwright
    digest = hashlib.sha256()
    sections = {}

    def record(label, value):
        row = label.encode('utf-8') + b'\0' + value
        digest.update(row)
        group = label.split('/', 1)[0] if '/' in label else 'environment'
        sections.setdefault(group, hashlib.sha256()).update(row)

    def add(label, data):
        record(label, hashlib.sha256(data).digest())

    def file(label, path):
        with path.open('rb') as stream:
            record(label, hashlib.file_digest(stream, 'sha256').digest())

    for edition in ('nt', 'ot'):
        directory = root / edition
        if not directory.is_dir():
            raise ValueError(f'Missing native reader: {directory}')
        for p in sorted(directory.rglob('*')):
            if p.is_file():
                file(p.relative_to(root).as_posix(), p)

    for name in ('editorial-browser.py', 'editorial-verification.py',
                 'ci-http.py', 'ci-http.sh', 'nt-reviewed-fallbacks.json',
                 'nt-reviewed-literal-spans.json', 'nt-variant-spillover-edits.json'):
        file('test/' + name, HERE / name)

    add('python', sys.version.encode())
    add('platform', platform.platform().encode())
    add('runner', runner_identity())
    for package in ('playwright', 'greenlet', 'pyee'):
        add(package, importlib.metadata.version(package).encode())
    with sync_playwright() as w:
        executable = Path(os.environ.get('CHROMIUM') or w.chromium.executable_path)
        file('chromium', executable.resolve(strict=True))
        # The default launch may use the separately bundled headless shell.
        browser_dir = executable.parent.parent.parent
        for shell in sorted(browser_dir.glob('chromium_headless_shell-*/**/chrome-headless-shell')):
            if shell.is_file():
                file('headless/' + shell.relative_to(browser_dir).as_posix(), shell)
    if diagnostics:
        return {**{k: v.hexdigest() for k, v in sorted(sections.items())}, 'overall': digest.hexdigest()}
    return digest.hexdigest()

def expected(digest):
    return {'schema': SCHEMA, 'digest': digest, 'passed_widths': list(WIDTHS)}

def check(marker, digest):
    try:
        return json.loads(marker.read_text()) == expected(digest)
    except (OSError, ValueError):
        return False

def run(marker, digest):
    marker.unlink(missing_ok=True)
    workers = {}
    started = time.monotonic()
    try:
        for width in WIDTHS:
            env = dict(os.environ, DIRECTBIBLE_EDITORIAL_WIDTH=str(width))
            workers[width] = subprocess.Popen(
                [sys.executable, '-u', str(HERE / 'editorial-browser.py')],
                env=env, start_new_session=True)
        while workers:
            for width, proc in list(workers.items()):
                code = proc.poll()
                if code is None:
                    continue
                print(f'Editorial viewport {width}: exit={code}, elapsed={time.monotonic()-started:.1f}s', flush=True)
                del workers[width]
                if code:
                    raise RuntimeError(f'Editorial viewport {width} failed with exit {code}')
            if workers:
                time.sleep(.2)
    finally:
        # Stop the entire browser process group on failure, not just Python.
        import signal
        for proc in workers.values():
            try:
                os.killpg(proc.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
        for proc in workers.values():
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGKILL)
                proc.wait()
    marker.parent.mkdir(parents=True, exist_ok=True)
    tmp = marker.with_suffix('.tmp')
    tmp.write_text(json.dumps(expected(digest)) + '\n')
    tmp.replace(marker)
    print(f'Both editorial viewports passed in {time.monotonic()-started:.1f}s', flush=True)

if __name__ == '__main__':
    command, *args = sys.argv[1:]
    if command == 'fingerprint' and len(args) == 1:
        print(fingerprint(Path(args[0])))
    elif command == 'fingerprint-sections' and len(args) == 1:
        print(json.dumps(fingerprint(Path(args[0]), diagnostics=True), sort_keys=True))
    elif command == 'check' and len(args) == 2:
        sys.exit(0 if check(Path(args[0]), args[1]) else 1)
    elif command == 'run' and len(args) == 2:
        run(Path(args[0]), args[1])
    else:
        raise SystemExit('Usage: editorial-verification.py fingerprint ROOT | fingerprint-sections ROOT | check MARKER DIGEST | run MARKER DIGEST')
