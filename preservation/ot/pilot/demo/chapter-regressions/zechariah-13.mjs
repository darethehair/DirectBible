import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-13-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/13/"+n),gr=n=>byId.get("lxx/swete/Zech/13/"+n);
    for(let n=1;n<=9;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(1)),/fountain.*sin and for impurity/);
    assert.match(d(gr(1)),/every place.*removal and for separation/);
    assert.match(d(mt(3)),/pierce him/);assert.match(d(gr(3)),/bind his feet/);
    assert.match(d(mt(4)),/not put on a mantle of hair/);assert.match(d(gr(4)),/put on a hairy hide because they lied/);
    assert.match(d(mt(6)),/house of my loved ones/);assert.match(d(gr(6)),/my beloved house/);
    assert.match(d(mt(7)),/Strike the shepherd and the sheep will scatter/);
    assert.match(d(gr(7)),/Strike the shepherds and pull away the sheep/);
    for(const v of [mt(9),gr(9)]){
        const r=v.layers.direct.tokens.filter(t=>/^refin/.test(t.surface));
        const t=v.layers.direct.tokens.filter(t=>/^test/.test(t.surface));
        assert.equal(r.length,2); assert.equal(t.length,2);
        for(const set of [r,t]){
            const a=highlight(v,set[0].id), b=highlight(v,set[1].id);
            assert.ok(![...a].some(id=>b.has(id)));
        }
    }
}
