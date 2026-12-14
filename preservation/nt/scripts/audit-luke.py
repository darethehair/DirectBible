import json,os,re,unicodedata,collections
from hashlib import sha256
from pathlib import Path
from alignment_repair import sim as lexical_sim
start=int(os.environ.get('START_CHAPTER','1'));end=int(os.environ.get('END_CHAPTER','1'))
def n(s):
 s=unicodedata.normalize('NFD',str(s)).lower()
 s=''.join(x for x in s if unicodedata.category(x)!='Mn')
 return re.sub(r'[^a-z0-9]','',s)
def atoms(s): return [n(x) for x in re.findall(r"[A-Za-z0-9]+",str(s)) if n(x)]
def pk(w):
 groups={
  'he':{'he','him','his','himself'},
  'she':{'she','her','hers','herself'},
  'they':{'they','them','their','theirs','themselves'},
  'we':{'we','us','our','ours','ourselves'},
  'you':{'you','your','yours','yourself','yourselves'},
  'i':{'i','me','my','mine','myself'},
  'it':{'it','its','itself'},
 }
 w=n(w)
 if w in {'who','whom','whose','which'}:return 'relative'
 for k,vals in groups.items():
  if w in vals:return k
 return None

linked=unlinked=count=0
legacy_linked=legacy_unlinked=0
recoverable=[]
collisions=[]
synthetic_unlinked=[]
out_of_span=[]
orphan_content=[]
recoverable_pronouns=[]
recoverable_relative_pronouns=[]
recoverable_context_relative=[]
recoverable_bundled_pronouns=[]
recoverable_positional=[]
CONTENT_GLUE=set('a an the and but or so for because since if then than as of to from in into on at with by through before after about against under over until when while where why how what whatever whenever whether though although having toward is am are was were be been being has have had do does did will would shall should may might can could he she it they we you i me him her them us my his their our your who whom whose which that this these those there here not no never none nothing one thing things its'.split())
EVANGEL_WORDS={'proclaim','proclaimed','preach','preached','good','news','gospel','evangelize','evangelized','evangelised'}
checkpoint_path = Path('data/chapter-certification.json')
checkpoint = json.loads(checkpoint_path.read_text()) if checkpoint_path.exists() else {}
verified_chapters = []
for ch in range(start,end+1):
 key = f'luke/{ch:02}'
 chapter_bytes = Path('data', f'{key}.json').read_bytes()
 d = json.loads(chapter_bytes)
 verification = checkpoint.get('chapters', {}).get(key, {})
 verified = verification.get('status') in {'verified-awaiting-deployment', 'certified'}
 if verified:
  final = verification['final_verification']
  assert final.get('legacy_audit'), f'{key} lacks a bilingual disposition of legacy audit findings'
  # Keep original certification immutable; follow recorded revision hashes.
  expected_sha = final['chapter_sha256']
  ledger_path = Path('baseline/revisions.json')
  revisions = json.loads(ledger_path.read_text(encoding='utf8')) if ledger_path.exists() else []
  for revision in revisions:
   if revision['chapter'] == f'data/{key}.json':
    assert revision['before_sha256'] == expected_sha, f'{key} revision hash chain mismatch'
    expected_sha = revision['after_sha256']
  assert sha256(chapter_bytes).hexdigest() == expected_sha, f'{key} differs from the verified chapter or recorded revision'
  verified_chapters.append(ch)
 count+=len(d['verses'])
 for v in d['verses']:
  assert v['greek'] and v['dgt'] and v['literal']
  source_ids = [i for word in v['alignment']['greek'] for i in word['ids']]
  ids = set(source_ids)
  if verified:
   assert len(ids) == len(source_ids), f'{key}:{v["v"]} duplicate source IDs'
  D=v['alignment']['dgt']; L=v['alignment']['literal']
  for x in D:
   if x.get('ids') or x.get('phraseIds'):
    linked+=1
    if not verified: legacy_linked+=1
   else:
    unlinked+=1
    if not verified: legacy_unlinked+=1
   if x.get('phraseIds') and any(i not in set(x.get('phraseIds',[])) for i in x.get('ids',[])):
    out_of_span.append((ch,v['v'],x.get('text',''),x.get('ids',[]),x.get('phraseIds',[]),x.get('confidence','')))
   assert all(i in ids for i in (x.get('ids',[])+x.get('phraseIds',[]))),f'dangling alignment Luke {ch}:{v["v"]}'
  if verified:
   for layer in ('greek', 'dgt'):
    tokens = v['alignment'][layer]
    reconstructed = ''.join(token['text'] + token.get('after', '') for token in tokens)
    assert reconstructed.strip() == v[layer].strip(), f'{key}:{v["v"]} {layer} reconstruction mismatch'
   continue
  # Phrase-only English is valid when the translation is genuinely idiomatic:
  # the UI highlights its complete authored Greek span. Still fail when a
  # strong single-token lexical counterpart exists inside that span, because
  # that should receive a precise hover link rather than hiding in a phrase.
  lit_by_id=collections.defaultdict(set)
  for y in L:
   for id in y.get('ids',[]):
    lit_by_id[id].update(atoms(y.get('text','')))
  for x in D:
   cw=n(x.get('text',''))
   if not cw or cw in CONTENT_GLUE or x.get('ids',[]) or x.get('supplied'):continue
   pids=x.get('phraseIds',[])
   strong=any(lexical_sim(cw,t)>=8 for id in pids for t in lit_by_id.get(id,set()))
   if not pids or strong:
    orphan_content.append((ch,v['v'],x.get('text',''),pids))
  used_precise={i for x in D for i in x.get('ids',[])}
  for g in v['alignment']['greek']:
   gid=(g.get('ids') or [None])[0]
   if gid and gid.startswith('s') and gid not in used_precise:
    synthetic_unlinked.append((ch,v['v'],gid,g.get('text','')))
  # If an unlinked DGT word occurs N times and the literal layer contains exactly
  # N source-linked occurrences of the same word, ordered pairing is deterministic.
  byword=collections.defaultdict(list)
  for i,x in enumerate(D):
   if not x.get('ids'):
    w=n(x.get('text',''))
    if w: byword[w].append(i)
  # Same deterministic check for English pronoun-family variants.
  pd=collections.defaultdict(list)
  for i,x in enumerate(D):
   if not x.get('ids'):
    k=pk(x.get('text',''))
    if k:pd[k].append(i)
  usedp=collections.defaultdict(set)
  for x in D:
   k=pk(x.get('text',''))
   if k and x.get('ids'):
    usedp[k].update(x.get('ids',[]))
  for k,idxs in pd.items():
   if k=='relative':continue
   for i in idxs:
    lids=[]
    allowed=set(D[i].get('phraseIds',[]))
    for y in L:
     if k in {pk(t) for t in re.findall(r"[A-Za-z0-9]+",y.get('text','')) if pk(t)}:
      for id in y.get('ids',[]):
       if id not in usedp[k] and (not allowed or id in allowed):lids.append(id)
    lids=list(dict.fromkeys(lids))
    if len(lids)==1:
     recoverable_pronouns.append((ch,v['v'],k,D[i].get('text',''),lids[0]))
  # Contextual "in whom" -> "in him" style bridge: if a literal relative
  # pronoun follows a precisely aligned preposition and DGT has an unlinked
  # personal pronoun immediately after the same source-aligned preposition,
  # that bridge is deterministically recoverable.
  usedids={id for x in D for id in x.get('ids',[])}
  for li,y in enumerate(L):
   ykeys=[pk(t) for t in re.findall(r"[A-Za-z0-9]+",y.get('text','')) if pk(t)]
   if 'relative' not in ykeys or li==0:continue
   relids=[id for id in y.get('ids',[]) if id not in usedids]
   if len(relids)!=1:continue
   prev=set(L[li-1].get('ids',[]))
   for i in range(1,len(D)):
    if D[i].get('ids') or pk(D[i].get('text','')) not in {'he','she','they','it'}:continue
    if prev & set(D[i-1].get('ids',[])):
     recoverable_context_relative.append((ch,v['v'],D[i].get('text',''),relids[0]))
     break

  lit_terms=collections.defaultdict(set)
  for y in L:
   terms=[n(t) for t in re.findall(r"[A-Za-z0-9]+",y.get('text',''))]
   for id in y.get('ids',[]):
    lit_terms[id].update(terms)
  for i,x in enumerate(D):
   if x.get('ids') or x.get('supplied'):continue
   k=pk(x.get('text',''))
   if not k or k=='relative':continue
   candidates=[]
   allowed=set(x.get('phraseIds',[]))
   for j in (i-1,i+1,i-2,i+2):
    if not (0<=j<len(D)):continue
    for id in D[j].get('ids',[]):
     if allowed and id not in allowed:continue
     if any(pk(t)==k for t in lit_terms.get(id,set())):
      candidates.append(id)
   unique=list(dict.fromkeys(candidates))
   if len(unique)==1:
    recoverable_bundled_pronouns.append((ch,v['v'],x.get('text',''),unique[0]))

  personal_idxs=[i for i,x in enumerate(D) if not x.get('ids') and not x.get('supplied') and pk(x.get('text','')) in {'he','she','they','it'}]
  usedids={id for x in D for id in x.get('ids',[])}
  relids=[]
  for y in L:
   if 'relative' in {pk(t) for t in re.findall(r"[A-Za-z0-9]+",y.get('text','')) if pk(t)}:
    for id in y.get('ids',[]):
     if id not in usedids and id not in relids:relids.append(id)
  # A relative-to-personal bridge is recoverable only inside the English
  # token's already-authored phrase span. Never demand a cross-phrase link.
  rel_pairs=[]
  for i in personal_idxs:
   allowed=set(D[i].get('phraseIds',[]))
   candidates=[id for id in relids if not allowed or id in allowed]
   if len(candidates)==1:rel_pairs.append((i,candidates[0]))
  if personal_idxs and len(rel_pairs)==len(personal_idxs) and len({id for _,id in rel_pairs})==len(rel_pairs):
   recoverable_relative_pronouns.append((ch,v['v'],[D[i].get('text','') for i,_ in rel_pairs],[id for _,id in rel_pairs]))
  used_exact=collections.defaultdict(set)
  for x in D:
   w=n(x.get('text',''))
   if w and x.get('ids'):
    used_exact[w].update(x.get('ids',[]))
  lpos={}
  for li,y in enumerate(L):
   for id in y.get('ids',[]):
    lpos[id]=li
  for w,idxs in byword.items():
   lids=[]
   allowed=set()
   for i in idxs: allowed.update(D[i].get('phraseIds',[]))
   for y in L:
    if w in atoms(y.get('text','')):
     for id in y.get('ids',[]):
      if id not in used_exact[w] and (not allowed or id in allowed):lids.append(id)
   lids=list(dict.fromkeys(lids))
   if lids and len(lids)==len(idxs):
    recoverable.append((ch,v['v'],w,len(idxs),lids))
   elif len(idxs)==1 and len(lids)>1:
    i=idxs[0]
    erel=i/max(1,len(D)-1)
    ranked=sorted((abs(erel-lpos[id]/max(1,len(L)-1)),id) for id in lids if id in lpos)
    if len(ranked)>=2 and ranked[1][0]-ranked[0][0]>=0.12:
     recoverable_positional.append((ch,v['v'],w,ranked[0][1],ranked[:3]))
  # Catastrophic-collision guard: several explicitly authored precise English
  # content words must not collapse onto one Greek ID unless the literal layer
  # for that ID itself contains those lexical words. This catches resolver bugs
  # such as unrelated Paul/apostle/Christ/God tokens all becoming w1.
  lit_by_id=collections.defaultdict(set)
  for y in L:
   for id in y.get('ids',[]):
    lit_by_id[id].update(atoms(y.get('text','')))
  precise_by_id=collections.defaultdict(list)
  for x in D:
   if x.get('confidence')=='authored-precise':
    for id in x.get('ids',[]):
     precise_by_id[id].append(n(x.get('text','')))
  for id,ws in precise_by_id.items():
   uniq=list(dict.fromkeys(w for w in ws if w))
   unrelated=[w for w in uniq if w not in lit_by_id.get(id,set())]
   litwords=lit_by_id.get(id,set())
   evangel_ok=bool(litwords & {'evangelised','evangelized','gospel','evangelize'}) and set(uniq).issubset(EVANGEL_WORDS)
   if len(uniq)>=3 and len(unrelated)>=2 and not evangel_ok:
    collisions.append((ch,v['v'],id,uniq,sorted(litwords)))
if orphan_content:
 print('ORPHAN_CONTENT_REPORT_BEGIN')
 for ch,vn,txt,pids in orphan_content:
  d=json.loads((Path('data')/'luke'/f'{ch:02}.json').read_text(encoding='utf8'))
  vv=next(v for v in d['verses'] if v['v']==vn)
  gi={id:(i+1,g.get('text',''),g.get('gloss','')) for i,g in enumerate(vv['alignment']['greek']) for id in g.get('ids',[])}
  print(f"{ch}:{vn}\t{txt}\t"+' | '.join(f"{gi.get(id,('?','',''))[0]}:{gi.get(id,('?','',''))[1]}={gi.get(id,('?','',''))[2]}" for id in pids))
 print('ORPHAN_CONTENT_REPORT_END')
pct=linked/(linked+unlinked)*100
if legacy_linked + legacy_unlinked:
 legacy_pct = legacy_linked / (legacy_linked + legacy_unlinked) * 100
 assert legacy_pct >= 75, legacy_pct
assert not recoverable, f'recoverable exact DGT links left unlinked: {recoverable[:20]}'
assert not recoverable_pronouns, f'recoverable pronoun-family DGT links left unlinked: {recoverable_pronouns[:20]}'
assert not recoverable_relative_pronouns, f'recoverable relative-to-personal pronoun links left unlinked: {recoverable_relative_pronouns[:20]}'
assert not recoverable_context_relative, f'recoverable contextual relative-pronoun links left unlinked: {recoverable_context_relative[:20]}'
assert not recoverable_bundled_pronouns, f'recoverable neighboring bundled-pronoun links left unlinked: {recoverable_bundled_pronouns[:20]}'
assert not recoverable_positional, f'recoverable positional exact links left unlinked: {recoverable_positional[:20]}'
assert not collisions, f'suspicious authored-precise Greek ID collisions: {collisions[:20]}'
assert not orphan_content, f'unlinked DGT content words: {orphan_content[:40]}'
assert not out_of_span, f'precise DGT links escaped authored phrase spans: {out_of_span[:20]}'
assert not synthetic_unlinked, f'unreviewed synthetic Greek tokens left without precise DGT links: {synthetic_unlinked[:20]}'
print(f'Luke {start}-{end}: {count} verses; {pct:.1f}% authored DGT token coverage.')
if verified_chapters:
 print(f'Bilingual verification hashes and structural checks passed for chapters {verified_chapters}.')
if len(verified_chapters) < end - start + 1:
 print('Unverified chapters passed the legacy alignment heuristics.')
