"""Materialize the optional unified-shell supplement, outside the native trees."""
import gzip, hashlib, json, shutil
from pathlib import Path
from collections import Counter
def verify_literal(path, records, witness_pin, *, preview=False):
    """Validate the exact literal sidecar without changing the base witness."""
    bundle=json.load(gzip.open(path,'rt'))
    assert set(bundle)=={'schema','edition','witnessSha256','review','verses'}
    assert bundle['schema']==1 and bundle['edition']=='f051578775b77b36164cfa16c402563d7d211a55'
    assert bundle['witnessSha256']==witness_pin
    assert bundle['review']==('draft-local-preview' if preview else 'source-reviewed'), 'Literal English must be reviewed before production staging'
    assert set(bundle['verses'])==set(records) and '2:10' not in bundle['verses']
    for label, row in records.items():
        literal=bundle['verses'][label]
        assert set(literal)=={'literalSpans','omitted','notes'},label
        tokens=[t['id'] for t in row['tokens'] if row['alignment']['source'][str(t['id'])]['status']!='transcription-punctuation']
        order={token:i for i,token in enumerate(tokens)}
        coverage=set()
        previous=-1
        spans=literal['literalSpans']
        assert isinstance(spans,list) and spans,label
        for span in spans:
            assert set(span) in ({'text','tokens'},{'text','tokens','suppliedReason'}),label
            assert isinstance(span['text'],str) and span['text'] and isinstance(span['tokens'],list),label
            ids=span['tokens']
            if ids:
                assert span['text'].strip() and all(type(i) is int and i in order for i in ids),label
                following=[order[i] for i in ids]
                assert following==sorted(set(following)) and following[0]>previous,label
                previous=following[-1]
                coverage.update(ids)
            elif any(c.isalnum() for c in span['text']):
                assert isinstance(span.get('suppliedReason'),str) and span['suppliedReason'].strip(),label
        omitted=literal['omitted']
        assert isinstance(omitted,dict) and all(str(i)==k and isinstance(reason,str) and reason.strip()
            for k,reason in omitted.items() for i in [int(k)]),label
        omitted_ids={int(k) for k in omitted}
        assert not coverage&omitted_ids and coverage|omitted_ids==set(tokens),label
        assert isinstance(literal['notes'],list) and all(isinstance(note,str) and note.strip() for note in literal['notes']),label
    return bundle['verses']

def stage(root, source):
    root, source = Path(root), Path(source)
    assets=source/'isaiah-assets'
    photos=json.loads((assets/'verse-image-manifest.json').read_bytes())
    photographs=photos['verses']
    witness=json.load(gzip.open(assets/'witness.json.gz','rt'))
    records={r['canonicalLabel'].removeprefix('Isa.').replace('.',':'):r for r in witness['records']}
    assert len(records)==len(witness['records'])==1290 and records.keys()==photographs.keys()
    assert '2:10' not in records
    literal_path=assets/'literal-english.json.gz'
    literal=verify_literal(literal_path,records,hashlib.sha256((assets/'witness.json.gz').read_bytes()).hexdigest()) if literal_path.exists() else None
    assert witness['source']['commit']==photos['source']['commit']=='f051578775b77b36164cfa16c402563d7d211a55'
    assert witness['source']['license']==photos['source']['license']=='CC BY-NC 4.0'
    shas=json.loads((assets/'image-sha256.json').read_bytes())
    assert set(shas)=={p.relative_to(assets).as_posix() for p in (assets/'verse-images').rglob('*') if p.is_file()}
    assert len(shas)==1335
    assert {s['image'] for ss in photographs.values() for s in ss}==shas.keys()
    assert Counter((ref,s['status']) for ref,ss in photographs.items() for s in ss if s['status']!='candidate-unverified')=={('1:2','approved-pilot-geometry'):1}
    out=root/'isaiah-scroll'
    chapters=out/'chapters'
    chapters.mkdir(parents=True)
    grouped={i:{} for i in range(1,67)}
    count=0
    for label, row in records.items():
        c,v=map(int,label.split(':'))
        matches=photographs[label]
        native={(t['column'],t['line']) for t in row['tokens']}
        expected={(s['column'],i) for s in matches for i in s['lines']}
        assert native==expected and [s['column'] for s in matches]==sorted({s['column'] for s in matches}), label
        spans=row['alignment']['spans']
        src=row['alignment']['source']
        assert ''.join(s['text'] for s in spans)==row['directDraft'] and {str(t['id']) for t in row['tokens']}==set(src),label
        assert {str(i) for s in spans for i in s['tokens']}=={i for i,m in src.items() if m['status']=='linked'},label
        count+=len(src)
        grouped[c][str(v)]={'segments':matches,'witness':row}
        if literal is not None:
            grouped[c][str(v)]['literalSpans']=literal[label]['literalSpans']
            if literal[label]['notes']:
                grouped[c][str(v)]['literalNotes']=literal[label]['notes']
    assert count==24078
    for c, rows in grouped.items():
        assert rows
        (chapters/f'{c}.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    for name,digest in shas.items():
        assert hashlib.sha256((assets/name).read_bytes()).hexdigest()==digest,name
    shutil.copytree(assets/'verse-images',out/'verse-images')
    for name in ('rights-register.json','coverage-review-13.json','image-sha256.json'):
        shutil.copy2(assets/name,out/name)
    (out/'source.json').write_text(json.dumps(witness['source'],ensure_ascii=False,indent=2)+'\n')
    shutil.copy2(source/'isaiah-scroll.mjs',out/'reader.mjs')
    print('Staged 1QIsaᵃ supplement: 1,290 verses and 1,335 image files; native trees untouched')
