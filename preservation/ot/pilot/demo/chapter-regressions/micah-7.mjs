import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mic-7-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/7/"+n),gr=n=>ids.get("lxx/swete/Mic/7/"+n);
    for(let n=1;n<=20;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(1).layers.direct.text,/an early fig/);
    assert.match(gr(1).layers.direct.text,/gathers straw/);
    assert.match(mt(15).layers.direct.text,/I will show him wonders/);
    assert.match(gr(15).layers.direct.text,/you all will see wonders/);
    assert.match(mt(19).layers.direct.text,/you will cast all their sins into the depths of the sea/);
    assert.match(gr(19).layers.direct.text,/all our sins will be cast into the depths of the sea/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for (const [v,words,forms] of [[mt(19),["iniquities","sins"],["עונתי","חטאות"]],[gr(19),["injustices","sins"],["αδικιας","αμαρτιας"]]]){
        const src=v.source_tokens.flatMap(t=>t.components);
        const a=forms.map(f=>src.find(t=>norm(t.surface)===f));
        assert.ok(a.every(Boolean));
        for(let i=0;i<2;++i){
            const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface===words[i]).id);
            assert.ok(h.has(a[i].id)&&!h.has(a[1-i].id));
        }
    }
}
