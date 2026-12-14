import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mic-4-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Mic/4/"+n),gr=n=>ids.get(n===14?"lxx/swete/Mic/5/1":"lxx/swete/Mic/4/"+n);
    for(let n=1;n<=14;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(5).layers.direct.text,/each in the name of its god/);
    assert.match(gr(5).layers.direct.text,/each its own way/);
    assert.match(gr(8).layers.direct.text,/kingdom from Babylon/);
    assert.match(mt(14).layers.direct.text,/the judge of Israel/);
    assert.match(gr(14).layers.direct.text,/the gates of Israel/);
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,forms] of [[mt(3),["חרבתי","חרב"]],[gr(3),["οομφαιας","ρομφαιαν"]]]) {
        const all=v.source_tokens.flatMap(t=>t.components);
        const source=forms.map(s=>all.find(t=>norm(t.surface)===s));
        assert.ok(source.every(Boolean));
        for(const [i,word] of ["swords","sword"].entries()) {
            const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface===word).id);
            assert.ok(h.has(source[i].id)&&!h.has(source[1-i].id));
        }
    }
}
