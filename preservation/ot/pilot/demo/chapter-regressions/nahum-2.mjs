import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="nah-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Nah/2/"+n),gr=n=>ids.get("lxx/swete/Nah/2/"+n);
    const row=n=>correspondence.find(r=>r.mapping_id===mappingPrefix+n);
    const first=ids.get("lxx/swete/Nah/1/15");
    assert.deepEqual(row(1).mt,[mt(1).id]);
    assert.deepEqual(row(1).lxx,[first.id,gr(1).id]);
    for(let n=2;n<=14;++n){
        assert.deepEqual(row(n).mt,[mt(n).id]); assert.deepEqual(row(n).lxx,[gr(n).id]);
    }
    assert.match(first.layers.direct.text,/feet of one bringing good news/);
    assert.match(gr(1).layers.direct.text,/It is finished; it is removed/);
    assert.match(mt(7).layers.direct.text,/gates of the rivers/);
    assert.match(gr(7).layers.direct.text,/gates of the cities/);
    assert.match(mt(14).layers.direct.text,/voice of your messengers/);
    assert.match(gr(14).layers.direct.text,/your deeds/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    const v=mt(10),t=v.layers.direct.tokens.filter(q=>q.surface==="Plunder");
    const s=v.source_tokens.flatMap(q=>q.components).filter(q=>norm(q.surface)==="בזו");
    assert.equal(t.length,2);assert.equal(s.length,2);
    for(let i=0;i<2;++i){
        const h=highlight(v,t[i].id);
        assert.ok(h.has(s[i].id)&&!h.has(s[1-i].id));
    }
}
