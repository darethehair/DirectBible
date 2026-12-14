import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-2-";
export function check({verses,correspondence}) {
    const map=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>map.get("mt/wlc/Zech/2/"+n);
    const gr=n=>map.get(n<=4?"lxx/swete/Zech/1/"+(17+n):"lxx/swete/Zech/2/"+(n-4));
    for(let n=1;n<=17;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const direct=v=>v.layers.direct.text;
    assert.match(gr(4).source_text,/Γαῦτα/);
    assert.match(direct(mt(4)),/cast down.*land of Judah/);
    assert.match(direct(gr(4)),/sharpen.*land of the Lord/);
    assert.match(direct(mt(7)),/was going out.*was going out/);
    assert.match(direct(gr(7)),/was standing.*was going out/);
    assert.match(gr(8).source_text,/Κατακάρπαως.*κμὶ/su);
    assert.match(direct(mt(10)),/spread you out like the four winds/);
    assert.match(direct(gr(10)),/gather you from the four winds/);
    assert.match(direct(mt(15)),/my people.*I will dwell/);
    assert.match(direct(gr(15)),/his people.*they will encamp/);
    assert.match(direct(mt(17)),/holy dwelling/);
    assert.match(direct(gr(17)),/holy clouds/);
    for(const [v,term,word] of [[mt(10),"Ah","הוי"],[gr(10),"Oh","ω"]]){
        const plain=s=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
        const native=v.source_tokens.flatMap(q=>q.components).filter(q=>plain(q.surface)===word);
        const english=v.layers.direct.tokens.filter(q=>plain(q.surface)===term.toLowerCase());
        assert.equal(native.length,2); assert.equal(english.length,2);
        for(let i=0;i<2;++i){
            const linked=highlight(v,english[i].id);
            assert.deepEqual(native.filter(q=>linked.has(q.id)).map(q=>q.id),[native[i].id]);
        }
    }
}
