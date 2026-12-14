import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="hab-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Hab/3/"+n),gr=n=>ids.get("lxx/swete/Hab/3/"+n);
    for(let n=1;n<=19;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.equal((mt(2).layers.direct.text.match(/midst of the years/gi)??[]).length,2);
    assert.match(gr(2).layers.direct.text,/Between two living beings/);
    assert.match(mt(5).layers.direct.text,/pestilence/);
    assert.match(gr(5).layers.direct.text,/a word will travel/);
    assert.match(mt(19).layers.direct.text,/stringed instruments/);
    assert.match(gr(19).layers.direct.text,/in his song/);
    for(const [i,marker,word] of [[2,"²","Κύριε"],[6,"⁶","ἔστη"],[11,"¹¹","ὁ"],[19,"¹9","Κύριος"]]){
        const src=gr(i).source_tokens;
        const n=src.findIndex(t=>t.surface.trim()===marker);
        assert.ok(n>=0 && src[n].kind==="punctuation" && src[n].components.length===0);
        assert.equal(src[n+1].surface,word);
        assert.equal(src[n].end,src[n+1].start);
    }
    const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,word,form] of [[mt(8),"rivers","נהרים"],[gr(8),"rivers","ποταμοις"]]){
        const a=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===form);
        const b=v.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(a.length,2);assert.equal(b.length,2);
        for(let i=0;i<2;++i){
            const h=highlight(v,b[i].id);
            assert.ok(h.has(a[i].id)&&!h.has(a[1-i].id));
        }
    }
}
