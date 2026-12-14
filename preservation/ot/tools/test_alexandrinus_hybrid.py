"""Small independent Alexandrinus geometry and held-out HTR experiment.
No OCR, upstream estimation code, or production index updates.
Run against the existing licensed HTR snapshot and native Swete corpus.
"""
import argparse
import json
import math
import re
import time
import unicodedata
from pathlib import Path

import cv2
import numpy as np
import requests
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks

RANGES = [
    (149, 9,17,10,14), (150,10,14,11,20), (151,11,20,11,43),
    (152,11,43,13,8), (153,13,8,13,32), (154,13,32,13,54),
    (155,13,54,14,16), (156,14,16,14,37),
]
TARGET = (12,8)
SESSION = requests.Session()
SESSION.headers['User-Agent'] = 'DGTBible-OT manuscript geometry pilot (small research sample)'
def fetch_image(url):
    for i in range(3):
        try:
            r = SESSION.get(url, timeout=50)
            r.raise_for_status()
            im = cv2.imdecode(np.frombuffer(r.content,np.uint8),cv2.IMREAD_GRAYSCALE)
            if im is None or min(im.shape)<400:
                raise ValueError('No usable photograph')
            return im
        except Exception:
            if i==2: raise
            time.sleep(2**i)
def resize(im, w=1100):
    return cv2.resize(im,(w,round(im.shape[0]*w/im.shape[1])),interpolation=cv2.INTER_AREA)
def registration(source,target):
    # Independently register the public reference scan to the exact IA image
    # used by the reader. Normalize both images before matching features.
    a,b=resize(source),resize(target)
    orb=cv2.SIFT_create(nfeatures=6500,contrastThreshold=.025)
    ka,da=orb.detectAndCompute(a,None);kb,db=orb.detectAndCompute(b,None)
    if da is None or db is None: return None,{'reason':'no descriptors'}
    pairs=cv2.BFMatcher().knnMatch(da,db,k=2)
    good=[m for pair in pairs if len(pair)==2 for m,n in [pair] if m.distance<.72*n.distance]
    if len(good)<20: return None,{'reason':'insufficient matches','matches':len(good)}
    x=np.float32([ka[m.queryIdx].pt for m in good]);y=np.float32([kb[m.trainIdx].pt for m in good])
    M,inliers=cv2.estimateAffine2D(x,y,method=cv2.RANSAC,ransacReprojThreshold=4)
    if M is None: return None,{'reason':'affine fit failed'}
    mask=inliers.ravel().astype(bool)
    residual=np.linalg.norm(x[mask]@M[:,:2].T+M[:,2]-y[mask],axis=1)
    spread=np.ptp(x[mask],axis=0)/[a.shape[1],a.shape[0]]
    info={'matches':len(good),'inliers':int(mask.sum()),'inlierRatio':float(mask.mean()),
          'medianResidualPx':float(np.median(residual)),'spread':spread.tolist()}
    N=np.diag([1/b.shape[1],1/b.shape[0],1])@np.vstack([M,[0,0,1]])@np.diag([a.shape[1],a.shape[0],1])
    info['normalizedTransform']=N[:2].tolist()
    if mask.sum()<20 or mask.mean()<.25 or min(spread)<.20 or np.median(residual)>3 or not .7<np.linalg.det(N[:2,:2])<1.4:
        info['reason']='registration quality guard';return None,info
    return N,info
def transform_rect(box,M):
    x,y,w,h=np.array(box)/100
    corners=np.array([[x,y,1],[x+w,y,1],[x,y+h,1],[x+w,y+h,1]])@M.T
    x,y=np.min(corners[:,:2],axis=0);r,b=np.max(corners[:,:2],axis=0)
    return [max(0,float(x)),max(0,float(y)),min(1,float(r))-max(0,float(x)),min(1,float(b))-max(0,float(y))]
def recover_periodic_rows(rows,H):
    """Conservative recovery of interrupted line sequences from periodic ink.
    Return an estimated grid only when it has substantial direct ink support.
    """
    positive=rows[rows>0]
    if len(positive)<100: raise ValueError('insufficient row ink')
    peaks,_=find_peaks(rows,distance=max(6,int(.0065*H)),
                       prominence=max(.8,np.percentile(positive,55)*.12))
    if len(peaks)<25: raise ValueError('insufficient recovery peaks')
    weights=np.sqrt(np.maximum(rows[peaks],.1))
    best=None
    # Search plausible line periods, then use circular phase agreement.
    # This permits skipped lines but does not treat a large gap as a new column.
    for period in np.arange(.009*H,.022*H,.15):
        phase_vector=np.sum(weights*np.exp(2j*np.pi*peaks/period))
        phase=(np.angle(phase_vector)/(2*np.pi)*period)%period
        residual=np.abs((peaks-phase+period/2)%period-period/2)
        matched=residual<=.24*period
        if matched.sum()<25:continue
        lattice=np.rint((peaks[matched]-phase)/period).astype(int)
        cells=np.unique(lattice)
        if len(cells)<25:continue
        # Prefer a period supported across most of the text block, not a harmonic.
        extent=int(cells[-1]-cells[0]+1)
        support=len(cells)/extent
        coherence=abs(phase_vector)/weights.sum()
        if not 35<=extent<=65 or support<.65:continue
        score=coherence*support*(weights[matched].sum()/weights.sum())
        if best is None or score>best[0]:
            best=(score,period,phase,cells,coherence,support)
    if best is None:raise ValueError('no adequately supported periodic grid')
    _,period,phase,cells,coherence,support=best
    if coherence<.27:raise ValueError('weak periodic line agreement')
    grid=phase+period*np.arange(cells[0],cells[-1]+1)
    if grid[0]<.09*H or grid[-1]>.94*H or grid[-1]-grid[0]<.48*H:
        raise ValueError('recovered text extent guard')
    # Refine individual rows to nearby ink peaks, retain grid for missed lines.
    result=[]
    for g in grid:
        near=peaks[np.abs(peaks-g)<.24*period]
        result.append(float(near[np.argmax(rows[near])]) if len(near) else float(g))
    return np.array(result),{'method':'periodic recovery','directSupport':float(support),
                              'coherence':float(coherence),'observedGridCells':len(cells),
                              'estimatedRows':len(grid)}

def geometry(im):
    # Adaptive local contrast removes page illumination; connected-component
    # size filtering suppresses page edges and large stains without recognizing text.
    im=resize(im);H,W=im.shape
    mask=cv2.adaptiveThreshold(im,255,cv2.ADAPTIVE_THRESH_GAUSSIAN_C,cv2.THRESH_BINARY_INV,35,10)
    n,labels,stats,centers=cv2.connectedComponentsWithStats(mask,8)
    keep=np.zeros(n,np.uint8)
    for i in range(1,n):
        x,y,w,h,a=stats[i]
        if 2<=w<=45 and 3<=h<=38 and 6<=a<=700 and .12<a/(w*h)<.95 and .06*W<x<.96*W and .09*H<y<.94*H:
            keep[i]=1
    ink=keep[labels]
    # Find dominant gutter close to the midpoint; avoid imposing a fixed column edge.
    projection=gaussian_filter1d(ink[int(.15*H):int(.85*H)].sum(axis=0).astype(float),6)
    lo,hi=int(.42*W),int(.59*W)
    gutter=lo+int(np.argmin(projection[lo:hi]))
    columns=[]
    for L,R in [(int(.06*W),gutter),(gutter,int(.95*W))]:
        # Robust horizontal text bounds from the central body, plus margins.
        block=ink[int(.15*H):int(.86*H),L:R]
        hist=block.sum(axis=0).astype(float)
        if hist.sum()<100: raise ValueError('insufficient column ink')
        cdf=np.cumsum(hist)/hist.sum()
        x0=L+int(np.searchsorted(cdf,.006));x1=L+int(np.searchsorted(cdf,.994))+1
        if x1-x0<.18*W: raise ValueError('column width guard')
        # Row projection is less sensitive to uneven inter-word spaces.
        rows=gaussian_filter1d(ink[:,x0:x1].sum(axis=1).astype(float),1.8)
        rows[:int(.10*H)]=0;rows[int(.91*H):]=0
        peaks,props=find_peaks(rows,distance=max(8,int(.0095*H)),prominence=max(2,np.percentile(rows[rows>0],65)*.26))
        quality={'method':'direct peaks'}
        if 30<=len(peaks)<=75:
            gaps=np.diff(peaks)
            split=np.where(gaps>max(.045*H,3*np.median(gaps)))[0]+1
            body=max(np.split(peaks,split),key=len)
            if 35<=len(body)<=65 and .008<float(np.median(np.diff(body)))/H<.025:
                peaks=body
            else:
                peaks,quality=recover_periodic_rows(rows,H)
        else:
            peaks,quality=recover_periodic_rows(rows,H)
        spacing=float(np.median(np.diff(peaks)))/H
        if not .008<spacing<.025:raise ValueError('line spacing guard')
        columns.append({'x':max(0,(x0-10)/W),'right':min(1,(x1+10)/W),'rows':(peaks/H).tolist(),'spacing':spacing,'quality':quality})
    return columns,im
def refnum(c,v):return int(c)*10000+int(v)
def load_lengths(path):
    data=json.loads(path.read_text());out={}
    for v in data['verses']:
        m=re.fullmatch(r'(?:Lev|Leviticus) (\d+):(\d+)',v.get('native_reference',''),re.I)
        if not m or not any(t.get('language')=='grc' for t in v.get('source_tokens',[])):continue
        text=v.get('source_text') or ''.join(t['surface'] for t in v['source_tokens'])
        letters=sum('GREEK' in unicodedata.name(c,'') and c.isalpha() for c in unicodedata.normalize('NFD',text))
        k=refnum(*m.groups())
        if k in out: raise ValueError('duplicate native verse '+str(k))
        out[k]=letters
    return out
def line_pos(box,cols):
    x,y,w,h=box;cx=x+w/2;cy=y+h/2
    ci=min(range(2),key=lambda i:abs(cx-(cols[i]['x']+cols[i]['right'])/2))
    c=cols[ci];rows=np.array(c['rows']);n=len(rows);i=float(np.interp(cy,rows,np.arange(n)))
    fraction=np.clip((cx-c['x'])/(c['right']-c['x']),0,1)
    return sum(len(a['rows']) for a in cols[:ci])+i+float(fraction)
def anchor_mid(boxes,cols):
    weights=[max(1e-6,w*h) for x,y,w,h in boxes]
    return float(np.average([line_pos(b,cols) for b in boxes],weights=weights))
def build_model(intervals,anchors,cols):
    N=sum(len(c['rows']) for c in cols)
    candidates=[((intervals[k][0]+intervals[k][1])/2,anchor_mid(boxes,cols),k) for k,boxes in anchors.items() if k in intervals]
    candidates.sort()
    # Longest monotone subsequence of reliable anchors: contradictory positions
    # are excluded, not allowed to move the reading sequence backward.
    dp=[]
    for i,(x,y,k) in enumerate(candidates):
        prev=[dp[j] for j in range(i) if candidates[j][1]+.25<y]
        dp.append((max(prev,key=len) if prev else [])+[i])
    chosen=[candidates[i] for i in max(dp,key=len)] if dp else []
    points=[(0,0)]+[(x,y) for x,y,k in chosen if 0<x<1 and 0<y<N]+[(1,N)]
    return points,[k for x,y,k in chosen]
def interpolate(f,points):return float(np.interp(f,[p[0] for p in points],[p[1] for p in points]))
def crops_for_interval(a,b,cols,points,context=2):
    lo=interpolate(a,points);hi=interpolate(b,points)
    lo=max(0,lo-context);hi=min(sum(len(c['rows']) for c in cols),hi+context)
    offset=0;out=[]
    for c in cols:
        rows=c['rows'];n=len(rows)
        A=max(0,lo-offset);B=min(n,hi-offset)
        if B>A:
            first=max(0,min(n-1,int(math.floor(A))))
            last=max(first,min(n-1,int(math.ceil(B)-1)))
            y=max(0,rows[first]-.70*c['spacing']);end=min(1,rows[last]+.70*c['spacing'])
            out.append([c['x'],y,c['right']-c['x'],end-y])
        offset+=n
    return out
def baseline(a,b):
    out=[]
    for col in range(2):
        lo=max(a,col/2);hi=min(b,(col+1)/2)
        if hi<=lo:continue
        top=.13+1.48*(lo-col/2);bottom=.13+1.48*(hi-col/2)
        y=max(.10,top-.055);end=min(.92,max(bottom+.05,y+.12))
        out.append([.085 if col==0 else .535,y,.375,end-y])
    return out
def area(b):return max(0,b[2])*max(0,b[3])
def intersect(a,b):
    return max(0,min(a[0]+a[2],b[0]+b[2])-max(a[0],b[0]))*max(0,min(a[1]+a[3],b[1]+b[3])-max(a[1],b[1]))
def score(pred,truth,cols):
    if not pred:return {'coverage':0,'errorLines':999,'area':0}
    coverage=sum(min(area(t),sum(intersect(p,t) for p in pred)) for t in truth)/sum(area(t) for t in truth)
    # Weighted center error in reading order, including incorrect columns.
    error=abs(anchor_mid(pred,cols)-anchor_mid(truth,cols))
    return {'coverage':float(coverage),'errorLines':float(error),'area':sum(map(area,pred))}
def draw_rect(im,box,color,thickness=2):
    H,W=im.shape[:2];x,y,w,h=box
    cv2.rectangle(im,(round(x*W),round(y*H)),(round((x+w)*W),round((y+h)*H)),color,thickness)
def main():
    p=argparse.ArgumentParser();p.add_argument('corpus',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    lens=load_lengths(args.corpus)
    raw=Path('pilot/demo/manuscript-engine/alexandrinus-index.mjs').read_text()
    index={p['page']:p for p in json.loads(raw.split('export default ',1)[1].strip().rstrip(';'))}
    margins=(2,3,4,5,6)
    methods=['baseline','geometry']+['hybrid_'+str(m) for m in margins]
    report={'pages':[],'holdouts':[],'target':None,'margins':list(margins)}
    for leaf,sc,sv,ec,ev in RANGES:
        pid='n'+str(leaf)
        rec={'page':pid};report['pages'].append(rec)
        try:
            photo=fetch_image('https://archive.org/download/codex-alexandrinus/page/'+pid+'.jpg')
            cols,small=geometry(photo);rec.update({'photoSize':[photo.shape[1],photo.shape[0]],'geometry':cols,'lineDetection':[dict(c['quality'],lines=len(c['rows'])) for c in cols]})
            M=None
            # Reference photograph comparison only, not a new HTR data download.
            try:
                source=fetch_image('https://www.masoretica.org/api/scan?source=alexandrinus&page='+str(leaf)+'&width=1200')
                M,info=registration(source,photo);rec['registration']=info
            except Exception as e:rec['registration']={'reason':str(e)}
            ks=sorted(k for k in lens if refnum(sc,sv)<=k<=refnum(ec,ev))
            if not ks or ks[0]!=refnum(sc,sv) or ks[-1]!=refnum(ec,ev):raise ValueError('incomplete source range')
            if any(k!=ks[i-1]+1 and not (k%10000==1 and k//10000==ks[i-1]//10000+1) for i,k in enumerate(ks) if i):raise ValueError('noncontiguous source range')
            total=sum(lens[k] for k in ks);before=0;intervals={}
            for k in ks:
                intervals[k]=(before/total,(before+lens[k])/total);before+=lens[k]
            anchors={}
            if M is not None:
                for ref,e in index.get(pid,{}).get('verses',{}).items():
                    m=re.fullmatch(r'Leviticus\|(\d+)\|(\d+)',ref,re.I)
                    if not m:continue
                    k=refnum(*m.groups())
                    if k not in intervals:continue
                    boxes=[transform_rect(z,M) for z in e['z']]
                    boxes=[b for b in boxes if area(b)>0]
                    if boxes:anchors[k]=boxes
            rec['registeredAnchors']=len(anchors);rec['referenceCount']=len(ks)
            N=sum(len(c['rows']) for c in cols)
            for k,truth in anchors.items():
                a,b=intervals[k]
                train={i:z for i,z in anchors.items() if i!=k}
                points,used=build_model(intervals,train,cols)
                candidates={'baseline':baseline(a,b),'geometry':crops_for_interval(a,b,cols,[(0,0),(1,N)])}
                candidates.update({'hybrid_'+str(m):crops_for_interval(a,b,cols,points,context=m) for m in margins})
                report['holdouts'].append({'page':pid,'ref':str(k//10000)+':'+str(k%10000),'trainingAnchors':len(used),
                    **{name:score(boxes,truth,cols) for name,boxes in candidates.items()}})
            # Artifact images permit independent visual inspection.
            overlay=cv2.cvtColor(small,cv2.COLOR_GRAY2BGR)
            for c in cols:
                for y in c['rows']:
                    cv2.line(overlay,(round(c['x']*small.shape[1]),round(y*small.shape[0])),
                             (round(c['right']*small.shape[1]),round(y*small.shape[0])),(110,180,80),1)
            for boxes in anchors.values():
                for box in boxes:draw_rect(overlay,box,(255,120,0),2)
            if leaf==152:
                k=refnum(*TARGET);a,b=intervals[k]
                points,used=build_model(intervals,anchors,cols)
                candidates={str(m):crops_for_interval(a,b,cols,points,context=m) for m in margins}
                candidate=candidates['4']
                report['target']={'page':pid,'ref':'Leviticus 12:8','baseline':baseline(a,b),'hybrid':candidate,
                                  'geometryOnly':crops_for_interval(a,b,cols,[(0,0),(1,N)]),
                                  'contextSweep':candidates,
                                  'usedAnchors':[str(k//10000)+':'+str(k%10000) for k in used],
                                  'anchorRefs':[str(k//10000)+':'+str(k%10000) for k in anchors]}
                for box in baseline(a,b):draw_rect(overlay,box,(0,0,255),3)
                for box in candidate:draw_rect(overlay,box,(0,220,255),3)
                target=cv2.cvtColor(small,cv2.COLOR_GRAY2BGR)
                for m,boxes in candidates.items():
                    for i,box in enumerate(boxes):
                        x,y,w,h=box;H,W=photo.shape[:2]
                        crop=photo[int(y*H):math.ceil((y+h)*H),int(x*W):math.ceil((x+w)*W)]
                        cv2.imwrite(str(args.output/f'{pid}-target-margin-{m}-{i}.png'),crop)
            cv2.imwrite(str(args.output/f'{pid}-geometry.png'),overlay)
        except Exception as e:rec['error']=str(e)
        print('PAGE',json.dumps({k:v for k,v in rec.items() if k!='geometry'}),flush=True)
    summaries={}
    for subset,rows in [('all',report['holdouts']),('with_training_anchors',[r for r in report['holdouts'] if r['trainingAnchors']])]:
        if rows:
            summaries[subset]={'n':len(rows)}
            for name in methods:
                stats={metric:float(np.mean([r[name][metric] for r in rows])) for metric in ['coverage','errorLines','area']}
                stats.update({'atLeast95Percent':sum(r[name]['coverage']>=.95 for r in rows),
                              'below50Percent':sum(r[name]['coverage']<.5 for r in rows),
                              'worstCoverage':min(r[name]['coverage'] for r in rows)})
                summaries[subset][name]=stats
    report['summary']=summaries
    (args.output/'report.json').write_text(json.dumps(report,indent=2))
    print('HOLDOUT SUMMARY',json.dumps(summaries),flush=True)
    print('TARGET',json.dumps(report['target']),flush=True)
    print('GEOMETRY COVERAGE',json.dumps({'passed':sum('error' not in p for p in report['pages']),'total':len(report['pages']),'failed':[p['page'] for p in report['pages'] if 'error' in p]}),flush=True)
    if not report['target'] or not report['target']['usedAnchors'] or not report['holdouts']:
        raise SystemExit('Insufficient registered anchors or target data; no production change')
if __name__=='__main__':main()
