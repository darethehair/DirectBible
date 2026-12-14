import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mic-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/2/"+n),gr=n=>ids.get("lxx/swete/Mic/2/"+n);
    for(let n=1;n<=13;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/within the power of their hand/],[gr(1),/did not lift their hands toward God/],
        [gr(2),/plundered orphans/],[mt(6),/Do not preach.*they preach/],[gr(6),/Do not weep tears.*shed tears/],
        [mt(9),/women of my people/],[gr(9),/leaders of my people/],
        [mt(13),/Yahweh at their head/],[gr(13),/the Lord will lead them/]
    ]) assert.match(v.layers.direct.text,rx);
    const source=mt(6).source_tokens.flatMap(t=>t.components);
    const forms=[1,2,5].map(i=>source[i]);
    assert.deepEqual(forms.map(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")),["תטפו","יטיפו","יטפו"]);
    const target=mt(6).layers.direct.tokens.filter(t=>t.surface==="preach");
    assert.equal(target.length,3);
    for(const [i,et] of target.entries()) {
        const h=highlight(mt(6),et.id);
        assert.ok(forms.every((s,j)=>h.has(s.id)===(i===j)));
    }
}
