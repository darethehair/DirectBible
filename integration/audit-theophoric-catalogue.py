"""Validate the optional study name catalogue without modifying Scripture or rebuilding it.
Usage: python integration/audit-theophoric-catalogue.py [word-search directory].
When supplied, verify all native exemplar references against the exact staged search parts.
"""
import argparse, collections, gzip, hashlib, json, pathlib, re
parser=argparse.ArgumentParser()
parser.add_argument('word_search',nargs='?',type=pathlib.Path)
args=parser.parse_args()
root=pathlib.Path(__file__).resolve().parent
shell=(root/'index.html').read_text()
data=json.loads(shell.split('const dnNames=',1)[1].split(';\nconst dnPerson=',1)[0])
profile_line=next(s for s in shell.splitlines() if s.startswith('const DATA={'))
profiles=json.loads(profile_line[len('const DATA='):].rstrip(';'))
profile_ids={n['id'] for n in profiles['nodes']}
records=set()
refs={}
forms=[]
groups=data['groups']
assert len(groups)==data['stats']['groups']
assert len({g['id'] for g in groups})==len(groups)
assert len(data['uncertain'])==data['stats']['unresolved']
assert len(data['uncertain'])+data['stats']['excluded']+data['stats']['reviewed']==data['stats']['screened']
for group in groups:
 assert group['meaning'] and group['confidence'] in ('secure','qualified') and group['componentIds']
 for form in group['forms']:
  records.add(form['id']);forms.append(form)
  assert ''.join(piece for piece,_ in form['segments'])==form['spelling']
  for _,comp in form['segments']:
   assert comp is None or comp in data['components']
  assert all(k in data['components'] for k in form['componentIds'])
  assert all(p['id'] in profile_ids for p in form.get('profiles',[]))
  refs.setdefault(form['ref'],[]).append(form['id'])
  for x in form.get('otherRefs',[]):refs.setdefault(x['ref'],[])
assert len(forms)==data['stats']['forms']
assert len(records)==data['stats']['reviewed']
assert all(re.match(r'^(nt/[a-z0-9]+/\d+/\d+|(?:mt/wlc|lxx/swete(?:-old-greek)?)/[A-Za-z0-9]+/\d+/\d+|1QIsa-a/Isa/\d+/\d+)$',k) for k in refs)
if args.word_search:
 p=args.word_search; index=json.loads((p/'index.json').read_text())
 found=set(); checked=0
 for w,ed in index['witnesses'].items():
  for part in ed['parts']:
   b=(p/part['file']).read_bytes();assert hashlib.sha256(b).hexdigest()==part['sha256']
   rows=json.loads(gzip.decompress(b));assert len(rows)==part['count'];checked+=len(rows)
   for row in rows:
    rid=row[0]
    if rid not in refs:continue
    found.add(rid)
    ids=set()
    for t in row[5]:
     m=re.match(r'oshb:(\d+)',t)
     if m:ids.add('H'+str(int(m[1])))
     m=re.match(r'G(\d+)',t)
     if m:ids.add('G'+str(int(m[1])))
    assert set(refs[rid])<=ids,(rid,refs[rid],ids)
 assert found==set(refs),(set(refs)-found)
 assert checked==data['stats']['witnessRecords']==55400
 print(f'Validated {checked:,} native records, {len(found)} distinct catalogue example IDs; exact part hashes and identity tags.')
print(f'Validated {len(groups)} name groups, {len(records)} dictionary identities, {len(forms)} forms, {len(profile_ids)} possible profile IDs. All highlighted segments reconstruct original spelling.')
