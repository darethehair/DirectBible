#!/usr/bin/env python3
"""Narrow cold pilot with deliberate browser-only faults; no production reuse."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.parse import urlsplit
import pilot

GROUPS = {
    'deuteronomy': ('lxx/swete/Deut/',),
    'psalms-119-123': tuple(f'lxx/swete/Ps/{n}/' for n in range(119,124)),
}
FROZEN_BLOB = '04d191197975972fb50dd6c2007ed32b52d93e4b'
def source():
    raw = pilot.SOURCE.read_bytes()
    actual = hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
    if actual != FROZEN_BLOB:
        raise ValueError('Legacy assertion inventory changed; re-review before pilot')
    return raw.decode()

def worker(group, width, out, fault=None):
    os.environ['DIRECTBIBLE_EDITORIAL_WIDTH'] = str(width)
    requests = set()
    def request(req):
        u = urlsplit(req.url)
        requests.add((req.method,u.scheme,u.netloc,u.path,u.query))
    code = pilot.program('lxx',source(),selected=True,fault=fault)
    exec(code,{'__name__':'__main__','__file__':str(pilot.SOURCE),
               '_pilot_request':request,'_pilot_select':lambda r:r.startswith(GROUPS[group])})
    out.write_text(json.dumps(sorted(requests),ensure_ascii=False)+'\n')

def run(group,width,out,baseline,fault=None):
    key=f'{group}-{width}'+('-'+fault if fault else '')
    log=out/(key+'.log')
    t=time.monotonic()
    with log.open('w') as stream:
        p=subprocess.run([sys.executable,'-u',str(Path(__file__).resolve()),'worker',group,str(width),str(out/(key+'-requests.json')),fault or 'none'],stdout=stream,stderr=subprocess.STDOUT,timeout=900)
    raw=log.read_text()
    observations=[m[2] for line in raw.splitlines() if (m:=pilot.OBS.fullmatch(line.strip())) and int(m[1])==width]
    if fault:
        marker='PILOT_INJECTED_SURFACE' if fault=='wrong-surface' else 'PILOT_INJECTED_OWNER'
        evidence='PILOT_WRONG_SURFACE' if fault=='wrong-surface' else 'lxx/swete/Deut/1/43'
        if not (p.returncode!=0 and marker in raw and 'AssertionError' in raw and evidence in raw):
            raise RuntimeError(f'{key}: intended assertion did not reject fault: {raw[-3000:]}')
        print(f'{key}: deliberate {fault} rejected by existing assertion',flush=True)
    else:
        expected=[x for x in baseline if x.startswith(GROUPS[group])]
        if p.returncode or observations!=expected:
            raise RuntimeError(f'{key}: mismatch {len(observations)}/{len(expected)}: {raw[-5000:]}')
        print(f'{key}: {len(observations)} identical observations in {time.monotonic()-t:.1f}s',flush=True)
    return {'group':group,'width':width,'fault':fault,'observations':len(observations),'seconds':round(time.monotonic()-t,2),'passed':True}

def main(out):
    out.mkdir(parents=True,exist_ok=True)
    baseline=json.loads((pilot.HERE/'baseline.json').read_text())['groups']['lxx']
    for fault in (None,'wrong-surface','extra-owner'):
        pilot.program('lxx',source(),selected=True,fault=fault)
    def width_run(width):
        result=[run(g,width,out,baseline) for g in GROUPS]
        result += [run('deuteronomy',width,out,baseline,f) for f in ('wrong-surface','extra-owner')]
        return result
    t=time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(width_run,pilot.WIDTHS))
    (out/'book-summary.json').write_text(json.dumps({'mode':'shadow-only','wall_seconds':time.monotonic()-t,'results':results},indent=2)+'\n')
    print('All narrow baseline comparisons and four deliberate faults passed; no reuse authorized.',flush=True)

if __name__=='__main__':
    if sys.argv[1]=='worker':
        worker(sys.argv[2],int(sys.argv[3]),Path(sys.argv[4]),None if sys.argv[5]=='none' else sys.argv[5])
    else:
        main(Path(sys.argv[1]))
