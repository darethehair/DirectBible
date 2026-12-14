import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mic-6-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/6/"+n),gr=n=>ids.get("lxx/swete/Mic/6/"+n);
    for(let n=1;n<=16;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(5).layers.direct.text,/from Shittim to Gilgal/);
    assert.match(gr(5).layers.direct.text,/from the rushes to Gilgal/);
    assert.match(mt(8).layers.direct.text,/walk humbly with your God/);
    assert.match(gr(8).layers.direct.text,/be ready to walk with the Lord your God/);
    assert.match(mt(16).layers.direct.text,/Omri/);
    assert.match(gr(16).layers.direct.text,/Zimri/);
    const v=gr(15),all=v.source_tokens.flatMap(t=>t.components);
    const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface==="sow").id);
    for (const word of ["σ","περεῖς"]){
        const t=all.find(t=>t.surface.normalize("NFC")===word.normalize("NFC"));
        assert.ok(t && h.has(t.id));
    }
    assert.ok(!h.has(all.find(t=>t.surface==="ἀμήσῃς").id));
}
