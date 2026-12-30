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
def reader_proof(assets,evidence,expected):
 current=sha((assets/'reader.mjs').read_bytes())
 if current==expected:return True
 archive=evidence/'renderer-review/prior-reviewed-reader.mjs';receipt=evidence/'renderer-review/metadata-renderer-review.json'
 if not (archive.is_file() and receipt.is_file()):return False
 r=load(receipt)
 if not (sha(archive.read_bytes())==expected==r['priorReaderSHA256'] and r['disposition']=='accept' and r['oldGapChecksPassed'] and r['p66MetadataChecksPassed'] and r['ordinaryRowsUnchanged']):return False
 if current==r['currentReaderSHA256']:return True
 prior=evidence/'renderer-review/metadata-reviewed-reader.mjs';edit=evidence/'renderer-review/editorial-renderer-adjudication.json';dom=evidence/'renderer-review/editorial-label-dom-results.json'
 if not all(x.is_file() for x in (prior,edit,dom)):return False
 b=load(edit);return (sha(prior.read_bytes())==r['currentReaderSHA256']==b['priorReaderSHA256'] and current==b['currentReaderSHA256'] and sha(dom.read_bytes())==b['domEvidenceSHA256'] and b['disposition']=='accept' and b['ordinaryRowsUnchanged'] and b['ordinaryRowsChecked']>=2200 and b['editorialLabelChecksPassed'] and b['cacheEvictionPassed'])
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
   absent=s['raw'].strip()=='-' and all(w['metadata']['negativeFlag'] and not w['glyphs'] for w in s['words'])
   assert review_group['draftSha256']==d['draftSha256'] and review_group['sourceGroupSha256']==s['sourceGroupSha256'] and (review_group['disposition'] in ('accept','accept-with-changes','accept-absence-not-for-display','source-absent') or review_group['disposition']=='hold' and ('abbreviationSupplementSHA256' in a or name=='P28' and 'provenanceSupplementSHA256' in a)) and a['reviewDisposition']==review_group['disposition']
   if absent:assert not s['counts']['survivingIdentifiable'] and all(x['status']=='gap' for k in ('literal','direct') for x in g[k])
   else:assert review_group['disposition'] not in ('accept-absence-not-for-display','source-absent')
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

   if 'gapSupplementReviewSHA256' in a:
    sr=evroot/'gap-supplement-review.json';sp=evroot/'gap-supplement-proposals.json'
    assert sha(sr.read_bytes())==a['gapSupplementReviewSHA256'] and sha(sp.read_bytes())==a['gapSupplementProposalsSHA256']
    srdata=load(sr);assert srdata['inputs']['next-candidate/GAP-ALIGNMENT-PROPOSALS.json']==sha(sp.read_bytes())
    assert reader_proof(assets,evidence,srdata['inputs']['next-candidate/integration/papyrus-assets/reader.mjs'])
    rrow=next(x for x in srdata['proposals'] if x['id']==sid);q=next(x for x in load(sp)['changes'] if x['id']==sid);prior=next(x for x in load(evroot/'prior-gap-final.json') if x['id']==sid)
    assert sha(canonical(prior))==a['priorGapFinalSha256']==rrow['priorFinalSHA256']==q['priorFinalSHA256']
    assert a['finalSha256']==rrow['proposedFinalSHA256']==q['proposedFinalSHA256']
    assert prior['direct']==review_group['proposedDirect'] and prior['literal']==review_group['proposedLiteral'] and prior['translationNote']==review_group['proposedTranslationNote']
    assert g['direct']==q['proposedDirect'] and g['literal']==prior['literal'] and g['translationNote']==q['proposedTranslationNote']
    assert q['sourceGroupSHA256']==s['sourceGroupSha256']==rrow['sourceGroupSHA256']
   if 'p32GapSupplementSHA256' in a:
    rr=evroot/'p32-gap-supplement.json';priorad=evroot/'prior-p32-adjudication.json';assert sha(rr.read_bytes())==a['p32GapSupplementSHA256']
    r=load(rr);assert sha(canonical({k:v for k,v in r.items() if k!='receiptSHA256'}))==r['receiptSHA256']
    assert reader_proof(assets,evidence,r['readerSHA256']) and sha(priorad.read_bytes())==r['priorAdjudicationSHA256'] and r['priorReviewSHA256']==adjudication['reviewSHA256']
    prior=r['priorFinal'];assert sha(canonical(prior))==a['priorP32FinalSHA256']==r['priorFinalSHA256'] and a['finalSha256']==r['proposedFinalSHA256'];assert prior['direct']==review_group['proposedDirect'] and prior['literal']==review_group['proposedLiteral'] and prior['translationNote']==review_group['proposedTranslationNote'];assert g['direct']==r['proposedDirect'] and g['literal']==prior['literal'] and g['translationNote']==r['proposedTranslationNote'] and r['sourceGroupSHA256']==s['sourceGroupSha256']
   if 'p66GapSupplementSHA256' in a:
    rr=evroot/'gap-supplement.json';assert sha(rr.read_bytes())==a['p66GapSupplementSHA256'];doc=load(rr);r=next(x for x in doc['changes'] if x['id']==sid)
    assert sha(canonical({k:v for k,v in r.items() if k!='supplementSha256'}))==r['supplementSha256'] and reader_proof(assets,evidence,doc['inputs']['readerSha256'])
    prior=r['priorFinal'];assert sha(canonical(prior))==a['priorP66FinalSHA256']==r['priorFinalSha256'] and a['finalSha256']==r['proposedFinalSha256'];assert prior['direct']==review_group['proposedDirect'] and prior['literal']==review_group['proposedLiteral'] and prior['translationNote']==review_group['proposedTranslationNote'];assert g['direct']==r['proposedDirect'] and g['literal']==prior['literal'] and g['translationNote']==r['proposedTranslationNote'] and r['sourceGroupSha256']==s['sourceGroupSha256'] and r['originalReviewSha256']==review_group['reviewSha256']
   if 'sourceDisplayPolicy' in g:
    assert g['sourceDisplayPolicy']==a['primaryMetadataPolicy']=='metadata-only-primary-unadmitted' and not g['counts']['survivingIdentifiable']
    assert any(v['hand']!=x['primaryHand'] and v['words'] for x in s['corrections'] for v in x['variants'])
    complete=evroot/'review-completion.json';assert sha(complete.read_bytes())==a['completionReviewSHA256'];record=next(x for x in load(complete)['metadataOnly'] if x['id']==sid)
    assert not record['availability'] and record['sourceGroupSha256']==s['sourceGroupSha256'] and record['reviewSha256']==review_group['reviewSha256']
   if 'abbreviationSupplementSHA256' in a:
    rr=evroot/'unresolved-abbreviation-supplement.json';assert sha(rr.read_bytes())==a['abbreviationSupplementSHA256'];doc=load(rr);r=next(x for x in doc['groups'] if x['id']==sid)
    assert sha(canonical({k:v for k,v in r.items() if k!='supplementSha256'}))==r['supplementSha256'] and r['priorReviewFileSha256']==adjudication['reviewSHA256'] and r['priorReviewSha256']==review_group['reviewSha256'] and r['draftSha256']==d['draftSha256'] and r['sourceGroupSha256']==s['sourceGroupSha256']
    assert a['supplementDisposition']==r['proposedDisposition']=='accept-with-changes-non-expansion' and g['direct']==r['proposedDirect'] and g['literal']==r['proposedLiteral'] and g['translationNote']==r['proposedTranslationNote']
    labelnode=next(w for w in g['words'] if w['id']==r['sourceNodeId']);assert labelnode['raw']==r['sourceRaw'] and labelnode['status']==r['sourceGlyphStatus']=='clear' and labelnode['metadata']['nomenSacrum']
    for layer in ('literal','direct'):assert next(z for z in g[layer] if labelnode['id'] in z['nodes'])['text']=='[unresolved sacred abbreviation]'
    edit=load(evidence/'renderer-review/editorial-renderer-adjudication.json');assert edit['sourceReviewerSupplementSHA256']==sha(rr.read_bytes()) and edit['editorialLabelChecksPassed'] and edit['currentReaderSHA256']==sha((assets/'reader.mjs').read_bytes())
   if 'provenanceSupplementSHA256' in a:
    pr=evroot/'provenance-supplement.json';assert name in ('P28','P139') and sha(pr.read_bytes())==a['provenanceSupplementSHA256'];pdoc=load(pr);rec=next(x for x in pdoc['witnesses'] if x['witness']==name);assert rec['disposition']=='accept-text-provenance-only' and rec['priorReviewSHA256']==adjudication['reviewSHA256'] and rec['sourceFileSHA256']==adjudication['sourceSHA256'] and len(rec['sources'])>=2
    assert g['direct']==review_group['proposedDirect'] and g['literal']==review_group['proposedLiteral'] and g['translationNote']==review_group['proposedTranslationNote']
   assert g['reviewReceipt']=={**a,'reviewSHA256':adjudication['reviewSHA256'],'reviewerProvenance':adjudication['reviewerProvenance'],'adjudicatorProvenance':adjudication['adjudicatorProvenance']}
   nodes={w['id'] for w in g['words']};assert len(nodes)==len(g['words']) and not allids.intersection(nodes);allids.update(nodes)
   for layer in ('literal','direct'):
    byid={w['id']:w for w in g['words']}
    def layout_only(w):return w['status']=='gap' and not w['glyphs'] and bool(w['events']) and all(e['marker'] in ('/','|','\\') and e['count'] is None for e in w['events']) and not w['metadata'].get('negativeFlag')
    assert all(x['nodes'] and set(x['nodes'])<=nodes and x['status'] in ('clear','mixed','uncertain','reconstructed','gap','variant') and (x['text'] or x['status']=='gap' and (all(layout_only(byid[i]) for i in x['nodes']) or absent and all(byid[i]['metadata'].get('negativeFlag') and not byid[i]['glyphs'] for i in x['nodes']))) for x in g[layer])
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
def photo_validation(source):
 from importlib.util import spec_from_file_location,module_from_spec
 path=source/'papyrus-photo-validation.py'
 spec=spec_from_file_location('papyrus_photo_validation',path);mod=module_from_spec(spec);spec.loader.exec_module(mod)
 return mod.validate(source/'papyrus-assets/photos',source/'papyrus-photo-admission.json',source/'papyrus-assets/data')
def stage(root,source):
 root,source=Path(root),Path(source)
 counts=check(source,root)
 admitted_photos=photo_validation(source)
 # Protect admission with the real approved source and deliberate corruptions.
 if admitted_photos:
  subprocess.run([sys.executable,str(source/'papyrus-photo-validation.test.py'),str(source/'papyrus-assets/photos'),str(source/'papyrus-photo-admission.json'),str(source/'papyrus-assets/data')],check=True)
 for name,src in [('papyrus','papyrus-assets'),('ancient-witness','ancient-witness')]:
  out=root/name;assert not out.exists();shutil.copytree(source/src,out)
  actual={p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()}
  allowed={'markers.mjs'}
  if name=='papyrus':
   allowed={'controls.mjs','grouped-adapter.mjs','native-adapter.mjs','physical-view.mjs','presentation.mjs','publication.mjs','reader.mjs','source.json','state.mjs'}
   index=load(source/src/'data/index.json')
   allowed|={'data/index.json'}|{'data/'+v['file'] for v in index['witnesses'].values()}
   if (source/src/'photos').exists():allowed|={'photos/index.json','photos.mjs'}|{'photos/'+p for p in admitted_photos}
  if actual!=allowed:raise ValueError('Unadmitted or missing papyrus/marker assets: '+str(actual^allowed))
 for name,flags in [('ot-availability.json',[]),('nt-availability.json',['--nt'])]:
  path=root/'ancient-witness'/name;subprocess.run([sys.executable,str(source/'build-ancient-ot-availability.py'),str(root),str(path),*flags],check=True)
 print('Verified source-aligned NT papyri:',counts)
if __name__=='__main__':
 import sys
 print(check(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else None));print('Admitted photo assets:',len(photo_validation(Path(sys.argv[1]))))
