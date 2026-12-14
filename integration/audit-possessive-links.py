"""Read-only triage of explicit Swete article + noun + genitive-pronoun links.

Output has one TSV row per candidate plus a final count. A candidate is not an
editorial decision. See docs/editorial-audits/REPLAY.md.
"""
import argparse
import gzip
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('corpus', type=Path, help='OT corpus directory containing index.json')
parser.add_argument('--book', help='Exact native book key (e.g. Ps or Job)')
args = parser.parse_args()
p = args.corpus
def weak(s):return s.lower()
n=0
for q in json.loads((p/'index.json').read_text())['parts']['verses']:
 if args.book is not None and q['book'] != args.book:continue
 for v in json.loads(gzip.decompress((p/q['file']).read_bytes())):
  r=v['id']
  if not r.startswith('lxx/'):continue
  t={t['id']:weak(t['surface']) for t in v['layers']['direct']['tokens']}
  lt={t['id']:weak(t['surface']) for t in v['layers']['literal']['tokens']}
  s={c['id']:c for w in v['source_tokens'] for c in w['components']}
  sl={}
  for e in v['edges']:
   if e['target_layer']=='literal' and len(e['source_ids'])==1:
    sl.setdefault(e['source_ids'][0],set()).update(lt[z] for z in e['target_ids'])
  bys={}
  for e in v['edges']:
   if e['target_layer']=='direct':
    for sid in e['source_ids']:
     bys.setdefault(sid,set()).update(e['target_ids'])
  ins={}
  for e in v['edges']:
   if e['target_layer']!='direct' or len(e['source_ids'])!=2 or len(e['target_ids'])!=1:continue
   z=e['target_ids'][0];w=t[z]
   if w not in {'my','your','his','her','our','their','its'}:continue
   a,b=e['source_ids']
   if not str(s.get(a,{}).get('morphology') or '').startswith('ART.') and str(s.get(b,{}).get('morphology') or '').startswith('ART.'): a,b=b,a
   if not str(s.get(a,{}).get('morphology') or '').startswith('ART.') or not str(s.get(b,{}).get('morphology') or '').startswith('PRON.GEN.'):continue
   if sl.get(a)!= {'the'} or w not in sl.get(b,()) or bys[a]!={z}:continue
   ins[z]=[a,b]
  occ=list(s)
  idx={a:i for i,a in enumerate(occ)}
  reverse={}
  for e in v['edges']:
   if e['target_layer']=='direct':
    for z in e['target_ids']:
     reverse.setdefault(z,[]).append(e['source_ids'])
  widx = {w['id']: i for i, w in enumerate(v['source_tokens'])}
  for z,(a,b) in ins.items():
   j=idx[a]
   if j+2>=len(occ) or occ[j+2]!=b:continue
   h=occ[j+1]
   am=(s[a].get('morphology') or '').split('.')
   hm=(s[h].get('morphology') or '').split('.')
   if am[0]!='ART' or not hm[0].startswith('N') or not set(am[1:])<=set(hm[1:]):continue
   ai,hi,bi=[s[x].get('parent_id','') for x in (a,h,b)]
   try:
    ai,hi,bi=[widx[x] for x in (ai,hi,bi)]
   except KeyError:continue
   if [hi,bi]!=[ai+1,ai+2]:continue
   nz=z.rsplit('/',1)[0]+'/'+str(int(z.rsplit('/',1)[1])+1)
   if bys.get(b)!={z} or bys.get(h)!={nz} or reverse[z] not in ([[a,b]],[[b,a]]) or reverse.get(nz)!=[[h]]:continue
   print(r,*(x.split('/src/')[-1] for x in (a,h,b)),z.rsplit('/',1)[1],*(s[x]['surface'] for x in (a,h,b)),t[z],t[nz],sep='\t')
   n+=1
print('total',n,sep='\t')
