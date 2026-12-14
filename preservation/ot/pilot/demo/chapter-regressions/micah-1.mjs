import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="mic-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/1/"+n),gr=n=>ids.get("lxx/swete/Mic/1/"+n);
    for(let n=1;n<=16;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [n,ketiv,qere] of [[3,"33kfX","33Wkf"],[8,"33Wxx","33jQ8"],[10,"33C32","33aMT"]]) {
        assert.deepEqual(mt(n).readings.map(r=>[r.display,r.ketiv.upstream_id,r.qere.upstream_id]),[["ketiv",ketiv,qere]]);
    }
    for(const [v,rx] of [
        [mt(4),/mountains will melt.*valleys will split/],[gr(4),/mountains will be shaken.*valleys will melt/],
        [mt(8),/I will lament.*jackals.*ostriches/],[gr(8),/she will lament.*dragons.*Sirens/i],
        [mt(10),/In Gath, do not tell/],[gr(10),/in Gath, do not boast/],
        [mt(16),/bald patch/],[gr(16),/widowhood/],
    ]) assert.match(v.layers.direct.text,rx);
    const v=gr(14),src=v.source_tokens.flatMap(t=>t.components);
    const parts=["ματαί","ους"].map(s=>src.find(t=>t.surface===s));
    const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface==="Vain").id);
    assert.ok(parts.every(p=>p&&h.has(p.id)));
}
