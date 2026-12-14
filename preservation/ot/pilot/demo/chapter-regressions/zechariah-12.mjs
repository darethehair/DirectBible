import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-12-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const map=new Map(correspondence.map(m=>[m.mapping_id,m]));
    const mt=n=>byId.get("mt/wlc/Zech/12/"+n),gr=n=>byId.get("lxx/swete/Zech/12/"+n);
    for(const n of [2,3,4,5,6,7,8,9,10,13,14]){
        const row=map.get(mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.deepEqual(map.get(mappingPrefix+1).mt,[mt(1).id]);
    assert.deepEqual(map.get(mappingPrefix+1).lxx,[gr("1/p1").id,gr("1/p2").id]);
    assert.deepEqual(map.get(mappingPrefix+11).mt,[mt(11).id,mt(12).id]);
    assert.deepEqual(map.get(mappingPrefix+11).lxx,[gr(11).id]);
    assert.ok(!map.has(mappingPrefix+12)&&!gr(12));
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(2)),/cup of reeling/);assert.match(d(gr(2)),/shaking entryways/);
    assert.match(d(mt(7)),/tents of Judah first/);assert.match(d(gr(7)),/as from the beginning/);
    assert.match(d(mt(10)),/toward me, whom they pierced.*over him/);
    assert.match(d(gr(10)),/look to me because of what they mocked.*over him/);
    assert.match(d(mt(11)),/Hadad-rimmon.*Megiddo/);
    const v=gr(11);
    assert.match(d(v),/pomegranate grove.*house of David apart.*house of Nathan apart/);
    assert.ok(v.source_text.includes("ἐκκοπτομένου, ¹¹καὶ"));
    const i=v.source_tokens.findIndex(t=>t.surface.trim()==="¹¹");
    assert.ok(i>=0);
    const m=v.source_tokens[i],q=v.source_tokens[i+1];
    assert.equal(m.kind,"punctuation");assert.deepEqual(m.components,[]);
    assert.equal(q.surface,"καὶ");assert.equal(m.end,q.start);
    assert.equal(v.source_text.slice(m.start,q.end)," ¹¹καὶ");
    const and=v.layers.direct.tokens.find(t=>t.surface==="And");
    assert.ok(highlight(v,and.id).has(q.components[0].id));
    assert.match(d(mt(13)),/Shimeite/);assert.match(d(gr(13)),/Simeon/);
}
