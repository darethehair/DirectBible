// Separate image evidence. Text source, text review and export do not depend on photos.
const NS='http://www.w3.org/2000/svg',PATH=/^media\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:webp|jpe?g|png)$/i,ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,160}$/,SHA=/^[a-f0-9]{64}$/,MIME=/^image\/(webp|jpeg|png)$/;
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=x=>typeof x==='string'&&x.trim().length>0;
const https=x=>{try{const u=new URL(x);return typeof x==='string'&&u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
export const validPhotoBox=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]>=0&&b[1]>=0&&b[2]>0&&b[3]>0&&b[0]+b[2]<=1+1e-9&&b[1]+b[3]<=1+1e-9;
const within=(r,b)=>b[0]>=r[0]-1e-9&&b[1]>=r[1]-1e-9&&b[0]+b[2]<=r[0]+r[2]+1e-9&&b[1]+b[3]<=r[1]+r[3]+1e-9;
const proof=r=>obj(r)&&str(r.method)&&str(r.evidence)&&str(r.reviewer);
const pin=a=>obj(a)&&PATH.test(a.asset??'')&&SHA.test(a.sha256??'')&&Number.isSafeInteger(a.bytes)&&a.bytes>0&&a.bytes<=60_000_000&&Number.isSafeInteger(a.width)&&Number.isSafeInteger(a.height)&&a.width>0&&a.height>0&&a.width*a.height<=120_000_000&&MIME.test(a.mediaType??'');
const cleared=l=>obj(l?.rights)&&l.rights.status==='cleared'&&l.rights.display===true&&l.rights.offline===true&&typeof l.rights.export==='boolean'&&str(l.rights.license)&&str(l.rights.credit)&&https(l.rights.evidenceUrl)&&(!/(?:^|[- ])NC(?:[- /]|$)|noncommercial/i.test(l.rights.license)||(l.rights.noncommercial===true||l.rights.noncommercialOnly===true))&&(!l.rights.licenseStatements||(Array.isArray(l.rights.licenseStatements)&&l.rights.licenseStatements.every(s=>obj(s)&&str(s.license)&&https(s.url)&&str(s.scope??s.relationship)&&(!s.evidenceUrl||https(s.evidenceUrl)))))&&pin(l)&&(!l.thumbnail||pin(l.thumbnail));
export function validatePhotoIndex(x){
 if(!obj(x)||x.schema!==1||!obj(x.witnesses))throw Error('Invalid photo index.');
 const out={schema:1,witnesses:Object.create(null)};
 for(const [name,w] of Object.entries(x.witnesses)){
  if(!/^P[1-9]\d{0,3}[a-z]?$/i.test(name)||!obj(w)||!https(w.officialUrl)||!Array.isArray(w.leaves)||!obj(w.groups??{}))throw Error('Invalid witness photo record: '+name);
  const leaves=new Map();
  for(const l of w.leaves){
   if(!obj(l)||!ID.test(l.id??'')||leaves.has(l.id)||!str(l.side)||!str(l.shelfmark)||!https(l.officialUrl??w.officialUrl)||!obj(l.rights)||!['cleared','held','online-only'].includes(l.rights.status))throw Error('Invalid photo leaf: '+name);
   if(l.rights.status==='cleared'&&!cleared(l))throw Error('Cleared photo leaf lacks reproducible local/offline display rights: '+name+'/'+l.id);
   leaves.set(l.id,l);
  }
  const groups=new Map();
  for(const [id,g] of Object.entries(w.groups??{})){
   if(!id.startsWith('papyrus/cntr/'+name+'/')||!obj(g)||!SHA.test(g.sourceGroupSha256??'')||!Array.isArray(g.regions))throw Error('Invalid photo group: '+id);
   for(const r of g.regions){
    if(!obj(r)||!leaves.has(r.leafId)||!validPhotoBox(r.area)||!['verified','provisional'].includes(r.status)||!Array.isArray(r.words??[]))throw Error('Invalid region: '+id);
    if(r.status==='verified'&&!proof(r.review))throw Error('Missing geometry evidence: '+id);
    const seen=new Set();
    for(const a of r.words??[]){
     if(!obj(a)||!str(a.nodeId)||!a.nodeId.startsWith(id+'/')||!validPhotoBox(a.box)||!within(r.area,a.box)||!['verified','provisional'].includes(a.status))throw Error('Invalid word area: '+id);
     const k=a.nodeId+'|'+JSON.stringify(a.box);if(seen.has(k))throw Error('Duplicate word area: '+id);seen.add(k);
     if(a.status==='verified'&&(!proof(a.review)||r.status!=='verified'))throw Error('Unverified surrounding region: '+id);
    }
   }
   groups.set(id,g);
  }
  out.witnesses[name]={officialUrl:w.officialUrl,leaves,groups};
 }
 return out;
}
const base=new URL('./photos/',import.meta.url);let indexPromise;
async function fetchIndex(){return indexPromise??=(fetch(new URL('index.json',base),{credentials:'same-origin',redirect:'error'}).then(r=>{if(!r.ok)throw Error('Photo index unavailable');return r.json()}).then(validatePhotoIndex).catch(e=>{indexPromise=null;throw e}))}
const el=(d,t,s)=>{const n=d.createElement(t);if(s!==undefined)n.textContent=s;return n};
const svg=(d,t,attrs)=>{const n=d.createElementNS(NS,t);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n};
const CSS='.db-papyrus-photo{min-width:0;max-width:100%;margin:.45rem 0;border:1px solid var(--line,#bbb);border-radius:.45rem;padding:.45rem .6rem;font:normal .83rem/1.45 system-ui,sans-serif;overflow-wrap:anywhere}.db-papyrus-photo summary{cursor:pointer;color:var(--accent,currentColor);font-weight:650}.db-papyrus-photo figure{margin:.45rem 0;min-width:0}.db-papyrus-photo figcaption{font-size:.78rem;line-height:1.35;margin-top:.25rem}.db-papyrus-photo svg{display:block;width:100%;max-height:45vh;background:#25231e;touch-action:manipulation}.db-papyrus-photo-full svg{max-height:min(74vh,950px)}.db-papyrus-photo .db-photo-word{fill:transparent;stroke:transparent;stroke-width:2;vector-effect:non-scaling-stroke}.db-papyrus-photo .db-photo-word.active,.db-papyrus-photo .db-photo-word:focus-visible{fill:rgba(255,207,65,.24);stroke:#ffcd41}.db-papyrus-photo button{font:inherit;min-height:34px;padding:.2rem .45rem;border:1px solid var(--line,#bbb);border-radius:.3rem;color:var(--ink,currentColor);background:var(--paper,var(--card,transparent))}.db-papyrus-photo button:focus-visible,.db-papyrus-photo a:focus-visible,.db-papyrus-photo summary:focus-visible{outline:2px solid var(--accent,#286b52);outline-offset:2px}.db-papyrus-photo a{color:var(--accent,currentColor)}.db-papyrus-photo [hidden]{display:none!important}@media(pointer:coarse){.db-papyrus-photo button{min-height:44px}}';
function style(d){if(d.getElementById('db-papyrus-photo-style'))return;const s=el(d,'style');s.id='db-papyrus-photo-style';s.textContent=CSS;d.head.append(s)}
function link(d,label,url){const a=el(d,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function caption(d,l,officialUrl){const p=el(d,'figcaption',l.shelfmark+' · '+l.side+' · '+l.rights.credit+' · '+l.rights.license+'. ');p.append(link(d,'Rights evidence',l.rights.evidenceUrl),' · ',link(d,'Official archive',l.officialUrl??officialUrl));if(l.rights.noncommercial||l.rights.noncommercialOnly)p.append(' · Noncommercial use only.');for(const s of l.rights.licenseStatements??[]){p.append(' · ',link(d,s.license+' ('+(s.scope??s.relationship)+')',s.url));if(s.evidenceUrl)p.append(' ',link(d,'Source statement',s.evidenceUrl))}return p}
const owners=new WeakMap();
function lifetime(host,cleanup,resume){
 const d=host.ownerDocument;let own=owners.get(d);
 if(!own){const set=new Set(),frame=d.defaultView.frameElement;
  const isHidden=h=>!!h.closest('[hidden]')||!!frame?.closest('[hidden]');
  const check=()=>{for(const item of set){
   if(!item.host.isConnected){set.delete(item);item.cleanup();continue}
   const hidden=isHidden(item.host);if(hidden===item.hidden)continue;item.hidden=hidden;if(hidden)item.cleanup();else item.resume()
  }if(!set.size){obs.disconnect();outer?.disconnect();owners.delete(d)}};
  const obs=new d.defaultView.MutationObserver(check);obs.observe(d.body??d.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  let outer=null;if(frame){outer=new frame.ownerDocument.defaultView.MutationObserver(check);outer.observe(frame,{attributes:true,attributeFilter:['hidden']})}
  own={set,isHidden};owners.set(d,own)
 }
 own.set.add({host,cleanup,resume,hidden:own.isHidden(host)});
}
const leases=new Map();
// Read the exact encoded dimensions without allocating a second full-size decoded
// bitmap on phones. The stage gate independently validates full image decoding.
export function encodedPhotoDimensions(bytes,mime){
 const u=new Uint8Array(bytes),v=new DataView(bytes);const ascii=(i,n)=>String.fromCharCode(...u.slice(i,i+n)),le24=i=>u[i]|u[i+1]<<8|u[i+2]<<16;
 if(mime==='image/png'&&u.length>=24&&u[0]===137&&ascii(1,3)==='PNG'&&ascii(12,4)==='IHDR')return [v.getUint32(16),v.getUint32(20)];
 if(mime==='image/jpeg'&&u[0]===255&&u[1]===216){let i=2;while(i+4<=u.length){if(u[i++]!==255)break;while(u[i]===255)i++;const m=u[i++];if(m===217||m===218)break;if(m===1||(m>=208&&m<=215))continue;if(i+2>u.length)break;const n=v.getUint16(i);if(n<2||i+n>u.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)&&n>=7)return [v.getUint16(i+5),v.getUint16(i+3)];i+=n}}
 if(mime==='image/webp'&&u.length>=30&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'){let i=12;while(i+8<=u.length){const tag=ascii(i,4),n=v.getUint32(i+4,true),a=i+8;if(a+n>u.length)break;if(tag==='VP8X'&&n>=10)return [1+le24(a+4),1+le24(a+7)];if(tag==='VP8 '&&n>=10&&u[a+3]===157&&u[a+4]===1&&u[a+5]===42)return [v.getUint16(a+6,true)&16383,v.getUint16(a+8,true)&16383];if(tag==='VP8L'&&n>=5&&u[a]===47){const x=v.getUint32(a+1,true);return [1+(x&16383),1+((x>>>14)&16383)]}i=a+n+(n%2)}}
 throw Error('Unsupported or malformed photo encoding.');
}
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
async function acquire(a){
 const key=a.asset+'|'+a.sha256;let s=leases.get(key);
 if(!s){s={uses:0,pending:null};leases.set(key,s);s.pending=(async()=>{const url=new URL(a.asset,base);if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname+'media/'))throw Error('Invalid local asset');
  const resp=await fetch(url,{credentials:'same-origin',redirect:'error'});if(!resp.ok)throw Error('Photograph unavailable.');const bytes=await resp.arrayBuffer();if(bytes.byteLength!==a.bytes||await digest(bytes)!==a.sha256)throw Error('Photograph byte identity mismatch.');
  const [w,h]=encodedPhotoDimensions(bytes,a.mediaType);if(w!==a.width||h!==a.height)throw Error('Photograph dimensions mismatch.');return URL.createObjectURL(new Blob([bytes],{type:a.mediaType}))
 })()}
 s.uses++;const release=()=>{if(--s.uses===0){if(leases.get(key)===s)leases.delete(key);s.pending.then(u=>URL.revokeObjectURL(u),()=>{})}};
 try{return {url:await s.pending,release}}catch(e){release();throw e}
}
function imageView(d,leaf,url,area,words,description){
 const box=[area[0]*leaf.width,area[1]*leaf.height,area[2]*leaf.width,area[3]*leaf.height];
 const v=svg(d,'svg',{viewBox:box.join(' '),preserveAspectRatio:'xMidYMid meet',role:words.length?'group':'img','aria-label':description});v.append(svg(d,'title',{}));v.firstChild.textContent=description;v.append(svg(d,'image',{href:url,width:leaf.width,height:leaf.height,preserveAspectRatio:'none'}));
 const mapped=new Map();for(const a of words){const b=a.box,r=svg(d,'rect',{x:b[0]*leaf.width,y:b[1]*leaf.height,width:b[2]*leaf.width,height:b[3]*leaf.height,class:'db-photo-word','data-photo-node':a.nodeId});v.append(r);if(!mapped.has(a.nodeId))mapped.set(a.nodeId,[]);mapped.get(a.nodeId).push(r)}
 return {v,mapped}
}
function paint(view,active){for(const [id,rs]of view.mapped)for(const r of rs)if(r.classList.contains('active')!==active.has(id))r.classList.toggle('active',active.has(id))}
function selectedNodes(root){return new Set([...root.querySelectorAll('.db-papyrus-token.db-papyrus-active')].flatMap(x=>(x.dataset.sourceNodes??'').split(' ').filter(Boolean)))}
function bindPhotoWords(root,view){
 const W=root.ownerDocument.defaultView,tokens=[...root.querySelectorAll('.db-papyrus-token')];
 for(const [id,rs]of view.mapped){const match=b=>(b.dataset.sourceNodes??'').split(' ').includes(id),token=tokens.find(b=>match(b)&&b.closest('[data-papyrus-layer=original]'))??tokens.find(match);if(!token)continue;
  for(const r of rs){r.style.pointerEvents='all';r.style.cursor='pointer';r.setAttribute('role','button');r.setAttribute('tabindex','0');r.setAttribute('aria-label','Highlight verified source word '+token.textContent);
   r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')token.dispatchEvent(new W.PointerEvent('pointerenter',{pointerType:'mouse'}))});
   r.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')token.dispatchEvent(new W.PointerEvent('pointerleave',{pointerType:'mouse'}))});
   let pointer='';r.addEventListener('pointerdown',e=>{pointer=e.pointerType});r.addEventListener('click',()=>{if(pointer==='touch'||pointer==='pen'){token.dispatchEvent(new W.PointerEvent('pointerdown',{pointerType:pointer}));token.dispatchEvent(new W.MouseEvent('click',{detail:1}))}else token.click();pointer=''});r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();token.click()}});
  }
 }
}
function matchingWords(g,r){const words=new Map((g.words??[]).map(w=>[w.id,w]));return(r.words??[]).filter(a=>{const w=words.get(a.nodeId);return a.status==='verified'&&proof(a.review)&&w&&['clear','uncertain','mixed','variant'].includes(w.status)&&!w.metadata?.allSupplied&&Number(w.metadata?.survivingIdentifiable)>0&&Array.isArray(a.glyphIndices)&&a.glyphIndices.length>0&&new Set(a.glyphIndices).size===a.glyphIndices.length&&a.glyphIndices.every((i,j)=>{const z=w.glyphs?.[i];return Number.isSafeInteger(i)&&z&&['present','damaged'].includes(z.condition)&&/\p{Script=Greek}/u.test(z.char)&&(!a.sourceOffsets||JSON.stringify(a.sourceOffsets[j])===JSON.stringify(z.sourceOffset))})})}
function makePhotoBlock(root,{title,officialUrl,items,autoOpen=false,group=null,catalogue=false}){
 const d=root.ownerDocument;style(d);const box=el(d,'details'),body=el(d,'div');box.className='db-papyrus-photo';box.append(el(d,'summary',title),body);const wordNote=group?root.querySelector(':scope > .db-papyrus-word-note'):null;if(wordNote)wordNote.before(box);else root.append(box);
 let generation=0,releases=[],observer=null,views=[],page=0;
 const cleanup=()=>{generation++;observer?.disconnect();observer=null;for(const rel of releases)rel();releases=[];views=[];body.replaceChildren()};
 const render=async()=>{cleanup();const serial=generation;if(!box.open||box.closest('[hidden]')||d.defaultView.frameElement?.closest('[hidden]'))return;const archive=el(d,'p');archive.append(link(d,'Official archive',officialUrl));body.append(archive);
  const paintNow=()=>{const active=group?selectedNodes(root):new Set();for(const v of views)paint(v,active)};
  if(group){observer=new d.defaultView.MutationObserver(rs=>{if(rs.some(r=>r.target.classList?.contains('db-papyrus-token')))paintNow()});observer.observe(root,{subtree:true,attributes:true,attributeFilter:['class']})}
  const visible=catalogue?items.slice(page*6,page*6+6):items;
  if(catalogue&&items.length>6){const nav=el(d,'div'),prev=el(d,'button','Previous photographs'),next=el(d,'button','Next photographs');prev.type=next.type='button';prev.disabled=page===0;next.disabled=(page+1)*6>=items.length;prev.onclick=()=>{page--;void render()};next.onclick=()=>{page++;void render()};nav.append(prev,el(d,'span',' '+(page+1)+' / '+Math.ceil(items.length/6)+' '),next);body.append(nav)}
  for(const {leaf,region}of visible){
   const fig=el(d,'figure');fig.className='db-papyrus-photo-figure';body.append(fig);const status=el(d,'p','Loading photograph…');status.setAttribute('role','status');fig.append(status);
   const thumb=catalogue&&leaf.thumbnail,asset=thumb?leaf.thumbnail:leaf;let lease;
   try{lease=await acquire(asset);if(serial!==generation||!box.isConnected){lease.release();continue}releases.push(lease.release);status.remove();
    const area=region?.area??[0,0,1,1],words=group&&region?matchingWords(group,region):[],crop=imageView(d,thumb?{...leaf,...asset}:leaf,lease.url,area,words,leaf.shelfmark+' '+leaf.side+(region?' — verified source passage crop':' — whole leaf'));
    fig.append(crop.v);if(group)bindPhotoWords(root,crop);views.push(crop);paintNow();
    const controls=el(d,'div'),full=el(d,'button','Show full leaf'),fullHost=el(d,'div');full.type='button';full.setAttribute('aria-expanded','false');controls.append(full);fullHost.className='db-papyrus-photo-full';fullHost.hidden=true;fig.append(controls,fullHost);
    let fullLease=null,fullView=null,fullSerial=0;
    full.onclick=async()=>{const n=++fullSerial,opening=fullHost.hidden;fullHost.hidden=!opening;full.textContent=opening?'Hide full leaf':'Show full leaf';full.setAttribute('aria-expanded',String(opening));if(catalogue){if(opening)crop.v.setAttribute('hidden','');else crop.v.removeAttribute('hidden')}
     if(!opening){if(fullView){views=views.filter(v=>v!==fullView);fullView=null}fullHost.replaceChildren();if(fullLease){const rel=fullLease.release;releases=releases.filter(r=>r!==rel);rel();fullLease=null}return}
     try{fullHost.textContent='Loading full leaf…';if(thumb){const l=await acquire(leaf);if(n!==fullSerial||serial!==generation||!box.isConnected||fullHost.hidden){l.release();return}fullLease=l;releases.push(l.release)}
      if(n!==fullSerial||serial!==generation||fullHost.hidden)return;fullView=imageView(d,leaf,fullLease?.url??lease.url,[0,0,1,1],words,leaf.shelfmark+' '+leaf.side+' — whole leaf');fullHost.replaceChildren(fullView.v);if(group)bindPhotoWords(root,fullView);views.push(fullView);paintNow();
     }catch(e){if(n===fullSerial&&serial===generation){fullHost.textContent='Full leaf unavailable. '+e.message;if(catalogue)crop.v.removeAttribute('hidden')}}
    };
    if(group&&region){controls.append(el(d,'p','Verified contextual photo area; adjacent verse ink may be visible. This is not proof the entire verse survives.'));if(str(region.review?.visibleAnchor))controls.append(el(d,'p','Visible anchor: '+region.review.visibleAnchor));if(str(region.review?.coverage))controls.append(el(d,'small',region.review.coverage))}
    if(group)controls.append(el(d,'p',words.length?'Verified source-word areas highlight with text hover, focus or tap; select a marked photo area to highlight the same token.':'Passage area verified; no independently verified word boxes for this crop.'));
    fig.append(caption(d,leaf,officialUrl));
   }catch(e){if(serial===generation&&box.isConnected){status.textContent='Photograph unavailable. '+e.message+' Text remains available.';fig.append(link(d,'Official archive',leaf.officialUrl??officialUrl))}}
  }
 };
 lifetime(box,cleanup,()=>{if(box.open)void render()});box.addEventListener('toggle',render);if(autoOpen)box.open=true;return box;
}
export async function mountPapyrusPhoto(root,g,{autoOpen=false,indexLoader=fetchIndex}={}){
 if(!root?.isConnected||!g?.id||!g.reviewReceipt)return null;let idx;try{idx=await indexLoader()}catch{return null}
 if(!root.isConnected||root.dataset.papyrusGroup!==g.id)return null;const w=idx.witnesses[g.witness??g.id.split('/')[2]];if(!w)return null;const p=w.groups.get(g.id);
 const items=g.counts?.survivingIdentifiable>0&&p&&p.sourceGroupSha256===g.sourceGroupSha256?p.regions.filter(r=>r.status==='verified'&&proof(r.review)&&cleared(w.leaves.get(r.leafId))).map(region=>({region,leaf:w.leaves.get(region.leafId)})):[];
 if(!items.length){const line=el(root.ownerDocument,'p');line.className='db-papyrus-photo-availability';line.append('No verified passage photograph. ',link(root.ownerDocument,'Official archive',w.officialUrl));root.append(line);return line}
 return makePhotoBlock(root,{title:'Manuscript photograph',officialUrl:w.officialUrl,items,group:g,autoOpen});
}
export async function mountPapyrusCataloguePhoto(host,name,{indexLoader=fetchIndex}={}){
 if(!host?.isConnected)return null;let idx;try{idx=await indexLoader()}catch{return null}
 if(!host.isConnected||host.dataset.photoWitness!==name)return null;const w=idx.witnesses[name];if(!w)return null;const items=[...w.leaves.values()].filter(cleared).map(leaf=>({leaf}));
 if(!items.length){const p=el(host.ownerDocument,'p','Photographs not locally admitted. ');p.append(link(host.ownerDocument,'Official archive',w.officialUrl));host.append(p);return p}
 return makePhotoBlock(host,{title:'Manuscript photographs ('+items.length+')',officialUrl:w.officialUrl,items,catalogue:true,autoOpen:true});
}
