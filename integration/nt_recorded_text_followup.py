"""Seven exact approved NT Direct corrections, bound to individually verified replacement recordings.

Text staging only; the synchronized release must independently validate actual
pack/stream manifests and audio bytes before promotion. Never change the
previously verified release or infer corrections from available recordings.
"""
from collections import defaultdict
from copy import deepcopy
from pathlib import Path
import re
from nt_alignment_repair import dump, sha, read, require, replace, read_native, repair_index, words, posting_index, form, aliases

PLAN=Path(__file__).with_name('nt-recorded-text-followup.json')
SCOPE={
 'nt/john/5/2':'nt/dgt/John/5/2',
 'nt/revelation/18/3':'nt/dgt/Rev/18/3',
 'nt/john/8/6':'nt/dgt/John/8/6',
 'nt/luke/8/43':'nt/dgt/Luke/8/43',
 'nt/john/8/9':'nt/dgt/John/8/9',
 'nt/john/8/10':'nt/dgt/John/8/10',
 'nt/romans/14/21':'nt/dgt/Rom/14/21',
}
HELD={'nt/dgt/Luke/3/32','nt/dgt/Acts/20/5','nt/dgt/Rom/10/5'}

def _join(tokens):
    return ''.join(t['text']+t['after'] for t in tokens)

def _ids(v,layer):
    return {i for t in v['alignment'][layer] for i in t['ids']}

def validate_pair(row):
    before,after=row['before'],row['after']
    native=row['native_id']
    require(native in SCOPE and row['recording_native_id']==SCOPE[native],(native,'exact approved scope'))
    require(sha(dump(before))==row['before_sha256'] and sha(dump(after))==row['after_sha256'],(native,'record hashes'))
    require(sha(before['dgt'].encode())==row['old_direct_sha256'] and sha(after['dgt'].encode())==row['new_direct_sha256'] and before['dgt']!=after['dgt'],(native,'exact approved wording'))
    require(sha(before['greek'].encode())==row['source_sha256'],(native,'source hash'))
    require(set(before)==set(after) and all(before[k]==after[k] for k in before if k not in ('dgt','literal','notes','alignment')),(native,'only reviewed layers'))
    require(set(before['alignment'])==set(after['alignment']) and before['alignment']['translit']==after['alignment']['translit'],(native,'transliteration exact'))
    require(len(before['alignment']['greek'])==len(after['alignment']['greek']),(native,'source occurrence count'))
    for g,h in zip(before['alignment']['greek'],after['alignment']['greek'],strict=True):
        require({k:v for k,v in g.items() if k not in ('strongs','morph','gloss')}==
                {k:v for k,v in h.items() if k not in ('strongs','morph','gloss')},(native,'source IDs and text exact'))
    require(after['notes'][:len(before['notes'])]==before['notes'] and len(after['notes'])==len(before['notes'])+1,(native,'preserved witness notes and one reviewed note'))
    for rec in (before,after):
        for layer in ('greek','literal','dgt'):
            require(_join(rec['alignment'][layer])==rec[layer],(native,layer,'exact text from links'))
        source=_ids(rec,'greek')
        require(all(len(t['ids'])==len(set(t['ids'])) and set(t['ids'])<=source for layer in rec['alignment'] for t in rec['alignment'][layer]),(native,'known unique source IDs'))
        require(all(t['ids'] or t.get('reason') for t in rec['alignment']['dgt']),(native,'explicit unlinked Direct explanation'))
    require(_ids(before,'literal')==_ids(after,'literal'),(native,'literal source coverage'))
    removed=_ids(before,'dgt')-_ids(after,'dgt')
    require(removed==({'w1'} if native=='nt/luke/8/43' else set()),(native,'only displaced opening conjunction link'))
    # The old Luke Direct mid-verse conjunction had been incorrectly anchored
    # to opening καί; the new supplied conjunction is intentionally unlinked.
    require(_ids(after,'greek')==_ids(before,'greek'),(native,'native IDs unchanged'))
    rec=row['recording']
    require(rec['oldTextSha256']==row['old_direct_sha256'] and rec['textSha256']==row['new_direct_sha256'] and
            rec['oldAudioSha256']==row['old_audio_sha256'],(native,'replacement recording/text binding'))
    require(re.fullmatch(r'[a-f0-9]{64}',rec['audioSha256']) and rec['audioSha256']!=rec['oldAudioSha256'] and rec['bytes']>0 and rec['seconds']>0 and rec['model']=='english_2026-10' and rec['encoding']=='mono Opus 24 kbps',(native,'verified receipt metadata'))
    expected=[]
    for p,(g,h) in enumerate(zip(before['alignment']['greek'],after['alignment']['greek'],strict=True)):
        if g!=h:
            expected.append({'position':p,'greek_before':g,'greek_after':h,
                             'roman_before':before['alignment']['translit'][p],
                             'roman_after':after['alignment']['translit'][p],
                             'index_before':[g[k] for k in ('strongs','morph','gloss')],
                             'index_after':[h[k] for k in ('strongs','morph','gloss')]})
    require(row['changes']==expected,(native,'exact metadata changes'))

def load_plan():
    plan=read(PLAN)
    require(plan['schema']==1 and set(plan['held'])==HELD,'seven approved; three held')
    rows=plan['verse_changes']
    require(len(rows)==len({r['native_id'] for r in rows})==7 and {r['native_id'] for r in rows}==set(SCOPE),'approved verse scope')
    require(sum(len(r['changes']) for r in rows)==8,'eight changed lexical occurrences')
    for row in rows:validate_pair(row)
    return plan

def transform(verse,row,reverse=False):
    old,new=('after','before') if reverse else ('before','after')
    require(sha(dump(verse))==row[old+'_sha256'] and verse==row[old],(row['native_id'],'exact '+old+' record'))
    return deepcopy(row[new])

def reverse_against_plan(v,rows,seen):
    row=rows.get(v['v'])
    if row is None:return v
    old=transform(v,row,reverse=True)
    require(transform(old,row)==v,row['native_id'])
    seen.add(row['native_id'])
    return old

def update_english(con,plan):
    require(len(con['refs'])==7939,'NT reference inventory')
    require(posting_index([words(r[3]) for r in con['refs']])==con['indexes']['english'],'exact previous English posting reconstruction')
    refs={tuple(r[:3]):i for i,r in enumerate(con['refs'])}
    require(len(refs)==7939,'unique references')
    for row in plan['verse_changes']:
        _,slug,c,v=row['native_id'].split('/')
        i=refs[slug,int(c),int(v)]
        require(con['refs'][i][3]==row['before']['dgt'],(row['native_id'],'old indexed Direct'))
        con['refs'][i][3]=row['after']['dgt']
    # Identical tokenizer and count semantics as the protected builder.
    con['indexes']['english']=posting_index([words(r[3]) for r in con['refs']])

def manifest_info(plan):
    return {'plan_sha256':sha(PLAN.read_bytes()),'native_verses':7,'direct_english_changes':7,'lexical_occurrences':8,
            'held':plan['held'],'recording_receipt_sha256':plan['recording_receipt_sha256'],
            'recording_zip_sha256':plan['recording_zip_sha256'],
            'approved_recordings':{row['recording_native_id']:{'oldTextSha256':row['old_direct_sha256'],
              'textSha256':row['new_direct_sha256'],'oldAudioSha256':row['old_audio_sha256'],
              'audioSha256':row['recording']['audioSha256'],'bytes':row['recording']['bytes'],
              'seconds':row['recording']['seconds'],'path':row['recording']['path']} for row in plan['verse_changes']}}

def apply(base,root,con,manifest,nt_chapters):
    plan=load_plan()
    require(sha(dump(con))==plan['baseline_concordance_sha256'],'exact v76 predecessor index; apply after lexical follow-up')
    chapters=read_native(root)
    old_verses={};modified=defaultdict(set)
    refs_before=[r[:3] for r in con['refs']]
    protected={k:sha(dump(con[k])) for k in ('sequences','coverage')}
    protected_posts={k:sha(dump(con['indexes'][k])) for k in ('greek','roman')}
    for row in plan['verse_changes']:
        _,slug,ch,v=row['native_id'].split('/')
        key=slug,int(ch),int(v)
        p,d=chapters[key[:2]]
        i=next(i for i,x in enumerate(d['verses']) if x['v']==key[2])
        old=d['verses'][i]
        old_verses[key]=old
        new=transform(old,row)
        require(transform(new,row,reverse=True)==old,row['native_id'])
        d['verses'][i]=new;modified[key[:2]].add(key[2])
    update_english(con,plan)
    require(sha(dump(con))==plan['english_updated_concordance_sha256'],'exact English-only intermediate index')
    # Reuse production's full-native lexical reconciliation for changed senses,
    # gloss samples, position reverse links, and exact Greek/roman aliases.
    adds=repair_index(con,dict(verse_changes=plan['verse_changes'],
                       baseline_concordance_sha256=plan['english_updated_concordance_sha256']),chapters,old_verses)
    require(adds==0,'no lexical positions added or removed')
    require([r[:3] for r in con['refs']]==refs_before and protected=={k:sha(dump(con[k])) for k in protected},'native inventory, sequences and coverage unchanged')
    require(protected_posts=={k:sha(dump(con['indexes'][k])) for k in protected_posts},'Greek and roman postings unchanged')
    require(posting_index([words(r[3]) for r in con['refs']])==con['indexes']['english'],'full English postings exact')
    lex=read(root/'nt-lexicon.json')
    for code in {c['index_after'][0] for row in plan['verse_changes'] for c in row['changes']}:
        require(code in lex['entries'],(code,'verified existing lexical entry'))
    for (slug,ch),numbers in sorted(modified.items()):
        p,d=chapters[slug,ch];key=f'nt/data/{slug}/{ch:02d}.json'
        blob=dump(d);replace(p,blob)
        spec=manifest['nt'].get(key,{})
        previous=spec.get('verses',[spec['verse']] if 'verse' in spec else [])
        manifest['nt'][key]={'input':sha((base/key).read_bytes()),'output':sha(blob),'verses':sorted(set(previous)|numbers)}
        nt_chapters[slug,ch]=sorted(set(nt_chapters.get((slug,ch),[]))|numbers)
    manifest['nt_recorded_text_followup']=manifest_info(plan)
    print('Seven exact approved NT Direct text and audio-fingerprint changes; eight lexical occurrences reconciled; Greek/transliteration unchanged. Audio publication separately required.')

def verify_artifacts(root,manifest,plan):
    require(manifest['nt_recorded_text_followup']==manifest_info(plan),'exact recorded-text proof')
    con=read(root/'concordance-index.json')
    refs={tuple(r[:3]):i for i,r in enumerate(con['refs'])}
    require(len(refs)==7939 and posting_index([words(r[3]) for r in con['refs']])==con['indexes']['english'],'independent whole NT English posting reconstruction')
    for row in plan['verse_changes']:
        _,slug,ch,v=row['native_id'].split('/')
        i=refs[slug,int(ch),int(v)]
        verse=next(t for t in read(root/f'data/{slug}/{int(ch):02d}.json')['verses'] if t['v']==int(v))
        require(verse==row['after'] and con['refs'][i][3]==verse['dgt'],(row['native_id'],'exact staged record/index'))
        require(sha(verse['dgt'].encode())==row['recording']['textSha256'],(row['native_id'],'clip text fingerprint'))
        for c in row['changes']:
            p=c['position'];code=c['index_after'][0]
            require(con['morphology'][str(i)][str(p)]==c['index_after'],(row['native_id'],p,'lexical index'))
            positions=con['lexicalPositions'][str(i)][code]
            require(p in positions and [i,len(positions)] in con['indexes']['lexical'][code],(row['native_id'],p,'lexical positions/postings'))
            require(code in con['greekIds'][form(c['greek_after']['text'])] and any(code in con['romanIds'].get(a,[]) for a in aliases(c['roman_after']['text'])),(row['native_id'],p,'lexical aliases'))
    print('Verified exact seven approved native records, restored English index, lexical postings and clip-text fingerprint binding.')
