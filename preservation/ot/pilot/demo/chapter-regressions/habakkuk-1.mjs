import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="hab-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Hab/1/"+n),gr=n=>ids.get("lxx/swete/Hab/1/"+n);
    for(let n=1;n<=17;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(5).layers.direct.text,/Look among the nations/);
    assert.match(gr(5).layers.direct.text,/Look, scoffers/);
    assert.match(mt(8).layers.direct.text,/wolves of evening/);
    assert.match(gr(8).layers.direct.text,/wolves of Arabia/);
    const v=gr(5);
    assert.ok(v.source_text.includes("ἀφανίσθητε·διότιδιότι"));
    const c=v.source_tokens.flatMap(q=>q.components).filter(q=>q.surface==="διότι");
    assert.equal(c.length,2);
    assert.notEqual(c[0].id,c[1].id);
    assert.equal(c[0].end,c[1].start);
    const h=highlight(v,v.layers.direct.tokens.find(x=>x.surface==="For").id);
    assert.ok(h.has(c[0].id)&&!h.has(c[1].id));
}
