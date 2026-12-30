"""Run against exact admitted source data / photo directory + source-only pins."""
from pathlib import Path
import copy,importlib.util,json,shutil,sys,tempfile
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('validation',root/'papyrus-photo-validation.py')
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
photos,ledger,data=map(Path,sys.argv[1:4])
baseline=v.validate(photos,ledger,data)
print('PASS genuine exact photo assets',len(baseline))
with tempfile.TemporaryDirectory() as td:
    t=Path(td);p=t/'photos';shutil.copytree(photos,p)
    l=t/'ledger.json';base=json.loads((p/'index.json').read_bytes());pins=json.loads(ledger.read_bytes())
    def write(doc,repin=False):
        (p/'index.json').write_text(json.dumps(doc));q=copy.deepcopy(pins)
        if repin:
            for n,value in doc['witnesses'].items():q['witnesses'][n]['manifestWitnessSHA256']=v.digest(v.canonical(value))
        l.write_text(json.dumps(q))
    def fail(label,fn):
        try:fn()
        except (ValueError,OSError,KeyError,TypeError,AssertionError) as e:print('PASS rejected',label,str(e)[:160])
        else:raise AssertionError('ACCEPTED '+label)
    write(base)
    extra=p/'media/extra.jpg';extra.write_bytes(b'no');fail('unlisted asset',lambda:v.validate(p,l,data));extra.unlink()
    first=next(iter(base['witnesses'].values()))['leaves'][0];asset=p/first['asset'];old=asset.read_bytes();asset.write_bytes(old+b'x');fail('corrupt bytes',lambda:v.validate(p,l,data));asset.write_bytes(old)
    for label,mutate in [
        ('changed manifest with old pin',lambda x:x['leaves'][0].update(side='changed')),
        ('held even with refreshed pin',lambda x:x['leaves'][0]['rights'].update(status='held')),
        ('export not authorized',lambda x:x['leaves'][0]['rights'].update(export=True)),
        ('noncommercial constraint removed/changed',lambda x:x['leaves'][0]['rights'].update(noncommercial=True,display=False)),
        ('dimension misstatement',lambda x:x['leaves'][0].update(width=x['leaves'][0]['width']+1)),
        ('path escape',lambda x:x['leaves'][0].update(asset='../index.json')),
        ('wrong source group hash',lambda x:next(iter(x['groups'].values())).update(sourceGroupSha256='0'*64)),
        ('provisional region',lambda x:next(iter(x['groups'].values()))['regions'][0].update(status='provisional')),
        ('wrong node',lambda x:next(iter(x['groups'].values()))['regions'][0]['words'][0].update(nodeId='no')),
        ('wrong glyph offset',lambda x:next(iter(x['groups'].values()))['regions'][0]['words'][0].update(sourceOffsets=[[0,0]])),
        ('outside image',lambda x:next(iter(x['groups'].values()))['regions'][0].update(area=[0.9,0.9,0.5,0.5])),
        ]:
        doc=copy.deepcopy(base);mutate(doc['witnesses']['P52']);write(doc,label!='changed manifest with old pin');fail(label,lambda:v.validate(p,l,data))
    write(base);assert v.validate(p,l,data)==baseline
    # Historical plates must not admit unclear neighboring or other-side verse evidence.
    assert set(base['witnesses']['P1']['groups'])=={f'papyrus/cntr/P1/4000100{i}/1' for i in range(1,10)}
    assert set(base['witnesses']['P29']['groups'])=={'papyrus/cntr/P29/44026007/1'}
    assert all(not r['words'] for g in base['witnesses']['P29']['groups'].values() for r in g['regions'])
    assert 'P27' not in base['witnesses'], 'rights-held P27 remains excluded'
    doc=copy.deepcopy(base)
    doc['witnesses']['P29']['groups']['papyrus/cntr/P29/44026020/1']=copy.deepcopy(doc['witnesses']['P29']['groups']['papyrus/cntr/P29/44026007/1'])
    write(doc,True);fail('wrong-side historical P29 verse 20 with recomputed pin',lambda:v.validate(p,l,data))
    doc=copy.deepcopy(base);doc['witnesses']['P1']['leaves'][0]['rights']['export']=True
    write(doc,True);fail('historical P1 export not authorized',lambda:v.validate(p,l,data))
    write(base);assert v.validate(p,l,data)==baseline
