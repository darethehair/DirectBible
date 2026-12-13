// Provisional, conservative heuristics; no free-memory measurement is exposed.
export function isMemoryError(message){return /bad_alloc|out of memory|memory allocation|cannot allocate|failed to allocate|memory access out of bounds|array buffer allocation|allocation failed/i.test(String(message));}
export function assessRisk({wasm=true,ram=null,ua='',cores=null,isolation=false,room=null,failed=false,succeeded=false}={}){
 const reasons=[];
 const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(ua);
 const desktop=!mobile&&/Windows NT|Macintosh|X11|Linux x86_64/i.test(ua);
 if(!wasm)return {level:'unsupported',heading:'Not supported — use recorded narration',reasons:['WebAssembly is unavailable.']};
 if(room!==null&&room<300)reasons.push('Browser storage may be too limited to cache the model (not a RAM measurement).');
 if(failed)return {level:'high',heading:'High risk — previous memory failure',reasons:[...reasons,'This browser previously reported a memory allocation failure loading this model.']};
 if(succeeded)return {level:'verified',heading:'Compatible — previously loaded successfully',reasons:[...reasons,'A recent successful initialization was recorded for this language and browser. Performance and current available memory may vary.']};
 if((ram!==null&&ram<=3)||/\bSM-T500\b/i.test(ua))return {level:'high',heading:'High risk — recorded narration recommended',reasons:[...reasons,...(ram!==null&&ram<=3?['Reported RAM is 3 GB or less.']:[]),...(/\bSM-T500\b/i.test(ua)?['This tablet model has failed an actual initialization test.']:[])]};
 if(ram!==null&&ram>=6&&isolation || desktop&&ram===null&&cores>=8&&isolation){
   reasons.push(ram===null?'Desktop browser, at least eight logical CPUs and multithreaded WASM are encouraging; available RAM remains unknown.':'Reported RAM and thread support are encouraging.');
   return {level:'promising',heading:'Likely compatible — try live narration',reasons};
 }
 if(!isolation)reasons.push('Single-threaded WASM may be slower.');
 if(cores!==null&&cores<=2)reasons.push('Few reported logical CPUs; sustained speech may be slow.');
 return {level:'unknown',heading:'Compatibility uncertain — try loading',reasons:[...reasons,'Available inference memory cannot be predicted from the reported information.']};
}
