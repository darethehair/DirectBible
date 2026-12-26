#!/usr/bin/env python3
"""Exact-input editorial audit reuse and bounded, independent viewport workers.

Publication and manual workflows must always execute both workers. Ordinary
workflows may reuse a successful exact fingerprint; no partial matches.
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

def fingerprint(root, manifest=False):
    from playwright.sync_api import sync_playwright
    digest = hashlib.sha256()
    files = {}

    def add(label, data):
        digest.update(label.encode('utf-8') + b'\0')
        digest.update(hashlib.sha256(data).digest())

    def file(label, path):
        with path.open('rb') as stream:
            digest.update(label.encode('utf-8') + b'\0')
            value = hashlib.file_digest(stream, 'sha256').digest()
            digest.update(value)
            files[label] = value.hex()

    for edition in ('nt', 'ot'):
        directory = root / edition
        if not directory.is_dir():
            raise ValueError(f'Missing native reader: {directory}')
        for p in sorted(directory.rglob('*')):
            if p.is_file():
                file(p.relative_to(root).as_posix(), p)

    for name in ('editorial-browser.py', 'editorial-verification.py',
                 'ci-http.py', 'ci-http.sh', 'nt-reviewed-fallbacks.json',
                 'nt-reviewed-literal-spans.json', 'nt-variant-spillover-edits.json',
                 'nt-lexical-followup.json', 'nt-recorded-text-followup.json', 'nt-held-wording-notes.json', 'mt-audio-repair-exact.json', 'swete-interrogative-exact.json'):
        file('test/' + name, HERE / name)

    # Hosted runner identity is not a software compatibility property.
    # Retain OS userspace, architecture, Python, dependency and browser checks.
    os_release = platform.freedesktop_os_release()
    environment = {
        'python': sys.version,
        'platform': json.dumps({
            'system': platform.system(),
            'distribution': os_release.get('ID'),
            'version': os_release.get('VERSION_ID'),
            'architecture': platform.machine(),
            'libc': platform.libc_ver(),
        }, sort_keys=True),
    }
    for package in ('playwright', 'greenlet', 'pyee'):
        environment[package] = importlib.metadata.version(package)
    print('Editorial fingerprint environment: ' + json.dumps(environment, sort_keys=True), file=sys.stderr)
    for label, value in environment.items():
        add(label, value.encode())
    with sync_playwright() as w:
        executable = Path(os.environ.get('CHROMIUM') or w.chromium.executable_path)
        file('chromium', executable.resolve(strict=True))
        # The default launch may use the separately bundled headless shell.
        browser_dir = executable.parent.parent.parent
        for shell in sorted(browser_dir.glob('chromium_headless_shell-*/**/chrome-headless-shell')):
            if shell.is_file():
                file('headless/' + shell.relative_to(browser_dir).as_posix(), shell)
    return files if manifest else digest.hexdigest()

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
    elif command == 'fingerprint-files' and len(args) == 1:
        print(json.dumps(fingerprint(Path(args[0]), manifest=True), sort_keys=True))
    elif command == 'check' and len(args) == 2:
        sys.exit(0 if check(Path(args[0]), args[1]) else 1)
    elif command == 'run' and len(args) == 2:
        run(Path(args[0]), args[1])
    else:
        raise SystemExit('Usage: editorial-verification.py fingerprint ROOT | check MARKER DIGEST | run MARKER DIGEST')
