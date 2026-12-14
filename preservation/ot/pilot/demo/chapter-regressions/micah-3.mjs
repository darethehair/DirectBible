import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mic-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/3/"+n),gr=n=>ids.get("lxx/swete/Mic/3/"+n);
    for(let n=1;n<=12;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.deepEqual(mt(2).readings.map(r=>[r.display,r.ketiv.upstream_id,r.qere.upstream_id]),[["ketiv","33eyL","33pm7"]]);
    assert.match(mt(12).layers.direct.text,/Jerusalem will be heaps of ruins/);
    assert.match(gr(12).layers.direct.text,/Jerusalem will be like an orchard watch-hut/);
    assert.match(mt(7).layers.direct.text,/upper lip/);
    assert.match(gr(7).layers.direct.text,/will speak against them/);
    assert.match(gr(8).source_text,/ἐὰυ/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,keys,labels] of [
        [mt(11),["שחד","מחיר","כסף"],["bribe","price","silver"]],
        [gr(11),["δωρων","μισθου","αργυριου"],["gifts","pay","silver"]]
    ]) {
        const all=v.source_tokens.flatMap(t=>t.components);
        const source=keys.map(k=>all.find(t=>norm(t.surface)===k));
        assert.ok(source.every(Boolean));
        for(const [i,label] of labels.entries()) {
            const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface===label).id);
            assert.ok(source.every((s,j)=>h.has(s.id)===(i===j)));
        }
    }
}
