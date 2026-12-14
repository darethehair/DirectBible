import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="jonah-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Jonah/3/"+n),gr=n=>ids.get("lxx/swete/Jonah/3/"+n);
    for(let n=1;n<=10;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,one,count,english] of [[mt(4),"אחד","ארבעים","forty"],[gr(4),"μιας","τρεις","three"]]) {
        const src=v.source_tokens.flatMap(t=>t.components);
        const a=src.find(t=>norm(t.surface)===one),b=src.find(t=>norm(t.surface)===count);
        const t=v.layers.direct.tokens;
        const first=highlight(v,t.find(row=>row.surface==="one").id);
        const second=highlight(v,t.find(row=>row.surface===english).id);
        assert.ok(a&&b&&first.has(a.id)&&!first.has(b.id)&&second.has(b.id)&&!second.has(a.id));
    }
    assert.match(mt(4).layers.direct.text,/forty days/);
    assert.match(gr(4).layers.direct.text,/three days/);
    assert.match(mt(8).layers.direct.text,/must wear sackcloth/);
    assert.match(gr(8).layers.direct.text,/wrapped themselves in sackcloth/);
}
