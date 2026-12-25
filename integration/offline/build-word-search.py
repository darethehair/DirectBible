#!/usr/bin/env python3
"""Derived text-only per-part search projections of exact staged native readers.

No translation, source or audio changes. Keep the original native data for
word details. Each projected file identifies the exact native dependency.
"""
import json, gzip, hashlib, sys, re, base64, unicodedata
from pathlib import Path
from collections import defaultdict
from itertools import groupby
def need(ok,msg):
    if not ok: raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def dump(x):return (json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
def read(p):return json.loads(p.read_bytes())
def gz(p):return json.loads(gzip.decompress(p.read_bytes()))
TRANSLIT=dict(zip('אבגדהוזחטיכךלמםנןסעפףצץקרשת','ʾ b g d h w z ḥ ṭ y k k l m m n n s ʿ p p ṣ ṣ q r š t'.split()))
def render_roman(s):return ''.join(TRANSLIT.get(c,c) for c in s)
def join(ts):return ''.join(t['text']+t.get('after','') for t in ts)
def parent_roman(v):
 layer=v['layers']['transliteration'];tokens={t['id']:t for t in layer['tokens']};edges=defaultdict(list)
 for e in v['edges']:
  if e['target_layer']=='transliteration':
   for sid in e['source_ids']:edges[sid].extend(e['target_ids'])
 result=[]
 for parent in v['source_tokens']:
  ids={parent['id'],*(c['id'] for c in parent.get('components',[]))}
  found=sorted({t for sid in ids for t in edges[sid] if t in tokens},key=lambda t:tokens[t]['start'])
  if not found:continue
  items=[tokens[t] for t in found if tokens[t]['kind']!='punctuation']
  if items:result.append([''.join(t['surface'] for t in items),items[0]['start'],items[-1]['end']])
 return result
def ascii_presence(rows):
 # Conservative absence filter only for letter-only ASCII searches. Removing
 # separators can add false positives, never removes a matching trigram.
 bits=bytearray((26**3+7)//8)
 seen=set()
 def normalize(s):
  return re.sub('[^a-z]','',unicodedata.normalize('NFD',s).lower().replace('ə','e'))
 for r in rows:
  # Keep raw display, exact component forms, dictionary IDs and the native
  # word-group roman alternatives. Greek ch/kh and plain vowels are safe
  # because the browser uses query variants for the candidate filter.
  for part in [*r[1:5],*r[5],*r[6],*(t[0] for t in r[8])]:
   text=normalize(part)
   seen.update(text[i:i+3] for i in range(len(text)-2))
 for t in seen:
  i=(ord(t[0])-97)*676+(ord(t[1])-97)*26+ord(t[2])-97
  bits[i//8]|=1<<(i%8)
 return base64.b64encode(bits).decode('ascii')
def build(root,out):
 root=Path(root);out=Path(out)
 need(not out.exists(),'search output must be new')
 out.mkdir(parents=True)
 manifest={'schema':1,'witnesses':{k:{'parts':[],'count':0} for k in ('mt','lxx','scroll','nt')}}
 ids=set();counts=defaultdict(int)
 def put(w,key,rows,dependencies):
  if not rows:return
  need(len({r[0] for r in rows})==len(rows) and not any(r[0] in ids for r in rows),key)
  ids.update(r[0] for r in rows)
  need(all(len(r)==9 and isinstance(r[0],str) for r in rows),key)
  blob=gzip.compress(dump(rows),compresslevel=6,mtime=0);name=f'{w}-{key}-{sha(blob)}.json.gz'
  (out/name).write_bytes(blob)
  meta={'file':name,'sha256':sha(blob),'bytes':len(blob),'count':len(rows),'native':dependencies,'asciiPresence':ascii_presence(rows)}
  manifest['witnesses'][w]['parts'].append(meta);manifest['witnesses'][w]['count']+=len(rows)
 # One projection per existing OT shard, partition MT versus LXX without retaining all verses.
 ix=read(root/'ot/corpus/index.json')
 for book,group in groupby(ix['parts']['verses'],key=lambda p:p['book']):
  by=defaultdict(list);deps=defaultdict(list)
  for part in group:
   path='ot/corpus/'+part['file']; b=(root/path).read_bytes()
   need(sha(b)==part['file'][7:71],path)
   native=json.loads(gzip.decompress(b));need(len(native)==part['count'],path)
   part_counts=defaultdict(int)
   for v in native:
    w=v['id'].split('/')[0];need(w in ('mt','lxx'),v['id'])
    components=[c for p in v['source_tokens'] for c in p.get('components',[]) if c.get('language')]
    original_forms=list(dict.fromkeys([p['surface'] for p in v['source_tokens'] if p.get('language')]+[c['surface'] for c in components]))
    lemmas=list(dict.fromkeys(c['lemma_id'] for c in components if c.get('lemma_id')))
    layers=v['layers']
    by[w].append([v['id'], v['source_text'],layers['transliteration']['text'],layers['literal']['text'],layers['direct']['text'],lemmas,original_forms,len(deps[w]),parent_roman(v) if w=='mt' else []])
    part_counts[w]+=1
   for w,n in part_counts.items():deps[w].append({'path':path,'sha256':sha(b),'count':n})
  for w,rows in by.items():put(w,book.lower(),rows,deps[w])
 # Existing NT concordance provides verified dictionary identities, not an
 # inferred cross-witness mapping. Literal search is derived from exact chapters.
 nt=read(root/'nt/concordance-index.json');need(nt['schema']==4,'NT index schema')
 ref_index={(slug,int(ch),int(v)):i for i,(slug,ch,v,*_) in enumerate(nt['refs'])}
 need(len(ref_index)==7939,'NT refs')
 books=read(root/'nt/data/books.json')['books']
 for book in books:
  slug=book['slug'];rows=[];deps=[]
  for ch in sorted((root/'nt/data'/slug).glob('*.json.gz')):
   if not re.fullmatch(r'\d+\.json\.gz',ch.name):continue
   path=ch.relative_to(root).as_posix();chapter=int(ch.name.split('.')[0]);raw=ch.read_bytes();data=json.loads(gzip.decompress(raw));deps.append({'path':path,'sha256':sha(raw),'count':len(data['verses'])})
   for v in data['verses']:
    number=int(v['v']);i=ref_index[slug,chapter,number]
    need(nt['refs'][i][3]==v['dgt'],(slug,chapter,number,'direct mismatch'))
    lemmas=list(nt['lexicalPositions'].get(str(i),{}))
    rows.append([f'nt/{slug}/{chapter}/{number}',v['greek'],join(v['alignment']['translit']),v['literal'],v['dgt'],lemmas,[],len(deps)-1,[]])
  put('nt',slug,rows,deps)
 # Scroll occurrence IDs and authored spans retained; identity search is only
 # enabled if a standardized dictionary identity exists (none in this witness).
 scroll_rows=[];scroll_deps=[]
 for ch in range(1,67):
  path=f'isaiah-scroll/chapters/{ch}.json';rows=[];raw=(root/path).read_bytes()
  for _,r in sorted(json.loads(raw).items(),key=lambda x:int(x[0])):
   v=r.get('witness')
   if not v:continue
   original=''.join(t['marked']+t.get('after','') for t in v['tokens'])
   literal=''.join(t['text'] for t in r.get('literalSpans',[]))
   need(v['directDraft']==''.join(s['text'] for s in v['alignment']['spans']),v['id'])
   rows.append([v['id'],original,render_roman(original),literal,v['directDraft'],[],[],len(scroll_deps),[]])
  scroll_rows.extend(rows);scroll_deps.append({'path':path,'sha256':sha(raw),'count':len(rows)})
 put('scroll','isaiah',scroll_rows,scroll_deps)
 for w,expect in [('mt',23213),('lxx',22958),('nt',7939),('scroll',1290)]:
  need(manifest['witnesses'][w]['count']==expect,(w,manifest['witnesses'][w]['count']))
 manifest['witnesses']['scroll']['identityUnavailable']=True
 manifest['ntDictionaryIndex']={'path':'nt/concordance-index.json','sha256':sha((root/'nt/concordance-index.json').read_bytes())}
 (out/'index.json').write_bytes(dump(manifest))
 print('Search projection counts:',{w:(x['count'],len(x['parts']),sum(p['bytes'] for p in x['parts'])) for w,x in manifest['witnesses'].items()})
if __name__=='__main__':
 if len(sys.argv)!=3:raise SystemExit('usage: build-word-search.py ROOT OUT')
 build(Path(sys.argv[1]),Path(sys.argv[2]))
