"""Exact reversible corrections of native NT downstream alignment, never Greek or Direct English."""
from collections import Counter, defaultdict
from copy import deepcopy
import hashlib, json, re, unicodedata
from pathlib import Path

PLAN=Path(__file__).with_name('nt-alignment-repair.json')
def dump(x):return (json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def read(p):return json.loads(p.read_bytes())
def require(ok,msg):
    if not ok: raise ValueError(f'NT alignment repair: {msg}')
def words(s):
    n=''.join(c for c in unicodedata.normalize('NFD',s.casefold()) if not unicodedata.category(c).startswith('M'))
    return re.findall(r"[^\W\d_]+(?:[’'][^\W\d_]+)*", n, re.UNICODE)
def form(s):
    return ''.join(words(s.translate(str.maketrans('', '', '\u02bc\u1fbd\u2019\u0027\u1fbf'))))
def aliases(s):
    return set(words(s))|{''.join(c for c in unicodedata.normalize('NFD',s.casefold()) if c.isalpha())}
def replace(p,b):
    tmp=p.with_name(p.name+'.nt-alignment.tmp')
    tmp.write_bytes(b)
    tmp.replace(p) # staged hard links must never mutate preserved source inodes

def load_plan():
    plan=read(PLAN)
    require(plan['schema']==1,'plan schema')
    rows=plan['verse_changes']
    require(len({x['native_id'] for x in rows})==len(rows),'duplicate reviewed verse')
    for x in rows:
        require(re.fullmatch(r'nt/[a-z0-9]+/[1-9]\d*/[1-9]\d*',x['native_id']),'native id')
        require(len({r['position'] for r in x['changes']})==len(x['changes']),'duplicate occurrence')
        for r in x['changes']:
            for a,b in [(r['greek_before'],r['greek_after']),(r['roman_before'],r['roman_after'])]:
                require(a['ids']==b['ids'] and a['after']==b['after'],x['native_id'])
            require(r['greek_before']['text']==r['greek_after']['text'],x['native_id'])
            require({k:v for k,v in r['greek_before'].items() if k not in ('strongs','morph','gloss')}==
                    {k:v for k,v in r['greek_after'].items() if k not in ('strongs','morph','gloss')},x['native_id'])
            if 'literal' in r:
                t=r['literal'];require(t['before']['ids']==t['after']['ids'] and t['before']['after']==t['after']['after'],x['native_id'])
            require(r['greek_before']!=r['greek_after'] or r['roman_before']!=r['roman_after'] or 'literal' in r or 'index_after' in r,x['native_id'])
    return plan

def transform(v,row,reverse=False):
    """Enforce exact full verse preimage & output, revert only selected reviewed fields."""
    first,last=('after','before') if reverse else ('before','after')
    require(sha(dump(v))==row[first+'_sha256'],(row['native_id'],first+' record hash'))
    require(sha(v['greek'].encode())==row['source_sha256'] and sha(v['dgt'].encode())==row['direct_sha256'],row['native_id'])
    out=deepcopy(v)
    for r in row['changes']:
        i=r['position']
        for layer,key in [('greek','greek'),('translit','roman')]:
            require(out['alignment'][layer][i]==r[key+'_'+first],(row['native_id'],i,layer))
            out['alignment'][layer][i]=deepcopy(r[key+'_'+last])
        if 'literal' in r:
            t=r['literal'];at=t['position']
            require(out['alignment']['literal'][at]==t[first],(row['native_id'],at,'literal'))
            out['alignment']['literal'][at]=deepcopy(t[last])
    if any('literal' in r for r in row['changes']):
        out['literal']=''.join(x['text']+x['after'] for x in out['alignment']['literal'])
    require(out['greek']==v['greek'] and out['dgt']==v['dgt'] and out['alignment']['dgt']==v['alignment']['dgt'],row['native_id'])
    require(sha(dump(out))==row[last+'_sha256'],(row['native_id'],last+' record hash'))
    return out

def reverse_against_plan(v,rows,seen):
    ref=rows.get(v['v'])
    if ref is None:return v
    seen.add(ref['native_id'])
    out=transform(v,ref,reverse=True)
    require(transform(out,ref)==v,ref['native_id'])
    return out

def posting_index(values):
    result=defaultdict(list)
    for i,seq in enumerate(values):
        for w,n in Counter(seq).items():result[w].append([i,n])
    return dict(result)

def read_native(root):
    chapters={}
    for p in sorted((root/'data').glob('*/[0-9][0-9].json')):
        book=p.parent.name;ch=int(p.stem)
        chapters[book,ch]=(p,read(p))
    require(len(chapters)==260,'chapter inventory')
    return chapters

def repair_index(con,plan,chapters,old_chapters):
    require(sha(dump(con))==plan['baseline_concordance_sha256'],'exact predecessor index hash')
    require(len(con['refs'])==7939,'concordance reference coverage')
    rows={tuple(r[:3]):i for i,r in enumerate(con['refs'])}
    require(posting_index([x[1] for x in con['sequences']])==con['indexes']['roman'],'pre-existing roman postings')
    touched_codes=set();changed_forms=set();changed_roman=set();adds=0
    for row in plan['verse_changes']:
        _,book,ch,v=row['native_id'].split('/');key=book,int(ch),int(v);i=rows[key];ri=str(i)
        before=old_chapters[key];after=next(x for x in chapters[key[:2]][1]['verses'] if x['v']==key[2])
        old_roman=[w for t in before['alignment']['translit'] for w in words(t['text'])]
        new_roman=[w for t in after['alignment']['translit'] for w in words(t['text'])]
        require(con['sequences'][i][1]==old_roman,(key,'old sequences'))
        require(len(old_roman)==len(new_roman)==len(before['alignment']['greek']),(key,'word count'))
        con['sequences'][i][1]=new_roman
        for r in row['changes']:
            p=r['position'];old=con['morphology'].get(ri,{}).get(str(p))
            after_meta=r.get('index_after',old)
            if 'index_after' in r:
                require(old==r['index_before'],(key,p,'index preimage'))
                if old:
                    touched_codes.add(old[0])
                    lst=con['lexicalPositions'][ri][old[0]];require(p in lst,(key,p,'old lexical position'))
                    lst.remove(p)
                    if not lst:del con['lexicalPositions'][ri][old[0]]
                else:adds+=1
                touched_codes.add(after_meta[0])
                con['morphology'].setdefault(ri,{})[str(p)]=after_meta
                dest=con['lexicalPositions'].setdefault(ri,{}).setdefault(after_meta[0],[])
                require(p not in dest,(key,p,'duplicate lexical position'))
                dest.append(p);dest.sort()
            if old:
                changed_forms.add((form(r['greek_before']['text']),old[0]))
                changed_roman.update((a,old[0]) for a in aliases(r['roman_before']['text']))
            if after_meta:
                changed_forms.add((form(r['greek_after']['text']),after_meta[0]))
                changed_roman.update((a,after_meta[0]) for a in aliases(r['roman_after']['text']))
    con['indexes']['roman']=posting_index([x[1] for x in con['sequences']])
    # Reconcile all verified native lexical positions, checking reverse links.
    # Only the touched codes/surface aliases may change; retain unrelated aliases and evidence.
    names=defaultdict(Counter);glosses=defaultdict(Counter);posts=defaultdict(list)
    observed_g=set();observed_r=set()
    for i,ref in enumerate(con['refs']):
        book,ch,v=ref[:3];ri=str(i)
        verse=next(x for x in chapters[book,ch][1]['verses'] if x['v']==v)
        require(verse['dgt']==ref[3],(ref[:3],'Direct concordance text'))
        assert con['sequences'][i][1]==[w for t in verse['alignment']['translit'] for w in words(t['text'])]
        ms=con['morphology'].get(ri,{})
        expected_positions=defaultdict(list)
        for p,m in sorted(ms.items(),key=lambda x:int(x[0])):
            pos=int(p);code,_,gloss=m;g=verse['alignment']['greek'][pos];r=verse['alignment']['translit'][pos]
            expected_positions[code].append(pos)
            if code in touched_codes:
                names[code][g['text']]+=1
                if gloss:glosses[code][gloss]+=1
            pair=(form(g['text']),code)
            if pair in changed_forms:observed_g.add(pair)
            for a in aliases(r['text']):
                pair=(a,code)
                if pair in changed_roman:observed_r.add(pair)
        require(dict(expected_positions)=={k:sorted(v) for k,v in con['lexicalPositions'].get(ri,{}).items()},(ref[:3],'lexical position roundtrip'))
        for code,ps in expected_positions.items():
            if code in touched_codes:posts[code].append([i,len(ps)])
    for code in touched_codes:
        if posts[code]:
            con['indexes']['lexical'][code]=posts[code]
            con['lexical'][code]={'forms':[x for x,n in names[code].most_common(8)],'glosses':[x for x,n in glosses[code].most_common(4)]}
        else:
            con['indexes']['lexical'].pop(code,None);con['lexical'].pop(code,None)
    for key,touched,observed in [('greekIds',changed_forms,observed_g),('romanIds',changed_roman,observed_r)]:
        for a,code in sorted(touched):
            if not a:continue
            s=set(con[key].get(a,[]))
            if (a,code) in observed:s.add(code)
            else:s.discard(code)
            if s:con[key][a]=sorted(s)
            else:con[key].pop(a,None)
    con['coverage']['lexical_tokens']+=adds
    con['coverage']['directbible_reviewed_tokens']=con['coverage'].get('directbible_reviewed_tokens',0)+adds
    require(con['coverage']['lexical_tokens']==sum(len(m) for m in con['morphology'].values()),'lexical coverage accounting')
    return adds

def apply(base,root,con,manifest,nt_chapters):
    plan=load_plan();chapters=read_native(root)
    old_chapters={};modified=defaultdict(set)
    for row in plan['verse_changes']:
        _,slug,ch,v=row['native_id'].split('/');key=slug,int(ch),int(v);p,d=chapters[key[:2]]
        n=next(i for i,x in enumerate(d['verses']) if x['v']==key[2]);old=d['verses'][n]
        old_chapters[key]=old
        new=transform(old,row);require(transform(new,row,reverse=True)==old,row['native_id'])
        d['verses'][n]=new;modified[key[:2]].add(key[2])
    adds=repair_index(con,plan,chapters,old_chapters)
    for (slug,ch),numbers in modified.items():
        p,d=chapters[slug,ch];key=f'nt/data/{slug}/{ch:02d}.json'
        b=dump(d);replace(p,b);spec=manifest['nt'].get(key,{})
        old=spec.get('verses',[spec['verse']] if 'verse' in spec else [])
        manifest['nt'][key]={'input':sha((base/key).read_bytes()),'output':sha(b),'verses':sorted(set(old)|numbers)}
        nt_chapters[slug,ch]=sorted(set(nt_chapters.get((slug,ch),[]))|numbers)
    manifest['nt_alignment_repair']={'plan_sha256':sha(PLAN.read_bytes()),'verses':len(plan['verse_changes']),'index_added_tokens':adds,'direct_english_changes':0}
    print('NT exact reviewed downstream alignment repair:',len(plan['verse_changes']),'verses across',len(modified),'chapters;',adds,'verified lexical positions recovered; Greek and Direct English unchanged.')
