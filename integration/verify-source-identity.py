"""Independent comparison: only editorial fields can differ in corrected readers."""
from pathlib import Path
import sys,json,gzip,hashlib
from collections import Counter
a,b=map(Path,sys.argv[1:3])
def read(p): return json.loads(p.read_bytes())
def rows(root,name):return json.loads(gzip.decompress((root/'ot/corpus'/name).read_bytes()))
def normal_source(w):
 return [{**{k:z for k,z in t.items() if k not in ('morphology','components')},
          'components':[{k:z for k,z in c.items() if k not in ('lemma_id','morphology')} for c in t['components']]} for t in w]
old=read(a/'ot/corpus/index.json');new=read(b/'ot/corpus/index.json')
delta=read(b/'editorial-provenance.json')
assert len(old['parts']['verses'])==len(new['parts']['verses'])
assert old['navigation']==new['navigation']
assert old['parts']['correspondence']==new['parts']['correspondence']
approved={v for item in delta['ot'].values() for v in item['verses']}
seen=set(); totals=Counter()
for p,q in zip(old['parts']['verses'],new['parts']['verses'],strict=True):
 assert p['count']==q['count'] and p['book']==q['book']
 totals['native OT verses']+=p['count']
 if p['file']==q['file']:
  assert (a/'ot/corpus'/p['file']).read_bytes()==(b/'ot/corpus'/q['file']).read_bytes()
  totals['byte-identical OT shards']+=1
  continue
 z=(b/'ot/corpus'/q['file']).read_bytes()
 assert q['file']==f'verses-{hashlib.sha256(z).hexdigest()}.json.gz'
 for x,y in zip(rows(a,p['file']),rows(b,q['file']),strict=True):
  if x==y: continue
  assert x['id'] in approved, x['id']
  seen.add(x['id'])
  for k in ['id','source_text','native_reference','source_artifact','revision','review']:
   assert x[k]==y[k],(x['id'],k)
  assert normal_source(x['source_tokens'])==normal_source(y['source_tokens']),x['id']
  assert x['layers']['transliteration']==y['layers']['transliteration'],x['id']
assert seen==approved,(len(seen),len(approved))
totals['editorial OT records']=len(seen)
nt_catalog=read(a/'nt/data/books.json')['books']
chapters=[f for book in nt_catalog for f in sorted((a/'nt/data'/book['slug']).glob('[0-9][0-9].json'))]
assert len(chapters)==260
for f in chapters:
 key=f.relative_to(a);dest=b/key
 if f.read_bytes()==dest.read_bytes():
  totals['unchanged NT verses']+=len(read(f)['verses'])
  continue
 assert str(key) in delta['nt'],key
 spec=delta['nt'][str(key)]
 numbers=spec.get('verses',[spec.get('verse')])
 for x,y in zip(read(f)['verses'],read(dest)['verses'],strict=True):
  assert x['v']==y['v']
  if x['v'] not in numbers:
   assert x==y
   totals['unchanged NT verses']+=1
  else:
   assert x['greek']==y['greek']
   assert x['alignment']['translit']==y['alignment']['translit']
   fields=lambda list_: [(t['text'],t['ids'],t['after']) for t in list_]
   assert fields(x['alignment']['greek'])==fields(y['alignment']['greek'])
   totals['editorial NT records']+=1
assert totals['unchanged NT verses']+totals['editorial NT records']==7939
assert totals['native OT verses']==46171
print(dict(totals))
