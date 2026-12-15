"""Bounded read-only audit of title surfaces, not semantic translation certification."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import argparse
import gzip
import json
import re
import unicodedata as ud

def fold(text):
    return ''.join(c for c in ud.normalize('NFD',text.casefold()) if not ud.category(c).startswith('M'))

def words(text):
    return re.findall(r'[^\W\d_]+',fold(text))

TITLE_FORMS=set(words('θεός θεοῦ θεῷ θεόν θεέ θεοί θεῶν θεοῖς θεούς κύριος κυρίου κυρίῳ κύριον κύριε κύριοι κυρίων κυρίοις κυρίους'))
DIVINE_FORMS={'yahweh','yhwh'}

def literal_title_hits(v):
    greek=v['alignment']['greek']
    forms=[(token,w) for token in greek for w in words(token['text']) if w in TITLE_FORMS]
    candidate_surfaces={w for _,w in forms}
    hits=[w for w in words(v['literal']) if w in candidate_surfaces]
    return forms,hits

def check(root):
    data=root/'nt/data'; stats=Counter(); inputs=sha256(); source_forms=Counter(); signals=[]
    def read(p):
        raw=p.read_bytes()
        inputs.update(p.relative_to(root).as_posix().encode()+b'\0'+sha256(raw).digest())
        return raw
    books=json.loads(read(data/'books.json'))['books']
    assert len(books)==len({b['slug'] for b in books})==27
    for book in books:
        slug=book['slug']
        manifest=json.loads(read(data/slug/'manifest.json'))
        assert manifest.get('slug',slug)==slug
        for ch in manifest['chapters']:
            f=data/slug/ch['file']
            doc=json.loads(read(f))
            assert doc['chapter']==ch['chapter'] and len(doc['verses'])==ch['verses']
            assert len({v['v'] for v in doc['verses']})==len(doc['verses'])
            stats['nt_chapter_files']+=1
            for v in doc['verses']:
                stats['nt_verse_records']+=1
                forms,hits=literal_title_hits(v)
                stats['nt_source_title_tokens']+=len(forms)
                source_forms.update(w for _,w in forms)
                if hits:signals.append(['nt_literal_title_surface',slug,ch['chapter'],v['v'],hits])
                for layer in ('literal','dgt'):
                    found=sorted(set(words(v[layer]))&DIVINE_FORMS)
                    if found:signals.append(['nt_hebrew_divine_surface',slug,ch['chapter'],v['v'],layer,found])
    corpus=root/'ot/corpus'
    parts=json.loads(read(corpus/'index.json'))['parts']['verses']
    seen=set()
    for part in parts:
        f=corpus/part['file']
        # Parts may intermix the two witnesses. Inspect exact witness IDs.
        raw=read(f)
        assert f.name=='verses-'+sha256(raw).hexdigest()+'.json.gz',f
        records=json.loads(gzip.decompress(raw))
        assert len(records)==part['count']
        for v in records:
            if not v['id'].startswith('lxx/swete/'):continue
            assert v['id'] not in seen
            seen.add(v['id'])
            stats['swete_verse_records']+=1
            for layer in ('literal','direct'):
                found=sorted(set(words(v['layers'][layer]['text']))&DIVINE_FORMS)
                if found:signals.append(['swete_hebrew_divine_surface',v['id'],layer,found])
    assert stats['nt_chapter_files']==260 and stats['nt_verse_records']==7939 and stats['swete_verse_records']==22609,stats
    return {'counts':dict(stats),'source_title_form_histogram':dict(sorted(source_forms.items())),'input_digest':inputs.hexdigest(),'signals':signals}

def controls():
    from copy import deepcopy
    sample={'literal':'of God','alignment':{'greek':[{'text':'Θεοῦ,','ids':['s1']}],'literal':[{'text':'of','ids':[]},{'text':'God','ids':['s1']}]}}
    assert literal_title_hits(sample)[1]==[]
    linked=deepcopy(sample)
    linked['literal']='of Θεοῦ,'
    linked['alignment']['literal'][1]['text']='Θεοῦ'
    unlinked=deepcopy(linked)
    unlinked['alignment']['literal'][1]['ids']=[]
    assert literal_title_hits(linked)[1]==literal_title_hits(unlinked)[1]==['θεου']
    assert words('ΚΎΡΙΟΣ· κύριος')==['κυριοσ','κυριοσ']
    assert set(words('Yahweh, YHWH; notYHWH'))&DIVINE_FORMS==DIVINE_FORMS
    return ['English negative','linked Greek echo','unlinked Greek echo','Greek accent/case/punctuation','standalone Hebrew-name spellings']

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('staged',type=Path)
    args=p.parse_args()
    result=check(args.staged)
    result['controls']=controls()
    print(json.dumps(result,ensure_ascii=False,indent=2))
    if result['signals']:raise SystemExit(1)
