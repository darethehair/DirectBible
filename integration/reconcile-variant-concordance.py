"""Derive reviewed lexical corrections without writing pinned auxiliary data."""
import hashlib
import importlib.util
import json
from collections import Counter
from copy import deepcopy
from pathlib import Path
import sys

root,tmp,plan=map(Path,sys.argv[1:])
rows=json.loads(plan.read_bytes())
spec=importlib.util.spec_from_file_location('pinned_concordance',root/'scripts/build-concordance.py')
m=importlib.util.module_from_spec(spec)
# The pinned reader tree is a release input, not an import cache.
# Timestamp-based .pyc files make identical staged assets hash differently.
sys.dont_write_bytecode = True
spec.loader.exec_module(m)
read=m.read
raw=read(tmp)
by_file={}
for r in rows:
    by_file.setdefault(r['aux']['name'],[]).append(r)
used=set()
def read_reviewed(path):
    data=read(path)
    if path.parent==m.ROOT/'data/sources' and path.name in by_file:
        for r in by_file[path.name]:
            v,pos=r['verse'],r['position']
            old=r['aux']['entry']
            assert hashlib.sha256(path.read_bytes()).hexdigest()==r['aux']['sha256']
            verse=next(x for x in data['verses'] if int(x['verse'])==v)
            assert verse['words'][pos]==old,(path,v,pos)
            replacement=dict(old,**r['correctedMetadata'])
            if replacement['strongs']!=old['strongs']:
                # Wrong inherited romanizations are not aliases for the corrected Greek lemma.
                replacement['translit']=''
            verse['words'][pos]=replacement
            used.add((path.name,v,pos))
    return data
m.read=read_reviewed
# The pinned function uses integer dictionary keys until JSON serialization.
# Compare both baselines in the same on-disk representation.
new=json.loads(json.dumps(m.build(),ensure_ascii=False))
assert used=={(r['aux']['name'],r['verse'],r['position']) for r in rows}
for k in ('schema','refs','sequences','coverage'):
    assert new[k]==raw[k],k
for k in ('english','greek','roman'):
    assert new['indexes'][k]==raw['indexes'][k],k
expected_m=deepcopy(raw['morphology'])
expected_pos=deepcopy(raw['lexicalPositions'])
expected_post=deepcopy(raw['indexes']['lexical'])
codes=set()
greek_aliases=set()
roman_aliases=set()
get_posts=lambda c:{i:n for i,n in expected_post.get(c,())}
for r in rows:
    ref=[r['book'],r['chapter'],r['verse']]
    index=next(i for i,x in enumerate(raw['refs']) if x[:3]==ref)
    ri=str(index)
    at=r['position']
    old=r['aux']['entry']
    fix=r['correctedMetadata']
    assert expected_m[ri][str(at)]==[old[k] for k in ('strongs','morph','gloss')],ref
    expected_m[ri][str(at)]=[fix[k] for k in ('strongs','morph','gloss')]
    before,after=old['strongs'],fix['strongs']
    codes.update((before,after))
    if before==after:continue
    greek_aliases.add(m.form(r['source']['text']))
    roman_aliases.update(m.words(old['translit']))
    expected_pos[ri][before].remove(at)
    if not expected_pos[ri][before]:del expected_pos[ri][before]
    target=expected_pos[ri].setdefault(after,[])
    assert at not in target,(ref,after,at)
    target.append(at);target.sort()
    for c,delta in ((before,-1),(after,1)):
        bucket=get_posts(c)
        count=bucket.get(index,0)+delta
        assert count>=0,(ref,c)
        if count:bucket[index]=count
        else:del bucket[index]
        if bucket:expected_post[c]=[[i,n] for i,n in sorted(bucket.items())]
        else:expected_post.pop(c,None)
assert new['morphology']==expected_m,[(
    expected_m.get(k),new['morphology'].get(k)) for k in set(expected_m)|set(new['morphology'])
    if expected_m.get(k)!=new['morphology'].get(k)][:3]
assert new['lexicalPositions']==expected_pos
assert new['indexes']['lexical']==expected_post
changes=lambda a,b:{k for k in set(a)|set(b) if a.get(k)!=b.get(k)}
assert changes(raw['lexical'],new['lexical'])<=codes
for k,allowed in [('greekIds',greek_aliases),('romanIds',roman_aliases)]:
    assert changes(raw[k],new[k])<=allowed
    for spelling in allowed:
        a,b=[set(x[k].get(spelling,[])) for x in (raw,new)]
        assert a.symmetric_difference(b)<=codes
        if k=='romanIds':assert b<=a
tmp.write_text(json.dumps(new,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n',encoding='utf-8')
print(f'Verified {len(rows)} exact witnessed metadata overlays; other concordance positions unchanged.')
