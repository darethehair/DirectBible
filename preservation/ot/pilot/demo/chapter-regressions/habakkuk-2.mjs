import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="hab-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Hab/2/"+n),gr=n=>ids.get("lxx/swete/Hab/2/"+n);
    for(let n=1;n<=20;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(4).layers.direct.text,/will live by his faithfulness/);
    assert.match(gr(4).layers.direct.text,/will live by my faithfulness/);
    assert.match(mt(11).layers.direct.text,/a beam from the woodwork/);
    assert.match(gr(11).layers.direct.text,/a beetle from the wood/);
    assert.match(mt(20).layers.direct.text,/Hush before him/);
    assert.match(gr(20).layers.direct.text,/stand in reverence/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    const v=gr(4),m=v.source_tokens.flatMap(q=>q.components).filter(q=>norm(q.surface)==="μου");
    const t=v.layers.direct.tokens.filter(q=>q.surface.toLowerCase()==="my");
    assert.equal(m.length,2);assert.equal(t.length,2);
    for(let i=0;i<2;++i){
        const h=highlight(v,t[i].id);
        assert.ok(h.has(m[i].id)&&!h.has(m[1-i].id));
    }
}
