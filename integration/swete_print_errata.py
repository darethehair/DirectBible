"""Pinned, reversible, reviewed print-source errata, separate from editorial edits."""
import copy, hashlib, json
from pathlib import Path

HERE = Path(__file__).resolve().parent

def need(ok, message):
    if not ok:
        raise ValueError(message)

def digest(record):
    return hashlib.sha256((json.dumps(record, ensure_ascii=False, sort_keys=True,
        separators=(',', ':'))+'\n').encode()).hexdigest()

def load():
    spec=json.loads((HERE/'swete-print-errata.json').read_bytes())
    need(spec['schema']==1 and spec['witness']=='lxx/swete', 'wrong errata schema')
    records=spec['records']
    need(len(records)==len(set(records)) and all(k.startswith('lxx/swete/') for k in records),'wrong witness')
    for ref,r in records.items():
        need(r['native_id']==ref and r['review_status']=='accepted-for-candidate', ref)
        need(r['print_evidence'] and r['before_sha256']!=r['after_sha256'], ref)
        need(len({tuple(e['path']) for e in r['changes']})==len(r['changes']), ref)
        for e in r['changes']:
            path=e['path']
            # Source artifact, native ID/number, source lineage, license and revision
            # cannot be edited. Exact lists are pinned before and after.
            need(path and path[0] in ('source_text','source_tokens','layers','notes','edges','accounting'),(ref,path))
            need(e['before']!=e['after'], (ref,path))
    return records

def transform(record, spec, *, reverse=False):
    ref=record['id']
    need(ref==spec['native_id'] and ref.startswith('lxx/swete/'),ref)
    old,new=('after','before') if reverse else ('before','after')
    need(digest(record)==spec[old+'_sha256'],(ref,'unexpected entire preimage',old))
    result=copy.deepcopy(record)
    for e in spec['changes']:
        ptr=result
        for key in e['path'][:-1]:
            ptr=ptr[key]
        key=e['path'][-1]
        need(ptr[key]==e[old],(ref,e['path'],'unexpected exact value'))
        ptr[key]=copy.deepcopy(e[new])
    need(digest(result)==spec[new+'_sha256'],(ref,'unexpected entire output',new))
    return result


def load_direct_english():
    """Exact Direct English-only typo correction, not print-source evidence."""
    spec=json.loads((HERE/'direct-english-exact.json').read_bytes())
    need(spec['schema']==1,'wrong Direct English correction schema')
    for ref,r in spec['records'].items():
        need(ref.startswith('lxx/swete/') and r['native_id']==ref,ref)
        need(r['review_status']=='accepted-for-candidate' and r['editorial_evidence'],ref)
        need(r['before_sha256']!=r['after_sha256'],ref)
        need(len(r['changes'])==1 and r['changes'][0]['path']==['layers','direct'],ref)
        need(r['changes'][0]['before']!=r['changes'][0]['after'],ref)
    return spec['records']
