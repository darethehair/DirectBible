import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="jonah-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Jonah/2/"+n),gr=n=>ids.get("lxx/swete/Jonah/2/"+n);
    for(let n=1;n<=11;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/great fish/],[gr(1),/great sea creature/],
        [mt(5),/I will look again toward your holy temple/],[gr(5),/Will I look again toward your holy people\?/],
        [mt(6),/Seaweed was wrapped around my head/],[gr(6),/head sank into the fissures/],
        [mt(7),/brought my life up from the pit/],[gr(7),/let the ruin of my life come up/],
        [mt(10),/Salvation belongs to Yahweh/],[gr(11),/sea creature was commanded/]
    ]) assert.match(v.layers.direct.text,rx);
    assert.match(gr(5).layers.literal.text,/people/);
    assert.match(gr(5).source_text,/λαὸν/);
    const v=gr(1), src=v.source_tokens.flatMap(t=>t.components),
        dst=v.layers.direct.tokens.filter(t=>t.surface==="Jonah"),
        name=["Ἰωνᾶν","Ἰωνᾶς"].map(form=>src.find(t=>t.surface===form));
    assert.equal(dst.length,2);
    assert.ok(name.every(Boolean));
    for(const [i,t] of dst.entries()) {
        const h=highlight(v,t.id);
        assert.ok(h.has(name[i].id)&&!h.has(name[1-i].id));
    }
    for(const [n,marker] of [[4,"⁴"],[5,"⁵"],[6,"⁶"],[7,"⁷"],[8,"8"],[9,"⁹"],[10,"¹⁰"],[11,"¹¹"]]) {
        assert.equal(gr(n).source_tokens[0].surface,marker);
        assert.equal(gr(n).source_tokens[0].kind,"punctuation");
        assert.equal(gr(n).source_tokens[0].components.length,0);
        assert.equal(gr(n).source_tokens[0].end,gr(n).source_tokens[1].start);
    }
}
