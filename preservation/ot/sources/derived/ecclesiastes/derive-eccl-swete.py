"""Derive native-numbered Swete Ecclesiastes TEI from fixed OpenLXX diplomatic leaves."""
from pathlib import Path
from xml.etree import ElementTree as E
from collections import Counter
import csv,hashlib,re,sys
here=Path(__file__).resolve().parent
ns='http://www.tei-c.org/ns/1.0'
E.register_namespace('',ns)
def q(tag):return f'{{{ns}}}{tag}'
def add(el,tag,**kw):return E.SubElement(el,q(tag),kw)
root=E.Element(q('TEI')); head=add(root,'teiHeader'); desc=add(head,'fileDesc')
ts=add(desc,'titleStmt');add(ts,'title').text='Ecclesiastes in the Septuagint, Swete, volume II'
add(ts,'editor').text='Henry Barclay Swete'
ps=add(desc,'publicationStmt');add(add(ps,'availability',status='free'),'licence',target='https://creativecommons.org/publicdomain/zero/1.0/').text='CC0 1.0'
sd=add(desc,'sourceDesc')
add(sd,'p').text='OpenLXX diplomatic Swete volume II leaves 0500–0525, revision 3cdcb910b1574976428fc24c1914f42267411c47, with original Swete numbering. See https://github.com/openlxx/openlxx.org/tree/3cdcb910b1574976428fc24c1914f42267411c47/data/sources/swete/pages/eccl'
edition=add(add(add(root,'text'),'body'),'div',type='edition',n='urn:cts:greekLit:tlg0527.tlg030.swete-openlxx-grc1')
records={};ch=0;v=None;chapter=None;verse=None;body=[]
counts=Counter()
layout_joins=[]
paths=sorted((here/'pages').glob('*.txt'))
assert [x.name for x in paths]==[f'v2-{i:04}.txt' for i in range(500,526)]
digests=dict((p.split(maxsplit=1)[1],p.split()[0]) for p in (here/'eccl-pages.sha256').read_text().splitlines())
for p in paths:
 data=p.read_bytes()
 assert hashlib.sha256(data).hexdigest()==digests['pages/'+p.name],p
 # Rejoin words broken by printed line-wrap hyphens. A lexical hyphen
 # or a boundary with another reference marker is never removed.
 raw=data.decode()
 def join_wrap(match):
  layout_joins.append((p.name,match[1]+match[2]))
  return match[1]+match[2]
 raw=re.sub(r'(\w+)-\n\{S2\}(\w+)',join_wrap,raw)
 for line in raw.splitlines():
  if not line or line.startswith('#'):continue
  for tok in re.split(r'(\{[^{}]+\})',line):
   if not tok:continue
   if tok.startswith('{'):
    m=tok[1:-1]
    if re.fullmatch(r'C\d+',m):
     assert int(m[1:])==ch+1,m
     ch+=1;v=None;verse=None
     chapter=add(edition,'div',type='textpart',subtype='chapter',n=str(ch))
    elif re.fullmatch(r'\d+',m):
     n=int(m);assert n==(v or 0)+1,(ch,n,v)
     v=n
     verse=add(chapter,'div',type='textpart',subtype='verse',n=m)
     records[ch,v]=verse;counts[ch]+=1
    elif not re.fullmatch(r'S\d*|=\d+:\d+',m):
     raise ValueError((p,m))
   elif tok.strip():
    assert verse is not None,(p,ch,v,tok)
    add(verse,'l').text=tok.strip()
    body.append(tok.strip())
assert layout_joins==[('v2-0503.txt','ἀφροσύνην'),('v2-0505.txt','περιλήμψεως'),('v2-0510.txt','δικαιοσύνης')]
assert ch==12 and all(len(v) for v in records.values())
assert len(records)==222 and counts[4]==17 and counts[5]==19 and counts[7]==30
# Verify the exact ordered lexical token stream against the publisher's
# separately compiled TSV. Use its text only for a cross-check, not the IDs.
def words(s):
 return [word for token in s.split() if (word:=''.join(c for c in token if c.isalpha()))]
tsv=here/'28-eccl.tsv'
assert hashlib.sha256(tsv.read_bytes()).hexdigest()=='2c1f27974c25cad78fa904a5a11819b87f3fee4698f090e9a761f4beb9aa4592'
with tsv.open(encoding='utf-8') as f:
 reference=' '.join(row['text'] for row in csv.DictReader(f,delimiter='\t'))
left,right=words(' '.join(body)),words(reference)
if left!=right:
 import difflib
 for op,i,j,k,l in difflib.SequenceMatcher(None,left,right,autojunk=False).get_opcodes():
  if op!='equal':print(op,left[i:j],right[k:l],file=sys.stderr)
 raise SystemExit('Publisher running-text lexical check differs')
E.indent(root,space='  ')
E.ElementTree(root).write(here/'swete-ecclesiastes.xml',encoding='utf-8',xml_declaration=True)
print(f'Exact ordered lexical tokens in all {len(records)} native verses agrees with the publisher TSV.')
print(dict(sorted(counts.items())))
