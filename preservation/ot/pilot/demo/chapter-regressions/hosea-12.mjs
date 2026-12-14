import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";

export const mappingPrefix="hos-12-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Hos/12/"+n);
    const gr=n=>byId.get("lxx/swete/Hos/"+(n===1?"11/12":`12/${n-1}`));
    for (let n=1;n<=15;++n) {
        const map=correspondence.find(row=>row.mapping_id===mappingPrefix+n);
        assert.deepEqual(map.mt,[mt(n).id]);
        assert.deepEqual(map.lxx,[gr(n).id]);
    }
    assert.match(mt(2).layers.direct.text,/feeds on wind and chases the east wind/);
    assert.match(gr(2).layers.direct.text,/is an evil spirit; he pursued a scorching wind/);
    assert.match(mt(5).layers.direct.text,/He wept and he pleaded to him\. At Bethel he found him/);
    assert.match(gr(5).layers.direct.text,/They wept and made supplication to me\. In the house of On they found me/);
    assert.match(mt(12).layers.direct.text,/In Gilgal they sacrificed bulls/);
    assert.match(gr(12).layers.direct.text,/rulers sacrificing in Gilead/);
    assert.match(gr(12).layers.direct.text,/like tortoises/);
    assert.match(mt(15).layers.direct.text,/leave his bloodshed upon him/);
    assert.match(gr(15).layers.direct.text,/his blood will be poured out upon him/);

    for (const verse of [mt(13),gr(13)]) {
        const source=verse.source_tokens.flatMap(t=>t.components)
            .filter(t=>t.lemma_id==="oshb:802"||t.lemma_id==="pilot-grc:γυνή");
        const dest=verse.layers.direct.tokens.filter(t=>t.surface==="wife");
        assert.equal(source.length,2);
        assert.equal(dest.length,2);
        for (let i=0;i<2;i++) {
            const active=highlight(verse,dest[i].id);
            assert.ok(active.has(source[i].id)&&!active.has(source[1-i].id));
        }
    }
}
