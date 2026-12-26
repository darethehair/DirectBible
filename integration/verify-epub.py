"""Independent structural verification of browser-generated EPUBs."""
import json, sys, zipfile, xml.etree.ElementTree as E
from urllib.parse import urlsplit, unquote
from pathlib import PurePosixPath
ns={'x':'http://www.w3.org/1999/xhtml','o':'http://www.idpf.org/2007/opf'}
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    first=z.infolist()[0]
    assert first.filename=='mimetype' and first.compress_type==zipfile.ZIP_STORED and not first.extra
    assert z.read('mimetype')==b'application/epub+zip'
    assert len(set(z.namelist()))==len(z.namelist())
    container=E.fromstring(z.read('META-INF/container.xml'))
    assert container.find('.//{*}rootfile').get('full-path')=='EPUB/package.opf'
    opf=E.fromstring(z.read('EPUB/package.opf'))
    manifest={e.get('id'):e.get('href') for e in opf.findall('o:manifest/o:item',ns)}
    spine=[manifest[e.get('idref')] for e in opf.findall('o:spine/o:itemref',ns)]
    assert spine and len(set(spine))==len(spine)
    docs={p:E.fromstring(z.read('EPUB/'+p)) for p in manifest.values() if p.endswith('.xhtml')}
    ids={}
    for path,d in docs.items():
        values=[e.get('id') for e in d.iter() if e.get('id')]
        assert len(values)==len(set(values))
        ids[path]=set(values)
    links=0
    for path,d in docs.items():
        for a in d.findall('.//x:a',ns):
            h=a.get('href')
            if not h: continue
            u=urlsplit(h)
            if u.scheme: assert u.scheme in ('http','https'); continue
            dest=str(PurePosixPath(path).parent / unquote(u.path)) if u.path else path
            assert dest in docs, (path,h)
            if u.fragment:
                assert unquote(u.fragment) in ids[dest],(path,h)
                links+=1
    toc=docs['nav.xhtml'].findall('.//x:a',ns)
    assert [a.get('href') for a in toc]==spine
    nt=ot=rtl=scroll=scroll_gaps=0; chapters=[]; texts=[]
    for p in spine:
        d=docs[p]
        for e in d.iter():
            cls=e.get('class','').split()
            if 'reading-paragraph' in cls: nt+=sum(1 for v in e.findall('x:span',ns) if v.get('id'))
            if 'ot-reading-paragraph' in cls: ot+=sum(1 for v in e.findall('x:span',ns) if v.get('id'))
            if 'scroll-reading-paragraph' in cls: scroll+=sum(1 for v in e.findall('x:span',ns) if v.get('id'))
            if 'scroll-verse-block' in cls: scroll+=1
            if 'scroll-transcription-gap' in cls: scroll_gaps+=1
            if 'chapter-heading' in cls: chapters.append(''.join(e.itertext()))
            if e.get('dir')=='rtl': rtl+=1
        if len(texts)<10: texts.append(' '.join(d.itertext()))
    # Preserve short note exports in full; cap the diagnostic JSON for whole Bibles.
    print(json.dumps(dict(nt=nt,ot=ot,scroll=scroll,scrollGaps=scroll_gaps,rtl=rtl,chapters=chapters,sections=len(spine),internalLinks=links,text=' '.join(texts)[:100000]),ensure_ascii=False))
