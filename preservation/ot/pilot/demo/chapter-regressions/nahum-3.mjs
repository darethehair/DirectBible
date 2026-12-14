import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="nah-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Nah/3/"+n),gr=n=>ids.get("lxx/swete/Nah/3/"+n);
    for(let n=1;n<=19;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(8).layers.direct.text,/better than Thebes/);
    assert.match(gr(8).layers.direct.text,/tune a string/);
    assert.match(mt(9).layers.direct.text,/your helpers/);
    assert.match(gr(9).layers.direct.text,/her helpers/);
    assert.match(mt(14).layers.direct.text,/brick mold/);
    assert.match(gr(14).layers.direct.text,/straw/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,form,word] of [[gr(8),"ετοιμασαι","Prepare"],[gr(14),"κατακρατησον","hold"]]){
        const s=v.source_tokens.flatMap(q=>q.components).filter(q=>norm(q.surface)===form);
        const t=v.layers.direct.tokens.filter(q=>q.surface.toLowerCase()===word.toLowerCase());
        assert.equal(s.length,2);assert.equal(t.length,2);
        for(let i=0;i<2;++i){
            const h=highlight(v,t[i].id);
            assert.ok(h.has(s[i].id)&&!h.has(s[1-i].id));
        }
    }
}
