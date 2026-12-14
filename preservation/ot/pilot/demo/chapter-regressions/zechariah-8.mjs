import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-8-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/8/"+n),gr=n=>byId.get("lxx/swete/Zech/8/"+n);
    for(let n=1;n<=23;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.doesNotMatch(d(mt(2)),/Jerusalem/);assert.match(d(gr(2)),/Jerusalem and Zion/);
    assert.match(d(mt(6)),/extraordinary.*extraordinary/);assert.match(d(gr(6)),/impossible.*impossible/);
    assert.match(d(mt(8)),/they will dwell/);assert.match(d(gr(8)),/I will encamp/);
    assert.match(d(mt(12)),/seed of peace/);assert.match(d(gr(12)),/I will show peace/);
    assert.match(d(mt(21)),/inhabitants of one will go to another/);assert.match(d(gr(21)),/five cities.*one city/);
    assert.match(d(mt(22)),/strong nations/);assert.match(d(gr(22)),/many nations/);
    assert.match(gr(23).source_text,/μετὰ σοῦ.*μεθʼ ὑμῶν/u);
    const bare=s=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
    for(const v of [mt(19),gr(19)]){
        const pattern=v.id.startsWith("mt/")?"צום":"νηστεια";
        const source=v.source_tokens.flatMap(t=>t.components).filter(t=>bare(t.surface)===pattern);
        const target=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="fast");
        assert.equal(source.length,4);assert.equal(target.length,4);
        for(let i=0;i<4;++i){
            const linked=highlight(v,target[i].id);
            assert.deepEqual(source.filter(t=>linked.has(t.id)).map(t=>t.id),[source[i].id]);
        }
    }
}
