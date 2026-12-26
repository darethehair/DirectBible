"""Independent comparison: only editorial fields can differ in corrected readers."""
from pathlib import Path
import sys,json,gzip,hashlib
from collections import Counter
from swete_print_errata import load as load_print_errata, transform as transform_print_errata, load_direct_english
from swete_followup_exact import load as load_followup, transform as transform_followup
from mt_audio_repair import load as load_mt_audio, transform as transform_mt_audio
from swete_interrogative_exact import load as load_interrogative, transform as transform_interrogative
from nt_alignment_repair import load_plan, reverse_against_plan, PLAN as NT_PLAN, sha as nt_sha
from nt_lexical_followup import load_plan as load_nt_followup, reverse_against_plan as reverse_nt_followup, verify_artifacts as verify_nt_followup
from nt_recorded_text_followup import load_plan as load_nt_recorded_text, reverse_against_plan as reverse_nt_recorded_text, verify_artifacts as verify_nt_recorded_text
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
print_errata=load_print_errata(); print_seen=set()
direct_english=load_direct_english(); direct_seen=set()
followup=load_followup(); followup_seen=set()
interrogative=load_interrogative(); interrogative_seen=set()
assert delta['swete_interrogative_exact']=={ref:{k:spec[k] for k in ('kind','before_sha256','after_sha256','evidence')} for ref,spec in interrogative.items()}
mt_audio=load_mt_audio(); mt_audio_seen=False
assert delta['mt_audio_exact']=={k:mt_audio[k] for k in ('native_id','before_sha256','after_sha256','old_text_sha256','new_text_sha256','old_audio_sha256','new_audio_sha256','audio_bytes','source_evidence','reason')}
assert not set(direct_english)&set(print_errata)
assert delta['direct_english_exact']=={ref:{k:spec[k] for k in ('before_sha256','after_sha256','editorial_evidence')} for ref,spec in direct_english.items()}
assert delta['swete_followup_exact']=={ref:{k:spec[k] for k in ('kind','before_sha256','after_sha256','evidence')} for ref,spec in followup.items()}
assert delta['swete_print_errata']=={ref:{k:spec[k] for k in ('before_sha256','after_sha256','print_evidence')} for ref,spec in print_errata.items()}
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
  if x['id']==mt_audio['native_id']:
   corrected=y; y=transform_mt_audio(corrected,mt_audio,reverse=True); assert transform_mt_audio(y,mt_audio)==corrected
   mt_audio_seen=True
  if x['id'] in interrogative:
   spec=interrogative[x['id']]; corrected=y
   y=transform_interrogative(corrected,spec,reverse=True)
   assert transform_interrogative(y,spec)==corrected
   interrogative_seen.add(x['id'])
  if x['id'] in followup:
   spec=followup[x['id']]; corrected=y
   y=transform_followup(corrected,spec,reverse=True)
   assert transform_followup(y,spec)==corrected
   followup_seen.add(x['id'])
  if x['id'] in print_errata:
   spec=print_errata[x['id']]
   # First check exact reviewed output, then restore exact reviewed
   # ordinary-editorial preimage for ALL original source checks below.
   corrected=y
   y=transform_print_errata(corrected,spec,reverse=True)
   assert transform_print_errata(y,spec)==corrected
   print_seen.add(x['id'])
  if x['id'] in direct_english:
   spec=direct_english[x['id']]; corrected=y
   y=transform_print_errata(corrected,spec,reverse=True)
   assert transform_print_errata(y,spec)==corrected
   direct_seen.add(x['id'])
  for k in ['id','source_text','native_reference','source_artifact','revision','review']:
   assert x[k]==y[k],(x['id'],k)
  assert normal_source(x['source_tokens'])==normal_source(y['source_tokens']),x['id']
  assert x['layers']['transliteration']==y['layers']['transliteration'],x['id']
assert seen==approved,(len(seen),len(approved))
assert mt_audio_seen
assert interrogative_seen==set(interrogative)
assert followup_seen==set(followup),(len(followup_seen),len(followup))
assert print_seen==set(print_errata),(print_seen,set(print_errata))
assert direct_seen==set(direct_english),(direct_seen,set(direct_english))
totals['editorial OT records']=len(seen)
nt_catalog=read(a/'nt/data/books.json')['books']
chapters=[f for book in nt_catalog for f in sorted((a/'nt/data'/book['slug']).glob('[0-9][0-9].json'))]
assert len(chapters)==260
nt_plan=load_plan();nt_rows={};nt_seen=set()
assert delta['nt_alignment_repair']['plan_sha256']==nt_sha(NT_PLAN.read_bytes())
assert delta['nt_alignment_repair']['verses']==len(nt_plan['verse_changes'])
assert delta['nt_alignment_repair']['direct_english_changes']==0
for row in nt_plan['verse_changes']:
 _,book,ch,v=row['native_id'].split('/')
 nt_rows.setdefault(f'nt/data/{book}/{int(ch):02d}.json',{})[int(v)]=row
nt_followup=load_nt_followup(); nt_followup_rows={}; nt_followup_seen=set()
for row in nt_followup['verse_changes']:
 _,book,ch,v=row['native_id'].split('/')
 nt_followup_rows.setdefault(f'nt/data/{book}/{int(ch):02d}.json',{})[int(v)]=row
nt_recorded_text=load_nt_recorded_text(); nt_recorded_rows={}; nt_recorded_seen=set()
for row in nt_recorded_text['verse_changes']:
 _,book,ch,v=row['native_id'].split('/')
 nt_recorded_rows.setdefault(f'nt/data/{book}/{int(ch):02d}.json',{})[int(v)]=row
for f in chapters:
 key=f.relative_to(a);dest=b/key
 followup_rows=nt_followup_rows.get(str(key),{})
 if f.read_bytes()==dest.read_bytes():
  for y in read(dest)['verses']:
   assert reverse_nt_followup(y,followup_rows,nt_followup_seen)==y, (key,y['v'],'index-only expected')
  totals['unchanged NT verses']+=len(read(f)['verses'])
  continue
 assert str(key) in delta['nt'],key
 spec=delta['nt'][str(key)]
 numbers=spec.get('verses',[spec.get('verse')])
 for x,y in zip(read(f)['verses'],read(dest)['verses'],strict=True):
  assert x['v']==y['v']
  y=reverse_nt_recorded_text(y,nt_recorded_rows.get(str(key),{}),nt_recorded_seen) # before all earlier NT repairs
  y=reverse_nt_followup(y,followup_rows,nt_followup_seen) # before reversing earlier alignment repair
  y=reverse_against_plan(y,nt_rows.get(str(key),{}),nt_seen)
  if x['v'] not in numbers:
   assert x==y
   totals['unchanged NT verses']+=1
  else:
   assert x['greek']==y['greek']
   assert x['alignment']['translit']==y['alignment']['translit']
   fields=lambda list_: [(t['text'],t['ids'],t['after']) for t in list_]
   assert fields(x['alignment']['greek'])==fields(y['alignment']['greek'])
   totals['editorial NT records']+=1
assert nt_seen=={row['native_id'] for row in nt_plan['verse_changes']},(len(nt_seen),len(nt_plan['verse_changes']))
assert nt_followup_seen=={row['native_id'] for row in nt_followup['verse_changes']}
verify_nt_followup(a,b/'nt',delta,nt_followup)
assert nt_recorded_seen=={row['native_id'] for row in nt_recorded_text['verse_changes']}
verify_nt_recorded_text(b/'nt',delta,nt_recorded_text)
from nt_held_wording_notes import verify as verify_held_notes
verify_held_notes(a,b,delta)
assert totals['unchanged NT verses']+totals['editorial NT records']==7939
assert totals['native OT verses']==46171
print(dict(totals))
