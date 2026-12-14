import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zeph-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Zeph/3/"+n),gr=n=>ids.get("lxx/swete/Zeph/3/"+n);
    const row=n=>correspondence.find(r=>r.mapping_id===mappingPrefix+n);
    for(let n=1;n<=20;++n){
        if(n===2||n===13){assert.ok(!row(n));continue;}
        const group=n===1||n===12;
        assert.deepEqual(row(n).mt,group?[mt(n).id,mt(n+1).id]:[mt(n).id]);
        assert.deepEqual(row(n).lxx,[gr(n===1?2:n).id]);
    }
    assert.match(mt(1).layers.direct.text,/rebellious and defiled/);
    assert.match(gr(2).layers.direct.text,/prominent and redeemed/);
    assert.match(mt(17).layers.direct.text,/be silent in his love/);
    assert.match(gr(17).layers.direct.text,/renew you in his love/);
    const s=gr(12).source_tokens;
    const i=s.findIndex(t=>t.surface.trim()==="¹³");
    assert.ok(i>=0 && s[i].kind==="punctuation" && s[i].components.length===0);
    assert.equal(s[i].end,s[i+1].start); assert.equal(s[i+1].surface,"οἱ");
    const n=gr(2).source_tokens.filter(t=>t.surface.trim()==="(2)");
    assert.equal(n.length,2);assert.ok(n.every(t=>t.kind==="punctuation"&&!t.components.length));
    for(const [v,source,word] of [[mt(5),"בקר","Morning"],[gr(5),"πρωι","Morning"]]){
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        const a=v.source_tokens.flatMap(q=>q.components).filter(q=>norm(q.surface)===source);
        const b=v.layers.direct.tokens.filter(q=>q.surface.toLowerCase()===word.toLowerCase());
        assert.equal(a.length,2);assert.equal(b.length,2);
        for(let j=0;j<2;j++){const h=highlight(v,b[j].id);assert.ok(h.has(a[j].id)&&!h.has(a[1-j].id));}
    }
}
