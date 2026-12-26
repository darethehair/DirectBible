"""Owner-directed wording notes only: no native text, link or audio changes."""
import hashlib,json
from pathlib import Path
def sha(b):return hashlib.sha256(b).hexdigest()
def build(before,s):
    if sha(before)!=s['before_sha256']:raise ValueError('Unexpected note source '+s['path'])
    d=json.loads(before)
    if s['ref'] in d['notes']:raise ValueError('Existing note must not be overwritten')
    d['notes'][s['ref']]=[s['note']]
    new=(json.dumps(d,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    if sha(new)!=s['after_sha256']:raise ValueError('Unexpected note output')
    return new
def load():
    d=json.loads(Path(__file__).with_name('nt-held-wording-notes.json').read_bytes())
    if d['schema']!=1 or {(r['path'],r['ref']) for r in d['notes']}!={('nt/data/luke/editorial-notes.json','3:32'),('nt/data/acts/editorial-notes.json','20:5'),('nt/data/romans/editorial-notes.json','10:5')}:
        raise ValueError('Invalid wording-note scope')
    return d['notes']
def apply(base,files,manifest):
    for s in load():
        p=s['path'];old=(base/p).read_bytes()
        if p in files:raise ValueError('Unexpected overlap '+p)
        files[p]=build(old,s)
        manifest['nt'][p]={'input':sha(old),'output':sha(files[p]),'verses':[s['ref']]}
    manifest['nt_held_wording_notes']={s['path']:{k:s[k] for k in ('ref','before_sha256','after_sha256')} for s in load()}
def verify(base,output,manifest):
    for s in load():
        p=s['path']
        if (output/p).read_bytes()!=build((base/p).read_bytes(),s):raise ValueError('Wording note mismatch '+p)
    expected={s['path']:{k:s[k] for k in ('ref','before_sha256','after_sha256')} for s in load()}
    if manifest['nt_held_wording_notes']!=expected:raise ValueError('Wording note provenance mismatch')
