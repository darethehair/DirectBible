import {createSinaiticusEngine} from './sinaiticus.mjs';
import {mountViewer} from './viewer.mjs';
export function mountStudyManuscript(root){
 const engine=createSinaiticusEngine(),viewer=mountViewer(root);let ticket=0;
 return {async show(ref){const t=++ticket;viewer.clear();root.textContent=Array.isArray(ref.refs)?'Locating passage manuscript regions…':'Locating manuscript…';const r=await engine.lookup('sinaiticus',ref,{enabled:true});if(t!==ticket||r.status==='stale')return;viewer.show(r)},clear(){ticket++;engine.cancel();viewer.clear()}};
}
