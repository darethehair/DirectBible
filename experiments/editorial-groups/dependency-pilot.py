#!/usr/bin/env python3
"""Experimental dependency/receipt gate. No production or cross-run authorization."""
import concurrent.futures
import copy
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import time
from urllib.parse import unquote,urlsplit
import pilot
import importlib.util

spec=importlib.util.spec_from_file_location('book_pilot',pilot.HERE/'book-pilot.py')
book=importlib.util.module_from_spec(spec)
spec.loader.exec_module(book)
ROOT=Path('integrated').resolve()
INDEX='ot/corpus/index.json'
BOOKS={'deuteronomy':'Deut','psalms-119-123':'Ps'}
SCHEMA=1

def canonical(x):
    return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()

def sha(b): return hashlib.sha256(b).hexdigest()

def filehash(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()

def parts(idx):
    if idx['format']!=1 or not isinstance(idx['navigation'],list) or set(idx['parts'])!={'verses','correspondence'}:
        raise ValueError('Unknown index structure')
    found={}
    for part in idx['parts']['verses']:
        if set(part)!={'book','count','file'} or not re.fullmatch(r'verses-[0-9a-f]{64}\.json\.gz',part['file']) or not re.fullmatch(r'[A-Za-z0-9]+',part['book']) or type(part['count']) is not int or part['count']<1:
            raise ValueError('Unknown part structure')
        path='ot/corpus/'+part['file']
        if path in found: raise ValueError('Duplicate part')
        found[path]=part['book']
    return found

def runtime():
    from playwright.sync_api import sync_playwright
    result={'python':sys.version,'platform':platform.platform(),'runner':os.environ.get('RUNNER_NAME',''),
            'packages':{n:importlib.metadata.version(n) for n in ('playwright','pyee','greenlet')},
            'launch':{'CHROMIUM':os.environ.get('CHROMIUM',''),'service_workers':'block','cache':'disabled-by-route'}}
    with sync_playwright() as p:
        exe=Path(os.environ.get('CHROMIUM') or p.chromium.executable_path).resolve(strict=True)
        # Conservatively include the entire installed browser bundle, not only the executable.
        base=exe.parent.parent.parent
        result['browser']={f.relative_to(base).as_posix():filehash(f) for f in sorted(base.rglob('*')) if f.is_file()}
    return result

def snapshot():
    idx=json.loads((ROOT/INDEX).read_text())
    files={f.relative_to(ROOT).as_posix():filehash(f) for f in sorted(ROOT.rglob('*')) if f.is_file()}
    if not set(parts(idx))<=files.keys(): raise ValueError('Missing indexed verse part')
    tests={}
    for directory in (pilot.HERE,pilot.SOURCE.parent):
        for f in sorted(directory.iterdir()):
            if f.is_file() and f.suffix in ('.py','.json','.sh','.mjs','.html'):
                tests[str(f.relative_to(pilot.ROOT))]=filehash(f)
    tests['.github/workflows/editorial-group-pilot.yml']=filehash(pilot.ROOT/'.github/workflows/editorial-group-pilot.yml')
    return idx,files,tests,runtime()

def manifest(group,snap):
    idx,files,tests,env=snap
    mapping=parts(idx)
    if not set(mapping)<=files.keys(): raise ValueError('Missing indexed part')
    wanted=BOOKS[group]
    unrelated={p for p,b in mapping.items() if b!=wanted}
    normalized=copy.deepcopy(idx)
    # The real index is still served. Its unrelated content-address names alone
    # are abstracted; all other metadata, ordering, counts and navigation remain.
    for entry in normalized['parts']['verses']:
        if entry['book']!=wanted: entry['file']='UNRELATED_VERSE_CONTENT'
    dep={p:d for p,d in files.items() if p not in unrelated and p!=INDEX}
    dep[INDEX]=sha(canonical(normalized))
    return {'schema':SCHEMA,'group':group,'book':wanted,'files':dep,'tests':tests,'runtime':env},unrelated

def receipt(group,digest):
    return {'schema':SCHEMA,'mode':'shadow-same-run-only','group':group,'digest':digest,
            'run':os.environ['GITHUB_RUN_ID'],'attempt':os.environ['GITHUB_RUN_ATTEMPT'],
            'passed_widths':[1280,390]}

def reusable(r,group,digest,force=False):
    return not force and r==receipt(group,digest)

def worker(group,width,out,allowed):
    os.environ['DIRECTBIBLE_EDITORIAL_WIDTH']=str(width)
    origin=urlsplit(os.environ['DIRECTBIBLE_URL'])
    allow=set(json.loads(allowed.read_text()))
    violations=[]; reads=set()
    def route(rt):
        req=rt.request; u=urlsplit(req.url)
        path=unquote(u.path).lstrip('/')
        if path.endswith('/'): path+='index.html'
        if (u.scheme,u.netloc)!=(origin.scheme,origin.netloc) or req.method!='GET' or path not in allow:
            violations.append([req.method,u.path,u.query,u.netloc])
            rt.abort()
            return
        reads.add((path,u.query))
        rt.continue_()
    installed=[]
    def setup(p):
        p.route('**/*',route)
        installed.append(True)
    code=pilot.program('lxx',book.source(),selected=True,dependency=True)
    ns={'__name__':'__main__','__file__':str(pilot.SOURCE),
        '_dependency_setup':setup,'_pilot_select':lambda r:r.startswith(book.GROUPS[group])}
    try: exec(code,ns)
    finally:
        out.write_text(json.dumps({'reads':sorted(reads),'violations':violations},indent=2)+'\\n')
    if not installed or violations or not reads:
        raise AssertionError(f'Unknown or missing dependency: {violations[:8]}')

def cold(group,width,out,expected,allowed):
    path=out/f'{group}-{width}.log'
    with path.open('w') as f:
        p=subprocess.run([sys.executable,'-u',str(Path(__file__).resolve()),'worker',group,str(width),str(out/f'{group}-{width}-reads.json'),str(allowed)],stdout=f,stderr=subprocess.STDOUT,timeout=900)
    raw=path.read_text()
    obs=[m[2] for line in raw.splitlines() if (m:=pilot.OBS.fullmatch(line.strip())) and int(m[1])==width]
    if p.returncode or obs!=expected:
        raise RuntimeError(f'{group}-{width}: {len(obs)}/{len(expected)}; {raw[-5000:]}')
    print(f'{group}-{width}: {len(obs)} matching observations under enforced dependency allowlist',flush=True)

def main(out):
    out.mkdir(parents=True,exist_ok=True)
    started=time.monotonic()
    snap=snapshot()
    idx,files,tests,env=snap
    baseline=json.loads((pilot.HERE/'baseline.json').read_text())['groups']['lxx']
    manifests={}
    for group in BOOKS:
        m,excluded=manifest(group,snap)
        digest=sha(canonical(m))
        expected=[x for x in baseline if x.startswith(book.GROUPS[group])]
        allowed=out/f'{group}-allowed.json'
        allowed.write_text(json.dumps(sorted(set(files)-excluded))+'\n')
        (out/f'{group}-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(lambda width:cold(group,width,out,expected,allowed),pilot.WIDTHS))
        r=receipt(group,digest)
        (out/f'{group}-receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        assert reusable(r,group,digest)
        assert not reusable(r,group,digest,force=True)
        assert not reusable({**r,'passed_widths':[1280]},group,digest)
        assert not reusable({**r,'run':'wrong-run'},group,digest)
        assert not reusable({**r,'digest':'0'*64},group,digest)
        manifests[group]=(digest,r)
        print(f'{group}: cold verified, identical warm receipt accepted; force/partial/provenance/tamper rejected',flush=True)
    def changed(group,other):
        wanted=BOOKS[other]
        old=next(p for p,b in parts(idx).items() if b==wanted)
        new='ot/corpus/verses-'+'f'*64+'.json.gz'
        if new in files: raise ValueError('Test collision')
        newidx=copy.deepcopy(idx)
        for part in newidx['parts']['verses']:
            if 'ot/corpus/'+part['file']==old: part['file']=Path(new).name
        newfiles=dict(files); newfiles.pop(old); newfiles[new]='f'*64
        return sha(canonical(manifest(group,(newidx,newfiles,tests,env))[0]))
    for group,other in [('deuteronomy','psalms-119-123'),('psalms-119-123','deuteronomy')]:
        digest,r=manifests[group]
        assert reusable(r,group,changed(group,other)), 'unrelated part caused miss'
        assert not reusable(r,group,changed(group,group)), 'changed own part reused'
        for path in ('ot/reader.mjs','ot/ot-lexicon-g.json',next(p for p in files if p.startswith('ot/corpus/correspondence-'))):
            newfiles=dict(files); newfiles[path]='0'*64
            assert not reusable(r,group,sha(canonical(manifest(group,(idx,newfiles,tests,env))[0]))),path
        newidx=copy.deepcopy(idx);newidx['navigation'][0]['native_reference']+=' changed'
        assert not reusable(r,group,sha(canonical(manifest(group,(newidx,files,tests,env))[0])))
        newtests=dict(tests);newtests['integration/editorial-browser.py']='0'*64
        assert not reusable(r,group,sha(canonical(manifest(group,(idx,files,newtests,env))[0])))
        print(f'{group}: unrelated part retained receipt; own part, navigation, mapping, lexicon, loader and assertion changes invalidated',flush=True)
    print(f'All dependency and same-run receipt checks passed in {time.monotonic()-started:.1f}s; shadow only',flush=True)

if __name__=='__main__':
    if sys.argv[1]=='worker':
        worker(sys.argv[2],int(sys.argv[3]),Path(sys.argv[4]),Path(sys.argv[5]))
    else: main(Path(sys.argv[1]))
