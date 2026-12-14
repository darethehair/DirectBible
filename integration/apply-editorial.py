#!/usr/bin/env python3
"""Build private DirectBible editorial data from the verified, unmodified upstream inputs."""
import argparse
from collections import defaultdict
from copy import deepcopy
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path

def require(condition, message):
    if not condition:
        raise ValueError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def dump(obj):
    return (json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()

def read(path):
    return json.loads(path.read_bytes())

def nt_verse(v, slug):
    before=deepcopy(v['alignment'])
    def token(layer, ids):
        return next(t for t in v['alignment'][layer] if t['ids']==[ids])
    def alter(layer, idx, old, new, source, reviewed=False):
        tokens=v['alignment'][layer]
        require([t['text'] for t in tokens[idx:idx+len(old)]]==old,(slug,layer,old))
        t=dict(tokens[idx+len(old)-1],text=new,ids=[source])
        if reviewed:
            t.update(confidence='reviewed-precise')
            for key in ('supplied','reason'):
                t.pop(key,None)
        tokens[idx:idx+len(old)]=[t]
    if slug=='1corinthians':
        source='s16'; g=token('greek',source)
        require(g['text']=='μαρτύριον' and g.get('strongs') is None,slug)
        g.update(gloss='testimony',strongs='G3142',morph='N-ASN')
        alter('literal',15,['μαρτύριον'],'testimony',source)
        alter('dgt',23,['mystery'],'testimony',source,True)
    else:
        source='s20'; g=token('greek',source)
        require(g['text']=='χωρὶς' and g.get('strongs') is None,slug)
        g.update(gloss='apart from',strongs='G5565',morph='PREP')
        alter('literal',19,['χωρὶς'],'apart from',source)
        alter('literal',20,['of God'],'God','w21')
        token('greek','w21')['gloss']='God'
        alter('dgt',25,['by','the','grace','of'],'apart from',source,True)
    for k in ('literal','dgt'):
        v[k]=''.join(t['text']+t['after'] for t in v['alignment'][k])
        matches=[t for t in v['alignment'][k] if source in t['ids']]
        require(len(matches)==1 and matches[0]['text']==g['gloss'],(slug,k,source))
    for k in ('greek','translit'):
        identity=lambda t: (t['text'],t['after'],t['ids'])
        require(list(map(identity,v['alignment'][k]))==list(map(identity,before[k])),(slug,k,'source changed'))

def tid(v, layer, n):
    return f"{v['id']}/{layer}/{n}"

def sources(v):
    return {c['id']:c for w in v['source_tokens'] for c in w['components']}

def edge(v, layer, ss, targets, relation='lexical'):
    ids=lambda ll:[f"{v['id']}/src/{s}" for s in ll]
    ts=lambda ll:[tid(v,layer,n) for n in ll]
    return {'target_layer':layer,'source_ids':ids(ss),'target_ids':ts(targets),'relation':relation}

def exact_edge(v, layer, ss, targets, relation='lexical'):
    goal=edge(v,layer,ss,targets,relation)
    found=[e for e in v['edges'] if all(e.get(k)==vv for k,vv in goal.items())]
    require(len(found)==1,(v['id'],goal))
    return found[0]

def move(v, ss, src_targets, old, old_targets, n, former='lexical'):
    a=exact_edge(v,'direct',ss,src_targets)
    b=exact_edge(v,'direct',old,old_targets,former)
    tok=tid(v,'direct',n)
    a['target_ids'].append(tok)
    b['target_ids'].remove(tok)
    if not b['target_ids']:
        v['edges'].remove(b)

def rewrite(v,k,changes):
    """Replace or remove exact rendered tokens without renumbering unaffected occurrences."""
    l=v['layers'][k]
    at=0; parts=[]; count=0; keep=[]; length=0
    for t in l['tokens']:
        start,end=t['start'],t['end']
        surface=t['surface']
        gap=l['text'][at:start]
        require(l['text'][start:end]==surface,(v['id'],t['id'],'invalid offset'))
        at=end
        if t['id'] in changes:
            old,new=changes[t['id']]
            require(surface==old,(v['id'],t['id'],old,surface))
            count+=1
            if new is None:
                require(gap==' ',(v['id'],t['id'],'unexpected deletion gap',gap))
                continue
            surface=new
        parts.extend((gap,surface))
        t.update(start=length+len(gap),end=length+len(gap)+len(surface),surface=surface)
        length=t['end'];keep.append(t)
    require(count==len(changes),(v['id'],k,'missing token'))
    l['text']=''.join(parts)+l['text'][at:]
    l['tokens']=keep

def change(v,k,changes):
    rewrite(v,k,{tid(v,k,n):val for n,val in changes.items()})

def validate_ot(v):
    src=sources(v); connected=defaultdict(set); inbound=defaultdict(list)
    tokens={k:{t['id']:t for t in l['tokens']} for k,l in v['layers'].items()}
    for e in v['edges']:
        k=e['target_layer']; ss=e['source_ids'];ts=e['target_ids']
        allowed=set(src)|{t['id'] for t in v['source_tokens']}
        require(ts and all(t in tokens[k] for t in ts) and set(ss)<=allowed,(v['id'],e))
        require((e['relation']=='supplied')==(not ss),(v['id'],e))
        for s in ss:connected[k,s].update(ts)
        for t in ts:inbound[k,t].append(e['relation'])
    for a in v['accounting']:
        has=bool(connected[a['layer'],a['id']])
        require(has==(a['status']=='linked'),(v['id'],a))
    for k,l in v['layers'].items():
        for t in l['tokens']:
            require(l['text'][t['start']:t['end']]==t['surface'],(v['id'],t))
            ins=inbound[k,t['id']]
            require(t['kind']!='word' or ins,(v['id'],t,'unlinked'))
            require('supplied' not in ins or all(x=='supplied' for x in ins),(v['id'],t,'both supplied and linked'))

CASES={
 'mt/wlc/Josh/24/31','mt/wlc/Neh/7/69','lxx/swete/Neh/20/33','lxx/swete/Exod/23/13',
 'lxx/swete/2Chr/28/25','lxx/swete/Job/6/10','lxx/swete/Mal/2/14','lxx/swete/Isa/40/10','mt/wlc/1Sam/20/25',
}

def confirmed(v):
    ref=v['id']
    if ref=='mt/wlc/Josh/24/31':
        orig=exact_edge(v,'direct',['06sh6/1','06Az8/1'],[21,22,23,24])
        v['edges'].remove(orig)
        v['edges'] += [edge(v,'direct',['06sh6/1'],[21]),edge(v,'direct',['06Az8/1'],[22],'grammatical')]
        change(v,'direct',{21:('he','Joshua'),22:('set','and'),23:('it',None),24:('up',None)})
    elif ref=='mt/wlc/Neh/7/69':
        exact_edge(v,'literal',['16fPE/1'],[27])
        change(v,'literal',{27:('three','thirty')})
        require(len(v['notes'])==1 and 'three and five hundreds' in v['notes'][0],ref)
        v['notes'][0]='The pointed Hebrew lists “thirty and five hundreds,” in that order: 530 priestly garments. Swete Nehemiah 17:70 instead has thirty garments.'
    elif ref=='lxx/swete/Neh/20/33':
        exact_edge(v,'direct',['36/1'],[55])
        change(v,'direct',{55:('service','God')})
    elif ref=='lxx/swete/Exod/23/13':
        move(v,['9/1'],[17],['10/1'],[18,19],19)
    elif ref=='lxx/swete/2Chr/28/25':
        move(v,['12/1'],[14],['13/1'],[15,16],16)
    elif ref=='lxx/swete/Job/6/10':
        move(v,['20/1'],[29],[],[31],31,'supplied')
    elif ref=='lxx/swete/Mal/2/14':
        move(v,['25/1'],[33],['26/1'],[34,35],35)
    elif ref=='lxx/swete/Isa/40/10':
        v['edges'].remove(exact_edge(v,'direct',['2/1','3/1'],[3,4]))
        v['edges'] += [edge(v,'direct',['2/1'],[3]),edge(v,'direct',['3/1'],[4])]
    elif ref=='mt/wlc/1Sam/20/25':
        v['edges'].remove(exact_edge(v,'direct',[],[12],'supplied'))
        change(v,'direct',{12:('the',None)})
    else:
        raise ValueError(ref)

def apply(base,out,pins):
    manifest={'schema':1,'upstream_pins':pins['upstream_pins'],'nt':{},'ot':{},'changeSet':'DirectBible editorial corrections'}
    files={}
    for slug,vn in (('1corinthians',1),('hebrews',9)):
        key=f'nt/data/{slug}/02.json'
        path=base/key
        raw=path.read_bytes()
        require(sha(raw)==pins['files'][key],key)
        d=json.loads(raw);v=next(x for x in d['verses'] if x['v']==vn)
        old=deepcopy(v)
        nt_verse(v,slug)
        require(v['greek']==old['greek'] and v['v']==old['v'],key)
        files[key]=dump(d);manifest['nt'][key]={'input':sha(raw),'output':sha(files[key]),'verse':vn}
    key='nt/data/hebrews/editorial-notes.json'
    raw=(base/key).read_bytes()
    require(sha(raw)==pins['files'][key],key)
    d=json.loads(raw)
    require(len(d['notes']['2:9'])==1 and 'SBLGNT reads χάριτι θεοῦ' in d['notes']['2:9'][0],key)
    d['notes']['2:9']=['The pinned SBLGNT reads χωρὶς θεοῦ (“apart from God”), which this translation follows. Most Greek manuscripts read χάριτι θεοῦ (“by the grace of God”). The difference concerns the phrase that accompanies “taste death”; the verse’s wording does not by itself settle how either reading should be understood.']
    files[key]=dump(d);manifest['nt'][key]={'input':sha(raw),'output':sha(files[key]),'verse':'2:9'}
    ck='ot/corpus/index.json'; idxraw=(base/ck).read_bytes()
    require(sha(idxraw)==pins['files'][ck],ck)
    idx=json.loads(idxraw); oldidx=deepcopy(idx); changed=set()
    for part in idx['parts']['verses']:
        key='ot/corpus/'+part['file']
        if key not in pins['files']: continue
        raw=(base/key).read_bytes()
        require(sha(raw)==pins['files'][key],key)
        rows=json.loads(gzip.decompress(raw)); found=[]
        require(len(rows)==part['count'],key)
        for v in rows:
            ref=v['id']
            if ref not in CASES: continue
            require(ref not in changed,ref)
            pinned={k:deepcopy(v[k]) for k in ('id','native_reference','source_artifact','source_text','source_tokens')}
            confirmed(v)
            require(all(v[k]==vv for k,vv in pinned.items()),(ref,'pinned source changed'))
            validate_ot(v)
            changed.add(ref);found.append(ref)
        if not found: continue
        zr=gzip.compress(dump(rows),compresslevel=6,mtime=0)
        new=f'verses-{sha(zr)}.json.gz'
        files['ot/corpus/'+new]=zr
        part['file']=new
        manifest['ot'][key]={'input':sha(raw),'output':sha(zr),'file':new,'verses':found}
    require(changed==CASES,('missing OT verses',CASES-changed))
    require(idx['navigation']==oldidx['navigation'] and idx['parts']['correspondence']==oldidx['parts']['correspondence'],'native navigation changed')
    files[ck]=dump(idx)
    manifest['ot_index']={'input':sha(idxraw),'output':sha(files[ck])}
    for key in ('nt/sw.js','ot/sw.js'):
        raw=(base/key).read_bytes()
        require(sha(raw)==pins['files'][key],key)
        sw=raw.decode()
        if key.startswith('ot/'):
            for old,edit in manifest['ot'].items():
                oldname=old.removeprefix('ot/')
                require(sw.count(oldname)==1,(key,oldname))
                sw=sw.replace(oldname,'corpus/'+edit['file'])
            sw,count=re.subn(r'const CACHE=PREFIX\+VERSION;',f"const CACHE=PREFIX+VERSION+'-aidbt-{sha(files[ck])[:16]}';",sw)
        else:
            seed=sha(b''.join(files[k] for k in sorted(manifest['nt'])))[:16]
            sw,count=re.subn(r"const CACHE='(dgtbible-v[0-9]+)';",lambda m:f"const CACHE='{m[1]}-aidbt-{seed}';",sw)
            sw=sw.replace(r'^dgtbible-v\d+$',r'^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?$')
        require(count==1,key)
        files[key]=sw.encode()
    manifest['cache_files']={k:sha(files[k]) for k in ('nt/sw.js','ot/sw.js')}
    files['editorial-provenance.json']=dump(manifest)
    for key,blob in files.items():
        dst=out/key
        dst.parent.mkdir(parents=True,exist_ok=True)
        temp=dst.with_name(dst.name+'.editorial.tmp')
        temp.write_bytes(blob)
        temp.replace(dst)
    if (out/'nt/scripts/build-concordance.py').is_file():
        root=out/'nt'
        for k in ('nt/concordance-index.json','nt/gui-lab/statistics-index.json'):
            require(sha((base/k).read_bytes())==pins['files'][k],k)
        old_con=read(base/'nt/concordance-index.json')
        old_stats=read(base/'nt/gui-lab/statistics-index.json')
        tmp=root/'concordance-index.editorial.tmp'
        subprocess.run(['python3',str(root/'scripts/build-concordance.py'),str(tmp)],check=True)
        con=read(tmp)
        require({k for k in con if con[k]!=old_con[k]}=={'indexes','refs'},'unexpected NT concordance changes')
        require({k for k in con['indexes'] if con['indexes'][k]!=old_con['indexes'][k]}=={'english'},'non-English concordance changed')
        refs={(a[0],a[1],a[2]) for a,b in zip(con['refs'],old_con['refs'],strict=True) if a!=b}
        require(refs=={('1corinthians',2,1),('hebrews',2,9)},refs)
        tmp.replace(root/'concordance-index.json')
        stats=root/'gui-lab/statistics-index.json'
        stats.unlink()  # Replace staged link only; never modify a pristine cached inode.
        subprocess.run(['node',str(root/'gui-lab/build-statistics.mjs')],check=True)
        new_stats=read(stats)
        require({k for k in new_stats['chapters'] if new_stats['chapters'][k]!=old_stats['chapters'][k]}=={'hebrews/2'},'unexpected NT statistics changes')
        manifest['derived']={x:sha((out/x).read_bytes()) for x in ('nt/concordance-index.json','nt/gui-lab/statistics-index.json')}
        (out/'editorial-provenance.json').write_bytes(dump(manifest))
    print(f'Verified {len(changed)} OT verse edits, 2 NT verse edits, one NT notes entry')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--pins',type=Path,default=Path(__file__).with_name('editorial-inputs.json'))
    a=p.parse_args()
    apply(a.base,a.out,read(a.pins))
