export const dssLayers=['original','transliteration','literal','direct'];
import {parseNativeId} from './book-catalog.mjs';
export const isDssNativeId=id=>Boolean(parseNativeId(id));
const keys={enabled:'directbible.dss.enabled',name:'directbible.dss.witness',layers:'directbible.dss.layers'};
const safe=(storage,key,fallback)=>{try{return storage.getItem(key)??fallback}catch{return fallback}};
export function dssState(query=new URLSearchParams(),storage=globalThis.localStorage){
 const val=query.get('dss'),ls=query.get('dsslayers');
 const saved=safe(storage,keys.layers,dssLayers.join(','));
 return {enabled:val!==null?val!=='off':safe(storage,keys.enabled,'0')==='1',
 name:val!==null&&val!=='on'&&val!=='off'&&val.length<50?val:safe(storage,keys.name,''),
 layers:(ls===null?saved:ls).split(',').filter(x=>dssLayers.includes(x))};
}
export function storeDssState(state,storage=globalThis.localStorage){try{
 storage.setItem(keys.enabled,state.enabled?'1':'0');storage.setItem(keys.name,state.name||'');storage.setItem(keys.layers,state.layers.join(','));
}catch{}}
export function writeDssQuery(q,state){
 q.set('dss',state.enabled?(state.name||'on'):'off');
 q.set('dsslayers',state.layers.join(',')||'none');
 return q;
}
export function readDssQuery(q){return dssState(q,{getItem:()=>null})}
