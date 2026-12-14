import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-6-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/6/"+n),gr=n=>byId.get("lxx/swete/Zech/6/"+n);
    for(let n=1;n<=15;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    const v=gr(7);
    const w=v.source_tokens.find(t=>t.surface==="ψαροὶἐξεπορεύοντο");
    assert.ok(w);
    assert.deepEqual(w.components.map(t=>t.surface),["ψαροὶ","ἐξεπορεύοντο"]);
    assert.equal(w.components[0].end,w.components[1].start);
    assert.equal(v.source_text.slice(w.start,w.end),w.surface);
    for(const [word,i] of [["dappled",0],["out",1]]){
        const a=v.layers.direct.tokens.find(t=>t.surface===word);
        const hit=highlight(v,a.id);
        assert.deepEqual(w.components.filter(t=>hit.has(t.id)).map(t=>t.id),[w.components[i].id]);
    }
    assert.match(d(mt(8)),/rest to my spirit/);
    assert.match(d(gr(8)),/quieted my anger/);
    assert.match(d(mt(10)),/Heldai.*Tobijah.*Jedaiah/);
    assert.match(d(gr(10)),/rulers.*useful people.*recognized/);
    assert.match(d(mt(13)),/priest on his throne/);
    assert.match(d(gr(13)),/priest will be at his right hand/);
    assert.match(d(mt(14)),/crowns.*Helem.*Hen/);
    assert.match(d(gr(14)),/crown.*waiting.*psalm/);
    assert.match(gr(15).source_text,/ΙΙαντοκράτωρ/u);
}
