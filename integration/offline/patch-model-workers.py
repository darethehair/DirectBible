"""Private pilot: exact cache verification in already licensed source-pinned workers."""
import json,sys,hashlib
from pathlib import Path
root=Path(sys.argv[1]);pins=json.loads(Path(__file__).with_name('required-assets.json').read_text())
def atomic(p,s):
 t=p.with_suffix('.new');t.write_text(s);t.replace(p)
def replace(s,old,new):
 assert s.count(old)==1,(old[:60],s.count(old))
 return s.replace(old,new,1)
def compact(x):return json.dumps(x,separators=(',',':'))
p=root/'nt/streaming-lab/assets/worker-CQgztgCF.js';assert hashlib.sha256(p.read_bytes()).hexdigest()=='7614174d0408f11347b6bbf7578fcb676583d2fa235c1b1b4e8a14b91572f652','Unreviewed English/Hebrew worker';s=p.read_text()
base='https://huggingface.co/thewh1teagle/pocket-tts-onnx/resolve/'+pins['sourcePins']['pocket']+'/'
metadata={};binary={}
for g in ['english','hebrew','encoder']:
 for item in pins['groups'][g]:
  (metadata if item['path'].endswith('.json') else binary)[base+item['path']]={'sha256':item['sha256'],'bytes':item['bytes']}
# Encoder can be selected from Hebrew base too; model identifiers are identical.
binary[base+'he/encoder.onnx']=binary[base+'en/encoder.onnx']
old='async function On(e){let t=await xn(e);if(t)return JSON.parse(new TextDecoder().decode(t));let n=await fetch(e);if(!n.ok)throw Error(`${n.status} fetching ${e}`);return await n.json()}'
new='''const dbOfflineJsonPins=JSONPIN,dbOfflineBinaryPins=BINARYPIN;
async function dbPinnedSpeechBytes(b,p){if(b!=null&&b.byteLength===p.bytes){const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');return h===p.sha256}return false}
async function On(e){
 const p=dbOfflineJsonPins[e];if(!p){let t=await xn(e);if(t)return JSON.parse(new TextDecoder().decode(t));let r=await fetch(e);if(!r.ok)throw Error(`${r.status} fetching ${e}`);return r.json()}
 const c=await _n(),hit=await c?.match(e);if(hit?.ok){const b=await hit.arrayBuffer();if(await dbPinnedSpeechBytes(b,p))return JSON.parse(new TextDecoder().decode(b));await c.delete(e)}
 const r=await fetch(e);if(!r.ok)throw Error(`${r.status} fetching ${e}`);const b=await r.arrayBuffer();if(!await dbPinnedSpeechBytes(b,p))throw Error('Speech metadata checksum mismatch: '+e);
 await c?.put(e,new Response(b,{headers:{'Content-Type':'application/json','Content-Length':String(b.byteLength)}}));return JSON.parse(new TextDecoder().decode(b))
}
async function Dn(e,t,n){const b=await DnUnchecked(e,t,n);const p=dbOfflineBinaryPins[e];if(p&&!await dbPinnedSpeechBytes(b,p)){await(await _n())?.delete(Tn(e,n));throw Error('Speech model checksum mismatch: '+e)}return b}
'''.replace('JSONPIN',compact(metadata)).replace('BINARYPIN',compact(binary))
s=replace(s,'async function Dn(e,t,n){','async function DnUnchecked(e,t,n){');s=replace(s,old,new);atomic(p,s)
# Greek engine's already-pinned files are validated under the exact same URLs,
# while unrelated lab options retain their original generic cache behavior.
p=root/'nt/pronunciation-lab/engine.js';assert hashlib.sha256(p.read_bytes()).hexdigest()=='4c0130a627c3d926a27dce3251d4d1ff85fdf88d2f000d1f708e6c9f9c1e1a51','Unreviewed Greek worker';s=p.read_text()
base='https://huggingface.co/justdataplz/pocket-tts-web/resolve/'+pins['sourcePins']['greek']+'/'
g={base+i['path']:{'sha256':i['sha256'],'bytes':i['bytes']} for i in pins['groups']['greek']}
old="""async function asset(cache,url){
 const hit=await cache.match(url);if(hit)return hit.arrayBuffer();
 report('Downloading '+url.split('/').at(-1)+' …');
 const response=await fetch(url);if(!response.ok)throw Error('Download failed: '+response.status);
 await cache.put(url,response.clone());return response.arrayBuffer();
}"""
new="""const dbGreekPins=GREEKPIN;
async function asset(cache,url){
 const pin=dbGreekPins[url],verify=async b=>!pin||(b.byteLength===pin.bytes&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')===pin.sha256);
 const hit=await cache.match(url);if(hit){const b=await hit.arrayBuffer();if(await verify(b))return b;await cache.delete(url)}
 report('Downloading '+url.split('/').at(-1)+' …');
 const response=await fetch(url);if(!response.ok)throw Error('Download failed: '+response.status);
 const b=await response.arrayBuffer();if(!await verify(b))throw Error('Greek speech model checksum mismatch: '+url);
 await cache.put(url,new Response(b,{headers:{'Content-Length':String(b.byteLength)}}));return b;
}""".replace('GREEKPIN',compact(g))
s=replace(s,old,new);atomic(p,s)
print('Exact model worker cache patches applied; no translation, voice samples, or remote model versions changed.')
