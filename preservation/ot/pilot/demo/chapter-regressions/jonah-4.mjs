import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="jonah-4-";

export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Jonah/4/"+n), gr=n=>ids.get("lxx/swete/Jonah/4/"+n);
    for(let n=1;n<=11;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,expression,target] of [[mt(6),"קיקיון","plant"],[gr(6),"κολοκυνθη","gourd"]]) {
        const source=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===expression);
        const targets=v.layers.direct.tokens.filter(t=>t.surface===target);
        assert.equal(source.length,2); assert.equal(targets.length,2);
        for(const [i,t] of targets.entries()) {
            const h=highlight(v,t.id);
            assert.ok(h.has(source[i].id)&&!h.has(source[1-i].id));
        }
    }
    for(const [v,rx] of [
        [mt(4),/right for you to be angry/],[gr(4),/Are you deeply grieved/],
        [mt(5),/east of the city/],[gr(5),/opposite the city/],
        [mt(8),/east wind/],[gr(8),/wind of scorching heat/],
        [mt(11),/one hundred and twenty thousand.*much livestock/],[gr(11),/one hundred and twenty thousand.*much livestock/]
    ]) assert.match(v.layers.direct.text,rx);
}
