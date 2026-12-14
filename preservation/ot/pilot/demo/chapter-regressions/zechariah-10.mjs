import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-10-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/10/"+n),gr=n=>byId.get("lxx/swete/Zech/10/"+n);
    for(let n=1;n<=12;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(1)),/latter rain.*lightning flashes/);
    assert.match(d(gr(1)),/early and late season.*manifestations/);
    assert.match(d(mt(2)),/household idols.*no shepherd/);
    assert.match(d(gr(2)),/ones uttering.*no healing/);
    assert.match(d(mt(4)),/cornerstone.*peg/);
    assert.match(d(gr(4)),/he looked.*he appointed/);
    assert.match(d(mt(6)),/compassion/);assert.match(d(gr(6)),/I loved them/);
    assert.match(d(mt(8)),/whistle.*I have redeemed/);assert.match(d(gr(8)),/signal.*I will redeem/);
    assert.match(d(mt(10)),/room will not be found/);assert.match(d(gr(10)),/not even one.*left behind/);
    assert.match(d(mt(11)),/depths of the Nile/);assert.match(d(gr(11)),/depths of rivers/);
    assert.match(d(mt(12)),/they will walk about/);assert.match(d(gr(12)),/they will boast/);
    for(const v of [mt(4),gr(4)]){
        const bare=s=>s.normalize("NFD").replace(/\p{M}/gu,"").replace(/['ʼ’]/gu,"").toLowerCase();
        const source=v.source_tokens.flatMap(q=>q.components).filter(q=>bare(q.surface)===(v.id.startsWith("mt/")?"ממ":"απ"));
        const dest=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="from");
        assert.equal(source.length,4);assert.equal(dest.length,4);
        for(let i=0;i<4;++i){
            const hit=highlight(v,dest[i].id);
            assert.deepEqual(source.filter(q=>hit.has(q.id)).map(q=>q.id),[source[i].id]);
        }
    }
}
