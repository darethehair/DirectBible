"""Pinned post-v0.3.75 NT occurrence repair; no audio or Direct English change."""
from collections import defaultdict
from copy import deepcopy
from pathlib import Path
import html
import json
import re
from nt_alignment_repair import dump, sha, read, require, replace, transform, read_native, repair_index, form, aliases

PLAN = Path(__file__).with_name('nt-lexical-followup.json')

def load_plan():
    plan = read(PLAN)
    require(plan['schema'] == 1, 'follow-up schema')
    rows = plan['verse_changes']
    require(len(rows) == len({r['native_id'] for r in rows}) == 11, 'follow-up scope')
    require(sum(len(r['changes']) for r in rows) == 14, '14 reviewed occurrences')
    require(sum(r['before_sha256'] != r['after_sha256'] for r in rows) == 8, 'eight native changes')
    for row in rows:
        require(re.fullmatch(r'nt/[a-z0-9]+/[1-9]\d*/[1-9]\d*', row['native_id']),row['native_id'])
        require(len({r['position'] for r in row['changes']}) == len(row['changes']), row['native_id'])
        for r in row['changes']:
            require(r['roman_before'] == r['roman_after'], 'follow-up does not alter transliteration')
            require({k:v for k,v in r['greek_before'].items() if k not in ('strongs','morph','gloss')} ==
                    {k:v for k,v in r['greek_after'].items() if k not in ('strongs','morph','gloss')}, 'follow-up source surface/ID')
            if 'literal' in r:
                t = r['literal']
                require({k:v for k,v in t['before'].items() if k!='text'} ==
                        {k:v for k,v in t['after'].items() if k!='text'}, 'follow-up literal links')
            require(r['index_after'] == [r['greek_after'][k] for k in ('strongs','morph','gloss')], 'follow-up index matches native')
    return plan

def reverse_against_plan(v, rows, seen):
    row = rows.get(v['v'])
    if row is None:
        return v
    old=transform(v,row,reverse=True)
    require(transform(old,row)==v,row['native_id'])
    seen.add(row['native_id'])
    return old

def plain(s):
    # Same plain-text policy as the original pinned TBESG builder.
    s = re.sub(r'<br\s*/?>', '\n', s, flags=re.I)
    s = re.sub(r'<[^>]*>', '', s)
    return '\n'.join(line.strip() for line in html.unescape(s).splitlines() if line.strip())

def noun_entry(spec):
    es,ds,us,lemma,roman,morph,gloss,definition=spec['source_row'].split('\t')[:8]
    require((es,ds.split()[0],lemma,roman,morph,gloss)==
            ('G4162','G4162','ποίησις','poiēsis','G:N-F','he did'),'exact pinned TBESG noun')
    require('Jas.1:25' in definition and 'a doing' in definition,'pinned definition')
    # Original abbreviated gloss incorrectly says "he did"; the pinned noun
    # definition's own phrase accurately describes this dative noun.
    return [ds.split()[0], lemma.strip(), roman.strip(), 'a doing', plain(definition)]

def lexicon_bytes(raw, plan):
    spec=plan['lexicon']
    require(sha(raw) == spec['before_sha256'],'lexicon preimage')
    lex=json.loads(raw)
    require((lex['revision'],lex['blob'],lex['sha256'],lex['license']) ==
            (spec['revision'],spec['blob'],spec['source_sha256'],'CC BY 4.0'),'pinned TBESG provenance')
    require('G4162' not in lex['entries'] and 'G4162' not in lex['missing'],'G4162 genuinely absent')
    lex['entries']['G4162']=[noun_entry(spec)]
    lex['entries']=dict(sorted(lex['entries'].items()))
    return json.dumps(lex,ensure_ascii=False,separators=(',',':')).encode()

def apply(base,root,con,manifest,nt_chapters):
    plan=load_plan()
    chapters=read_native(root)
    old_verses={}
    modified=defaultdict(set)
    immutable={k:sha(dump(con[k])) for k in ('refs','sequences')}
    immutable_posts={k:sha(dump(con['indexes'][k])) for k in ('english','greek','roman')}
    # Validate before mutating any staged file. The reader index must be the
    # exact verified v75 result after all earlier NT editorial mutations.
    require(sha(dump(con))==plan['baseline_concordance_sha256'],'follow-up index preimage')
    for row in plan['verse_changes']:
        _,slug,ch,v=row['native_id'].split('/')
        key=slug,int(ch),int(v)
        p,d=chapters[key[:2]]
        i=next(i for i,x in enumerate(d['verses']) if x['v']==key[2])
        old=d['verses'][i]
        old_verses[key]=old
        new=transform(old,row)
        require(transform(new,row,reverse=True)==old,row['native_id'])
        require(new['greek']==old['greek'] and new['dgt']==old['dgt'] and
                new['alignment']['dgt']==old['alignment']['dgt'] and
                new['alignment']['translit']==old['alignment']['translit'] and
                all(new[k]==old[k] for k in old if k not in ('literal','alignment')),row['native_id'])
        if new != old:
            d['verses'][i]=new
            modified[key[:2]].add(key[2])
    adds=repair_index(con,plan,chapters,old_verses)
    require(adds==5 and con['coverage']['greek_tokens']-con['coverage']['lexical_tokens']==14,'five recovered positions; fourteen documented gaps retained')
    require(immutable == {k:sha(dump(con[k])) for k in immutable},'references and original sequences unchanged')
    require(immutable_posts == {k:sha(dump(con['indexes'][k])) for k in immutable_posts},'English/Greek/roman postings unchanged')
    lex=root/'nt-lexicon.json'
    lexraw=lex.read_bytes()
    require(lexraw==(base/'nt/nt-lexicon.json').read_bytes(),'untouched baseline lexicon before exact follow-up')
    raw=lexicon_bytes(lexraw,plan)
    require(sha(raw)==plan['lexicon']['after_sha256'],'lexicon exact output')
    for code in {r['index_after'][0] for row in plan['verse_changes'] for r in row['changes']}:
        require(code in json.loads(raw)['entries'],(code,'approved lexical entry present'))
    for (slug,ch),numbers in sorted(modified.items()):
        p,d=chapters[slug,ch]
        key=f'nt/data/{slug}/{ch:02d}.json'
        blob=dump(d)
        replace(p,blob)
        spec=manifest['nt'].get(key,{})
        previous=spec.get('verses',[spec['verse']] if 'verse' in spec else [])
        manifest['nt'][key]={'input':sha((base/key).read_bytes()),'output':sha(blob),'verses':sorted(set(previous)|numbers)}
        nt_chapters[slug,ch]=sorted(set(nt_chapters.get((slug,ch),[]))|numbers)
    replace(lex,raw)
    manifest['nt_lexical_followup']={'plan_sha256':sha(PLAN.read_bytes()),'occurrences':14,
        'native_verses':sum(map(len,modified.values())),'index_only_verses':3,
        'index_added_tokens':adds,'remaining_index_gaps':14,'direct_english_changes':0,
        'dictionary':{'id':'G4162','input_sha256':sha(lexraw),'output_sha256':sha(raw),
            'source_revision':plan['lexicon']['revision'],'source_blob':plan['lexicon']['blob'],
            'source_sha256':plan['lexicon']['source_sha256'],'source_brief_gloss':'he did',
            'modified_brief_gloss':'a doing','license':'CC BY 4.0'}}
    print('NT reviewed lexical follow-up: 14 occurrences, eight native verses; five recovered index positions, one pinned noun entry; Direct English and audio unchanged.')

def verify_artifacts(base,root,manifest,plan):
    info=manifest['nt_lexical_followup']
    require(info['plan_sha256']==sha(PLAN.read_bytes()) and info['occurrences']==14 and
            info['native_verses']==8 and info['index_only_verses']==3 and
            info['index_added_tokens']==5 and info['remaining_index_gaps']==14 and info['direct_english_changes']==0,
            'follow-up manifest scope')
    old=(base/'nt/nt-lexicon.json').read_bytes()
    new=(root/'nt-lexicon.json').read_bytes()
    require(lexicon_bytes(old,plan)==new and sha(new)==plan['lexicon']['after_sha256'],'only exact noun dictionary change')
    require(info['dictionary']['input_sha256']==sha(old) and info['dictionary']['output_sha256']==sha(new),'dictionary provenance')
    con=read(root/'concordance-index.json')
    require(con['coverage']['greek_tokens']-con['coverage']['lexical_tokens']==14,'remaining index gaps')
    refs={tuple(r[:3]):i for i,r in enumerate(con['refs'])}
    require(len(refs)==7939,'concordance scope')
    for row in plan['verse_changes']:
        _,slug,ch,v=row['native_id'].split('/')
        key=slug,int(ch),int(v)
        i=refs[key]
        verse=next(r for r in read(root/f'data/{slug}/{int(ch):02d}.json')['verses'] if r['v']==int(v))
        require(verse['dgt']==con['refs'][i][3],key)
        for r in row['changes']:
            pos=r['position']
            entry=r['index_after'];code=entry[0]
            require(con['morphology'][str(i)][str(pos)]==entry,(key,pos,'index'))
            positions=con['lexicalPositions'][str(i)][code]
            require(pos in positions and [i,len(positions)] in con['indexes']['lexical'][code],(key,pos,'positions and postings'))
            require(code in con['greekIds'][form(r['greek_after']['text'])],(key,pos,'Greek alias'))
            require(any(code in con['romanIds'].get(a,[]) for a in aliases(r['roman_after']['text'])),(key,pos,'roman alias'))
    print('Independent NT lexical follow-up scope, index postings and pinned noun dictionary verified.')
