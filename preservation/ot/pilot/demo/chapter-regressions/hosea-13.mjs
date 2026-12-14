import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";

export const mappingPrefix="hos-13-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Hos/13/"+n);
    const gr=n=>ids.get("lxx/swete/Hos/13/"+n);
    for (let n=1;n<=15;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(3).layers.direct.text,/smoke from a window/);
    assert.match(gr(3).layers.direct.text,/vapor from tears/);
    assert.doesNotMatch(mt(4).layers.direct.text,/created all the host/);
    assert.match(gr(4).layers.direct.text,/whose hands created all the host of the heaven/);
    assert.match(mt(5).layers.direct.text,/knew you in the wilderness/);
    assert.match(gr(5).layers.direct.text,/shepherded you in the wilderness/);
    assert.match(mt(13).layers.direct.text,/a son not wise/);
    assert.match(gr(13).layers.direct.text,/This son of yours is wise/);
    assert.match(mt(14).layers.direct.text,/shall I ransom them\?/);
    assert.match(gr(14).layers.direct.text,/I will rescue them, and from death I will redeem them/);
    assert.ok(gr(6).source_text.includes("πλησμομήν"));

    const v=mt(6);
    const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id==="oshb:7646");
    const dst=v.layers.direct.tokens.filter(t=>t.surface==="filled");
    assert.equal(src.length,2);
    assert.equal(dst.length,2);
    for (let i=0;i<2;++i) {
        const active=highlight(v,dst[i].id);
        assert.ok(active.has(src[i].id)&&!active.has(src[1-i].id));
    }
}
