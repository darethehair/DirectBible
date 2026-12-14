import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zeph-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Zeph/2/"+n),gr=n=>ids.get("lxx/swete/Zeph/"+(n===15?"3/1":"2/"+n));
    for(let n=1;n<=15;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(6).layers.direct.text,/region of the sea/);
    assert.match(gr(6).layers.direct.text,/Crete/);
    assert.match(mt(9).layers.direct.text,/nettles/);
    assert.match(gr(9).layers.direct.text,/Damascus/);
    assert.match(mt(15).layers.direct.text,/dwelling in security/);
    assert.match(gr(15).layers.direct.text,/dwelling in hope/);
    const fig=gr(15).source_tokens.find(t=>t.surface.trim()==="(1)");
    assert.ok(fig && fig.kind==="punctuation" && fig.components.length===0);
    const v=mt(3),norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    const a=v.source_tokens.flatMap(q=>q.components).filter(q=>norm(q.surface)==="בקשו");
    const b=v.layers.direct.tokens.filter(q=>q.surface.toLowerCase()==="seek");
    assert.equal(a.length,3);assert.equal(b.length,3);
    for(let i=0;i<3;i++){
        const h=highlight(v,b[i].id);
        assert.ok(h.has(a[i].id)&&a.every((q,j)=>j===i||!h.has(q.id)));
    }
}
