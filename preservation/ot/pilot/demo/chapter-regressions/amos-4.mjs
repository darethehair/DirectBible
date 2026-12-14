import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-4-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/4/"+n),gr=n=>ids.get("lxx/swete/Amos/4/"+n);
    for(let n=1;n<=13;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/cows of Bashan/],[gr(1),/heifers of Bashan/],
        [mt(2),/with hooks.*with fishing hooks/],[gr(2),/weapons.*heated cauldrons/],
        [mt(6),/cleanness of teeth/],[gr(6),/dullness of teeth/],
        [mt(12),/meet your God/],[gr(12),/call upon your God/],
        [mt(13),/forming the mountains/],[gr(13),/establishing thunder.*his anointed one/]
    ]) assert.match(v.layers.direct.text,rx);
    const rain=gr(7),fire=gr(13);
    assert.match(rain.source_text,/μηνῶντοῦ.*βρέξωμερlς/);
    assert.match(fire.source_text,/ἐπιβαίνωνἐπὶἐπὶ/);
    const rainSrc=rain.source_tokens.flatMap(t=>t.components).filter(t=>t.surface==="βρέξω");
    const rainDst=rain.layers.direct.tokens.filter(t=>t.surface==="rain").slice(1).filter(t=>rainSrc.some(s=>highlight(rain,t.id).has(s.id)));
    assert.equal(rainSrc.length,3);
    assert.equal(rainDst.length,3);
    for(let i=0;i<3;++i) for(let j=0;j<3;++j)
        assert.equal(highlight(rain,rainDst[i].id).has(rainSrc[j].id),i===j);
    const preps=fire.source_tokens.flatMap(t=>t.components).filter(t=>t.surface==="ἐπὶ");
    const upon=fire.layers.direct.tokens.find(t=>t.surface==="upon");
    assert.equal(preps.length,2);
    assert.equal(highlight(fire,upon.id).has(preps[0].id),true);
    assert.equal(highlight(fire,upon.id).has(preps[1].id),false);
}
