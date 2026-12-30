"""Validate and stage independent, text-only biblical DSS witnesses.

No native reader or manuscript image paths are modified. The published
source data must be completely reconciled against independent AI-review
receipts; these attest recorded process, not human scholarly certification.
"""
from pathlib import Path
import collections,gzip,hashlib,json,re,shutil
PIN='f051578775b77b36164cfa16c402563d7d211a55'
SOURCE_SHA='6b8a916aed298c1c94bfa8915e49c0ab1947c26b73f0d42d82d4297e463e24ec'
META_SHA='211c829eeea3b4a831049a372fc91721d2cec189e2003b0144b0990d3eaaa51d'
SCOPES={'Genesis':7809,'Psalms':16890,'additional11Q5':1265}
BASE_GROUP_SHA='42a8112be746ba610df4d25c3f1665579db89b950f2adda5e6a5021d0a4aea66'
MODULES={'reader.mjs','state.mjs','native-adapter.mjs','grouped-adapter.mjs','physical-view.mjs','book-catalog.mjs','source.json'}
EXPANSION_PINS_SHA='1a8b74f14d95a2c1342a3e5d39a2b583fbe9bea0cb8facb6fe219b285bdf2b17'
BASE_EVIDENCE={'genesis.json.gz','11q5.json.gz','hever.json.gz','psalms-q4.json.gz','psalms-other.json.gz'}
ALIASES={'Ex':'Exod','Is':'Isa','Est':'Esth'}
def expanded_pins():
    raw=(Path(__file__).resolve().parent/'dss-expanded-source-pins.json').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==EXPANSION_PINS_SHA
    pin=json.loads(raw)
    assert pin['schema']==1 and pin['sourceCommit']==PIN
    assert len(pin['partitions'])==250 and sum(x['nodes'] for x in pin['partitions'].values())==163435
    assert sum(x['nodes']-x['admitted']['nodes'] for x in pin['partitions'].values())==1199
    assert sum(x['admitted']['nodes'] for x in pin['partitions'].values())==162236
    assert all(sum(len(g['nodeIds']) for g in p['held'])==p['nodes']-p['admitted']['nodes'] and p['groups']-p['admitted']['groups']==len(p['held']) for p in pin['partitions'].values())
    return pin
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
    if not preview:assert index['reviewedNodes']==index['draftNodes']
    pins=expanded_pins()
    assert index['correspondenceSha256']==pins['correspondenceSha256']
    if index['draftNodes']>25964:
        assert all(index['featurePins'].get(k)==v for k,v in {**pins['sourceFeaturePins'],**pins['metadataFeaturePins']}.items())
    assert len(index['witnesses'])>=65
    info=json.loads((assets/'source.json').read_bytes())
    assert info['commit']==PIN and info['license']=='CC BY-NC 4.0' and isinstance(info['scope'],dict)
    assert 'No photographs' in info['photos']
    names=set()
    nodes={};metadata={};seen_groups=set();bybook=collections.Counter();reviewed=set();refs=collections.defaultdict(list);lxxrefs=collections.defaultdict(list)
    base_nodes={};base_metadata={};base_groups=set();base_witnesses=set();base_counts=collections.Counter()
    new_words=collections.defaultdict(list);new_meta=collections.defaultdict(dict);new_groups=collections.defaultdict(list)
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
            is_new='mtNativeId' in g['words'][0]
            assert all(('mtNativeId' in w)==is_new for w in g['words'])
            if is_new:
                key=witness+'|'+g['book'];assert key in pins['partitions'],key
                assert not pins['partitions'][key]['blockedProvenance'],('Blocked provenance',key)
                assert g.get('extraComparator') is None
                assert all(w['mtNativeId']==g['mt'] and w['reference']==g['ref'] for w in g['words'])
                assert g['lines']==list(dict.fromkeys(w['line'] for w in g['words']))
            else:
                base_groups.add(g['id']);base_witnesses.add(witness)
            for w in g['words']:
                n=w['node'];assert n not in nodes and w['witness']==witness and w['fragment']==g['fragment'] and w['book']==g['book']
                assert w['slots'] and w['slots'][0]>last_sign
                last_sign=w['slots'][0]
                assert len(w['slots'])==len(w['classes'])
                nodes[n]={k:v for k,v in w.items() if k!='metadata'};metadata[str(n)]=w['metadata'];ids.append(n)
                if is_new:
                    new_words[key].append(nodes[n]);new_meta[key][str(n)]=metadata[str(n)]
                    bybook[w['book']]+=1
                else:
                    bucket='Genesis' if w['book']=='Gen' else 'Psalms' if w['book']=='Ps' else 'additional11Q5'
                    base_nodes[n]=nodes[n];base_metadata[str(n)]=metadata[str(n)];base_counts[bucket]+=1;bybook[bucket]+=1
            if is_new:new_groups[key].append(ids)
            assigned=[]
            for t in g['translation']:
                tnodes=t['nodes'];assigned+=tnodes
                if is_new:assert t['witness']==g['witness'] and t['book']==g['book'] and t['fragment']==g['fragment'] and t['reference']==g['ref'] and t['mtNativeId']==g['mt']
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
    assert len(base_nodes)==25964 and base_counts==SCOPES and len(base_groups)==2155 and len(base_witnesses)==65
    assert sha(canonical(sorted(base_groups)).encode())==BASE_GROUP_SHA
    assert sha(''.join(canonical(base_nodes[n])+'\n' for n in sorted(base_nodes)).encode())==SOURCE_SHA
    assert sha(canonical(base_metadata).encode())==META_SHA
    for key,words in new_words.items():
        pin=pins['partitions'][key]['admitted']
        assert len(words)==pin['nodes'] and len(new_groups[key])==pin['groups'],('Partial source partition',key)
        assert sha(''.join(canonical(w)+'\n' for w in sorted(words,key=lambda w:w['node'])).encode())==pin['sourceSha256'],key
        assert sha(canonical(new_meta[key]).encode())==pin['metadataSha256'],key
        assert sha(canonical(new_groups[key]).encode())==pin['groupSha256'],key
    assert len(nodes)==index['draftNodes']==sum(bybook.values())
    assert bybook==info['scope']
    expected_scope={('Gen' if k=='Genesis' else 'Ps' if k=='Psalms' else '11Q5-extra' if k=='additional11Q5' else k):v for k,v in bybook.items()}
    assert index['scope']==expected_scope
    if not preview:assert len(reviewed)==len(nodes)
    assert len(reviewed)==index['reviewedNodes']
    assert refs==index['verses'] and lxxrefs==index['lxxVerses']
    assert sum(id.startswith(('mt/wlc/Gen/','mt/wlc/Ps/')) for id in refs)==1596
    assert sum(any(x['surviving'] for x in g) for id,g in refs.items() if id.startswith('mt/wlc/Gen/'))==314
    assert sum(any(x['surviving'] for x in g) for id,g in refs.items() if id.startswith('mt/wlc/Ps/'))==1193
    # Distinct physical records under the same native reference.
    repeat=[r for r in refs['mt/wlc/Ps/118/29'] if r['witness']=='11Q5']
    assert len(repeat)==2 and len({r['id'] for r in repeat})==2
    return {'nodes':len(nodes),'groups':len(seen_groups),'witnesses':len(names),'reviewed':len(reviewed),'expandedPartitions':len(new_words),'expandedNodes':sum(len(v) for v in new_words.values()),'remainingEligibleNodes':162236-sum(len(v) for v in new_words.values()),'blockedProvenanceNodes':1199,'priorQuarantinedNodes':144}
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
    assert BASE_EVIDENCE<=set(index['files'])
    assert all(re.fullmatch(r'[A-Za-z0-9_-]+\.json\.gz',name) for name in index['files'])
    assert set(p.name for p in evidence.iterdir())==set(index['files'])|{'index.json'}
    prior={};base=0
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
            if name in BASE_EVIDENCE:base+=1
            else:
                assert review_sha(r)==receipt['review_sha256']
                q=x.get('changedLayerRecheck')
                if receipt.get('changed_layer_recheck_sha256'):
                    assert q and list(ids)==q['priorFinal']['nodes']==q['recheck']['nodes']
                    assert review_sha(q['priorFinal'])==q['recheck']['final_sha256']==receipt['original_final_sha256']
                    assert review_sha(q['recheck'])==receipt['changed_layer_recheck_sha256']
                    assert q['finalSHA256']==receipt['final_sha256']
                elif q:raise AssertionError('Unexpected changed-layer recheck record')
            prior[ids]=receipt
    assert base==2155
    for file in (assets/'data').glob('*.gz'):
        for g in json.loads(gzip.decompress(file.read_bytes()))['groups']:
            for t in g['translation']:
                assert t['reviewReceipt']==prior.pop(tuple(t['nodes']))
    assert not prior

def build_catalog(assets,stage_root):
    native=json.loads((Path(stage_root)/'ot/corpus/index.json').read_bytes())
    total=collections.Counter(r['id'].split('/')[2] for r in native['navigation'] if r['id'].startswith('mt/wlc/'))
    index=json.loads((Path(assets)/'data/index.json').read_bytes())
    mapped={id.split('/')[2] for id in list(index['verses'])+list(index['lxxVerses'])}
    books=collections.defaultdict(set);book_nodes=collections.Counter()
    for witness,row in index['witnesses'].items():
        for g in json.loads(gzip.decompress((Path(assets)/'data'/row['file']).read_bytes()))['groups']:
            # Legacy 11Q5 additional compositions remain in the Psalms physical
            # witness browser, not represented as a new aligned canonical book.
            code=g['mt'].split('/')[2] if g['mt'] else ALIASES.get(g['book'],g['book']) if 'mtNativeId' in g['words'][0] else None
            if code:
                assert code in total,code
                books[code].add(witness);book_nodes[code]+=len(g['words'])
    # Use exact canonical app book label table, verified independently below.
    names=dict([('Gen','Genesis'),('Exod','Exodus'),('Lev','Leviticus'),('Num','Numbers'),('Deut','Deuteronomy'),('Josh','Joshua'),('Judg','Judges'),('Ruth','Ruth'),('1Sam','1 Samuel'),('2Sam','2 Samuel'),('1Kgs','1 Kings'),('2Kgs','2 Kings'),('1Chr','1 Chronicles'),('2Chr','2 Chronicles'),('Ezra','Ezra'),('Neh','Nehemiah'),('Esth','Esther'),('Job','Job'),('Ps','Psalms'),('Prov','Proverbs'),('Eccl','Ecclesiastes'),('Song','Song of Songs'),('Isa','Isaiah'),('Jer','Jeremiah'),('Lam','Lamentations'),('Ezek','Ezekiel'),('Dan','Daniel'),('Hos','Hosea'),('Joel','Joel'),('Amos','Amos'),('Obad','Obadiah'),('Jonah','Jonah'),('Mic','Micah'),('Nah','Nahum'),('Hab','Habakkuk'),('Zeph','Zephaniah'),('Hag','Haggai'),('Zech','Zechariah'),('Mal','Malachi')])
    assert set(names)==set(total) and mapped<=set(books)
    catalog={code:{'name':names[code],'slug':names[code].lower().replace(' ','-'),'totalMtVerses':total[code],'nodes':book_nodes[code],'mapped':code in mapped,'witnesses':sorted(witnesses)} for code,witnesses in books.items()}
    if 'books' in index and not index['draft']:
        assert index['books']=={code:{k:v for k,v in row.items() if k!='mapped'} for code,row in catalog.items()}
    return {'schema':1,'sourceCommit':PIN,'books':catalog}

def stage(root,source):
    root,source=Path(root),Path(source)
    assets=source/'dss-assets'
    result=check(assets)
    verify_mappings(assets,root)
    verify_evidence(assets,source/'dss-evidence')
    out=root/'dss'
    assert not out.exists()
    shutil.copytree(assets,out)
    (out/'catalog.json').write_text(json.dumps(build_catalog(assets,root),ensure_ascii=False,separators=(',',':'))+'\n')
    print('Verified text-only DSS witness companion:',result)
if __name__=='__main__':
    import sys
    print(check(Path(sys.argv[1]),preview='--preview' in sys.argv[2:]))
