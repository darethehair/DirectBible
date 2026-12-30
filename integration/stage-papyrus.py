#!/usr/bin/env python3
"""Stage only individually reviewed, licensed biblical papyrus witnesses.
No canonical replacement, inferred fragments, image fetching or release mutation.
The exact raw, first draft and independent review records stay source-repo evidence.
"""
from pathlib import Path
from collections import defaultdict
import gzip,hashlib,json,re,shutil,subprocess,sys
def canonical(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def load(p):return json.loads(Path(p).read_bytes())
def check(source,root=None):
 source=Path(source);assets=source/'papyrus-assets';evidence=source/'papyrus-evidence';data=assets/'data'
 index=load(data/'index.json');assert index['schema']==1 and index['draft'] is False and index['admitted'] is True and index['witnesses']
 assert re.fullmatch(r'[a-f0-9]{40}',index['sourceCommit'])
 refs=defaultdict(list);counts=defaultdict(int);allids=set();seen_groups=set();chapters={}
 assert set(p.name for p in data.iterdir())=={'index.json'}|{v['file'] for v in index['witnesses'].values()}
 for name,row in sorted(index['witnesses'].items()):
  assert re.fullmatch(r'P[1-9][0-9]*',name) and row['file']==name+'.json.gz'
  raw=(data/row['file']).read_bytes();assert len(raw)==row['bytes'] and sha(raw)==row['sha256']
  final=json.loads(gzip.decompress(raw));assert final['publicationStatus']=='reviewed-reconciled' and final['schema']==1 and final['witness']==name
  prov=final['source'];assert prov['revision']==index['sourceCommit'] and prov['license'] in ('CC BY-SA 4.0','CC BY 4.0') and prov['credit'] and prov['url']
  evroot=evidence/name;original=(evroot/'raw.txt').read_bytes();assert sha(original)==prov['sha256'] and len(original)==prov['bytes']
  source_obj=load(evroot/'source.json');draft=load(evroot/'draft.json');review=load(evroot/'review.json');adjudication=load(evroot/'adjudication.json')
  assert source_obj['source']==draft['source']==prov
  assert source_obj['witness']==draft['witness']==name and len(source_obj['groups'])==len(draft['groups'])==len(final['groups'])
  raw_lines=[line.split('\t',1) for line in original.decode('utf-8-sig').splitlines() if line]
  assert raw_lines==[[g['sourceRef'],g['raw']] for g in source_obj['groups']]
  assert adjudication['sourceSHA256']==sha((evroot/'source.json').read_bytes()) and adjudication['draftSHA256']==sha((evroot/'draft.json').read_bytes()) and adjudication['reviewSHA256']==sha((evroot/'review.json').read_bytes())
  assert review and adjudication['reviewerProvenance'] and adjudication['adjudicatorProvenance'] and adjudication['reviewerProvenance']!=adjudication['adjudicatorProvenance']
  localnodes=localletters=0
  assert review['witness']==name and review['sourceFileSHA256']==adjudication['sourceSHA256'] and review['draftFileSHA256']==adjudication['draftSHA256'] and review['rawSHA256']==prov['sha256']
  for s,d,g,a,review_group in zip(source_obj['groups'],draft['groups'],final['groups'],adjudication['groups'],review['groups'],strict=True):
   sid=s['id'];assert sid==d['id']==g['id']==a['id']==review_group['id'] and sid not in seen_groups;seen_groups.add(sid)
   assert review_group['draftSha256']==d['draftSha256'] and review_group['sourceGroupSha256']==s['sourceGroupSha256'] and review_group['disposition'] in ('accept','accept-with-changes') and a['reviewDisposition']==review_group['disposition']
   assert sha(canonical({k:v for k,v in s.items() if k!='sourceGroupSha256'}))==s['sourceGroupSha256']
   stable={k:v for k,v in s.items() if k not in ('literal','direct','reviewReceipt')}
   assert {k:g[k] for k in stable}==stable and {k:d[k] for k in stable}==stable
   take=lambda x:{k:x[k] for k in ('id','sourceGroupSha256','literal','direct','translationNote')}
   assert sha(canonical(take(d)))==d['draftSha256']==g['draftSha256']==a['draftSha256']
   assert a['finalSha256']==sha(canonical(take(g)))
   if 'supplementalReviewSHA256' in a:
    supplement=evroot/'supplemental-review.json';assert sha(supplement.read_bytes())==a['supplementalReviewSHA256']
    correction=next(x for x in load(supplement)['changes'] if x['id']==sid)
    prior=load(evroot/'prior-final-note.json')
    assert sha(canonical(take(prior['group'])))==a['priorFinalSha256']==correction['priorFinalSHA256']
    assert correction['proposedFinalSHA256']==a['finalSha256'] and g['translationNote']==correction['proposedTranslationNote']
    assert {k:v for k,v in take(prior['group']).items() if k!='translationNote'}=={k:v for k,v in take(g).items() if k!='translationNote'}

   assert g['reviewReceipt']=={**a,'reviewSHA256':adjudication['reviewSHA256'],'reviewerProvenance':adjudication['reviewerProvenance'],'adjudicatorProvenance':adjudication['adjudicatorProvenance']}
   nodes={w['id'] for w in g['words']};assert len(nodes)==len(g['words']) and not allids.intersection(nodes);allids.update(nodes)
   for layer in ('literal','direct'):
    assert all(x['text'] and x['nodes'] and set(x['nodes'])<=nodes and x['status'] in ('clear','mixed','uncertain','reconstructed','gap','variant') for x in g[layer])
    assert {n for x in g[layer] for n in x['nodes']}==nodes
   localnodes+=len(nodes);localletters+=g['counts']['survivingIdentifiable']
   native=g.get('nativeId')
   if native:
    assert re.fullmatch(r'nt/[a-z0-9-]+/[1-9][0-9]*/[1-9][0-9]*',native)
    if root:
     _,slug,ch,v=native.split('/');key=(slug,ch)
     if key not in chapters:
      p=Path(root)/'nt/data'/slug/(ch.zfill(2)+'.json')
      chapters[key]=load(p) if p.is_file() else json.loads(gzip.decompress(p.with_suffix('.json.gz').read_bytes()))
     assert any(int(vv['v'])==int(v) for vv in chapters[key]['verses']),native
    refs[native].append({'witness':name,'id':sid,'surviving':g['counts']['survivingIdentifiable']>0})
  assert len(final['groups'])==row['groups'] and localnodes==row['nodes'] and localletters==row['survivingIdentifiable']
  counts['groups']+=row['groups'];counts['nodes']+=localnodes;counts['survivingIdentifiable']+=localletters
 assert dict(refs)==index['verses']
 return dict(counts,witnesses=len(index['witnesses']),nativeVerseLabels=len(refs))
def stage(root,source):
 root,source=Path(root),Path(source)
 counts=check(source,root)
 for name,src in [('papyrus','papyrus-assets'),('ancient-witness','ancient-witness')]:
  out=root/name;assert not out.exists();shutil.copytree(source/src,out)
  assert not any(p.suffix.lower() in ('.jpg','.webp','.jpeg','.png','.tiff') for p in out.rglob('*') if p.is_file())
 for name,flags in [('ot-availability.json',[]),('nt-availability.json',['--nt'])]:
  path=root/'ancient-witness'/name;subprocess.run([sys.executable,str(source/'build-ancient-ot-availability.py'),str(root),str(path),*flags],check=True)
 print('Verified source-aligned NT papyri:',counts)
if __name__=='__main__':
 import sys
 print(check(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else None))
