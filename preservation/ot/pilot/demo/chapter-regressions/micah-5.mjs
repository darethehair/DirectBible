import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mic-5-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/5/"+n),gr=n=>ids.get("lxx/swete/Mic/5/"+(n+1));
    for(let n=1;n<=14;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(1).layers.direct.text,/Bethlehem Ephrathah/);
    assert.match(gr(1).layers.direct.text,/Bethlehem, house of Ephrathah/);
    assert.match(mt(4).layers.direct.text,/eight leaders of men/);
    assert.match(gr(4).layers.direct.text,/eight bites of men/);
    assert.match(mt(6).layers.direct.text,/showers upon grass/);
    assert.match(gr(6).layers.direct.text,/lambs upon grass/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,forms] of [[mt(1),["יצא","מוצאתי"]],[gr(1),["εξελευσεται","εξοδοι"]]]) {
        const all=v.source_tokens.flatMap(t=>t.components);
        const source=forms.map(s=>all.find(t=>norm(t.surface)===s));
        assert.ok(source.every(Boolean));
        for(const [i,word] of ["come","origins"].entries()) {
            const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface===word).id);
            assert.ok(h.has(source[i].id)&&!h.has(source[1-i].id));
        }
    }
}
