import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-9-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/9/"+n),gr=n=>byId.get("lxx/swete/Zech/9/"+n);
    for(let n=1;n<=17;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(1)),/Damascus is its resting place/);
    assert.match(d(gr(1)),/his sacrifice is of Damascus/);
    assert.match(d(mt(9)),/received deliverance.*lowly.*donkey.*colt/);
    assert.match(d(gr(9)),/righteous and saving.*gentle.*beast of burden.*colt/);
    assert.match(d(mt(10)),/I will cut off.*speak peace/);
    assert.match(d(gr(10)),/he will destroy.*multitude and peace/);
    assert.match(d(mt(11)),/I have released/);
    assert.match(d(gr(11)),/you, by.*sent out/);
    assert.match(d(mt(12)),/prisoners of hope/);
    assert.match(d(gr(12)),/prisoners of the gathering/);
    assert.match(d(mt(16)),/stones of a crown/);
    assert.match(d(gr(16)),/holy stones roll/);
    const v=mt(10);
    const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")==="ים");
    const dest=v.layers.direct.tokens.filter(t=>t.surface==="sea");
    assert.equal(src.length,2);assert.equal(dest.length,2);
    for(let i=0;i<2;++i){
        const hit=highlight(v,dest[i].id);
        assert.deepEqual(src.filter(t=>hit.has(t.id)).map(t=>t.id),[src[i].id]);
    }
}
