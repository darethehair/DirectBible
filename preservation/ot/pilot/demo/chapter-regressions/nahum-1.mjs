import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="nah-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Nah/1/"+n),gr=n=>ids.get("lxx/swete/Nah/1/"+n);
    for(let n=1;n<=14;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(3).layers.direct.text,/in a whirlwind and in a storm/);
    assert.match(gr(3).layers.direct.text,/in consummation and in a shaking/);
    assert.match(mt(7).layers.direct.text,/a stronghold/);
    assert.match(gr(7).layers.direct.text,/those waiting for him/);
    assert.match(mt(12).layers.direct.text,/I will not afflict you again/);
    assert.match(gr(12).layers.direct.text,/your report will not be heard again/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for (const [v,surface,words] of [[mt(2),"נקם",["avenging","vengeance","vengeance"]],[gr(2),"εκδικων",["avenging","avenges"]]]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===surface);
        const trg=v.layers.direct.tokens.filter(t=>words.includes(t.surface));
        assert.equal(src.length,words.length); assert.equal(trg.length,words.length);
        for(let i=0;i<words.length;++i){
            const hit=highlight(v,trg[i].id);
            assert.ok(hit.has(src[i].id)&&src.every((q,j)=>j===i || !hit.has(q.id)));
        }
    }
}
