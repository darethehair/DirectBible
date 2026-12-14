// Run experimental joint-column detector on Pillow-resized RGBA pixels.
// The tiny canvas adapter only provides the pixels; no browser or AI.
import {readFileSync} from 'node:fs';
import {detectInk as baseline} from './sinaiticus-geometry-joint.mjs';
import {detectInk as revised} from './sinaiticus-geometry-joint-v3.mjs';
const detectInk=process.argv.includes('--baseline')?baseline:revised;
const [id,w,h,file]=process.argv.slice(2);
const pixels=readFileSync(file);
if(+w!==800||pixels.length!==+w*+h*4)throw Error('Invalid RGBA input');
globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){return {data:pixels}}})})};
const start=performance.now();
// Preserve successful standard fits. Only try moderate local-contrast
// profiles when the original detector fails or cannot fit all columns.
// A lower brightness threshold alone cannot make an empty column pass.
const profiles=[
 {name:'standard',columnDelta:20,rowDelta:18,maxGrey:160},
 {name:'light-ink',columnDelta:16,rowDelta:14,maxGrey:195},
 {name:'faded-ink',columnDelta:11,rowDelta:10,maxGrey:220}
];
const attempts=[];
let accepted=null,partial=null;
for(const profile of profiles){
 try{
  const geometry=detectInk({naturalWidth:+w,naturalHeight:+h},id,profile);
  const full_rows=geometry.columns.filter(c=>c.rows?.length===49).length;
  const row_support=geometry.columns.map(c=>c.rowSupport);
  const rowGate=profile.name==='standard'||row_support.every(n=>n>=32);
  attempts.push({profile:profile.name,full_rows,row_support,row_gate:rowGate});
  const candidate={geometry,full_rows,row_support,gutter_ratios:geometry.gutterRatios,column_bounds:geometry.columns.map(c=>[Math.round(c.x),Math.round(c.x+c.width)])};
  if(profile.name==='standard')partial=candidate;
  if(full_rows===4&&rowGate){accepted=candidate;break;}
 }catch(e){attempts.push({profile:profile.name,error:e.message});}
}
if(accepted||partial)console.log(JSON.stringify({...accepted||partial,detector_ms:performance.now()-start,attempts}));
else console.log(JSON.stringify({error:'No defensible geometry',detector_ms:performance.now()-start,attempts}));
