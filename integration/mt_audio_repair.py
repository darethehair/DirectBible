"""Exact reviewed MT direct-text/audio repair; do not change source witness."""
import copy,hashlib,json
from pathlib import Path
def require(v,msg):
    if not v:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def record_hash(r):return sha((json.dumps(r,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode())
def load():
    s=json.loads(Path(__file__).with_name('mt-audio-repair-exact.json').read_bytes())
    require(s['schema']==1 and s['native_id']=='mt/wlc/Exod/4/9','wrong repair spec')
    require(s['before_sha256']!=s['after_sha256'] and s['old_text_sha256']!=s['new_text_sha256'],'empty repair')
    require(set(c['path'] for c in s['changes'])=={'accounting','edges','direct'} and len(s['changes'])==3,'scope')
    return s
def transform(r,s,*,reverse=False):
    old,new=('after','before') if reverse else ('before','after')
    expected_text=s['new_text_sha256' if reverse else 'old_text_sha256']
    replacement_text=s['old_text_sha256' if reverse else 'new_text_sha256']
    require(r['id']==s['native_id'] and record_hash(r)==s[old+'_sha256'],'wrong exact record')
    require(sha(r['layers']['direct']['text'].encode())==expected_text,'wrong text fingerprint')
    out=copy.deepcopy(r)
    for item in s['changes']:
        k=item['path'];dst=out['layers'] if k=='direct' else out
        require(dst[k]==item[old],('wrong field',k));dst[k]=copy.deepcopy(item[new])
    require(record_hash(out)==s[new+'_sha256'] and sha(out['layers']['direct']['text'].encode())==replacement_text,'unexpected exact output')
    require((r['source_text'],r['source_tokens'],r['layers']['literal'],r['layers']['transliteration'])==(out['source_text'],out['source_tokens'],out['layers']['literal'],out['layers']['transliteration']),'source/literal/transliteration modified')
    return out
