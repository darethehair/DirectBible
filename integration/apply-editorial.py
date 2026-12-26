#!/usr/bin/env python3
"""Build private DirectBible editorial data from the verified, unmodified upstream inputs."""
import argparse
from collections import defaultdict, Counter
from copy import deepcopy
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path
from mt_titles import apply_names, cat, repair_mt_literal_metadata
from swete_print_errata import load as load_print_errata, transform as transform_print_errata, load_direct_english
from reading_plan_binding import bind_plan_index
from swete_followup_exact import load as load_followup, transform as transform_followup
from mt_audio_repair import load as load_mt_audio, transform as transform_mt_audio
from swete_interrogative_exact import load as load_interrogative, transform as transform_interrogative

def require(condition, message):
    if not condition:
        raise ValueError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def dump(obj):
    return (json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()

def read(path):
    return json.loads(path.read_bytes())

NT_CHAPTERS=(('1corinthians',2,1),('hebrews',2,9),('romans',3,26),('2timothy',2,14),('john',1,34))
NT_LITERAL={
 'romans':[(0,'ἐν','in','G1722','PREP'),(1,'τῇ','the','G3588','T-DSF'),
           (2,'ἀνοχῇ','forbearance','G0463','N-DSF'),(3,'τοῦ','of','G3588','T-GSM'),(4,'θεοῦ,','God,','G2316','N-GSM-T')],
 '2timothy':[(5,'κυρίου,','Lord,','G2962G','N-GSM-T')],
}

def nt_verse(v, slug, prepared=None, spans=()):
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
    if slug=='1corinthians' and not prepared and not spans:
        source='s16'; g=token('greek',source)
        require(g['text']=='μαρτύριον' and g.get('strongs') is None,slug)
        g.update(gloss='testimony',strongs='G3142',morph='N-ASN')
        alter('literal',15,['μαρτύριον'],'testimony',source)
        alter('dgt',23,['mystery'],'testimony',source,True)
    elif slug=='hebrews' and not prepared and not spans:
        source='s20'; g=token('greek',source)
        require(g['text']=='χωρὶς' and g.get('strongs') is None,slug)
        g.update(gloss='apart from',strongs='G5565',morph='PREP')
        alter('literal',19,['χωρὶς'],'apart from',source)
        alter('literal',20,['of God'],'God','w21')
        token('greek','w21')['gloss']='God'
        alter('dgt',25,['by','the','grace','of'],'apart from',source,True)
    elif prepared or not spans:
        updates=prepared or NT_LITERAL[slug]
        for pos,text,word,id_,morph in updates:
            g=v['alignment']['greek'][pos]
            require(g['text']==text and g['ids']==[f's{pos+1}'],(slug,g))
            g.update(gloss=word.rstrip(','),strongs=id_,morph=morph)
            alter('literal',pos,[text],word,g['ids'][0])
            explicit_literal_article=(slug=='2corinthians' and v['v']==7 and pos==1 and text=='ἡ'
                                      and v['alignment']['greek'][2]['text']=='ἐλπὶς')
            explicit_literal_article|=(slug=='1timothy' and v['v']==21 and pos==7 and text=='Ἡ'
                                       and v['alignment']['greek'][8]['text']=='χάρις')
            explicit_literal_article|=(slug=='luke' and v['v']==26 and pos==4 and text=='τοῦ'
                                       and v['alignment']['greek'][5]['text']=='ῥήματος')
            require(explicit_literal_article != any(g['ids'][0] in t['ids'] for t in v['alignment']['dgt']),
                    (slug,pos,'unexpected direct link state'))
        if slug=='1corinthians' and v['v']==3 and updates[0][1]=='ἐὰν':
            require(v['alignment']['greek'][0]['text']=='καὶ',slug)
            alter('literal',0,['Even if'],'Even','w1')
            token('greek','w1')['gloss']='Even'
        if slug=='2corinthians' and v['v']==7 and updates[0][1]=='καὶ':
            require(v['alignment']['greek'][7]['text']=='εἰδότες',slug)
            alter('literal',7,['{7} knowing'],'knowing','w8')
            token('greek','w8')['gloss']='knowing'
        if slug=='colossians' and v['v']==22 and updates[0][1]=='ἀποκατηλλάγητε':
            alter('literal',3,['22 in'],'in','w4')
            english=v['alignment']['dgt']
            require([(t['text'],t['ids']) for t in english[:4]]==[('he',[]),('has',['s3']),('now',['w1']),('reconciled',['s3'])],slug)
            english[:4]=[dict(text=txt,ids=[sid],after=' ',confidence='reviewed-precise') for txt,sid in [('But','w2'),('now','w1'),('you','s3'),('were','s3'),('reconciled','s3')]]
        if slug=='hebrews' and v['v']==3 and updates[0][1]=='ἑαυτοὺς':
            english=v['alignment']['dgt']
            require([(t['text'],t['ids']) for t in english[8:12]]==[('against',['w9']),('himself',['s10']),('from',['w6']),('sinners,',['w8'])],slug)
            english[8:12]=[dict(text=txt,ids=[sid],after=' ',confidence='reviewed-precise') for txt,sid in [('from','w6'),('sinners','w8'),('against','w9'),('themselves,','s10')]]
        if slug=='john' and v['v']==8 and updates[0][1]=='κύψας':
            alter('literal',2,['being stooped low'],'down','w3')
            token('greek','w3')['gloss']='down'
        if slug=='1john' and v['v']==14 and updates[0][1]=='παιδία,':
            require(v['alignment']['greek'][0]['text']=='ἔγραψα',slug)
            alter('literal',0,['14 I have written'],'I have written','w8')
            token('greek','w8')['gloss']='I have written'
        if slug=='2thessalonians' and v['v']==8 and updates[0][1]=='ἐν':
            require(v['alignment']['greek'][3]['text']=='διδόντος',slug)
            alter('literal',3,['{8} inflicting'],'inflicting','w4')
            token('greek','w4')['gloss']='inflicting'
    for r in sorted(spans,key=lambda x:x['start'],reverse=True):
        start=r['start']
        end=start+len(r['expected'])
        alignment=v['alignment']
        source=alignment['greek'][start:end]
        require([t['text'] for t in source]==r['source'],r)
        require(alignment['literal'][start:end]==r['expected'],r)
        ids={i for t in source for i in t['ids']}
        require({i for t in r['rendered'] for i in t['ids']}==ids,r)
        require(set(r['gloss'])<=ids,r)
        for item in source:
            if item['ids'][0] in r['gloss']:
                item['gloss']=r['gloss'][item['ids'][0]]
        if slug=='revelation' and r['chapter']==16 and r['verse']==18:
            require(source[0]['text']=='ἄνθρωποι' and source[0]['ids']==['w18']
                    and [source[0].get(k) for k in ('strongs','morph')]==['G0444','N-NSM'],r)
            source[0]['morph']='N-NPM'
        alignment['literal'][start:end]=deepcopy(r['rendered'])
    if spans:
        require(v['alignment']['dgt']==before['dgt'],(slug,v['v'],'reviewed literal span altered direct links'))
    for k in ('literal','dgt'):
        v[k]=''.join(t['text']+t['after'] for t in v['alignment'][k])
        if slug in ('1corinthians','hebrews') and not prepared and not spans:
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

# Explicit literal-layer annotations, not English lexical words.
# Preserve original form, chosen gloss, native IDs and Direct English.
PARTICLE_ANNOTATIONS = {
    'lxx/swete/1Chr/19/3': [('7/1', 'Μὴ', 'pilot-grc:μή', 'PARTICLE', '8', '9', 'question particle')],
    'lxx/swete/1Kgs/11/38': [('7/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '10', '11', 'modal particle')],
    'lxx/swete/Deut/17/10': [('7/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '10', '11', 'contingency particle'), ('14/1', 'ἀν', 'pilot-grc:ἄν', 'PARTICLE', '21', '22', 'contingency particle'), ('25/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '38', '39', 'contingency particle')],
    'lxx/swete/Deut/17/11': [('10/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '11', '12', 'contingency particle'), ('20/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '30', '31', 'contingency particle')],
    'lxx/swete/Deut/17/12': [('6/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '5', '6', 'contingency particle'), ('30/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '33', '34', 'contingency particle')],
    'lxx/swete/Deut/17/20': [('21/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '30', '31', 'contingency particle')],
    'lxx/swete/Deut/17/8': [('41/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '53', '54', 'contingency particle')],
    'lxx/swete/Deut/17/9': [('7/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '9', '10', 'contingency particle')],
    'lxx/swete/Deut/18/18': [('21/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '32', '33', 'contingency particle')],
    'lxx/swete/Deut/18/19/p1': [('5/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '5', '6', 'contingency particle'), ('9/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '10', '11', 'contingency particle'), ('26/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '32', '33', 'contingency particle'), ('40/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '52', '53', 'contingency particle'), ('66/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '85', '86', 'contingency particle')],
    'lxx/swete/Deut/18/6': [('27/1', 'ἄν', 'pilot-grc:ἄν', 'PARTICLE', '34', '35', 'contingency particle')],
    'lxx/swete/Deut/19/15': [('20/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '24', '25', 'contingency particle')],
    'lxx/swete/Deut/19/17': [('23/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '25', '26', 'contingency particle')],
    'lxx/swete/Deut/19/4': [('9/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '11', '12', 'contingency particle'), ('15/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '20', '21', 'contingency particle')],
    'lxx/swete/Deut/19/5': [('3/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '3', '4', 'contingency particle')],
    'lxx/swete/Deut/20/13': [('2/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '2', '3', 'contingency particle')],
    'lxx/swete/Deut/20/14': [('9/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '9', '10', 'contingency particle')],
    'lxx/swete/Deut/20/20': [('26/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '37', '38', 'contingency particle')],
    'lxx/swete/Deut/21/16': [('4/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '7', '8', 'contingency particle')],
    'lxx/swete/Deut/21/17': [('16/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '21', '22', 'contingency particle')],
    'lxx/swete/Deut/22/12': [('12/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '17', '18', 'contingency particle')],
    'lxx/swete/Deut/22/2': [('25/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '31', '32', 'contingency particle')],
    'lxx/swete/Deut/22/3': [('16/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '22', '23', 'contingency particle')],
    'lxx/swete/Deut/22/9': [('16/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '21', '22', 'contingency particle')],
    'lxx/swete/Deut/23/19': [('16/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '24', '25', 'contingency particle')],
    'lxx/swete/Deut/24/8': [('15/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '23', '24', 'contingency particle')],
    'lxx/swete/Deut/25/6': [('6/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '8', '9', 'contingency particle')],
    'lxx/swete/Deut/26/2': [('28/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '40', '41', 'contingency particle')],
    'lxx/swete/Deut/27/19': [('3/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '2', '3', 'contingency particle')],
    'lxx/swete/Deut/27/2': [('4/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '4', '5', 'contingency particle')],
    'lxx/swete/Deut/27/25': [('3/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '2', '3', 'contingency particle')],
    'lxx/swete/Deut/27/3': [('14/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '17', '18', 'contingency particle'), ('19/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '24', '25', 'contingency particle')],
    'lxx/swete/Deut/27/4': [('4/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '6', '7', 'contingency particle')],
    'lxx/swete/Deut/28/20': [('22/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '25', '26', 'contingency particle'), ('27/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '32', '33', 'contingency particle')],
    'lxx/swete/Deut/28/21': [('8/1', 'ἀν', 'pilot-grc:ἄν', 'PARTICLE', '10', '11', 'contingency particle')],
    'lxx/swete/Deut/28/22': [('21/1', 'ἃν', 'pilot-grc:ἄν', 'PARTICLE', '25', '26', 'contingency particle')],
    'lxx/swete/Deut/28/24': [('19/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '23', '24', 'contingency particle'), ('24/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '31', '32', 'contingency particle')],
    'lxx/swete/Deut/28/36': [('9/1', 'ἐὰν', 'pilot-grc:ἐάν', 'CONJ', '11', '12', 'contingency particle')],
    'lxx/swete/Deut/28/45': [('16/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '19', '20', 'contingency particle'), ('21/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '26', '27', 'contingency particle')],
    'lxx/swete/Deut/28/48': [('27/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '33', '34', 'contingency particle')],
    'lxx/swete/Deut/28/51': [('33/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '42', '43', 'contingency particle')],
    'lxx/swete/Deut/28/52': [('9/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '12', '13', 'contingency particle')],
    'lxx/swete/Deut/28/54': [('25/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '30', '31', 'contingency particle')],
    'lxx/swete/Deut/28/55': [('12/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '18', '19', 'contingency particle'), ('30/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '44', '45', 'contingency particle')],
    'lxx/swete/Deut/28/57': [('15/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '18', '19', 'contingency particle')],
    'lxx/swete/Deut/28/61': [('21/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '24', '25', 'contingency particle')],
    'lxx/swete/Deut/28/67': [('5/1', 'ἄν', 'pilot-grc:ἄν', 'PARTICLE', '7', '8', 'contingency particle'), ('13/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '20', '21', 'contingency particle')],
    'lxx/swete/Ps/104/45': [('2/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '3', '4', 'potential particle')],
    'lxx/swete/Ps/107/7': [('2/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '3', '4', 'potential particle')],
    'lxx/swete/Ps/109/1': [('12/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '14', '15', 'potential particle')],
    'lxx/swete/Ps/118/101': [('10/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '12', '13', 'potential particle')],
    'lxx/swete/Ps/118/11': [('10/1', 'ἄν', 'pilot-grc:ἄν', 'PARTICLE', '12', '13', 'potential particle')],
    'lxx/swete/Ps/118/71': [('7/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '10', '11', 'potential particle')],
    'lxx/swete/Ps/118/80': [('11/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '13', '14', 'potential particle')],
    'lxx/swete/Ps/118/92': [('11/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '11', '12', 'potential particle')],
    'lxx/swete/Ps/124/3': [('14/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '20', '21', 'potential particle')],
    'lxx/swete/Ps/91/8': [('16/1', 'ἂν', 'pilot-grc:ἄν', 'PARTICLE', '20', '21', 'potential particle')],
    'mt/wlc/1Chr/14/10': [('13ZYF/1', 'הַ', 'oshb:i', 'Ti', '8', '9', 'question particle')],
    'mt/wlc/1Chr/17/6': [('13M8D/1', 'הֲ', 'oshb:i', 'Ti', '10', '11', 'question particle')],
    'mt/wlc/1Chr/19/3': [('13h9p/1', 'הַֽ', 'oshb:d', 'Ti', '10', '11', 'question particle'), ('13qYw/1', 'הֲ', 'oshb:i', 'Ti', '26', '27', 'question particle')],
    'mt/wlc/1Chr/21/17': [('13dNA/1', 'הֲ', 'oshb:i', 'Ti', '7', '8', 'question particle')],
    'mt/wlc/1Chr/21/3': [('13TCm/1', 'הֲ', 'oshb:i', 'Ti', '16', '17', 'question particle')],
    'mt/wlc/1Chr/22/18': [('1352Z/1', 'הֲ', 'oshb:i', 'Ti', '1', '2', 'question particle')],
}

def verify_literal_annotation_boundary(v):
    # Do not mistake intentionally bracketed grammatical annotations for English.
    literal=re.sub(r'\[[^\]]*\]', '', v['layers']['literal']['text'])
    require(not re.search(r'\b(?:divine title suffix|feminine suffix|remaining prefix|(?:question|contingency|indefinite|potential|modal) particle)\b',literal),(v['id'],'unreviewed literal grammar annotation'))

def repair_particle_annotations(v,rewrite,require,tally):
    ref=v['id']
    rows=PARTICLE_ANNOTATIONS.get(ref,())
    if not rows:
        return False
    literal=v['layers']['literal']; text=literal['text']; tokens={t['id']:t for t in literal['tokens']}
    src=sources(v); changes={}
    for sid,surface,lemma,morphology,a,b,label in rows:
        source=f'{ref}/src/{sid}'
        c=src[source]
        require((c['surface'],c['lemma_id'],c['morphology'])==(surface,lemma,morphology),(ref,source,'unexpected source identity'))
        ids=[f'{ref}/literal/{n}' for n in (a,b)]
        first,last=[tokens[t] for t in ids]
        require(text[first['start']:last['end']]==label and first['surface']+' '+last['surface']==label,(ref,ids,'unexpected annotation span'))
        edges=[e for e in v['edges'] if e['target_layer']=='literal' and (set(e['target_ids'])&set(ids) or source in e['source_ids'])]
        require(len(edges)==1 and edges[0]['source_ids']==[source] and edges[0]['target_ids']==ids and edges[0]['relation']=='lexical',(ref,source,'unexpected literal edge'))
        edges[0]['relation']='grammatical'
        changes[ids[0]]=(first['surface'],'['+first['surface'])
        changes[ids[1]]=(last['surface'],last['surface']+']')
        tally['literal','Explicit grammatical particle annotation']+=1
    rewrite(v,'literal',changes)
    return True

def move(v, ss, src_targets, old, old_targets, n, former='lexical',*,dest_relation='lexical',new_lexical=False):
    a=exact_edge(v,'direct',ss,src_targets,dest_relation)
    b=exact_edge(v,'direct',old,old_targets,former)
    tok=tid(v,'direct',n)
    if new_lexical:v['edges'].append(edge(v,'direct',ss,[n]))
    else:a['target_ids'].append(tok)
    b['target_ids'].remove(tok)
    if not b['target_ids']:
        v['edges'].remove(b)

def rewrite(v,k,changes):
    """Replace or remove exact rendered tokens without renumbering unaffected occurrences."""
    l=v['layers'][k]
    at=0; parts=[]; count=0; keep=[]; length=0; trim=False
    for t in l['tokens']:
        start,end=t['start'],t['end']
        surface=t['surface']
        gap=l['text'][at:start]
        require(l['text'][start:end]==surface,(v['id'],t['id'],'invalid offset'))
        at=end
        if trim:
            require(gap.startswith(' '),(v['id'],t['id'],'expected following space'))
            gap=gap[1:]; trim=False
        if t['id'] in changes:
            old,new=changes[t['id']]
            require(surface==old,(v['id'],t['id'],old,surface))
            count+=1
            if new is None:
                if gap!=' ':
                    parts.append(gap);length+=len(gap);trim=True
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

MORE_LINKS={
 'lxx/swete/Deut/1/2':(['2/1'],[3],[],[5],5,'supplied'),
 'lxx/swete/1Sam/2/33':(['21/1'],[29],[],[31],31,'supplied'),
 'lxx/swete/Job/4/2':(['9/1'],[19],[],[21],21,'supplied'),
 'lxx/swete/Job/7/11':(['15/1'],[24],[],[26],26,'supplied'),
 'lxx/swete/Job/9/30':(['7/1'],[12],[],[14],14,'supplied'),
 'lxx/swete/Lev/25/16':(['22/1'],[39],['23/1'],[40,41],41),
 'lxx/swete/Lev/27/28':(['22/1'],[30],['23/1'],[31,32],32),
 'lxx/swete/Hos/10/13':(['21/1'],[27],['22/1'],[28,29],29),
 'lxx/swete/Deut/24/2':(['4/1'],[7],['5/1'],[8,9],9),
 'lxx/swete/Job/4/4':(['5/1'],[12],['7/1'],[13,14],14),
 'lxx/swete/Eccl/7/16':(['6/1'],[7],['7/1'],[8,9],9),
 'lxx/swete/Isa/5/18':(['11/1'],[20],['13/1'],[21,22,23],23),
 'lxx/swete/Judg/12/5':(['25/1'],[37],['23/1'],[36],36),
 'lxx/swete/Esth/6/10':(['25/1'],[32],['26/1'],[33,34,35],33),
}
NOUN_EDGE_ADDITIONS={
 'lxx/swete/2Sam/15/16':('11/1',['12/1'],[11,12,13],13),
 'lxx/swete/2Sam/15/18':('71/1',['72/1'],[89,90],90),
 'lxx/swete/2Chr/31/16':('22/1',['23/1'],[36,37],37),
 'lxx/swete/Hab/3/6':('2/1',['3/1'],[4,5],5),
}
RANGE_OCCURRENCES={
 'mt/wlc/Num/5/3':['04xhx/1','04xhx/2','04TLE/1','046mu/1'],
 'lxx/swete/Num/5/3':['1/1','2/1','3/1','4/1'],
}
OT_SPLITS={'mt/wlc/1Kgs/17/1': [(['11kYz/1', '11kYz/2'], [26], 'lexical'), (['11ya6/1', '11kYz/3'], [27], 'grammatical')], 'mt/wlc/1Kgs/18/15': [(['11Wsa/1', '11Wsa/2'], [11], 'lexical'), (['11yvt/1', '11Wsa/3'], [12], 'grammatical')], 'mt/wlc/2Kgs/3/14': [(['12Qq3/1', '12Qq3/2'], [11], 'lexical'), (['12Y6k/1', '12Qq3/3'], [12], 'grammatical')], 'mt/wlc/2Kgs/5/16': [(['12w3o/1', '12w3o/2'], [9], 'lexical'), (['12orY/1', '12w3o/3'], [10], 'grammatical')], 'mt/wlc/Ps/77/8': [(['19qun/2', '195kJ/1'], [8], 'grammatical'), (['19ezp/1', '19ezp/2'], [9, 10], 'lexical')], 'lxx/swete/Ps/76/8': [(['8/1', '9/1'], [8], 'grammatical'), (['10/1', '11/1'], [9, 10], 'lexical')], 'lxx/swete/Ps/77/68': [(['6/1', '7/1'], [11], 'lexical'), (['8/1', '9/1'], [12], 'lexical')], 'lxx/swete/Josh/8/20': [(['6/1', '7/1', '8/1'], [8], 'lexical'), (['9/1'], [9], 'lexical')], 'lxx/swete/Judg/17/10': [(['31/1'], [39], 'lexical'), (['28/1', '29/1', '30/1'], [40, 41], 'lexical')], 'mt/wlc/1Kgs/9/7': [(['11gS3/1', '11gS3/2', '11WLs/1'], [32, 33], 'lexical'), (['11WLs/2'], [34], 'lexical')], 'mt/wlc/2Kgs/17/18': [(['12KFH/1', '12KFH/2'], [13], 'lexical'), (['128ey/2'], [14], 'lexical'), (['128ey/1'], [15], 'lexical')], 'mt/wlc/1Chr/29/12': [(['13bQJ/1', '13bQJ/2', '13bQJ/3'], [8, 9], 'lexical'), (['13bQJ/4'], [10], 'lexical')], 'mt/wlc/2Chr/6/16': [(['14wfG/1', '14wfG/2', '14wfG/3'], [37, 38], 'lexical'), (['14wfG/4'], [39], 'lexical')], 'mt/wlc/2Chr/7/20': [(['14u7g/1', '14u7g/2'], [29], 'lexical'), (['14F46/2'], [30], 'lexical'), (['14F46/1'], [31], 'lexical')], 'mt/wlc/Isa/57/16': [(['23GiU/1', '23GiU/2', '23GiU/3'], [21], 'lexical'), (['23GiU/4'], [22], 'lexical')], 'mt/wlc/Jer/7/15': [(['24PbF/1', '24PbF/2', '24suR/1'], [7, 8], 'lexical'), (['24suR/2'], [9], 'lexical')]}
OT_SPLITS.update({
    'mt/wlc/Exod/28/25': [(['0256X/1'], [27], 'grammatical'), (['025Dq/2'], [28], 'grammatical'), (['02unZ/1', '025Dq/1'], [29], 'lexical')],
    'mt/wlc/Exod/29/33': [(['02pXS/1'], [12], 'grammatical'), (['02pXS/2', '02j5m/1'], [13], 'lexical'), (['02j5m/2'], [14], 'grammatical')],
    'mt/wlc/Deut/7/19': [(['05eCW/1', '05eCW/2'], [42], 'grammatical'), (['05NTZ/1', '05eCW/3'], [43], 'grammatical')],
    'lxx/swete/Deut/14/9': [(['10/1'], [14], 'grammatical'), (['11/1', '12/1', '13/1'], [15], 'lexical')],
    'lxx/swete/Deut/14/10': [(['3/1'], [3], 'grammatical'), (['5/1', '6/1'], [4], 'lexical'), (['4/1'], [5], 'grammatical')],
    'mt/wlc/2Kgs/8/18': [(['12kSN/1', '12kSN/2'], [27], 'grammatical'), (['12M79/1', '12M79/2'], [28], 'lexical')],
    'lxx/swete/2Kgs/14/14': [(['24/1'], [33], 'grammatical'), (['25/1', '26/1', '27/1'], [34], 'lexical')],
    'mt/wlc/2Kgs/19/25': [(['121xJ/1', '121xJ/2'], [12], 'grammatical'), (['12XbU/1'], [13], 'lexical'), (['121xJ/3'], [14], 'lexical')],
    'mt/wlc/Neh/5/8': [(['16mry/2'], [27], 'grammatical'), (['16bcM/1', '16bcM/2', '16mry/1'], [24, 25, 26, 28], 'lexical')],
    'lxx/swete/Job/18/19': [(['9/1', '10/1', '11/1'], [16], 'grammatical'), (['12/1'], [17], 'lexical')],
    'mt/wlc/Eccl/3/21': [(['21965/2'], [12], 'lexical'), (['21Pw8/1', '21Pw8/2', '21Pw8/3'], [13], 'lexical')],
    'mt/wlc/Jonah/1/7': [(['32BU7/4'], [24], 'grammatical'), (['32BU7/1', '32BU7/2', '32BU7/3'], [23, 25], 'lexical')],
    'mt/wlc/Jonah/1/8': [(['32fPi/2'], [14], 'grammatical'), (['32zTj/1', '32zTj/2', '32fPi/1'], [13, 15], 'lexical')],
    'mt/wlc/Jonah/1/12': [(['32PVx/4'], [39], 'grammatical'), (['32PVx/1', '32PVx/2', '32PVx/3'], [37, 38], 'lexical')],
    'lxx/swete/Jonah/4/10': [(['9/1', '13/1'], [14], 'grammatical'), (['10/1', '14/1'], [15], 'grammatical')],
    'lxx/swete/Hab/2/6': [(['19/1'], [33], 'grammatical'), (['21/1'], [34], 'lexical'), (['20/1'], [35], 'grammatical'), (['22/1'], [36], 'grammatical')],
})
OT_SPLIT_EXPECTED={
    ('mt/wlc/Exod/28/25', 27): 'at',
    ('mt/wlc/Exod/28/25', 28): 'its',
    ('mt/wlc/Exod/28/25', 29): 'front',
    ('mt/wlc/Exod/29/33', 12): 'to',
    ('mt/wlc/Exod/29/33', 13): 'ordain',
    ('mt/wlc/Exod/29/33', 14): 'them',
    ('mt/wlc/Deut/7/19', 42): 'of',
    ('mt/wlc/Deut/7/19', 43): 'whom',
    ('lxx/swete/Deut/14/9', 14): 'that',
    ('lxx/swete/Deut/14/9', 15): 'have',
    ('lxx/swete/Deut/14/10', 3): 'that',
    ('lxx/swete/Deut/14/10', 4): 'have',
    ('lxx/swete/Deut/14/10', 5): 'no',
    ('mt/wlc/2Kgs/8/18', 27): 'his',
    ('mt/wlc/2Kgs/8/18', 28): 'wife',
    ('lxx/swete/2Kgs/14/14', 33): 'the',
    ('lxx/swete/2Kgs/14/14', 34): 'hostages',
    ('mt/wlc/2Kgs/19/25', 12): 'from',
    ('mt/wlc/2Kgs/19/25', 13): 'ancient',
    ('mt/wlc/2Kgs/19/25', 14): 'days',
    ('mt/wlc/Neh/5/8', 27): 'we',
    ('mt/wlc/Neh/5/8', 24): 'as',
    ('mt/wlc/Neh/5/8', 25): 'far',
    ('mt/wlc/Neh/5/8', 26): 'as',
    ('mt/wlc/Neh/5/8', 28): 'could',
    ('lxx/swete/Job/18/19', 16): 'under',
    ('lxx/swete/Job/18/19', 17): 'heaven',
    ('mt/wlc/Eccl/3/21', 12): 'goes',
    ('mt/wlc/Eccl/3/21', 13): 'upward',
    ('mt/wlc/Jonah/1/7', 24): 'whose',
    ('mt/wlc/Jonah/1/7', 23): 'on',
    ('mt/wlc/Jonah/1/7', 25): 'account',
    ('mt/wlc/Jonah/1/8', 14): 'whose',
    ('mt/wlc/Jonah/1/8', 13): 'on',
    ('mt/wlc/Jonah/1/8', 15): 'account',
    ('mt/wlc/Jonah/1/12', 39): 'me',
    ('mt/wlc/Jonah/1/12', 37): 'because',
    ('mt/wlc/Jonah/1/12', 38): 'of',
    ('lxx/swete/Jonah/4/10', 14): 'for',
    ('lxx/swete/Jonah/4/10', 15): 'which',
    ('lxx/swete/Hab/2/6', 33): 'what',
    ('lxx/swete/Hab/2/6', 34): 'is',
    ('lxx/swete/Hab/2/6', 35): 'not',
    ('lxx/swete/Hab/2/6', 36): 'his',
}
OT_SPLITS.update({
    'lxx/swete/Lev/9/22': [(['12/1'], [18], 'grammatical'), (['13/1', '14/1', '15/1'], [19, 20], 'lexical')],
    'lxx/swete/Lev/10/17': [(['5/1'], [6], 'grammatical'), (['6/1', '7/1', '8/1'], [7, 8], 'lexical')],
    'lxx/swete/Lev/10/19': [(['27/1'], [39], 'grammatical'), (['28/1', '29/1', '30/1'], [40, 41], 'lexical')],
    'lxx/swete/Deut/1/31': [(['19/1', '20/1'], [28], 'grammatical'), (['21/1'], [29], 'grammatical'), (['23/1'], [30], 'lexical')],
    'mt/wlc/Deut/4/21': [(['05ose/1'], [16], 'grammatical'), (['05min/2'], [17], 'grammatical'), (['05min/1'], [18, 20], 'lexical'), (['05ose/2'], [19], 'grammatical')],
    'lxx/swete/Josh/3/16': [(['28/1'], [45], 'grammatical'), (['29/1', '30/1', '31/1'], [46], 'lexical')],
    'mt/wlc/Josh/15/5': [(['06cfw/1'], [21], 'grammatical'), (['06cfw/2'], [22, 24], 'lexical'), (['066j8/1', '066j8/2'], [23], 'lexical')],
    'mt/wlc/Josh/18/12': [(['06ofC/1'], [4], 'grammatical'), (['06ofC/2'], [5, 7], 'lexical'), (['06qYG/1', '06qYG/2'], [6], 'lexical')],
    'mt/wlc/Josh/18/20': [(['06nrC/1'], [7], 'grammatical'), (['06nrC/2'], [8, 10], 'lexical'), (['06USe/1', '06USe/2'], [9], 'lexical')],
    'lxx/swete/2Sam/10/9': [(['11/1'], [15], 'grammatical'), (['12/1', '13/1', '14/1'], [16, 17], 'lexical')],
    'lxx/swete/2Kgs/15/16': [(['25/1'], [31], 'grammatical'), (['26/1', '27/1', '28/1'], [32, 33], 'lexical')],
    'lxx/swete/2Chr/31/14': [(['20/1'], [29], 'grammatical'), (['22/1', '23/1'], [30], 'lexical'), (['21/1'], [31, 32], 'lexical')],
    'lxx/swete/Isa/48/17': [(['20/1', '23/1'], [34], 'grammatical'), (['21/1', '24/1'], [35], 'grammatical')],
    'lxx/swete/Lam/4/14': [(['10/1', '11/1'], [15], 'grammatical'), (['12/1', '13/1'], [16], 'lexical')],
    'lxx/swete/Ezek/42/14': [(['30/1', '33/1'], [39], 'grammatical'), (['31/1', '34/1'], [40], 'grammatical')],
    'lxx/swete/Amos/9/12': [(['11/1', '17/1'], [11], 'grammatical'), (['12/1', '18/1'], [12], 'grammatical')],
    'lxx/swete/Mic/5/8': [(['34/1', '35/1'], [49], 'grammatical'), (['36/1'], [50], 'grammatical'), (['37/1'], [51], 'lexical')],
})
OT_SPLIT_EXPECTED.update({
    ('lxx/swete/Lev/9/22', 18): 'the',
    ('lxx/swete/Lev/9/22', 19): 'sin',
    ('lxx/swete/Lev/9/22', 20): 'offering',
    ('lxx/swete/Lev/10/17', 6): 'the',
    ('lxx/swete/Lev/10/17', 7): 'sin',
    ('lxx/swete/Lev/10/17', 8): 'offering',
    ('lxx/swete/Lev/10/19', 39): 'the',
    ('lxx/swete/Lev/10/19', 40): 'sin',
    ('lxx/swete/Lev/10/19', 41): 'offerings',
    ('lxx/swete/Deut/1/31', 28): 'as',
    ('lxx/swete/Deut/1/31', 29): 'a',
    ('lxx/swete/Deut/1/31', 30): 'man',
    ('mt/wlc/Deut/4/21', 16): 'that',
    ('mt/wlc/Deut/4/21', 17): 'I',
    ('mt/wlc/Deut/4/21', 18): 'would',
    ('mt/wlc/Deut/4/21', 20): 'cross',
    ('mt/wlc/Deut/4/21', 19): 'not',
    ('lxx/swete/Josh/3/16', 45): 'until',
    ('lxx/swete/Josh/3/16', 46): 'finally',
    ('mt/wlc/Josh/15/5', 21): 'on',
    ('mt/wlc/Josh/15/5', 22): 'the',
    ('mt/wlc/Josh/15/5', 24): 'side',
    ('mt/wlc/Josh/15/5', 23): 'north',
    ('mt/wlc/Josh/18/12', 4): 'on',
    ('mt/wlc/Josh/18/12', 5): 'the',
    ('mt/wlc/Josh/18/12', 7): 'side',
    ('mt/wlc/Josh/18/12', 6): 'north',
    ('mt/wlc/Josh/18/20', 7): 'on',
    ('mt/wlc/Josh/18/20', 8): 'the',
    ('mt/wlc/Josh/18/20', 10): 'side',
    ('mt/wlc/Josh/18/20', 9): 'east',
    ('lxx/swete/2Sam/10/9', 15): 'from',
    ('lxx/swete/2Sam/10/9', 16): 'the',
    ('lxx/swete/2Sam/10/9', 17): 'front',
    ('lxx/swete/2Kgs/15/16', 31): 'the',
    ('lxx/swete/2Kgs/15/16', 32): 'pregnant',
    ('lxx/swete/2Kgs/15/16', 33): 'women',
    ('lxx/swete/2Chr/31/14', 29): 'the',
    ('lxx/swete/2Chr/31/14', 30): 'most',
    ('lxx/swete/2Chr/31/14', 31): 'holy',
    ('lxx/swete/2Chr/31/14', 32): 'things',
    ('lxx/swete/Isa/48/17', 34): 'in',
    ('lxx/swete/Isa/48/17', 35): 'which',
    ('lxx/swete/Lam/4/14', 15): 'when',
    ('lxx/swete/Lam/4/14', 16): 'unable',
    ('lxx/swete/Ezek/42/14', 39): 'in',
    ('lxx/swete/Ezek/42/14', 40): 'which',
    ('lxx/swete/Amos/9/12', 11): 'upon',
    ('lxx/swete/Amos/9/12', 12): 'whom',
    ('lxx/swete/Mic/5/8', 49): 'no',
    ('lxx/swete/Mic/5/8', 50): 'one',
    ('lxx/swete/Mic/5/8', 51): 'rescues',
})
OT_SPLITS.update({
    'mt/wlc/1Chr/14/4': [(['13iog/1', '13ZR9/1', '13z2U/1'], [10], 'grammatical'), (['13z2U/2'], [11], 'grammatical')],
    'lxx/swete/Ps/103/33': [(['4/1', '5/1'], [7, 8, 9], 'grammatical'), (['7/1'], [10], 'grammatical'), (['6/1'], [11], 'lexical')],
    'mt/wlc/Lev/20/15': [(['03Cs2/1'], [13], 'grammatical'), (['03QCd/1'], [12, 14, 15], 'lexical')],
    'mt/wlc/Lev/20/16': [(['03JSL/1'], [26], 'grammatical'), (['03qWL/1'], [24, 25, 27, 28], 'lexical')],
    'mt/wlc/Lev/20/27': [(['03BcP/1'], [19], 'grammatical'), (['03cFA/1'], [17, 18, 20, 21], 'lexical')],
    'mt/wlc/Judg/13/22': [(['0799n/1'], [10], 'grammatical'), (['07SnR/1'], [8, 9, 11], 'lexical')],
    'mt/wlc/Judg/15/13': [(['07Nbz/1'], [13], 'grammatical'), (['07Dh7/1'], [11, 12, 14], 'lexical')],
    'mt/wlc/Ezek/3/18': [(['26XQw/1'], [12], 'grammatical'), (['26Ssi/1'], [10, 11, 13], 'lexical')],
})
OT_SPLIT_EXPECTED.update({
    ('mt/wlc/1Chr/14/4', 10): 'to',
    ('mt/wlc/1Chr/14/4', 11): 'him',
    ('lxx/swete/Ps/103/33', 7): 'as',
    ('lxx/swete/Ps/103/33', 8): 'long',
    ('lxx/swete/Ps/103/33', 9): 'as',
    ('lxx/swete/Ps/103/33', 10): 'I',
    ('lxx/swete/Ps/103/33', 11): 'live',
    ('mt/wlc/Lev/20/15', 13): 'surely',
    ('mt/wlc/Lev/20/15', 12): 'shall',
    ('mt/wlc/Lev/20/15', 14): 'be',
    ('mt/wlc/Lev/20/15', 15): 'executed',
    ('mt/wlc/Lev/20/16', 26): 'surely',
    ('mt/wlc/Lev/20/16', 24): 'They',
    ('mt/wlc/Lev/20/16', 25): 'shall',
    ('mt/wlc/Lev/20/16', 27): 'be',
    ('mt/wlc/Lev/20/16', 28): 'executed',
    ('mt/wlc/Lev/20/27', 19): 'surely',
    ('mt/wlc/Lev/20/27', 17): 'they',
    ('mt/wlc/Lev/20/27', 18): 'shall',
    ('mt/wlc/Lev/20/27', 20): 'be',
    ('mt/wlc/Lev/20/27', 21): 'executed',
    ('mt/wlc/Judg/13/22', 10): 'surely',
    ('mt/wlc/Judg/13/22', 8): 'We',
    ('mt/wlc/Judg/13/22', 9): 'will',
    ('mt/wlc/Judg/13/22', 11): 'die',
    ('mt/wlc/Judg/15/13', 13): 'surely',
    ('mt/wlc/Judg/15/13', 11): 'we',
    ('mt/wlc/Judg/15/13', 12): 'will',
    ('mt/wlc/Judg/15/13', 14): 'bind',
    ('mt/wlc/Ezek/3/18', 12): 'surely',
    ('mt/wlc/Ezek/3/18', 10): 'You',
    ('mt/wlc/Ezek/3/18', 11): 'shall',
    ('mt/wlc/Ezek/3/18', 13): 'die',
})
OT_MULTIPLE_CLAUSES={
    'lxx/swete/Lev/7/8': [[(['3/1'], [4], 'grammatical'), (['4/1'], [3, 5], 'lexical')], [(['12/1'], [16], 'grammatical'), (['13/1'], [14, 15, 17, 18], 'lexical')], [(['18/1'], [28], 'grammatical'), (['19/1', '20/1'], [26, 27, 29, 30], 'lexical')]],
    'lxx/swete/Lev/19/20': [[(['17/1'], [26], 'grammatical'), (['18/1'], [25, 27, 28], 'lexical')], [(['21/1'], [34], 'grammatical'), (['22/1'], [33, 35, 36], 'lexical')], [(['27/1'], [50], 'grammatical'), (['28/1', '29/1'], [48, 49, 51], 'lexical')], [(['31/1'], [55], 'grammatical'), (['32/1'], [53, 54, 56], 'lexical')]],
    'lxx/swete/Lev/25/53': [[(['2/1'], [2], 'grammatical'), (['3/1', '4/1'], [3], 'lexical')]],
}
OT_SPLIT_EXPECTED.update({
    ('lxx/swete/Lev/7/8', 4): 'indeed',
    ('lxx/swete/Lev/7/8', 3): 'he',
    ('lxx/swete/Lev/7/8', 5): 'eats',
    ('lxx/swete/Lev/7/8', 16): 'not',
    ('lxx/swete/Lev/7/8', 14): 'it',
    ('lxx/swete/Lev/7/8', 15): 'will',
    ('lxx/swete/Lev/7/8', 17): 'be',
    ('lxx/swete/Lev/7/8', 18): 'accepted',
    ('lxx/swete/Lev/7/8', 28): 'not',
    ('lxx/swete/Lev/7/8', 26): 'it',
    ('lxx/swete/Lev/7/8', 27): 'will',
    ('lxx/swete/Lev/7/8', 29): 'be',
    ('lxx/swete/Lev/7/8', 30): 'reckoned',
    ('lxx/swete/Lev/19/20', 26): 'not',
    ('lxx/swete/Lev/19/20', 25): 'has',
    ('lxx/swete/Lev/19/20', 27): 'been',
    ('lxx/swete/Lev/19/20', 28): 'redeemed',
    ('lxx/swete/Lev/19/20', 34): 'not',
    ('lxx/swete/Lev/19/20', 33): 'has',
    ('lxx/swete/Lev/19/20', 35): 'been',
    ('lxx/swete/Lev/19/20', 36): 'given',
    ('lxx/swete/Lev/19/20', 50): 'not',
    ('lxx/swete/Lev/19/20', 48): 'They',
    ('lxx/swete/Lev/19/20', 49): 'shall',
    ('lxx/swete/Lev/19/20', 51): 'die',
    ('lxx/swete/Lev/19/20', 55): 'not',
    ('lxx/swete/Lev/19/20', 53): 'she',
    ('lxx/swete/Lev/19/20', 54): 'was',
    ('lxx/swete/Lev/19/20', 56): 'freed',
    ('lxx/swete/Lev/25/53', 2): 'by',
    ('lxx/swete/Lev/25/53', 3): 'year',
})
OT_SPLITS.update({
    'lxx/swete/Lev/19/35': [(['1/1'], [4], 'grammatical'), (['2/1', '3/1'], [1, 2, 3], 'lexical')],
    'lxx/swete/Deut/14/21': [(['13/1'], [17], 'lexical'), (['14/1'], [18], 'grammatical'), (['15/1'], [19], 'lexical')],
    'mt/wlc/Deut/14/22': [(['05J2d/1'], [3], 'grammatical'), (['05CqT/1'], [1, 2, 4], 'lexical')],
    'mt/wlc/Deut/15/20': [(['05oAZ/1'], [9], 'lexical'), (['05Fof/1'], [10], 'grammatical'), (['05Fof/2'], [11], 'lexical')],
    'lxx/swete/Deut/15/20': [(['5/1'], [8], 'lexical'), (['6/1'], [9], 'grammatical'), (['7/1'], [10], 'lexical')],
    'mt/wlc/Judg/11/40': [(['0798g/1'], [1], 'grammatical'), (['0798g/2'], [2], 'lexical'), (['07QQU/2'], [3], 'grammatical'), (['07QQU/1'], [4], 'lexical')],
    'lxx/swete/Judg/11/40': [(['1/1'], [1], 'grammatical'), (['2/1'], [2], 'lexical'), (['3/1'], [3], 'grammatical'), (['4/1'], [4], 'lexical')],
    'mt/wlc/2Chr/9/24': [(['14AKQ/1', '14c7n/1'], [30], 'lexical'), (['14qqw/1'], [31], 'grammatical'), (['14qqw/2'], [32], 'lexical')],
    'lxx/swete/2Chr/9/24': [(['23/1'], [29], 'lexical'), (['21/1', '22/1'], [30], 'grammatical'), (['24/1'], [31], 'lexical')],
})
OT_SPLIT_EXPECTED.update({
    ('lxx/swete/Lev/19/35', 4): 'no',
    ('lxx/swete/Lev/19/35', 1): 'You',
    ('lxx/swete/Lev/19/35', 2): 'shall',
    ('lxx/swete/Lev/19/35', 3): 'do',
    ('lxx/swete/Deut/14/21', 17): 'year',
    ('lxx/swete/Deut/14/21', 18): 'by',
    ('lxx/swete/Deut/14/21', 19): 'year',
    ('mt/wlc/Deut/14/22', 3): 'faithfully',
    ('mt/wlc/Deut/14/22', 1): 'You',
    ('mt/wlc/Deut/14/22', 2): 'shall',
    ('mt/wlc/Deut/14/22', 4): 'tithe',
    ('mt/wlc/Deut/15/20', 9): 'year',
    ('mt/wlc/Deut/15/20', 10): 'by',
    ('mt/wlc/Deut/15/20', 11): 'year',
    ('lxx/swete/Deut/15/20', 8): 'year',
    ('lxx/swete/Deut/15/20', 9): 'by',
    ('lxx/swete/Deut/15/20', 10): 'year',
    ('mt/wlc/Judg/11/40', 1): 'from',
    ('mt/wlc/Judg/11/40', 2): 'year',
    ('mt/wlc/Judg/11/40', 3): 'to',
    ('mt/wlc/Judg/11/40', 4): 'year',
    ('lxx/swete/Judg/11/40', 1): 'from',
    ('lxx/swete/Judg/11/40', 2): 'year',
    ('lxx/swete/Judg/11/40', 3): 'to',
    ('lxx/swete/Judg/11/40', 4): 'year',
    ('mt/wlc/2Chr/9/24', 30): 'year',
    ('mt/wlc/2Chr/9/24', 31): 'by',
    ('mt/wlc/2Chr/9/24', 32): 'year',
    ('lxx/swete/2Chr/9/24', 29): 'year',
    ('lxx/swete/2Chr/9/24', 30): 'by',
    ('lxx/swete/2Chr/9/24', 31): 'year',
})
OT_RESTORED_NOUN_EDGES={
    'mt/wlc/Gen/39/11': ([(['01Xr8/1','01evS/1','01evS/2'],[24,25],'lexical')], [(['01Xr8/1','01evS/2'],[24],'lexical'), (['01evS/1'],[25],'grammatical')], {24:'men',25:'of'}),
    'mt/wlc/Num/1/4': ([(['04NQN/1','04uLf/1'],[2,3],'lexical'), (['04kA7/1'],[4,5],'lexical')], [(['04NQN/1','04uLf/1'],[2,3,5],'lexical'), (['04kA7/1'],[4],'grammatical')], {2:'one',3:'man',4:'from',5:'each'}),
    'lxx/swete/Lev/2/11': ([([],[22,23],'supplied'), (['17/1','18/1'],[25],'lexical')], [(['17/1','18/1'],[22,23,25],'lexical')], {22:'you',23:'will',25:'bring'}),
    'mt/wlc/2Kgs/9/2': ([(['12oVd/1'], [41], 'lexical'), (['12Qiq/1'], [42], 'lexical'), (['12Qiq/2'], [43], 'lexical')], [([], [41], 'supplied'), (['12Qiq/1'], [42], 'grammatical'), (['12oVd/1','12Qiq/2'], [43], 'lexical')], {41: 'an', 42: 'inner', 43: 'room'}),
    'mt/wlc/1Sam/14/1': ([(['09C4T/1', '09C4T/2'], [35], 'lexical'), (['09ErU/1'], [36, 37, 38], 'lexical')], [(['09C4T/1'], [35], 'grammatical'), (['09ErU/1'], [36, 37], 'lexical'), (['09C4T/2'], [38], 'lexical')], {35: 'on', 36: 'the', 37: 'other', 38: 'side'}),
    'mt/wlc/2Kgs/5/14': ([([], [29], 'supplied'), (['12CTn/2'], [30], 'lexical')], [(['12CTn/2'], [29, 30], 'lexical')], {29: 'the', 30: 'of'}),
    'mt/wlc/2Kgs/10/24': ([(['12fDt/1', '12Zsb/1'], [39], 'lexical'), (['12Zsb/2'], [40, 41], 'lexical')], [(['12fDt/1'], [39], 'grammatical'), (['12Zsb/2'], [40], 'grammatical'), (['12Zsb/1'], [41], 'lexical')], {39: 'into', 40: 'your', 41: 'hands'}),
    'mt/wlc/2Chr/8/13': ([(['14159/2', '14159/3'], [2, 3], 'lexical'), (['14yeC/1'], [4, 5], 'lexical'), (['14Wj8/1', '14Wj8/2'], [6], 'lexical')], [(['14159/2'], [2, 3], 'grammatical'), (['14yeC/1', '14Wj8/1', '14Wj8/2'], [4, 5], 'lexical'), (['14159/3'], [6], 'lexical')], {2: 'according', 3: 'to', 4: 'each', 5: 'day’s', 6: 'requirement'}),
    'mt/wlc/Job/6/28': ([(['18QR7/2', '18388/1'], [14], 'lexical'), ([], [16], 'supplied')], [(['18QR7/2'], [14], 'grammatical'), (['18388/1'], [16], 'lexical')], {14: 'to', 16: 'face'}),
}
SWETE_SUBJECT_FIXES={'lxx/swete/Exod/28/6': (['2/1', '3/1'], ['ποιήσου', 'σιν'], (2, 2), 'you', 'they', 'The pinned form ποιήσου- σιν is displayed in two pieces. Read together, ποιήσουσιν is third-person plural, “they shall make.”'), 'lxx/swete/Lev/21/7': (['20/1'], ['ἁγιάσει'], (25, 33), 'you', 'he', 'The pinned ἁγιάσει is third-person singular, “he shall sanctify.” The Greek clause does not name its subject.'), 'lxx/swete/Ezek/13/23': (['22/1'], ['γνώσεσθε'], (32, 30), 'they', 'you', 'The pinned γνώσεσθε addresses the hearers in the second-person plural (“you will know”).')}
OT_PARTIAL_FINITE_VERBS={'mt/wlc/Job/2/13': ({30: 'was', 31: 'very', 32: 'great'},
                     [(['18qTT/1'], [30], 'lexical'), ([], [32], 'supplied')],
                     [(['18qTT/1'], [30, 32], 'lexical')],
                     None),
 'mt/wlc/Amos/4/2': ({20: 'he', 21: 'will', 22: 'carry', 23: 'you', 24: 'away'},
                     [(['30njg/1'], [20, 21, 22], 'lexical'), (['30njg/2'], [24], 'lexical')],
                     [(['30njg/2'], [20, 21, 22, 24], 'lexical')],
                     '30njg/1'),
 'mt/wlc/Deut/3/3': ({27: 'no', 28: 'one', 29: 'of', 30: 'his', 31: 'survived'},
                     [(['05NH6/1', '05PP2/1'], [27], 'lexical'),
                      (['05sgH/1', '05sgH/2'], [28, 29, 30], 'lexical'),
                      (['057YZ/1'], [31], 'lexical')],
                     [(['05NH6/1'], [27], 'grammatical'),
                      (['05sgH/1'], [29], 'grammatical'),
                      (['05sgH/2'], [30], 'grammatical'),
                      (['057YZ/1'], [28], 'lexical'),
                      (['057YZ/1', '05PP2/1'], [31], 'lexical')],
                     None),
 'lxx/swete/Deut/31/2': ({18: 'I',
                          19: 'will',
                          20: 'not',
                          21: 'be',
                          22: 'able',
                          23: 'to',
                          24: 'go',
                          25: 'in',
                          27: 'go',
                          28: 'out',
                          29: 'any',
                          30: 'longer'},
                         [(['13/1'], [18, 19], 'lexical'), (['15/1'], [21, 22, 23, 24, 25], 'lexical')],
                         [(['13/1'], [18, 19, 21, 22], 'lexical'), (['15/1'], [23, 24, 25], 'lexical')],
                         None)}
OT_COMPOUND_NUMBER_LINKS={'lxx/swete/Num/31/32': (['19/1', '20/1', '21/1', '22/1'],
                         ['ἑβδομήκοντα', 'καὶ', 'πέντε', 'χιλιάδες'],
                         [27, 28],
                         ['seventy-five', 'thousand'],
                         'lexical',
                         [[['19/1', '20/1', '21/1'], [27]], [['22/1'], [28]]],
                         []),
 'mt/wlc/Num/31/33': (['04irc/1', '04H8U/1', '04H8U/2', '04VMs/1'],
                      ['שְׁנַ֥יִם', 'וְ', 'שִׁבְעִ֖ים', 'אָֽלֶף'],
                      [2, 3],
                      ['seventy-two', 'thousand'],
                      'lexical',
                      [[['04irc/1', '04H8U/1', '04H8U/2'], [2]], [['04VMs/1'], [3]]],
                      []),
 'lxx/swete/Num/31/33': (['3/1', '4/1', '5/1', '6/1'],
                         ['δύο', 'καὶ', 'ἑβδομήκοντα', 'χιλιάδες'],
                         [2, 3],
                         ['seventy-two', 'thousand'],
                         'lexical',
                         [[['3/1', '4/1', '5/1'], [2]], [['6/1'], [3]]],
                         []),
 'mt/wlc/Num/31/34': (['04ZwH/1', '04LWa/1', '04LWa/2', '04B8h/1'],
                      ['אֶחָ֥ד', 'וְ', 'שִׁשִּׁ֖ים', 'אָֽלֶף'],
                      [2, 3],
                      ['sixty-one', 'thousand'],
                      'lexical',
                      [[['04ZwH/1', '04LWa/1', '04LWa/2'], [2]], [['04B8h/1'], [3]]],
                      []),
 'lxx/swete/Num/31/34': (['2/1', '3/1', '4/1', '5/1'],
                         ['μία', 'καὶ', 'ἑξήκοντα', 'χιλιάδες'],
                         [1, 2],
                         ['sixty-one', 'thousand'],
                         'lexical',
                         [[['2/1', '3/1', '4/1'], [1]], [['5/1'], [2]]],
                         []),
 'mt/wlc/Num/31/35': (['04E4D/1', '0425D/1', '0425D/2', '04W8v/1'],
                      ['שְׁנַ֥יִם', 'וּ', 'שְׁלֹשִׁ֖ים', 'אָֽלֶף'],
                      [16, 17],
                      ['thirty-two', 'thousand'],
                      'lexical',
                      [[['04E4D/1', '0425D/1', '0425D/2'], [16]], [['04W8v/1'], [17]]],
                      []),
 'lxx/swete/Num/31/35': (['15/1', '16/1', '17/1', '18/1'],
                         ['δύο', 'κα', 'τριάκοντα', 'χιλιάδες'],
                         [19, 20],
                         ['thirty-two', 'thousand'],
                         'lexical',
                         [[['15/1', '16/1', '17/1'], [19]], [['18/1'], [20]]],
                         []),
 'mt/wlc/Num/31/38': (['04YU3/1', '04FWw/1', '04FWw/2', '04GqE/1'],
                      ['שִׁשָּׁ֥ה', 'וּ', 'שְׁלֹשִׁ֖ים', 'אָ֑לֶף'],
                      [5, 6],
                      ['thirty-six', 'thousand'],
                      'lexical',
                      [[['04YU3/1', '04FWw/1', '04FWw/2'], [5]], [['04GqE/1'], [6]]],
                      []),
 'lxx/swete/Num/31/38': (['3/1', '4/1', '5/1', '6/1'],
                         ['ἲξ', 'καὶ', 'τριάκοντα', 'χιλιάδες'],
                         [4, 5],
                         ['thirty-six', 'thousand'],
                         'lexical',
                         [[['3/1', '4/1', '5/1'], [4]], [['6/1'], [5]]],
                         []),
 'mt/wlc/Num/31/44': (['04MZP/1', '04u1k/1', '04u1k/2', '04KYu/1'],
                      ['שִׁשָּׁ֥ה', 'וּ', 'שְׁלֹשִׁ֖ים', 'אָֽלֶף'],
                      [2, 3],
                      ['thirty-six', 'thousand'],
                      'lexical',
                      [[['04MZP/1', '04u1k/1', '04u1k/2'], [2]], [['04KYu/1'], [3]]],
                      []),
 'lxx/swete/Num/31/44': (['3/1', '4/1', '5/1', '6/1'],
                         ['ἕξ', 'καὶ', 'τριάκοντα', 'χιλιάδες'],
                         [2, 3],
                         ['thirty-six', 'thousand'],
                         'lexical',
                         [[['3/1', '4/1', '5/1'], [2]], [['6/1'], [3]]],
                         []),
 'lxx/swete/Num/31/46': (['4/1', '5/1', '6/1', '7/1'],
                         ['ἓξ', 'καὶ', 'δέκα', 'χιλιάδες'],
                         [2, 3],
                         ['sixteen', 'thousand'],
                         'lexical',
                         [[['4/1', '5/1', '6/1'], [2]], [['7/1'], [3]]],
                         []),
 'lxx/swete/Num/31/52': (['11/1', '12/1', '13/1', '14/1'],
                         ['ἐξ', 'καὶ', 'δέκα', 'χιλιάδες'],
                         [16, 17],
                         ['sixteen', 'thousand'],
                         'lexical',
                         [[['11/1', '12/1', '13/1'], [16]], [['14/1'], [17]]],
                         []),
 'mt/wlc/1Chr/5/18': (['13AAU/1', '13fKo/1', '13fKo/2', '13hrP/1'],
                      ['אַרְבָּעִ֨ים', 'וְ', 'אַרְבָּעָ֥ה', 'אֶ֛לֶף'],
                      [39, 40],
                      ['forty-four', 'thousand'],
                      'lexical',
                      [[['13AAU/1', '13fKo/1', '13fKo/2'], [39]], [['13hrP/1'], [40]]],
                      []),
 'lxx/swete/1Chr/5/18': (['23/1', '24/1', '25/1', '26/1'],
                         ['τεσσεράκοντα', 'καὶ', 'τέσσαρες', 'χιλιάδες'],
                         [37, 38],
                         ['forty-four', 'thousand'],
                         'lexical',
                         [[['23/1', '24/1', '25/1'], [37]], [['26/1'], [38]]],
                         []),
 'mt/wlc/1Chr/5/21': (['13Csn/1', '13R9z/1', '13R9z/2', '13tn3/1'],
                      ['מָאתַ֤יִם', 'וַ', 'חֲמִשִּׁים֙', 'אֶ֔לֶף'],
                      [15, 16, 17, 18],
                      ['two', 'hundred', 'fifty', 'thousand'],
                      'lexical',
                      [[['13Csn/1'], [15, 16]], [['13R9z/2'], [17]], [['13tn3/1'], [18]]],
                      ['13R9z/1']),
 'mt/wlc/1Chr/7/2': (['13pCR/1', '137YV/1', '137YV/2', '13K4a/1'],
                     ['עֶשְׂרִֽים', 'וּ', 'שְׁנַ֥יִם', 'אֶ֖לֶף'],
                     [42, 43],
                     ['twenty-two', 'thousand'],
                     'lexical',
                     [[['13pCR/1', '137YV/1', '137YV/2'], [42]], [['13K4a/1'], [43]]],
                     []),
 'lxx/swete/1Chr/7/2': (['29/1', '30/1', '31/1', '32/1'],
                        ['εἴκοσι', 'καὶ', 'δύο', 'χιλιάδες'],
                        [42, 43],
                        ['twenty-two', 'thousand'],
                        'lexical',
                        [[['29/1', '30/1', '31/1'], [42]], [['32/1'], [43]]],
                        []),
 'mt/wlc/1Chr/7/4': (['13WGp/1', '13CRu/1', '13CRu/2', '13fwL/1'],
                     ['שְׁלֹשִׁ֥ים', 'וְ', 'שִׁשָּׁ֖ה', 'אָ֑לֶף'],
                     [22, 23],
                     ['thirty-six', 'thousand'],
                     'lexical',
                     [[['13WGp/1', '13CRu/1', '13CRu/2'], [22]], [['13fwL/1'], [23]]],
                     []),
 'lxx/swete/1Chr/7/4': (['15/1', '16/1', '17/1', '18/1'],
                        ['τριάκοντα', 'καὶ', 'ἓξ', 'χιλιάδες'],
                        [28, 29],
                        ['thirty-six', 'thousand'],
                        'lexical',
                        [[['15/1', '16/1', '17/1'], [28]], [['18/1'], [29]]],
                        []),
 'mt/wlc/1Chr/7/5': (['13P1q/1', '13LYS/1', '13LYS/2', '13SKN/1'],
                     ['שְׁמוֹנִ֤ים', 'וְ', 'שִׁבְעָה֙', 'אֶ֔לֶף'],
                     [15, 16],
                     ['eighty-seven', 'thousand'],
                     'lexical',
                     [[['13P1q/1', '13LYS/1', '13LYS/2'], [15]], [['13SKN/1'], [16]]],
                     []),
 'lxx/swete/1Chr/7/5': (['11/1', '12/1', '13/1', '14/1'],
                        ['ὁγδοήκοντα', 'καὶ', 'ἑπτὰ', 'χιλιάδες'],
                        [16, 17],
                        ['eighty-seven', 'thousand'],
                        'lexical',
                        [[['11/1', '12/1', '13/1'], [16]], [['14/1'], [17]]],
                        []),
 'mt/wlc/1Chr/7/7': (['13UxB/1', '13EQ6/1', '13EQ6/2', '13Hsg/1'],
                     ['עֶשְׂרִ֤ים', 'וּ', 'שְׁנַ֨יִם֙', 'אֶ֔לֶף'],
                     [31, 32],
                     ['twenty-two', 'thousand'],
                     'lexical',
                     [[['13UxB/1', '13EQ6/1', '13EQ6/2'], [31]], [['13Hsg/1'], [32]]],
                     []),
 'lxx/swete/1Chr/7/7': (['22/1', '23/1', '24/1', '25/1'],
                        ['εἴκοσι', 'καὶ', 'δύο', 'χιλιάδες'],
                        [31, 32],
                        ['twenty-two', 'thousand'],
                        'lexical',
                        [[['22/1', '23/1', '24/1'], [31]], [['25/1'], [32]]],
                        []),
 'lxx/swete/1Chr/7/11': (['10/1', '11/1', '12/1', '13/1'],
                         ['ἑπτὰ', 'καὶ', 'δέκα', 'χιλιάδες'],
                         [17, 18],
                         ['seventeen', 'thousand'],
                         'lexical',
                         [[['10/1', '11/1', '12/1'], [17]], [['13/1'], [18]]],
                         []),
 'mt/wlc/1Chr/7/40': (['13HnC/1', '13y8y/1', '13y8y/2', '13b5P/1'],
                      ['עֶשְׂרִ֥ים', 'וְ', 'שִׁשָּׁ֖ה', 'אָֽלֶף'],
                      [37, 38],
                      ['twenty-six', 'thousand'],
                      'lexical',
                      [[['13HnC/1', '13y8y/1', '13y8y/2'], [37]], [['13b5P/1'], [38]]],
                      []),
 'mt/wlc/Ezek/4/5': (['26GMz/1', '26uCN/1', '26Wmn/1', '26Wmn/2'],
                     ['שְׁלֹשׁ', 'מֵא֥וֹת', 'וְ', 'תִשְׁעִ֖ים'],
                     [18, 19, 20],
                     ['three', 'hundred', 'ninety'],
                     'lexical',
                     [[['26GMz/1'], [18]], [['26uCN/1'], [19]], [['26Wmn/2'], [20]]],
                     ['26Wmn/1']),
 'mt/wlc/Ezek/4/9': (['26oYa/1', '26L3V/1', '26Nkc/1', '26Nkc/2'],
                     ['שְׁלֹשׁ', 'מֵא֧וֹת', 'וְ', 'תִשְׁעִ֛ים'],
                     [48, 49, 50],
                     ['three', 'hundred', 'ninety'],
                     'lexical',
                     [[['26oYa/1'], [48]], [['26L3V/1'], [49]], [['26Nkc/2'], [50]]],
                     ['26Nkc/1'])}
OT_RECIPROCAL_EDGES={'mt/wlc/Gen/37/19': [(4, 'to', '01Poq/1', '01ps4/1', '01s1Y/1', '01s1Y/2')],
 'mt/wlc/Gen/42/21': [(4, 'to', '01EX5/1', '01zXL/1', '01kUh/1', '01kUh/2')],
 'lxx/swete/Gen/37/19': [(4, 'to', '3/1', '4/1', '6/1', '7/1')],
 'lxx/swete/Gen/42/21': [(4, 'to', '3/1', '4/1', '6/1', '7/1')],
 'mt/wlc/Exod/25/20': [(23, 'toward', '02ngQ/1', '026FS/1', '026U7/1', '026U7/2')],
 'mt/wlc/Exod/26/3': [(7, 'to', '02v2Y/1', '02w1p/1', '02MPM/1', '02MPM/2'),
                      (17, 'to', '02ttx/1', '02izd/1', '02GNT/1', '02GNT/2')],
 'mt/wlc/Gen/31/49': [(25, 'from', '01Zyo/1', '01x1j/1', '01x1j/2', '01x1j/3')],
 'mt/wlc/Gen/42/28': [(33, 'to', '01d6M/1', '013bX/1', '0123Z/1', '0123Z/2')],
 'mt/wlc/Exod/26/5': [(33, 'with', '02g1S/1', '027SA/1', '022Q5/1', '022Q5/2')],
 'mt/wlc/Exod/26/6': [(14, 'to', '02h9C/1', '02GDr/1', '02vF8/1', '02vF8/2')],
 'mt/wlc/Exod/26/17': [(10, 'to', '029MF/1', '02WTP/1', '02Fx8/1', '02Fx8/2')],
 'mt/wlc/Lev/26/37': [(5, 'over', '03355/1', '03Qq1/1', '03Qq1/2', '03Qq1/3')],
 'mt/wlc/Num/14/4': [(4, 'to', '04Ubd/1', '04oqY/1', '04HYy/1', '04HYy/2')],
 'mt/wlc/2Kgs/7/3': [(18, 'to', '12u1F/1', '12agt/1', '12csz/1', '12csz/2')],
 'mt/wlc/2Kgs/7/6': [(31, 'to', '12zHR/1', '12tip/1', '12KkZ/1', '12KkZ/2')],
 'mt/wlc/2Kgs/7/9': [(4, 'to', '12VM7/1', '12MLL/1', '124Gd/1', '124Gd/2')]}
OT_SCOPED_ARTICLES_AND_DATIVE={'mt/wlc/Josh/14/14': ({3: 'became', 4: 'an', 5: 'inheritance', 6: 'for', 7: 'Caleb'},
                       [(['06SEN/1', '0667g/1'], [6], 'lexical')],
                       [(['0667g/1'], [6], 'grammatical')],
                       {'06SEN/1': 'The predicative preposition is expressed by “became an inheritance,” without '
                                   'a separate preposition.'}),
 'lxx/swete/Prov/18/6': ({12: 'his', 13: 'brazen', 14: 'mouth'},
                         [(['7/1', '11/1', '12/1'], [13], 'lexical')],
                         [(['12/1'], [13], 'lexical')],
                         {'7/1': 'The English possessive determines “mouth”; the Greek noun article has no '
                                 'separate English form.',
                          '11/1': 'The adjective is attributive through English word order; its Greek article is '
                                  'not separately rendered.'}),
 'lxx/swete/Isa/3/24': ({28: 'the', 29: 'golden', 30: 'ornament', 46: 'the', 47: 'purple-centered', 48: 'tunic'},
                        [(['14/1', '18/1', '19/1'], [28, 29], 'lexical'), (['28/1', '30/1'], [46], 'grammatical')],
                        [(['14/1'], [28], 'grammatical'),
                         (['19/1'], [29], 'lexical'),
                         (['28/1'], [46], 'grammatical')],
                        {'18/1': 'The genitive “of the gold” is expressed as an English adjective, without a '
                                 'separate article.',
                         '30/1': 'The article introducing the postpositive adjective is represented by English '
                                 'attributive order.'})}
OT_SCOPED_ARTICLES_AND_DATIVE.update({'mt/wlc/Lev/24/22': ({12: 'the',
                       13: 'same',
                       14: 'for',
                       15: 'the',
                       16: 'sojourner',
                       17: 'and',
                       18: 'the',
                       19: 'native'},
                      [(['03VnZ/1', '03mHA/1'], [12, 13, 14], 'lexical'),
                       ([], [15], 'supplied'),
                       ([], [17, 18], 'supplied')],
                      [(['03VnZ/1', '03mHA/1'], [12, 13, 14], 'lexical'),
                       (['03VnZ/1'], [15], 'grammatical'),
                       (['03mHA/1'], [18], 'grammatical'),
                       ([], [17], 'supplied')],
                      {}),
 'mt/wlc/Neh/7/72': ({31: 'the', 32: 'seventh', 33: 'month'},
                     [(['16frz/1', '16EPL/1', '16EPL/2'], [31, 32], 'lexical')],
                     [(['16frz/1'], [31], 'grammatical'), (['16EPL/2'], [32], 'lexical')],
                     {'16EPL/1': 'The repeated article on the ordinal is not expressed separately in English '
                                 'pre-nominal order.'}),
 'lxx/swete/Esth/1/20': ({3: 'the', 4: 'law', 5: 'from', 6: 'the', 7: 'king'},
                         [(['5/1', '6/1', '7/1'], [5, 6], 'lexical')],
                         [(['6/1'], [5], 'grammatical'), (['7/1'], [6], 'grammatical')],
                         {'5/1': 'The article introducing the qualifying phrase is represented by English '
                                 'attributive order, not by a separate article.'}),
 'lxx/swete/Neh/13/25': ({27: 'by', 28: 'the', 29: 'court', 30: 'of', 31: 'the', 32: 'guard'},
                         [(['20/1', '21/1'], [27, 28], 'lexical')],
                         [(['20/1'], [27], 'grammatical'), (['21/1'], [28], 'grammatical')],
                         {})})
OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/140/5': ({9: 'and',
                         23: 'my',
                         24: 'head',
                         27: 'again',
                         28: 'and',
                         29: 'again',
                         30: 'my',
                         31: 'prayer',
                         34: 'their',
                         35: 'good',
                         36: 'pleasures'},
                        [(['18/1', '19/1', '20/1'], [27, 28, 29], 'lexical'),
                         (['14/1', '16/1'], [23], 'lexical'),
                         (['21/1', '23/1'], [30], 'lexical'),
                         (['25/1', '27/1'], [34], 'lexical')],
                        [(['18/1'], [27], 'lexical'),
                         (['19/1'], [28], 'grammatical'),
                         (['20/1'], [29], 'lexical'),
                         (['16/1'], [23], 'lexical'),
                         (['23/1'], [30], 'lexical'),
                         (['27/1'], [34], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '21/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '25/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})
OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/5/10': ({7: 'their',
                        8: 'mouth',
                        10: 'their',
                        11: 'heart',
                        15: 'Their',
                        16: 'throat',
                        25: 'with',
                        26: 'their',
                        27: 'tongues'},
                       [(['5/1', '7/1'], [7], 'lexical'),
                        (['9/1', '11/1'], [10], 'lexical'),
                        (['15/1', '17/1'], [15], 'lexical'),
                        (['18/1', '20/1'], [25, 26], 'lexical')],
                       [(['7/1'], [7], 'lexical'),
                        (['11/1'], [10], 'lexical'),
                        (['17/1'], [15], 'lexical'),
                        (['18/1'], [25], 'grammatical'),
                        (['20/1'], [26], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/7/6': ({6: 'my', 7: 'soul', 18: 'my', 19: 'life', 29: 'my', 30: 'glory', 3: 'the', 4: 'enemy'},
                      [(['5/1', '7/1'], [6], 'lexical'),
                       (['14/1', '16/1'], [18], 'lexical'),
                       (['18/1', '20/1'], [29], 'lexical')],
                      [(['7/1'], [6], 'lexical'), (['16/1'], [18], 'lexical'), (['20/1'], [29], 'lexical')],
                      {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                              'separately rendered.',
                       '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                       '18/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/8/2': ({3: 'our',
                       4: 'Lord',
                       9: 'your',
                       10: 'name',
                       17: 'your',
                       18: 'majesty',
                       1: 'Lord',
                       13: 'the',
                       14: 'earth',
                       23: 'the',
                       24: 'heavens'},
                      [(['2/1', '4/1'], [3], 'lexical'),
                       (['7/1', '9/1'], [9], 'lexical'),
                       (['16/1', '18/1'], [17], 'lexical')],
                      [(['4/1'], [3], 'lexical'), (['9/1'], [9], 'lexical'), (['18/1'], [17], 'lexical')],
                      {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                              'separately rendered.',
                       '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                              'separately rendered.',
                       '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/9/26': ({1: 'His',
                        2: 'ways',
                        9: 'your',
                        10: 'judgments',
                        22: 'his',
                        23: 'enemies',
                        16: 'presence',
                        15: 'his'},
                       [(['2/1', '4/1'], [1], 'lexical'),
                        (['9/1', '11/1'], [9], 'lexical'),
                        (['16/1', '18/1'], [22], 'lexical')],
                       [(['4/1'], [1], 'lexical'), (['11/1'], [9], 'lexical'), (['18/1'], [22], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/10/4': ({12: 'his',
                        13: 'throne',
                        18: 'His',
                        19: 'eyes',
                        25: 'his',
                        26: 'eyelids',
                        22: 'the',
                        23: 'poor',
                        28: 'the',
                        29: 'sons'},
                       [(['9/1', '11/1'], [12], 'lexical'),
                        (['12/1', '14/1'], [18], 'lexical'),
                        (['19/1', '21/1'], [25], 'lexical')],
                       [(['11/1'], [12], 'lexical'), (['14/1'], [18], 'lexical'), (['21/1'], [25], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/12/6': ({6: 'your',
                        7: 'mercy',
                        9: 'my',
                        10: 'heart',
                        14: 'your',
                        15: 'deliverance',
                        20: 'to',
                        21: 'the',
                        22: 'Lord',
                        24: 'who',
                        25: 'has',
                        26: 'done',
                        27: 'good',
                        28: 'to',
                        36: 'to',
                        37: 'the',
                        38: 'name',
                        39: 'of',
                        40: 'the',
                        41: 'Lord',
                        43: 'the',
                        44: 'Most',
                        45: 'High'},
                       [(['4/1', '6/1'], [6], 'lexical'),
                        (['9/1', '11/1'], [9], 'lexical'),
                        (['13/1', '15/1'], [14], 'lexical')],
                       [(['6/1'], [6], 'lexical'), (['11/1'], [9], 'lexical'), (['15/1'], [14], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'})})
OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/13/3': ({22: 'Their',
                        23: 'throat',
                        32: 'with',
                        33: 'their',
                        34: 'tongues',
                        41: 'their',
                        42: 'lips',
                        54: 'Their',
                        55: 'feet',
                        68: 'their',
                        69: 'ways',
                        88: 'their',
                        89: 'eyes',
                        40: 'under',
                        44: 'Their',
                        45: 'mouth',
                        67: 'in',
                        87: 'before'},
                       [(['15/1', '17/1'], [22], 'lexical'),
                        (['18/1', '20/1'], [32, 33], 'lexical'),
                        (['25/1', '27/1'], [41], 'lexical'),
                        (['36/1', '38/1'], [54], 'lexical'),
                        (['45/1', '47/1'], [68], 'lexical'),
                        (['58/1', '60/1'], [88], 'lexical')],
                       [(['17/1'], [22], 'lexical'),
                        (['18/1'], [32], 'grammatical'),
                        (['20/1'], [33], 'lexical'),
                        (['27/1'], [41], 'lexical'),
                        (['38/1'], [54], 'lexical'),
                        (['47/1'], [68], 'lexical'),
                        (['60/1'], [88], 'lexical')],
                       {'15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '25/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '36/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '45/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '58/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/15/4': ({1: 'Their',
                        2: 'weaknesses',
                        17: 'their',
                        18: 'gatherings',
                        26: 'their',
                        27: 'names',
                        30: 'with',
                        32: 'lips',
                        31: 'my'},
                       [(['2/1', '4/1'], [1], 'lexical'),
                        (['11/1', '13/1'], [17], 'lexical'),
                        (['19/1', '21/1'], [26], 'lexical')],
                       [(['4/1'], [1], 'lexical'), (['13/1'], [17], 'lexical'), (['21/1'], [26], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/15/9': ({2: 'my',
                        3: 'heart',
                        7: 'my',
                        8: 'tongue',
                        12: 'my',
                        13: 'flesh',
                        6: 'and',
                        16: 'in',
                        17: 'hope'},
                       [(['4/1', '6/1'], [2], 'lexical'),
                        (['9/1', '11/1'], [7], 'lexical'),
                        (['15/1', '17/1'], [12], 'lexical')],
                       [(['6/1'], [2], 'lexical'), (['11/1'], [7], 'lexical'), (['17/1'], [12], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/16/5': ({3: 'my',
                        4: 'steps',
                        6: 'your',
                        7: 'tracks',
                        11: 'my',
                        12: 'steps',
                        5: 'in',
                        9: 'so',
                        10: 'that',
                        14: 'not'},
                       [(['2/1', '4/1'], [3], 'lexical'),
                        (['6/1', '8/1'], [6], 'lexical'),
                        (['12/1', '14/1'], [11], 'lexical')],
                       [(['4/1'], [3], 'lexical'), (['8/1'], [6], 'lexical'), (['14/1'], [11], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/17/7': ({15: 'my',
                        16: 'God',
                        31: 'my',
                        32: 'cry',
                        38: 'his',
                        39: 'ears',
                        10: 'the',
                        11: 'Lord',
                        26: 'his',
                        24: 'voice',
                        23: 'my',
                        33: 'before',
                        34: 'him'},
                       [(['11/1', '13/1'], [15], 'lexical'),
                        (['23/1', '25/1'], [31], 'lexical'),
                        (['30/1', '32/1'], [38], 'lexical')],
                       [(['13/1'], [15], 'lexical'), (['25/1'], [31], 'lexical'), (['32/1'], [38], 'lexical')],
                       {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '23/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '30/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/17/36': ({22: 'your',
                         23: 'instruction',
                         31: 'your',
                         32: 'instruction',
                         13: 'your',
                         14: 'right',
                         15: 'hand',
                         33: 'itself'},
                        [(['14/1', '16/1'], [22], 'lexical'), (['22/1', '24/1'], [31], 'lexical')],
                        [(['16/1'], [22], 'lexical'), (['24/1'], [31], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '22/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})
OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/20/9': ({2: 'your', 3: 'hand', 8: 'your', 9: 'enemies', 12: 'your', 13: 'right', 14: 'hand'},
                       [(['2/1', '4/1'], [2], 'lexical')],
                       [(['4/1'], [2], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/24/13': ({1: 'His', 2: 'soul', 10: 'his', 11: 'seed', 42: 'his', 43: 'covenant'},
                        [(['1/1', '3/1'], [1], 'lexical'),
                         (['8/1', '10/1'], [10], 'lexical'),
                         (['26/1', '28/1'], [42], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['10/1'], [10], 'lexical'), (['28/1'], [42], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '26/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/24/18': ({2: 'my', 3: 'humiliation', 5: 'my', 6: 'toil', 10: 'my', 11: 'sins'},
                        [(['2/1', '4/1'], [2], 'lexical'),
                         (['6/1', '8/1'], [5], 'lexical'),
                         (['12/1', '14/1'], [10], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['8/1'], [5], 'lexical'), (['14/1'], [10], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/25/3': ({2: 'your', 3: 'mercy', 6: 'my', 7: 'eyes', 14: 'your', 15: 'truth'},
                       [(['2/1', '4/1'], [2], 'lexical'),
                        (['6/1', '8/1'], [6], 'lexical'),
                        (['13/1', '15/1'], [14], 'lexical')],
                       [(['4/1'], [2], 'lexical'), (['8/1'], [6], 'lexical'), (['15/1'], [14], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/26/8': ({3: 'my', 4: 'heart', 11: 'your', 12: 'face', 15: 'Your', 16: 'face'},
                       [(['3/1', '5/1'], [3], 'lexical'),
                        (['7/1', '9/1'], [11], 'lexical'),
                        (['10/1', '12/1'], [15], 'lexical')],
                       [(['5/1'], [3], 'lexical'), (['9/1'], [11], 'lexical'), (['12/1'], [15], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/26/9': ({5: 'your', 6: 'face', 17: 'your', 18: 'servant', 36: 'my', 37: 'savior'},
                       [(['3/1', '5/1'], [5], 'lexical'),
                        (['13/1', '15/1'], [17], 'lexical'),
                        (['28/1', '30/1'], [36], 'lexical')],
                       [(['5/1'], [5], 'lexical'), (['15/1'], [17], 'lexical'), (['30/1'], [36], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '28/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/27/3': ({4: 'my', 5: 'soul', 32: 'their', 33: 'hearts', 24: 'their', 25: 'neighbors'},
                       [(['5/1', '7/1'], [4], 'lexical'), (['25/1', '27/1'], [32], 'lexical')],
                       [(['7/1'], [4], 'lexical'), (['27/1'], [32], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '25/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/30/8': ({9: 'your', 10: 'mercy', 16: 'my', 17: 'humiliation', 21: 'my', 22: 'soul'},
                       [(['5/1', '7/1'], [9], 'lexical'),
                        (['10/1', '12/1'], [16], 'lexical'),
                        (['17/1', '19/1'], [21], 'lexical')],
                       [(['7/1'], [9], 'lexical'), (['12/1'], [16], 'lexical'), (['19/1'], [21], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/30/10': ({13: 'My', 14: 'eye', 20: 'my', 21: 'soul', 23: 'my', 24: 'belly'},
                        [(['9/1', '11/1'], [13], 'lexical'),
                         (['12/1', '14/1'], [20], 'lexical'),
                         (['16/1', '18/1'], [23], 'lexical')],
                        [(['11/1'], [13], 'lexical'), (['14/1'], [20], 'lexical'), (['18/1'], [23], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/30/11': ({2: 'my',
                         3: 'life',
                         9: 'my',
                         10: 'years',
                         14: 'my',
                         15: 'strength',
                         22: 'my',
                         23: 'bones'},
                        [(['5/1', '7/1'], [2], 'lexical'),
                         (['9/1', '11/1'], [9], 'lexical'),
                         (['17/1', '19/1'], [14], 'lexical'),
                         (['21/1', '23/1'], [22], 'lexical')],
                        [(['7/1'], [2], 'lexical'),
                         (['11/1'], [9], 'lexical'),
                         (['19/1'], [14], 'lexical'),
                         (['23/1'], [22], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '21/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/30/17': ({2: 'your', 3: 'face', 6: 'your', 7: 'servant', 12: 'your', 13: 'mercy'},
                        [(['2/1', '4/1'], [2], 'lexical'),
                         (['6/1', '8/1'], [6], 'lexical'),
                         (['12/1', '14/1'], [12], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['8/1'], [6], 'lexical'), (['14/1'], [12], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/31/5': ({4: 'my', 5: 'sin', 12: 'my', 13: 'lawlessness', 22: 'my', 23: 'sin'},
                       [(['1/1', '3/1'], [4], 'lexical'),
                        (['6/1', '8/1'], [12], 'lexical'),
                        (['15/1', '17/1'], [22], 'lexical')],
                       [(['3/1'], [4], 'lexical'), (['8/1'], [12], 'lexical'), (['17/1'], [22], 'lexical')],
                       {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'})})
OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/34/23': ({12: 'my', 13: 'God', 15: 'my', 16: 'Lord', 19: 'my', 20: 'case'},
                        [(['8/1', '10/1'], [12], 'lexical'),
                         (['12/1', '14/1'], [15], 'lexical'),
                         (['16/1', '18/1'], [19], 'lexical')],
                        [(['10/1'], [12], 'lexical'), (['14/1'], [15], 'lexical'), (['18/1'], [19], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/34/28': ({2: 'my', 3: 'tongue', 7: 'your', 8: 'righteousness', 13: 'your', 14: 'praise'},
                        [(['2/1', '4/1'], [2], 'lexical'),
                         (['6/1', '8/1'], [7], 'lexical'),
                         (['12/1', '14/1'], [13], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['8/1'], [7], 'lexical'), (['14/1'], [13], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/38/13': ({3: 'my', 4: 'prayer', 6: 'my', 7: 'plea', 37: 'my', 38: 'fathers'},
                        [(['2/1', '4/1'], [3], 'lexical'),
                         (['6/1', '8/1'], [6], 'lexical'),
                         (['26/1', '28/1'], [37], 'lexical')],
                        [(['4/1'], [3], 'lexical'), (['8/1'], [6], 'lexical'), (['28/1'], [37], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '26/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/39/9': ({5: 'your', 6: 'will', 8: 'my', 9: 'God', 12: 'your', 13: 'law'},
                       [(['3/1', '5/1'], [5], 'lexical'),
                        (['6/1', '8/1'], [8], 'lexical'),
                        (['11/1', '13/1'], [12], 'lexical')],
                       [(['5/1'], [5], 'lexical'), (['8/1'], [8], 'lexical'), (['13/1'], [12], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/39/11': ({5: 'my',
                         6: 'righteousness',
                         8: 'my',
                         9: 'heart',
                         14: 'your',
                         15: 'truth',
                         24: 'your',
                         25: 'mercy',
                         27: 'your',
                         28: 'truth'},
                        [(['1/1', '3/1'], [5], 'lexical'),
                         (['7/1', '9/1'], [8], 'lexical'),
                         (['10/1', '12/1'], [14], 'lexical'),
                         (['20/1', '22/1'], [24], 'lexical'),
                         (['24/1', '26/1'], [27], 'lexical')],
                        [(['3/1'], [5], 'lexical'),
                         (['9/1'], [8], 'lexical'),
                         (['12/1'], [14], 'lexical'),
                         (['22/1'], [24], 'lexical'),
                         (['26/1'], [27], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '20/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '24/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/42/3': ({3: 'your', 4: 'light', 6: 'your', 7: 'truth', 21: 'your', 22: 'dwellings'},
                       [(['2/1', '4/1'], [3], 'lexical'),
                        (['6/1', '8/1'], [6], 'lexical'),
                        (['21/1', '23/1'], [21], 'lexical')],
                       [(['4/1'], [3], 'lexical'), (['8/1'], [6], 'lexical'), (['23/1'], [21], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '21/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/43/4': ({6: 'their', 7: 'sword', 15: 'their', 16: 'arm', 27: 'your', 28: 'arm'},
                       [(['4/1', '6/1'], [6], 'lexical'),
                        (['10/1', '12/1'], [15], 'lexical'),
                        (['21/1', '23/1'], [27], 'lexical')],
                       [(['6/1'], [6], 'lexical'), (['12/1'], [15], 'lexical'), (['23/1'], [27], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '21/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/43/25': ({5: 'your',
                         6: 'face',
                         10: 'our',
                         11: 'poverty',
                         13: 'our',
                         14: 'affliction',
                         12: 'reported'},
                        [(['3/1', '5/1'], [5], 'lexical'),
                         (['8/1', '10/1'], [10], 'lexical'),
                         (['12/1', '14/1'], [13], 'lexical')],
                        [(['5/1'], [5], 'lexical'), (['10/1'], [10], 'lexical'), (['14/1'], [13], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/44/2': ({1: 'My', 2: 'heart', 11: 'my', 12: 'works', 17: 'My', 18: 'tongue'},
                       [(['2/1', '4/1'], [1], 'lexical'),
                        (['9/1', '11/1'], [11], 'lexical'),
                        (['14/1', '16/1'], [17], 'lexical')],
                       [(['4/1'], [1], 'lexical'), (['11/1'], [11], 'lexical'), (['16/1'], [17], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'})})
OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/56/2': ({14: 'my', 15: 'soul'},
                       [(['11/1', '13/1'], [14], 'lexical')],
                       [(['13/1'], [14], 'lexical')],
                       {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/56/4': ({20: 'his', 21: 'mercy', 23: 'his', 24: 'truth'},
                       [(['16/1', '18/1'], [20], 'lexical'), (['20/1', '22/1'], [23], 'lexical')],
                       [(['18/1'], [20], 'lexical'), (['22/1'], [23], 'lexical')],
                       {'16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '20/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/56/5': ({4: 'my', 5: 'soul', 22: 'their', 23: 'teeth', 31: 'their', 32: 'tongue'},
                       [(['3/1', '5/1'], [4], 'lexical'),
                        (['13/1', '15/1'], [22], 'lexical'),
                        (['20/1', '22/1'], [31], 'lexical')],
                       [(['5/1'], [4], 'lexical'), (['15/1'], [22], 'lexical'), (['22/1'], [31], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '20/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/56/6': ({11: 'your', 12: 'glory'},
                       [(['12/1', '14/1'], [11], 'lexical')],
                       [(['14/1'], [11], 'lexical')],
                       {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/56/7': ({11: 'my', 12: 'soul'},
                       [(['8/1', '10/1'], [11], 'lexical')],
                       [(['10/1'], [11], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/56/8': ({1: 'My', 2: 'heart', 8: 'my', 9: 'heart'},
                       [(['2/1', '4/1'], [1], 'lexical'), (['8/1', '10/1'], [8], 'lexical')],
                       [(['4/1'], [1], 'lexical'), (['10/1'], [8], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/56/9': ({3: 'my', 4: 'glory'},
                       [(['2/1', '4/1'], [3], 'lexical')],
                       [(['4/1'], [3], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/56/11': ({2: 'your', 3: 'mercy', 13: 'your', 14: 'truth'},
                        [(['6/1', '8/1'], [2], 'lexical'), (['13/1', '15/1'], [13], 'lexical')],
                        [(['8/1'], [2], 'lexical'), (['15/1'], [13], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/56/12': ({11: 'your', 12: 'glory'},
                        [(['12/1', '14/1'], [11], 'lexical')],
                        [(['14/1'], [11], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})

OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/58/1': ({28: 'his', 29: 'house'},
                       [(['16/1', '18/1'], [28], 'lexical')],
                       [(['18/1'], [28], 'lexical')],
                       {'16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/58/2': ({4: 'my', 5: 'enemies'},
                       [(['4/1', '6/1'], [4], 'lexical')],
                       [(['6/1'], [4], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/58/4': ({6: 'my', 7: 'soul', 16: 'my', 17: 'lawlessness', 20: 'my', 21: 'sin'},
                       [(['4/1', '6/1'], [6], 'lexical'),
                        (['12/1', '14/1'], [16], 'lexical'),
                        (['16/1', '18/1'], [20], 'lexical')],
                       [(['6/1'], [6], 'lexical'), (['14/1'], [16], 'lexical'), (['18/1'], [20], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/58/8': ({8: 'their', 9: 'mouth', 16: 'their', 17: 'lips'},
                       [(['4/1', '6/1'], [8], 'lexical'), (['10/1', '12/1'], [16], 'lexical')],
                       [(['6/1'], [8], 'lexical'), (['12/1'], [16], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/58/10': ({4: 'my', 5: 'strength'},
                        [(['1/1', '3/1'], [4], 'lexical')],
                        [(['3/1'], [4], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/58/11': ({1: 'My', 2: 'God', 4: 'his', 5: 'mercy', 11: 'My', 12: 'God', 19: 'my', 20: 'enemies'},
                        [(['1/1', '3/1'], [1], 'lexical'),
                         (['4/1', '6/1'], [4], 'lexical'),
                         (['9/1', '11/1'], [11], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['6/1'], [4], 'lexical'), (['11/1'], [11], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/58/12': ({9: 'your', 10: 'law', 15: 'your', 16: 'power', 22: 'my', 23: 'defender'},
                        [(['7/1', '9/1'], [9], 'lexical'),
                         (['13/1', '15/1'], [15], 'lexical'),
                         (['19/1', '21/1'], [22], 'lexical')],
                        [(['9/1'], [9], 'lexical'), (['15/1'], [15], 'lexical'), (['21/1'], [22], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/58/13': ({17: 'their', 18: 'pride'},
                        [(['10/1', '12/1'], [17], 'lexical')],
                        [(['12/1'], [17], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/58/17': ({12: 'your',
                         13: 'mercy',
                         5: 'of',
                         7: 'strength',
                         6: 'your',
                         14: 'in',
                         15: 'the',
                         16: 'morning'},
                        [(['11/1', '13/1'], [12], 'lexical')],
                        [(['13/1'], [12], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/58/18': ({11: 'my',
                         12: 'God',
                         20: 'my',
                         21: 'God',
                         23: 'my',
                         24: 'mercy',
                         2: 'helper',
                         1: 'My',
                         18: 'helper',
                         17: 'my'},
                        [(['5/1', '7/1'], [11], 'lexical'),
                         (['12/1', '14/1'], [20], 'lexical'),
                         (['15/1', '17/1'], [23], 'lexical')],
                        [(['7/1'], [11], 'lexical'), (['14/1'], [20], 'lexical'), (['17/1'], [23], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})

OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/59/4': ({11: 'its', 12: 'fractures'},
                       [(['8/1', '10/1'], [11], 'lexical')],
                       [(['10/1'], [11], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/59/10': ({15: 'my', 16: 'sandal'},
                        [(['10/1', '12/1'], [15], 'lexical')],
                        [(['12/1'], [15], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/59/12': ({24: 'our', 25: 'forces'},
                        [(['14/1', '16/1'], [24], 'lexical')],
                        [(['16/1'], [24], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/60/2': ({3: 'my', 4: 'plea', 8: 'my', 9: 'prayer'},
                       [(['2/1', '4/1'], [3], 'lexical'), (['6/1', '8/1'], [8], 'lexical')],
                       [(['4/1'], [3], 'lexical'), (['8/1'], [8], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/60/3': ({12: 'my', 13: 'heart'},
                       [(['12/1', '14/1'], [12], 'lexical')],
                       [(['14/1'], [12], 'lexical')],
                       {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/60/5': ({5: 'your', 6: 'dwelling'},
                       [(['3/1', '5/1'], [5], 'lexical')],
                       [(['5/1'], [5], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/60/9': ({17: 'my', 18: 'vows'},
                       [(['14/1', '16/1'], [17], 'lexical')],
                       [(['16/1'], [17], 'lexical')],
                       {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/61/3': ({5: 'my', 6: 'God'},
                       [(['4/1', '6/1'], [5], 'lexical')],
                       [(['6/1'], [5], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/61/5': ({7: 'my', 8: 'honor'},
                       [(['2/1', '4/1'], [7], 'lexical')],
                       [(['4/1'], [7], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/61/6': ({10: 'my', 11: 'endurance'},
                       [(['10/1', '12/1'], [10], 'lexical')],
                       [(['12/1'], [10], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/61/8': ({4: 'my', 5: 'glory', 19: 'my', 20: 'hope'},
                       [(['8/1', '10/1'], [4], 'lexical'), (['18/1', '20/1'], [19], 'lexical')],
                       [(['10/1'], [4], 'lexical'), (['20/1'], [19], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/62/2': ({3: 'my', 4: 'God', 12: 'My', 13: 'soul', 20: 'my', 21: 'flesh'},
                       [(['3/1', '5/1'], [3], 'lexical'),
                        (['11/1', '13/1'], [12], 'lexical'),
                        (['16/1', '18/1'], [20], 'lexical')],
                       [(['5/1'], [3], 'lexical'), (['13/1'], [12], 'lexical'), (['18/1'], [20], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/62/3': ({13: 'your', 14: 'power', 16: 'your', 17: 'glory'},
                       [(['9/1', '11/1'], [13], 'lexical'), (['13/1', '15/1'], [16], 'lexical')],
                       [(['11/1'], [13], 'lexical'), (['15/1'], [16], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/62/4': ({2: 'your', 3: 'mercy', 9: 'my', 10: 'lips'},
                       [(['3/1', '5/1'], [2], 'lexical'), (['8/1', '10/1'], [9], 'lexical')],
                       [(['5/1'], [2], 'lexical'), (['10/1'], [9], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/62/5': ({7: 'my', 8: 'life', 11: 'your', 12: 'name', 16: 'my', 17: 'hands'},
                       [(['5/1', '7/1'], [7], 'lexical'),
                        (['9/1', '11/1'], [11], 'lexical'),
                        (['13/1', '15/1'], [16], 'lexical')],
                       [(['7/1'], [7], 'lexical'), (['11/1'], [11], 'lexical'), (['15/1'], [16], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/62/6': ({2: 'my', 3: 'soul', 18: 'your', 19: 'name'},
                       [(['6/1', '8/1'], [2], 'lexical'), (['13/1', '15/1'], [18], 'lexical')],
                       [(['8/1'], [2], 'lexical'), (['15/1'], [18], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/62/9': ({1: 'My', 2: 'soul'},
                       [(['2/1', '4/1'], [1], 'lexical')],
                       [(['4/1'], [1], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/62/10': ({4: 'my', 5: 'soul'},
                        [(['6/1', '8/1'], [4], 'lexical')],
                        [(['8/1'], [4], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/63/2': ({3: 'my', 4: 'prayer', 15: 'my', 16: 'soul'},
                       [(['4/1', '6/1'], [3], 'lexical'), (['17/1', '19/1'], [15], 'lexical')],
                       [(['6/1'], [3], 'lexical'), (['19/1'], [15], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/63/4': ({3: 'their', 4: 'tongues'},
                       [(['5/1', '7/1'], [3], 'lexical')],
                       [(['7/1'], [3], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/63/9': ({2: 'their', 3: 'tongues'},
                       [(['4/1', '6/1'], [2], 'lexical')],
                       [(['6/1'], [2], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/64/5': ({18: 'your', 19: 'courts', 33: 'Your', 34: 'temple'},
                       [(['8/1', '10/1'], [18], 'lexical'), (['19/1', '21/1'], [33], 'lexical')],
                       [(['10/1'], [18], 'lexical'), (['21/1'], [33], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/64/6': ({10: 'our', 11: 'savior'},
                       [(['8/1', '10/1'], [10], 'lexical')],
                       [(['10/1'], [10], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/64/7': ({5: 'your', 6: 'strength'},
                       [(['4/1', '6/1'], [5], 'lexical')],
                       [(['6/1'], [5], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/64/10': ({28: 'their', 29: 'food', 34: 'your', 35: 'preparation'},
                        [(['18/1', '20/1'], [28], 'lexical'), (['23/1', '25/1'], [34], 'lexical')],
                        [(['20/1'], [28], 'lexical'), (['25/1'], [34], 'lexical')],
                        {'18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '23/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/64/12': ({10: 'your', 11: 'goodness', 14: 'your', 15: 'plains'},
                        [(['6/1', '8/1'], [10], 'lexical'), (['10/1', '12/1'], [14], 'lexical')],
                        [(['8/1'], [10], 'lexical'), (['12/1'], [14], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/65/3': ({9: 'your', 10: 'works'},
                       [(['6/1', '8/1'], [9], 'lexical')],
                       [(['8/1'], [9], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/65/7': ({12: 'His', 13: 'eyes'},
                       [(['9/1', '11/1'], [12], 'lexical')],
                       [(['11/1'], [12], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/65/8': ({2: 'our', 3: 'God'},
                       [(['3/1', '5/1'], [2], 'lexical')],
                       [(['5/1'], [2], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/65/9': ({5: 'my', 6: 'soul', 12: 'my', 13: 'feet'},
                       [(['3/1', '5/1'], [5], 'lexical'), (['13/1', '15/1'], [12], 'lexical')],
                       [(['5/1'], [5], 'lexical'), (['15/1'], [12], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/65/12': ({6: 'our', 7: 'heads'},
                        [(['4/1', '6/1'], [6], 'lexical')],
                        [(['6/1'], [6], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/65/13': ({5: 'your', 6: 'house', 15: 'my', 16: 'vows'},
                        [(['3/1', '5/1'], [5], 'lexical'), (['10/1', '12/1'], [15], 'lexical')],
                        [(['5/1'], [5], 'lexical'), (['12/1'], [15], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/65/14': ({2: 'my', 3: 'lips', 6: 'my', 7: 'mouth', 10: 'my', 11: 'distress'},
                        [(['3/1', '5/1'], [2], 'lexical'),
                         (['8/1', '10/1'], [6], 'lexical'),
                         (['12/1', '14/1'], [10], 'lexical')],
                        [(['5/1'], [2], 'lexical'), (['10/1'], [6], 'lexical'), (['14/1'], [10], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/65/17': ({15: 'my', 16: 'tongue'},
                        [(['10/1', '12/1'], [15], 'lexical')],
                        [(['12/1'], [15], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/65/20': ({10: 'my', 11: 'prayer', 13: 'his', 14: 'mercy'},
                        [(['7/1', '9/1'], [10], 'lexical'), (['11/1', '13/1'], [13], 'lexical')],
                        [(['9/1'], [10], 'lexical'), (['13/1'], [13], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/66/2': ({14: 'his', 15: 'face'},
                       [(['9/1', '11/1'], [14], 'lexical')],
                       [(['11/1'], [14], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/66/3': ({6: 'your', 7: 'way'},
                       [(['6/1', '8/1'], [6], 'lexical')],
                       [(['8/1'], [6], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/66/7': ({4: 'its', 5: 'fruit', 10: 'our', 11: 'God'},
                       [(['3/1', '5/1'], [4], 'lexical'), (['10/1', '12/1'], [10], 'lexical')],
                       [(['5/1'], [4], 'lexical'), (['12/1'], [10], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/67/8': ({8: 'your', 9: 'people'},
                       [(['8/1', '10/1'], [8], 'lexical')],
                       [(['10/1'], [8], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/67/21': ({1: 'Our', 2: 'God'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/67/30': ({2: 'your', 3: 'temple'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/67/34': ({25: 'his', 26: 'voice'},
                        [(['16/1', '18/1'], [25], 'lexical')],
                        [(['18/1'], [25], 'lexical')],
                        {'16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/67/35': ({6: 'His', 7: 'majesty', 12: 'his', 13: 'power'},
                        [(['8/1', '10/1'], [6], 'lexical'), (['12/1', '14/1'], [12], 'lexical')],
                        [(['10/1'], [6], 'lexical'), (['14/1'], [12], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/68/4': ({7: 'My', 8: 'throat', 12: 'My', 13: 'eyes', 19: 'my', 20: 'God'},
                       [(['4/1', '6/1'], [7], 'lexical'),
                        (['8/1', '10/1'], [12], 'lexical'),
                        (['15/1', '17/1'], [19], 'lexical')],
                       [(['6/1'], [7], 'lexical'), (['10/1'], [12], 'lexical'), (['17/1'], [19], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/6': ({5: 'my', 6: 'foolishness', 9: 'my', 10: 'offenses'},
                       [(['5/1', '7/1'], [5], 'lexical'), (['9/1', '11/1'], [9], 'lexical')],
                       [(['7/1'], [5], 'lexical'), (['11/1'], [9], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/68/8': ({10: 'my', 11: 'face'},
                       [(['8/1', '10/1'], [10], 'lexical')],
                       [(['10/1'], [10], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/68/11': ({5: 'my', 6: 'soul'},
                        [(['5/1', '7/1'], [5], 'lexical')],
                        [(['7/1'], [5], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/17': ({7: 'your', 8: 'mercy'},
                        [(['6/1', '8/1'], [7], 'lexical')],
                        [(['8/1'], [7], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/19': ({12: 'my', 13: 'enemies'},
                        [(['9/1', '11/1'], [12], 'lexical')],
                        [(['11/1'], [12], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/20': ({4: 'my', 5: 'reproach', 7: 'my', 8: 'shame', 10: 'my', 11: 'disgrace'},
                        [(['4/1', '6/1'], [4], 'lexical'),
                         (['8/1', '10/1'], [7], 'lexical'),
                         (['12/1', '14/1'], [10], 'lexical')],
                        [(['6/1'], [4], 'lexical'), (['10/1'], [7], 'lexical'), (['14/1'], [10], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/68/21': ({1: 'My', 2: 'soul'},
                        [(['3/1', '5/1'], [1], 'lexical')],
                        [(['5/1'], [1], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/22': ({6: 'my', 7: 'food', 11: 'my', 12: 'thirst'},
                        [(['4/1', '6/1'], [6], 'lexical'), (['10/1', '12/1'], [11], 'lexical')],
                        [(['6/1'], [6], 'lexical'), (['12/1'], [11], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/68/23': ({2: 'their', 3: 'table'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/24': ({2: 'their', 3: 'eyes'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/25': ({3: 'your', 4: 'anger'},
                        [(['4/1', '6/1'], [3], 'lexical')],
                        [(['6/1'], [3], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/26': ({2: 'their', 3: 'dwelling', 9: 'their', 10: 'dwellings'},
                        [(['2/1', '4/1'], [2], 'lexical'), (['8/1', '10/1'], [9], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['10/1'], [9], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/68/28': ({4: 'their', 5: 'lawlessness'},
                        [(['4/1', '6/1'], [4], 'lexical')],
                        [(['6/1'], [4], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/69/2': ({5: 'my', 6: 'help'},
                       [(['4/1', '6/1'], [5], 'lexical')],
                       [(['6/1'], [5], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/70/2': ({2: 'your', 3: 'righteousness'},
                       [(['2/1', '4/1'], [2], 'lexical')],
                       [(['4/1'], [2], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/70/5': ({4: 'my', 5: 'endurance', 11: 'my', 12: 'hope'},
                       [(['4/1', '6/1'], [4], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                       [(['6/1'], [4], 'lexical'), (['11/1'], [11], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/70/8': ({2: 'my', 3: 'mouth', 15: 'your', 16: 'glory', 21: 'your', 22: 'majesty'},
                       [(['2/1', '4/1'], [2], 'lexical'),
                        (['8/1', '10/1'], [15], 'lexical'),
                        (['14/1', '16/1'], [21], 'lexical')],
                       [(['4/1'], [2], 'lexical'), (['10/1'], [15], 'lexical'), (['16/1'], [21], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/70/9': ({14: 'my', 15: 'strength'},
                       [(['10/1', '12/1'], [14], 'lexical')],
                       [(['12/1'], [14], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/70/10': ({11: 'my', 12: 'soul'},
                        [(['10/1', '12/1'], [11], 'lexical')],
                        [(['12/1'], [11], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/70/13': ({5: 'my', 6: 'soul'},
                        [(['6/1', '8/1'], [5], 'lexical')],
                        [(['8/1'], [5], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/70/14': ({13: 'your', 14: 'praise'},
                        [(['10/1', '12/1'], [13], 'lexical')],
                        [(['12/1'], [13], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/70/15': ({1: 'My', 2: 'mouth', 5: 'your', 6: 'righteousness', 8: 'your', 9: 'salvation'},
                        [(['1/1', '3/1'], [1], 'lexical'),
                         (['5/1', '7/1'], [5], 'lexical'),
                         (['11/1', '13/1'], [8], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['7/1'], [5], 'lexical'), (['13/1'], [8], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/70/18': ({17: 'your', 18: 'arm', 24: 'your', 25: 'might'},
                        [(['14/1', '16/1'], [17], 'lexical'), (['22/1', '24/1'], [24], 'lexical')],
                        [(['16/1'], [17], 'lexical'), (['24/1'], [24], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '22/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/70/19': ({2: 'your', 3: 'righteousness'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/70/21': ({3: 'your', 4: 'righteousness'},
                        [(['2/1', '4/1'], [3], 'lexical')],
                        [(['4/1'], [3], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/70/23': ({1: 'My', 2: 'lips', 15: 'my', 16: 'soul'},
                        [(['2/1', '4/1'], [1], 'lexical'), (['9/1', '11/1'], [15], 'lexical')],
                        [(['4/1'], [1], 'lexical'), (['11/1'], [15], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/70/24': ({3: 'my', 4: 'tongue', 8: 'your', 9: 'righteousness'},
                        [(['4/1', '6/1'], [3], 'lexical'), (['11/1', '13/1'], [8], 'lexical')],
                        [(['6/1'], [3], 'lexical'), (['13/1'], [8], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/71/1': ({4: 'your', 5: 'judgment', 11: 'your', 12: 'righteousness'},
                       [(['3/1', '5/1'], [4], 'lexical'), (['10/1', '12/1'], [11], 'lexical')],
                       [(['5/1'], [4], 'lexical'), (['12/1'], [11], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/71/2': ({3: 'your', 4: 'people'},
                       [(['2/1', '4/1'], [3], 'lexical')],
                       [(['4/1'], [3], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/71/7': ({6: 'his', 7: 'days'},
                       [(['3/1', '5/1'], [6], 'lexical')],
                       [(['5/1'], [6], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/71/14': ({9: 'their', 10: 'lives', 13: 'their', 14: 'name'},
                        [(['7/1', '9/1'], [9], 'lexical'), (['12/1', '14/1'], [13], 'lexical')],
                        [(['9/1'], [9], 'lexical'), (['14/1'], [13], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/71/16': ({16: 'Its', 17: 'fruit'},
                        [(['14/1', '16/1'], [16], 'lexical')],
                        [(['16/1'], [16], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/72/2': ({8: 'my', 9: 'steps', 2: 'my', 3: 'feet'},
                       [(['11/1', '13/1'], [8], 'lexical'), (['6/1', '1/1'], [2], 'lexical')],
                       [(['13/1'], [8], 'lexical'), (['1/1'], [2], 'lexical')],
                       {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/72/7': ({1: 'Their', 2: 'injustice'},
                       [(['5/1', '7/1'], [1], 'lexical')],
                       [(['7/1'], [1], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/72/9': ({3: 'their', 4: 'mouth', 9: 'their', 10: 'tongue'},
                       [(['4/1', '6/1'], [3], 'lexical'), (['8/1', '10/1'], [9], 'lexical')],
                       [(['6/1'], [3], 'lexical'), (['10/1'], [9], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/72/10': ({2: 'my', 3: 'people'},
                        [(['4/1', '6/1'], [2], 'lexical')],
                        [(['6/1'], [2], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/72/13': ({11: 'my', 12: 'heart', 16: 'my', 17: 'hands'},
                        [(['6/1', '8/1'], [11], 'lexical'), (['13/1', '15/1'], [16], 'lexical')],
                        [(['8/1'], [11], 'lexical'), (['15/1'], [16], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/72/14': ({10: 'my', 11: 'rebuke'},
                        [(['8/1', '10/1'], [10], 'lexical')],
                        [(['10/1'], [10], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/72/19': ({17: 'their', 18: 'lawlessness'},
                        [(['9/1', '11/1'], [17], 'lexical')],
                        [(['11/1'], [17], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/72/20': ({11: 'your', 12: 'city', 16: 'their', 17: 'image'},
                        [(['6/1', '8/1'], [11], 'lexical'), (['9/1', '11/1'], [16], 'lexical')],
                        [(['8/1'], [11], 'lexical'), (['11/1'], [16], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/72/21': ({2: 'my', 3: 'heart', 8: 'my', 9: 'kidneys'},
                        [(['3/1', '5/1'], [2], 'lexical'), (['7/1', '9/1'], [8], 'lexical')],
                        [(['5/1'], [2], 'lexical'), (['9/1'], [8], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/72/26': ({1: 'My', 2: 'heart', 4: 'my', 5: 'flesh', 14: 'my', 15: 'portion'},
                        [(['2/1', '4/1'], [1], 'lexical'),
                         (['6/1', '8/1'], [4], 'lexical'),
                         (['15/1', '17/1'], [14], 'lexical')],
                        [(['4/1'], [1], 'lexical'), (['8/1'], [4], 'lexical'), (['17/1'], [14], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/72/28': ({16: 'my', 17: 'hope', 25: 'your', 26: 'praises'},
                        [(['13/1', '15/1'], [16], 'lexical'), (['19/1', '21/1'], [25], 'lexical')],
                        [(['15/1'], [16], 'lexical'), (['21/1'], [25], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/73/1': ({13: 'your', 14: 'wrath'},
                       [(['9/1', '11/1'], [13], 'lexical')],
                       [(['11/1'], [13], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/73/2': ({2: 'your', 3: 'assembly'},
                       [(['2/1', '4/1'], [2], 'lexical')],
                       [(['4/1'], [2], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/73/3': ({2: 'your', 3: 'hands', 5: 'their', 6: 'proud', 7: 'deeds'},
                       [(['2/1', '4/1'], [2], 'lexical'), (['6/1', '8/1'], [5], 'lexical')],
                       [(['4/1'], [2], 'lexical'), (['8/1'], [5], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/73/7': ({3: 'your', 4: 'sanctuary'},
                       [(['4/1', '6/1'], [3], 'lexical')],
                       [(['6/1'], [3], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/73/8': ({1: 'Their', 2: 'kin', 5: 'their', 6: 'heart'},
                       [(['6/1', '8/1'], [1], 'lexical'), (['3/1', '5/1'], [5], 'lexical')],
                       [(['8/1'], [1], 'lexical'), (['5/1'], [5], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/73/9': ({1: 'Our', 2: 'signs'},
                       [(['1/1', '3/1'], [1], 'lexical')],
                       [(['3/1'], [1], 'lexical')],
                       {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/73/11': ({6: 'your', 7: 'hand'},
                        [(['4/1', '6/1'], [6], 'lexical')],
                        [(['6/1'], [6], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/73/13': ({6: 'your', 7: 'power'},
                        [(['4/1', '6/1'], [6], 'lexical')],
                        [(['6/1'], [6], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/73/20': ({3: 'your', 4: 'covenant'},
                        [(['3/1', '5/1'], [3], 'lexical')],
                        [(['5/1'], [3], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/73/22': ({6: 'your', 7: 'case', 10: 'your', 11: 'reproaches'},
                        [(['5/1', '7/1'], [6], 'lexical'), (['9/1', '11/1'], [10], 'lexical')],
                        [(['7/1'], [6], 'lexical'), (['11/1'], [10], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'})})

OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/74/4': ({14: 'its', 15: 'pillars'},
                       [(['11/1', '13/1'], [14], 'lexical')],
                       [(['13/1'], [14], 'lexical')],
                       {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/75/3': ({2: 'his', 3: 'place', 11: 'his', 12: 'dwelling'},
                       [(['5/1', '7/1'], [2], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                       [(['7/1'], [2], 'lexical'), (['11/1'], [11], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/76/2': ({12: 'my', 13: 'voice'},
                       [(['7/1', '9/1'], [12], 'lexical')],
                       [(['9/1'], [12], 'lexical')],
                       {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/76/3': ({25: 'My', 26: 'soul'},
                       [(['19/1', '21/1'], [25], 'lexical')],
                       [(['21/1'], [25], 'lexical')],
                       {'19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/76/7': ({10: 'my', 11: 'heart', 16: 'my', 17: 'spirit'},
                       [(['6/1', '8/1'], [10], 'lexical'), (['12/1', '14/1'], [16], 'lexical')],
                       [(['8/1'], [10], 'lexical'), (['14/1'], [16], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/76/10': ({14: 'his', 15: 'compassions', 17: 'his', 18: 'anger'},
                        [(['9/1', '11/1'], [14], 'lexical'), (['13/1', '15/1'], [17], 'lexical')],
                        [(['11/1'], [14], 'lexical'), (['15/1'], [17], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/76/13': ({7: 'your', 8: 'works', 15: 'your', 16: 'pursuits'},
                        [(['5/1', '7/1'], [7], 'lexical'), (['10/1', '12/1'], [15], 'lexical')],
                        [(['7/1'], [7], 'lexical'), (['12/1'], [15], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/76/14': ({3: 'your', 4: 'way'},
                        [(['6/1', '8/1'], [3], 'lexical')],
                        [(['8/1'], [3], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/76/15': ({2: 'our',
                         3: 'God',
                         18: 'our',
                         19: 'God',
                         23: 'your',
                         24: 'power',
                         27: 'your',
                         28: 'peoples'},
                        [(['2/1', '4/1'], [2], 'lexical'),
                         (['12/1', '14/1'], [18], 'lexical'),
                         (['20/1', '22/1'], [23], 'lexical'),
                         (['17/1', '19/1'], [27], 'lexical')],
                        [(['4/1'], [2], 'lexical'),
                         (['14/1'], [18], 'lexical'),
                         (['22/1'], [23], 'lexical'),
                         (['19/1'], [27], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '20/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/76/16': ({3: 'your', 4: 'people', 6: 'your', 7: 'arm'},
                        [(['6/1', '8/1'], [3], 'lexical'), (['3/1', '5/1'], [6], 'lexical')],
                        [(['8/1'], [3], 'lexical'), (['5/1'], [6], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/76/18': ({15: 'your', 16: 'arrows'},
                        [(['10/1', '12/1'], [15], 'lexical')],
                        [(['12/1'], [15], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/76/20': ({1: 'Your', 2: 'way', 9: 'your', 10: 'paths', 16: 'your', 17: 'footprints'},
                        [(['4/1', '6/1'], [1], 'lexical'),
                         (['8/1', '10/1'], [9], 'lexical'),
                         (['15/1', '17/1'], [16], 'lexical')],
                        [(['6/1'], [1], 'lexical'), (['10/1'], [9], 'lexical'), (['17/1'], [16], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/76/21': ({3: 'your', 4: 'people'},
                        [(['4/1', '6/1'], [3], 'lexical')],
                        [(['6/1'], [3], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/1': ({8: 'my', 9: 'law'},
                       [(['4/1', '6/1'], [8], 'lexical')],
                       [(['6/1'], [8], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/77/2': ({4: 'my', 5: 'mouth'},
                       [(['4/1', '6/1'], [4], 'lexical')],
                       [(['6/1'], [4], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/77/3': ({9: 'our', 10: 'fathers'},
                       [(['7/1', '9/1'], [9], 'lexical')],
                       [(['9/1'], [9], 'lexical')],
                       {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/77/7': ({6: 'their', 7: 'hope', 24: 'his', 25: 'commandments'},
                       [(['6/1', '8/1'], [6], 'lexical'), (['17/1', '19/1'], [24], 'lexical')],
                       [(['8/1'], [6], 'lexical'), (['19/1'], [24], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/8': ({8: 'their', 9: 'fathers', 23: 'its', 24: 'heart'},
                       [(['5/1', '7/1'], [8], 'lexical'), (['17/1', '19/1'], [23], 'lexical')],
                       [(['7/1'], [8], 'lexical'), (['19/1'], [23], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/12': ({2: 'their', 3: 'fathers'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/18': ({6: 'their', 7: 'hearts'},
                        [(['6/1', '8/1'], [6], 'lexical')],
                        [(['8/1'], [6], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/30': ({6: 'their', 7: 'desire', 9: 'their', 10: 'food', 14: 'their', 15: 'mouth'},
                        [(['4/1', '6/1'], [6], 'lexical'),
                         (['8/1', '10/1'], [9], 'lexical'),
                         (['13/1', '15/1'], [14], 'lexical')],
                        [(['6/1'], [6], 'lexical'), (['10/1'], [9], 'lexical'), (['15/1'], [14], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/77/32': ({13: 'his', 14: 'wonders'},
                        [(['9/1', '11/1'], [13], 'lexical')],
                        [(['11/1'], [13], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/33': ({12: 'their', 13: 'years'},
                        [(['9/1', '11/1'], [12], 'lexical')],
                        [(['11/1'], [12], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/36': ({6: 'their', 7: 'mouth'},
                        [(['5/1', '7/1'], [6], 'lexical')],
                        [(['7/1'], [6], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/38': ({26: 'his', 27: 'fury', 34: 'his', 35: 'anger'},
                        [(['17/1', '19/1'], [26], 'lexical'), (['24/1', '26/1'], [34], 'lexical')],
                        [(['19/1'], [26], 'lexical'), (['26/1'], [34], 'lexical')],
                        {'17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '24/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/77/42': ({5: 'his', 6: 'hand'},
                        [(['3/1', '5/1'], [5], 'lexical')],
                        [(['5/1'], [5], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/43': ({4: 'his', 5: 'signs', 10: 'his', 11: 'portents'},
                        [(['5/1', '7/1'], [4], 'lexical'), (['9/1', '11/1'], [10], 'lexical')],
                        [(['7/1'], [4], 'lexical'), (['11/1'], [10], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/44': ({4: 'their', 5: 'rivers'},
                        [(['5/1', '7/1'], [4], 'lexical')],
                        [(['7/1'], [4], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/46': ({4: 'their', 5: 'fruit', 11: 'their', 12: 'labors'},
                        [(['5/1', '7/1'], [4], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                        [(['7/1'], [4], 'lexical'), (['11/1'], [11], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/47': ({3: 'their', 4: 'vine', 8: 'their', 9: 'sycamores'},
                        [(['4/1', '6/1'], [3], 'lexical'), (['8/1', '10/1'], [8], 'lexical')],
                        [(['6/1'], [3], 'lexical'), (['10/1'], [8], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/48': ({5: 'their', 6: 'beasts'},
                        [(['5/1', '7/1'], [5], 'lexical')],
                        [(['7/1'], [5], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/50': ({22: 'their', 23: 'livestock'},
                        [(['14/1', '16/1'], [22], 'lexical')],
                        [(['16/1'], [22], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/77/52': ({5: 'his', 6: 'people'},
                        [(['5/1', '7/1'], [5], 'lexical')],
                        [(['7/1'], [5], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/55': ({31: 'their', 32: 'tents'},
                        [(['16/1', '18/1'], [31], 'lexical')],
                        [(['18/1'], [31], 'lexical')],
                        {'16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/77/56': ({16: 'his', 17: 'testimonies'},
                        [(['10/1', '12/1'], [16], 'lexical')],
                        [(['12/1'], [16], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/77/57': ({11: 'their', 12: 'fathers'},
                        [(['7/1', '9/1'], [11], 'lexical')],
                        [(['9/1'], [11], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/61': ({5: 'their', 6: 'strength'},
                        [(['5/1', '7/1'], [5], 'lexical')],
                        [(['7/1'], [5], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/62': ({5: 'his', 6: 'people', 14: 'his', 15: 'inheritance'},
                        [(['5/1', '7/1'], [5], 'lexical'), (['9/1', '11/1'], [14], 'lexical')],
                        [(['7/1'], [5], 'lexical'), (['11/1'], [14], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/63': ({8: 'their', 9: 'virgins'},
                        [(['7/1', '9/1'], [8], 'lexical')],
                        [(['9/1'], [8], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/64': ({1: 'Their', 2: 'priests', 9: 'their', 10: 'widows'},
                        [(['1/1', '3/1'], [1], 'lexical'), (['8/1', '10/1'], [9], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['10/1'], [9], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/69': ({4: 'his', 5: 'sanctuary'},
                        [(['5/1', '7/1'], [4], 'lexical')],
                        [(['7/1'], [4], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/70': ({6: 'his', 7: 'servant'},
                        [(['4/1', '6/1'], [6], 'lexical')],
                        [(['6/1'], [6], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/77/71': ({14: 'his', 15: 'servant', 20: 'his', 21: 'inheritance'},
                        [(['8/1', '10/1'], [14], 'lexical'), (['13/1', '15/1'], [20], 'lexical')],
                        [(['10/1'], [14], 'lexical'), (['15/1'], [20], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/78/1': ({7: 'your', 8: 'inheritance'},
                       [(['6/1', '8/1'], [7], 'lexical')],
                       [(['8/1'], [7], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/78/3': ({4: 'their', 5: 'blood'},
                       [(['2/1', '4/1'], [4], 'lexical')],
                       [(['4/1'], [4], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/78/5': ({13: 'your', 14: 'zeal'},
                       [(['10/1', '12/1'], [13], 'lexical')],
                       [(['12/1'], [13], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/78/6': ({3: 'your', 4: 'wrath'},
                       [(['2/1', '4/1'], [3], 'lexical')],
                       [(['4/1'], [3], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/78/7': ({9: 'his', 10: 'place'},
                       [(['6/1', '8/1'], [9], 'lexical')],
                       [(['8/1'], [9], 'lexical')],
                       {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/78/8': ({10: 'your', 11: 'compassions'},
                       [(['9/1', '11/1'], [10], 'lexical')],
                       [(['11/1'], [10], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/78/9': ({6: 'our', 7: 'savior'},
                       [(['5/1', '7/1'], [6], 'lexical')],
                       [(['7/1'], [6], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/78/10': ({13: 'their', 14: 'God', 38: 'our', 39: 'eyes'},
                        [(['9/1', '11/1'], [13], 'lexical'), (['18/1', '20/1'], [38], 'lexical')],
                        [(['11/1'], [13], 'lexical'), (['20/1'], [38], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/78/12': ({7: 'their', 8: 'lap', 10: 'their', 11: 'reproach'},
                        [(['7/1', '9/1'], [7], 'lexical'), (['10/1', '12/1'], [10], 'lexical')],
                        [(['9/1'], [7], 'lexical'), (['12/1'], [10], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/78/13': ({26: 'your', 27: 'praise'},
                        [(['20/1', '22/1'], [26], 'lexical')],
                        [(['22/1'], [26], 'lexical')],
                        {'20/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/79/4': ({7: 'your', 8: 'face'},
                       [(['7/1', '9/1'], [7], 'lexical')],
                       [(['9/1'], [7], 'lexical')],
                       {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/79/8': ({11: 'your', 12: 'face'},
                       [(['10/1', '12/1'], [11], 'lexical')],
                       [(['12/1'], [11], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/79/10': ({10: 'its', 11: 'roots'},
                        [(['6/1', '8/1'], [10], 'lexical')],
                        [(['8/1'], [10], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/79/11': ({1: 'Its', 2: 'shade'},
                        [(['3/1', '5/1'], [1], 'lexical')],
                        [(['5/1'], [1], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/79/12': ({4: 'its', 5: 'branches'},
                        [(['2/1', '4/1'], [4], 'lexical')],
                        [(['4/1'], [4], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/79/13': ({6: 'its', 7: 'fence'},
                        [(['4/1', '6/1'], [6], 'lexical')],
                        [(['6/1'], [6], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/79/18': ({2: 'your', 3: 'hand'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/80/7': ({9: 'his', 10: 'hands'},
                       [(['7/1', '9/1'], [9], 'lexical')],
                       [(['9/1'], [9], 'lexical')],
                       {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/80/11': ({7: 'your', 8: 'God', 24: 'your', 25: 'mouth'},
                        [(['5/1', '7/1'], [7], 'lexical'), (['15/1', '17/1'], [24], 'lexical')],
                        [(['7/1'], [7], 'lexical'), (['17/1'], [24], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/80/12': ({2: 'my', 3: 'people'},
                        [(['4/1', '6/1'], [2], 'lexical')],
                        [(['6/1'], [2], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/80/13': ({17: 'their', 18: 'pursuits'},
                        [(['12/1', '14/1'], [17], 'lexical')],
                        [(['14/1'], [17], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/80/15': ({16: 'my', 17: 'hand'},
                        [(['14/1', '16/1'], [16], 'lexical')],
                        [(['16/1'], [16], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/80/16': ({11: 'their', 12: 'time'},
                        [(['8/1', '10/1'], [11], 'lexical')],
                        [(['10/1'], [11], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/82/4': ({2: 'your', 3: 'people'},
                       [(['2/1', '4/1'], [2], 'lexical')],
                       [(['4/1'], [2], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/82/12': ({2: 'their', 3: 'rulers', 14: 'their', 15: 'rulers'},
                        [(['2/1', '4/1'], [2], 'lexical'), (['15/1', '17/1'], [14], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['17/1'], [14], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/82/14': ({1: 'My', 2: 'God'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/82/16': ({16: 'your', 17: 'anger'},
                        [(['10/1', '12/1'], [16], 'lexical')],
                        [(['12/1'], [16], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/83/2': ({4: 'your', 5: 'dwellings'},
                       [(['3/1', '5/1'], [4], 'lexical')],
                       [(['5/1'], [4], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/83/3': ({1: 'My', 2: 'soul', 13: 'My', 14: 'heart', 16: 'my', 17: 'flesh'},
                       [(['4/1', '6/1'], [1], 'lexical'),
                        (['12/1', '14/1'], [13], 'lexical'),
                        (['16/1', '18/1'], [16], 'lexical')],
                       [(['6/1'], [1], 'lexical'), (['14/1'], [13], 'lexical'), (['18/1'], [16], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/83/4': ({27: 'your', 28: 'altars', 34: 'my', 35: 'king', 37: 'my', 38: 'God'},
                       [(['16/1', '18/1'], [27], 'lexical'),
                        (['22/1', '24/1'], [34], 'lexical'),
                        (['26/1', '28/1'], [37], 'lexical')],
                       [(['18/1'], [27], 'lexical'), (['24/1'], [34], 'lexical'), (['28/1'], [37], 'lexical')],
                       {'16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '22/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '26/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/83/6': ({17: 'his', 18: 'heart'},
                       [(['13/1', '15/1'], [17], 'lexical')],
                       [(['15/1'], [17], 'lexical')],
                       {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/83/9': ({8: 'my', 9: 'prayer'},
                       [(['7/1', '9/1'], [8], 'lexical')],
                       [(['9/1'], [8], 'lexical')],
                       {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/83/11': ({5: 'your', 6: 'courts'},
                        [(['6/1', '8/1'], [5], 'lexical')],
                        [(['8/1'], [5], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/84/2': ({7: 'your', 8: 'land'},
                       [(['3/1', '5/1'], [7], 'lexical')],
                       [(['5/1'], [7], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/84/4': ({6: 'your', 7: 'anger'},
                       [(['2/1', '4/1'], [6], 'lexical')],
                       [(['4/1'], [6], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/84/5': ({12: 'your', 13: 'wrath'},
                       [(['10/1', '12/1'], [12], 'lexical')],
                       [(['12/1'], [12], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/84/6': ({14: 'your', 15: 'anger'},
                       [(['9/1', '11/1'], [14], 'lexical')],
                       [(['11/1'], [14], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/84/7': ({13: 'your', 14: 'people'},
                       [(['8/1', '10/1'], [13], 'lexical')],
                       [(['10/1'], [13], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/84/8': ({6: 'your', 7: 'mercy'},
                       [(['4/1', '6/1'], [6], 'lexical')],
                       [(['6/1'], [6], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/84/9': ({19: 'his', 20: 'people'},
                       [(['13/1', '15/1'], [19], 'lexical')],
                       [(['15/1'], [19], 'lexical')],
                       {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/84/10': ({17: 'our', 18: 'land'},
                        [(['13/1', '15/1'], [17], 'lexical')],
                        [(['15/1'], [17], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/84/13': ({14: 'its', 15: 'fruit'},
                        [(['12/1', '14/1'], [14], 'lexical')],
                        [(['14/1'], [14], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/84/14': ({11: 'his', 12: 'steps'},
                        [(['9/1', '11/1'], [11], 'lexical')],
                        [(['11/1'], [11], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/85/2': ({2: 'my', 3: 'life', 11: 'your', 12: 'servant', 18: 'my', 19: 'God'},
                       [(['2/1', '4/1'], [2], 'lexical'),
                        (['9/1', '11/1'], [11], 'lexical'),
                        (['12/1', '14/1'], [18], 'lexical')],
                       [(['4/1'], [2], 'lexical'), (['11/1'], [11], 'lexical'), (['14/1'], [18], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/85/4': ({11: 'my', 12: 'soul'},
                       [(['12/1', '14/1'], [11], 'lexical')],
                       [(['14/1'], [11], 'lexical')],
                       {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/85/6': ({4: 'my', 5: 'prayer'},
                       [(['3/1', '5/1'], [4], 'lexical')],
                       [(['5/1'], [4], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/85/8': ({17: 'your', 18: 'works'},
                       [(['12/1', '14/1'], [17], 'lexical')],
                       [(['14/1'], [17], 'lexical')],
                       {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/85/11': ({19: 'my', 20: 'heart'},
                        [(['13/1', '15/1'], [19], 'lexical')],
                        [(['15/1'], [19], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/85/12': ({10: 'my', 11: 'God'},
                        [(['4/1', '6/1'], [10], 'lexical')],
                        [(['6/1'], [10], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/85/13': ({2: 'your', 3: 'mercy', 12: 'my', 13: 'life'},
                        [(['2/1', '4/1'], [2], 'lexical'), (['10/1', '12/1'], [12], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['12/1'], [12], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/85/14': ({17: 'my', 18: 'life'},
                        [(['11/1', '13/1'], [17], 'lexical')],
                        [(['13/1'], [17], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/85/16': ({11: 'your', 12: 'strength'},
                        [(['8/1', '10/1'], [11], 'lexical')],
                        [(['10/1'], [11], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/86/1': ({1: 'His', 2: 'foundations'},
                       [(['1/1', '3/1'], [1], 'lexical')],
                       [(['3/1'], [1], 'lexical')],
                       {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/87/3': ({2: 'my', 3: 'prayer', 12: 'my', 13: 'plea'},
                       [(['4/1', '6/1'], [2], 'lexical'), (['12/1', '14/1'], [12], 'lexical')],
                       [(['6/1'], [2], 'lexical'), (['14/1'], [12], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/87/4': ({2: 'my', 3: 'soul'},
                       [(['4/1', '6/1'], [2], 'lexical')],
                       [(['6/1'], [2], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/87/6': ({29: 'your', 30: 'hand'},
                       [(['17/1', '19/1'], [29], 'lexical')],
                       [(['19/1'], [29], 'lexical')],
                       {'17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/87/8': ({1: 'Your', 2: 'wrath'},
                       [(['4/1', '6/1'], [1], 'lexical')],
                       [(['6/1'], [1], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/87/10': ({1: 'My', 2: 'eyes', 23: 'my', 24: 'hands'},
                        [(['1/1', '3/1'], [1], 'lexical'), (['16/1', '18/1'], [23], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['18/1'], [23], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/87/12': ({4: 'your', 5: 'mercy', 11: 'your', 12: 'truth'},
                        [(['6/1', '8/1'], [4], 'lexical'), (['10/1', '12/1'], [11], 'lexical')],
                        [(['8/1'], [4], 'lexical'), (['12/1'], [11], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/87/13': ({11: 'your', 12: 'righteousness'},
                        [(['10/1', '12/1'], [11], 'lexical')],
                        [(['12/1'], [11], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/87/14': ({14: 'my', 15: 'prayer'},
                        [(['9/1', '11/1'], [14], 'lexical')],
                        [(['11/1'], [14], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/87/15': ({8: 'my', 9: 'prayer', 16: 'your', 17: 'face'},
                        [(['5/1', '7/1'], [8], 'lexical'), (['9/1', '11/1'], [16], 'lexical')],
                        [(['7/1'], [8], 'lexical'), (['11/1'], [16], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/2': ({5: 'your', 6: 'mercies', 19: 'your', 20: 'truth', 22: 'my', 23: 'mouth'},
                       [(['1/1', '3/1'], [5], 'lexical'),
                        (['14/1', '16/1'], [19], 'lexical'),
                        (['18/1', '20/1'], [22], 'lexical')],
                       [(['3/1'], [5], 'lexical'), (['16/1'], [19], 'lexical'), (['20/1'], [22], 'lexical')],
                       {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/3': ({15: 'your', 16: 'truth'},
                       [(['12/1', '14/1'], [15], 'lexical')],
                       [(['14/1'], [15], 'lexical')],
                       {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/5': ({4: 'your', 5: 'offspring', 12: 'your', 13: 'throne'},
                       [(['5/1', '7/1'], [4], 'lexical'), (['14/1', '16/1'], [12], 'lexical')],
                       [(['7/1'], [4], 'lexical'), (['16/1'], [12], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/6': ({11: 'your', 12: 'truth'},
                       [(['9/1', '11/1'], [11], 'lexical')],
                       [(['11/1'], [11], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/88/9': ({19: 'your', 20: 'truth'},
                       [(['13/1', '15/1'], [19], 'lexical')],
                       [(['15/1'], [19], 'lexical')],
                       {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/14': ({9: 'your', 10: 'hand'},
                        [(['7/1', '9/1'], [9], 'lexical')],
                        [(['9/1'], [9], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/17': ({6: 'your', 7: 'name', 13: 'your', 14: 'righteousness'},
                        [(['3/1', '5/1'], [6], 'lexical'), (['12/1', '14/1'], [13], 'lexical')],
                        [(['5/1'], [6], 'lexical'), (['14/1'], [13], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/20': ({29: 'my', 30: 'people'},
                        [(['17/1', '19/1'], [29], 'lexical')],
                        [(['19/1'], [29], 'lexical')],
                        {'17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/21': ({5: 'my', 6: 'servant'},
                        [(['3/1', '5/1'], [5], 'lexical')],
                        [(['5/1'], [5], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/22': ({9: 'my', 10: 'arm'},
                        [(['8/1', '10/1'], [9], 'lexical')],
                        [(['10/1'], [9], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/25': ({2: 'my', 3: 'truth', 5: 'my', 6: 'mercy', 14: 'my', 15: 'name'},
                        [(['2/1', '4/1'], [2], 'lexical'),
                         (['6/1', '8/1'], [5], 'lexical'),
                         (['13/1', '15/1'], [14], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['8/1'], [5], 'lexical'), (['15/1'], [14], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/29': ({5: 'my', 6: 'mercy', 11: 'my', 12: 'covenant'},
                        [(['6/1', '8/1'], [5], 'lexical'), (['10/1', '12/1'], [11], 'lexical')],
                        [(['8/1'], [5], 'lexical'), (['12/1'], [11], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/30': ({5: 'his', 6: 'offspring', 12: 'his', 13: 'throne'},
                        [(['8/1', '10/1'], [5], 'lexical'), (['12/1', '14/1'], [12], 'lexical')],
                        [(['10/1'], [5], 'lexical'), (['14/1'], [12], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/31': ({2: 'his', 3: 'sons', 5: 'my', 6: 'law'},
                        [(['3/1', '5/1'], [2], 'lexical'), (['6/1', '8/1'], [5], 'lexical')],
                        [(['5/1'], [2], 'lexical'), (['8/1'], [5], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/32': ({4: 'my', 5: 'decrees', 10: 'my', 11: 'commandments'},
                        [(['2/1', '4/1'], [4], 'lexical'), (['7/1', '9/1'], [10], 'lexical')],
                        [(['4/1'], [4], 'lexical'), (['9/1'], [10], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/34': ({20: 'my', 21: 'truth'},
                        [(['14/1', '16/1'], [20], 'lexical')],
                        [(['16/1'], [20], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/35': ({6: 'my', 7: 'covenant'},
                        [(['4/1', '6/1'], [6], 'lexical')],
                        [(['6/1'], [6], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/37': ({1: 'His', 2: 'offspring', 8: 'his', 9: 'throne'},
                        [(['1/1', '3/1'], [1], 'lexical'), (['9/1', '11/1'], [8], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['11/1'], [8], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/40': ({11: 'his', 12: 'sanctuary'},
                        [(['11/1', '13/1'], [11], 'lexical')],
                        [(['13/1'], [11], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/41': ({10: 'his', 11: 'fortifications'},
                        [(['7/1', '9/1'], [10], 'lexical')],
                        [(['9/1'], [10], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/45': ({9: 'his', 10: 'throne'},
                        [(['5/1', '7/1'], [9], 'lexical')],
                        [(['7/1'], [9], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/88/47': ({13: 'your', 14: 'anger'},
                        [(['10/1', '12/1'], [13], 'lexical')],
                        [(['12/1'], [13], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/49': ({17: 'his', 18: 'life'},
                        [(['12/1', '14/1'], [17], 'lexical')],
                        [(['14/1'], [17], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/88/50': ({15: 'your', 16: 'truth'},
                        [(['14/1', '16/1'], [15], 'lexical')],
                        [(['16/1'], [15], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/89/9': ({11: 'your', 12: 'anger', 19: 'our', 20: 'years'},
                       [(['9/1', '11/1'], [11], 'lexical'), (['13/1', '15/1'], [19], 'lexical')],
                       [(['11/1'], [11], 'lexical'), (['15/1'], [19], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/89/14': ({19: 'our', 20: 'days'},
                        [(['13/1', '15/1'], [19], 'lexical')],
                        [(['15/1'], [19], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/89/16': ({4: 'your', 5: 'servants', 7: 'your', 8: 'works', 12: 'their', 13: 'sons'},
                        [(['4/1', '6/1'], [4], 'lexical'),
                         (['8/1', '10/1'], [7], 'lexical'),
                         (['13/1', '15/1'], [12], 'lexical')],
                        [(['6/1'], [4], 'lexical'), (['10/1'], [7], 'lexical'), (['15/1'], [12], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/90/2': ({15: 'my', 16: 'God'},
                       [(['10/1', '12/1'], [15], 'lexical')],
                       [(['12/1'], [15], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/90/4': ({11: 'his', 12: 'wings', 17: 'his', 18: 'truth'},
                       [(['9/1', '11/1'], [11], 'lexical'), (['16/1', '18/1'], [17], 'lexical')],
                       [(['11/1'], [11], 'lexical'), (['18/1'], [17], 'lexical')],
                       {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/90/9': ({7: 'my', 8: 'hope'},
                       [(['4/1', '6/1'], [7], 'lexical')],
                       [(['6/1'], [7], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/90/10': ({14: 'your', 15: 'dwelling'},
                        [(['10/1', '12/1'], [14], 'lexical')],
                        [(['12/1'], [14], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/90/11': ({15: 'your', 16: 'ways'},
                        [(['12/1', '14/1'], [15], 'lexical')],
                        [(['14/1'], [15], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/90/12': ({12: 'your', 13: 'foot'},
                        [(['10/1', '12/1'], [12], 'lexical')],
                        [(['12/1'], [12], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/91/3': ({3: 'your', 4: 'mercy', 10: 'your', 11: 'truth'},
                       [(['5/1', '7/1'], [3], 'lexical'), (['9/1', '11/1'], [10], 'lexical')],
                       [(['7/1'], [3], 'lexical'), (['11/1'], [10], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/91/6': ({4: 'your', 5: 'works', 9: 'Your', 10: 'thoughts'},
                       [(['3/1', '5/1'], [4], 'lexical'), (['9/1', '11/1'], [9], 'lexical')],
                       [(['5/1'], [4], 'lexical'), (['11/1'], [9], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/91/12': ({2: 'my', 3: 'eye'},
                        [(['3/1', '5/1'], [2], 'lexical')],
                        [(['5/1'], [2], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/91/15': ({22: 'my', 23: 'God'},
                        [(['14/1', '16/1'], [22], 'lexical')],
                        [(['16/1'], [22], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/92/2': ({1: 'Your', 2: 'throne'},
                       [(['2/1', '4/1'], [1], 'lexical')],
                       [(['4/1'], [1], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/92/5': ({1: 'Your', 2: 'testimonies'},
                       [(['1/1', '3/1'], [1], 'lexical')],
                       [(['3/1'], [1], 'lexical')],
                       {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/93/5': ({3: 'your', 4: 'people'},
                       [(['1/1', '3/1'], [3], 'lexical')],
                       [(['3/1'], [3], 'lexical')],
                       {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/93/12': ({15: 'your', 16: 'law'},
                        [(['11/1', '13/1'], [15], 'lexical')],
                        [(['13/1'], [15], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/93/14': ({8: 'his', 9: 'people', 15: 'his', 16: 'inheritance'},
                        [(['5/1', '7/1'], [8], 'lexical'), (['9/1', '11/1'], [15], 'lexical')],
                        [(['7/1'], [8], 'lexical'), (['11/1'], [15], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/93/17': ({8: 'my', 9: 'life'},
                        [(['12/1', '14/1'], [8], 'lexical')],
                        [(['14/1'], [8], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/93/18': ({11: 'your', 12: 'mercy'},
                        [(['7/1', '9/1'], [11], 'lexical')],
                        [(['9/1'], [11], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/93/19': ({12: 'my', 13: 'heart', 18: 'my', 19: 'soul'},
                        [(['9/1', '11/1'], [12], 'lexical'), (['16/1', '18/1'], [18], 'lexical')],
                        [(['11/1'], [12], 'lexical'), (['18/1'], [18], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/93/22': ({11: 'my', 12: 'God'},
                        [(['8/1', '10/1'], [11], 'lexical')],
                        [(['10/1'], [11], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/93/23': ({5: 'their', 6: 'lawlessness', 11: 'their', 12: 'wickedness', 17: 'our', 18: 'God'},
                        [(['4/1', '6/1'], [5], 'lexical'),
                         (['8/1', '10/1'], [11], 'lexical'),
                         (['14/1', '16/1'], [17], 'lexical')],
                        [(['6/1'], [5], 'lexical'), (['10/1'], [11], 'lexical'), (['16/1'], [17], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/94/4': ({8: 'his', 9: 'people', 13: 'his', 14: 'hand'},
                       [(['5/1', '7/1'], [8], 'lexical'), (['10/1', '12/1'], [13], 'lexical')],
                       [(['7/1'], [8], 'lexical'), (['12/1'], [13], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/94/5': ({14: 'his', 15: 'hands'},
                       [(['13/1', '15/1'], [14], 'lexical')],
                       [(['15/1'], [14], 'lexical')],
                       {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/94/7': ({4: 'our', 5: 'God'},
                       [(['4/1', '6/1'], [4], 'lexical')],
                       [(['6/1'], [4], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/94/8': ({6: 'his', 7: 'voice'},
                       [(['3/1', '5/1'], [6], 'lexical')],
                       [(['5/1'], [6], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/94/9': ({2: 'your', 3: 'fathers', 13: 'my', 14: 'works'},
                       [(['3/1', '5/1'], [2], 'lexical'), (['9/1', '11/1'], [13], 'lexical')],
                       [(['5/1'], [2], 'lexical'), (['11/1'], [13], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/94/10': ({27: 'my', 28: 'ways'},
                        [(['17/1', '19/1'], [27], 'lexical')],
                        [(['19/1'], [27], 'lexical')],
                        {'17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/94/11': ({5: 'my', 6: 'anger', 13: 'my', 14: 'rest'},
                        [(['4/1', '6/1'], [5], 'lexical'), (['10/1', '12/1'], [13], 'lexical')],
                        [(['6/1'], [5], 'lexical'), (['12/1'], [13], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/95/3': ({2: 'his', 3: 'glory'},
                       [(['5/1', '7/1'], [2], 'lexical')],
                       [(['7/1'], [2], 'lexical')],
                       {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/95/8': ({15: 'his', 16: 'courts'},
                       [(['12/1', '14/1'], [15], 'lexical')],
                       [(['14/1'], [15], 'lexical')],
                       {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/95/13': ({29: 'his', 30: 'truth'},
                        [(['19/1', '21/1'], [29], 'lexical')],
                        [(['21/1'], [29], 'lexical')],
                        {'19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/96/6': ({4: 'his', 5: 'righteousness', 12: 'his', 13: 'glory'},
                       [(['4/1', '6/1'], [4], 'lexical'), (['12/1', '14/1'], [12], 'lexical')],
                       [(['6/1'], [4], 'lexical'), (['14/1'], [12], 'lexical')],
                       {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/96/7': ({13: 'their', 14: 'idols', 25: 'his', 26: 'angels'},
                       [(['10/1', '12/1'], [13], 'lexical'), (['16/1', '18/1'], [25], 'lexical')],
                       [(['12/1'], [13], 'lexical'), (['18/1'], [25], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                        '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/97/2': ({13: 'his', 14: 'righteousness'},
                       [(['10/1', '12/1'], [13], 'lexical')],
                       [(['12/1'], [13], 'lexical')],
                       {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/97/3': ({9: 'his', 10: 'truth'},
                       [(['8/1', '10/1'], [9], 'lexical')],
                       [(['10/1'], [9], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/98/5': ({5: 'our', 6: 'God'},
                       [(['3/1', '5/1'], [5], 'lexical')],
                       [(['5/1'], [5], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/98/7': ({14: 'his', 15: 'testimonies'},
                       [(['8/1', '10/1'], [14], 'lexical')],
                       [(['10/1'], [14], 'lexical')],
                       {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/98/8': ({3: 'our', 4: 'God', 25: 'their', 26: 'practices'},
                       [(['2/1', '4/1'], [3], 'lexical'), (['17/1', '19/1'], [25], 'lexical')],
                       [(['4/1'], [3], 'lexical'), (['19/1'], [25], 'lexical')],
                       {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/98/9': ({5: 'our', 6: 'God', 20: 'our', 21: 'God'},
                       [(['3/1', '5/1'], [5], 'lexical'), (['15/1', '17/1'], [20], 'lexical')],
                       [(['5/1'], [5], 'lexical'), (['17/1'], [20], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/99/4': ({3: 'his', 4: 'gates', 8: 'his', 9: 'courts'},
                       [(['3/1', '5/1'], [3], 'lexical'), (['8/1', '10/1'], [8], 'lexical')],
                       [(['5/1'], [3], 'lexical'), (['10/1'], [8], 'lexical')],
                       {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.'}),
 'lxx/swete/Ps/99/5': ({7: 'his', 8: 'mercy', 13: 'his', 14: 'truth'},
                       [(['7/1', '9/1'], [7], 'lexical'), (['15/1', '17/1'], [13], 'lexical')],
                       [(['9/1'], [7], 'lexical'), (['17/1'], [13], 'lexical')],
                       {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                               'separately rendered.',
                        '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/100/6': ({1: 'My', 2: 'eyes'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/100/7': ({24: 'my', 25: 'eyes'},
                        [(['15/1', '17/1'], [24], 'lexical')],
                        [(['17/1'], [24], 'lexical')],
                        {'15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/101/1': ({15: 'his', 16: 'plea'},
                        [(['10/1', '12/1'], [15], 'lexical')],
                        [(['12/1'], [15], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/101/2': ({9: 'my', 10: 'cry'},
                        [(['7/1', '9/1'], [9], 'lexical')],
                        [(['9/1'], [9], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/101/3': ({4: 'your', 5: 'face'},
                        [(['3/1', '5/1'], [4], 'lexical')],
                        [(['5/1'], [4], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/101/4': ({10: 'my', 11: 'bones'},
                        [(['9/1', '11/1'], [10], 'lexical')],
                        [(['11/1'], [10], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/101/5': ({8: 'my', 9: 'heart', 18: 'my', 19: 'bread'},
                        [(['6/1', '8/1'], [8], 'lexical'), (['13/1', '15/1'], [18], 'lexical')],
                        [(['8/1'], [8], 'lexical'), (['15/1'], [18], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/101/15': ({2: 'your', 3: 'servants', 7: 'her', 8: 'stones', 14: 'her', 15: 'dust'},
                         [(['3/1', '5/1'], [2], 'lexical'),
                          (['6/1', '8/1'], [7], 'lexical'),
                          (['10/1', '12/1'], [14], 'lexical')],
                         [(['5/1'], [2], 'lexical'), (['8/1'], [7], 'lexical'), (['12/1'], [14], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/101/16': ({15: 'your', 16: 'glory'},
                         [(['13/1', '15/1'], [15], 'lexical')],
                         [(['15/1'], [15], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/101/18': ({16: 'their', 17: 'plea'},
                         [(['10/1', '12/1'], [16], 'lexical')],
                         [(['12/1'], [16], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/101/22': ({12: 'his', 13: 'praise'},
                         [(['9/1', '11/1'], [12], 'lexical')],
                         [(['11/1'], [12], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/101/25': ({13: 'Your', 14: 'years'},
                         [(['11/1', '13/1'], [13], 'lexical')],
                         [(['13/1'], [13], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/101/28': ({8: 'your', 9: 'years'},
                         [(['7/1', '9/1'], [8], 'lexical')],
                         [(['9/1'], [8], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/101/29': ({10: 'their', 11: 'offspring'},
                         [(['8/1', '10/1'], [10], 'lexical')],
                         [(['10/1'], [10], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/102/1': ({5: 'my', 6: 'soul'},
                        [(['2/1', '4/1'], [5], 'lexical')],
                        [(['4/1'], [5], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/102/2': ({5: 'my', 6: 'soul', 13: 'his', 14: 'praises'},
                        [(['2/1', '4/1'], [5], 'lexical'), (['11/1', '13/1'], [13], 'lexical')],
                        [(['4/1'], [5], 'lexical'), (['13/1'], [13], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/102/3': ({15: 'your', 16: 'diseases'},
                        [(['10/1', '12/1'], [15], 'lexical')],
                        [(['12/1'], [15], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/102/4': ({5: 'your', 6: 'life'},
                        [(['5/1', '7/1'], [5], 'lexical')],
                        [(['7/1'], [5], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/102/5': ({5: 'your', 6: 'desire'},
                        [(['5/1', '7/1'], [5], 'lexical')],
                        [(['7/1'], [5], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/102/7': ({4: 'his', 5: 'ways', 9: 'his', 10: 'intentions'},
                        [(['2/1', '4/1'], [4], 'lexical'), (['10/1', '12/1'], [9], 'lexical')],
                        [(['4/1'], [4], 'lexical'), (['12/1'], [9], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/102/11': ({16: 'his', 17: 'mercy'},
                         [(['12/1', '14/1'], [16], 'lexical')],
                         [(['14/1'], [16], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/102/16': ({20: 'its', 21: 'place'},
                         [(['13/1', '15/1'], [20], 'lexical')],
                         [(['15/1'], [20], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/102/17': ({19: 'his', 20: 'righteousness'},
                         [(['18/1', '20/1'], [19], 'lexical')],
                         [(['20/1'], [19], 'lexical')],
                         {'18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/102/18': ({5: 'his', 6: 'covenant'},
                         [(['3/1', '5/1'], [5], 'lexical')],
                         [(['5/1'], [5], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/102/19': ({4: 'his', 5: 'throne', 10: 'his', 11: 'kingdom'},
                         [(['6/1', '8/1'], [4], 'lexical'), (['10/1', '12/1'], [10], 'lexical')],
                         [(['8/1'], [4], 'lexical'), (['12/1'], [10], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/102/20': ({6: 'his', 7: 'angels', 14: 'his', 15: 'word'},
                         [(['5/1', '7/1'], [6], 'lexical'), (['11/1', '13/1'], [14], 'lexical')],
                         [(['7/1'], [6], 'lexical'), (['13/1'], [14], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/102/21': ({6: 'his', 7: 'powers', 13: 'his', 14: 'wishes'},
                         [(['5/1', '7/1'], [6], 'lexical'), (['11/1', '13/1'], [13], 'lexical')],
                         [(['7/1'], [6], 'lexical'), (['13/1'], [13], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/102/22': ({6: 'his', 7: 'works', 20: 'my', 21: 'soul'},
                         [(['5/1', '7/1'], [6], 'lexical'), (['15/1', '17/1'], [20], 'lexical')],
                         [(['7/1'], [6], 'lexical'), (['17/1'], [20], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/103/1': ({5: 'my', 6: 'soul', 12: 'my', 13: 'God'},
                        [(['2/1', '4/1'], [5], 'lexical'), (['9/1', '11/1'], [12], 'lexical')],
                        [(['4/1'], [5], 'lexical'), (['11/1'], [12], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/103/4': ({3: 'his', 4: 'angels'},
                        [(['3/1', '5/1'], [3], 'lexical')],
                        [(['5/1'], [3], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/103/22': ({16: 'their', 17: 'dens'},
                         [(['8/1', '10/1'], [16], 'lexical')],
                         [(['10/1'], [16], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/103/23': ({7: 'his', 8: 'work', 11: 'his', 12: 'labor'},
                         [(['4/1', '6/1'], [7], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                         [(['6/1'], [7], 'lexical'), (['11/1'], [11], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/103/24': ({4: 'your', 5: 'works'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/103/29': ({30: 'their', 31: 'dust'},
                         [(['15/1', '17/1'], [30], 'lexical')],
                         [(['17/1'], [30], 'lexical')],
                         {'15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/103/31': ({15: 'his', 16: 'works'},
                         [(['11/1', '13/1'], [15], 'lexical')],
                         [(['13/1'], [15], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/103/35': ({24: 'my', 25: 'soul'},
                         [(['13/1', '15/1'], [24], 'lexical')],
                         [(['15/1'], [24], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/104/1': ({14: 'his', 15: 'works'},
                        [(['13/1', '15/1'], [14], 'lexical')],
                        [(['15/1'], [14], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/4': ({9: 'his', 10: 'face'},
                        [(['7/1', '9/1'], [9], 'lexical')],
                        [(['9/1'], [9], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/104/5': ({8: 'his', 9: 'signs'},
                        [(['7/1', '9/1'], [8], 'lexical')],
                        [(['9/1'], [8], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/104/7': ({6: 'our', 7: 'God', 9: 'his', 10: 'judgments'},
                        [(['3/1', '5/1'], [6], 'lexical'), (['10/1', '12/1'], [9], 'lexical')],
                        [(['5/1'], [6], 'lexical'), (['12/1'], [9], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/18': ({3: 'his', 4: 'feet', 8: 'his', 9: 'soul'},
                         [(['4/1', '6/1'], [3], 'lexical'), (['9/1', '11/1'], [8], 'lexical')],
                         [(['6/1'], [3], 'lexical'), (['11/1'], [8], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/19': ({5: 'his', 6: 'word'},
                         [(['4/1', '6/1'], [5], 'lexical')],
                         [(['6/1'], [5], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/21': ({14: 'his', 15: 'property'},
                         [(['10/1', '12/1'], [14], 'lexical')],
                         [(['12/1'], [14], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/104/22': ({3: 'his', 4: 'rulers'},
                         [(['3/1', '5/1'], [3], 'lexical')],
                         [(['5/1'], [3], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/24': ({4: 'his', 5: 'people'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/25': ({4: 'their', 5: 'heart'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/26': ({6: 'his', 7: 'servant'},
                         [(['3/1', '5/1'], [6], 'lexical')],
                         [(['5/1'], [6], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/28': ({15: 'his', 16: 'words'},
                         [(['7/1', '9/1'], [15], 'lexical')],
                         [(['9/1'], [15], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/29': ({11: 'their', 12: 'fish'},
                         [(['9/1', '11/1'], [11], 'lexical')],
                         [(['11/1'], [11], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/31': ({11: 'their', 12: 'territory'},
                         [(['9/1', '11/1'], [11], 'lexical')],
                         [(['11/1'], [11], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/32': ({10: 'their', 11: 'land'},
                         [(['9/1', '11/1'], [10], 'lexical')],
                         [(['11/1'], [10], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/35': ({9: 'their', 10: 'land'},
                         [(['7/1', '9/1'], [9], 'lexical')],
                         [(['9/1'], [9], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/36': ({7: 'their', 8: 'land'},
                         [(['6/1', '8/1'], [7], 'lexical')],
                         [(['8/1'], [7], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/37': ({18: 'their', 19: 'tribes'},
                         [(['12/1', '14/1'], [18], 'lexical')],
                         [(['14/1'], [18], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/104/38': ({5: 'their', 6: 'departure'},
                         [(['4/1', '6/1'], [5], 'lexical')],
                         [(['6/1'], [5], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/42': ({10: 'his', 11: 'servant'},
                         [(['11/1', '13/1'], [10], 'lexical')],
                         [(['13/1'], [10], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/104/43': ({5: 'his', 6: 'people'},
                         [(['3/1', '5/1'], [5], 'lexical')],
                         [(['5/1'], [5], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/104/45': ({6: 'his', 7: 'statutes', 11: 'his', 12: 'law'},
                         [(['4/1', '6/1'], [6], 'lexical'), (['8/1', '10/1'], [11], 'lexical')],
                         [(['6/1'], [6], 'lexical'), (['10/1'], [11], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/1': ({13: 'his', 14: 'mercy'},
                        [(['10/1', '12/1'], [13], 'lexical')],
                        [(['12/1'], [13], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/2': ({15: 'his', 16: 'praises'},
                        [(['10/1', '12/1'], [15], 'lexical')],
                        [(['12/1'], [15], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/4': ({16: 'your', 17: 'salvation'},
                        [(['13/1', '15/1'], [16], 'lexical')],
                        [(['15/1'], [16], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/5': ({24: 'your', 25: 'Reeds'},
                        [(['20/1', '22/1'], [24], 'lexical')],
                        [(['22/1'], [24], 'lexical')],
                        {'20/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/6': ({5: 'our', 6: 'fathers'},
                        [(['3/1', '5/1'], [5], 'lexical')],
                        [(['5/1'], [5], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/105/7': ({1: 'Our', 2: 'fathers'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/105/12': ({11: 'his', 12: 'praise'},
                         [(['9/1', '11/1'], [11], 'lexical')],
                         [(['11/1'], [11], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/13': ({14: 'his', 15: 'counsel'},
                         [(['8/1', '10/1'], [14], 'lexical')],
                         [(['10/1'], [14], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/15': ({16: 'their', 17: 'soul'},
                         [(['11/1', '13/1'], [16], 'lexical')],
                         [(['13/1'], [16], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/105/18': ({7: 'their', 8: 'company'},
                         [(['5/1', '7/1'], [7], 'lexical')],
                         [(['7/1'], [7], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/20': ({4: 'their', 5: 'glory'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/25': ({5: 'their', 6: 'dwellings'},
                         [(['4/1', '6/1'], [5], 'lexical')],
                         [(['6/1'], [5], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/26': ({4: 'his', 5: 'hand'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/27': ({5: 'their', 6: 'offspring'},
                         [(['4/1', '6/1'], [5], 'lexical')],
                         [(['6/1'], [5], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/29': ({6: 'their', 7: 'practices'},
                         [(['5/1', '7/1'], [6], 'lexical')],
                         [(['7/1'], [6], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/35': ({11: 'their', 12: 'works'},
                         [(['8/1', '10/1'], [11], 'lexical')],
                         [(['10/1'], [11], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/37': ({4: 'their', 5: 'sons', 7: 'their', 8: 'daughters'},
                         [(['3/1', '5/1'], [4], 'lexical'), (['7/1', '9/1'], [7], 'lexical')],
                         [(['5/1'], [4], 'lexical'), (['9/1'], [7], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/39': ({6: 'their', 7: 'works', 14: 'their', 15: 'practices'},
                         [(['4/1', '6/1'], [6], 'lexical'), (['10/1', '12/1'], [14], 'lexical')],
                         [(['6/1'], [6], 'lexical'), (['12/1'], [14], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/105/40': ({9: 'his', 10: 'people', 15: 'his', 16: 'inheritance'},
                         [(['6/1', '8/1'], [9], 'lexical'), (['11/1', '13/1'], [15], 'lexical')],
                         [(['8/1'], [9], 'lexical'), (['13/1'], [15], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/105/42': ({12: 'their', 13: 'hands'},
                         [(['10/1', '12/1'], [12], 'lexical')],
                         [(['12/1'], [12], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/105/45': ({4: 'his', 5: 'covenant'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/105/47': ({6: 'our', 7: 'God', 28: 'your', 29: 'praise'},
                         [(['4/1', '6/1'], [6], 'lexical'), (['23/1', '25/1'], [28], 'lexical')],
                         [(['6/1'], [6], 'lexical'), (['25/1'], [28], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '23/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/106/1': ({13: 'his', 14: 'mercy'},
                        [(['10/1', '12/1'], [13], 'lexical')],
                        [(['12/1'], [13], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/5': ({5: 'their', 6: 'soul'},
                        [(['4/1', '6/1'], [5], 'lexical')],
                        [(['6/1'], [5], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/106/8': ({9: 'his', 10: 'mercies'},
                        [(['4/1', '6/1'], [9], 'lexical')],
                        [(['6/1'], [9], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/106/12': ({2: 'their', 3: 'heart'},
                         [(['5/1', '7/1'], [2], 'lexical')],
                         [(['7/1'], [2], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/14': ({19: 'their', 20: 'bonds'},
                         [(['11/1', '13/1'], [19], 'lexical')],
                         [(['13/1'], [19], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/106/15': ({9: 'his', 10: 'mercies'},
                         [(['4/1', '6/1'], [9], 'lexical')],
                         [(['6/1'], [9], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/18': ({1: 'Their', 2: 'soul'},
                         [(['4/1', '6/1'], [1], 'lexical')],
                         [(['6/1'], [1], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/20': ({4: 'his', 5: 'word'},
                         [(['2/1', '4/1'], [4], 'lexical')],
                         [(['4/1'], [4], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/21': ({9: 'his', 10: 'mercies'},
                         [(['4/1', '6/1'], [9], 'lexical')],
                         [(['6/1'], [9], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/22': ({11: 'his', 12: 'works'},
                         [(['7/1', '9/1'], [11], 'lexical')],
                         [(['9/1'], [11], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/26': ({14: 'their', 15: 'soul'},
                         [(['10/1', '12/1'], [14], 'lexical')],
                         [(['12/1'], [14], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/106/27': ({14: 'their', 15: 'wisdom'},
                         [(['8/1', '10/1'], [14], 'lexical')],
                         [(['10/1'], [14], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/31': ({9: 'his', 10: 'mercies'},
                         [(['4/1', '6/1'], [9], 'lexical')],
                         [(['6/1'], [9], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/38': ({16: 'their', 17: 'livestock'},
                         [(['8/1', '10/1'], [16], 'lexical')],
                         [(['10/1'], [16], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/106/42': ({15: 'its', 16: 'mouth'},
                         [(['9/1', '11/1'], [15], 'lexical')],
                         [(['11/1'], [15], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/107/2': ({1: 'My', 2: 'heart', 8: 'my', 9: 'heart'},
                        [(['2/1', '4/1'], [1], 'lexical'), (['8/1', '10/1'], [8], 'lexical')],
                        [(['4/1'], [1], 'lexical'), (['10/1'], [8], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/107/5': ({2: 'your', 3: 'mercy', 11: 'your', 12: 'truth'},
                        [(['6/1', '8/1'], [2], 'lexical'), (['13/1', '15/1'], [11], 'lexical')],
                        [(['8/1'], [2], 'lexical'), (['15/1'], [11], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/107/6': ({11: 'your', 12: 'glory'},
                        [(['12/1', '14/1'], [11], 'lexical')],
                        [(['14/1'], [11], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/107/10': ({15: 'my', 16: 'sandal'},
                         [(['10/1', '12/1'], [15], 'lexical')],
                         [(['12/1'], [15], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/107/12': ({24: 'our', 25: 'forces'},
                         [(['14/1', '16/1'], [24], 'lexical')],
                         [(['16/1'], [24], 'lexical')],
                         {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/108/1': ({7: 'my', 8: 'praise'},
                        [(['3/1', '5/1'], [7], 'lexical')],
                        [(['5/1'], [7], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/108/7': ({14: 'his', 15: 'prayer'},
                        [(['8/1', '10/1'], [14], 'lexical')],
                        [(['10/1'], [14], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/108/8': ({11: 'his', 12: 'office'},
                        [(['7/1', '9/1'], [11], 'lexical')],
                        [(['9/1'], [11], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/108/9': ({2: 'his', 3: 'sons', 8: 'his', 9: 'wife'},
                        [(['2/1', '4/1'], [2], 'lexical'), (['7/1', '9/1'], [8], 'lexical')],
                        [(['4/1'], [2], 'lexical'), (['9/1'], [8], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/108/10': ({2: 'his', 3: 'sons'},
                         [(['3/1', '5/1'], [2], 'lexical')],
                         [(['5/1'], [2], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/108/11': ({16: 'his', 17: 'earnings'},
                         [(['11/1', '13/1'], [16], 'lexical')],
                         [(['13/1'], [16], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/108/18': ({24: 'his', 25: 'bones'},
                         [(['18/1', '20/1'], [24], 'lexical')],
                         [(['20/1'], [24], 'lexical')],
                         {'18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/108/20': ({21: 'my', 22: 'soul'},
                         [(['14/1', '16/1'], [21], 'lexical')],
                         [(['16/1'], [21], 'lexical')],
                         {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/108/21': ({20: 'your', 21: 'mercy'},
                         [(['16/1', '18/1'], [20], 'lexical')],
                         [(['18/1'], [20], 'lexical')],
                         {'16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/108/22': ({9: 'my', 10: 'heart'},
                         [(['8/1', '10/1'], [9], 'lexical')],
                         [(['10/1'], [9], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/108/24': ({9: 'my', 10: 'flesh'},
                         [(['8/1', '10/1'], [9], 'lexical')],
                         [(['10/1'], [9], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/108/26': ({6: 'my', 7: 'God'},
                         [(['4/1', '6/1'], [6], 'lexical')],
                         [(['6/1'], [6], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/108/27': ({8: 'your', 9: 'hand'},
                         [(['4/1', '6/1'], [8], 'lexical')],
                         [(['6/1'], [8], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/108/31': ({17: 'my', 18: 'soul'},
                         [(['11/1', '13/1'], [17], 'lexical')],
                         [(['13/1'], [17], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/110/2': ({13: 'his', 14: 'wishes'},
                        [(['8/1', '10/1'], [13], 'lexical')],
                        [(['10/1'], [13], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/110/3': ({1: 'His', 2: 'work', 9: 'his', 10: 'righteousness'},
                        [(['4/1', '6/1'], [1], 'lexical'), (['8/1', '10/1'], [9], 'lexical')],
                        [(['6/1'], [1], 'lexical'), (['10/1'], [9], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/110/7': ({12: 'his', 13: 'commandments'},
                        [(['9/1', '11/1'], [12], 'lexical')],
                        [(['11/1'], [12], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/110/10': ({20: 'His', 21: 'praise'},
                         [(['11/1', '13/1'], [20], 'lexical')],
                         [(['13/1'], [20], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/111/1': ({14: 'his', 15: 'commandments'},
                        [(['8/1', '10/1'], [14], 'lexical')],
                        [(['10/1'], [14], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/2': ({1: 'His', 2: 'offspring'},
                        [(['6/1', '8/1'], [1], 'lexical')],
                        [(['8/1'], [1], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/3': ({10: 'his', 11: 'righteousness'},
                        [(['9/1', '11/1'], [10], 'lexical')],
                        [(['11/1'], [10], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/5': ({14: 'his', 15: 'affairs'},
                        [(['8/1', '10/1'], [14], 'lexical')],
                        [(['10/1'], [14], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/7': ({10: 'his', 11: 'heart'},
                        [(['7/1', '9/1'], [10], 'lexical')],
                        [(['9/1'], [10], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/8': ({1: 'His', 2: 'heart'},
                        [(['2/1', '4/1'], [1], 'lexical')],
                        [(['4/1'], [1], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/9': ({11: 'his', 12: 'righteousness'},
                        [(['5/1', '7/1'], [11], 'lexical')],
                        [(['7/1'], [11], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/111/10': ({13: 'his', 14: 'teeth'},
                         [(['5/1', '7/1'], [13], 'lexical')],
                         [(['7/1'], [13], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/112/4': ({10: 'his', 11: 'glory'},
                        [(['11/1', '13/1'], [10], 'lexical')],
                        [(['13/1'], [10], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/112/5': ({7: 'our', 8: 'God'},
                        [(['4/1', '6/1'], [7], 'lexical')],
                        [(['6/1'], [7], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/113/2': ({8: 'his', 9: 'dominion'},
                        [(['7/1', '9/1'], [8], 'lexical')],
                        [(['9/1'], [8], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/113/9': ({22: 'your', 23: 'mercy', 25: 'your', 26: 'truth'},
                        [(['14/1', '16/1'], [22], 'lexical'), (['18/1', '20/1'], [25], 'lexical')],
                        [(['16/1'], [22], 'lexical'), (['20/1'], [25], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/113/10': ({8: 'their', 9: 'God'},
                         [(['8/1', '10/1'], [8], 'lexical')],
                         [(['10/1'], [8], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/113/22': ({13: 'your', 14: 'children'},
                         [(['9/1', '11/1'], [13], 'lexical')],
                         [(['11/1'], [13], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/114/2': ({13: 'his', 14: 'days'},
                        [(['9/1', '11/1'], [13], 'lexical')],
                        [(['11/1'], [13], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/114/4': ({15: 'my', 16: 'soul'},
                        [(['9/1', '11/1'], [15], 'lexical')],
                        [(['11/1'], [15], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/114/5': ({12: 'our', 13: 'God'},
                        [(['8/1', '10/1'], [12], 'lexical')],
                        [(['10/1'], [12], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/114/7': ({3: 'my', 4: 'soul', 7: 'your', 8: 'rest'},
                        [(['2/1', '4/1'], [3], 'lexical'), (['6/1', '8/1'], [7], 'lexical')],
                        [(['4/1'], [3], 'lexical'), (['8/1'], [7], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/114/8': ({4: 'my', 5: 'soul', 9: 'my', 10: 'eyes', 15: 'my', 16: 'feet'},
                        [(['3/1', '5/1'], [4], 'lexical'),
                         (['8/1', '10/1'], [9], 'lexical'),
                         (['14/1', '16/1'], [15], 'lexical')],
                        [(['5/1'], [4], 'lexical'), (['10/1'], [9], 'lexical'), (['16/1'], [15], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/115/2': ({4: 'my', 5: 'dismay'},
                        [(['4/1', '6/1'], [4], 'lexical')],
                        [(['6/1'], [4], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/115/7': ({24: 'my', 25: 'bonds'},
                        [(['15/1', '17/1'], [24], 'lexical')],
                        [(['17/1'], [24], 'lexical')],
                        {'15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/115/9': ({4: 'my', 5: 'vows', 11: 'his', 12: 'people'},
                        [(['1/1', '3/1'], [4], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                        [(['3/1'], [4], 'lexical'), (['11/1'], [11], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/116/2': ({2: 'his', 3: 'mercy'},
                        [(['3/1', '5/1'], [2], 'lexical')],
                        [(['5/1'], [2], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/117/1': ({13: 'his', 14: 'mercy'},
                        [(['10/1', '12/1'], [13], 'lexical')],
                        [(['12/1'], [13], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/117/2': ({14: 'his', 15: 'mercy'},
                        [(['11/1', '13/1'], [14], 'lexical')],
                        [(['13/1'], [14], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/117/3': ({14: 'his', 15: 'mercy'},
                        [(['11/1', '13/1'], [14], 'lexical')],
                        [(['13/1'], [14], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/117/29': ({13: 'his', 14: 'mercy'},
                         [(['10/1', '12/1'], [13], 'lexical')],
                         [(['12/1'], [13], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/118/2': ({7: 'his', 8: 'testimonies'},
                        [(['4/1', '6/1'], [7], 'lexical')],
                        [(['6/1'], [7], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/118/3': ({10: 'his', 11: 'ways'},
                        [(['8/1', '10/1'], [10], 'lexical')],
                        [(['10/1'], [10], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/118/4': ({3: 'your', 4: 'commandments'},
                        [(['3/1', '5/1'], [3], 'lexical')],
                        [(['5/1'], [3], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/118/5': ({3: 'my', 4: 'ways', 9: 'your', 10: 'ordinances'},
                        [(['3/1', '5/1'], [3], 'lexical'), (['8/1', '10/1'], [9], 'lexical')],
                        [(['5/1'], [3], 'lexical'), (['10/1'], [9], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/118/6': ({13: 'your', 14: 'commandments'},
                        [(['11/1', '13/1'], [13], 'lexical')],
                        [(['13/1'], [13], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/8': ({4: 'your', 5: 'ordinances'},
                        [(['1/1', '3/1'], [4], 'lexical')],
                        [(['3/1'], [4], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/118/9': ({7: 'his', 8: 'way', 12: 'your', 13: 'words'},
                        [(['6/1', '8/1'], [7], 'lexical'), (['12/1', '14/1'], [12], 'lexical')],
                        [(['8/1'], [7], 'lexical'), (['14/1'], [12], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/11': ({2: 'my', 3: 'heart', 6: 'your', 7: 'utterances'},
                         [(['2/1', '4/1'], [2], 'lexical'), (['6/1', '8/1'], [6], 'lexical')],
                         [(['4/1'], [2], 'lexical'), (['8/1'], [6], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/12': ({9: 'your', 10: 'ordinances'},
                         [(['6/1', '8/1'], [9], 'lexical')],
                         [(['8/1'], [9], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/13': ({2: 'my', 3: 'lips'},
                         [(['2/1', '4/1'], [2], 'lexical')],
                         [(['4/1'], [2], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/15': ({5: 'your', 6: 'commandments', 12: 'your', 13: 'ways'},
                         [(['2/1', '4/1'], [5], 'lexical'), (['8/1', '10/1'], [12], 'lexical')],
                         [(['4/1'], [5], 'lexical'), (['10/1'], [12], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/16': ({5: 'your', 6: 'ordinances', 12: 'your', 13: 'words'},
                         [(['2/1', '4/1'], [5], 'lexical'), (['8/1', '10/1'], [12], 'lexical')],
                         [(['4/1'], [5], 'lexical'), (['10/1'], [12], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/17': ({14: 'your', 15: 'words'},
                         [(['8/1', '10/1'], [14], 'lexical')],
                         [(['10/1'], [14], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/18': ({2: 'my', 3: 'eyes', 12: 'your', 13: 'law', 27: 'your', 28: 'commandments'},
                         [(['2/1', '4/1'], [2], 'lexical'),
                          (['11/1', '13/1'], [12], 'lexical'),
                          (['23/1', '25/1'], [27], 'lexical')],
                         [(['4/1'], [2], 'lexical'), (['13/1'], [12], 'lexical'), (['25/1'], [27], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                          '23/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/20': ({1: 'My', 2: 'soul', 7: 'your', 8: 'ordinances'},
                         [(['2/1', '4/1'], [1], 'lexical'), (['8/1', '10/1'], [7], 'lexical')],
                         [(['4/1'], [1], 'lexical'), (['10/1'], [7], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/22': ({13: 'your', 14: 'testimonies'},
                         [(['8/1', '10/1'], [13], 'lexical')],
                         [(['10/1'], [13], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/23': ({17: 'your', 18: 'ordinances'},
                         [(['14/1', '16/1'], [17], 'lexical')],
                         [(['16/1'], [17], 'lexical')],
                         {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/24': ({3: 'your', 4: 'testimonies', 13: 'your', 14: 'ordinances'},
                         [(['3/1', '5/1'], [3], 'lexical'), (['13/1', '15/1'], [13], 'lexical')],
                         [(['5/1'], [3], 'lexical'), (['15/1'], [13], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/25': ({1: 'My', 2: 'soul', 14: 'your', 15: 'utterance'},
                         [(['4/1', '6/1'], [1], 'lexical'), (['9/1', '11/1'], [14], 'lexical')],
                         [(['6/1'], [1], 'lexical'), (['11/1'], [14], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/26': ({3: 'your', 4: 'ways', 13: 'your', 14: 'ordinances'},
                         [(['1/1', '3/1'], [3], 'lexical'), (['10/1', '12/1'], [13], 'lexical')],
                         [(['3/1'], [3], 'lexical'), (['12/1'], [13], 'lexical')],
                         {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/27': ({17: 'your', 18: 'wonders'},
                         [(['10/1', '12/1'], [17], 'lexical')],
                         [(['12/1'], [17], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/36': ({2: 'my', 3: 'heart', 5: 'your', 6: 'testimonies'},
                         [(['2/1', '4/1'], [2], 'lexical'), (['6/1', '8/1'], [5], 'lexical')],
                         [(['4/1'], [2], 'lexical'), (['8/1'], [5], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/37': ({2: 'my', 3: 'eyes', 13: 'your', 14: 'way'},
                         [(['2/1', '4/1'], [2], 'lexical'), (['10/1', '12/1'], [13], 'lexical')],
                         [(['4/1'], [2], 'lexical'), (['12/1'], [13], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/38': ({11: 'your', 12: 'utterance'},
                         [(['6/1', '8/1'], [11], 'lexical')],
                         [(['8/1'], [11], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/40': ({5: 'your', 6: 'commandments', 9: 'your', 10: 'righteousness'},
                         [(['3/1', '5/1'], [5], 'lexical'), (['7/1', '9/1'], [9], 'lexical')],
                         [(['5/1'], [5], 'lexical'), (['9/1'], [9], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/41': ({3: 'your', 4: 'mercy'},
                         [(['5/1', '7/1'], [3], 'lexical')],
                         [(['7/1'], [3], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/42': ({17: 'your', 18: 'words'},
                         [(['10/1', '12/1'], [17], 'lexical')],
                         [(['12/1'], [17], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/43': ({19: 'your', 20: 'judgments'},
                         [(['14/1', '16/1'], [19], 'lexical')],
                         [(['16/1'], [19], 'lexical')],
                         {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/44': ({5: 'your', 6: 'law'},
                         [(['3/1', '5/1'], [5], 'lexical')],
                         [(['5/1'], [5], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/45': ({14: 'your', 15: 'commandments'},
                         [(['6/1', '8/1'], [14], 'lexical')],
                         [(['8/1'], [14], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/47': ({6: 'your', 7: 'commandments'},
                         [(['4/1', '6/1'], [6], 'lexical')],
                         [(['6/1'], [6], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/48': ({4: 'my', 5: 'hands', 7: 'your', 8: 'commandments', 20: 'your', 21: 'ordinances'},
                         [(['3/1', '5/1'], [4], 'lexical'),
                          (['7/1', '9/1'], [7], 'lexical'),
                          (['16/1', '18/1'], [20], 'lexical')],
                         [(['5/1'], [4], 'lexical'), (['9/1'], [7], 'lexical'), (['18/1'], [20], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/49': ({2: 'your', 3: 'word'},
                         [(['2/1', '4/1'], [2], 'lexical')],
                         [(['4/1'], [2], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/50': ({15: 'your', 16: 'utterance'},
                         [(['9/1', '11/1'], [15], 'lexical')],
                         [(['11/1'], [15], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/53': ({9: 'your', 10: 'law'},
                         [(['8/1', '10/1'], [9], 'lexical')],
                         [(['10/1'], [9], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/54': ({1: 'Your', 2: 'ordinances'},
                         [(['4/1', '6/1'], [1], 'lexical')],
                         [(['6/1'], [1], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/55': ({14: 'your', 15: 'law'},
                         [(['10/1', '12/1'], [14], 'lexical')],
                         [(['12/1'], [14], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/56': ({10: 'your', 11: 'ordinances'},
                         [(['4/1', '6/1'], [10], 'lexical')],
                         [(['6/1'], [10], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/57': ({13: 'your', 14: 'commandments'},
                         [(['6/1', '8/1'], [13], 'lexical')],
                         [(['8/1'], [13], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/58': ({16: 'your', 17: 'utterance'},
                         [(['12/1', '14/1'], [16], 'lexical')],
                         [(['14/1'], [16], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/59': ({6: 'your', 7: 'ways', 12: 'my', 13: 'feet', 15: 'your', 16: 'testimonies'},
                         [(['4/1', '6/1'], [6], 'lexical'),
                          (['9/1', '11/1'], [12], 'lexical'),
                          (['13/1', '15/1'], [15], 'lexical')],
                         [(['6/1'], [6], 'lexical'), (['11/1'], [12], 'lexical'), (['15/1'], [15], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/60': ({10: 'your', 11: 'commandments'},
                         [(['6/1', '8/1'], [10], 'lexical')],
                         [(['8/1'], [10], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/61': ({12: 'your', 13: 'law'},
                         [(['6/1', '8/1'], [12], 'lexical')],
                         [(['8/1'], [12], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/63': ({13: 'your', 14: 'commandments'},
                         [(['10/1', '12/1'], [13], 'lexical')],
                         [(['12/1'], [13], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/64': ({16: 'your', 17: 'ordinances'},
                         [(['9/1', '11/1'], [16], 'lexical')],
                         [(['11/1'], [16], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/65': ({5: 'your', 6: 'servant', 12: 'your', 13: 'utterance'},
                         [(['4/1', '6/1'], [5], 'lexical'), (['9/1', '11/1'], [12], 'lexical')],
                         [(['6/1'], [5], 'lexical'), (['11/1'], [12], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/66': ({13: 'your', 14: 'commandments'},
                         [(['9/1', '11/1'], [13], 'lexical')],
                         [(['11/1'], [13], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/67': ({13: 'your', 14: 'utterance'},
                         [(['9/1', '11/1'], [13], 'lexical')],
                         [(['11/1'], [13], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/68': ({14: 'your', 15: 'ordinances'},
                         [(['12/1', '14/1'], [14], 'lexical')],
                         [(['14/1'], [14], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/69': ({15: 'your', 16: 'commandments'},
                         [(['13/1', '15/1'], [15], 'lexical')],
                         [(['15/1'], [15], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/70': ({1: 'Their', 2: 'heart', 11: 'your', 12: 'law'},
                         [(['4/1', '6/1'], [1], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                         [(['6/1'], [1], 'lexical'), (['11/1'], [11], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/71': ({16: 'your', 17: 'ordinances'},
                         [(['9/1', '11/1'], [16], 'lexical')],
                         [(['11/1'], [16], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/73': ({16: 'your', 17: 'commandments'},
                         [(['13/1', '15/1'], [16], 'lexical')],
                         [(['15/1'], [16], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/74': ({18: 'your', 19: 'words'},
                         [(['10/1', '12/1'], [18], 'lexical')],
                         [(['12/1'], [18], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/75': ({7: 'your', 8: 'judgments'},
                         [(['7/1', '9/1'], [7], 'lexical')],
                         [(['9/1'], [7], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/76': ({2: 'your', 3: 'mercy', 11: 'your', 12: 'utterance'},
                         [(['3/1', '5/1'], [2], 'lexical'), (['10/1', '12/1'], [11], 'lexical')],
                         [(['5/1'], [2], 'lexical'), (['12/1'], [11], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/77': ({14: 'your', 15: 'law'},
                         [(['9/1', '11/1'], [14], 'lexical')],
                         [(['11/1'], [14], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/78': ({20: 'your', 21: 'commandments'},
                         [(['12/1', '14/1'], [20], 'lexical')],
                         [(['14/1'], [20], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/79': ({10: 'your', 11: 'testimonies'},
                         [(['8/1', '10/1'], [10], 'lexical')],
                         [(['10/1'], [10], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/80': ({2: 'my', 3: 'heart', 7: 'your', 8: 'ordinances'},
                         [(['2/1', '4/1'], [2], 'lexical'), (['7/1', '9/1'], [7], 'lexical')],
                         [(['4/1'], [2], 'lexical'), (['9/1'], [7], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/81': ({1: 'My', 2: 'soul', 13: 'your', 14: 'word'},
                         [(['6/1', '8/1'], [1], 'lexical'), (['11/1', '13/1'], [13], 'lexical')],
                         [(['8/1'], [1], 'lexical'), (['13/1'], [13], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/82': ({1: 'My', 2: 'eyes', 5: 'your', 6: 'utterance'},
                         [(['2/1', '4/1'], [1], 'lexical'), (['6/1', '8/1'], [5], 'lexical')],
                         [(['4/1'], [1], 'lexical'), (['8/1'], [5], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/83': ({15: 'your', 16: 'ordinances'},
                         [(['7/1', '9/1'], [15], 'lexical')],
                         [(['9/1'], [15], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/85': ({13: 'your', 14: 'law'},
                         [(['8/1', '10/1'], [13], 'lexical')],
                         [(['10/1'], [13], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/86': ({2: 'your', 3: 'commandments'},
                         [(['2/1', '4/1'], [2], 'lexical')],
                         [(['4/1'], [2], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/87': ({15: 'your', 16: 'commandments'},
                         [(['12/1', '14/1'], [15], 'lexical')],
                         [(['14/1'], [15], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/88': ({3: 'your', 4: 'mercy'},
                         [(['2/1', '4/1'], [3], 'lexical')],
                         [(['4/1'], [3], 'lexical')],
                         {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/89': ({5: 'your', 6: 'word'},
                         [(['5/1', '7/1'], [5], 'lexical')],
                         [(['7/1'], [5], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/90': ({1: 'Your', 2: 'truth'},
                         [(['5/1', '7/1'], [1], 'lexical')],
                         [(['7/1'], [1], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/92': ({6: 'your', 7: 'law'},
                         [(['4/1', '6/1'], [6], 'lexical')],
                         [(['6/1'], [6], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/94': ({14: 'your', 15: 'ordinances'},
                         [(['7/1', '9/1'], [14], 'lexical')],
                         [(['9/1'], [14], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/96': ({9: 'your', 10: 'commandment'},
                         [(['6/1', '8/1'], [9], 'lexical')],
                         [(['8/1'], [9], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/97': ({4: 'your', 5: 'law'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/98': ({9: 'your', 10: 'commandments'},
                         [(['7/1', '9/1'], [9], 'lexical')],
                         [(['9/1'], [9], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/99': ({12: 'your', 13: 'testimonies'},
                         [(['8/1', '10/1'], [12], 'lexical')],
                         [(['10/1'], [12], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/100': ({11: 'your', 12: 'commandments'},
                          [(['5/1', '7/1'], [11], 'lexical')],
                          [(['7/1'], [11], 'lexical')],
                          {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/101': ({3: 'my', 4: 'feet', 15: 'your', 16: 'words'},
                          [(['6/1', '8/1'], [3], 'lexical'), (['12/1', '14/1'], [15], 'lexical')],
                          [(['8/1'], [3], 'lexical'), (['14/1'], [15], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/103': ({3: 'your', 4: 'utterances'},
                          [(['6/1', '8/1'], [3], 'lexical')],
                          [(['8/1'], [3], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/105': ({1: 'Your', 2: 'law'},
                          [(['5/1', '7/1'], [1], 'lexical')],
                          [(['7/1'], [1], 'lexical')],
                          {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/107': ({12: 'your', 13: 'utterance'},
                          [(['8/1', '10/1'], [12], 'lexical')],
                          [(['10/1'], [12], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/108': ({14: 'your', 15: 'judgments'},
                          [(['9/1', '11/1'], [14], 'lexical')],
                          [(['11/1'], [14], 'lexical')],
                          {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/109': ({1: 'My', 2: 'soul', 14: 'your', 15: 'law'},
                          [(['1/1', '3/1'], [1], 'lexical'), (['10/1', '12/1'], [14], 'lexical')],
                          [(['3/1'], [1], 'lexical'), (['12/1'], [14], 'lexical')],
                          {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/111': ({3: 'your', 4: 'testimonies'},
                          [(['2/1', '4/1'], [3], 'lexical')],
                          [(['4/1'], [3], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/112': ({3: 'my', 4: 'heart', 7: 'your', 8: 'ordinances'},
                          [(['2/1', '4/1'], [3], 'lexical'), (['7/1', '9/1'], [7], 'lexical')],
                          [(['4/1'], [3], 'lexical'), (['9/1'], [7], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/113': ({9: 'your', 10: 'law'},
                          [(['4/1', '6/1'], [9], 'lexical')],
                          [(['6/1'], [9], 'lexical')],
                          {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/114': ({13: 'your', 14: 'people'},
                          [(['10/1', '12/1'], [13], 'lexical')],
                          [(['12/1'], [13], 'lexical')],
                          {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/116': ({7: 'your', 8: 'utterance'},
                          [(['3/1', '5/1'], [7], 'lexical')],
                          [(['5/1'], [7], 'lexical')],
                          {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/117': ({14: 'your', 15: 'ordinances'},
                          [(['8/1', '10/1'], [14], 'lexical')],
                          [(['10/1'], [14], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/118': ({14: 'their', 15: 'thought'},
                          [(['11/1', '13/1'], [14], 'lexical')],
                          [(['13/1'], [14], 'lexical')],
                          {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/119': ({14: 'your', 15: 'testimonies'},
                          [(['11/1', '13/1'], [14], 'lexical')],
                          [(['13/1'], [14], 'lexical')],
                          {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/120': ({3: 'my', 4: 'flesh'},
                          [(['6/1', '8/1'], [3], 'lexical')],
                          [(['8/1'], [3], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/122': ({2: 'your', 3: 'servant'},
                          [(['2/1', '4/1'], [2], 'lexical')],
                          [(['4/1'], [2], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/123': ({1: 'My', 2: 'eyes'},
                          [(['1/1', '3/1'], [1], 'lexical')],
                          [(['3/1'], [1], 'lexical')],
                          {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/124': ({3: 'your', 4: 'servant', 7: 'your', 8: 'utterance', 15: 'your', 16: 'ordinances'},
                          [(['3/1', '5/1'], [3], 'lexical'),
                           (['7/1', '9/1'], [7], 'lexical'),
                           (['12/1', '14/1'], [15], 'lexical')],
                          [(['5/1'], [3], 'lexical'), (['9/1'], [7], 'lexical'), (['14/1'], [15], 'lexical')],
                          {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/125': ({13: 'your', 14: 'testimonies'},
                          [(['9/1', '11/1'], [13], 'lexical')],
                          [(['11/1'], [13], 'lexical')],
                          {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/126': ({12: 'your', 13: 'law'},
                          [(['7/1', '9/1'], [12], 'lexical')],
                          [(['9/1'], [12], 'lexical')],
                          {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/127': ({4: 'your', 5: 'commandments'},
                          [(['4/1', '6/1'], [4], 'lexical')],
                          [(['6/1'], [4], 'lexical')],
                          {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/128': ({10: 'your', 11: 'commandments'},
                          [(['5/1', '7/1'], [10], 'lexical')],
                          [(['7/1'], [10], 'lexical')],
                          {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/129': ({1: 'Your', 2: 'testimonies', 7: 'my', 8: 'soul'},
                          [(['2/1', '4/1'], [1], 'lexical'), (['9/1', '11/1'], [7], 'lexical')],
                          [(['4/1'], [1], 'lexical'), (['11/1'], [7], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/31': ({3: 'my', 4: 'mouth', 15: 'your', 16: 'commandments'},
                         [(['1/1', '3/1'], [3], 'lexical'), (['9/1', '11/1'], [15], 'lexical')],
                         [(['3/1'], [3], 'lexical'), (['11/1'], [15], 'lexical')],
                         {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/33': ({2: 'my', 3: 'steps', 6: 'your', 7: 'utterance'},
                         [(['1/1', '3/1'], [2], 'lexical'), (['6/1', '8/1'], [6], 'lexical')],
                         [(['3/1'], [2], 'lexical'), (['8/1'], [6], 'lexical')],
                         {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/118/134': ({12: 'your', 13: 'commandments'},
                          [(['8/1', '10/1'], [12], 'lexical')],
                          [(['10/1'], [12], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/135': ({2: 'your', 3: 'face', 6: 'your', 7: 'servant', 11: 'your', 12: 'ordinances'},
                          [(['1/1', '3/1'], [2], 'lexical'),
                           (['6/1', '8/1'], [6], 'lexical'),
                           (['12/1', '14/1'], [11], 'lexical')],
                          [(['3/1'], [2], 'lexical'), (['8/1'], [6], 'lexical'), (['14/1'], [11], 'lexical')],
                          {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/136': ({1: 'My', 2: 'eyes', 14: 'your', 15: 'law'},
                          [(['4/1', '6/1'], [1], 'lexical'), (['10/1', '12/1'], [14], 'lexical')],
                          [(['6/1'], [1], 'lexical'), (['12/1'], [14], 'lexical')],
                          {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/137': ({8: 'your', 9: 'judgment'},
                          [(['6/1', '8/1'], [8], 'lexical')],
                          [(['8/1'], [8], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/138': ({3: 'your', 4: 'testimonies'},
                          [(['3/1', '5/1'], [3], 'lexical')],
                          [(['5/1'], [3], 'lexical')],
                          {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/140': ({1: 'Your', 2: 'utterance', 10: 'your', 11: 'servant'},
                          [(['2/1', '4/1'], [1], 'lexical'), (['7/1', '9/1'], [10], 'lexical')],
                          [(['4/1'], [1], 'lexical'), (['9/1'], [10], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/141': ({11: 'your', 12: 'ordinances'},
                          [(['6/1', '8/1'], [11], 'lexical')],
                          [(['8/1'], [11], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/142': ({1: 'Your', 2: 'righteousness', 8: 'your', 9: 'word'},
                          [(['1/1', '3/1'], [1], 'lexical'), (['9/1', '11/1'], [8], 'lexical')],
                          [(['3/1'], [1], 'lexical'), (['11/1'], [8], 'lexical')],
                          {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/143': ({7: 'your', 8: 'commandments'},
                          [(['6/1', '8/1'], [7], 'lexical')],
                          [(['8/1'], [7], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/144': ({1: 'Your', 2: 'testimonies'},
                          [(['2/1', '4/1'], [1], 'lexical')],
                          [(['4/1'], [1], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/146': ({13: 'your', 14: 'testimonies'},
                          [(['7/1', '9/1'], [13], 'lexical')],
                          [(['9/1'], [13], 'lexical')],
                          {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/147': ({17: 'your', 18: 'words'},
                          [(['8/1', '10/1'], [17], 'lexical')],
                          [(['10/1'], [17], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/148': ({1: 'My', 2: 'eyes', 15: 'your', 16: 'utterances'},
                          [(['2/1', '4/1'], [1], 'lexical'), (['10/1', '12/1'], [15], 'lexical')],
                          [(['4/1'], [1], 'lexical'), (['12/1'], [15], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/149': ({9: 'your', 10: 'utterance', 14: 'your', 15: 'judgment'},
                          [(['7/1', '9/1'], [9], 'lexical'), (['11/1', '13/1'], [14], 'lexical')],
                          [(['9/1'], [9], 'lexical'), (['13/1'], [14], 'lexical')],
                          {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/150': ({15: 'your', 16: 'law'},
                          [(['8/1', '10/1'], [15], 'lexical')],
                          [(['10/1'], [15], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/151': ({9: 'your', 10: 'ways'},
                          [(['6/1', '8/1'], [9], 'lexical')],
                          [(['8/1'], [9], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/153': ({2: 'my', 3: 'humiliation', 13: 'your', 14: 'law'},
                          [(['2/1', '4/1'], [2], 'lexical'), (['9/1', '11/1'], [13], 'lexical')],
                          [(['4/1'], [2], 'lexical'), (['11/1'], [13], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/154': ({10: 'your', 11: 'word'},
                          [(['8/1', '10/1'], [10], 'lexical')],
                          [(['10/1'], [10], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/155': ({14: 'your', 15: 'ordinances'},
                          [(['7/1', '9/1'], [14], 'lexical')],
                          [(['9/1'], [14], 'lexical')],
                          {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/156': ({11: 'your', 12: 'judgments'},
                          [(['8/1', '10/1'], [11], 'lexical')],
                          [(['10/1'], [11], 'lexical')],
                          {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/158': ({15: 'your', 16: 'utterances'},
                          [(['5/1', '7/1'], [15], 'lexical')],
                          [(['7/1'], [15], 'lexical')],
                          {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/159': ({5: 'your', 6: 'commandments', 11: 'your', 12: 'mercy'},
                          [(['3/1', '5/1'], [5], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                          [(['5/1'], [5], 'lexical'), (['11/1'], [11], 'lexical')],
                          {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/161': ({8: 'my', 9: 'heart', 14: 'your', 15: 'words'},
                          [(['11/1', '13/1'], [8], 'lexical'), (['7/1', '9/1'], [14], 'lexical')],
                          [(['13/1'], [8], 'lexical'), (['9/1'], [14], 'lexical')],
                          {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.',
                           '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/162': ({5: 'your', 6: 'utterances'},
                          [(['4/1', '6/1'], [5], 'lexical')],
                          [(['6/1'], [5], 'lexical')],
                          {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/165': ({8: 'your', 9: 'law'},
                          [(['5/1', '7/1'], [8], 'lexical')],
                          [(['7/1'], [8], 'lexical')],
                          {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/166': ({12: 'your', 13: 'commandments'},
                          [(['7/1', '9/1'], [12], 'lexical')],
                          [(['9/1'], [12], 'lexical')],
                          {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/167': ({2: 'my', 3: 'soul', 5: 'your', 6: 'testimonies'},
                          [(['3/1', '5/1'], [2], 'lexical'), (['6/1', '8/1'], [5], 'lexical')],
                          [(['5/1'], [2], 'lexical'), (['8/1'], [5], 'lexical')],
                          {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/168': ({3: 'your', 4: 'commandments', 6: 'your', 7: 'testimonies', 11: 'my', 12: 'ways'},
                          [(['2/1', '4/1'], [3], 'lexical'),
                           (['6/1', '8/1'], [6], 'lexical'),
                           (['11/1', '13/1'], [11], 'lexical')],
                          [(['4/1'], [3], 'lexical'), (['8/1'], [6], 'lexical'), (['13/1'], [11], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/169': ({2: 'my', 3: 'supplication', 16: 'your', 17: 'utterance'},
                          [(['3/1', '5/1'], [2], 'lexical'), (['11/1', '13/1'], [16], 'lexical')],
                          [(['5/1'], [2], 'lexical'), (['13/1'], [16], 'lexical')],
                          {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/170': ({2: 'my', 3: 'request', 10: 'your', 11: 'utterance'},
                          [(['2/1', '4/1'], [2], 'lexical'), (['8/1', '10/1'], [10], 'lexical')],
                          [(['4/1'], [2], 'lexical'), (['10/1'], [10], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/172': ({2: 'my', 3: 'tongue', 5: 'your', 6: 'utterance', 10: 'your', 11: 'commandments'},
                          [(['2/1', '4/1'], [2], 'lexical'),
                           (['5/1', '7/1'], [5], 'lexical'),
                           (['10/1', '12/1'], [10], 'lexical')],
                          [(['4/1'], [2], 'lexical'), (['7/1'], [5], 'lexical'), (['12/1'], [10], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'}),
 'lxx/swete/Ps/118/173': ({2: 'your', 3: 'hand', 13: 'your', 14: 'commandments'},
                          [(['2/1', '4/1'], [2], 'lexical'), (['8/1', '10/1'], [13], 'lexical')],
                          [(['4/1'], [2], 'lexical'), (['10/1'], [13], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/174': ({10: 'your', 11: 'law'},
                          [(['7/1', '9/1'], [10], 'lexical')],
                          [(['9/1'], [10], 'lexical')],
                          {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/175': ({1: 'My', 2: 'soul', 11: 'your', 12: 'judgments'},
                          [(['2/1', '4/1'], [1], 'lexical'), (['9/1', '11/1'], [11], 'lexical')],
                          [(['4/1'], [1], 'lexical'), (['11/1'], [11], 'lexical')],
                          {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/118/176': ({10: 'your', 11: 'servant', 18: 'your', 19: 'commandments'},
                          [(['6/1', '8/1'], [10], 'lexical'), (['10/1', '12/1'], [18], 'lexical')],
                          [(['8/1'], [10], 'lexical'), (['12/1'], [18], 'lexical')],
                          {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                           '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                   'separately rendered.'})})


OT_SCOPED_ARTICLES_AND_DATIVE.update({'lxx/swete/Ps/119/2': ({4: 'my', 5: 'soul'},
                        [(['3/1', '5/1'], [4], 'lexical')],
                        [(['5/1'], [4], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/119/6': ({1: 'My', 2: 'soul'},
                        [(['3/1', '5/1'], [1], 'lexical')],
                        [(['5/1'], [1], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/120/1': ({3: 'my', 4: 'eyes'},
                        [(['2/1', '4/1'], [3], 'lexical')],
                        [(['4/1'], [3], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/120/2': ({1: 'My', 2: 'help'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/120/3': ({4: 'your', 5: 'foot'},
                        [(['5/1', '7/1'], [4], 'lexical')],
                        [(['7/1'], [4], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/120/7': ({13: 'your', 14: 'soul'},
                        [(['8/1', '10/1'], [13], 'lexical')],
                        [(['10/1'], [13], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/121/2': ({1: 'Our', 2: 'feet'},
                        [(['3/1', '5/1'], [1], 'lexical')],
                        [(['5/1'], [1], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/121/7': ({8: 'your', 9: 'strength'},
                        [(['6/1', '8/1'], [8], 'lexical')],
                        [(['8/1'], [8], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/121/8': ({6: 'my', 7: 'brothers'},
                        [(['2/1', '4/1'], [6], 'lexical')],
                        [(['4/1'], [6], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/121/9': ({11: 'our', 12: 'God'},
                        [(['5/1', '7/1'], [11], 'lexical')],
                        [(['7/1'], [11], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/122/1': ({5: 'my', 6: 'eyes'},
                        [(['4/1', '6/1'], [5], 'lexical')],
                        [(['6/1'], [5], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/122/2': ({31: 'our', 32: 'eyes', 38: 'our', 39: 'God'},
                        [(['19/1', '21/1'], [31], 'lexical'), (['24/1', '26/1'], [38], 'lexical')],
                        [(['21/1'], [31], 'lexical'), (['26/1'], [38], 'lexical')],
                        {'19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '24/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/122/4': ({1: 'Our', 2: 'soul'},
                        [(['4/1', '6/1'], [1], 'lexical')],
                        [(['6/1'], [1], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/123/3': ({9: 'their', 10: 'fury'},
                        [(['9/1', '11/1'], [9], 'lexical')],
                        [(['11/1'], [9], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/123/4': ({9: 'our', 10: 'soul'},
                        [(['8/1', '10/1'], [9], 'lexical')],
                        [(['10/1'], [9], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/123/5': ({2: 'our', 3: 'soul'},
                        [(['3/1', '5/1'], [2], 'lexical')],
                        [(['5/1'], [2], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/123/7': ({1: 'Our', 2: 'soul'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/125/2': ({2: 'our', 3: 'mouth', 10: 'our', 11: 'tongue'},
                        [(['4/1', '6/1'], [2], 'lexical'), (['8/1', '10/1'], [10], 'lexical')],
                        [(['6/1'], [2], 'lexical'), (['10/1'], [10], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/125/4': ({6: 'our', 7: 'captives'},
                        [(['3/1', '5/1'], [6], 'lexical')],
                        [(['5/1'], [6], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/125/6': ({10: 'their', 11: 'seeds', 22: 'their', 23: 'sheaves'},
                        [(['6/1', '8/1'], [10], 'lexical'), (['15/1', '17/1'], [22], 'lexical')],
                        [(['8/1'], [10], 'lexical'), (['17/1'], [22], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/127/1': ({14: 'his', 15: 'ways'},
                        [(['10/1', '12/1'], [14], 'lexical')],
                        [(['12/1'], [14], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/127/3': ({1: 'Your', 2: 'wife', 16: 'your', 17: 'sons', 25: 'your', 26: 'table'},
                        [(['1/1', '3/1'], [1], 'lexical'),
                         (['12/1', '14/1'], [16], 'lexical'),
                         (['19/1', '21/1'], [25], 'lexical')],
                        [(['3/1'], [1], 'lexical'), (['14/1'], [16], 'lexical'), (['21/1'], [25], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/128/3': ({11: 'their', 12: 'lawlessness'},
                        [(['9/1', '11/1'], [11], 'lexical')],
                        [(['11/1'], [11], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/128/7': ({8: 'his', 9: 'hand', 20: 'his', 21: 'bosom'},
                        [(['4/1', '6/1'], [8], 'lexical'), (['10/1', '12/1'], [20], 'lexical')],
                        [(['6/1'], [8], 'lexical'), (['12/1'], [20], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/129/2': ({5: 'my', 6: 'voice', 9: 'your', 10: 'ears'},
                        [(['3/1', '5/1'], [5], 'lexical'), (['7/1', '9/1'], [9], 'lexical')],
                        [(['5/1'], [5], 'lexical'), (['9/1'], [9], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/129/5': ({6: 'my', 7: 'soul', 10: 'his', 11: 'law'},
                        [(['4/1', '6/1'], [6], 'lexical'), (['8/1', '10/1'], [10], 'lexical')],
                        [(['6/1'], [6], 'lexical'), (['10/1'], [10], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/129/6': ({1: 'My', 2: 'soul'},
                        [(['2/1', '4/1'], [1], 'lexical')],
                        [(['4/1'], [1], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/130/1': ({12: 'my', 13: 'eyes'},
                        [(['9/1', '11/1'], [12], 'lexical')],
                        [(['11/1'], [12], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/130/2': ({11: 'my', 12: 'soul', 18: 'its', 19: 'mother'},
                        [(['6/1', '8/1'], [11], 'lexical'), (['13/1', '15/1'], [18], 'lexical')],
                        [(['8/1'], [11], 'lexical'), (['15/1'], [18], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/131/7': ({5: 'his', 6: 'dwellings', 16: 'his', 17: 'feet'},
                        [(['3/1', '5/1'], [5], 'lexical'), (['12/1', '14/1'], [16], 'lexical')],
                        [(['5/1'], [5], 'lexical'), (['14/1'], [16], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/131/9': ({1: 'Your', 2: 'priests'},
                        [(['1/1', '3/1'], [1], 'lexical')],
                        [(['3/1'], [1], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/131/10': ({7: 'your', 8: 'servant'},
                         [(['3/1', '5/1'], [7], 'lexical')],
                         [(['5/1'], [7], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/131/11': ({30: 'your', 31: 'throne'},
                         [(['18/1', '20/1'], [30], 'lexical')],
                         [(['20/1'], [30], 'lexical')],
                         {'18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/131/12': ({2: 'your',
                          3: 'sons',
                          5: 'my',
                          6: 'covenant',
                          18: 'their',
                          19: 'sons',
                          24: 'your',
                          25: 'throne'},
                         [(['3/1', '5/1'], [2], 'lexical'),
                          (['6/1', '8/1'], [5], 'lexical'),
                          (['18/1', '20/1'], [18], 'lexical'),
                          (['25/1', '27/1'], [24], 'lexical')],
                         [(['5/1'], [2], 'lexical'),
                          (['8/1'], [5], 'lexical'),
                          (['20/1'], [18], 'lexical'),
                          (['27/1'], [24], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '18/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                          '25/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/131/15': ({5: 'her', 6: 'widow'},
                         [(['1/1', '3/1'], [5], 'lexical')],
                         [(['3/1'], [5], 'lexical')],
                         {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/131/18': ({10: 'my', 11: 'sanctity'},
                         [(['10/1', '12/1'], [10], 'lexical')],
                         [(['12/1'], [10], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/134/5': ({11: 'our', 12: 'Lord'},
                        [(['7/1', '9/1'], [11], 'lexical')],
                        [(['9/1'], [11], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/134/12': ({4: 'their', 5: 'land'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/134/14': ({4: 'his', 5: 'people'},
                         [(['3/1', '5/1'], [4], 'lexical')],
                         [(['5/1'], [4], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/134/17': ({18: 'their', 19: 'mouths'},
                         [(['11/1', '13/1'], [18], 'lexical')],
                         [(['13/1'], [18], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/1': ({13: 'his', 14: 'mercy'},
                        [(['10/1', '12/1'], [13], 'lexical')],
                        [(['12/1'], [13], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/2': ({11: 'his', 12: 'mercy'},
                        [(['10/1', '12/1'], [11], 'lexical')],
                        [(['12/1'], [11], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/3': ({11: 'his', 12: 'mercy'},
                        [(['10/1', '12/1'], [11], 'lexical')],
                        [(['12/1'], [11], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/4': ({11: 'his', 12: 'mercy'},
                        [(['10/1', '12/1'], [11], 'lexical')],
                        [(['12/1'], [11], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/5': ({12: 'his', 13: 'mercy'},
                        [(['11/1', '13/1'], [12], 'lexical')],
                        [(['13/1'], [12], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/6': ({14: 'his', 15: 'mercy'},
                        [(['12/1', '14/1'], [14], 'lexical')],
                        [(['14/1'], [14], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/7': ({11: 'his', 12: 'mercy'},
                        [(['10/1', '12/1'], [11], 'lexical')],
                        [(['12/1'], [11], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/8': ({10: 'his', 11: 'mercy'},
                        [(['11/1', '13/1'], [10], 'lexical')],
                        [(['13/1'], [10], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/9': ({13: 'his', 14: 'mercy'},
                        [(['14/1', '16/1'], [13], 'lexical')],
                        [(['16/1'], [13], 'lexical')],
                        {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/10': ({12: 'his', 13: 'mercy'},
                         [(['12/1', '14/1'], [12], 'lexical')],
                         [(['14/1'], [12], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/11': ({11: 'his', 12: 'mercy'},
                         [(['11/1', '13/1'], [11], 'lexical')],
                         [(['13/1'], [11], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/12': ({12: 'his', 13: 'mercy'},
                         [(['12/1', '14/1'], [12], 'lexical')],
                         [(['14/1'], [12], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/13': ({13: 'his', 14: 'mercy'},
                         [(['12/1', '14/1'], [13], 'lexical')],
                         [(['14/1'], [13], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/14': ({10: 'his', 11: 'mercy'},
                         [(['12/1', '14/1'], [10], 'lexical')],
                         [(['14/1'], [10], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/15': ({7: 'his', 8: 'force', 15: 'his', 16: 'mercy'},
                         [(['5/1', '7/1'], [7], 'lexical'), (['15/1', '17/1'], [15], 'lexical')],
                         [(['7/1'], [7], 'lexical'), (['17/1'], [15], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/16': ({6: 'his', 7: 'people', 13: 'his', 14: 'mercy'},
                         [(['3/1', '5/1'], [6], 'lexical'), (['12/1', '14/1'], [13], 'lexical')],
                         [(['5/1'], [6], 'lexical'), (['14/1'], [13], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/17': ({10: 'his', 11: 'mercy'},
                         [(['9/1', '11/1'], [10], 'lexical')],
                         [(['11/1'], [10], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/18': ({8: 'his', 9: 'mercy'},
                         [(['9/1', '11/1'], [8], 'lexical')],
                         [(['11/1'], [8], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/19': ({9: 'his', 10: 'mercy'},
                         [(['10/1', '12/1'], [9], 'lexical')],
                         [(['12/1'], [9], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/20': ({9: 'his', 10: 'mercy'},
                         [(['11/1', '13/1'], [9], 'lexical')],
                         [(['13/1'], [9], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/21': ({4: 'their', 5: 'land', 11: 'his', 12: 'mercy'},
                         [(['3/1', '5/1'], [4], 'lexical'), (['11/1', '13/1'], [11], 'lexical')],
                         [(['5/1'], [4], 'lexical'), (['13/1'], [11], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/22': ({10: 'his', 11: 'mercy'},
                         [(['9/1', '11/1'], [10], 'lexical')],
                         [(['11/1'], [10], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/135/24': ({13: 'his', 14: 'mercy'},
                         [(['12/1', '14/1'], [13], 'lexical')],
                         [(['14/1'], [13], 'lexical')],
                         {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/25': ({11: 'his', 12: 'mercy'},
                         [(['10/1', '12/1'], [11], 'lexical')],
                         [(['12/1'], [11], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/135/26': ({10: 'his', 11: 'mercy'},
                         [(['10/1', '12/1'], [10], 'lexical')],
                         [(['12/1'], [10], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/136/6': ({2: 'my', 3: 'tongue'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/137/2': ({18: 'your', 19: 'mercy', 21: 'your', 22: 'truth'},
                        [(['12/1', '14/1'], [18], 'lexical'), (['16/1', '18/1'], [21], 'lexical')],
                        [(['14/1'], [18], 'lexical'), (['18/1'], [21], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/137/8': ({12: 'your', 13: 'mercy'},
                        [(['6/1', '8/1'], [12], 'lexical')],
                        [(['8/1'], [12], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/138/2': ({3: 'my', 4: 'sitting'},
                        [(['3/1', '5/1'], [3], 'lexical')],
                        [(['5/1'], [3], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/138/3': ({3: 'my', 4: 'path', 14: 'my', 15: 'ways'},
                        [(['1/1', '3/1'], [3], 'lexical'), (['11/1', '13/1'], [14], 'lexical')],
                        [(['3/1'], [3], 'lexical'), (['13/1'], [14], 'lexical')],
                        {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/138/5': ({16: 'your', 17: 'hand'},
                        [(['13/1', '15/1'], [16], 'lexical')],
                        [(['15/1'], [16], 'lexical')],
                        {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/138/9': ({5: 'my', 6: 'wings'},
                        [(['3/1', '5/1'], [5], 'lexical')],
                        [(['5/1'], [5], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/138/10': ({4: 'your', 5: 'hand'},
                         [(['4/1', '6/1'], [4], 'lexical')],
                         [(['6/1'], [4], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/138/13': ({4: 'my', 5: 'kidneys'},
                         [(['4/1', '6/1'], [4], 'lexical')],
                         [(['6/1'], [4], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/138/14': ({18: 'your', 19: 'works', 24: 'my', 25: 'soul'},
                         [(['7/1', '9/1'], [18], 'lexical'), (['11/1', '13/1'], [24], 'lexical')],
                         [(['9/1'], [18], 'lexical'), (['13/1'], [24], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/138/15': ({16: 'my', 17: 'substance'},
                         [(['13/1', '15/1'], [16], 'lexical')],
                         [(['15/1'], [16], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/138/16': ({1: 'My', 2: 'eyes', 10: 'your', 11: 'book'},
                         [(['5/1', '7/1'], [1], 'lexical'), (['10/1', '12/1'], [10], 'lexical')],
                         [(['7/1'], [1], 'lexical'), (['12/1'], [10], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/138/17': ({6: 'your', 7: 'friends', 14: 'their', 15: 'beginnings'},
                         [(['5/1', '7/1'], [6], 'lexical'), (['12/1', '14/1'], [14], 'lexical')],
                         [(['7/1'], [6], 'lexical'), (['14/1'], [14], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/138/20': ({12: 'your', 13: 'cities'},
                         [(['8/1', '10/1'], [12], 'lexical')],
                         [(['10/1'], [12], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/138/23': ({8: 'my', 9: 'heart', 15: 'my', 16: 'paths'},
                         [(['7/1', '9/1'], [8], 'lexical'), (['14/1', '16/1'], [15], 'lexical')],
                         [(['9/1'], [8], 'lexical'), (['16/1'], [15], 'lexical')],
                         {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/139/5': ({23: 'my', 24: 'steps'},
                        [(['15/1', '17/1'], [23], 'lexical')],
                        [(['17/1'], [23], 'lexical')],
                        {'15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/139/8': ({14: 'my', 15: 'head'},
                        [(['9/1', '11/1'], [14], 'lexical')],
                        [(['11/1'], [14], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/139/9': ({11: 'my', 12: 'desire'},
                        [(['6/1', '8/1'], [11], 'lexical')],
                        [(['8/1'], [11], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/139/14': ({17: 'your', 18: 'presence'},
                         [(['11/1', '13/1'], [17], 'lexical')],
                         [(['13/1'], [17], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/140/2': ({2: 'my', 3: 'prayer'},
                        [(['2/1', '4/1'], [2], 'lexical')],
                        [(['4/1'], [2], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/140/4': ({5: 'my', 6: 'heart'},
                        [(['3/1', '5/1'], [5], 'lexical')],
                        [(['5/1'], [5], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/140/7': ({13: 'our', 14: 'bones'},
                        [(['9/1', '11/1'], [13], 'lexical')],
                        [(['11/1'], [13], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/140/8': ({2: 'my', 3: 'eyes', 21: 'my', 22: 'life'},
                        [(['6/1', '8/1'], [2], 'lexical'), (['14/1', '16/1'], [21], 'lexical')],
                        [(['8/1'], [2], 'lexical'), (['16/1'], [21], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/141/3': ({5: 'my', 6: 'plea'},
                        [(['4/1', '6/1'], [5], 'lexical')],
                        [(['6/1'], [5], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/141/4': ({11: 'my', 12: 'paths'},
                        [(['12/1', '14/1'], [11], 'lexical')],
                        [(['14/1'], [11], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/141/6': ({14: 'my', 15: 'hope'},
                        [(['9/1', '11/1'], [14], 'lexical')],
                        [(['11/1'], [14], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/141/7': ({3: 'my', 4: 'plea'},
                        [(['3/1', '5/1'], [3], 'lexical')],
                        [(['5/1'], [3], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/142/1': ({10: 'my', 11: 'plea', 14: 'your', 15: 'truth', 20: 'your', 21: 'righteousness'},
                        [(['7/1', '9/1'], [10], 'lexical'),
                         (['11/1', '13/1'], [14], 'lexical'),
                         (['17/1', '19/1'], [20], 'lexical')],
                        [(['9/1'], [10], 'lexical'), (['13/1'], [14], 'lexical'), (['19/1'], [20], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                         '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/142/2': ({8: 'your', 9: 'servant'},
                        [(['7/1', '9/1'], [8], 'lexical')],
                        [(['9/1'], [8], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/142/3': ({3: 'my', 4: 'life'},
                        [(['5/1', '7/1'], [3], 'lexical')],
                        [(['7/1'], [3], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/142/4': ({9: 'my', 10: 'heart'},
                        [(['11/1', '13/1'], [9], 'lexical')],
                        [(['13/1'], [9], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/142/5': ({10: 'your', 11: 'works'},
                        [(['8/1', '10/1'], [10], 'lexical')],
                        [(['10/1'], [10], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/142/6': ({4: 'my', 5: 'hands', 9: 'my', 10: 'soul'},
                        [(['2/1', '4/1'], [4], 'lexical'), (['7/1', '9/1'], [9], 'lexical')],
                        [(['4/1'], [4], 'lexical'), (['9/1'], [9], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/142/7': ({16: 'your', 17: 'face'},
                        [(['11/1', '13/1'], [16], 'lexical')],
                        [(['13/1'], [16], 'lexical')],
                        {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/142/8': ({34: 'my', 35: 'soul'},
                        [(['24/1', '26/1'], [34], 'lexical')],
                        [(['26/1'], [34], 'lexical')],
                        {'24/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/142/9': ({4: 'my', 5: 'enemies'},
                        [(['4/1', '6/1'], [4], 'lexical')],
                        [(['6/1'], [4], 'lexical')],
                        {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/142/10': ({5: 'your', 6: 'will'},
                         [(['5/1', '7/1'], [5], 'lexical')],
                         [(['7/1'], [5], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/142/11': ({17: 'your', 18: 'righteousness', 22: 'my', 23: 'life'},
                         [(['9/1', '11/1'], [17], 'lexical'), (['15/1', '17/1'], [22], 'lexical')],
                         [(['11/1'], [17], 'lexical'), (['17/1'], [22], 'lexical')],
                         {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/142/12': ({3: 'your', 4: 'mercy', 18: 'my', 19: 'life'},
                         [(['3/1', '5/1'], [3], 'lexical'), (['15/1', '17/1'], [18], 'lexical')],
                         [(['5/1'], [3], 'lexical'), (['17/1'], [18], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '15/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/143/1': ({6: 'my', 7: 'God', 11: 'my', 12: 'hands', 17: 'my', 18: 'fingers'},
                        [(['3/1', '5/1'], [6], 'lexical'),
                         (['8/1', '10/1'], [11], 'lexical'),
                         (['13/1', '15/1'], [17], 'lexical')],
                        [(['5/1'], [6], 'lexical'), (['10/1'], [11], 'lexical'), (['15/1'], [17], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/143/2': ({24: 'my', 25: 'people'},
                        [(['19/1', '21/1'], [24], 'lexical')],
                        [(['21/1'], [24], 'lexical')],
                        {'19/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/143/6': ({11: 'your', 12: 'arrows'},
                        [(['7/1', '9/1'], [11], 'lexical')],
                        [(['9/1'], [11], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/143/7': ({3: 'your', 4: 'hand'},
                        [(['2/1', '4/1'], [3], 'lexical')],
                        [(['4/1'], [3], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/143/10': ({18: 'his', 19: 'servant'},
                         [(['10/1', '12/1'], [18], 'lexical')],
                         [(['12/1'], [18], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/143/12': ({9: 'their', 10: 'youth', 12: 'their', 13: 'daughters'},
                         [(['8/1', '10/1'], [9], 'lexical'), (['11/1', '13/1'], [12], 'lexical')],
                         [(['10/1'], [9], 'lexical'), (['13/1'], [12], 'lexical')],
                         {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/143/13': ({1: 'Their', 2: 'storehouses', 13: 'their', 14: 'sheep', 21: 'their', 22: 'outlets'},
                         [(['1/1', '3/1'], [1], 'lexical'),
                          (['10/1', '12/1'], [13], 'lexical'),
                          (['16/1', '18/1'], [21], 'lexical')],
                         [(['3/1'], [1], 'lexical'), (['12/1'], [13], 'lexical'), (['18/1'], [21], 'lexical')],
                         {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.',
                          '16/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/143/14': ({20: 'their', 21: 'farmsteads'},
                         [(['14/1', '16/1'], [20], 'lexical')],
                         [(['16/1'], [20], 'lexical')],
                         {'14/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/144/1': ({6: 'my', 7: 'God', 9: 'my', 10: 'king'},
                        [(['3/1', '5/1'], [6], 'lexical'), (['6/1', '8/1'], [9], 'lexical')],
                        [(['5/1'], [6], 'lexical'), (['8/1'], [9], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/144/4': ({6: 'your', 7: 'works', 13: 'your', 14: 'power'},
                        [(['5/1', '7/1'], [6], 'lexical'), (['9/1', '11/1'], [13], 'lexical')],
                        [(['7/1'], [6], 'lexical'), (['11/1'], [13], 'lexical')],
                        {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/144/6': ({17: 'your', 18: 'greatness'},
                        [(['9/1', '11/1'], [17], 'lexical')],
                        [(['11/1'], [17], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/144/9': ({13: 'his', 14: 'compassions', 18: 'his', 19: 'works'},
                        [(['6/1', '8/1'], [13], 'lexical'), (['11/1', '13/1'], [18], 'lexical')],
                        [(['8/1'], [13], 'lexical'), (['13/1'], [18], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/144/10': ({3: 'your', 4: 'works'},
                         [(['5/1', '7/1'], [3], 'lexical')],
                         [(['7/1'], [3], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/144/13': ({1: 'Your', 2: 'kingdom'},
                         [(['1/1', '3/1'], [1], 'lexical')],
                         [(['3/1'], [1], 'lexical')],
                         {'1/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/144/14': ({12: 'his', 13: 'works'},
                         [(['11/1', '13/1'], [12], 'lexical')],
                         [(['13/1'], [12], 'lexical')],
                         {'11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/144/15': ({12: 'their', 13: 'food'},
                         [(['10/1', '12/1'], [12], 'lexical')],
                         [(['12/1'], [12], 'lexical')],
                         {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/144/16': ({3: 'your', 4: 'hands'},
                         [(['3/1', '5/1'], [3], 'lexical')],
                         [(['5/1'], [3], 'lexical')],
                         {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/144/17': ({7: 'his', 8: 'ways', 13: 'his', 14: 'works'},
                         [(['5/1', '7/1'], [7], 'lexical'), (['12/1', '14/1'], [13], 'lexical')],
                         [(['7/1'], [7], 'lexical'), (['14/1'], [13], 'lexical')],
                         {'5/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.',
                          '12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/144/21': ({1: 'My', 2: 'mouth'},
                         [(['4/1', '6/1'], [1], 'lexical')],
                         [(['6/1'], [1], 'lexical')],
                         {'4/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/145/1': ({5: 'my', 6: 'soul'},
                        [(['2/1', '4/1'], [5], 'lexical')],
                        [(['4/1'], [5], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/145/4': ({12: 'his', 13: 'earth', 19: 'their', 20: 'plans'},
                        [(['8/1', '10/1'], [12], 'lexical'), (['17/1', '19/1'], [19], 'lexical')],
                        [(['10/1'], [12], 'lexical'), (['19/1'], [19], 'lexical')],
                        {'8/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '17/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/145/5': ({19: 'his', 20: 'God'},
                        [(['12/1', '14/1'], [19], 'lexical')],
                        [(['14/1'], [19], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/145/10': ({7: 'your', 8: 'God'},
                         [(['6/1', '8/1'], [7], 'lexical')],
                         [(['8/1'], [7], 'lexical')],
                         {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/146/3': ({11: 'their', 12: 'fractures'},
                        [(['9/1', '11/1'], [11], 'lexical')],
                        [(['11/1'], [11], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/146/5': ({1: 'Our', 2: 'Lord', 6: 'his', 7: 'strength'},
                        [(['2/1', '4/1'], [1], 'lexical'), (['7/1', '9/1'], [6], 'lexical')],
                        [(['4/1'], [1], 'lexical'), (['9/1'], [6], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/146/11': ({16: 'his', 17: 'mercy'},
                         [(['13/1', '15/1'], [16], 'lexical')],
                         [(['15/1'], [16], 'lexical')],
                         {'13/1': 'The noun is determined by the English possessive; the Greek article is not '
                                  'separately rendered.'}),
 'lxx/swete/Ps/147/1': ({8: 'your', 9: 'God'},
                        [(['6/1', '8/1'], [8], 'lexical')],
                        [(['8/1'], [8], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/147/2': ({12: 'your', 13: 'sons'},
                        [(['9/1', '11/1'], [12], 'lexical')],
                        [(['11/1'], [12], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/147/3': ({3: 'your', 4: 'borders'},
                        [(['3/1', '5/1'], [3], 'lexical')],
                        [(['5/1'], [3], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/147/4': ({3: 'his', 4: 'utterance', 10: 'his', 11: 'word'},
                        [(['3/1', '5/1'], [3], 'lexical'), (['11/1', '13/1'], [10], 'lexical')],
                        [(['5/1'], [3], 'lexical'), (['13/1'], [10], 'lexical')],
                        {'3/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.',
                         '11/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/147/7': ({4: 'his', 5: 'word'},
                        [(['2/1', '4/1'], [4], 'lexical')],
                        [(['4/1'], [4], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/147/8': ({3: 'his', 4: 'word'},
                        [(['2/1', '4/1'], [3], 'lexical')],
                        [(['4/1'], [3], 'lexical')],
                        {'2/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/147/9': ({16: 'his', 17: 'judgments'},
                        [(['7/1', '9/1'], [16], 'lexical')],
                        [(['9/1'], [16], 'lexical')],
                        {'7/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/148/2': ({12: 'his', 13: 'powers'},
                        [(['10/1', '12/1'], [12], 'lexical')],
                        [(['12/1'], [12], 'lexical')],
                        {'10/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'}),
 'lxx/swete/Ps/148/8': ({15: 'his', 16: 'word'},
                        [(['9/1', '11/1'], [15], 'lexical')],
                        [(['11/1'], [15], 'lexical')],
                        {'9/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/149/1': ({9: 'his', 10: 'praise'},
                        [(['6/1', '8/1'], [9], 'lexical')],
                        [(['8/1'], [9], 'lexical')],
                        {'6/1': 'The noun is determined by the English possessive; the Greek article is not '
                                'separately rendered.'}),
 'lxx/swete/Ps/149/6': ({15: 'their', 16: 'hands'},
                        [(['12/1', '14/1'], [15], 'lexical')],
                        [(['14/1'], [15], 'lexical')],
                        {'12/1': 'The noun is determined by the English possessive; the Greek article is not '
                                 'separately rendered.'})})


OT_DIRECT_STACKS={
 'lxx/swete/Deut/2/37':({18: ('of', None)}, [([], [16, 17], 'supplied'), (['10/1'], [18, 19, 20], 'lexical')], [([], [17], 'supplied'), (['10/1'], [16, 19, 20], 'lexical')], {}, 'lands of the of wadi of Iabok', 'lands of the wadi of Iabok'),
 'lxx/swete/2Kgs/23/10':({12: ('of', None)}, [([], [10, 11], 'supplied'), (['7/1'], [12, 13], 'lexical')], [([], [11], 'supplied'), (['7/1'], [10, 13], 'lexical')], {}, 'valley of the of son of Hennom', 'valley of the son of Hennom'),
 'mt/wlc/Prov/11/29':({18: ('a', None)}, [(['2059X/2'], [18, 19, 20], 'lexical')], [(['2059X/2'], [19, 20], 'lexical')], {}, 'servant to the a person wise of heart', 'servant to the person wise of heart'),
 'lxx/swete/Exod/12/42':({30: ('for', None)}, [(['18/1'], [30, 31], 'lexical')], [(['18/1'], [31], 'lexical')], {}, 'for the Lord for for all the sons', 'for the Lord for all the sons'),
 'lxx/swete/Num/5/14':({11:('the',None)},[(['7/1'],[11],'grammatical')],[],{'7/1':'The noun is determined by the English possessive; the Greek article is not separately rendered.'},'his the wife…','his wife…'),
 'lxx/swete/1Kgs/22/53':({35:('the','of'),36:('house','the'),37:('of','house')},[([],[35],'supplied'),(['26/1'],[36,37],'lexical')],[([],[36],'supplied'),(['26/1'],[35,37],'lexical')],{},'sins the house of of Ieroboam','sins of the house of Ieroboam'),
 'lxx/swete/2Chr/33/2':({24:('of',None),28:('of',None)},[(['18/1'],[24,25],'lexical'),(['20/1'],[28,29],'lexical')],[(['18/1'],[25],'grammatical'),(['20/1'],[29],'lexical')],{},'from before of the sons of of Israel','from before the sons of Israel'),
 'mt/wlc/Ps/35/16':({5:('a',None)},[([],[4,5],'supplied')],[([],[4],'supplied')],{},'for a a cake','for a cake'),
 'lxx/swete/Ezek/44/3':({33:('the',None)},[(['22/1'],[33],'grammatical')],[],{'22/1':'The noun is determined by the English possessive; the Greek article is not separately rendered.'},'along the its way','along its way')
}
def correct_direct_stack(v,plan):
 edits,old,new,suppressed,before,after=plan
 require(v['layers']['direct']['text'].count(before)==1, (v['id'],before))
 for ss,ts,rel in old:v['edges'].remove(exact_edge(v,'direct',ss,ts,rel))
 for ss,ts,rel in new:v['edges'].append(edge(v,'direct',ss,ts,rel))
 for ss,reason in suppressed.items():
  rows=[x for x in v['accounting'] if x['id']==v['id']+'/src/'+ss and x['layer']=='direct']
  row,=rows;require(row['status']=='linked',row)
  row.update(status='omitted',reason=reason)
 change(v,'direct',edits)
 require(v['layers']['direct']['text'].count(after)==1, (v['id'],after))
 validate_ot(v)


def correct_mt_2kgs_10_6(v):
 r='mt/wlc/2Kgs/10/6'
 assert v['id']==r
 sid=lambda c:r+'/src/'+c
 tok=lambda n:tid(v,'direct',n)
 source_slots=sources(v)
 for key,word in [('12cUQ/1','רָאשֵׁי֙'),('124xN/1','אַנְשֵׁ֣י'),('12rXs/1','בְנֵֽי'),('12M3R/1','אֲדֹנֵי'),('12M3R/2','כֶ֔ם')]:
  assert source_slots[sid(key)]['surface']==word
 layer=v['layers']['direct']
 tokens=layer['tokens']
 at=next(i for i,t in enumerate(tokens) if t['id']==tok(29))
 part=tokens[at:at+8]
 assert [t['id'] for t in part]==[tok(n) for n in range(29,37)]
 start,end=part[0]['start'],part[-1]['end']
 assert layer['text'][start:end]=='heads of of the sons of your lord'
 # Retain identifiers on every existing word; use new, unused IDs for supplied
 # article and display punctuation. Parentheses signal the contextual apposition.
 new_ids=list(range(max(int(t['id'].rsplit('/',1)[-1]) for t in tokens)+1,max(int(t['id'].rsplit('/',1)[-1]) for t in tokens)+4))
 article,left,right=new_ids
 layout=[(29,'heads',''),(30,'of',' '),(article,'the',' '),(31,'men',' '),(left,'(',' '),
         (32,'the',''),(33,'sons',' '),(34,'of',' '),(35,'your',' '),(36,'lord',' '),(right,')','')]
 pool={int(t['id'].rsplit('/',1)[-1]):t for t in part}
 expected={29:'heads',30:'of',31:'of',32:'the',33:'sons',34:'of',35:'your',36:'lord'}
 assert {i:t['surface'] for i,t in pool.items()}==expected
 cursor=start; replacing=[]; phrase=''
 for i,word,gap in layout:
  cursor+=len(gap)
  row=pool.get(i,dict(id=tok(i),kind=next(t['kind'] for t in tokens if t['id']==tok(26) and t['surface']==',') if i in (left,right) else part[0]['kind']))
  row.update(surface=word,start=cursor,end=cursor+len(word))
  cursor=row['end'];replacing.append(row);phrase+=gap+word
 assert phrase=='heads of the men (the sons of your lord)'
 delta=cursor-end
 for row in tokens[at+8:]:
  row['start']+=delta;row['end']+=delta
 layer['text']=layer['text'][:start]+phrase+layer['text'][end:]
 layer['tokens'][at:at+8]=replacing
 old=exact_edge(v,'direct',['124xN/1','12rXs/1'],[31,32,33,34])
 v['edges'].remove(old)
 v['edges'] += [edge(v,'direct',['124xN/1'],[31]),
                edge(v,'direct',['12rXs/1'],[33,34]),
                dict(edge(v,'direct',[],[article,32],'supplied'),reason='English definiteness in the explanatory apposition; the Hebrew has no separate article here.')]
 validate_ot(v)


CASES={
 'mt/wlc/2Kgs/10/6',
 *OT_DIRECT_STACKS,
 *OT_SCOPED_ARTICLES_AND_DATIVE,
 'mt/wlc/Ps/45/18',
 *OT_RECIPROCAL_EDGES,
 *OT_COMPOUND_NUMBER_LINKS,
 *OT_PARTIAL_FINITE_VERBS,
 'lxx/swete/Job/31/18',
 *SWETE_SUBJECT_FIXES,*OT_SPLITS,*OT_MULTIPLE_CLAUSES,*OT_RESTORED_NOUN_EDGES,
 'mt/wlc/Deut/4/42','mt/wlc/Gen/26/18',
 'mt/wlc/Lev/22/4',
 'mt/wlc/Josh/24/31','mt/wlc/Neh/7/69','lxx/swete/Neh/20/33','lxx/swete/Exod/23/13',
 'lxx/swete/2Chr/28/25','lxx/swete/Job/6/10','lxx/swete/Mal/2/14','lxx/swete/Isa/40/10','mt/wlc/1Sam/20/25',
 'mt/wlc/Isa/47/1','mt/wlc/Isa/47/5',
 'mt/wlc/Ezek/11/20','lxx/swete/Ezek/11/20','mt/wlc/Dan/4/14','mt/wlc/Dan/4/31',
 'mt/wlc/2Chr/32/26','lxx/swete/1Chr/12/40',
 *MORE_LINKS,*NOUN_EDGE_ADDITIONS,*RANGE_OCCURRENCES,
 'lxx/swete/Num/26/65',
 'lxx/swete/Exod/36/38','lxx/swete/Num/13/21','lxx/swete/2Kgs/2/11','lxx/swete/Isa/36/6',
 'mt/wlc/Isa/36/6','mt/wlc/Ezek/20/9','mt/wlc/Ezek/36/7',
}

def confirmed(v):
    ref=v['id']
    if ref=='mt/wlc/2Kgs/10/6':
        correct_mt_2kgs_10_6(v)
        return
    if ref in OT_DIRECT_STACKS:
        correct_direct_stack(v,OT_DIRECT_STACKS[ref])
        return
    if ref in SWETE_SUBJECT_FIXES:
        ss,surf,slots,old,new,note=SWETE_SUBJECT_FIXES[ref]
        cs=sources(v)
        require([cs[ref+'/src/'+i]['surface'] for i in ss]==surf,ref)
        for layer,slot in zip(('literal','direct'),slots,strict=True):
            exact_edge(v,layer,ss,list(range(slot,slot+3)))
            change(v,layer,{slot:(old,new)})
        require(note not in v['notes'],ref)
        v['notes'].append(note)
    elif ref=='lxx/swete/Job/31/18':
        words={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require([words[tid(v,'direct',n)] for n in (5,6,7,8,9,21)]==['I','was','bringing','them','up','them'],ref)
        e=exact_edge(v,'direct',['5/1'],[5,6,7,8,9])
        exact_edge(v,'direct',[],[21],'supplied')
        e['target_ids'].remove(tid(v,'direct',8))
        v['edges'].append(dict(edge(v,'direct',[],[8],'supplied'),reason='English object understood from context, not an overt source pronoun.'))
    elif ref in OT_COMPOUND_NUMBER_LINKS:
        ids,surfaces,slots,words,relation,new,omitted=OT_COMPOUND_NUMBER_LINKS[ref]
        cs=sources(v)
        require([cs[ref+'/src/'+i]['surface'] for i in ids]==surfaces,ref)
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        target_set={tid(v,'direct',n) for n in slots}
        require([tokens[tid(v,'direct',n)] for n in slots]==words,ref)
        old=exact_edge(v,'direct',ids,slots,relation)
        require(sum(bool(target_set.intersection(e['target_ids'])) for e in v['edges'] if e['target_layer']=='direct')==1,ref)
        require(set(ids)=={i for ii,_ in new for i in ii}|set(omitted),ref)
        require(set(slots)=={n for _,nn in new for n in nn},ref)
        v['edges'].remove(old)
        v['edges'].extend(edge(v,'direct',ii,nn,'lexical') for ii,nn in new)
        for sid in omitted:
            a,=[a for a in v['accounting'] if a['id']==ref+'/src/'+sid and a['layer']=='direct']
            require(a['status']=='linked',a)
            a.update(status='omitted',reason='Additive coordination is implicit in this English number; no separate conjunction is rendered.')
    elif ref in OT_SCOPED_ARTICLES_AND_DATIVE:
        words,old,new,omissions=OT_SCOPED_ARTICLES_AND_DATIVE[ref]
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require(all(tokens[tid(v,'direct',n)]==word for n,word in words.items()),ref)
        require({n for _,tt,_ in old for n in tt}=={n for _,tt,_ in new for n in tt},ref)
        require({s for ss,_,_ in old for s in ss}=={s for ss,_,_ in new for s in ss}|set(omissions),ref)
        previous=[exact_edge(v,'direct',ss,tt,kind) for ss,tt,kind in old]
        for e in previous:
            v['edges'].remove(e)
        for ss,tt,kind in new:
            e=edge(v,'direct',ss,tt,kind)
            if kind=='supplied':
                prior,=[x for x in previous if x['relation']=='supplied' and set(e['target_ids'])<=set(x['target_ids'])]
                e={**prior,**e}
            v['edges'].append(e)
        if ref=='lxx/swete/Ps/43/25':
            change(v,'direct',{12:('reported','and')})
            c=exact_edge(v,'direct',['11/1'],[12],'lexical')
            c['relation']='grammatical'
        if ref=='lxx/swete/Ps/105/5':
            noun=sources(v)[ref+'/src/21/1']
            require((noun['surface'],noun['lemma_id'],noun['morphology'])==
                    ('κληρονομίας','pilot-grc:κληρονομία','N.GEN.SG.F'),ref)
            exact_edge(v,'direct',['21/1'],[25],'lexical')
            change(v,'direct',{25:('Reeds','inheritance')})
        for sid,reason in omissions.items():
            a,=[a for a in v['accounting'] if a['id']==ref+'/src/'+sid and a['layer']=='direct']
            require(a['status']=='linked',a)
            a.update(status='omitted',reason=reason)
    elif ref=='mt/wlc/Ps/45/18':
        words={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require([words[tid(v,'direct',i)] for i in [20,21,22]]==['forever','and','ever'],ref)
        v['edges'].remove(exact_edge(v,'direct',['1945R/1','1945R/2','19SEN/1','19SEN/2'],[20,21,22]))
        v['edges'].extend((edge(v,'direct',['1945R/1','1945R/2'],[20]),
                           edge(v,'direct',['19SEN/1'],[21],'grammatical'),
                           edge(v,'direct',['19SEN/2'],[22])))
    elif ref in OT_RECIPROCAL_EDGES:
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        for n,prep,one,direction,noun,poss in OT_RECIPROCAL_EDGES[ref]:
            require([tokens[tid(v,'direct',q)] for q in range(n,n+3)]==[prep,'one','another'],ref)
            v['edges'].remove(exact_edge(v,'direct',[one,direction,noun,poss],list(range(n,n+3))))
            v['edges'].extend((
                edge(v,'direct',[direction],[n],'grammatical'),
                edge(v,'direct',[one],[n+1]),
                edge(v,'direct',[noun,poss],[n+2]),
            ))
    elif ref in OT_PARTIAL_FINITE_VERBS:
        words,old,new,omitted=OT_PARTIAL_FINITE_VERBS[ref]
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require(all(tokens[tid(v,'direct',n)]==word for n,word in words.items()),ref)
        require({n for _,tt,_ in old for n in tt}=={n for _,tt,_ in new for n in tt},ref)
        require({s for ss,_,_ in old for s in ss}=={s for ss,_,_ in new for s in ss}|({omitted} if omitted else set()),ref)
        for ss,tt,kind in old:
            v['edges'].remove(exact_edge(v,'direct',ss,tt,kind))
        v['edges'].extend(edge(v,'direct',ss,tt,kind) for ss,tt,kind in new)
        if ref=='mt/wlc/Deut/3/3':
            exact_edge(v,'literal',['05NH6/1'],[24])
            exact_edge(v,'literal',['05PP2/1'],[25,26])['target_ids']=[tid(v,'literal',26)]
            exact_edge(v,'literal',['05sgH/1'],[27])
            exact_edge(v,'literal',['05sgH/2'],[28])
            exact_edge(v,'literal',['057YZ/1'],[29,30])
            change(v,'literal',{24:('not','without'),25:('one',None),26:('remained','leaving')})
            note='The Hebrew uses “leaving,” as in the identical expression in Numbers 21:35. The direct wording conveys the same result: no one survived.'
            require(note not in v['notes'],ref)
            v['notes'].append(note)
        if omitted:
            a,=[a for a in v['accounting'] if a['id']==ref+'/src/'+omitted and a['layer']=='direct']
            require(a['status']=='linked',a)
            a.update(status='omitted',reason='English conveys the continuation with punctuation; no separate conjunction is rendered.')
    elif ref in OT_RESTORED_NOUN_EDGES:
        old, new, expected=OT_RESTORED_NOUN_EDGES[ref]
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require(all(tokens[tid(v,'direct',n)]==word for n,word in expected.items()),ref)
        require({s for ids,_,_ in old for s in ids}=={s for ids,_,_ in new for s in ids},ref)
        require({n for _,ids,_ in old for n in ids}=={n for _,ids,_ in new for n in ids},ref)
        for ss,tt,kind in old:
            v['edges'].remove(exact_edge(v,'direct',ss,tt,kind))
        v['edges'].extend(edge(v,'direct',ss,tt,kind) for ss,tt,kind in new)
        if ref=='mt/wlc/2Kgs/5/14':
            change(v,'direct',{29:('the','flesh')})
    elif ref=='mt/wlc/Lev/22/4':
        words={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require([words[tid(v,'direct',n)] for n in (9,10,11,12,19,20,21)]==['if','and','is','he','shall','not','eat'],ref)
        for ss,tt,kind in [([],[9],'supplied'), (['03Nkg/1'],[10],'grammatical'), (['03Nkg/2'],[12],'lexical'), (['03kUz/1','03Amk/1'],[19,20,21],'lexical')]:
            v['edges'].remove(exact_edge(v,'direct',ss,tt,kind))
        exact_edge(v,'direct',[],[11],'supplied')
        change(v,'direct',{9:('if','who'),10:('and',None),12:('he',None)})
        v['edges'].extend([edge(v,'direct',['03Nkg/1','03Nkg/2'],[9],'grammatical'),
                           edge(v,'direct',['03Amk/1'],[19,21]),
                           edge(v,'direct',['03kUz/1'],[20],'grammatical')])
    elif ref=='mt/wlc/Gen/26/18':
        words={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require([words[tid(v,'direct',n)] for n in (34,36,37,38,39)]==['called','by','the','same','names'],ref)
        exact_edge(v,'direct',['01xQQ/2'],[34])
        cmp=ref+'/src/01Gog/1'
        a=next(a for a in v['accounting'] if a['id']==cmp and a['layer']=='direct')
        require((a['status'],a['reason'],sources(v)[cmp]['morphology'])==('omitted','Comparison conveyed by the same','Rd'),(ref,a))
        for ss,tt,kind in [(['01wZ1/1'],[36],'lexical'),([],[37,38],'supplied'),(['01Gog/2'],[39],'lexical')]:
            v['edges'].remove(exact_edge(v,'direct',ss,tt,kind))
        v['edges'].extend([
            edge(v,'direct',[],[36],'supplied'),
            edge(v,'direct',['01Gog/1'],[37,38],'grammatical'),
            edge(v,'direct',['01wZ1/1','01Gog/2'],[39]),
        ])
        a.update(status='linked',reason=None)
    elif ref=='mt/wlc/Deut/4/42':
        prior=exact_edge(v,'direct',['05ToF/2','05R76/1','055TM/1','05cH4/1'],[11,12,13])
        obj=exact_edge(v,'direct',['05cH4/2'],[14])
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require([tokens[tid(v,'direct',n)] for n in (11,12,13,14)]==['did','not','hate','him'],ref)
        v['edges'].remove(prior)
        v['edges'].remove(obj)
        v['edges'].extend([
            edge(v,'direct',['05R76/1'],[12],'grammatical'),
            edge(v,'direct',['05ToF/2','055TM/1'],[11,13]),
            edge(v,'direct',['05cH4/1','05cH4/2'],[14],'grammatical'),
        ])
    elif ref in OT_MULTIPLE_CLAUSES:
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        for plan in OT_MULTIPLE_CLAUSES[ref]:
            src={ref+'/src/'+s for ids,_,_ in plan for s in ids}
            dst={tid(v,'direct',n) for _,ids,_ in plan for n in ids}
            matches=[e for e in v['edges'] if e['target_layer']=='direct' and e['relation']=='lexical'
                     and set(e['source_ids'])==src and set(e['target_ids'])==dst]
            require(len(matches)==1,(ref,src,dst))
            for _,targets,_ in plan:
                for n in targets:
                    require(tokens[tid(v,'direct',n)]==OT_SPLIT_EXPECTED[ref,n],(ref,n))
            v['edges'].remove(matches[0])
            v['edges'].extend(edge(v,'direct',ss,ns,kind) for ss,ns,kind in plan)
    elif ref in OT_SPLITS:
        plan=OT_SPLITS[ref]
        src={ref+'/src/'+i for ids,_,_ in plan for i in ids}
        dst={tid(v,'direct',i) for _,ids,_ in plan for i in ids}
        matches=[e for e in v['edges'] if e['target_layer']=='direct' and e['relation']=='lexical'
                 and set(e['source_ids'])==src and set(e['target_ids'])==dst]
        require(len(matches)==1,(ref,src,dst))
        tokens={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        for _,targets,_ in plan:
            for n in targets:
                if (ref,n) in OT_SPLIT_EXPECTED:
                    require(tokens[tid(v,'direct',n)]==OT_SPLIT_EXPECTED[ref,n],(ref,n))
        v['edges'].remove(matches[0])
        v['edges'].extend(edge(v,'direct',ids,n,kind) for ids,n,kind in plan)
        if ref=='mt/wlc/2Kgs/17/18':
            c=sources(v)[ref+'/src/128ey/2']
            require(c['surface']=='ו' and c['morphology']=='Sp3ms',c)
            exact_edge(v,'literal',['128ey/2'],[16])
            change(v,'literal',{16:('my','him')})
            change(v,'direct',{14:('my','his')})
    elif ref in RANGE_OCCURRENCES:
        start,male,limit,female=RANGE_OCCURRENCES[ref]
        v['edges'].remove(exact_edge(v,'direct',[start,male,limit,female],[1,2,3,4]))
        v['edges'].extend([edge(v,'direct',[male],[2]),edge(v,'direct',[female],[4]),
                           edge(v,'direct',[start,limit],[1,3],'grammatical')])
    elif ref=='lxx/swete/Num/26/65':
        v['edges'].remove(exact_edge(v,'direct',['11/1','12/1','15/1','16/1'],[19,20,21,22]))
        v['edges'].extend([edge(v,'direct',['11/1','15/1'],[19],'grammatical'),
                           edge(v,'direct',['15/1'],[20],'grammatical'),
                           edge(v,'direct',['16/1'],[21]),edge(v,'direct',['12/1'],[22])])
    elif ref in MORE_LINKS:
        move(v,*MORE_LINKS[ref])
    elif ref in NOUN_EDGE_ADDITIONS:
        source,old_src,old_targets,target=NOUN_EDGE_ADDITIONS[ref]
        old=exact_edge(v,'direct',old_src,old_targets)
        old['target_ids'].remove(tid(v,'direct',target))
        v['edges'].append(edge(v,'direct',[source],[target]))
    elif ref=='lxx/swete/Exod/36/38':
        exact_edge(v,'direct',['6/1'],[15])
        exact_edge(v,'direct',['10/1'],[13])['target_ids'].append(tid(v,'direct',15))
    elif ref=='lxx/swete/Num/13/21':
        move(v,['10/1'],[16],['9/1'],[15],15)
        a=next(a for a in v['accounting'] if a['id']==ref+'/src/9/1' and a['layer']=='direct')
        require(a['status']=='linked',a)
        a.update(status='omitted',reason='The alternative-question particle is conveyed by the English question construction, not a separate word.')
    elif ref=='lxx/swete/2Kgs/2/11':
        exact_edge(v,'direct',['4/1'],[6])
        exact_edge(v,'direct',['5/1'],[7])['target_ids'].insert(0,tid(v,'direct',6))
    elif ref=='mt/wlc/Josh/24/31':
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
    elif ref=='mt/wlc/Isa/36/6':
        obj=exact_edge(v,'direct',['23d6q/1','23DwY/1','23k8D/1','23k8D/2'],[10])
        obj['source_ids']=[ref+'/src/'+s for s in ['23k8D/1','23k8D/2']]
        for article,noun,target in [('23DwY/1','23DwY/2',11),('23d6q/1','23d6q/2',12)]:
            exact_edge(v,'direct',[noun],[target])
            v['edges'].append(edge(v,'direct',[article],[target],'grammatical'))
    elif ref=='mt/wlc/Ezek/20/9':
        v['edges'].remove(exact_edge(v,'direct',['26TuB/1','26MMi/1','26MMi/2','26MMi/3'],[24,25]))
        v['edges'].extend([edge(v,'direct',['26MMi/1','26MMi/2'],[24]),edge(v,'direct',['26TuB/1','26MMi/3'],[25],'grammatical')])
        words={t['id']:t['surface'] for t in v['layers']['direct']['tokens']}
        require([words[tid(v,'direct',n)] for n in (37,38,39)]==['in','their','sight'],ref)
        v['edges'].remove(exact_edge(v,'direct',['26Z42/1','26Z42/2'],[37],'grammatical'))
        v['edges'].remove(exact_edge(v,'direct',['26Z42/3'],[38,39]))
        v['edges'].extend([edge(v,'direct',['26Z42/1'],[37],'grammatical'),
                           edge(v,'direct',['26Z42/3'],[38],'grammatical'),
                           edge(v,'direct',['26Z42/2'],[39])])
    elif ref=='mt/wlc/Ezek/36/7':
        v['edges'].remove(exact_edge(v,'direct',['26Kud/1','26Kud/2','26cgf/1','26cgf/2'],[17,18]))
        v['edges'].extend([edge(v,'direct',['26cgf/1','26cgf/2'],[17]),edge(v,'direct',['26Kud/1','26Kud/2'],[18],'grammatical')])
    elif ref=='lxx/swete/Isa/36/6':
        demonstrative=exact_edge(v,'direct',['5/1','7/1','9/1','11/1'],[7])
        token_words={x['id']:x['surface'] for x in v['layers']['direct']['tokens']}
        require([token_words[tid(v,'direct',p)] for p in (7,8,9,10)]==['this','broken','reed','staff'],ref)
        demonstrative['source_ids']=[ref+'/src/11/1']
        for article,word,target in [('5/1','6/1',10),('7/1','8/1',9),('9/1','10/1',8)]:
            exact_edge(v,'direct',[word],[target])
            v['edges'].append(edge(v,'direct',[article],[target],'grammatical'))
    elif ref=='lxx/swete/Isa/40/10':
        v['edges'].remove(exact_edge(v,'direct',['2/1','3/1'],[3,4]))
        v['edges'] += [edge(v,'direct',['2/1'],[3]),edge(v,'direct',['3/1'],[4])]
    elif ref=='mt/wlc/1Sam/20/25':
        v['edges'].remove(exact_edge(v,'direct',[],[12],'supplied'))
        change(v,'direct',{12:('the',None)})
    elif ref=='mt/wlc/Isa/47/1':
        e=exact_edge(v,'direct',['2357j/1','23q4X/1','23UZE/1','23UZE/2'],[28])
        exact_edge(v,'direct',['23q4X/1'],[32,33])
        e['source_ids'].remove(ref+'/src/23q4X/1')
    elif ref=='mt/wlc/Isa/47/5':
        e=exact_edge(v,'direct',['23fVc/1','23tt5/1','23Cjr/1','23Cjr/2'],[14])
        exact_edge(v,'direct',['23tt5/1'],[18,19])
        e['source_ids'].remove(ref+'/src/23tt5/1')
    elif ref in ('mt/wlc/Ezek/11/20','lxx/swete/Ezek/11/20'):
        noun='26QuN/2' if ref.startswith('mt/') else '19/1'
        e=exact_edge(v,'direct',[noun],[24,25])
        e['target_ids'].remove(tid(v,'direct',24))
        change(v,'direct',{24:('a',None)})
    elif ref=='mt/wlc/Dan/4/14':
        v['edges'].remove(exact_edge(v,'direct',['27oC6/1'],[8]))
        exact_edge(v,'direct',['27oC6/1'],[2])
        v['edges'].append(dict(edge(v,'direct',[],[8],'supplied'),reason='English article for the substantivized watchers.'))
        e=next(e for e in v['edges'] if e['target_layer']=='direct' and e['relation']=='supplied' and tid(v,'direct',17) in e['target_ids'])
        e['target_ids'].remove(tid(v,'direct',17))
        if not e['target_ids']:v['edges'].remove(e)
        exact_edge(v,'direct',['276Bi/1'],[19,20,21])['target_ids']=[tid(v,'direct',n) for n in (17,20,21)]
        change(v,'direct',{8:('decision','the'),19:('of',None)})
    elif ref=='mt/wlc/Dan/4/31':
        v['edges'].remove(exact_edge(v,'direct',['27pMk/2'],[42]))
        exact_edge(v,'direct',['27X1j/1'],[41])['source_ids'].append(ref+'/src/27pMk/2')
        exact_edge(v,'direct',['27E9Z/1'],[47,48])['target_ids'].remove(tid(v,'direct',47))
        exact_edge(v,'direct',['27ov1/3'],[50])['source_ids'].insert(0,ref+'/src/27X1j/1')
        change(v,'direct',{42:('his',None),47:('a',None),50:('his','whose')})
    elif ref=='mt/wlc/2Chr/32/26':
        layer=v['layers']['direct']
        ts=layer['tokens']; ti={t['id']:i for i,t in enumerate(ts)}
        at=ti[tid(v,'direct',7)]
        group=ts[at:at+5]
        require([t['surface'] for t in group]==['his','pride','of','of','heart'],ref)
        a,b=group[0]['start'],group[-1]['end']
        require(layer['text'][a:b]=='his pride of of heart',ref)
        new=[group[z] for z in (1,2,0,3,4)]
        layer['text']=layer['text'][:a]+' '.join(t['surface'] for t in new)+layer['text'][b:]
        off=a
        for t in new:t.update(start=off,end=off+len(t['surface']));off=t['end']+1
        ts[at:at+5]=new
        source=exact_edge(v,'direct',['14eAq/1'],[10,11])
        source['target_ids'].remove(tid(v,'direct',10))
        change(v,'direct',{10:('of',None)})
    elif ref=='lxx/swete/1Chr/12/40':
        v['edges'].remove(exact_edge(v,'direct',['2/1'],[2],'grammatical'))
        a=next(a for a in v['accounting'] if a['id']==ref+'/src/2/1' and a['layer']=='direct')
        require(a['status']=='linked',a)
        a.update(status='omitted',reason='English renders the substantivized participle as “their neighbors,” without a separate article.')
        change(v,'direct',{2:('the',None)})
    else:
        raise ValueError(ref)

def apply(base,out,pins):
    manifest={'schema':1,'upstream_pins':pins['upstream_pins'],'nt':{},'ot':{},'changeSet':'DirectBible editorial corrections'}
    files={}
    prepared=defaultdict(list)
    for r in read(Path(__file__).with_name('nt-reviewed-fallbacks.json')):
        prepared[r['book'],r['chapter'],r['verse']].append(
            (r['position'],r['source'],r['literal'],r['strongs'],r['morph']))
    spans=defaultdict(list)
    for r in read(Path(__file__).with_name('nt-reviewed-literal-spans.json')):
        spans[r['book'],r['chapter'],r['verse']].append(r)
    variant_path=Path(__file__).with_name('nt-variant-spillover-edits.json')
    variants={(r['book'],r['chapter'],r['verse']):r for r in read(variant_path)}
    nt_chapters=defaultdict(list)
    for slug,ch,vn in dict.fromkeys((*NT_CHAPTERS,*prepared,*spans,*variants)):
        nt_chapters[slug,ch].append(vn)
    for (slug,ch),numbers in nt_chapters.items():
        key=f'nt/data/{slug}/{ch:02}.json'
        path=base/key
        raw=path.read_bytes()
        require(sha(raw)==pins['files'][key],key)
        d=json.loads(raw)
        for vn in numbers:
            v=next(x for x in d['verses'] if x['v']==vn)
            old=deepcopy(v)
            if (slug,ch,vn)==('john',1,34):
                gr=v['alignment']['greek']
                lit=v['alignment']['literal']
                require([(gr[i]['text'],gr[i]['ids']) for i in (5,8,9,10)]==
                        [('οὗτός',['w6']),('ἐκλεκτὸς',['w9']),('τοῦ',['w10']),('θεοῦ',['w11'])],key)
                require([(lit[i]['text'],lit[i]['ids']) for i in (8,9,12,13,14,15)]==
                        [('this',['w6']),('one',['w9']),('Chosen',['w9']),('One',['w9']),('of',['w11']),('God',['w11'])],key)
                lit[9]['ids']=['w6']
                lit[14]['ids']=['w10']
            elif (slug,ch,vn) in variants:
                r=variants[slug,ch,vn]
                require((slug,ch,vn) not in prepared and (slug,ch,vn) not in spans,('overlapping variant',slug,ch,vn))
                alignment=v['alignment']
                greek=alignment['greek'][r['position']]
                require(greek==r['source'],r)
                greek.update(r['correctedMetadata'])
                for plan,layer in [('literal','literal'),('direct','dgt')]:
                    if plan not in r:continue
                    cut=r[plan]
                    i=cut['at'];j=i+len(cut['old'])
                    require(alignment[layer][i:j]==cut['old'],r)
                    require({x for t in cut['new'] for x in t['ids']}=={x for t in cut['old'] for x in t['ids']},r)
                    alignment[layer][i:j]=deepcopy(cut['new'])
                    v[layer]=''.join(t['text']+t['after'] for t in alignment[layer])
            else:
                nt_verse(v,slug,prepared.get((slug,ch,vn)),spans.get((slug,ch,vn),()))
            require(v['greek']==old['greek'] and v['v']==old['v'],key)
        files[key]=dump(d);manifest['nt'][key]={'input':sha(raw),'output':sha(files[key]),'verses':numbers}
    key='nt/data/hebrews/editorial-notes.json'
    raw=(base/key).read_bytes()
    require(sha(raw)==pins['files'][key],key)
    d=json.loads(raw)
    require(len(d['notes']['2:9'])==1 and 'SBLGNT reads χάριτι θεοῦ' in d['notes']['2:9'][0],key)
    d['notes']['2:9']=['The pinned SBLGNT reads χωρὶς θεοῦ (“apart from God”), which this translation follows. Most Greek manuscripts read χάριτι θεοῦ (“by the grace of God”). The difference concerns the phrase that accompanies “taste death”; the verse’s wording does not by itself settle how either reading should be understood.']
    require('12:3' not in d['notes'],key)
    d['notes']['12:3']=['The pinned Greek reads ἑαυτούς, a plural reflexive. This edition retains “themselves,” rather than substituting a singular “himself.”']
    files[key]=dump(d);manifest['nt'][key]={'input':sha(raw),'output':sha(files[key]),'verses':['2:9','12:3']}
    key='nt/data/colossians/editorial-notes.json'
    raw=(base/key).read_bytes()
    require(sha(raw)==pins['files'][key],key)
    d=json.loads(raw)
    require('1:22' not in d['notes'],key)
    d['notes']['1:22']=['The pinned Greek ἀποκατηλλάγητε is a second-person plural passive: “you were reconciled.” The English preserves that voice rather than making “he reconciled” the main verb.']
    files[key]=dump(d);manifest['nt'][key]={'input':sha(raw),'output':sha(files[key]),'verses':['1:22']}
    from nt_held_wording_notes import apply as apply_held_wording_notes
    apply_held_wording_notes(base,files,manifest)
    ck='ot/corpus/index.json'; idxraw=(base/ck).read_bytes()
    require(sha(idxraw)==pins['files'][ck],ck)
    idx=json.loads(idxraw); oldidx=deepcopy(idx); changed=set(); changed_cases=set(); corrected_meta=set()
    tally=Counter(); names=Counter()
    metadata=read(Path(__file__).with_name('swete-metadata-corrections.json'))
    prose=read(Path(__file__).with_name('prose-duplicate-corrections.json'))
    corrected_prose=set()
    print_errata=load_print_errata()
    applied_print_errata=set()
    followup=load_followup(); applied_followup=set()
    interrogative=load_interrogative(); applied_interrogative=set()
    mt_audio=load_mt_audio(); applied_mt_audio=False
    direct_english=load_direct_english(); applied_direct_english=set()
    require(not set(direct_english)&set(print_errata),'overlap in exact editorial specs')
    extra_prose=read(Path(__file__).with_name('reviewed-prose-corrections.json'))
    kept_prose=set()
    stripped_metadata=lambda t: [{**{k:v for k,v in w.items() if k not in ('morphology','components')},
        'components':[{k:v for k,v in c.items() if k not in ('morphology','lemma_id')} for c in w['components']]} for w in t]

    # Derive the release-specific native-ID → shard map from the same
    # validated inputs being edited. Shard ordinals survive content renaming.
    part_by_id={}
    mt_plan_counts={}
    for ordinal,part in enumerate(idx['parts']['verses']):
        key='ot/corpus/'+part['file']
        require(re.fullmatch(r'verses-[0-9a-f]{64}\.json\.gz',part['file']),key)
        raw=(base/key).read_bytes()
        require(sha(raw)==part['file'][7:71],key)
        rows=json.loads(gzip.decompress(raw)); found=[]
        require(len(rows)==part['count'],key)
        for v in rows:
            ref=v['id']
            require(ref not in part_by_id and ref.split('/')[2]==part['book'],(ref,'invalid shard ownership'))
            part_by_id[ref]=(ordinal,v['native_reference'])
            if ref.startswith('mt/wlc/'):
                names.update(cat(c) for c in sources(v).values())
            original_identity=lambda: (v['id'],v['native_reference'],v['source_artifact'],v['source_text'],stripped_metadata(v['source_tokens']),v['layers']['transliteration'])
            pinned=original_identity()
            did_change=False
            if ref in CASES:
                confirmed(v); changed_cases.add(ref);did_change=True
            if ref in metadata:
                cs=sources(v)
                parents={w['id']:w for w in v['source_tokens']}
                for row in metadata[ref]:
                    c=cs[row['id']]
                    require(c['surface']==row['surface'] and c['lemma_id']==row['old'],row)
                    c['lemma_id']=row['new']
                    if 'old_morphology' in row:
                        require(c['morphology']==row['old_morphology'],row)
                    if row.get('morphology'):
                        c['morphology']=row['morphology']
                        w=parents[c['parent_id']]
                        if len(w['components'])==1:
                            w['morphology']=row['morphology']
                    corrected_meta.add(row['id'])
                did_change=True
            if ref in prose:
                tok={t['id']:t for t in v['layers']['direct']['tokens']}
                fixes={}
                for row in prose[ref]:
                    drop,keep=row['remove'],row['keep']
                    require(tok[drop]['surface']==row['old'] and tok[keep]['surface']==row['kept'],row)
                    inbound=lambda tid:[e for e in v['edges'] if e['target_layer']=='direct' and tid in e['target_ids']]
                    es=inbound(drop)
                    require(es and all(e['relation']=='supplied' and e['target_ids']==[drop] for e in es),row)
                    require(inbound(keep) and all(e['source_ids'] for e in inbound(keep)),row)
                    for e in es: v['edges'].remove(e)
                    fixes[drop]=(row['old'],None)
                    corrected_prose.add(drop)
                rewrite(v,'direct',fixes)
                did_change=True
            if ref in extra_prose:
                if ref=='mt/wlc/Ezek/42/16':
                    # The draft linked both source reed occurrences only to the
                    # redundant articles, while each English reed was on measure.
                    # Preserve the explicit article edges, and restore each reed.
                    move(v,['26gFR/2'],[9],['26xsA/2'],[11,12],12,'lexical',dest_relation='grammatical',new_lexical=True)
                    move(v,['26MkT/2'],[18],['26sir/2'],[20,21],21,'lexical',dest_relation='grammatical',new_lexical=True)
                layer=v['layers']['direct']; tokens={t['id']:t for t in layer['tokens']}
                edits={}; dropped_sources={}
                for row in extra_prose[ref]:
                    drop,keep=row['remove'],row['keep']
                    require(tokens[drop]['surface']==row['old'] and tokens[keep]['surface']==row['kept'],row)
                    actual=[e for e in v['edges'] if e['target_layer']=='direct' and drop in e['target_ids']]
                    require(actual==row['edges'],(ref,row,'edge expectations'))
                    for e in actual:
                        e['target_ids'].remove(drop)
                        for sid in e['source_ids']:
                            dropped_sources[sid]=row['reason']
                        if not e['target_ids']:v['edges'].remove(e)
                    edits[drop]=(row['old'],None)
                    if row['revised_keep'] is not None:edits[keep]=(row['kept'],row['revised_keep'])
                    kept_prose.add(drop)
                for sid,reason in dropped_sources.items():
                    if any(e['target_layer']=='direct' and sid in e['source_ids'] for e in v['edges']):continue
                    a=next(a for a in v['accounting'] if a['id']==sid and a['layer']=='direct')
                    require(a['status']=='linked',a)
                    a.update(status='omitted',reason=reason)
                rewrite(v,'direct',edits)
                did_change=True
            title=apply_names(v,rewrite,require,tally)
            if ref.startswith("mt/wlc/") and repair_mt_literal_metadata(v,rewrite,require,tally):
                did_change=True
            if repair_particle_annotations(v,rewrite,require,tally):
                did_change=True
            if ref.startswith("mt/wlc/"):
                mt_plan_counts[ref]=len(v["layers"]["direct"]["text"].split())
            if not (did_change or title or ref in print_errata or ref in direct_english or ref in followup or ref in interrogative or ref==mt_audio['native_id']):
                verify_literal_annotation_boundary(v)
                continue
            require(ref not in changed,ref)
            require(original_identity()==pinned,(ref,'ordinary editorial stage changed pinned source'))
            validate_ot(v)
            if ref in print_errata:
                spec=print_errata[ref]
                corrected=transform_print_errata(v,spec)
                require(transform_print_errata(corrected,spec,reverse=True)==v,(ref,'print errata not reversible'))
                v.clear()
                v.update(corrected)
                validate_ot(v)
                applied_print_errata.add(ref)
            if ref in direct_english:
                spec=direct_english[ref]
                corrected=transform_print_errata(v,spec)
                require(transform_print_errata(corrected,spec,reverse=True)==v,(ref,'Direct English correction not reversible'))
                v.clear(); v.update(corrected)
                validate_ot(v)
                require(original_identity()==pinned,(ref,'Direct English changed source'))
                applied_direct_english.add(ref)
            if ref in followup:
                spec=followup[ref]
                corrected=transform_followup(v,spec)
                require(transform_followup(corrected,spec,reverse=True)==v,(ref,'LXX follow-up not reversible'))
                v.clear();v.update(corrected)
                validate_ot(v)
                applied_followup.add(ref)
            if ref in interrogative:
                spec=interrogative[ref]
                corrected=transform_interrogative(v,spec)
                require(transform_interrogative(corrected,spec,reverse=True)==v,(ref,'interrogative follow-up not reversible'))
                v.clear();v.update(corrected)
                validate_ot(v)
                applied_interrogative.add(ref)
            if ref==mt_audio['native_id']:
                require(not applied_mt_audio,ref)
                corrected=transform_mt_audio(v,mt_audio)
                require(transform_mt_audio(corrected,mt_audio,reverse=True)==v,(ref,'MT audio correction not reversible'))
                v.clear();v.update(corrected)
                validate_ot(v)
                require(original_identity()==pinned,(ref,'MT audio correction altered native source'))
                mt_plan_counts[ref]=len(v['layers']['direct']['text'].split())
                applied_mt_audio=True
            verify_literal_annotation_boundary(v)
            changed.add(ref);found.append(ref)
        if not found: continue
        zr=gzip.compress(dump(rows),compresslevel=6,mtime=0)
        new=f'verses-{sha(zr)}.json.gz'
        files['ot/corpus/'+new]=zr
        part['file']=new
        manifest['ot'][key]={'input':sha(raw),'output':sha(zr),'file':new,'verses':found}
    require(changed_cases==CASES,('missing OT verses',CASES-changed_cases))
    require(corrected_meta=={r['id'] for rows in metadata.values() for r in rows},'incomplete metadata corrections')
    require(names['YHWH']==6828 and names['Yah']==50,names)
    require(tally['literal','Adonai title metadata removed']==16 and tally['literal','Object pronoun suffix metadata removed']==1,('MT literal metadata repair coverage',tally))
    require(tally['literal','Explicit grammatical particle annotation']==79,('particle annotation coverage',tally))
    manifest['mt_title_occurrences']={k:v for k,v in names.items() if k}
    manifest['mt_title_edits']={' / '.join(k):v for k,v in sorted(tally.items())}
    manifest['swete_metadata_corrections']=sorted(corrected_meta)
    require(applied_direct_english==set(direct_english),'incomplete exact Direct English corrections')
    manifest['direct_english_exact']={ref:{k:direct_english[ref][k] for k in ('before_sha256','after_sha256','editorial_evidence')} for ref in sorted(applied_direct_english)}
    require(applied_print_errata==set(print_errata),'incomplete print errata')
    manifest['swete_print_errata']={ref:{k:print_errata[ref][k] for k in ('before_sha256','after_sha256','print_evidence')} for ref in sorted(applied_print_errata)}
    require(applied_mt_audio,'MT audio correction missing')
    manifest['mt_audio_exact']={k:mt_audio[k] for k in ('native_id','before_sha256','after_sha256','old_text_sha256','new_text_sha256','old_audio_sha256','new_audio_sha256','audio_bytes','source_evidence','reason')}
    require(applied_interrogative==set(interrogative),'incomplete exact LXX interrogative follow-up')
    manifest['swete_interrogative_exact']={ref:{k:interrogative[ref][k] for k in ('kind','before_sha256','after_sha256','evidence')} for ref in sorted(applied_interrogative)}
    require(applied_followup==set(followup),'incomplete exact LXX follow-up corrections')
    manifest['swete_followup_exact']={ref:{k:followup[ref][k] for k in ('kind','before_sha256','after_sha256','evidence')} for ref in sorted(applied_followup)}
    require(corrected_prose=={r['remove'] for rows in prose.values() for r in rows},'incomplete duplicate-word corrections')
    manifest['removed_redundant_supplied_tokens']=sorted(corrected_prose)
    require(kept_prose=={r['remove'] for rows in extra_prose.values() for r in rows},'incomplete reviewed prose edits')
    manifest['corrected_prose_tokens']=sorted(kept_prose)
    require(idx['navigation']==oldidx['navigation'] and idx['parts']['correspondence']==oldidx['parts']['correspondence'],'native navigation changed')
    nav=idx['navigation']
    require(len(nav)==len(part_by_id) and len({v['id'] for v in nav})==len(nav),'invalid shard navigation coverage')
    require(all(part_by_id.get(v['id'],(None,None))[1]==v['native_reference'] for v in nav),'native shard reference mismatch')
    idx['passageParts']=[part_by_id[v['id']][0] for v in nav]
    files[ck]=dump(idx)
    manifest['ot_index']={'input':sha(idxraw),'output':sha(files[ck])}
    if (out/'index.html').is_file():
        shell=(out/'index.html').read_bytes()
        files['index.html'],manifest['reading_plan_binding']=bind_plan_index(shell,files[ck],mt_plan_counts)
        print('Verified reading plan weights for',len(mt_plan_counts),'MT records; bound exact staged index.')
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
        require(refs=={('1corinthians',2,1),('hebrews',2,9),('colossians',1,22),('hebrews',12,3),('acts',13,33),('acts',21,23)},refs)
        subprocess.run(['python3',str(Path(__file__).with_name('reconcile-variant-concordance.py')),str(root),str(tmp),str(variant_path)],check=True)
        con=read(tmp)
        # Original concordance build does not trust synthetic auxiliary tags. Overlay
        # only the independently reviewed literal fallback positions defined above.
        import unicodedata
        lexical_overlays={**{(slug,ch,vn):NT_LITERAL[slug] for slug,ch,vn in NT_CHAPTERS if slug in NT_LITERAL},**prepared}
        for (slug,ch,vn),updates in sorted(lexical_overlays.items()):
            index=next(i for i,ref in enumerate(con['refs']) if ref[:3]==[slug,ch,vn])
            ri=str(index)
            chapter=read(root/f'data/{slug}/{ch:02}.json')
            verse=next(v for v in chapter['verses'] if v['v']==vn)
            for pos,text,word,code,morph in updates:
                existing=con['morphology'].get(ri,{}).get(str(pos))
                if existing:
                    require(existing[:2]==[code,morph],(slug,pos,existing))
                    continue
                con['morphology'].setdefault(ri,{})[str(pos)]=[code,morph,word.rstrip(',')]
                con['lexicalPositions'].setdefault(ri,{}).setdefault(code,[]).append(pos)
                con['lexicalPositions'][ri][code].sort()
                postings=con['indexes']['lexical'].setdefault(code,[])
                pair=next((x for x in postings if x[0]==index),None)
                if pair: pair[1]+=1
                else: postings.append([index,1]);postings.sort()
                norm=lambda s: ''.join(c for c in unicodedata.normalize('NFD',s.casefold()) if c.isalpha())
                for key,form in [('greekIds',norm(text)),('romanIds',norm(verse['alignment']['translit'][pos]['text']))]:
                    con[key][form]=sorted(set(con[key].get(form,[]))|{code})
                con['coverage']['lexical_tokens']+=1
                con['coverage']['directbible_reviewed_tokens']=con['coverage'].get('directbible_reviewed_tokens',0)+1
        for slug,ch,vn,pos,expected,gloss in [
                ('1corinthians',13,3,0,['G2532','CONJ + G1437=COND','Even if'],'Even'),
                ('2corinthians',1,7,7,['G6063','V-RAP-NPM','{7} knowing'],'knowing'),
                ('john',8,8,2,['G2736','PREP + G2955=V-AAP-NSM','being stooped low'],'down'),
                ('1john',2,14,0,['G1125','V-2AAI-1S','14 I have written'],'I have written'),
                ('2thessalonians',1,8,3,['G1325','V-PAP-GSM','{8} inflicting'],'inflicting')]:
            i=next(i for i,ref in enumerate(con['refs']) if ref[:3]==[slug,ch,vn])
            entry=con['morphology'][str(i)][str(pos)]
            require(entry==expected,(slug,ch,vn,entry))
            entry[2]=gloss
        for slug,ch,vn,pos,old,new in [
            ('matthew',15,6,0,['G3756','PRT-N',''],['G3756','PRT-N','certainly not']),
            ('matthew',15,6,1,['G3361','PRT-N',''],['G3361','PRT-N','certainly not']),
            ('matthew',15,6,2,['G5091','V-FAI-3S',''],['G5091','V-FAI-3S','he will honor']),
            ('matthew',15,6,6,['G2532','CONJ','{6} And'],['G2532','CONJ','And']),
            ('mark',6,22,4,['G0846','P-GSF',''],['G0846','P-GSF','herself']),
            ('mark',15,20,13,['G3588','T-APN',''],['G3588','T-APN','the']),
            ('mark',15,20,14,['G2398','A-APN',''],['G2398','A-APN','his own']),
            ('revelation',16,18,16,['G0444','N-NSM','man'],['G0444','N-NPM','humans']),
            ('revelation',16,18,17,['G1096','V-2ADI-3P',''],['G1096','V-2ADI-3P','came to be']),
            ('luke', 5, 36, 17, ['G1487G', 'COND', 'lest'], ['G1487G', 'COND', 'if']),
            ('luke', 5, 36, 18, ['G1161', 'CONJ', 'then'], ['G1161', 'CONJ', 'but']),
            ('luke', 5, 37, 8, ['G1487G', 'COND', 'lest'], ['G1487G', 'COND', 'if']),
            ('luke', 5, 37, 9, ['G1161', 'CONJ', 'then'], ['G1161', 'CONJ', 'but']),
            ('luke', 10, 6, 12, ['G1487G', 'COND', 'lest'], ['G1487G', 'COND', 'if']),
            ('luke', 10, 6, 13, ['G1161', 'CONJ', 'however'], ['G1161', 'CONJ', 'but']),
            ('luke', 13, 9, 7, ['G1487H', 'COND', 'lest'], ['G1487H', 'COND', 'if']),
            ('luke', 13, 9, 8, ['G1161', 'CONJ', 'however'], ['G1161', 'CONJ', 'but']),
            ('luke', 14, 32, 0, ['G1487G', 'COND', 'lest'], ['G1487G', 'COND', 'if']),
            ('luke', 14, 32, 1, ['G1161', 'CONJ', 'then'], ['G1161', 'CONJ', 'but']),
        ]:
            i=next(i for i,ref in enumerate(con['refs']) if ref[:3]==[slug,ch,vn])
            forms=con['morphology'][str(i)]
            require(forms[str(pos)]==old,(slug,ch,vn,forms.get(str(pos))))
            forms[str(pos)]=new
        from nt_alignment_repair import apply as apply_nt_alignment_repair
        apply_nt_alignment_repair(base,root,con,manifest,nt_chapters)
        from nt_lexical_followup import apply as apply_nt_lexical_followup
        apply_nt_lexical_followup(base,root,con,manifest,nt_chapters)
        from nt_recorded_text_followup import apply as apply_nt_recorded_text_followup
        apply_nt_recorded_text_followup(base,root,con,manifest,nt_chapters)
        tmp.write_bytes(dump(con))
        tmp.replace(root/'concordance-index.json')
        stats=root/'gui-lab/statistics-index.json'
        stats.unlink()  # Replace staged link only; never modify a pristine cached inode.
        subprocess.run(['node',str(root/'gui-lab/build-statistics.mjs')],check=True)
        new_stats=read(stats)
        changed_buckets={k for k in new_stats['chapters'] if new_stats['chapters'][k]!=old_stats['chapters'][k]}
        require('hebrews/2' in changed_buckets and changed_buckets<={f'{slug}/{ch}' for slug,ch in nt_chapters},'unexpected NT statistics changes')
        require(all(new_stats['nt']['counts'][k]==old_stats['nt']['counts'][k] for k in ('greek','translit')),'original NT statistics changed')
        manifest['derived']={x:sha((out/x).read_bytes()) for x in ('nt/concordance-index.json','nt/gui-lab/statistics-index.json','nt/nt-lexicon.json')}
        (out/'editorial-provenance.json').write_bytes(dump(manifest))
    print(f'Verified {len(changed)} OT verse edits, {sum(map(len,nt_chapters.values()))} NT verse edits, three NT notes updated')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--pins',type=Path,default=Path(__file__).with_name('editorial-inputs.json'))
    a=p.parse_args()
    apply(a.base,a.out,read(a.pins))
