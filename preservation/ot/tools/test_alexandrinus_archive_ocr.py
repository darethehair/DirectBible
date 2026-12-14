"""Independent feasibility test of Internet Archive OCR against pinned Greek text.
No Masoretica requests, page mappings, HTR anchors or production index writes.
"""
import argparse, collections, gzip, hashlib, json, re, random, unicodedata, xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import quote
import requests
import edlib

ITEM='codex-alexandrinus'
ROOT='https://archive.org'
SAMPLE={22,88,149,150,151,152,153,154,155,156}
GREEK=set('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ')
CONFUSIONS=str.maketrans('ABCEHIKMNOPTYXZ','ΑΒϹΕΗΙΚΜΝΟΡΤΥΧΖ')
def norm(s,ocr=False):
    s=unicodedata.normalize('NFD',s.upper()).replace('Ϲ','Σ').replace('ϲ','Σ')
    if ocr:s=s.translate(CONFUSIONS).replace('Ϲ','Σ')
    return ''.join(c for c in s if c in GREEK)
def local(e):return e.tag.split('}')[-1]
def acquire(out):
    session=requests.Session()
    session.headers['User-Agent']='DGTBible-OT independent OCR alignment feasibility research'
    meta=session.get(f'{ROOT}/metadata/{ITEM}',timeout=40);meta.raise_for_status()
    files=meta.json()['files']
    candidates=[f for f in files if f['name'].endswith('_djvu.xml')]
    print('OCR INVENTORY',json.dumps([{k:f.get(k) for k in ('name','size','format','sha1')} for f in files if any(s in f['name'] for s in ('djvu','hocr','chocr','scandata'))]),flush=True)
    if len(candidates)!=1:raise ValueError('Expected a unique positional DjVu XML file')
    f=candidates[0]
    if int(f.get('size',0))>150_000_000:raise ValueError('XML exceeds pilot download limit')
    path=out/'archive-ocr.xml'
    sha=hashlib.sha1()
    with session.get(f'{ROOT}/download/{ITEM}/'+quote(f['name'],safe=''),stream=True,timeout=(20,100)) as response:
        response.raise_for_status()
        size=0
        with path.open('wb') as w:
            for chunk in response.iter_content(1048576):
                size+=len(chunk)
                if size>150_000_000:raise ValueError('Download limit exceeded')
                sha.update(chunk);w.write(chunk)
    if f.get('sha1') and sha.hexdigest()!=f['sha1']:raise ValueError('Source hash mismatch')
    print('OCR SOURCE',json.dumps({'name':f['name'],'size':size,'sha1':sha.hexdigest()}),flush=True)
    return path
def page_lines(obj):
    W,H=int(obj.attrib['width']),int(obj.attrib['height'])
    rows=[]
    for line in obj.iter():
        if local(line)!='LINE':continue
        words=[]
        for w in line.iter():
            if local(w)!='WORD' or not w.get('coords'):continue
            text=norm(''.join(w.itertext()),True)
            if not text:continue
            a=[int(x) for x in w.get('coords').split(',')[:4]]
            if len(a)!=4:continue
            x,y,X,Y=min(a[0],a[2])/W,min(a[1],a[3])/H,max(a[0],a[2])/W,max(a[1],a[3])/H
            if not (0<=x<X<=1 and 0<=y<Y<=1):continue
            words.append((x,y,X,Y,text))
        # Split OCR rows spanning both columns at the gutter.
        for col in (0,1):
            w=[b for b in words if ((b[0]+b[2])/2>=.5)==bool(col)]
            if not w:continue
            w.sort()
            box=[min(b[0] for b in w),min(b[1] for b in w),max(b[2] for b in w),max(b[3] for b in w)]
            s=''.join(b[4] for b in w)
            if len(s)>=8:rows.append({'column':col,'box':box,'text':s})
    return sorted(rows,key=lambda l:(l['column'],(l['box'][1]+l['box'][3])/2)),[W,H]
def reference(corpus):
    books=collections.defaultdict(list)
    for v in json.loads(corpus.read_text())['verses']:
        if not any(t.get('language')=='grc' for t in v.get('source_tokens',[])):continue
        if '/swete-old-greek/' in v.get('id',''):continue
        m=re.fullmatch(r'(.+?) (\d+):(\d+)',v.get('native_reference',''))
        if not m:continue
        text=norm(v.get('source_text') or ''.join(t['surface'] for t in v['source_tokens']))
        if text:books[m[1]].append((int(m[2]),int(m[3]),text))
    out={}
    for book,vs in books.items():
        vs.sort()
        text='';refs=[]
        for c,v,s in vs:
            start=len(text);text+=s;refs.append((start,len(text),f'{book} {c}:{v}'))
        out[book]=(text,refs)
    return out
# Unicode characters must be converted to a one-byte alphabet for edit
# distance. Edlib's Python interface is exercised by exact and noisy controls.
# Confusion folding is symmetric: it is used for both OCR and reference text.
ALPHABET='ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'
ASCII=dict(zip(ALPHABET,'ABCDEFGHIJKLMNOPQRSTUVWX'))
FOLD=str.maketrans({'Η':'Ι','Υ':'Ι','Ο':'Ω','Ε':'Α','Ν':'Μ','Ρ':'Β','Δ':'Λ','Γ':'Τ'})
def encode(s,fold=False):
    return ''.join(ASCII[c] for c in (s.translate(FOLD) if fold else s) if c in ASCII)
def build_index(books,k,fold):
    idx=collections.defaultdict(list)
    for b,(s,refs) in books.items():
        t=encode(s,fold)
        for i in range(len(t)-k+1):
            g=t[i:i+k]
            if len(idx[g])<81:idx[g].append((b,i))
    return idx
def candidate_windows(q,idx,k,limit=16):
    votes=collections.Counter()
    # Use neighboring offset bins because inserts/deletions drift the offset.
    for i in range(len(q)-k+1):
        hits=idx.get(q[i:i+k],())
        if len(hits)>80:continue
        for b,pos in hits:
            bucket=round((pos-i)/120)
            votes[b,bucket]+=1
    result=[]
    for (b,bucket),v in votes.most_common():
        if v<2:break
        if any(b==r[0] and abs(bucket-r[1])<=1 for r in result):continue
        result.append((b,bucket,v))
        if len(result)>=limit:break
    return result
def align(q,books,models):
    if len(q)<35:return None
    raw=encode(q);scores=[]
    for name,k,fold,idx in models:
        query=encode(q,fold)
        for b,bucket,votes in candidate_windows(query,idx,k):
            text,refs=books[b]
            lo=max(0,bucket*120-240)
            hi=min(len(text),bucket*120+len(q)+240)
            if hi<=lo:continue
            target=encode(text[lo:hi],fold)
            a=edlib.align(query,target,mode='HW',task='locations',k=round(len(q)*.70))
            if a['editDistance']<0 or not a['locations']:continue
            start,end=a['locations'][0]
            if start is None or end<start:continue
            # Score all candidate locations in the original, unfolded alphabet.
            # Folded matches must not masquerade as exact-text recognition.
            t=encode(text[lo+start:lo+end+1])
            e=edlib.align(raw,t,mode='NW',task='distance')['editDistance']
            scores.append({'book':b,'start':lo+start,'end':lo+end+1,
                'identity':1-e/max(len(raw),len(t)),
                'foldedIdentity':1-a['editDistance']/max(len(q),len(t)),
                'seeds':votes,'method':name})
    if not scores:return None
    scores.sort(key=lambda x:(x['identity'],x['seeds']),reverse=True)
    best=scores[0]
    alternatives=[x for x in scores[1:] if x['book']!=best['book'] or abs(x['start']-best['start'])>max(30,len(q)*.6)]
    best['margin']=best['identity']-(alternatives[0]['identity'] if alternatives else 0)
    best['references']=[r for a,b,r in books[best['book']][1] if b>best['start'] and a<best['end']]
    return best
def controls(books,models):
    rng=random.Random(12345)
    tests=[]
    for b,(s,_) in books.items():
        if len(s)<1000:continue
        pos=len(s)//3;original=s[pos:pos+180]
        for rate in (0,.20,.40):
            noisy=''.join(rng.choice(ALPHABET) if rng.random()<rate else ch for ch in original)
            a=align(noisy,books,models)
            ok=bool(a and a['book']==b and abs(a['start']-pos)<20)
            tests.append({'book':b,'noise':rate,'correct':ok,'identity':a['identity'] if a else None})
    print('CONTROL SUMMARY',json.dumps(tests),flush=True)
    if not all(t['correct'] for t in tests if t['noise']==0):raise ValueError('Exact-text alignment control failed')
    return tests
def main():
    p=argparse.ArgumentParser();p.add_argument('corpus',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    xml=acquire(a.out)
    books=reference(a.corpus)
    models=[(name,k,fold,build_index(books,k,fold)) for name,k,fold in [('exact5',5,False),('exact4',4,False),('folded5',5,True)]]
    print('REFERENCE',json.dumps({b:{'letters':len(t),'verses':len(r)} for b,(t,r) in books.items()}),flush=True)
    tests=controls(books,models)
    report=[];n=0
    # Positional OCR can contain accidental Latin characters and Greek
    # recognition errors. Use long blocks to discourage random short matches.
    for event,obj in ET.iterparse(xml,events=('end',)):
        if local(obj)!='OBJECT':continue
        leaf=n;n+=1
        if leaf not in SAMPLE:obj.clear();continue
        rows,size=page_lines(obj);blocks=[]
        for col in (0,1):
            lines=[l for l in rows if l['column']==col]
            for i in range(0,len(lines),5):
                group=lines[i:i+8];q=''.join(l['text'] for l in group)
                if len(q)<80:continue
                match=align(q,books,models)
                if match:
                    match.update({'column':col,'rows':len(group),'ocrLetters':len(q),
                        'box':[min(l['box'][0] for l in group),min(l['box'][1] for l in group),max(l['box'][2] for l in group),max(l['box'][3] for l in group)]})
                    match['candidate']=match['identity']>=.65 and match['seeds']>=5 and match['margin']>=.08
                    blocks.append(match)
        accepted=[b for b in blocks if b['candidate']]
        # Independent continuity check: neighbors must agree in book and
        # proceed forward at plausible manuscript-reading speed.
        for j,b in enumerate(accepted):
            b['continuity']=any(c is not b and c['book']==b['book'] and c['column']==b['column']
                and 0<abs(c['start']-b['start'])<max(400,b['ocrLetters']*3)
                and (c['start']-b['start'])*(c['box'][1]-b['box'][1])>0 for c in accepted)
        rec={'leaf':leaf,'imageSize':size,'ocrLines':len(rows),'ocrLetters':sum(len(l['text']) for l in rows),
            'matchedBlocks':len(blocks),'candidateBlocks':len(accepted),'continuityBlocks':sum(b['continuity'] for b in accepted),
            'bestIdentity':max((b['identity'] for b in blocks),default=0),
            'medianIdentity':sorted([b['identity'] for b in blocks])[len(blocks)//2] if blocks else 0,
            'candidateReferences':sorted({r for b in accepted for r in b['references']}),'blocks':blocks}
        report.append(rec)
        print('PAGE RESULT',json.dumps({k:v for k,v in rec.items() if k!='blocks'}),flush=True)
        if leaf==152:
            print('TARGET CANDIDATES',json.dumps(accepted),flush=True)
            # Brief diagnostic excerpts only, not the full derived OCR text.
            print('OCR SAMPLE',json.dumps([l['text'][:45] for l in rows[:5]],ensure_ascii=False),flush=True)
        obj.clear()
        if leaf>=max(SAMPLE):break
    (a.out/'report.json').write_text(json.dumps({'controls':tests,'pages':report},indent=2))
    xml.unlink()
    print('PILOT SUMMARY',json.dumps({'samplePages':len(report),'candidatePages':sum(r['candidateBlocks']>0 for r in report),
        'candidateBlocks':sum(r['candidateBlocks'] for r in report),'continuityBlocks':sum(r['continuityBlocks'] for r in report),
        'bestIdentity':max((r['bestIdentity'] for r in report),default=0),
        'targetFound':any(r['leaf']==152 and any(re.search(r'12:8$',s) for s in r['candidateReferences']) for r in report)}),flush=True)
    if len(report)!=len(SAMPLE):raise SystemExit('Incomplete OCR page sample')
if __name__=='__main__':main()
