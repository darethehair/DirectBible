"""Fail-closed, exact admission validation; no network, no new image authority.
The source-only ledger must be updated deliberately after distinct rights and
visual review. A manifest's own assertion of 'cleared' is never sufficient.
"""
import gzip, hashlib, json, math, re, struct
from pathlib import Path
from urllib.parse import urlsplit

def need(ok, msg):
    if not ok: raise ValueError('Papyrus photo admission: '+msg)
def canonical(x): return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def digest(x): return hashlib.sha256(x).hexdigest()
def jsonfile(p):
    def pairs(a):
        d={}
        for k,v in a:
            need(k not in d,'duplicate JSON key '+k)
            d[k]=v
        return d
    return json.loads(p.read_bytes(),object_pairs_hook=pairs,parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Nonfinite JSON value')))
def https(v): return isinstance(v,str) and urlsplit(v).scheme=='https' and bool(urlsplit(v).hostname) and not urlsplit(v).username
def nonblank(v): return isinstance(v,str) and bool(v.strip())
def integer(n): return type(n) is int and n>0
def coords(v,n): return isinstance(v,list) and len(v)==n and all(type(i) in (int,float) and math.isfinite(i) and 0<=i<=1 for i in v)
def rect(v): return coords(v,4) and v[2]>0 and v[3]>0 and v[0]+v[2]<=1.00000001 and v[1]+v[3]<=1.00000001
def review(r): return isinstance(r,dict) and all(nonblank(r.get(k)) for k in ('method','evidence','reviewer'))

def image_dimensions(data,media):
    if media=='image/jpeg':
        need(data[:2]==b'\xff\xd8','wrong JPEG signature')
        i=2
        while i<len(data)-8:
            need(data[i]==255,'malformed JPEG markers')
            while i<len(data) and data[i]==255:i+=1
            m=data[i];i+=1
            if m in (0xD8,0xD9,0x01) or 0xD0<=m<=0xD7:continue
            if m==0xDA:break
            length=int.from_bytes(data[i:i+2],'big')
            need(length>=2 and i+length<=len(data),'malformed JPEG segment')
            if m in (0xC0,0xC1,0xC2,0xC3,0xC5,0xC6,0xC7,0xC9,0xCA,0xCB,0xCD,0xCE,0xCF):
                need(length>=8,'short JPEG dimensions')
                h,w=struct.unpack('>HH',data[i+3:i+7]);return w,h
            i+=length
        raise ValueError('Missing JPEG dimensions')
    need(media=='image/webp' and data[:4]==b'RIFF' and data[8:12]==b'WEBP' and int.from_bytes(data[4:8],'little')+8==len(data),'invalid WebP header')
    i=12
    while i<len(data)-8:
        kind=data[i:i+4];size=int.from_bytes(data[i+4:i+8],'little');part=data[i+8:i+8+size]
        need(len(part)==size,'truncated WebP chunk')
        if kind==b'VP8X':
            need(size==10 and not (part[0]&2),'animated or malformed WebP')
            return int.from_bytes(part[4:7],'little')+1,int.from_bytes(part[7:10],'little')+1
        if kind==b'VP8L':
            need(size>=5 and part[0]==47,'malformed lossless WebP')
            v=int.from_bytes(part[1:5],'little');return (v&0x3fff)+1,((v>>14)&0x3fff)+1
        if kind==b'VP8 ':
            need(size>=10 and part[3:6]==b'\x9d\x01\x2a','malformed lossy WebP')
            return int.from_bytes(part[6:8],'little')&0x3fff,int.from_bytes(part[8:10],'little')&0x3fff
        i+=8+size+(size&1)
    raise ValueError('Missing WebP dimensions')

def validate(photos,ledger,text_data):
    photos,ledger,text_data=map(Path,(photos,ledger,text_data))
    if not photos.exists():
        need(not ledger.exists(),'ledger provided without manifest')
        return {}
    need(photos.is_dir() and not photos.is_symlink(),'file/symlink photo directory')
    need(all(not p.is_symlink() for p in photos.rglob('*')),'photo directory symlink')
    m=jsonfile(photos/'index.json')
    need(m.keys()=={'schema','witnesses'} and m['schema']==1 and isinstance(m['witnesses'],dict),'invalid manifest')
    if m['witnesses']:
        pin=jsonfile(ledger);need(pin.get('schema')==1 and isinstance(pin.get('witnesses'),dict),'missing explicit admission ledger')
        need(set(pin['witnesses'])==set(m['witnesses']),'witness ledger mismatch')
    else:
        need(not ledger.exists() or not jsonfile(ledger).get('witnesses'),'unexpected nonempty ledger')
        pin={'witnesses':{}}
    admitted=text_data/'index.json';index=jsonfile(admitted)
    assets={}
    def asset(a):
        path=a.get('asset');need(isinstance(path,str) and re.fullmatch(r'media/[A-Za-z0-9][A-Za-z0-9_-]*\.(?:jpg|webp)',path),'invalid media path')
        need(path not in assets,'duplicate asset '+path)
        need(a.get('mediaType')==('image/jpeg' if path.endswith('.jpg') else 'image/webp'),'media type mismatch')
        need(integer(a.get('width')) and integer(a.get('height')) and integer(a.get('bytes')),'invalid asset dimensions or length')
        b=(photos/path).read_bytes()
        need(len(b)==a['bytes'] and digest(b)==a['sha256'],'media checksum '+path)
        need(image_dimensions(b,a['mediaType'])==(a['width'],a['height']),'media dimension mismatch '+path)
        assets[path]=a['sha256']
    for witness,row in m['witnesses'].items():
        need(re.fullmatch(r'P[1-9][0-9]*',witness) and witness in index['witnesses'],'unknown/unadmitted text witness '+witness)
        p=pin['witnesses'][witness]
        need(digest(canonical(row))==p['manifestWitnessSHA256'] and nonblank(p.get('rightsReview')) and nonblank(p.get('scope')),'exact independently admitted manifest changed '+witness)
        need(row.keys()=={'officialUrl','leaves','groups'} and https(row['officialUrl']) and isinstance(row['leaves'],list) and row['leaves'] and isinstance(row['groups'],dict),'invalid witness metadata '+witness)
        leafids=set()
        for leaf in row['leaves']:
            lid=leaf.get('id');need(nonblank(lid) and lid not in leafids,'invalid duplicate leaf')
            leafids.add(lid)
            need(nonblank(leaf.get('shelfmark')) and nonblank(leaf.get('side')) and https(leaf.get('officialUrl')),'leaf source identification')
            r=leaf.get('rights',{})
            need(r.get('status')=='cleared' and r.get('display') is True and r.get('offline') is True and r.get('export') is False and nonblank(r.get('license')) and nonblank(r.get('credit')) and https(r.get('evidenceUrl')),'rights-held, incomplete or unsupported use')
            if r.get('noncommercial') is True:need(p['scope']=='free-noncommercial-only','noncommercial restriction scope missing')
            asset(leaf)
            if 'thumbnail' in leaf:asset(leaf['thumbnail'])
        if row['groups']:
            datafile=index['witnesses'][witness];raw=(text_data/datafile['file']).read_bytes()
            need(digest(raw)==datafile['sha256'],'wrong text data checksum')
            doc=json.loads(gzip.decompress(raw));textgroups={g['id']:g for g in doc['groups']}
            for gid,g in row['groups'].items():
                t=textgroups.get(gid);need(t and t['counts']['survivingIdentifiable']>0 and g.get('sourceGroupSha256')==t['sourceGroupSha256'],'unadmitted/mismatched source group '+gid)
                need(isinstance(g.get('regions'),list) and g['regions'],'missing regions')
                words={w['id']:w for w in t['words']}
                for reg in g['regions']:
                    need(reg.get('leafId') in leafids and reg.get('status')=='verified' and rect(reg.get('area')) and review(reg.get('review')),'unverified region '+gid)
                    need(isinstance(reg.get('words'),list),'bad word data')
                    for word in reg['words']:
                        w=words.get(word.get('nodeId'));indices=word.get('glyphIndices')
                        need(w and word.get('status')=='verified' and rect(word.get('box')) and review(word.get('review')),'unverified/wrong source token '+gid)
                        need(isinstance(indices,list) and indices and len(indices)==len(set(indices)) and all(type(i) is int and 0<=i<len(w['glyphs']) and w['glyphs'][i]['condition'] in ('present','damaged') for i in indices),'non-surviving or invalid glyph geometry')
                        need(word.get('sourceOffsets')==[w['glyphs'][i]['sourceOffset'] for i in indices],'wrong source offsets')
                        if 'polygon' in word:need(isinstance(word['polygon'],list) and len(word['polygon'])>=3 and all(coords(p,2) for p in word['polygon']),'bad polygon')
    actual={p.relative_to(photos).as_posix() for p in photos.rglob('*') if p.is_file()}
    need(actual=={'index.json'}|set(assets),'unlisted or missing photo asset')
    return assets
