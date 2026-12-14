import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-14-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/14/"+n),gr=n=>byId.get("lxx/swete/Zech/14/"+n);
    for(let n=1;n<=21;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(mt(2).source_text,/תשגלנה/u);
    assert.match(d(mt(5)),/will flee.*Azel/);assert.match(d(gr(5)),/will be blocked.*Iasod/);
    assert.match(mt(6).source_text,/יקפאון/u);
    assert.match(d(mt(8)),/eastern sea.*western sea.*summer.*winter/);
    assert.match(d(gr(8)),/first sea.*last sea.*summer.*spring/);
    assert.match(d(mt(17)),/no rain/);assert.match(d(gr(17)),/added to those/);
    assert.match(d(mt(20)),/bells of the horse/);assert.match(d(gr(20)),/bridle of the horse/);
    for(const [v,fragments,token,last] of [[gr(8),["θάι","λασσον"],"sea",true],[gr(15),["ἐκεί","ναις"],"those",false]]){
        assert.match(v.source_text,new RegExp(fragments.join(" "),"u"));
        const source=v.source_tokens.flatMap(q=>q.components).filter(q=>fragments.includes(q.surface));
        assert.equal(source.length,2);
        const targets=v.layers.direct.tokens.filter(q=>q.surface===token);
        assert.ok(targets.length);
        const hit=highlight(v,last?targets.at(-1).id:targets[0].id);
        assert.ok(source.every(q=>hit.has(q.id)));
    }
}
