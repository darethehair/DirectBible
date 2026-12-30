"""Derive lightweight marker availability from the verified admitted OT assets.

Run on a fully staged release or verified live snapshot, not the unfiltered
ETCBC input. Only locators explicitly admitted and marked surviving are indexed.
The distinct Great Isaiah Scroll is derived conservatively from actual, non-restored
lettered tokens; exact MT/LXX correspondence is used, never equal-number guessing.
"""
from pathlib import Path
import argparse, collections, gzip, hashlib, json, re

PIN = 'f051578775b77b36164cfa16c402563d7d211a55'
SCROLL = '1QIsa-a'
native_pattern = re.compile(r'(?:mt/wlc|lxx/swete(?:-old-greek)?)/[A-Za-z0-9-]+/[1-9][0-9]*/[0-9]+[a-z]?(?:/p[1-9][0-9]*)?$')
sha=lambda b:hashlib.sha256(b).hexdigest()

def read(root, path):
    return (root/path).read_bytes()

def build(root):
    root=Path(root)
    dss=read(root,Path('dss/data/index.json')); ds=json.loads(dss)
    assert ds['schema']==1 and ds['sourceCommit']==PIN
    assert ds['draft'] is False and ds['draftNodes']==ds['reviewedNodes']
    ni=json.loads(read(root,Path('ot/corpus/index.json')))
    navigation={x['id']:x['native_reference'] for x in ni['navigation']}
    valid=set(navigation)
    verses=collections.defaultdict(set)
    for table in ['verses','lxxVerses']:
        for native,locators in ds[table].items():
            assert native in valid and native_pattern.fullmatch(native),native
            for loc in locators:
                witness=loc['witness']
                assert witness in ds['witnesses'] and loc['id'].startswith('dss/etcbc/'+witness+'/')
                if loc.get('surviving') is True and loc.get('draftComplete') is True:
                    assert ds['witnesses'][witness]['reviewedNodes']==ds['witnesses'][witness]['draftNodes']
                    verses[native].add(witness)
    scroll=set(); chapters={}
    for ch in range(1,67):
        raw=read(root,Path(f'isaiah-scroll/chapters/{ch}.json')); chapters[str(ch)]=sha(raw)
        for v,row in json.loads(raw).items():
            w=row.get('witness')
            if not w:continue
            assert w['id']==f'{SCROLL}/Isa/{ch}/{v}'
            # At least one linked lettered token, not flagged as restored and
            # without editorial square brackets. The fixed Isaiah edition has
            # such tokens at every 1,290 indexed verse label.
            if any(re.search('[א-ת]',t['marked']) and
                   not t.get('flags',{}).get('reconstructed') and
                   not re.search(r'[\[\]]',t['marked']) and
                   w['alignment']['source'][str(t['id'])]['status']=='linked'
                   for t in w['tokens']):
                native=f'mt/wlc/Isa/{ch}/{v}'; assert native in valid
                scroll.add(native); verses[native].add(SCROLL)
    assert f'mt/wlc/Isa/2/10' not in scroll
    assert len(ni['parts']['correspondence'])==1
    corr=ni['parts']['correspondence'][0]
    raw=read(root,Path('ot/corpus')/corr['file'])
    assert sha(raw)==ds['correspondenceSha256']
    records=json.loads(gzip.decompress(raw)); assert corr['count']==len(records)
    comparators=collections.defaultdict(set)
    for row in records:
        extant=scroll.intersection(row['mt'])
        if extant:
            for id in row['lxx']:
                assert native_pattern.fullmatch(id) and id in valid
                verses[id].add(SCROLL); comparators[id].update(extant)
    data={
        'schema':1,
        'sourceCommit':PIN,
        'pins':{'dssIndexSHA256':sha(dss),'scrollChaptersSHA256':chapters,'correspondenceSHA256':sha(raw)},
        'witnesses':{id:sorted(names) for id,names in sorted(verses.items())},
        'scrollComparators':{id:sorted(names) for id,names in sorted(comparators.items())},
        'compactAliases':{(id.split('/')[0]+':'+navigation[id]):id for id in sorted(verses)
          if ('/p' in id and re.search(r'/p[0-9]+$',id)) or not re.fullmatch(r'[A-Za-z0-9-]+ [0-9]+:[0-9]+[a-z]?',navigation[id])}
    }
    # Known release regression anchors; no fabricated coverage in Esther.
    assert '1QIsa-a' in data['witnesses']['mt/wlc/Isa/53/11']
    assert '4Q7' in data['witnesses']['mt/wlc/Gen/1/2']
    assert not any(id.startswith('mt/wlc/Esth/') for id in verses)
    assert all(names for names in verses.values())
    return (json.dumps(data,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n').encode()

def build_nt(root):
    # The source index itself is release-admitted and independently verified.
    # No candidate / reconstruction-only group can produce a marker.
    raw=read(Path(root),Path('papyrus/data/index.json'))
    data=json.loads(raw)
    assert data['schema']==1 and data['draft'] is False and data['admitted'] is True
    valid=re.compile(r'nt/[a-z0-9]+/[1-9][0-9]*/[1-9][0-9]*$')
    out={}
    for id,rows in data['verses'].items():
        assert valid.fullmatch(id),id
        choices=set()
        for row in rows:
            assert row['witness'] in data['witnesses'] and isinstance(row['surviving'],bool),row
            if row['surviving']: choices.add(row['witness'])
        if choices: out[id]=sorted(choices)
    return (json.dumps({'schema':1,'sourceCommit':data['sourceCommit'],
                        'pins':{'papyrusIndexSHA256':sha(raw)},
                        'witnesses':out},ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('stage',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--check',action='store_true')
    p.add_argument('--nt',action='store_true')
    a=p.parse_args()
    b=build_nt(a.stage) if a.nt else build(a.stage)
    if a.check:
        assert a.output.read_bytes()==b,'Ancient witness availability is stale.'
    else:
        a.output.parent.mkdir(parents=True,exist_ok=True)
        a.output.write_bytes(b)
    data=json.loads(b); w=data['witnesses']
    print('NT marker index:' if a.nt else 'OT marker index:',len(w),'native references;',sum(map(len,w.values())),'witness-reference pairs;',len(b),'bytes')
