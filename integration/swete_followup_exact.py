"""Exact, reversible post-v0.3.75 LXX source and occurrence corrections.

These are separate from the earlier print errata. The complete accepted
preimage is the result of all preceding editorial transformations, not an
upstream edition or another witness. Metadata-only amendments cannot change
surface text or alignment. Unresolved proposals are excluded from the spec.
"""
import copy
import hashlib
import json
from pathlib import Path

def need(ok, message):
    if not ok:
        raise ValueError(message)

def digest(record):
    return hashlib.sha256((json.dumps(record, ensure_ascii=False, sort_keys=True,
        separators=(',', ':'))+'\n').encode()).hexdigest()

def load():
    spec=json.loads(Path(__file__).with_name('swete-followup-exact.json').read_bytes())
    need(spec['schema']==1 and spec['baseline']=='fd41b5857b386ed851ca0c556097be8783572343','unexpected LXX follow-up base')
    records=spec['records']
    need(len(records)==463,'incomplete follow-up records')
    for ref,r in records.items():
        need(ref==r['native_id'] and ref.startswith(('lxx/swete/','lxx/swete-old-greek/')),ref)
        need(r['status']=='proposed-for-candidate' and r['before_sha256']!=r['after_sha256'],ref)
        need(r['kind'] in ('metadata-only','print-verified') and r['evidence'],ref)
        if r['kind']=='print-verified':
            need(r['evidence'].get('sourceProof'),(ref,'missing reviewed print evidence'))
        else:
            need(r['evidence'].get('metadataChanges'),(ref,'missing exact occurrence review'))
        seen=set()
        for e in r['changes']:
            path=e['path'];need(path and tuple(path) not in seen and e['before']!=e['after'],(ref,path));seen.add(tuple(path))
            if r['kind']=='metadata-only':
                need((len(path)==3 and path[0]=='source_tokens' and path[2]=='morphology') or
                     (len(path)==5 and path[0]=='source_tokens' and path[2]=='components' and path[4] in ('lemma_id','morphology')),(ref,'metadata changed nonmetadata',path))
            else:
                need(path[0] in ('source_text','source_tokens','layers','notes','edges','accounting'),(ref,path))
    return records

def transform(record,spec,*,reverse=False):
    ref=record['id'];need(ref==spec['native_id'],ref)
    old,new=('after','before') if reverse else ('before','after')
    need(digest(record)==spec[old+'_sha256'],(ref,'unexpected whole preimage',old))
    result=copy.deepcopy(record)
    for e in spec['changes']:
        ptr=result
        for key in e['path'][:-1]:ptr=ptr[key]
        key=e['path'][-1]
        need(ptr[key]==e[old],(ref,e['path'],'unexpected exact value'))
        ptr[key]=copy.deepcopy(e[new])
    need(digest(result)==spec[new+'_sha256'],(ref,'unexpected whole output',new))
    return result
