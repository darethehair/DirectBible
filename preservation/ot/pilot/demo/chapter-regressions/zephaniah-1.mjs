import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zeph-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Zeph/1/"+n),gr=n=>ids.get("lxx/swete/Zeph/1/"+n);
    for(let n=1;n<=18;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(7).layers.direct.text,/Hush before/);
    assert.match(gr(7).layers.direct.text,/Show reverence before/);
    assert.match(mt(10).layers.direct.text,/the Fish Gate/);
    assert.match(gr(10).layers.direct.text,/the gate of those piercing/);
    assert.match(mt(12).layers.direct.text,/settle on their dregs/);
    assert.match(gr(12).layers.direct.text,/with a lamp/);
    const nr=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,form,target] of [[mt(5),"נשבעים","swear"],[gr(5),"ομνυοντας","swear"]]){
        const a=v.source_tokens.flatMap(q=>q.components).filter(q=>nr(q.surface).endsWith(form));
        const b=v.layers.direct.tokens.filter(q=>q.surface===target);
        assert.equal(a.length,2);assert.equal(b.length,2);
        for(let i=0;i<2;i++){
            const h=highlight(v,b[i].id);
            assert.ok(h.has(a[i].id)&&!h.has(a[1-i].id));
        }
    }
}
