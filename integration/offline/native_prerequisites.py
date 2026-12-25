"""Authenticate pre-final-stage native worker dependencies and package their exact bytes.

A final adapter receipt alone is not a complete release inventory: a native
worker can change during editorial staging but remain unchanged by the adapter.
Keep unchanged prerequisites separate from the adapter's mutation allowlist.
"""
import hashlib, json, re, subprocess
from pathlib import Path, PurePosixPath

WORKERS = ('nt/sw.js', 'ot/sw.js')

def digest(b): return hashlib.sha256(b).hexdigest()

def normalized_nt_assets(worker):
    # Same pinned native ASSETS declaration used by prepare-core.py. Evaluate
    # only the pre-handler declaration, never the service worker handlers.
    raw = subprocess.check_output(['node', '-e',
        "const fs=require('fs'),vm=require('vm');"
        "const s=fs.readFileSync(0,'utf8').split('self.addEventListener')[0];"
        "console.log(JSON.stringify(vm.runInNewContext(s+';ASSETS',{}, {timeout:1000})));"],
        input=worker)
    assets=json.loads(raw)
    result=set()
    for rel in assets:
        rel=rel.split('?')[0]
        if re.fullmatch(r'data/[^/]+/\d+\.json',rel): rel += '.gz'
        if rel.endswith('/') or rel=='.': rel=rel.rstrip('/')+'/index.html'
        if rel.startswith('./'): rel=rel[2:]
        result.add('nt/'+rel)
    return result

def native_worker_receipt(workers, inventory, hashes):
    """Return a deterministic receipt; reject stale/missing/unsafe references."""
    if set(workers)!=set(WORKERS): raise ValueError('Expected both native workers')
    verified={r['path']:r['sha256'] for r in inventory['files']}
    if len(verified)!=len(inventory['files']): raise ValueError('Duplicate inventory paths')
    ot=workers['ot/sw.js'].decode()
    matches=re.findall(r'const DATA_FILES=(\[.*?\]);',ot)
    if len(matches)!=1: raise ValueError('OT worker data list unavailable')
    names=json.loads(matches[0])
    if len(names)!=len(set(names)) or names.count('corpus/index.json')!=1:
        raise ValueError('Incomplete/duplicate OT worker data list')
    ot_data={'ot/'+p for p in names}
    required={r['path'] for r in inventory['files'] if r['category']=='MT & LXX text'}
    if ot_data!=required: raise ValueError('OT worker data inventory mismatch')
    idx=verified.get('ot/corpus/index.json','')
    if not re.fullmatch(r'[a-f0-9]{64}',idx) or f'-aidbt-{idx[:16]}' not in ot:
        raise ValueError('OT worker cache identity does not bind the exact corpus index')
    for path in ot_data-{'ot/corpus/index.json'}:
        m=re.fullmatch(r'ot/corpus/(?:verses|correspondence)-([a-f0-9]{64})\.json\.gz',path)
        if not m or verified.get(path)!=m[1]: raise ValueError('OT content address mismatch: '+path)
    for path in WORKERS:
        if hashes.get(path)!=digest(workers[path]): raise ValueError('Worker bytes do not match staged hash: '+path)
    nt_data=normalized_nt_assets(workers['nt/sw.js'])
    if not nt_data or 'nt/data/books.json' not in nt_data or 'nt/scripture-index.json' not in nt_data:
        raise ValueError('Incomplete NT worker dependency list')
    # Verify both native dependency sets against the inventory and actual stage.
    # The NT worker includes query-versioned aliases mapped to compressed data.
    for path in ot_data|nt_data:
        pure=PurePosixPath(path)
        if pure.is_absolute() or '..' in pure.parts or hashes.get(path)!=verified.get(path) or path not in verified:
            raise ValueError('Native worker dependency missing or mismatched: '+path)
    return {'schema':1,'workers':{
        'ot/sw.js':{'sha256':digest(workers['ot/sw.js']),'bytes':len(workers['ot/sw.js']),
                    'dependencies':{p:verified[p] for p in sorted(ot_data)}},
        'nt/sw.js':{'sha256':digest(workers['nt/sw.js']),'bytes':len(workers['nt/sw.js']),
                    'dependencies':{p:verified[p] for p in sorted(nt_data)}}}}

def package_native_prerequisites(stage, artifact, hashes, revision):
    workers={p:(stage/p).read_bytes() for p in WORKERS}
    manifest=native_worker_receipt(workers,json.loads((stage/'offline-inventory.json').read_text()),hashes)
    manifest['revision']=revision
    for path,data in workers.items():
        dst=artifact/path
        if dst.exists():
            if dst.read_bytes()!=data: raise ValueError('Adapter/native worker mismatch: '+path)
        else:
            dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(data)
    (artifact/'native-prerequisites.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    return manifest
