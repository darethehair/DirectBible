"""Occurrence-specific MT divine title policies; never rewrite Greek or source metadata."""
from collections import Counter
from copy import deepcopy
from itertools import pairwise
import re
import unicodedata

def normalized(s):
    return ''.join(x for x in unicodedata.normalize('NFD',s) if '\u05d0'<=x<='\u05ea')

def cat(c):
    if c['language']!='hbo':
        return ''
    tag=c.get('lemma_id') or ''
    lemma=tag.removeprefix('oshb:').split(' ')[0] if tag.startswith('oshb:') else ''
    if (lemma in ('3068','3069') or c['id']=='mt/wlc/Exod/17/15/src/022xh/1') and normalized(c['surface'])=='יהוה':
        return 'YHWH'
    if lemma=='3050' and normalized(c['surface'])=='יה':
        return 'Yah'
    return {'410':'El','430':'Elohim','433':'Eloah','136':'Adonai','5945':'Elyon',
            '7706':'Shaddai','6635':'hosts'}.get(lemma,'')

# Reviewed literal-only Adonai annotation leak (16 native Isaiah verses).
# Both Hebrew components express a single conventional divine title.
ADONAI_METADATA = {
    'mt/wlc/Isa/3/15': ('236Tj/1', '236Tj/2', 16),
    'mt/wlc/Isa/3/17': ('23sEP/1', '23sEP/2', 7),
    'mt/wlc/Isa/3/18': ('23x62/1', '23x62/2', 9),
    'mt/wlc/Isa/4/4': ('23r2Z/1', '23r2Z/2', 4),
    'mt/wlc/Isa/6/1': ('23cUw/1', '23cUw/2', 17),
    'mt/wlc/Isa/6/8': ('23Lgy/1', '23Lgy/2', 9),
    'mt/wlc/Isa/6/11': ('23mry/1', '23mry/2', 6),
    'mt/wlc/Isa/7/7': ('23PRD/1', '23PRD/2', 3),
    'mt/wlc/Isa/7/14': ('23tSL/1', '23tSL/2', 5),
    'mt/wlc/Isa/7/20': ('23peZ/1', '23peZ/2', 8),
    'mt/wlc/Isa/8/7': ('234pW/1', '234pW/2', 5),
    'mt/wlc/Isa/9/7': ('23XGn/1', '23XGn/2', 4),
    'mt/wlc/Isa/9/16': ('235TM/1', '235TM/2', 10),
    'mt/wlc/Isa/10/12': ('235Aa/1', '235Aa/2', 7),
    'mt/wlc/Isa/10/23': ('23Pym/1', '23Pym/2', 7),
    'mt/wlc/Isa/10/24': ('23yeC/1', '23yeC/2', 5),
}
def repair_adonai_metadata(v,rewrite,require,tally):
    ref=v['id']; text=v['layers']['literal']['text']
    if ref not in ADONAI_METADATA:
        require('divine title suffix' not in text,(ref,'unreviewed title metadata in literal text'))
        return False
    base_code,suffix_code,first=ADONAI_METADATA[ref]
    base,suffix=(f'{ref}/src/{x}' for x in (base_code,suffix_code))
    ids=[f'{ref}/literal/{i}' for i in range(first,first+4)]
    source={c['id']:c for w in v['source_tokens'] for c in w['components']}
    a,b=source[base],source[suffix]
    require(a['lemma_id']=='oshb:136' and a['morphology']=='Ncmpc' and b['lemma_id'] is None and b['morphology']=='Sp1cs' and a['parent_id']==b['parent_id'] and normalized(a['surface']+b['surface'])=='אדני',(ref,'source title changed'))
    layer=v['layers']['literal']
    pos=next(i for i,t in enumerate(layer['tokens']) if t['id']==ids[0])
    span=layer['tokens'][pos:pos+4]
    require([t['id'] for t in span]==ids and [t['surface'] for t in span]==['Lord','divine','title','suffix'] and text[span[0]['start']:span[-1]['end']]=='Lord divine title suffix' and text.count('divine title suffix')==1,(ref,'unexpected literal title span'))
    edges=[e for e in v['edges'] if e['target_layer']=='literal' and (set(e['target_ids'])&set(ids) or base in e['source_ids'] or suffix in e['source_ids'])]
    require(len(edges)==2 and all(e['relation']=='lexical' for e in edges),(ref,'unexpected title alignment'))
    stem=next(e for e in edges if e['source_ids']==[base]);ending=next(e for e in edges if e['source_ids']==[suffix])
    require(stem['target_ids']==ids[:1] and ending['target_ids']==ids[1:],(ref,'unexpected title occurrence links'))
    expected=text.replace('Lord divine title suffix','Lord')
    # Keep both occurrence edges; the suffix now points at the same title word.
    ending['target_ids']=ids[:1]
    rewrite(v,'literal',{t['id']:(t['surface'],None) for t in span[1:]})
    require(layer['text']==expected,(ref,'unintended literal change'))
    tally['literal','Adonai title metadata removed']+=1
    return True

def repair_mt_literal_metadata(v,rewrite,require,tally):
    changed=repair_adonai_metadata(v,rewrite,require,tally)
    ref=v['id']
    layer=v['layers']['literal']
    text=layer['text']
    if ref!='mt/wlc/Isa/19/17':
        require('feminine suffix' not in text,(ref,'unreviewed feminine suffix metadata'))
        return changed
    ids=[f'{ref}/literal/{i}' for i in (14,15,16)]
    base,suffix=(f'{ref}/src/23113/{i}' for i in (1,2))
    source={c['id']:c for w in v['source_tokens'] for c in w['components']}
    a,b=source[base],source[suffix]
    require(a['lemma_id']=='oshb:853' and a['morphology']=='To' and b['lemma_id'] is None and b['morphology']=='Sp3fs' and a['parent_id']==b['parent_id'] and normalized(a['surface']+b['surface'])=='אתה',(ref,'source object pronoun changed'))
    pos=next(i for i,t in enumerate(layer['tokens']) if t['id']==ids[0])
    span=layer['tokens'][pos:pos+3]
    require([t['id'] for t in span]==ids and [t['surface'] for t in span]==['it','feminine','suffix'] and text[span[0]['start']:span[-1]['end']]=='it feminine suffix' and text.count('feminine suffix')==1,(ref,'unexpected literal pronoun span'))
    edges=[e for e in v['edges'] if e['target_layer']=='literal' and (set(e['target_ids'])&set(ids) or base in e['source_ids'] or suffix in e['source_ids'])]
    require(len(edges)==2 and all(e['relation']=='lexical' for e in edges),(ref,'unexpected pronoun alignment'))
    stem=next(e for e in edges if e['source_ids']==[base]);ending=next(e for e in edges if e['source_ids']==[suffix])
    require(stem['target_ids']==ids[:1] and ending['target_ids']==ids[1:],(ref,'unexpected pronoun occurrence links'))
    ending['target_ids']=ids[:1]
    rewrite(v,'literal',{t['id']:(t['surface'],None) for t in span[1:]})
    require(layer['text']==text.replace('it feminine suffix','it'),(ref,'unintended literal wording change'))
    tally['literal','Object pronoun suffix metadata removed']+=1
    return True

def apply_names(v,rewrite,require,tally):
    if not v['id'].startswith('mt/wlc/'):
        return False
    source={c['id']:c for w in v['source_tokens'] for c in w['components']}
    categories={sid:cat(c) for sid,c in source.items()}
    rank={sid:i for i,sid in enumerate(source)}
    if not any(categories.values()):
        return False
    words=[[c['id'] for c in w['components'] if categories[c['id']]] for w in v['source_tokens'] if w['surface']!='־']
    pairs={(a,b):(categories[a],categories[b]) for ww,xx in pairwise(words) for a in ww for b in xx}
    hosts={b for (a,b),p in pairs.items() if p==('YHWH','hosts')}
    hosts_of_god={c for x,y,z in zip(words,words[1:],words[2:]) for a in x for b in y for c in z
                  if tuple(categories[k] for k in (a,b,c))==('YHWH','Elohim','hosts')}
    shaddai={b:a for (a,b),p in pairs.items() if p==('El','Shaddai') and v['id']!='mt/wlc/Job/35/13'}
    names={i for i in source if categories[i]=='YHWH'}
    adonai_chain={a for (a,b),pat in pairs.items() if pat==('Adonai','YHWH')}
    changed=False
    for k in ('literal','direct'):
        l=v['layers'][k]
        tokens=l['tokens']
        tmap={t['id']:t for t in tokens}
        index={t['id']:i for i,t in enumerate(tokens)}
        edits={}; insertions=[]
        def annotate(tid,old,new):
            require(tmap[tid]['surface']==old,(v['id'],k,tid,old))
            require(tid not in edits,(v['id'],k,tid,'conflicting edits'))
            edits[tid]=(old,new)
        def matching(sid,pat):
            return [(t,tmap[t]['surface']) for e in v['edges'] if e['target_layer']==k and sid in e['source_ids']
                    for t in e['target_ids'] if re.fullmatch(pat,tmap[t]['surface'])]
        def related(tid):
            return [e for e in v['edges'] if e['target_layer']==k and tid in e['target_ids']]
        for sid in sorted(names,key=rank.__getitem__):
            # Exactly one occurrence-linked name, not merely a matching word elsewhere in the verse.
            m=list(dict.fromkeys(matching(sid,r'(?i:yahweh|yhwh|lord)(?:[’\']s)?')))
            require(len(m)==1,(v['id'],sid,k,'not uniquely linked',m))
            tid,surface=m[0]
            name='Yahweh'+(surface[-2:] if surface.endswith(('’s',"'s")) else '')
            if surface!=name:
                require(all(e['source_ids']==[sid] for e in related(tid)),(v['id'],sid,k,'shared name edge'))
                annotate(tid,surface,name);tally[k,'YHWH nomenclature']+=1
            if index[tid]>0:
                prev=tokens[index[tid]-1]
                if prev['surface'].lower()=='the':
                    es=related(prev['id'])
                    if es and all(e['source_ids']==[sid] or e['relation']=='supplied' for e in es):
                        annotate(prev['id'],prev['surface'],None)
                        for e in es:
                            e['target_ids'].remove(prev['id'])
                            if not e['target_ids']:v['edges'].remove(e)
                        tally[k,'redundant article removed']+=1
        for sid in sorted(hosts|hosts_of_god,key=rank.__getitem__):
            m=list(dict.fromkeys(matching(sid,r'(?i:armies|hosts)')))
            require(len(m)==1,(v['id'],sid,k,'unresolved hosts',m))
            tid,surface=m[0]
            if surface!='hosts':
                annotate(tid,surface,'hosts');tally[k,'hosts spelling']+=1
            if sid in hosts and (index[tid]==0 or tokens[index[tid]-1]['surface'].lower()!='of'):
                insertions.append((tid,'of',sid))
                tally[k,'of hosts connector']+=1
        for sid, el in shaddai.items():
            for selected,pat,new in [(sid,r'Shaddai|Almighty','Almighty'),(el,r'El|God','God')]:
                m=list(dict.fromkeys(matching(selected,pat)))
                require(len(m)==1,(v['id'],selected,k,'unresolved title',m))
                tid,surface=m[0]
                if surface!=new:
                    annotate(tid,surface,new);tally[k,'El Shaddai']+=1
        for sid,val in categories.items():
            if val=='Yah':
                require(matching(sid,'Yah'),(v['id'],sid,k,'Yah'))
            if val=='Adonai' and v['id'] in {'mt/wlc/Job/28/28','mt/wlc/Hos/12/15'}:
                for tid,surface in matching(sid,r'Adonai|lord'):
                    annotate(tid,surface,'Lord');tally[k,'Adonai']+=1
            if val=='El' and v['id']=='mt/wlc/Ps/82/1':
                for tid,surface in matching(sid,'El'):
                    annotate(tid,surface,'God');tally[k,'El']+=1
        for sid in sorted(adonai_chain,key=rank.__getitem__):
            for tid,surface in matching(sid,r'of'):
                i=index[tid]
                if i==0 or i==len(tokens)-1 or tokens[i-1]['surface']!='Lord':
                    continue
                j=i+1
                # In the literal layer the fossilized first-person suffix can be rendered separately.
                # Keep it accounted for; remove only the false genitive before the title.
                if tokens[j]['surface']=='my' and j+1<len(tokens):
                    suffix_eds=related(tokens[j]['id'])
                    if not any(source[t]['parent_id']==source[sid]['parent_id']
                               for e in suffix_eds for t in e['source_ids'] if t in source):
                        continue
                    j+=1
                if not re.fullmatch(r'(?i:yahweh|yhwh|lord)',tokens[j]['surface']): continue
                es=related(tid)
                require(all(e['source_ids']==[sid] and len(e['target_ids'])>1 for e in es),(v['id'],k,'genitive connector'))
                annotate(tid,surface,None)
                for e in es: e['target_ids'].remove(tid)
                tally[k,'Adonai apposition']+=1
        special_el={'mt/wlc/Josh/22/22': {'06MnH/1','06xa7/1'},'mt/wlc/Ps/50/1':{'19BUv/1'}}
        for suffix in sorted(special_el.get(v['id'],set())):
            sid=v['id']+'/src/'+suffix
            m=dict(matching(sid,r'The|Mighty|One'))
            if not m: continue
            noun=next(t for t,value in m.items() if value=='Mighty')
            annotate(noun,'Mighty','God')
            for tid,surface in m.items():
                if tid==noun:continue
                es=related(tid)
                require(all(e['source_ids']==[sid] and noun in e['target_ids'] for e in es),(v['id'],k,'El title'))
                annotate(tid,surface,None)
                for e in es: e['target_ids'].remove(tid)
            tally[k,'El']+=1
        if edits:
            rewrite(v,k,edits); changed=True
        for tid,surface,sid in insertions:
            new_id=f"{v['id']}/{k}/editorial-before-{tid.split('/')[-1]}"
            require(all(t['id']!=new_id for t in l['tokens']),new_id)
            at=next(i for i,t in enumerate(l['tokens']) if t['id']==tid)
            pos=l['tokens'][at]['start']
            delta=len(surface)+1
            l['text']=l['text'][:pos]+surface+' '+l['text'][pos:]
            for t in l['tokens'][at:]:
                t['start']+=delta
                t['end']+=delta
            l['tokens'].insert(at,dict(id=new_id,kind='word',surface=surface,start=pos,end=pos+len(surface)))
            v['edges'].append(dict(source_ids=[sid],target_ids=[new_id],target_layer=k,relation='grammatical'))
            changed=True
    if v['id'] in {'mt/wlc/Josh/22/22','mt/wlc/Ps/50/1'}:
        note='The Hebrew puts three distinct designations side by side: El, Elohim, and Yahweh. The first two are both rendered “God” here.'
        if note not in v['notes']:
            v['notes'].append(note); changed=True
    if v['id']=='mt/wlc/Ps/82/1':
        v['notes']=[n.replace('assembly of El','assembly of God (El)') for n in v['notes']]
    if shaddai and v['id'] in {'mt/wlc/Gen/17/1','mt/wlc/Exod/6/3'}:
        note='“God Almighty” renders the Hebrew title El Shaddai. The precise origin of the name Shaddai is uncertain.'
        if note not in v['notes']:
            v['notes'].append(note);changed=True
    return repair_adonai_metadata(v,rewrite,require,tally) or changed
