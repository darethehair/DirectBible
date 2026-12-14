import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="hag-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Hag/1/"+n),gr=n=>ids.get("lxx/swete/Hag/1/"+n);
    for(let n=1;n<=15;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,n===15?[]:[gr(n).id]);
    }
    assert.match(mt(15).layers.direct.text,/twenty-fourth day of the sixth month/);
    assert.match(mt(4).layers.direct.text,/this house is desolate/);
    assert.match(gr(4).layers.direct.text,/your house has been left desolate/);
    assert.match(mt(11).layers.direct.text,/a drought/);
    assert.match(gr(11).layers.direct.text,/a sword/);
    const v=mt(6),norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    const src=v.source_tokens.flatMap(q=>q.components).filter(q=>norm(q.surface).endsWith("משתכר"));
    const trg=v.layers.direct.tokens.filter(q=>["earning","earns"].includes(q.surface));
    assert.equal(src.length,2);assert.equal(trg.length,2);
    for(let i=0;i<2;i++){
        const h=highlight(v,trg[i].id);
        assert.ok(h.has(src[i].id)&&!h.has(src[1-i].id));
    }
}
