export function encodePhonemes(text,vocab){
 const chars=Array.from(String(text).trim().normalize('NFC'));
 if(!chars.length||chars.length>100)throw Error('Enter 1–100 phoneme symbols.');
 const unknown=[...new Set(chars.filter(c=>!Object.hasOwn(vocab,c)||vocab[c]===0))];
 if(unknown.length)throw Error('Unsupported symbols: '+unknown.join(' ')+'. Edit the phonemes; no silent substitution.');
 return [0,...chars.map(c=>vocab[c]),0];
}
export function encodePiper(text,map,initialPad=true,maxSymbols=100){
 const chars=Array.from(String(text).trim().normalize('NFD'));
 if(!chars.length||chars.length>maxSymbols)throw Error('Enter 1–'+maxSymbols+' phoneme symbols.');
 const eos=String.fromCharCode(36),reserved=['_','^',eos];
 const idsFor=c=>Array.isArray(map[c])&&map[c].length&&map[c].every(Number.isInteger);
 const missing=[...new Set(chars.filter(c=>!idsFor(c)||reserved.includes(c)))];
 if(missing.length)throw Error('Unsupported symbols: '+missing.join(' ')+'. Edit the phonemes; no silent substitution.');
 for(const c of reserved)if(!idsFor(c))throw Error('Invalid Piper vocabulary.');
 const ids=[...map['^']];if(initialPad)ids.push(...map['_']);
 for(const c of chars)ids.push(...map[c],...map['_']);
 ids.push(...map[eos]);return ids;
}
// MMS Sherpa export uses the original character-ID table and interspersed blank ID 0.
// Token lines end in a space followed by the numeric ID; preserve a literal space token.
export function parseMmsTokens(text){
 const map=Object.create(null);
 for(const line of String(text).replace(/\r/g,'').split('\n')){
  if(!line.length)continue;
  const m=line.match(/^(.*) ([0-9]+)$/u);
  if(!m||!m[1])throw Error('Malformed MMS token table.');
  const c=m[1],id=Number(m[2]);
  if(Object.hasOwn(map,c)&&map[c]!==id)throw Error('Conflicting MMS token.');
  map[c]=id;
 }
 if(!Object.keys(map).length)throw Error('Empty MMS token table.');
 return map;
}
export function encodeMms(text,map){
 const chars=Array.from(String(text).trim().toLowerCase().normalize('NFC'));
 if(!chars.length||chars.length>80)throw Error('Enter 1–80 Greek characters.');
 const missing=[...new Set(chars.filter(c=>!Object.hasOwn(map,c)))];
 if(missing.length)throw Error('Unsupported Greek characters: '+missing.join(' ')+'. Original characters are not silently removed.');
 const ids=[0];for(const c of chars)ids.push(map[c],0);return ids;
}
export function wavBlob(samples,rate){
 const buf=new ArrayBuffer(44+samples.length*2),v=new DataView(buf);
 const str=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,buf.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
 return new Blob([buf],{type:'audio/wav'});
}
