"""Validate and stage independent, text-only Genesis/Psalms witnesses.

No native reader or manuscript image paths are modified. The published
source data must be completely reconciled against independent AI-review
receipts; these attest recorded process, not human scholarly certification.
"""
from pathlib import Path
import collections,gzip,hashlib,json,re,shutil
PIN='f051578775b77b36164cfa16c402563d7d211a55'
SOURCE_SHA='5f0023c7a0c2b9d5263c491793f389924eb4d95adee2db72cac1f77ba4b6f8fc'
META_SHA='43daf26256d58a2e801ccf3a7ae428ecaf134e050f6d0ce142985ccfceda6d5f'
SCOPES={'Genesis':7902,'Psalms':16941,'additional11Q5':1265}
MODULES={'reader.mjs','state.mjs','native-adapter.mjs','grouped-adapter.mjs','physical-view.mjs','source.json'}
sha=lambda b:hashlib.sha256(b).hexdigest()
def canonical(row):return json.dumps(row,ensure_ascii=False,sort_keys=True,separators=(',',':'))
def review_sha(row):return sha(json.dumps(row,ensure_ascii=False,sort_keys=True).encode())
def check(assets,*,preview=False):
    assets=Path(assets)
    assert set(p.name for p in assets.iterdir())==MODULES|{'data'}
    assert all(not p.is_symlink() for p in assets.rglob('*'))
    index=json.loads((assets/'data/index.json').read_bytes())
    assert index['schema']==1 and index['sourceCommit']==PIN
    assert index['draft'] is preview
    assert index['draftNodes']==26108
    if not preview:assert index['reviewedNodes']==26108
    assert len(index['witnesses'])==65
    info=json.loads((assets/'source.json').read_bytes())
    assert info['commit']==PIN and info['license']=='CC BY-NC 4.0' and info['scope']==SCOPES
    assert 'No photographs' in info['photos']
    names=set()
    nodes={};metadata={};seen_groups=set();bybook=collections.Counter();reviewed=set();refs=collections.defaultdict(list);lxxrefs=collections.defaultdict(list)
    for witness,row in sorted(index['witnesses'].items()):
        file=row['file'];assert re.fullmatch(r'[0-9a-f]+\.json\.gz',file) and file==witness.encode().hex()+'.json.gz'
        assert file not in names;names.add(file)
        raw=(assets/'data'/file).read_bytes();assert sha(raw)==row['sha256']
        data=json.loads(gzip.decompress(raw));assert data['witness']==witness
        groups=data['groups'];assert len(groups)==row['groups'] and sum(len(g['words']) for g in groups)==row['nodes']
        last_sign=-1
        for g in groups:
            assert g['witness']==witness and g['id']==f'dss/etcbc/{witness}/{g["words"][0]["node"]}' and g['id'] not in seen_groups
            seen_groups.add(g['id'])
            ids=[]
            for w in g['words']:
                n=w['node'];assert n not in nodes and w['witness']==witness and w['fragment']==g['fragment'] and w['book']==g['book']
                assert w['slots'] and w['slots'][0]>last_sign
                last_sign=w['slots'][0]
                assert len(w['slots'])==len(w['classes'])
                nodes[n]={k:v for k,v in w.items() if k!='metadata'};metadata[str(n)]=w['metadata'];ids.append(n)
                bybook['Genesis' if w['book']=='Gen' else 'Psalms' if w['book']=='Ps' else 'additional11Q5']+=1
            assigned=[]
            for t in g['translation']:
                tnodes=t['nodes'];assigned+=tnodes
                for layer in ('literal','direct'):
                    span_ids=[n for s in t[layer] for n in s['nodes']]
                    assert sorted(span_ids)==sorted(tnodes)
                    for s in t[layer]:
                        assert s['status'] in ('clear','mixed','uncertain','reconstructed','unrenderable')
                        assert s['text'].strip() or s['status']=='unrenderable' and s.get('note')
                rec=t.get('reviewReceipt')
                if rec:
                    assert rec['nodes']==tnodes and review_sha({k:v for k,v in t.items() if k!='reviewReceipt'})==rec['final_sha256']
                    assert re.fullmatch(r'[0-9a-f]{64}', rec['draft_sha256'])
                    assert rec.get('independent_reviewer_provenance')
                    reviewed.update(tnodes)
                elif not preview:raise AssertionError('Missing independent review receipt '+g['id'])
            assert assigned==ids and g['draftComplete']
            if not preview:assert g['reviewReceipt']==[t['reviewReceipt'] for t in g['translation']]
            locator={'witness':witness,'id':g['id'],'surviving':any(set(w['classes'])&{'C','U'} for w in g['words']),'draftComplete':True}
            if g['mt']:refs[g['mt']].append(locator)
            for l in g['lxx']:lxxrefs[l].append(locator)
    assert names|{'index.json'}==set(p.name for p in (assets/'data').iterdir())
    assert len(nodes)==26108 and bybook==SCOPES and len(seen_groups)==2166
    if not preview:assert len(reviewed)==26108
    assert len(reviewed)==index['reviewedNodes']
    assert sha(''.join(canonical(nodes[n])+'\n' for n in sorted(nodes)).encode())==SOURCE_SHA
    assert sha(canonical(metadata).encode())==META_SHA
    assert refs==index['verses'] and lxxrefs==index['lxxVerses']
    assert len(refs)==1599
    assert sum(any(x['surviving'] for x in g) for id,g in refs.items() if id.startswith('mt/wlc/Gen/'))==317
    assert sum(any(x['surviving'] for x in g) for id,g in refs.items() if id.startswith('mt/wlc/Ps/'))==1193
    # Distinct physical records under the same native reference.
    repeat=[r for r in refs['mt/wlc/Ps/118/29'] if r['witness']=='11Q5']
    assert len(repeat)==2 and len({r['id'] for r in repeat})==2
    return {'nodes':len(nodes),'groups':len(seen_groups),'witnesses':len(names),'reviewed':len(reviewed)}
def verify_mappings(assets,stage_root):
    assets,stage_root=Path(assets),Path(stage_root)
    data=json.loads((assets/'data/index.json').read_bytes())
    corpus=stage_root/'ot/corpus'
    native=json.loads((corpus/'index.json').read_bytes())
    navigation={r['id'] for r in native['navigation']}
    expected=collections.defaultdict(list)
    files=native['parts']['correspondence']
    assert len(files)==1
    raw=(corpus/files[0]['file']).read_bytes()
    assert sha(raw)==data['correspondenceSha256']
    for row in json.loads(gzip.decompress(raw)):
        for id in row['mt']:expected[id].append(row)
    for w in data['witnesses'].values():
        for g in json.loads(gzip.decompress((assets/'data'/w['file']).read_bytes()))['groups']:
            if g['mt']:
                assert g['mt'] in navigation and g['correspondence']==expected[g['mt']]
                assert g['lxx']==sorted({id for r in expected[g['mt']] for id in r['lxx']})
                assert set(g['lxx'])<=navigation
            else:
                assert not g['correspondence'] and not g['lxx']
                if g['extraComparator']:
                    c=g['extraComparator'];assert c['mt']=='mt/wlc/2Sam/23/7' and c['mt'] in navigation
                    assert c['correspondence']==expected[c['mt']] and c['lxx']==sorted({id for r in expected[c['mt']] for id in r['lxx']})

def verify_evidence(assets,evidence):
    assets,evidence=Path(assets),Path(evidence)
    index=json.loads((evidence/'index.json').read_bytes())
    assert index['schema']==1 and index['sourceCommit']==PIN and index['license']=='CC BY-NC 4.0'
    assert set(index['files'])=={'genesis.json.gz','11q5.json.gz','hever.json.gz','psalms-q4.json.gz','psalms-other.json.gz'}
    assert set(p.name for p in evidence.iterdir())==set(index['files'])|{'index.json'}
    prior={}
    for name,row in index['files'].items():
        raw=(evidence/name).read_bytes();assert len(raw)==row['bytes'] and sha(raw)==row['sha256']
        contents=json.loads(gzip.decompress(raw))
        assert contents['schema']==1 and contents['sourceCommit']==PIN and contents['license']=='CC BY-NC 4.0'
        assert len(contents['records'])==row['groups'] and sum(len(x['draft']['nodes']) for x in contents['records'])==row['nodes']
        for x in contents['records']:
            d,r,receipt=x['draft'],x['review'],x['receipt'];ids=tuple(d['nodes'])
            assert ids not in prior and list(ids)==r['nodes']==receipt['nodes']
            assert review_sha(d)==r['draft_sha256']==receipt['draft_sha256']
            assert r.get('review') and receipt.get('independent_reviewer_provenance')
            prior[ids]=receipt
    assert len(prior)==2166
    for file in (assets/'data').glob('*.gz'):
        for g in json.loads(gzip.decompress(file.read_bytes()))['groups']:
            for t in g['translation']:
                assert t['reviewReceipt']==prior.pop(tuple(t['nodes']))
    assert not prior

def stage(root,source):
    root,source=Path(root),Path(source)
    assets=source/'dss-assets'
    result=check(assets)
    verify_mappings(assets,root)
    verify_evidence(assets,source/'dss-evidence')
    out=root/'dss'
    assert not out.exists()
    shutil.copytree(assets,out)
    print('Verified text-only DSS witness companion:',result)
if __name__=='__main__':
    import sys
    print(check(Path(sys.argv[1]),preview='--preview' in sys.argv[2:]))
