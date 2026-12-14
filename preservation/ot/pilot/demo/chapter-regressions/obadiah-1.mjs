import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="obad-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Obad/1/"+n),gr=n=>ids.get("lxx/swete/Obad/1/"+n);
    const span=correspondence.find(r=>r.mapping_id===mappingPrefix+9);
    assert.deepEqual(span.mt,[mt(9).id,mt(10).id]);
    assert.deepEqual(span.lxx,[gr(9).id,gr(10).id]);
    assert.equal(span.relation,"span");
    assert.equal(correspondence.some(r=>r.mapping_id===mappingPrefix+10),false);
    for(let n=1;n<=21;++n) {
        if([9,10].includes(n)) continue;
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/^The vision of Obadiah/],[gr(1),/^Thus says the Lord the God to Idumea/],
        [mt(3),/has deceived you/],[gr(3),/lifted you up/],
        [mt(9),/through slaughter/],[gr(10),/^Because of the slaughter/],
        [mt(18),/there will be no survivor/],[gr(18),/there will be no fire bearer/],
        [mt(20),/Sepharad/],[gr(20),/Ephrathah/],
        [mt(21),/deliverers will go up.*to judge/],[gr(21),/those saved will go up.*to avenge/]
    ]) assert.match(v.layers.direct.text,rx);
    assert.deepEqual(mt(11).readings.map(r=>[r.display,r.ketiv.upstream_id,r.qere.upstream_id]),[["ketiv","31B2d","31ewe"]]);
    for(const [v,srcRx,dstWord] of [[mt(4),/אוֹרִֽידְ/,"bring"],[gr(4),/κατάξω/,"bring"]]) {
        const src=v.source_tokens.flatMap(t=>t.components).find(t=>srcRx.test(t.surface));
        assert.ok(src && highlight(v,v.layers.direct.tokens.find(t=>t.surface===dstWord).id).has(src.id));
    }
}
