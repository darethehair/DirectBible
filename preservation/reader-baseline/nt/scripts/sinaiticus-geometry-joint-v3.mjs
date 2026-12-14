// Joint column detection: all four columns share three low-ink gutters.
// Search around the expected gutter positions, then find the ink envelope
// inside each partition. No page-specific coordinates or verse exceptions.
export function jointColumns(proj,seed,w){
 const mean=(a,b)=>{a=Math.max(0,Math.floor(a));b=Math.min(w-1,Math.ceil(b));let s=0;for(let i=a;i<=b;i++)s+=proj[i];return s/Math.max(1,b-a+1)};
 const smooth=Array.from(proj,(_,i)=>mean(i-2,i+2));
 const expected=seed.xs.map(x=>(x+seed.width/2)*w/1000);
 const ideal=expected.slice(0,3).map((x,i)=>(x+expected[i+1])/2);
 const gutters=[];
 const metrics=[];
 for(const center of ideal){
  let best=null;
  for(let x=Math.round(center-.05*w);x<=Math.round(center+.05*w);x++){
   const v=mean(x-3,x+3);
   const shoulders=(mean(x-.055*w,x-.018*w)+mean(x+.018*w,x+.055*w))/2;
   if(shoulders<5)continue;
   const ratio=v/shoulders;
   const score=ratio+.12*Math.abs(x-center)/(.05*w);
   if(!best||score<best.score)best={x,ratio,score};
  }
  if(!best||best.ratio>.7)throw Error('No confident inter-column gutter');
  gutters.push(best.x);metrics.push(best.ratio);
 }
 const edges=[Math.max(2,Math.round(expected[0]-.13*w)),...gutters,Math.min(w-3,Math.round(expected[3]+.13*w))];
 const cols=[];
 for(let i=0;i<4;i++){
  const lo=edges[i]+1,hi=edges[i+1]-1;
  const sorted=smooth.slice(lo,hi+1).sort((a,b)=>a-b);
  const peak=sorted[Math.floor(sorted.length*.9)];
  if(peak<8)throw Error('Insufficient text contrast in column '+(i+1)+' (90th percentile '+peak.toFixed(1)+')');
  const threshold=Math.max(3,peak*.18);
  // Ignore isolated margin marks: an edge must have sustained ink in its
  // neighborhood. Padding recovers faint or protruding letter strokes.
  const active=[];
  for(let x=lo;x<=hi;x++){
   if(smooth[x]>=threshold&&mean(x-3,x+3)>=threshold)active.push(x);
  }
  if(!active.length)throw Error('No ink in column');
  // Group sustained ink into connected horizontal blocks. A distant
  // parchment edge or marginal annotation must not widen the main text.
  const blocks=[];
  const bridge=Math.round(.012*w);
  for(const x of active){
   const last=blocks.at(-1);
   if(last&&x-last.end<=bridge)last.end=x;
   else blocks.push({start:x,end:x});
  }
  for(const block of blocks){
   block.mass=0;
   for(let x=block.start;x<=block.end;x++)block.mass+=Math.min(smooth[x],peak*1.5);
  }
  const center=expected[i];
  const score=b=>b.mass*(1-.25*Math.min(1,Math.abs((b.start+b.end)/2-center)/(.1*w)));
  const core=blocks.reduce((a,b)=>score(a)>=score(b)?a:b);
  // Allow a larger gap only between substantial neighboring text fragments;
  // thin isolated outer strokes cannot be used to enlarge the crop.
  let left=core.start,right=core.end;
  for(const block of blocks){
   if(block===core||block.mass<core.mass*.08||block.end-block.start<.009*w)continue;
   if(block.end<left&&left-block.end<=.022*w)left=block.start;
   if(block.start>right&&block.start-right<=.022*w)right=block.end;
  }
  // Keep modest horizontal padding to include faint/extending strokes.
  const a=Math.max(lo,left-4),b=Math.min(hi,right+4);
  if(b-a<.065*w||b-a>.205*w)throw Error('Ambiguous main text width in column '+(i+1)+' ('+Math.round((b-a)*1000/w)+')');
  cols.push([a,b]);
 }
 return {cols,gutterRatios:metrics};
}
// Detection seeds remain narrow. For inaccessible images use a conservative
// envelope across the calibrated recto/verso layouts, rather than pretending
// that a fixed narrow column is an accurate boundary.
export function estimate(page){return page.endsWith('r')?{xs:[90,265,440,610],width:140,top:200,bottom:775}:{xs:[250,423,597,766],width:143,top:193,bottom:790}}
export function fallbackGeometry(page){
 const seed=estimate(page),recto=page.endsWith('r');
 const left=recto?[69,244,410,580]:[244,416,590,760];
 const right=recto?[239,414,594,759]:[437,610,781,961];
 return {...seed,columns:left.map((x,i)=>({x,width:right[i]-x,top:seed.top,bottom:seed.bottom}))};
}
// Measured from the published fol. 248v photograph (Q80-2v), not from
// a verse-specific offset. All four columns share this folio calibration.
export const calibratedQ802v={xs:[272,442,612,783],width:151,top:194,bottom:788,columns:[
 {x:272,width:152,top:194,bottom:788},
 {x:442,width:151,top:194,bottom:788},
 {x:612,width:153,top:194,bottom:788},
 {x:783,width:150,top:194,bottom:788}
]};
function columnGeo(g,j){return g.columns?.[j]||{x:g.xs[j],width:g.width,top:g.top,bottom:g.bottom}}
function lineBand(c,l){const b=c.rows;if(Array.isArray(b)&&b.length===49&&b.every((v,i)=>Number.isFinite(v)&&(!i||v>b[i-1]))){return [b[l-1],b[l]-b[l-1]]}const h=(c.bottom-c.top)/48;return [c.top+(l-1)*h,h]}
export function fitRows(signal,top,bottom,h){const nominal=(bottom-top)/47;let best=null;for(let f=.90;f<=1.101;f+=.0025){const step=nominal*f;for(let offset=-1.5;offset<=1.501;offset+=.10){const start=top+offset*nominal,end=start+47*step;if(start<2||end>h-3||Math.abs(end-bottom)>2.5*nominal)continue;let score=0,ink=0;for(let i=0;i<48;i++){const y=start+i*step;const center=(signal(y-step*.12)+2*signal(y)+signal(y+step*.12))/4;const gap=(signal(y-step*.48)+signal(y+step*.48))/2;score+=center-gap;ink+=center}score/=48; if(!best||score>best.score)best={start,step,score,ink:ink/48}}}if(!best||best.score<Math.max(.5,best.ink*.12))return {step:nominal,centers:Array.from({length:48},(_,i)=>top+i*nominal),confident:false};const {start,step}=best;const centers=Array.from({length:48},(_,i)=>{const y=start+i*step;let sum=0,weight=0;for(let d=-.24;d<=.241;d+=.06){const v=Math.max(0,signal(y+d*step));sum+=v*d*step;weight+=v}return y+(weight?sum/weight:0)});return {step,centers,confident:true}}
export function detectInk(im,photoPage,profile={columnDelta:20,rowDelta:18,maxGrey:160,name:'standard'}){const w=800,h=Math.round(im.naturalHeight*w/im.naturalWidth),cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,w,h);const d=ctx.getImageData(0,0,w,h).data;const grey=(x,y)=>{const i=(y*w+x)*4;return .299*d[i]+.587*d[i+1]+.114*d[i+2]};const seed=estimate(photoPage);const proj=new Float64Array(w);for(let x=2;x<w-2;x++){for(let y=Math.round(.21*h);y<.77*h;y++){const g=grey(x,y),bg=(grey(x,y-5)+grey(x,y+5))/2;if(bg-g>profile.columnDelta&&g<profile.maxGrey)proj[x]++}}const {cols,gutterRatios}=jointColumns(proj,seed,w);const rows=[];for(let y=Math.round(.12*h);y<.87*h;y++){let n=0;for(const [a,b] of cols)for(let x=a+2;x<b-2;x++){const g=grey(x,y),bg=(grey(x,Math.max(0,y-5))+grey(x,Math.min(h-1,y+5)))/2;if(bg-g>profile.rowDelta&&g<profile.maxGrey)n++}rows.push([y,n])}const peak=Math.max(...rows.map(r=>r[1]));const active=rows.filter(r=>r[1]>peak*.22);if(!active.length)throw Error('No text rows found');let top=active[0][0],bottom=active.at(-1)[0];if((bottom-top)/h<.43||(bottom-top)/h>.72)throw Error('Ambiguous text height');const result={profile:profile.name,gutterRatios,xs:cols.map(c=>c[0]*1000/w),width:cols.reduce((a,c)=>a+c[1]-c[0],0)*250/w,top:top*1000/h,bottom:bottom*1000/h};
result.columns=cols.map(([a,b])=>{const counts=new Float64Array(h);for(let y=Math.max(5,top-Math.ceil((bottom-top)/47*3));y<Math.min(h-5,bottom+Math.ceil((bottom-top)/47*3));y++){for(let x=a+2;x<b-2;x++){const g=grey(x,y),bg=(grey(x,y-5)+grey(x,y+5))/2;if(bg-g>profile.rowDelta&&g<profile.maxGrey)counts[y]++}}const nominal=(bottom-top)/47;const smooth=y=>{const k=Math.floor(y),f=y-k;const at=i=>(counts[i-1]+2*counts[i]+counts[i+1])/4||0;return at(k)*(1-f)+at(k+1)*f};const fit=fitRows(smooth,top,bottom,h);const step=fit.step,centers=fit.centers;const rowSupport=centers.filter(y=>smooth(y)>=Math.max(1,Math.max(smooth(y-step*.45),smooth(y+step*.45))*1.1)).length;const confident=fit.confident?48:0;const c={x:Math.max(0,a*1000/w),width:(b-a+1)*1000/w,rowSupport,top:result.top,bottom:result.bottom};if(c.width<60)c.width=60;if(c.x+c.width>1000)c.x=1000-c.width;if(confident>=40){const edges=[centers[0]-step/2,...centers.slice(1).map((v,i)=>(v+centers[i])/2),centers[47]+step/2].map(v=>Math.max(0,Math.min(1000,v*1000/h)));if(edges.every((v,i)=>!i||v>edges[i-1])){c.rows=edges;c.top=edges[0];c.bottom=edges[48]}}return c});return result}
