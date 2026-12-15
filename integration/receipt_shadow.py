"""Produce/read exact cold evidence in shadow; never control the current audit."""
import base64
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import re
import shutil
import sys

import editorial_receipt as proof
import receipt_transport as transport

HERE=Path(__file__).resolve().parent
RECEIPT_FINGERPRINT_VERSION='directbible-cold-shadow-fingerprint-v2'


def stable_playwright_record(record, launcher, interpreter):
    """Canonicalize only pip's verified run-local Python shebang."""
    row = rb'(?m)^\.\./\.\./\.\./bin/playwright,sha256=([A-Za-z0-9_-]{43}),([1-9][0-9]{0,5})(\r?\n|$)'
    matches = list(re.finditer(row, record))
    if len(matches) != 1 or record.count(b'../../../bin/playwright,') != 1:
        raise ValueError('unexpected Playwright launcher inventory')
    def entry(data):
        return (base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b'='),
                str(len(data)).encode('ascii'))
    match = matches[0]
    prefix = b'#!' + os.fsencode(interpreter) + b'\n'
    if not launcher.startswith(prefix) or entry(launcher) != match.group(1, 2):
        raise ValueError('unverified Playwright launcher')
    digest, size = entry(b'#!<verified-venv-python>\n' + launcher[len(prefix):])
    return (record[:match.start(1)] + digest + b',' + size + record[match.end(2):])

def fingerprint(root, legacy, *, diagnostics=False):
    from playwright.sync_api import sync_playwright
    if not re.fullmatch('[0-9a-f]{64}',legacy):
        raise ValueError('invalid legacy audit digest')
    h=hashlib.sha256()
    sections={}
    def add(label, digest):
        record=label.encode()+b'\0'+digest
        h.update(record)
        group=label.split('/',1)[0] if '/' in label else 'control'
        sections.setdefault(group,hashlib.sha256()).update(record)
    def data(label,value):
        add(label,hashlib.sha256(value).digest())
    def file(label,p):
        if p.is_symlink() or not p.is_file():
            raise ValueError('missing or symlinked fingerprint input')
        with p.open('rb') as f:
            add(label,hashlib.file_digest(f,'sha256').digest())
    def tree(prefix,root):
        if not root.is_dir() or root.is_symlink():
            raise ValueError('invalid fingerprint directory')
        for p in sorted(root.rglob('*')):
            if p.is_symlink():
                raise ValueError('symlinked tree input')
            if p.is_file():
                file(prefix+p.relative_to(root).as_posix(),p)
    data('schema',RECEIPT_FINGERPRINT_VERSION.encode())
    data('legacy',legacy.encode())
    tree('staged/',root)
    for name in ('editorial-browser.py','editorial-verification.py','editorial_receipt.py',
                 'receipt_transport.py','receipt_shadow.py','ci-http.py','ci-http.sh'):
        file('integration/'+name,HERE/name)
    file('workflow',HERE.parent/proof.WORKFLOW_PATH)
    # Server launch uses system python3; editorial browser uses its independent venv.
    for label, exe in [('launcher/python3',shutil.which('python3')),('audit/python',sys.executable)]:
        file(label,Path(exe).resolve(strict=True))
    data('platform',platform.platform().encode())
    for key in ('RUNNER_NAME','RUNNER_OS','RUNNER_ARCH','LANG','LC_ALL','TZ','CHROMIUM',
                'PLAYWRIGHT_BROWSERS_PATH','PLAYWRIGHT_NODEJS_PATH','FONTCONFIG_FILE',
                'FONTCONFIG_PATH','LD_LIBRARY_PATH','DISPLAY','WAYLAND_DISPLAY'):
        data('environment/'+key,os.environ.get(key,'').encode())
    for name in ('/etc/os-release','/var/lib/dpkg/status'):
        file('host/'+name,Path(name).resolve(strict=True))
    for package in ('playwright','pyee','greenlet','typing_extensions'):
        dist=importlib.metadata.distribution(package)
        data('package/'+package,dist.version.encode())
        if not dist.files:
            raise ValueError('unrecorded dependency files')
        normalized_record=False
        for rel in sorted(dist.files):
            if '..' in rel.parts or rel.suffix in ('.pyc','.pyo'):
                continue
            label='distribution/'+package+'/'+rel.as_posix()
            installed=Path(dist.locate_file(rel))
            if package=='playwright' and len(rel.parts)==2 and rel.name=='RECORD' and rel.parts[0].startswith('playwright-') and rel.parts[0].endswith('.dist-info'):
                launcher=Path(dist.locate_file('../../../bin/playwright'))
                if (normalized_record or installed.is_symlink() or launcher.is_symlink()
                        or not installed.is_file() or not launcher.is_file()
                        or installed.stat().st_size>1_048_576 or launcher.stat().st_size>65_536):
                    raise ValueError('invalid Playwright launcher or inventory file')
                data(label,stable_playwright_record(installed.read_bytes(),launcher.read_bytes(),sys.executable))
                normalized_record=True
            else:
                file(label,installed)
        if package=='playwright' and not normalized_record:
            raise ValueError('unrecorded Playwright launcher inventory')
    if os.environ.get('CHROMIUM') or os.environ.get('PLAYWRIGHT_NODEJS_PATH'):
        raise ValueError('unsupported executable override in proof')
    with sync_playwright() as api:
        chrome=Path(api.chromium.executable_path)
        browser_home=chrome.parent.parent
        tree('chromium/',browser_home)
        shells=sorted(browser_home.parent.glob('chromium_headless_shell-*'))
        if not shells:
            raise ValueError('unrecorded headless browser bundle')
        for folder in shells:
            tree('headless/'+folder.name+'/',folder)
    if diagnostics:
        return {**{key:value.hexdigest() for key,value in sorted(sections.items())},'overall':h.hexdigest()}
    return h.hexdigest()

def context(digest,scope,forced):
    repo_id=int(os.environ.get('GITHUB_REPOSITORY_ID','0'))
    if os.environ.get('GITHUB_REPOSITORY','').casefold()!=transport.REPO.casefold() or repo_id!=transport.REPOSITORY_ID:
        raise ValueError('unexpected repository')
    return dict(repository_id=repo_id,workflow_id=transport.WORKFLOW_ID,
                run_id=int(os.environ.get('GITHUB_RUN_ID','0')),
                sha=os.environ.get('GITHUB_SHA',''),
                workflow_sha=os.environ.get('GITHUB_WORKFLOW_SHA',''),
                ref=os.environ.get('GITHUB_REF',''),event=os.environ.get('GITHUB_EVENT_NAME',''),
                forced_cold=forced!='false',scope=scope,digest=digest)

def emit(ctx, marker, legacy_digest, dest):
    if (ctx['scope']!='full' or ctx['event']!='push' or ctx['forced_cold'] is not False
            or not re.fullmatch(r'refs/heads/dot/[a-z0-9][a-z0-9/-]*', ctx['ref'])
            or ctx['sha']!=ctx['workflow_sha'] or not re.fullmatch('[0-9a-f]{40}',ctx['sha'])
            or not all(re.fullmatch('[0-9a-f]{64}',d) for d in (ctx['digest'],legacy_digest))
            or os.environ.get('GITHUB_JOB')!=proof.JOB_KEY):
        return False
    with marker.open('rb') as f:
        raw=f.read(4097)
    if len(raw)>4096:
        return False
    passed=json.loads(raw.decode('utf-8'),object_pairs_hook=proof.duplicate_free)
    if (passed!={'schema':1,'digest':legacy_digest,'passed_widths':proof.WIDTHS}
            or any(type(w) is not int for w in passed['passed_widths'])):
        return False
    attempt=int(os.environ.get('GITHUB_RUN_ATTEMPT','0'))
    proof.artifact_name(ctx['run_id'],attempt)
    record=dict(schema=proof.SCHEMA,execution='cold-full',repository_id=ctx['repository_id'],
                workflow_id=ctx['workflow_id'],sha=ctx['sha'],workflow_sha=ctx['workflow_sha'],
                run_id=ctx['run_id'],attempt=attempt,job_key=proof.JOB_KEY,digest=ctx['digest'],widths=proof.WIDTHS)
    dest.parent.mkdir(parents=True,exist_ok=False)
    with dest.open('x',encoding='utf-8') as f:
        json.dump(record,f,sort_keys=True)
        f.write('\n')
    return True

def cli(argv):
    command=argv[0]
    if command=='fingerprint' and len(argv)==3:
        print(fingerprint(Path(argv[1]),argv[2]))
    elif command=='fingerprint-sections' and len(argv)==3:
        print(json.dumps(fingerprint(Path(argv[1]),argv[2],diagnostics=True),sort_keys=True))
    elif command=='lookup' and len(argv)==4:
        try:
            ctx=context(*argv[1:])
        except ValueError:
            print('Receipt shadow: unsupported consumer context; normal editorial gate unchanged.')
            return
        try:
            actions=transport.Actions(os.environ.get('ACTIONS_READ_TOKEN',''))
        except ValueError:
            print('Receipt shadow: missing or invalid Actions bearer header; normal editorial gate unchanged.')
            return
        result=actions.find(ctx)
        if result is None:
            print('Receipt shadow: no verified exact pass; normal editorial gate unchanged.')
        else:
            print('Receipt shadow: exact cold pass verified from run '
                  f'{result["run_id"]}, attempt {result["attempt"]}; normal editorial gate unchanged.')
    elif command=='emit' and len(argv)==7:
        digest,scope,forced,marker,legacy,dest=argv[1:]
        if not emit(context(digest,scope,forced),Path(marker),legacy,Path(dest)):
            raise ValueError('not a cold receipt producer')
    else:
        raise ValueError('invalid receipt shadow command')

if __name__=='__main__':
    try:
        cli(sys.argv[1:])
    except (ImportError, IndexError, KeyError, OSError, RuntimeError, TypeError, ValueError):
        print('Receipt shadow: unsupported or unavailable exact evidence.',file=sys.stderr)
        sys.exit(1)
