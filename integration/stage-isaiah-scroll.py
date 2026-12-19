"""Materialize the optional unified-shell supplement, outside the native trees."""
import gzip, hashlib, json, shutil
from pathlib import Path
from collections import Counter
def stage(root, source):
    root, source = Path(root), Path(source)
    assets=source/'isaiah-assets'
    photos=json.loads((assets/'verse-image-manifest.json').read_bytes())
    photographs=photos['verses']
    witness=json.load(gzip.open(assets/'witness.json.gz','rt'))
    records={r['canonicalLabel'].removeprefix('Isa.').replace('.',':'):r for r in witness['records']}
    assert len(records)==len(witness['records'])==1290 and records.keys()==photographs.keys()
    assert '2:10' not in records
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
