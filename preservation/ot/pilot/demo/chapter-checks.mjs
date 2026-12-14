import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { highlight } from "./highlight.mjs";

export function checkChapterRegressions({ verses, correspondence }) {
    // Match the first record exactly as Array.find would, without rescanning the corpus.
    const idIndex = new Map();
    for (const verse of verses) if (!idIndex.has(verse.id)) idIndex.set(verse.id, verse);
    // Preserve Array.find's first matching row, including where MT spans overlap.
    const firstMappingByMT = new Map();
    for (const row of correspondence) {
        for (const id of row.mt) {
            if (!firstMappingByMT.has(id)) firstMappingByMT.set(id, row);
        }
    }
    const findMappingForMT = verseId => firstMappingByMT.get(verseId);
    const levSix18 = idIndex.get("mt/wlc/Lev/6/18");
    if (levSix18) {
        const norm = s => s.normalize("NFD").replace(/\p{M}/gu, "");
        const verbs = levSix18.source_tokens.flatMap(token => token.components).filter(component => norm(component.surface) === "תשחט");
        const words = levSix18.layers.direct.tokens.filter(token => token.surface === "slaughtered");
        assert.equal(verbs.length, 2);
        assert.equal(words.length, 2);
        for (const [i,word] of words.entries()) {
            const active = highlight(levSix18, word.id);
            assert.ok(active.has(verbs[i].id));
            assert.ok(!active.has(verbs[1-i].id));
        }
    }
    const lev4 = idIndex.get("mt/wlc/Lev/4/18");
    if (lev4) {
        const norm = text => text.normalize("NFD").replace(/\p{M}/gu, "");
        const blood = lev4.source_tokens.flatMap(token => token.components).filter(component => norm(component.surface) === "דם");
        const words = lev4.layers.direct.tokens.filter(token => token.surface === "blood");
        assert.equal(blood.length, 2);
        assert.equal(words.length, 2);
        for (const [i,word] of words.entries()) {
            const active = highlight(lev4, word.id);
            assert.ok(active.has(blood[i].id));
            assert.ok(!active.has(blood[1-i].id));
        }
    }
    const lev3 = idIndex.get("lxx/swete/Lev/3/5");
    if (lev3) {
        const altars = lev3.source_tokens.filter(token => token.surface.normalize("NFD").replace(/\p{M}/gu, "").startsWith("θυσιαστηρι"));
        const words = lev3.layers.direct.tokens.filter(token => token.surface === "altar");
        assert.equal(altars.length, 2);
        assert.equal(words.length, 2);
        for (const [i,word] of words.entries()) {
            const active = highlight(lev3, word.id);
            assert.ok(active.has(altars[i].components[0].id));
            assert.ok(!active.has(altars[1-i].components[0].id));
        }
    }
    const lev2 = idIndex.get("lxx/swete/Lev/2/16");
    if (lev2) {
        const norm = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
        for (const [english, greek] of [["oil", "ελαιω"], ["frankincense", "λιβανον"]]) {
            const source = lev2.source_tokens.filter(token => norm(token.surface) === greek);
            const words = lev2.layers.direct.tokens.filter(token => token.surface === english);
            assert.equal(source.length, 2);
            assert.equal(words.length, 2);
            for (const [i,word] of words.entries()) {
                const active = highlight(lev2, word.id);
                assert.ok(active.has(source[i].components[0].id));
                assert.ok(!active.has(source[1-i].components[0].id));
            }
        }
    }
    const lev6 = idIndex.get("lxx/swete/Lev/1/6");
    if (lev6) {
        const repeated = lev6.source_tokens.filter(token => token.surface.normalize("NFC") === "ἐκδείραντες".normalize("NFC"));
        const words = lev6.layers.direct.tokens.filter(token => token.surface.toLowerCase() === "skinned");
        assert.equal(repeated.length, 2);
        assert.equal(words.length, 2);
        for (const [index, word] of words.entries()) {
            const active = highlight(lev6, word.id);
            assert.ok(active.has(repeated[index].components[0].id));
            assert.ok(!active.has(repeated[1-index].components[0].id));
        }
        const lev5 = idIndex.get("mt/wlc/Lev/1/5");
        const blood = lev5.layers.direct.tokens.filter(token => token.surface === "blood");
        assert.equal(blood.length, 2);
        const source = lev5.source_tokens.flatMap(token => token.components).filter(component => component.surface.replace(/[\u0591-\u05af\u05bd]/g, "") === "דָּם");
        assert.equal(source.length, 2);
        for (const [i,word] of blood.entries()) {
            const active = highlight(lev5, word.id);
            assert.ok(active.has(source[i].id));
            assert.ok(!active.has(source[1-i].id));
        }
    }
    const awakening = idIndex.get("lxx/swete-old-greek/Dan/12/2");
    if (awakening) {
        const mt = idIndex.get("mt/wlc/Dan/12/2");
        assert.match(mt.layers.direct.text, /eternal life/);
        assert.match(awakening.layers.direct.text, /others to reproach, others to dispersion and eternal shame/);
        const clauses = awakening.source_tokens.filter(token => token.surface === "οἱ");
        const others = awakening.layers.direct.tokens.filter(token => token.surface === "others");
        assert.equal(clauses.length, 3);
        assert.equal(others.length, 2);
        for (const [index, token] of others.entries()) {
            const active = highlight(awakening, token.id);
            assert.ok(active.has(clauses[index + 1].components[0].id));
            assert.ok(!active.has(clauses[2 - index].components[0].id));
        }
        for (const id of ["mt/wlc/Dan/12/", "lxx/swete-old-greek/Dan/12/"]) {
            assert.match(idIndex.get(id + "11").layers.direct.text, /a thousand two hundred and ninety days/);
            assert.match(idIndex.get(id + "12").layers.direct.text, /a thousand three hundred thirty and five days/);
        }
        assert.match(idIndex.get("mt/wlc/Dan/12/13").layers.direct.text, /your lot/);
        assert.match(idIndex.get("lxx/swete-old-greek/Dan/12/13").layers.direct.text, /your glory/);
    }
    const romans = idIndex.get("lxx/swete-old-greek/Dan/11/30");
    if (romans) {
        const mt = idIndex.get("mt/wlc/Dan/11/30");
        assert.match(mt.layers.direct.text, /ships of Kittim/);
        assert.match(romans.layers.direct.text, /Romans/);
        const name = romans.source_tokens.find(token => token.surface === "Ῥωμαῖοι");
        const translation = romans.layers.direct.tokens.find(token => token.surface === "Romans");
        assert.ok(highlight(romans, translation.id).has(name.components[0].id));
        const king = idIndex.get("lxx/swete-old-greek/Dan/11/5");
        const parts = king.source_tokens.filter(token => ["δυναστεύ", "σει"].includes(token.surface));
        assert.equal(parts.length, 2);
        const rule = king.layers.direct.tokens.find(token => token.surface === "rule");
        const active = highlight(king, rule.id);
        for (const part of parts) assert.ok(active.has(part.components[0].id));
    }
    const dan10 = idIndex.get("lxx/swete-old-greek/Dan/10/9");
    if (dan10) {
        const mt = idIndex.get("mt/wlc/Dan/10/9");
        assert.match(mt.layers.direct.text, /I heard the sound/);
        assert.match(dan10.layers.direct.text, /I did not hear/);
        const negation = dan10.source_tokens.find(token => token.surface === "οὐκ");
        const not = dan10.layers.direct.tokens.find(token => token.surface === "not");
        assert.ok(highlight(dan10, not.id).has(negation.components[0].id));
        const sounds = mt.source_tokens.filter(token => /^ק[֣֥֖]*וֹ?ל/u.test(token.surface));
        const english = mt.layers.direct.tokens.filter(token => token.surface === "sound");
        assert.equal(sounds.length, 2);
        assert.equal(english.length, 2);
        for (const [i, token] of english.entries()) {
            const active = highlight(mt, token.id);
            assert.ok(active.has(sounds[i].components[0].id));
            assert.ok(!active.has(sounds[1-i].components[0].id));
        }
        const mtDate = idIndex.get("mt/wlc/Dan/10/1");
        const greekDate = idIndex.get("lxx/swete-old-greek/Dan/10/1");
        assert.match(mtDate.layers.direct.text, /third year/);
        assert.match(greekDate.layers.direct.text, /first year/);
    }
    const danielDream = correspondence.find(row => row.mapping_id === "dan-4-7");
    if (danielDream) {
        const oldGreek = "lxx/swete-old-greek/Dan/4/";
        assert.deepEqual(danielDream.lxx, ["7", "9", "8"].map(ref => oldGreek + ref));
        const fulfilled = correspondence.find(row => row.mapping_id === "dan-4-30");
        assert.deepEqual(fulfilled.lxx, ["30", "30a", "30b", "30c"].map(ref => oldGreek + ref));
        const confession = idIndex.get(oldGreek + "30a");
        assert.equal(confession.source_tokens[0].surface, "ᵃ");
        assert.equal(confession.source_tokens[0].kind, "punctuation");
        const conclusion = idIndex.get(oldGreek + "34c");
        assert.match(conclusion.source_text, /θεκέλ, ἕσταται\.$/u);
        const beasts = idIndex.get("mt/wlc/Dan/4/22");
        const recipients = beasts.source_tokens.filter(token => token.surface.endsWith("לָ֣ךְ"));
        const feed = beasts.layers.direct.tokens.find(token => token.surface === "feed");
        const feedRecipient = beasts.layers.direct.tokens[
            beasts.layers.direct.tokens.indexOf(feed) + 1];
        assert.equal(feedRecipient.surface, "you");
        const active = highlight(beasts, feedRecipient.id);
        assert.ok(active.has(recipients[1].components[1].id));
        assert.ok(!active.has(recipients[0].components.at(-1).id));
        assert.ok(!active.has(recipients[2].components[1].id));
    }
    const inscription = idIndex.get("mt/wlc/Dan/5/25");
    if (inscription) {
        const names = inscription.layers.direct.tokens.filter(token => token.surface === "Mene");
        const menes = inscription.source_tokens.filter(token => /^מְנֵ/u.test(token.surface));
        assert.equal(names.length, 2);
        assert.equal(menes.length, 2);
        for (const [index, token] of names.entries()) {
            const active = highlight(inscription, token.id);
            assert.ok(active.has(menes[index].components[0].id));
            assert.ok(!active.has(menes[1 - index].components[0].id));
        }
        const passage = correspondence.find(row => row.mapping_id === "dan-5-17");
        assert.deepEqual(passage.lxx, ["lxx/swete-old-greek/Dan/5/17", "lxx/swete-old-greek/Dan/5/23"]);
    }
    const satraps = correspondence.find(row => row.mapping_id === "dan-6-1");
    if (satraps) {
        assert.deepEqual(satraps.lxx, ["lxx/swete-old-greek/Dan/5/31", "lxx/swete-old-greek/Dan/6/1"]);
        const mt = idIndex.get("mt/wlc/Dan/6/2");
        const greek = idIndex.get("lxx/swete-old-greek/Dan/6/1");
        assert.match(mt.layers.direct.text, /a hundred and twenty satraps/);
        assert.match(greek.layers.direct.text, /a hundred twenty-seven satraps/);
        const marker = greek.source_tokens.find(token => token.surface === "(2)");
        assert.equal(marker.kind, "punctuation");
        assert.deepEqual(highlight(greek, marker.id), new Set([marker.id]));
        const oath = idIndex.get("lxx/swete-old-greek/Dan/6/12a");
        assert.equal(oath.source_tokens[0].kind, "punctuation");
        assert.equal(oath.source_tokens[0].surface, "a");
    }
    const clouds = idIndex.get("lxx/swete-old-greek/Dan/7/13");
    if (clouds) {
        const mt = idIndex.get("mt/wlc/Dan/7/13");
        assert.match(mt.layers.direct.text, /to the Ancient of Days/);
        assert.match(clouds.layers.direct.text, /like an Ancient of Days/);
        const comparisons = clouds.layers.direct.tokens.filter(token => token.surface === "like");
        const sources = clouds.source_tokens.filter(token => token.surface === "ὡς");
        assert.equal(comparisons.length, 2);
        assert.equal(sources.length, 2);
        for (const [index, token] of comparisons.entries()) {
            const active = highlight(clouds, token.id);
            assert.ok(active.has(sources[index].components[0].id));
            assert.ok(!active.has(sources[1 - index].components[0].id));
        }
        const kings = idIndex.get("mt/wlc/Dan/7/17");
        const kingdoms = idIndex.get("lxx/swete-old-greek/Dan/7/17");
        assert.match(kings.layers.direct.text, /kings who will arise/);
        assert.match(kingdoms.layers.direct.text, /kingdoms which will perish/);
    }
    const count = idIndex.get("lxx/swete-old-greek/Dan/8/14");
    if (count) {
        const mt = idIndex.get("mt/wlc/Dan/8/14");
        assert.match(count.layers.direct.text, /three hundred days, evening and morning/);
        assert.match(mt.layers.direct.text, /three hundred evenings and mornings/);
        assert.doesNotMatch(mt.layers.direct.text, /days/);
        const vision = idIndex.get("lxx/swete-old-greek/Dan/8/25");
        const lifted = vision.layers.direct.tokens.find(token => token.surface === "lifted");
        const verb = vision.source_tokens.filter(token => ["ὑψωθή", "σεται"].includes(token.surface));
        assert.equal(verb.length, 2);
        const active = highlight(vision, lifted.id);
        for (const token of verb) assert.ok(active.has(token.components[0].id));
        const heart = vision.source_tokens.find(token => token.surface === "καρδία");
        assert.ok(!active.has(heart.components[0].id));
    }
    const prophecy = idIndex.get("lxx/swete-old-greek/Dan/9/26");
    if (prophecy) {
        const mt = idIndex.get("mt/wlc/Dan/9/25");
        assert.match(mt.layers.direct.text, /seven weeks\. And for sixty-two weeks/);
        const anointing = prophecy.layers.direct.tokens.find(token => token.surface === "anointing");
        const anointed = prophecy.layers.direct.tokens.find(token => token.surface === "anointed");
        const noun = prophecy.source_tokens.find(token => token.surface === "χρίσμα");
        const title = prophecy.source_tokens.find(token => token.surface === "χριστοῦ");
        assert.ok(highlight(prophecy, anointing.id).has(noun.components[0].id));
        assert.ok(!highlight(prophecy, anointing.id).has(title.components[0].id));
        assert.ok(highlight(prophecy, anointed.id).has(title.components[0].id));
        assert.ok(!highlight(prophecy, anointed.id).has(noun.components[0].id));
        const final = idIndex.get("lxx/swete-old-greek/Dan/9/27");
        assert.match(final.layers.direct.text, /sixty-two years/);
    }
    const levSevenEnd = correspondence.find(row => row.mapping_id === "lev-7-37");
    if (levSevenEnd) {
        assert.deepEqual(levSevenEnd.mt, ["mt/wlc/Lev/7/37", "mt/wlc/Lev/7/38"]);
        assert.deepEqual(levSevenEnd.lxx, ["lxx/swete/Lev/7/27"]);
        const start = correspondence.find(row => row.mapping_id === "lev-7-1");
        assert.deepEqual(start.lxx, ["lxx/swete/Lev/6/31"]);
        const fat = idIndex.get("lxx/swete/Lev/6/33");
        const source = fat.source_tokens.filter(t => t.surface === "στέαρ");
        const direct = fat.layers.direct.tokens.filter(t => t.surface === "fat");
        assert.equal(source.length, 3);
        assert.equal(direct.length, 3);
        for (let i = 0; i < 3; i++) {
            const active = highlight(fat, direct[i].id);
            for (let j = 0; j < 3; j++) assert.equal(active.has(source[j].components[0].id), i === j);
        }
    }
    const levEight = correspondence.find(row => row.mapping_id === "lev-8-10");
    if (levEight) {
        assert.deepEqual(levEight.mt, ["mt/wlc/Lev/8/10", "mt/wlc/Lev/8/11"]);
        assert.deepEqual(levEight.lxx, ["lxx/swete/Lev/8/10", "lxx/swete/Lev/8/11"]);
        const verse = idIndex.get("mt/wlc/Lev/8/8");
        const norm = s => s.normalize("NFD").replace(/\p{M}/gu, "");
        const source = verse.source_tokens.flatMap(t => t.components).filter(c => norm(c.surface) === "חשן");
        const words = verse.layers.direct.tokens.filter(t => t.surface === "breastpiece");
        assert.equal(source.length, 2);
        assert.equal(words.length, 2);
        for (const [i, word] of words.entries()) {
            const active = highlight(verse, word.id);
            assert.ok(active.has(source[i].id));
            assert.ok(!active.has(source[1-i].id));
        }
    }
    const levTen = idIndex.get("mt/wlc/Lev/10/1");
    if (levTen) {
        const norm = s => s.normalize("NFD").replace(/\p{M}/gu, "");
        const source = levTen.source_tokens.flatMap(t => t.components).filter(c => norm(c.surface) === "אש");
        const words = levTen.layers.direct.tokens.filter(t => t.surface === "fire");
        assert.equal(source.length, 2);
        assert.equal(words.length, 2);
        for (const [i, word] of words.entries()) {
            const active = highlight(levTen, word.id);
            assert.ok(active.has(source[i].id));
            assert.ok(!active.has(source[1-i].id));
        }
    }
    const levEleven = idIndex.get("mt/wlc/Lev/11/42");
    if (levEleven) {
        const word = levEleven.source_tokens.find(t => t.surface === "גָּח֜וֹן");
        assert.ok(word, "Enlarged waw must remain within the running Hebrew word");
        const belly = levEleven.layers.direct.tokens.find(t => t.surface === "belly");
        assert.ok(highlight(levEleven, belly.id).has(word.components[0].id));
        const passage = correspondence.find(r => r.mapping_id === "lev-11-15");
        assert.deepEqual(passage.mt, ["mt/wlc/Lev/11/15", "mt/wlc/Lev/11/16"]);
        assert.deepEqual(passage.lxx, ["lxx/swete/Lev/11/15", "lxx/swete/Lev/11/16"]);
    }

    for (const [id, numeral] of [["mt/wlc/Lev/12/8", "אחד"], ["lxx/swete/Lev/12/8", "μιαν"]]) {
        const verse = idIndex.get(id);
        if (!verse) continue;
        const norm = text => text.normalize("NFD").replace(/\p{M}/gu, "");
        const sources = verse.source_tokens.flatMap(t => t.components).filter(c => norm(c.surface) === numeral);
        const words = verse.layers.direct.tokens.filter(t => t.surface === "one");
        assert.equal(sources.length, 2);
        assert.equal(words.length, 2);
        for (const [i, word] of words.entries()) {
            assert.ok(highlight(verse, word.id).has(sources[i].id));
            assert.ok(!highlight(verse, word.id).has(sources[1-i].id));
            assert.ok(highlight(verse, sources[i].id).has(word.id));
            assert.ok(!highlight(verse, sources[i].id).has(words[1-i].id));
        }
    }
    for (const [number, restored] of [[2, ["of", "Israel"]], [8, ["shall", "make", "atonement", "for"]]]) {
        const verse = idIndex.get(`lxx/swete/Lev/12/${number}`);
        if (!verse) continue;
        const tokens = new Map(verse.layers.direct.tokens.map(t => [t.id, t.surface]));
        const edge = verse.edges.find(e => e.target_layer === "direct" && e.relation === "supplied"
            && e.target_ids.map(id => tokens.get(id)).join(" ") === restored.join(" "));
        assert.ok(edge, "Contextual Greek restoration must be marked supplied");
        assert.deepEqual(edge.source_ids, []);
        for (const id of edge.target_ids) assert.equal(highlight(verse, id).size, 0);
    }
    const levThirteen = idIndex.get("lxx/swete/Lev/13/2");
    if (levThirteen) {
        const joined = levThirteen.source_tokens.find(t => t.surface === "Ἀνἐάν");
        assert.ok(joined);
        assert.deepEqual(joined.components.map(c => c.surface), ["Ἀν", "ἐάν"]);
        const word = levThirteen.layers.direct.tokens.find(t => t.surface === "If");
        const active = highlight(levThirteen, word.id);
        assert.ok(active.has(joined.components[1].id));
        assert.ok(!active.has(joined.components[0].id));
        assert.deepEqual(correspondence.find(r => r.mapping_id === "lev-13-43").lxx,
            ["lxx/swete/Lev/13/43", "lxx/swete/Lev/13/44"]);
    }

    const levFourteen = idIndex.get("mt/wlc/Lev/14/14");
    if (levFourteen) {
        const norm = t => t.normalize("NFD").replace(/\p{M}/gu, "");
        const rights = levFourteen.source_tokens.flatMap(t => t.components).filter(c => norm(c.surface) === "ימנית");
        const words = levFourteen.layers.direct.tokens.filter(t => t.surface === "right");
        assert.equal(rights.length, 3);
        assert.equal(words.length, 3);
        for (const [i, word] of words.entries()) {
            const active = highlight(levFourteen, word.id);
            assert.deepEqual(rights.filter(c => active.has(c.id)).map(c => c.id), [rights[i].id]);
        }
        const mt = idIndex.get("mt/wlc/Lev/14/39");
        const lxx = idIndex.get("lxx/swete/Lev/14/39");
        assert.match(mt.layers.direct.text, /if the lesion has spread/);
        assert.match(lxx.layers.direct.text, /the lesion did not spread/);
    }

    const levFifteen = idIndex.get("lxx/swete/Lev/15/19");
    if (levFifteen) {
        const joined = levFifteen.source_tokens.find(t => t.surface === "ἁπτόαὐτῆς");
        assert.deepEqual(joined.components.map(c => c.surface), ["ἁπτό", "αὐτῆς"]);
        const direct = levFifteen.layers.direct.tokens;
        const i = direct.findIndex(t => t.surface === "touching");
        assert.ok(highlight(levFifteen, direct[i].id).has(joined.components[0].id));
        assert.ok(!highlight(levFifteen, direct[i].id).has(joined.components[1].id));
        assert.ok(highlight(levFifteen, direct[i + 1].id).has(joined.components[1].id));
        assert.ok(!highlight(levFifteen, direct[i + 1].id).has(joined.components[0].id));
        const mt = idIndex.get("mt/wlc/Lev/15/27");
        const lxx = idIndex.get("lxx/swete/Lev/15/27");
        assert.match(mt.layers.direct.text, /touching them/);
        assert.match(lxx.layers.direct.text, /touching her/);
    }

    const levSixteen = idIndex.get("mt/wlc/Lev/16/8");
    if (levSixteen) {
        const norm = t => t.normalize("NFD").replace(/\p{M}/gu, "");
        const sources = levSixteen.source_tokens.flatMap(t => t.components).filter(c => norm(c.surface) === "גורל");
        const words = levSixteen.layers.direct.tokens.filter(t => t.surface === "lot");
        assert.equal(sources.length, 2);
        assert.equal(words.length, 2);
        for (const [i, word] of words.entries()) {
            const active = highlight(levSixteen, word.id);
            assert.ok(active.has(sources[i].id));
            assert.ok(!active.has(sources[1-i].id));
        }
        const hands = idIndex.get("mt/wlc/Lev/16/21");
        assert.equal(norm(hands.readings[0].ketiv.surface), "ידו");
        assert.equal(norm(hands.readings[0].qere.surface), "ידיו");
    }

    const levSeventeen = idIndex.get("lxx/swete/Lev/17/6");
    if (levSeventeen) {
        const original = levSeventeen.source_tokens.filter(t => t.surface.startsWith("Τυρ"));
        const english = levSeventeen.layers.direct.tokens.filter(t => t.surface === "Tyrian");
        assert.equal(original.length, 2);
        assert.equal(english.length, 2);
        for (const [i, word] of english.entries()) {
            const active = highlight(levSeventeen, word.id);
            assert.ok(active.has(original[i].components[0].id));
            assert.ok(!active.has(original[1-i].components[0].id));
        }
    }

    const levEighteen = idIndex.get("mt/wlc/Lev/18/21");
    if (levEighteen) {
        const greek = idIndex.get("lxx/swete/Lev/18/21");
        assert.match(levEighteen.layers.direct.text, /Molech/);
        assert.match(greek.layers.direct.text, /serve a ruler/);
        const passage = correspondence.find(r => r.mapping_id === "lev-18-14");
        assert.deepEqual(passage.mt, ["mt/wlc/Lev/18/14", "mt/wlc/Lev/18/15"]);
        assert.deepEqual(passage.lxx, ["lxx/swete/Lev/18/14", "lxx/swete/Lev/18/15"]);
    }

    const levNineteen = idIndex.get("mt/wlc/Lev/19/26");
    if (levNineteen) {
        const greek = idIndex.get("lxx/swete/Lev/19/26");
        assert.match(levNineteen.layers.direct.text, /over the blood/);
        assert.match(greek.layers.direct.text, /on the mountains/);
        const weights = idIndex.get("mt/wlc/Lev/19/36");
        const norm = t => t.normalize("NFD").replace(/\p{M}/gu, "");
        const refs = weights.source_tokens.flatMap(t => t.components).filter(c => norm(c.surface) === "צדק");
        const words = weights.layers.direct.tokens.filter(t => t.surface.toLowerCase() === "just");
        assert.equal(refs.length, 4);
        assert.equal(words.length, 4);
        for (const [i, word] of words.entries()) {
            const active = highlight(weights, word.id);
            assert.deepEqual(refs.filter(c => active.has(c.id)).map(c => c.id), [refs[i].id]);
        }
    }

    const levTwenty = idIndex.get("mt/wlc/Lev/20/2");
    if (levTwenty) {
        const greek = idIndex.get("lxx/swete/Lev/20/2");
        assert.match(levTwenty.layers.direct.text, /Molech/);
        assert.match(greek.layers.direct.text, /to a ruler/);
        assert.doesNotMatch(greek.layers.direct.text, /Molech/);
        const mt = idIndex.get("mt/wlc/Lev/20/22");
        const lxx = idIndex.get("lxx/swete/Lev/20/22");
        assert.match(mt.layers.direct.text, /vomit you out/);
        assert.match(lxx.layers.direct.text, /disgusted with you/);
    }

    const levTwentyOne = idIndex.get("mt/wlc/Lev/21/5");
    if (levTwentyOne) {
        assert.equal(levTwentyOne.readings[0].ketiv.surface, "יקרחה");
        const nine = correspondence.find(r => r.mapping_id === "lev-21-9");
        assert.deepEqual(nine.mt, ["mt/wlc/Lev/21/9", "mt/wlc/Lev/21/10"]);
        assert.deepEqual(nine.lxx, ["lxx/swete/Lev/21/9", "lxx/swete/Lev/21/10"]);
        const greek = idIndex.get("lxx/swete/Lev/21/10");
        assert.match(greek.layers.direct.text, /remove the turban/);
    }

    const levTwentyTwo = idIndex.get("mt/wlc/Lev/22/23");
    if (levTwentyTwo) {
        const greek = idIndex.get("lxx/swete/Lev/22/23");
        assert.match(levTwentyTwo.layers.direct.text, /freewill offering/);
        assert.match(greek.layers.direct.text, /ear cut off or with docked tail/);
        const commands = idIndex.get("lxx/swete/Lev/22/31");
        const supplied = commands.layers.direct.tokens.find(t => t.surface === "commands");
        assert.ok(supplied);
        assert.ok(!commands.source_tokens.flatMap(t => t.components).some(c => highlight(commands, supplied.id).has(c.id)));
    }

    const levTwentyThree = idIndex.get("mt/wlc/Lev/23/11");
    if (levTwentyThree) {
        const greek = idIndex.get("lxx/swete/Lev/23/11");
        assert.match(levTwentyThree.layers.direct.text, /after the Sabbath/);
        assert.match(greek.layers.direct.text, /after the first day/);
        const dateMt = idIndex.get("mt/wlc/Lev/23/27");
        const dateLxx = idIndex.get("lxx/swete/Lev/23/27");
        assert.match(dateMt.layers.direct.text, /tenth/);
        assert.doesNotMatch(dateLxx.layers.direct.text, /tenth/);
        assert.ok(dateLxx.source_tokens.some(t => t.surface === "ἄτῃ"));
    }

    const levTwentyFour = idIndex.get("mt/wlc/Lev/24/7");
    if (levTwentyFour) {
        const greek = idIndex.get("lxx/swete/Lev/24/7");
        assert.doesNotMatch(levTwentyFour.layers.direct.text, /salt/);
        assert.match(greek.layers.direct.text, /frankincense and salt/);
        const salt = greek.layers.direct.tokens.find(t => t.surface === "salt");
        const nativeSalt = greek.source_tokens.find(t => t.surface === "ἅλα");
        const frankincense = greek.source_tokens.find(t => t.surface.normalize("NFD").replace(/\p{M}/gu, "") === "λιβανον");
        const active = highlight(greek, salt.id);
        assert.ok(active.has(nativeSalt.components[0].id));
        assert.ok(!active.has(frankincense.components[0].id));
    }

    const levTwentyFive = idIndex.get("mt/wlc/Lev/25/28");
    if (levTwentyFive) {
        const greek = idIndex.get("lxx/swete/Lev/25/28");
        assert.doesNotMatch(levTwentyFive.layers.direct.text, /sixth year/);
        assert.match(greek.layers.direct.text, /sixth year of the release/);
        const wall = idIndex.get("mt/wlc/Lev/25/30");
        assert.equal(wall.readings[0].ketiv.surface, "לא");
        assert.match(wall.layers.direct.text, /has a wall/);
        const passage = correspondence.find(r => r.mapping_id === "lev-25-52");
        assert.deepEqual(passage.lxx, ["lxx/swete/Lev/25/52", "lxx/swete/Lev/25/53"]);
    }

    const levTwentySix = idIndex.get("mt/wlc/Lev/26/11");
    if (levTwentySix) {
        const greek = idIndex.get("lxx/swete/Lev/26/11");
        assert.match(levTwentySix.layers.direct.text, /my dwelling/);
        assert.match(greek.layers.direct.text, /my covenant/);
        const passage = correspondence.find(r => r.mapping_id === "lev-26-5");
        assert.deepEqual(passage.mt, ["mt/wlc/Lev/26/5", "mt/wlc/Lev/26/6"]);
        assert.deepEqual(passage.lxx, ["lxx/swete/Lev/26/5", "lxx/swete/Lev/26/6"]);
        const greekWar = idIndex.get("lxx/swete/Lev/26/5");
        assert.match(greekWar.layers.direct.text, /war shall not pass/);
    }

    const levTwentySeven = idIndex.get("mt/wlc/Lev/27/25");
    if (levTwentySeven) {
        const greek = idIndex.get("lxx/swete/Lev/27/25");
        assert.match(levTwentySeven.layers.direct.text, /shekel shall be twenty gerahs/);
        assert.match(greek.layers.direct.text, /didrachma shall be twenty obols/);
        const silver = idIndex.get("lxx/swete/Lev/27/3");
        assert.match(silver.layers.direct.text, /fifty didrachmas of silver/);
        const partial = idIndex.get("lxx/swete/Lev/27/5");
        assert.doesNotMatch(partial.layers.direct.text, /female|didrachma/);
    }

    const numbersOne = idIndex.get("mt/wlc/Num/1/35");
    if (numbersOne) {
        const greek = idIndex.get("lxx/swete/Num/1/33");
        assert.match(numbersOne.layers.direct.text, /thirty-two thousand and two hundred/);
        assert.match(greek.layers.direct.text, /thirty-two thousand and three hundred/);
        const cluster = correspondence.find(r => r.mapping_id === "num-1-24");
        assert.deepEqual(cluster.mt, Array.from({length: 14}, (_, i) => `mt/wlc/Num/1/${24+i}`));
        assert.deepEqual(cluster.lxx, Array.from({length: 14}, (_, i) => `lxx/swete/Num/1/${24+i}`));
        const tent = idIndex.get("lxx/swete/Num/1/1");
        const supplied = tent.layers.direct.tokens.find(t => t.surface === "tent");
        assert.ok(supplied);
        assert.ok(!tent.source_tokens.flatMap(t => t.components).some(c => highlight(tent, supplied.id).has(c.id)));
    }

    const numbersTwo = idIndex.get("mt/wlc/Num/2/21");
    if (numbersTwo) {
        const greek = idIndex.get("lxx/swete/Num/2/21");
        assert.match(numbersTwo.layers.direct.text, /thirty-two thousand and two hundred/);
        assert.match(greek.layers.direct.text, /thirty-two thousand and four hundred/);
        const tally = idIndex.get("lxx/swete/Num/2/30");
        const repetitions = tally.layers.direct.tokens.filter(t => t.surface === "hundred");
        const originals = tally.source_tokens.filter(t => t.surface.startsWith("τετρακ"));
        assert.equal(repetitions.length, 2);
        assert.equal(originals.length, 2);
        for (const [i, word] of repetitions.entries()) {
            const hits = highlight(tally, word.id);
            assert.ok(hits.has(originals[i].components[0].id));
            assert.ok(!hits.has(originals[1-i].components[0].id));
        }
    }

    const numbersThree = idIndex.get("mt/wlc/Num/3/34");
    if (numbersThree) {
        const greek = idIndex.get("lxx/swete/Num/3/34");
        assert.match(numbersThree.layers.direct.text, /six thousand and two hundred/);
        assert.match(greek.layers.direct.text, /six thousand and fifty/);
        const fire = idIndex.get("lxx/swete/Num/3/4");
        assert.match(fire.layers.direct.text, /before the Tyrian/);
        assert.match(fire.layers.direct.text, /before the Lord/);
        const payment = idIndex.get("lxx/swete/Num/3/47");
        assert.match(payment.layers.direct.text, /twenty obols per shekel/);
    }

    const numbersFour = idIndex.get("mt/wlc/Num/4/3");
    if (numbersFour) {
        const greek = idIndex.get("lxx/swete/Num/4/3");
        assert.match(numbersFour.layers.direct.text, /thirty years old/);
        assert.match(greek.layers.direct.text, /twenty-five years old/);
        const mtAltar = idIndex.get("mt/wlc/Num/4/13");
        const lxxAltar = idIndex.get("lxx/swete/Num/4/13");
        assert.match(mtAltar.layers.direct.text, /remove ashes/);
        assert.match(lxxAltar.layers.direct.text, /lay the cover/);
        const extra = idIndex.get("lxx/swete/Num/4/14");
        assert.match(extra.layers.direct.text, /the basin and its stand/);
    }

    const numbersFive = idIndex.get("mt/wlc/Num/5/17");
    if (numbersFive) {
        const greek = idIndex.get("lxx/swete/Num/5/17");
        assert.match(numbersFive.layers.direct.text, /holy water/);
        assert.match(greek.layers.direct.text, /clean living water/);
        const mtWater = idIndex.get("mt/wlc/Num/5/18");
        const lxxWater = idIndex.get("lxx/swete/Num/5/18");
        assert.match(mtWater.layers.direct.text, /bitter water/);
        assert.match(lxxWater.layers.direct.text, /water of the test/);
        const oath = idIndex.get("mt/wlc/Num/5/19");
        assert.match(oath.layers.direct.text, /make her swear/);
    }

    const numbersSix = idIndex.get("mt/wlc/Num/6/24");
    if (numbersSix) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/6/" + n);
        const direct = (v, word) => v.layers.direct.tokens.filter(t => t.surface === word);
        const source = (v, token) => v.edges.filter(e => e.target_layer === "direct" && e.target_ids.includes(token.id)).flatMap(e => e.source_ids);
        const mtYou = direct(numbersSix, "you");
        assert.equal(mtYou.length, 2);
        assert.equal(source(numbersSix, mtYou[0]).length, 1);
        assert.equal(source(numbersSix, mtYou[1]).length, 1);
        assert.notDeepEqual(source(numbersSix, mtYou[0]), source(numbersSix, mtYou[1]));
        const greek = verse("lxx/swete", 24);
        const greekYou = direct(greek, "you");
        assert.equal(greekYou.length, 2);
        assert.equal(source(greek, greekYou[0]).length, 1);
        assert.equal(source(greek, greekYou[1]).length, 0);
        assert.match(verse("mt/wlc", 4).layers.direct.text, /seeds as far as the skin/);
        assert.match(verse("lxx/swete", 4).layers.direct.text, /pressed skins up to grape seed/);
        assert.match(verse("lxx/swete", 16).layers.direct.text, /before the Tyrian/);
    }

    const numbersSeven = idIndex.get("mt/wlc/Num/7/29");
    if (numbersSeven) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/7/" + n);
        assert.match(numbersSeven.layers.direct.text, /two cattle, five rams, five he-goats/);
        assert.doesNotMatch(verse("lxx/swete", 29).layers.direct.text, /heifers|rams|he-goats/);
        assert.match(verse("lxx/swete", 41).layers.direct.text, /two heifers, five rams, five year-old ewe lambs/);
        assert.doesNotMatch(verse("mt/wlc", 89).layers.direct.text, /voice of the Lord/);
        assert.match(verse("lxx/swete", 89).layers.direct.text, /voice of the Lord/);
        const repeated = verse("mt/wlc", 17);
        const fives = repeated.layers.direct.tokens.filter(t => t.surface === "five");
        const anchors = fives.map(t => repeated.edges.filter(e => e.target_layer === "direct" && e.target_ids.includes(t.id)).flatMap(e => e.source_ids));
        assert.equal(fives.length, 3);
        assert.ok(anchors.every(ids => ids.length === 1));
        assert.equal(new Set(anchors.flat()).size, 3);
    }

    const numbersEight = idIndex.get("mt/wlc/Num/8/26");
    if (numbersEight) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/8/" + n);
        assert.match(numbersEight.layers.direct.text, /shall minister with his brothers/);
        assert.match(verse("lxx/swete", 26).layers.direct.text, /his brother shall serve/);
        assert.match(verse("mt/wlc", 19).layers.direct.text, /there shall not be a plague/);
        assert.doesNotMatch(verse("lxx/swete", 19).layers.direct.text, /plague/);
        const greek = verse("lxx/swete", 6);
        const levites = greek.layers.direct.tokens.find(t => t.surface === "Levites");
        assert.ok(levites);
        assert.ok(!greek.edges.some(e => e.target_layer === "direct" && e.target_ids.includes(levites.id) && e.source_ids.length));
    }

    const numbersNine = idIndex.get("mt/wlc/Num/9/3");
    if (numbersNine) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/9/" + n);
        assert.match(numbersNine.layers.direct.text, /this month, between the evenings/);
        assert.match(verse("lxx/swete", 3).layers.direct.text, /first month, toward evening/);
        assert.match(verse("mt/wlc", 22).layers.direct.text, /two days or a month or longer/);
        assert.doesNotMatch(verse("lxx/swete", 22).layers.direct.text, /two days|longer/);
        assert.match(verse("lxx/swete", 20).layers.direct.text, /voice of the Lord.*command of the Tyrian/);
        const greek = verse("lxx/swete", 9);
        const lord = greek.layers.direct.tokens.find(t => t.surface === "Lord");
        assert.ok(lord);
        assert.ok(!greek.edges.some(e => e.target_layer === "direct" && e.target_ids.includes(lord.id) && e.source_ids.length));
    }

    const numbersTen = idIndex.get("mt/wlc/Num/10/6");
    if (numbersTen) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/10/" + n);
        assert.match(numbersTen.layers.direct.text, /encamped southward/);
        assert.match(verse("lxx/swete", 6).layers.direct.text, /beside the sea.*fourth signal.*toward the north/);
        assert.match(verse("mt/wlc", 31).layers.direct.text, /as eyes/);
        assert.match(verse("lxx/swete", 31).layers.direct.text, /an elder among us/);
        for (const n of [34, 36]) {
            const mt = verse("mt/wlc", n);
            assert.match(mt.source_text, /׆/);
            assert.doesNotMatch(mt.source_text, /Inverted nun/);
            assert.doesNotMatch(mt.layers.direct.text + mt.layers.literal.text, /׆|Inverted nun/);
        }
    }

    const numbersEleven = idIndex.get("mt/wlc/Num/11/7");
    if (numbersEleven) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/11/" + n);
        assert.match(numbersEleven.layers.direct.text, /bdellium/);
        assert.match(verse("lxx/swete", 7).layers.direct.text, /crystal/);
        assert.match(verse("mt/wlc", 16).layers.direct.text, /seventy men/);
        assert.doesNotMatch(verse("lxx/swete", 16).layers.direct.text, /seventy/);
        assert.match(verse("mt/wlc", 25).layers.direct.text, /prophesied/);
        assert.doesNotMatch(verse("lxx/swete", 25).layers.direct.text, /prophesied/);
        const greek = verse("lxx/swete", 5);
        const onions = greek.layers.direct.tokens.filter(t => t.surface === "onions");
        const hits = onions.map(t => greek.edges.filter(e => e.target_layer === "direct" && e.target_ids.includes(t.id)).flatMap(e => e.source_ids));
        assert.equal(onions.length, 2);
        assert.ok(hits.every(ids => ids.length === 1));
        assert.equal(new Set(hits.flat()).size, 2);
    }

    const numbersTwelve = idIndex.get("mt/wlc/Num/12/8");
    if (numbersTwelve) {
        const verse = (tradition, n) => idIndex.get(tradition + "/Num/12/" + n);
        assert.match(numbersTwelve.layers.direct.text, /beholds the form of Yahweh/);
        assert.match(verse("lxx/swete", 8).layers.direct.text, /saw the glory of the Lord/);
        const travel = correspondence.find(row => row.mt.includes("mt/wlc/Num/12/16"));
        assert.deepEqual(travel.lxx, ["lxx/swete/Num/13/1"]);
        assert.ok(!idIndex.has("lxx/swete/Num/12/16"));
    }

    const numbersThirteen = idIndex.get("mt/wlc/Num/13/33");
    if (numbersThirteen) {
        const native = (tradition, n) => idIndex.get(tradition + "/Num/13/" + n);
        assert.match(numbersThirteen.layers.direct.text, /Nephilim.*sons of Anak/);
        assert.doesNotMatch(native("lxx/swete", 34).layers.direct.text, /sons of Anak/);
        assert.match(native("mt/wlc", 23).layers.direct.text, /figs/);
        assert.match(native("lxx/swete", 24).layers.direct.text, /cucumbers/);
        assert.deepEqual(correspondence.find(row => row.mt.includes("mt/wlc/Num/13/1")).lxx, ["lxx/swete/Num/13/2"]);
        assert.deepEqual(correspondence.find(row => row.mt.includes(numbersThirteen.id)).lxx, ["lxx/swete/Num/13/34"]);
    }

    const numbersFourteen = idIndex.get("mt/wlc/Num/14/23");
    if (numbersFourteen) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/14/" + ref);
        assert.doesNotMatch(numbersFourteen.layers.direct.text, /inexperienced young/);
        assert.match(v("lxx/swete", 23).layers.direct.text, /inexperienced young/);
        const span = correspondence.find(row => row.mt.includes("mt/wlc/Num/14/24"));
        assert.deepEqual(span.mt, ["mt/wlc/Num/14/24", "mt/wlc/Num/14/25"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Num/14/24/p1", "lxx/swete/Num/14/24/p2", "lxx/swete/Num/14/25"]);
        assert.match(v("lxx/swete", "24/p2").layers.direct.text, /dwell in the valley/);
    }

    const numbersFifteen = idIndex.get("mt/wlc/Num/15/10");
    if (numbersFifteen) {
        const v = (edition, n) => idIndex.get(edition + "/Num/15/" + n);
        assert.match(numbersFifteen.layers.direct.text, /half of a hin of wine/);
        assert.doesNotMatch(v("lxx/swete", 10).layers.direct.text, /wine|half/);
        assert.match(v("mt/wlc", 38).layers.direct.text, /blue cord on the tassel of the corner/);
        assert.match(v("lxx/swete", 38).layers.direct.text, /blue-violet spun cord on the tassels of the corners/);
        assert.doesNotMatch(v("lxx/swete", 28).layers.direct.text, /forgiven/);
    }

    const numbersSixteen = idIndex.get("mt/wlc/Num/16/13");
    if (numbersSixteen) {
        const v = (edition, n) => idIndex.get(edition + "/Num/16/" + n);
        assert.match(numbersSixteen.layers.direct.text, /from a land flowing with milk and honey/);
        assert.match(v("lxx/swete", 13).layers.direct.text, /into a land flowing with milk and honey/);
        assert.match(v("mt/wlc", 30).layers.direct.text, /alive into Sheol/);
        assert.match(v("lxx/swete", 30).layers.direct.text, /alive into Hades/);
        assert.match(v("mt/wlc", 26).layers.direct.text, /their sins/);
        assert.match(v("lxx/swete", 26).layers.direct.text, /your wrongdoing/);
    }

    const numbersSeventeen = idIndex.get("mt/wlc/Num/17/23");
    if (numbersSeventeen) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/" + ref);
        assert.match(numbersSeventeen.layers.direct.text, /ripened almonds/);
        assert.match(v("lxx/swete", "17/8").layers.direct.text, /Moses and Aaron.*nuts/);
        assert.deepEqual(correspondence.find(row => row.mt.includes("mt/wlc/Num/17/1")).lxx, ["lxx/swete/Num/16/36"]);
        const marker = v("lxx/swete", "17/1");
        assert.equal(marker.source_text, "XVII");
        assert.equal(marker.source_tokens[0].kind, "punctuation");
        assert.deepEqual(Object.values(marker.layers).map(layer => layer.text), ["", "", ""]);
        assert.match(v("lxx/swete", "16/50").source_text, /XVII$/);
    }


    const numbersEighteen = idIndex.get("mt/wlc/Num/18/1");
    if (numbersEighteen) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/18/" + ref);
        assert.match(numbersEighteen.layers.direct.text, /bear the iniquity of the sanctuary/);
        assert.match(v("lxx/swete", "1").layers.direct.text, /receive the first portions of the holy things/);
        assert.match(v("mt/wlc", "16").layers.direct.text, /age of a month.*twenty gerahs/);
        assert.doesNotMatch(v("lxx/swete", "16").layers.direct.text, /month|twenty/);
        assert.match(v("mt/wlc", "18").layers.direct.text, /right thigh/);
        assert.match(v("lxx/swete", "18").layers.direct.text, /right arm/);
        const marker = v("lxx/swete", "32/p2");
        assert.equal(marker.source_text, "XIX");
        assert.equal(marker.source_tokens[0].kind, "punctuation");
        assert.deepEqual(Object.values(marker.layers).map(layer => layer.text), ["", "", ""]);
        assert.deepEqual(correspondence.find(row => row.mt.includes("mt/wlc/Num/18/32")).lxx,
            ["lxx/swete/Num/18/32/p1", "lxx/swete/Num/18/32/p2"]);
    }


    const numbersNineteen = idIndex.get("mt/wlc/Num/19/1");
    if (numbersNineteen) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/19/" + ref);
        const marker = v("lxx/swete", "1");
        assert.equal(marker.source_text, "XIX");
        assert.equal(marker.source_tokens[0].kind, "punctuation");
        assert.deepEqual(Object.values(marker.layers).map(layer => layer.text), ["", "", ""]);
        assert.doesNotMatch(v("mt/wlc", "3").layers.direct.text, /clean place/);
        assert.match(v("lxx/swete", "3").layers.direct.text, /clean place/);
        assert.match(v("mt/wlc", "14").layers.direct.text, /in a tent/);
        assert.match(v("lxx/swete", "14").layers.direct.text, /in the house/);
        assert.match(v("mt/wlc", "19").layers.direct.text, /become clean in the evening/);
        assert.match(v("lxx/swete", "19").layers.direct.text, /unclean until evening/);
    }


    const numbersTwenty = idIndex.get("mt/wlc/Num/20/1");
    if (numbersTwenty) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/20/" + ref);
        assert.match(numbersTwenty.layers.direct.text, /Miriam died there/);
        assert.match(v("lxx/swete", "1").layers.direct.text, /Mariam died there/);
        const fused = v("lxx/swete", "3").source_tokens.find(token => token.surface === "ἐλοιὁ");
        assert.deepEqual(fused.components.map(component => component.surface), ["ἐλοι", "ὁ"]);
        assert.match(v("mt/wlc", "4").layers.direct.text, /to die there/);
        assert.match(v("lxx/swete", "4").layers.direct.text, /to kill us/);
        assert.match(v("mt/wlc", "12").layers.direct.text, /trust in me/);
        assert.doesNotMatch(v("lxx/swete", "12").layers.direct.text, /believe in me/);
        assert.match(v("mt/wlc", "24").layers.direct.text, /he shall not enter/);
        assert.match(v("lxx/swete", "24").layers.direct.text, /you certainly shall not enter/);
    }


    const numbersTwentyOne = idIndex.get("mt/wlc/Num/21/9");
    if (numbersTwentyOne) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/21/" + ref);
        assert.match(numbersTwentyOne.layers.direct.text, /he lived/);
        assert.doesNotMatch(v("lxx/swete", "9").layers.direct.text, /he lived/);
        assert.match(v("mt/wlc", "21").layers.direct.text, /Israel sent messengers/);
        const greek = v("lxx/swete", "21");
        assert.match(greek.layers.direct.text, /Moses sent envoys/);
        assert.deepEqual(greek.source_tokens.find(token => token.surface === "Ἀμορεἰρηνικοῖς")
            .components.map(component => component.surface), ["Ἀμορ", "εἰρηνικοῖς"]);
        assert.deepEqual(correspondence.find(row => row.mt.includes("mt/wlc/Num/21/35")).lxx,
            ["lxx/swete/Num/21/34"]);
    }


    const numbersTwentyTwo = idIndex.get("mt/wlc/Num/22/2");
    if (numbersTwentyTwo) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/22/" + ref);
        assert.deepEqual(correspondence.find(row => row.mt.includes(numbersTwentyTwo.id)).lxx,
            ["lxx/swete/Num/22/2", "lxx/swete/Num/22/3"]);
        assert.match(v("lxx/swete", "3").layers.direct.text, /^Amorite/);
        assert.match(v("mt/wlc", "18").layers.direct.text, /silver and gold/);
        assert.doesNotMatch(v("lxx/swete", "18").layers.direct.text, /gold/);
        assert.match(v("mt/wlc", "28").layers.direct.text, /three times/);
        assert.match(v("lxx/swete", "28").layers.direct.text, /third time/);
        assert.match(v("mt/wlc", "41").layers.direct.text, /high places of Baal/);
        assert.match(v("lxx/swete", "41").layers.direct.text, /pillar of Baal/);
    }


    const numbersTwentyThree = idIndex.get("mt/wlc/Num/23/1");
    if (numbersTwentyThree) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/23/" + ref);
        assert.match(numbersTwentyThree.layers.direct.text, /seven bulls/);
        assert.match(v("lxx/swete", "1").layers.direct.text, /seven calves/);
        assert.match(v("mt/wlc", "22").layers.direct.text, /wild ox/);
        assert.match(v("lxx/swete", "22").layers.direct.text, /single-horned animal/);
        const marker = v("lxx/swete", "30/p2");
        assert.equal(marker.source_text, "XXIV");
        assert.equal(marker.source_tokens[0].kind, "punctuation");
        assert.deepEqual(Object.values(marker.layers).map(layer => layer.text), ["", "", ""]);
    }


    const numbersTwentyFour = idIndex.get("mt/wlc/Num/24/7");
    if (numbersTwentyFour) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/24/" + ref);
        assert.match(numbersTwentyFour.layers.direct.text, /Agag/);
        assert.match(v("lxx/swete", "7").layers.direct.text, /higher than Gog/);
        assert.match(v("mt/wlc", "17").layers.direct.text, /a scepter rises/);
        assert.match(v("lxx/swete", "17").layers.direct.text, /a man shall rise/);
        const head = v("lxx/swete", "1");
        assert.match(head.source_text, /^XXIVΒαλαὰμ/);
        assert.equal(head.source_tokens[0].kind, "punctuation");
        assert.equal(head.source_tokens[0].surface, "XXIV");
        assert.doesNotMatch(head.layers.transliteration.text, /XXIV/);
    }


    const numbersTwentyFive = idIndex.get("mt/wlc/Num/25/6");
    if (numbersTwentyFive) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/25/" + ref);
        assert.match(numbersTwentyFive.layers.direct.text, /the Midianite woman to his brothers/);
        assert.match(v("lxx/swete", "6").layers.direct.text, /his brother.*the Madianite woman/);
        assert.match(v("mt/wlc", "12").layers.direct.text, /my covenant of peace/);
        assert.match(v("lxx/swete", "12").layers.direct.text, /a covenant of peace/);
        const fused = v("lxx/swete", "4").source_tokens.find(token => token.surface === "παρααὐτοὺς");
        assert.deepEqual(fused.components.map(component => component.surface), ["παρα", "αὐτοὺς"]);
        const bridge = correspondence.find(row => row.mt.includes("mt/wlc/Num/25/19"));
        assert.deepEqual(bridge.mt, ["mt/wlc/Num/25/18", "mt/wlc/Num/25/19"]);
        assert.deepEqual(bridge.lxx, ["lxx/swete/Num/25/18"]);
    }


    const numbersTwentySix = idIndex.get("mt/wlc/Num/26/18");
    if (numbersTwentySix) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/26/" + ref);
        const mapped = (mt, gr) => assert.deepEqual(
            findMappingForMT(v("mt/wlc", mt).id).lxx,
            [v("lxx/swete", gr).id]);
        mapped("15", "24");
        mapped("19", "15");
        mapped("28", "32");
        mapped("42", "46");
        mapped("44", "28");
        mapped("48", "48");
        assert.match(numbersTwentySix.layers.direct.text, /forty thousand and five hundred/);
        assert.match(v("lxx/swete", "27").layers.direct.text, /forty-four thousand and five hundred/);
        assert.match(v("lxx/swete", "47").layers.direct.text, /sixty-four thousand and six hundred/);
        assert.equal(v("lxx/swete", "1").source_tokens.find(t => t.surface.trim() === "(1)").kind, "punctuation");
        assert.doesNotMatch(v("lxx/swete", "1").layers.transliteration.text, /\(1\)/);
    }


    const numbersTwentySeven = idIndex.get("mt/wlc/Num/27/5");
    if (numbersTwentySeven) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/27/" + ref);
        assert.match(numbersTwentySeven.layers.direct.text, /their case/);
        assert(numbersTwentySeven.source_tokens.some(word => word.components.some(c => c.surface === "ן")));
        assert.match(v("mt/wlc", "9").layers.direct.text, /to his brothers/);
        assert.match(v("lxx/swete", "9").layers.direct.text, /to his brother\./);
        const last = findMappingForMT(v("mt/wlc", "23").id);
        assert.deepEqual(last.lxx, [v("lxx/swete", "22").id]);
        assert.match(v("lxx/swete", "22").layers.direct.text, /laid his hands upon him/);
    }

    const numbersTwentyEight = idIndex.get("mt/wlc/Num/28/4");
    if (numbersTwentyEight) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/28/" + ref);
        assert.match(numbersTwentyEight.layers.direct.text, /between the evenings/);
        assert.match(v("lxx/swete", "4").layers.direct.text, /toward evening/);
        assert.match(v("mt/wlc", "11").layers.direct.text, /beginnings of your months/);
        assert.match(v("lxx/swete", "11").layers.direct.text, /new moons/);
        assert.match(v("mt/wlc", "26").layers.direct.text, /day of the firstfruits/);
        assert.match(v("lxx/swete", "26").layers.direct.text, /day of the new things/);
        assert.doesNotMatch(v("mt/wlc", "5").layers.direct.text, /of of/);
    }

    const numbersTwentyNine = idIndex.get("mt/wlc/Num/29/12");
    if (numbersTwentyNine) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/29/" + ref);
        assert.match(numbersTwentyNine.layers.direct.text, /a feast to Yahweh/);
        assert.match(v("lxx/swete", "12").layers.direct.text, /a feast of Tyre/);
        assert.match(v("mt/wlc", "7").layers.direct.text, /this seventh month/);
        assert.doesNotMatch(v("lxx/swete", "7").layers.direct.text, /seventh/);
        assert.match(v("lxx/swete", "19").layers.direct.text, /their drink offerings and their drink offerings/);
        assert.doesNotMatch(v("lxx/swete", "32").layers.direct.text, /unblemished/);
        const missing = v("lxx/swete", "37");
        const lambs = missing.layers.direct.tokens.find(t => t.surface === "lambs");
        assert(lambs && missing.edges.some(e => e.relation === "supplied" &&
            e.source_ids.length === 0 && e.target_ids.includes(lambs.id)));
    }

    const numbersThirty = idIndex.get("mt/wlc/Num/30/16");
    if (numbersThirty) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/30/" + ref);
        assert.match(numbersThirty.layers.direct.text, /bear her iniquity/);
        assert.match(v("lxx/swete", "16").layers.direct.text, /bear his sin/);
        assert.match(v("mt/wlc", "6").layers.direct.text, /Yahweh will forgive her/);
        assert.match(v("lxx/swete", "6").layers.direct.text, /the Lord will cleanse her/);
        const boundary = correspondence.find(row => row.mt.includes("mt/wlc/Num/30/3"));
        assert.deepEqual(boundary.lxx, ["lxx/swete/Num/30/3", "lxx/swete/Num/30/4"]);
        const final = correspondence.find(row => row.mt.includes("mt/wlc/Num/30/17"));
        assert.deepEqual(final.lxx, ["lxx/swete/Num/30/16"]);
    }

    const numbersThirtyOne = idIndex.get("mt/wlc/Num/31/36");
    if (numbersThirtyOne) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/31/" + ref);
        assert.match(numbersThirtyOne.layers.direct.text, /seven thousand/);
        assert.match(v("lxx/swete", "36").layers.direct.text, /five thousand/);
        assert.doesNotMatch(v("lxx/swete", "36").layers.direct.text, /seven thousand/);
        assert.match(v("lxx/swete", "43").layers.direct.text, /seven thousand/);
        assert.match(v("mt/wlc", "19").layers.direct.text, /for seven days/);
        assert.doesNotMatch(v("lxx/swete", "19").layers.direct.text, /for seven days/);
        const marker = v("lxx/swete", "54/p2");
        assert.equal(marker.source_text, "XXXII");
        assert.equal(marker.source_tokens[0].kind, "punctuation");
        assert.deepEqual(Object.values(marker.layers).map(layer => layer.text), ["", "", ""]);
    }

    const numbersThirtyTwo = idIndex.get("mt/wlc/Num/32/23");
    if (numbersThirtyTwo) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/32/" + ref);
        assert.match(numbersThirtyTwo.layers.direct.text, /your sin will find you out/);
        assert.match(v("lxx/swete", "23").layers.direct.text, /when the evils overtake you/);
        assert.match(v("mt/wlc", "1").layers.direct.text, /sons of Reuben/);
        const greek = v("lxx/swete", "1");
        assert.doesNotMatch(greek.layers.direct.text, /Reuben|Rouben/);
        assert.equal(greek.source_tokens[0].surface, "XXXII");
        assert.equal(greek.source_tokens[0].kind, "punctuation");
        const fused = v("lxx/swete", "16").source_tokens.find(t => t.surface === "ἔλεγον᾿Επαύλεις");
        assert.deepEqual(fused.components.map(c => c.surface), ["ἔλεγον", "᾿Επαύλεις"]);
        assert.match(v("lxx/swete", "32").layers.direct.text, /before Tyre/);
    }

    const numbersThirtyThree = idIndex.get("mt/wlc/Num/33/9");
    if (numbersThirtyThree) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/33/" + ref);
        assert.match(numbersThirtyThree.layers.direct.text, /twelve springs/);
        assert.match(v("lxx/swete", "9").layers.direct.text, /seventy-two springs/);
        assert.match(v("mt/wlc", "36").layers.direct.text, /wilderness of Zin/);
        assert.match(v("lxx/swete", "36").layers.direct.text, /wilderness of Sein.*wilderness of Pharan/);
        assert.match(v("mt/wlc", "56").layers.direct.text, /I will do.*to you/);
        assert.doesNotMatch(v("lxx/swete", "56").layers.direct.text, /to you/);
    }

    const numbersThirtyFour = idIndex.get("mt/wlc/Num/34/4");
    if (numbersThirtyFour) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/34/" + ref);
        assert.match(numbersThirtyFour.layers.direct.text, /through Zin/);
        assert.match(v("lxx/swete", "4").layers.direct.text, /through Ennak/);
        assert.match(v("mt/wlc", "7").layers.direct.text, /Mount Hor/);
        assert.match(v("lxx/swete", "7").layers.direct.text, /mountain, the mountain/);
        assert.match(v("lxx/swete", "28").layers.direct.text, /Beniameioud/);
        const fused = v("lxx/swete", "18").source_tokens.find(t => t.surface === "κατακληρονοὑμῖν");
        assert.deepEqual(fused.components.map(c => c.surface), ["κατακληρονο", "ὑμῖν"]);
    }

    const numbersThirtyFive = idIndex.get("mt/wlc/Num/35/4");
    if (numbersThirtyFive) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/35/" + ref);
        assert.match(numbersThirtyFive.layers.direct.text, /a thousand cubits/);
        assert.match(v("lxx/swete", "4").layers.direct.text, /two thousand cubits/);
        assert.match(v("mt/wlc", "32").layers.direct.text, /death of the priest/);
        assert.match(v("lxx/swete", "32").layers.direct.text, /the high priest dies/);
        const border = correspondence.find(row => row.mt.includes("mt/wlc/Num/35/10"));
        assert.deepEqual(border.lxx, ["lxx/swete/Num/35/10", "lxx/swete/Num/35/11"]);
    }

    const numbersThirtySix = idIndex.get("mt/wlc/Num/36/1");
    if (numbersThirtySix) {
        const v = (edition, ref) => idIndex.get(edition + "/Num/36/" + ref);
        assert.match(numbersThirtySix.layers.direct.text, /before Moses/);
        assert.match(v("lxx/swete", "1").layers.direct.text, /before Eleazar/);
        assert.match(v("mt/wlc", "4").layers.direct.text, /jubilee/);
        assert.match(v("lxx/swete", "4").layers.direct.text, /release/);
        assert.match(v("mt/wlc", "11").layers.direct.text, /Mahlah.*Noah/);
        assert.match(v("lxx/swete", "11").layers.direct.text, /Thersa.*Maala/);
    }

    const deuteronomyOne = idIndex.get("mt/wlc/Deut/1/1");
    if (deuteronomyOne) {
        const v = (edition, ref) => idIndex.get(edition + "/Deut/1/" + ref);
        assert.match(deuteronomyOne.layers.direct.text, /Arabah opposite Suph/);
        assert.match(v("lxx/swete", "1").layers.direct.text, /west near the Red Sea/);
        assert.equal(v("lxx/swete", "1").source_tokens[0].surface, "OYTOI");
        assert.match(v("mt/wlc", "8").layers.direct.text, /I have set.*Yahweh swore/);
        assert.match(v("lxx/swete", "8").layers.direct.text, /he has handed over.*I swore/);
        assert.match(v("mt/wlc", "31").layers.direct.text, /Yahweh your God carried you/);
        assert.doesNotMatch(v("mt/wlc", "31").source_text, /BHQ/);
        assert.match(v("mt/wlc", "39").layers.direct.text, /your little ones/);
        assert.doesNotMatch(v("lxx/swete", "39").layers.direct.text, /plunder/);
        const og = v("lxx/swete", "4").source_tokens.find(t => t.surface === "καὶὪγ");
        assert.deepEqual(og.components.map(c => c.surface), ["καὶ", "Ὢγ"]);
    }

    const deuteronomyTwo = idIndex.get("mt/wlc/Deut/2/9");
    if (deuteronomyTwo) {
        const v = (edition, ref) => idIndex.get(edition + "/Deut/2/" + ref);
        assert.match(deuteronomyTwo.layers.direct.text, /given Ar/);
        assert.match(v("lxx/swete", "9").layers.direct.text, /given Seeir/);
        assert.match(v("mt/wlc", "23").layers.direct.text, /Caphtorites/);
        assert.match(v("lxx/swete", "23").layers.direct.text, /Kappadokians/);
        assert.match(v("mt/wlc", "33").layers.direct.text, /we struck him and his son and/);
        assert.match(v("lxx/swete", "33").layers.direct.text, /he struck him and his sons/);
    }

    const deuteronomyThree = idIndex.get("mt/wlc/Deut/3/1");
    if (deuteronomyThree) {
        const v = (edition, ref) => idIndex.get(edition + "/Deut/3/" + ref);
        assert.match(deuteronomyThree.layers.direct.text, /Og, the king of Bashan/);
        assert.match(v("lxx/swete", "1").layers.direct.text, /Gog, the king of Basan/);
        assert.match(v("mt/wlc", "25").layers.direct.text, /and Lebanon/);
        assert.match(v("lxx/swete", "25").layers.direct.text, /and Antilibanon/);
        const fused = v("lxx/swete", "13").source_tokens.find(t => t.surface === "λογιπερίχωρον");
        assert.deepEqual(fused.components.map(c => c.surface), ["λογι", "περίχωρον"]);
        for (const n of [8, 16]) {
            const row = findMappingForMT(v("mt/wlc", String(n)).id);
            assert.deepEqual(row.lxx, [v("lxx/swete", String(n)).id, v("lxx/swete", String(n + 1)).id]);
        }
    }

    const deutFour = idIndex.get("mt/wlc/Deut/4/1");
    if (deutFour) {
        const v = (book, n) => idIndex.get(book + "/Deut/4/" + n);
        assert.doesNotMatch(deutFour.layers.direct.text, /multiplied/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /be multiplied.*fathers…$/);
        const verb = v("lxx/swete", 22).source_tokens.find(t => t.surface === "διαβαίτὸν");
        assert.deepEqual(verb.components.map(c => c.surface), ["διαβαί", "τὸν"]);
        const span = correspondence.find(row => row.mt.includes("mt/wlc/Deut/4/29"));
        assert.deepEqual(span.mt, ["mt/wlc/Deut/4/29", "mt/wlc/Deut/4/30"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/4/29", "lxx/swete/Deut/4/30"]);
        assert.match(v("lxx/swete", 33).layers.direct.text, /living God/);
        const conjunction = v("lxx/swete", 46).source_tokens.find(t => t.surface === "καίοι");
        assert.deepEqual(conjunction.components.map(c => c.surface), ["καί", "οι"]);
        assert.match(v("lxx/swete", 34).layers.direct.text, /great visions/);
        assert.match(v("mt/wlc", 34).layers.direct.text, /great terrors/);
    }

    const deutFive = idIndex.get("mt/wlc/Deut/5/17");
    if (deutFive) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/5/" + n);
        assert.match(deutFive.layers.direct.text, /murder/);
        assert.match(v("lxx/swete", 17).layers.direct.text, /adultery/);
        assert.match(v("mt/wlc", 18).layers.direct.text, /adultery/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /murder/);
        const span = correspondence.find(row => row.mt.includes(deutFive.id));
        assert.deepEqual(span.mt, ["mt/wlc/Deut/5/17", "mt/wlc/Deut/5/18"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/5/17", "lxx/swete/Deut/5/18"]);
        assert.match(v("mt/wlc", 10).layers.direct.text, /his commandments/);
        assert.match(v("lxx/swete", 10).layers.direct.text, /my ordinances/);
        assert.match(v("lxx/swete", 14).layers.direct.text, /in six days the Lord made/);
        assert.doesNotMatch(v("mt/wlc", 14).layers.direct.text, /in six days/);
    }

    const deutSix = idIndex.get("mt/wlc/Deut/6/4");
    if (deutSix) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/6/" + n);
        const tokens = deutSix.source_tokens.map(t => t.surface);
        assert.match(tokens[0], /ע$/);
        assert.match(tokens.at(-2), /ד$/);
        assert.equal(tokens.filter(t => t.startsWith("יְהוָ")).length, 2);
        assert.match(deutSix.layers.direct.text, /Hear, Israel: Yahweh our God, Yahweh is one/);
        assert.match(v("lxx/swete", 4).layers.direct.text, /out from the land of Egypt\. Hear, Israel/);
        assert.match(v("mt/wlc", 5).layers.direct.text, /all your heart/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /all your mind/);
        assert.match(v("lxx/swete", 13).layers.direct.text, /cling to him/);
        assert.match(v("mt/wlc", 25).layers.direct.text, /righteousness/);
        assert.match(v("lxx/swete", 25).layers.direct.text, /mercy/);
        assert.equal(v("lxx/swete", 25).source_tokens.at(-1).surface, "VII");
        assert.doesNotMatch(v("lxx/swete", 25).layers.direct.text, /VII/);
    }

    const deutSeven = idIndex.get("mt/wlc/Deut/7/1");
    if (deutSeven) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/7/" + n);
        const start = v("lxx/swete", 1);
        assert.deepEqual(start.source_tokens[0].components.map(c => c.surface), ["VII", "ἐκεῖ"]);
        assert.doesNotMatch(start.layers.direct.text, /VII/);
        assert.equal(correspondence.find(row => row.mt.includes(deutSeven.id)).relation, "partial");
        assert.match(deutSeven.layers.direct.text, /Girgashites.*Amorites/);
        assert.match(start.layers.direct.text, /Amorites.*Gergesites/);
        assert.match(v("mt/wlc", 16).layers.direct.text, /consume all the peoples/);
        assert.match(v("lxx/swete", 16).layers.direct.text, /eat all the spoils/);
        assert.match(v("lxx/swete", 22).layers.direct.text, /earth become desolate/);
        assert.match(v("mt/wlc", 23).layers.direct.text, /confusion/);
        assert.match(v("lxx/swete", 23).layers.direct.text, /with a great destruction/);
    }

    const deutEight = idIndex.get("mt/wlc/Deut/8/1");
    if (deutEight) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/8/" + n);
        const fused = v("lxx/swete", 1).source_tokens.find(t => t.surface === "κληρονοτὴν");
        assert.deepEqual(fused.components.map(c => c.surface), ["κληρονο", "τὴν"]);
        assert.match(v("mt/wlc", 2).layers.direct.text, /forty years/);
        assert.doesNotMatch(v("lxx/swete", 2).layers.direct.text, /forty years/);
        assert.doesNotMatch(v("mt/wlc", 3).layers.direct.text, /utterance/);
        assert.match(v("lxx/swete", 3).layers.direct.text, /every utterance/);
        assert.match(v("lxx/swete", 4).layers.direct.text, /sandals.*calloused/);
        assert.match(v("lxx/swete", 17).layers.direct.text, /^Do not say/);
        assert.match(v("mt/wlc", 19).layers.direct.text, /bow down/);
        assert.doesNotMatch(v("lxx/swete", 19).layers.direct.text, /bow down/);
    }

    const deutNine = idIndex.get("mt/wlc/Deut/9/4");
    if (deutNine) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/9/" + n);
        assert.match(deutNine.layers.direct.text, /wickedness/);
        assert.doesNotMatch(v("lxx/swete", 4).layers.direct.text, /wickedness/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /his covenant/);
        assert.match(v("lxx/swete", 13).layers.direct.text, /once and twice/);
        assert.match(v("lxx/swete", 15).layers.direct.text, /as far as the heaven/);
        const fused = v("lxx/swete", 15).source_tokens.find(t => t.surface === "καὶτὸ");
        assert.deepEqual(fused.components.map(c => c.surface), ["καὶ", "τὸ"]);
        assert.match(v("mt/wlc", 22).layers.direct.text, /Taberah/);
        assert.match(v("lxx/swete", 22).layers.direct.text, /the Burning/);
        assert.match(v("lxx/swete", 26).layers.direct.text, /King of gods/);
        assert.match(v("lxx/swete", 28).layers.direct.text, /those who live in the land/);
    }

    const deutTen = idIndex.get("mt/wlc/Deut/10/2");
    if (deutTen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/10/" + n);
        assert.match(deutTen.layers.direct.text, /I will write/);
        assert.match(v("lxx/swete", 2).layers.direct.text, /you shall write/);
        assert.match(v("mt/wlc", 3).layers.direct.text, /ark of acacia wood/);
        assert.doesNotMatch(v("lxx/swete", 3).layers.direct.text, /ark/);
        assert.match(v("mt/wlc", 12).layers.direct.text, /your soul/);
        assert.match(v("lxx/swete", 12).layers.direct.text, /all the…$/);
        assert.match(v("mt/wlc", 16).layers.direct.text, /foreskin of your heart/);
        assert.match(v("lxx/swete", 16).layers.direct.text, /hardness of heart/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /justice for a resident alien/);
    }

    const deutEleven = idIndex.get("mt/wlc/Deut/11/14");
    if (deutEleven) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/11/" + n);
        assert.match(deutEleven.layers.direct.text, /I will give/);
        assert.match(v("lxx/swete", 14).layers.direct.text, /he will give/);
        assert.match(v("mt/wlc", 4).layers.direct.text, /sea of Reeds/);
        assert.match(v("lxx/swete", 4).layers.direct.text, /Red Sea/);
        assert.match(v("lxx/swete", 11).layers.direct.text, /a land both mountainous and level/);
        const span = correspondence.find(x => x.mt.includes("mt/wlc/Deut/11/15"));
        assert.deepEqual(span.mt, ["mt/wlc/Deut/11/15", "mt/wlc/Deut/11/16"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/11/15", "lxx/swete/Deut/11/16"]);
        assert.match(v("mt/wlc", 24).layers.direct.text, /Lebanon/);
        assert.match(v("lxx/swete", 24).layers.direct.text, /Antilibanon/);
        assert.match(v("lxx/swete", 30).layers.direct.text, /high oak/);
    }

    const deutTwelve = idIndex.get("mt/wlc/Deut/12/5");
    if (deutTwelve) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/12/" + n);
        assert.match(deutTwelve.layers.direct.text, /all your tribes/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /one of your cities/);
        assert.match(v("mt/wlc", 6).layers.direct.text, /freewill offerings/);
        assert.doesNotMatch(v("lxx/swete", 6).layers.direct.text, /freewill offerings/);
        assert.match(v("mt/wlc", 18).layers.direct.text, /the Levite/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /the resident alien/);
        assert.match(v("mt/wlc", 27).layers.direct.text, /the blood.*altar/);
        assert.doesNotMatch(v("lxx/swete", 27).layers.direct.text, /blood|altar/);
    }

    const deutThirteen = idIndex.get("mt/wlc/Deut/13/1");
    if (deutThirteen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/13/" + n);
        const mapping = correspondence.find(x => x.mt.includes(deutThirteen.id));
        assert.deepEqual(mapping.lxx, ["lxx/swete/Deut/12/32"]);
        const end = idIndex.get("lxx/swete/Deut/12/32");
        assert.match(end.layers.direct.text, /not add.*nor take away/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /a prophet/);
        assert.match(v("lxx/swete", 9).layers.direct.text, /surely report/);
        assert.match(v("mt/wlc", 10).layers.direct.text, /surely kill/);
        assert.match(v("mt/wlc", 16).layers.direct.text, /livestock/);
        assert.doesNotMatch(v("lxx/swete", 15).layers.direct.text, /livestock/);
    }

    const deutFourteen = idIndex.get("mt/wlc/Deut/14/1");
    if (deutFourteen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/14/" + n);
        assert.match(deutFourteen.layers.direct.text, /not cut yourselves/);
        assert.doesNotMatch(v("lxx/swete", 1).layers.direct.text, /cut yourselves/);
        const birds = correspondence.find(x => x.mt.includes("mt/wlc/Deut/14/14"));
        assert.equal(birds.mt.length, 6);
        assert.equal(birds.lxx.length, 5);
        assert.equal(birds.lxx.at(-1), "lxx/swete/Deut/14/17");
        const tithe = correspondence.find(x => x.mt.includes("mt/wlc/Deut/14/22"));
        assert.deepEqual(tithe.lxx, ["lxx/swete/Deut/14/21"]);
        assert.match(v("mt/wlc", 21).layers.direct.text, /boil a kid/);
        const carcass = v("lxx/swete", 20);
        assert.match(carcass.layers.direct.text, /boil a lamb/);
        assert.deepEqual(carcass.source_tokens.find(t => t.surface === "φάτῷ").components.map(c => c.surface), ["φά", "τῷ"]);
        assert.deepEqual(carcass.source_tokens.find(t => t.surface === "φάἢ").components.map(c => c.surface), ["φά", "ἢ"]);
    }

    const deutFifteen = idIndex.get("mt/wlc/Deut/15/1");
    if (deutFifteen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/15/" + n);
        assert.match(deutFifteen.layers.direct.text, /seven years.*a release/);
        assert.match(v("mt/wlc", 7).layers.direct.text, /not harden your heart/);
        assert.match(v("lxx/swete", 7).layers.direct.text, /not withhold your heart/);
        assert.match(v("lxx/swete", 9).layers.direct.text, /great sin/);
        assert.doesNotMatch(v("mt/wlc", 9).layers.direct.text, /great sin/);
        assert.match(v("mt/wlc", 14).layers.direct.text, /threshing floor.*winepress/);
        assert.match(v("lxx/swete", 14).layers.direct.text, /grain.*wine/);
        assert.match(v("mt/wlc", 18).layers.direct.text, /twice the wage/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /annual wage/);
    }

    const deutSixteen = idIndex.get("mt/wlc/Deut/16/1");
    if (deutSixteen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/16/" + n);
        assert.match(deutSixteen.layers.direct.text, /month of Abib/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /month of the new crops/);
        assert.match(v("lxx/swete", 7).layers.direct.text, /boil.*roast/);
        assert.match(v("lxx/swete", 8).layers.direct.text, /except/);
        assert.doesNotMatch(v("mt/wlc", 8).layers.direct.text, /except/);
        const span = correspondence.find(x => x.mt.includes("mt/wlc/Deut/16/22"));
        assert.deepEqual(span.mt, ["mt/wlc/Deut/16/21", "mt/wlc/Deut/16/22"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/16/21"]);
    }

    const deutSeventeen = idIndex.get("mt/wlc/Deut/17/1");
    if (deutSeventeen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/17/" + n);
        assert.match(deutSeventeen.layers.direct.text, /an ox or a sheep/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /a calf or a sheep/);
        assert.match(v("mt/wlc", 9).layers.direct.text, /Levitical priests/);
        assert.doesNotMatch(v("lxx/swete", 9).layers.direct.text, /priests/);
        const span = correspondence.find(x => x.mt.includes("mt/wlc/Deut/17/15"));
        assert.deepEqual(span.mt, ["mt/wlc/Deut/17/15", "mt/wlc/Deut/17/16"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/17/15", "lxx/swete/Deut/17/16"]);
        assert.match(v("lxx/swete", 15).layers.direct.text, /because$/);
        assert.match(v("lxx/swete", 16).layers.direct.text, /^he is not your brother\./);
        assert.match(v("mt/wlc", 18).layers.direct.text, /copy of this instruction/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /this second law/);
    }

    const deutEighteen = idIndex.get("mt/wlc/Deut/18/1");
    if (deutEighteen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/18/" + n);
        assert.match(deutEighteen.layers.direct.text, /fire offerings of Yahweh/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /offerings of the Lord, their allotment/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /to bless in his name/);
        const span = correspondence.find(x => x.mt.includes("mt/wlc/Deut/18/22"));
        assert.deepEqual(span.mt, [19, 20, 21, 22].map(n => "mt/wlc/Deut/18/" + n));
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/18/19/p1", "lxx/swete/Deut/18/19/p2"]);
        assert.match(v("lxx/swete", "19/p1").layers.direct.text, /not hold back from him/);
        const heading = v("lxx/swete", "19/p2");
        assert.deepEqual(heading.source_tokens.map(t => [t.surface, t.language]), [["XIX", null]]);
        assert.ok(Object.values(heading.layers).every(layer => layer.text === "" && !layer.tokens.length));
        assert.deepEqual(heading.edges, []);
    }

    const deutNineteen = idIndex.get("mt/wlc/Deut/19/1");
    if (deutNineteen) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/19/" + n);
        const opening = v("lxx/swete", 1);
        assert.deepEqual(opening.source_tokens.slice(0, 2).map(t => [t.surface, t.language]),
            [["XIX", null], ["τὴν", "grc"]]);
        assert.ok(Object.values(opening.layers).every(layer => !layer.text.includes("XIX")));
        assert.match(opening.layers.direct.text, /^The land,/);
        assert.match(v("lxx/swete", 2).layers.direct.text, /the Lord…$/);
        assert.match(v("mt/wlc", 15).layers.direct.text, /two witnesses or on the testimony of three witnesses/);
        assert.match(v("lxx/swete", 15).layers.direct.text, /two witnesses and on the testimony of three witnesses/);
        assert.match(v("mt/wlc", 17).layers.direct.text, /shall stand before Yahweh/);
        assert.match(v("lxx/swete", 17).layers.direct.text, /shall know before the Lord/);
    }

    const deutTwenty = idIndex.get("mt/wlc/Deut/20/1");
    if (deutTwenty) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/20/" + n);
        assert.match(deutTwenty.layers.direct.text, /horses and chariots/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /horses and riders/);
        const span = correspondence.find(x => x.mt.includes("mt/wlc/Deut/20/3"));
        assert.deepEqual(span.mt, ["mt/wlc/Deut/20/2", "mt/wlc/Deut/20/3"]);
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/20/2", "lxx/swete/Deut/20/3"]);
        assert.match(v("mt/wlc", 3).layers.direct.text, /Hear, Israel/);
        assert.match(v("lxx/swete", 2).layers.direct.text, /Hear, Israel/);
        assert.match(v("mt/wlc", 5).layers.direct.text, /a new house/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /a common house/);
        assert.match(v("mt/wlc", 11).layers.direct.text, /forced labor/);
        assert.match(v("lxx/swete", 11).layers.direct.text, /liable to tribute/);
        assert.match(v("lxx/swete", 14).layers.direct.text, /the baggage/);
        assert.doesNotMatch(v("lxx/swete", 14).layers.direct.text, /livestock/);
    }

    const deutTwentyOne = idIndex.get("mt/wlc/Deut/21/1");
    if (deutTwentyOne) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/21/" + n);
        assert.match(deutTwentyOne.layers.direct.text, /one slain/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /a wounded man/);
        assert.ok(v("mt/wlc", 7).source_tokens.some(t => t.surface === "שפכה"));
        assert.match(v("mt/wlc", 12).layers.direct.text, /she shall shave her head/);
        assert.match(v("lxx/swete", 12).layers.direct.text, /you shall shave her head/);
        const span = correspondence.find(x => x.mt.includes("mt/wlc/Deut/21/23"));
        assert.deepEqual(span.mt, [21, 22, 23].map(n => "mt/wlc/Deut/21/" + n));
        assert.deepEqual(span.lxx, ["lxx/swete/Deut/21/21"]);
        assert.match(v("mt/wlc", 23).layers.direct.text, /a curse of God/);
        assert.match(v("lxx/swete", 21).layers.direct.text, /cursed by God/);
    }

    const deutTwentyTwo = idIndex.get("mt/wlc/Deut/22/1");
    if (deutTwentyTwo) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/22/" + n);
        assert.match(deutTwentyTwo.layers.direct.text, /ox of your brother/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /calf of your brother/);
        assert.match(v("mt/wlc", 3).layers.direct.text, /his garment/);
        assert.doesNotMatch(v("lxx/swete", 3).layers.direct.text, /garment/);
        assert.match(v("mt/wlc", 8).layers.direct.text, /bloodguilt/);
        assert.match(v("lxx/swete", 8).layers.direct.text, /bloodshed/);
        const joined = v("lxx/swete", 23).source_tokens.find(t => t.surface === "μετ’αὐτῆς");
        assert.deepEqual(joined.components.map(c => c.surface), ["μετ’", "αὐτῆς"]);
        assert.match(v("mt/wlc", 29).layers.direct.text, /fifty pieces of silver/);
        assert.match(v("lxx/swete", 29).layers.direct.text, /fifty didrachms of silver/);
        // Swete 22:30 belongs to the next chapter's correspondence and may be present in a full build.
        const extra = correspondence.find(x => x.lxx.includes("lxx/swete/Deut/22/30"));
        if (extra) assert.ok(extra.mt.includes("mt/wlc/Deut/23/1"));
    }

    const deutTwentyThree = idIndex.get("mt/wlc/Deut/23/1");
    if (deutTwentyThree) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/23/" + n);
        const anchor = n => correspondence.find(x => x.mt.includes("mt/wlc/Deut/23/" + n));
        assert.deepEqual(anchor(1).lxx, ["lxx/swete/Deut/22/30"]);
        assert.deepEqual(anchor(3).mt, ["mt/wlc/Deut/23/2", "mt/wlc/Deut/23/3"]);
        assert.deepEqual(anchor(3).lxx, ["lxx/swete/Deut/23/1"]);
        assert.deepEqual(anchor(13).mt, ["mt/wlc/Deut/23/13", "mt/wlc/Deut/23/14"]);
        assert.deepEqual(anchor(13).lxx, ["lxx/swete/Deut/23/13"]);
        assert.deepEqual(anchor(25).mt, ["mt/wlc/Deut/23/25", "mt/wlc/Deut/23/26"]);
        assert.deepEqual(anchor(25).lxx, ["lxx/swete/Deut/23/24", "lxx/swete/Deut/23/25"]);
        assert.match(v("mt/wlc", 25).layers.direct.text, /grapes/);
        assert.match(v("lxx/swete", 24).layers.direct.text, /ears of grain/);
        assert.match(v("lxx/swete", 25).layers.direct.text, /grapes/);
    }

    const deutTwentyFour = idIndex.get("mt/wlc/Deut/24/1");
    if (deutTwentyFour) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/24/" + n);
        assert.match(deutTwentyFour.layers.direct.text, /marries her/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /lives with her/);
        assert.match(v("mt/wlc", 7).layers.direct.text, /sells him/);
        assert.doesNotMatch(v("lxx/swete", 7).layers.direct.text, /sells|shall die/);
        assert.match(v("mt/wlc", 10).layers.direct.text, /shall not go into his house/);
        assert.doesNotMatch(v("lxx/swete", 10).layers.direct.text, /shall not/);
        assert.match(v("mt/wlc", 13).layers.direct.text, /righteousness/);
        assert.match(v("lxx/swete", 13).layers.direct.text, /an act of mercy/);
        assert.match(v("mt/wlc", 17).layers.direct.text, /garment of a widow/);
        assert.doesNotMatch(v("lxx/swete", 17).layers.direct.text, /garment|pledge/);
        assert.match(v("lxx/swete", 20).layers.direct.text, /remember.*household slave/);
    }

    const deutTwentyFive = idIndex.get("mt/wlc/Deut/25/1");
    if (deutTwentyFive) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/25/" + n);
        assert.match(v("mt/wlc", 6).layers.direct.text, /the firstborn/);
        assert.match(v("lxx/swete", 6).layers.direct.text, /the child/);
        const weight = correspondence.find(x => x.mt.includes("mt/wlc/Deut/25/16"));
        assert.deepEqual(weight.mt, ["mt/wlc/Deut/25/15", "mt/wlc/Deut/25/16"]);
        assert.deepEqual(weight.lxx, ["lxx/swete/Deut/25/15"]);
        const final = correspondence.find(x => x.mt.includes("mt/wlc/Deut/25/19"));
        assert.deepEqual(final.mt, ["mt/wlc/Deut/25/18", "mt/wlc/Deut/25/19"]);
        assert.deepEqual(final.lxx, ["lxx/swete/Deut/25/18"]);
        assert.match(v("mt/wlc", 19).layers.direct.text, /memory of Amalek/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /name of Amalek/);
        assert.ok(!v("lxx/swete", 19));
    }

    const deutTwentySix = idIndex.get("mt/wlc/Deut/26/1");
    if (deutTwentySix) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/26/" + n);
        assert.match(v("mt/wlc", 2).layers.direct.text, /make his name dwell/);
        assert.match(v("lxx/swete", 2).layers.direct.text, /his name to be invoked/);
        assert.match(v("mt/wlc", 5).layers.direct.text, /a perishing Aramean/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /My father abandoned Syria/);
        assert.match(v("mt/wlc", 8).layers.direct.text, /great terror/);
        assert.match(v("lxx/swete", 8).layers.direct.text, /great visions/);
        assert.match(v("lxx/swete", 12).layers.direct.text, /the second tenth/);
        assert.match(v("mt/wlc", 17).layers.direct.text, /solemnly declared/);
        assert.match(v("lxx/swete", 17).layers.direct.text, /You chose God/);
    }

    const deutTwentySeven = idIndex.get("mt/wlc/Deut/27/1");
    if (deutTwentySeven) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/27/" + n);
        assert.match(v("mt/wlc", 4).layers.direct.text, /mount Ebal/);
        assert.match(v("lxx/swete", 4).layers.direct.text, /mount Gaibal/);
        assert.match(v("lxx/swete", 7).layers.direct.text, /you shall be filled/);
        assert.match(v("mt/wlc", 22).layers.direct.text, /his sister, the daughter of his father/);
        assert.match(v("lxx/swete", 22).layers.direct.text, /a sister of his father/);
        assert.match(v("mt/wlc", 23).layers.direct.text, /his mother-in-law/);
        assert.match(v("lxx/swete", 23).layers.direct.text, /his daughter-in-law.*the sister of his wife/);
        assert.equal([...v("lxx/swete", 23).layers.direct.text.matchAll(/So be it/g)].length, 2);
    }

    const deutTwentyEight = idIndex.get("mt/wlc/Deut/28/1");
    if (deutTwentyEight) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/28/" + n);
        assert.match(v("mt/wlc", 5).layers.direct.text, /basket and your kneading bowl/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /storehouses and your reserves/);
        assert.match(v("mt/wlc", 19).layers.direct.text, /come in.*go out/);
        assert.match(v("lxx/swete", 19).layers.direct.text, /go out.*come in/);
        assert.match(v("mt/wlc", 22).layers.direct.text, /the sword/);
        assert.doesNotMatch(v("lxx/swete", 22).layers.direct.text, /sword/);
        assert.match(v("mt/wlc", 55).layers.direct.text, /withholding.*nothing is left/);
        assert.match(v("lxx/swete", 55).layers.direct.text, /^so as to give/);
        const boundary = correspondence.find(x => x.mt.includes("mt/wlc/Deut/28/69"));
        assert.deepEqual(boundary.lxx, ["lxx/swete/Deut/29/1"]);
        assert.match(idIndex.get("lxx/swete/Deut/29/1").layers.direct.text, /words of the covenant/);
    }


    const deutTwentyNine = idIndex.get("mt/wlc/Deut/29/1");
    if (deutTwentyNine) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/29/" + n);
        const pair = n => correspondence.find(x => x.mt.includes("mt/wlc/Deut/29/" + n)).lxx;
        assert.deepEqual(pair(1), ["lxx/swete/Deut/29/2"]);
        assert.deepEqual(pair(28), ["lxx/swete/Deut/29/29"]);
        assert.match(v("mt/wlc", 4).layers.direct.text, /I led you/);
        assert.match(v("lxx/swete", 5).layers.direct.text, /he led you/);
        assert.match(v("mt/wlc", 18).layers.direct.text, /the saturated together with the thirsty/);
        assert.match(v("lxx/swete", 19).layers.direct.text, /the sinner.*the sinless one/);
        assert.match(v("mt/wlc", 25).layers.direct.text, /bowed down/);
        assert.doesNotMatch(v("lxx/swete", 26).layers.direct.text, /bowed down/);
        assert.match(v("mt/wlc", 28).layers.direct.text, /our God.*to us and to our children/);
        assert.match(v("lxx/swete", 29).layers.direct.text, /your God.*to you and to your children/);
    }


    const deutThirty = idIndex.get("mt/wlc/Deut/30/1");
    if (deutThirty) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/30/" + n);
        assert.match(v("mt/wlc", 3).layers.direct.text, /restore your fortunes/);
        assert.match(v("lxx/swete", 3).layers.direct.text, /heal your sins and you/);
        assert.match(v("mt/wlc", 6).layers.direct.text, /circumcise your heart/);
        const greek = v("lxx/swete", 6);
        assert.match(greek.layers.direct.text, /cleanse your heart/);
        const hearts = greek.layers.direct.tokens.filter(t => t.surface === "heart");
        const sourceHearts = greek.source_tokens.flatMap(t => t.components)
            .filter(t => t.surface.normalize("NFD").replace(/\p{M}/gu, "").startsWith("καρδια"));
        assert.equal(hearts.length, 3);
        assert.equal(sourceHearts.length, 2);
        assert.equal(highlight(greek, hearts[0].id).size, 0);
        for (let i = 0; i < 2; i++) {
            const active = highlight(greek, hearts[i + 1].id);
            assert.ok(active.has(sourceHearts[i].id));
            assert.ok(!active.has(sourceHearts[1 - i].id));
        }
        assert.match(v("mt/wlc", 11).layers.direct.text, /not too difficult/);
        assert.match(v("lxx/swete", 11).layers.direct.text, /is excessive/);
        assert.doesNotMatch(v("mt/wlc", 14).layers.direct.text, /your hands/);
        assert.match(v("lxx/swete", 14).layers.direct.text, /in your hands/);
        assert.match(v("mt/wlc", 15).layers.direct.text, /life and the good.*death and the evil/);
        assert.match(v("lxx/swete", 15).layers.direct.text, /life and the death.*good and the evil/);
    }


    const deutThirtyOne = idIndex.get("mt/wlc/Deut/31/1");
    if (deutThirtyOne) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/31/" + n);
        const pair = n => correspondence.find(x => x.mt.includes("mt/wlc/Deut/31/" + n));
        assert.match(v("mt/wlc", 1).layers.direct.text, /went and spoke/);
        assert.match(v("lxx/swete", 1).layers.direct.text, /finished speaking/);
        assert.match(v("mt/wlc", 7).layers.direct.text, /with this people.*their fathers/);
        assert.match(v("lxx/swete", 7).layers.direct.text, /in front of this people.*our fathers/);
        assert.match(v("mt/wlc", 9).layers.direct.text, /sons of Levi/);
        assert.doesNotMatch(v("lxx/swete", 9).layers.direct.text, /sons of Levi/);
        assert.deepEqual(pair(17).mt, ["mt/wlc/Deut/31/17", "mt/wlc/Deut/31/18"]);
        assert.deepEqual(pair(17).lxx, ["lxx/swete/Deut/31/17", "lxx/swete/Deut/31/18"]);
        assert.match(v("lxx/swete", 17).layers.direct.text, /Because$/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /^the Lord my God is not in me/);
        const teach = v("lxx/swete", 19);
        assert.equal(highlight(teach, teach.layers.direct.tokens.find(t => t.surface === "teach").id).size, 0);
        assert.match(v("mt/wlc", 23).layers.direct.text, /I will be with you/);
        assert.match(v("lxx/swete", 23).layers.direct.text, /he himself will be with you/);
        assert.deepEqual(pair(29).lxx, ["lxx/swete/Deut/31/29/p1"]);
        assert.deepEqual(pair(30).lxx, ["lxx/swete/Deut/31/29/p2"]);
        const ending = v("lxx/swete", "29/p2");
        assert.deepEqual(ending.source_tokens.filter(t => t.surface === "*30" || t.surface === "XXXII").map(t => t.surface), ["*30", "XXXII"]);
        assert.doesNotMatch(ending.layers.direct.text, /\*30|XXXII/);
    }


    const deutThirtyTwo = idIndex.get("mt/wlc/Deut/32/1");
    if (deutThirtyTwo) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/32/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 1), /O heavens/);
        assert.doesNotMatch(t("lxx/swete", 1), /heavens|XXXII/);
        assert.match(t("mt/wlc", 8), /sons of Israel/);
        assert.match(t("lxx/swete", 8), /angels of God/);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Deut/32/12"));
        assert.deepEqual(m.mt, ["mt/wlc/Deut/32/12", "mt/wlc/Deut/32/13"]);
        assert.deepEqual(m.lxx, ["lxx/swete/Deut/32/12", "lxx/swete/Deut/32/13"]);
        assert.match(t("mt/wlc", 39), /wounded.*heal/);
        assert.doesNotMatch(t("lxx/swete", 39), /wounded|heal/);
        assert.match(t("mt/wlc", 43), /blood of his servants/);
        assert.match(t("lxx/swete", 43), /heavens.*sons bow down.*blood of his sons/);
        assert.match(t("mt/wlc", 44), /this song.*Hoshea/);
        assert.match(t("lxx/swete", 44), /this law.*Iesous/);
        assert.match(t("mt/wlc", 49), /land of Moab/);
        assert.equal([...t("lxx/swete", 49).matchAll(/Chanaan/g)].length, 2);
    }


    const deutThirtyThree = idIndex.get("mt/wlc/Deut/33/1");
    if (deutThirtyThree) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/33/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 2), /fiery law/);
        assert.match(t("lxx/swete", 2), /were angels/);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Deut/33/3"));
        assert.deepEqual(m.mt, ["mt/wlc/Deut/33/3", "mt/wlc/Deut/33/4"]);
        assert.deepEqual(m.lxx, ["lxx/swete/Deut/33/3", "lxx/swete/Deut/33/4"]);
        assert.match(t("mt/wlc", 6), /few in number/);
        assert.match(t("lxx/swete", 6), /many in number/);
        assert.match(t("mt/wlc", 9), /did not know his son\./);
        assert.match(t("lxx/swete", 9), /did not recognize his sons\./);
        assert.match(t("mt/wlc", 19), /call peoples to the mountain/);
        assert.match(t("lxx/swete", 19), /destroy nations/);
        assert.match(t("mt/wlc", 25), /bars/);
        assert.match(t("lxx/swete", 25), /footwear/);
        assert.match(t("mt/wlc", 29), /high places/);
        assert.match(t("lxx/swete", 29), /their neck/);
    }


    const deutThirtyFour = idIndex.get("mt/wlc/Deut/34/1");
    if (deutThirtyFour) {
        const v = (edition, n) => idIndex.get(edition + "/Deut/34/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 2), /Naphtali.*western sea/);
        assert.doesNotMatch(t("lxx/swete", 2), /Naphtali/);
        assert.match(t("lxx/swete", 2), /furthest sea/);
        assert.match(t("mt/wlc", 6), /he buried him/);
        assert.match(t("lxx/swete", 6), /they buried him/);
        assert.match(t("mt/wlc", 7), /his vigor had not fled/);
        assert.doesNotMatch(t("lxx/swete", 7), /vigor/);
        const lxx = v("lxx/swete", 9);
        assert.match(t("mt/wlc", 9), /spirit of wisdom/);
        assert.match(lxx.layers.direct.text, /spirit of understanding/);
        assert.equal(highlight(lxx, lxx.layers.direct.tokens.find(x => x.surface === "hands").id).size, 0);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Deut/34/11"));
        assert.deepEqual(m.mt, ["mt/wlc/Deut/34/11", "mt/wlc/Deut/34/12"]);
        assert.deepEqual(m.lxx, ["lxx/swete/Deut/34/11", "lxx/swete/Deut/34/12"]);
        assert.match(t("lxx/swete", 11), /wonders$/);
        assert.match(t("lxx/swete", 12), /^great and the mighty hand/);
        assert.match(t("mt/wlc", 12), /great terror/);
    }


    const joshOne = idIndex.get("mt/wlc/Josh/1/1");
    if (joshOne) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/1/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 1), /servant of Yahweh/);
        assert.doesNotMatch(t("lxx/swete", 1), /servant of the Lord/);
        assert.match(t("mt/wlc", 3), /I have given it/);
        assert.match(t("lxx/swete", 3), /I will give it/);
        assert.match(t("mt/wlc", 4), /this Lebanon.*Hittites/);
        assert.match(t("lxx/swete", 4), /Antilebanon/);
        assert.doesNotMatch(t("lxx/swete", 4), /Hittites/);
        const bounds = v("lxx/swete", 4);
        for (const word of bounds.layers.direct.tokens.filter(x => x.surface === "will" || x.surface === "be")) {
            assert.equal(highlight(bounds, word.id).size, 0);
        }
        assert.match(t("mt/wlc", 10), /officers/);
        assert.match(t("lxx/swete", 10), /scribes/);
        assert.match(t("mt/wlc", 14), /Moses.*far side of the Jordan/);
        assert.doesNotMatch(t("lxx/swete", 14), /Moses|Jordan/);
        assert.match(t("mt/wlc", 17), /Yahweh your God/);
        assert.match(t("lxx/swete", 17), /the Lord our God/);
    }


    const joshTwo = idIndex.get("mt/wlc/Josh/2/1");
    if (joshTwo) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/2/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 1), /secretly.*Shittim/);
        assert.doesNotMatch(t("lxx/swete", 1), /secretly/);
        assert.match(t("mt/wlc", 4), /hid him/);
        assert.match(t("lxx/swete", 4), /hid them/);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/2/7"));
        assert.deepEqual(m.mt, ["mt/wlc/Josh/2/7", "mt/wlc/Josh/2/8"]);
        assert.deepEqual(m.lxx, ["lxx/swete/Josh/2/7", "lxx/swete/Josh/2/8"]);
        assert.match(t("mt/wlc", 10), /sea of Reeds.*you did/);
        assert.match(t("lxx/swete", 10), /Red Sea.*he did/);
        assert.match(t("mt/wlc", 14), /gives the land to us/);
        assert.match(t("lxx/swete", 14), /she said.*hands over the city to you/);
        assert.match(t("mt/wlc", 15), /rope.*city wall/);
        assert.doesNotMatch(t("lxx/swete", 15), /rope|wall|\bF\b/);
        assert.match(t("mt/wlc", 21), /scarlet cord/);
        assert.doesNotMatch(t("lxx/swete", 21), /\bcord\b/);
    }


    const joshThree = idIndex.get("mt/wlc/Josh/3/1");
    if (joshThree) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/3/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 3), /your God.*priests the Levites/);
        assert.match(t("lxx/swete", 3), /our God.*our priests and the Levites/);
        assert.match(t("mt/wlc", 8), /edge of the waters/);
        assert.match(t("lxx/swete", 8), /midst of the water/);
        assert.match(t("mt/wlc", 16), /at Adam.*crossed over opposite/);
        assert.match(t("lxx/swete", 16), /Kathiairein.*stood opposite/);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/3/17"));
        assert.deepEqual(m.lxx, ["lxx/swete/Josh/3/17/p1", "lxx/swete/Josh/3/17/p2"]);
        const marker = v("lxx/swete", "17/p2");
        assert.equal(marker.source_text, "IV");
        assert.equal(marker.source_tokens[0].kind, "punctuation");
        assert.deepEqual(marker.source_tokens[0].components, []);
        for (const layer of ["transliteration", "literal", "direct"]) {
            assert.equal(marker.layers[layer].text, "");
            assert.equal(marker.layers[layer].tokens.length, 0);
        }
    }


    const joshFour = idIndex.get("mt/wlc/Josh/4/1");
    if (joshFour) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/4/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        const beginning = v("lxx/swete", 1);
        assert.equal(beginning.source_tokens[0].surface, "IV");
        assert.deepEqual(beginning.source_tokens[0].components, []);
        assert.equal(beginning.source_tokens[1].surface, "συνετέλεσεν");
        assert.doesNotMatch(t("lxx/swete", 1), /\bIV\b/);
        for (const [first, last] of [[2, 3], [4, 5], [20, 21]]) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/4/" + first));
            assert.deepEqual(m.mt, [first, last].map(n => "mt/wlc/Josh/4/" + n));
            assert.deepEqual(m.lxx, [first, last].map(n => "lxx/swete/Josh/4/" + n));
        }
        assert.match(t("mt/wlc", 5), /before the ark/);
        assert.match(t("lxx/swete", 5), /before me before the Lord/);
        assert.match(t("lxx/swete", 9), /twelve other stones/);
        assert.match(t("mt/wlc", 11), /the priests crossed/);
        assert.match(t("lxx/swete", 11), /the stones crossed/);
        assert.match(t("mt/wlc", 24), /all the days/);
        assert.match(t("lxx/swete", 24), /in every work/);
    }


    const joshFive = idIndex.get("mt/wlc/Josh/5/1");
    if (joshFive) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/5/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.match(t("mt/wlc", 1), /Canaanites.*until we crossed/);
        assert.match(t("lxx/swete", 1), /Phoinike.*as they crossed/);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/5/4"));
        for (const [key, edition] of [["mt", "mt/wlc"], ["lxx", "lxx/swete"]]) {
            assert.deepEqual(m[key], [4, 5, 6].map(n => edition + "/Josh/5/" + n));
        }
        assert.match(t("mt/wlc", 6), /forty years/);
        assert.match(t("lxx/swete", 5), /forty and two years/);
        assert.match(t("mt/wlc", 11), /roasted grain/);
        assert.match(t("lxx/swete", 11), /new grain/);
        assert.match(t("mt/wlc", 14), /bowed down/);
        assert.doesNotMatch(t("lxx/swete", 14), /bowed down/);
        const last = v("lxx/swete", 15);
        assert.equal(last.source_tokens.at(-1).surface, " VI");
        assert.deepEqual(last.source_tokens.at(-1).components, []);
        assert.equal(highlight(last, last.layers.direct.tokens.find(x => x.surface === "sandal").id).size, 0);
    }


    const joshSix = idIndex.get("mt/wlc/Josh/6/1");
    if (joshSix) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/6/" + n);
        const t = (edition, n) => v(edition, n).layers.direct.text;
        assert.equal(v("lxx/swete", 1).source_tokens[0].surface, "VI");
        assert.deepEqual(v("lxx/swete", 1).source_tokens[0].components, []);
        assert.doesNotMatch(t("lxx/swete", 1), /Jericho|VI/);
        for (const ns of [[3, 4, 5], [6, 7, 8, 9]]) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/6/" + ns[0]));
            assert.deepEqual(m.mt, ns.map(n => "mt/wlc/Josh/6/" + n));
            assert.deepEqual(m.lxx, ns.map(n => "lxx/swete/Josh/6/" + n));
        }
        assert.match(t("mt/wlc", 15), /seven times/);
        assert.match(t("lxx/swete", 15), /six times/);
        assert.match(t("lxx/swete", 16), /seventh circuit/);
        assert.match(t("mt/wlc", 17), /because she hid the messengers/);
        assert.doesNotMatch(t("lxx/swete", 17), /messengers/);
        assert.match(t("mt/wlc", 26), /Cursed be the man/);
        assert.match(t("lxx/swete", 26), /Ozan from Baithel/);
    }

    if (idIndex.has("mt/wlc/Josh/7/1")) {
        const v = (edition, n) => idIndex.get(edition + "/Josh/7/" + n);
        for (const ns of [[2, 3], [16, 17, 18]]) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/7/" + ns[0]));
            assert.deepEqual(m.mt, ns.map(n => "mt/wlc/Josh/7/" + n));
            assert.deepEqual(m.lxx, ns.map(n => "lxx/swete/Josh/7/" + n));
        }
        assert.match(v("mt/wlc", 18).layers.direct.text, /Achan.*Carmi/);
        assert.match(v("lxx/swete", 18).layers.direct.text, /Achar.*Zambrei/);
        assert.match(v("mt/wlc", 21).layers.direct.text, /shekels/);
        assert.match(v("lxx/swete", 21).layers.direct.text, /didrachms/);
        const end = v("lxx/swete", 26);
        assert.equal(highlight(end, end.layers.direct.tokens.find(x => x.surface === "raised").id).size, 0);
    }

    if (idIndex.has("mt/wlc/Josh/8/1")) {
        const r = (e,c,n) => idIndex.get(e + "/Josh/" + c + "/" + n);
        for (let n = 30; n <= 35; n++) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/8/" + n));
            assert.deepEqual(m.lxx, ["lxx/swete/Josh/9/" + (n-27)]);
            assert.equal(r("lxx/swete",8,n), undefined);
        }
        for (const [a,b] of [[12,13],[25,26]]) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/8/" + a));
            assert.deepEqual(m.mt, [a,b].map(n => "mt/wlc/Josh/8/" + n));
            assert.deepEqual(m.lxx, ["lxx/swete/Josh/8/" + a]);
            assert.equal(r("lxx/swete",8,b), undefined);
        }
        assert.match(r("mt/wlc",8,25).layers.direct.text, /twelve thousand/);
        assert.doesNotMatch(r("lxx/swete",8,25).layers.direct.text, /twelve/);
        assert.match(r("mt/wlc",8,29).layers.direct.text, /gate/);
        assert.match(r("lxx/swete",8,29).layers.direct.text, /pit/);
    }

    if (idIndex.has("mt/wlc/Josh/9/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/9/" + n);
        for (let n = 1; n <= 27; n++) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/9/" + n));
            assert.deepEqual(m.lxx, ["lxx/swete/Josh/9/" + (n < 3 ? n : n+6)]);
        }
        assert.match(r("mt/wlc",7).layers.direct.text, /Hivite/);
        assert.match(r("lxx/swete",13).layers.direct.text, /Chorrite/);
        assert.match(r("lxx/swete",16).layers.direct.text, /Edraein/);
        assert.match(r("mt/wlc",27).layers.direct.text, /altar of Yahweh/);
        assert.match(r("lxx/swete",33).layers.direct.text, /inhabitants of Gabaon/);
    }

    if (idIndex.has("mt/wlc/Josh/10/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/10/" + n);
        const m = n => correspondence.find(x => x.mt.includes("mt/wlc/Josh/10/" + n));
        assert.deepEqual(m(14).mt, ["mt/wlc/Josh/10/14","mt/wlc/Josh/10/15"]);
        assert.deepEqual(m(14).lxx, ["lxx/swete/Josh/10/14","lxx/swete/Josh/10/15"]);
        assert.deepEqual(m(42).mt, ["mt/wlc/Josh/10/42","mt/wlc/Josh/10/43"]);
        assert.deepEqual(m(42).lxx, ["lxx/swete/Josh/10/42"]);
        assert.equal(r("lxx/swete",43),undefined);
        assert.match(r("mt/wlc",13).layers.direct.text, /Jashar/);
        assert.doesNotMatch(r("lxx/swete",13).layers.direct.text, /Jashar/);
        assert.match(r("mt/wlc",33).layers.direct.text, /Horam.*Gezer/);
        assert.match(r("lxx/swete",33).layers.direct.text, /Ailam.*Gaza/);
    }

    if (idIndex.has("mt/wlc/Josh/11/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/11/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/11/16"));
        assert.deepEqual(m.mt, ["mt/wlc/Josh/11/16","mt/wlc/Josh/11/17"]);
        assert.deepEqual(m.lxx, ["lxx/swete/Josh/11/16","lxx/swete/Josh/11/17"]);
        assert.match(r("mt/wlc",5).layers.direct.text, /Merom/);
        assert.match(r("lxx/swete",5).layers.direct.text, /Marron/);
        assert.match(r("mt/wlc",19).layers.direct.text, /except the Hivites/);
        assert.doesNotMatch(r("lxx/swete",19).layers.direct.text, /Gibeon|except/);
        assert.match(r("mt/wlc",22).layers.direct.text, /Gath/);
        assert.doesNotMatch(r("lxx/swete",22).layers.direct.text, /Gath/);
    }

    if (idIndex.has("mt/wlc/Josh/12/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/12/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/12/20"));
        assert.deepEqual(m.mt, ["mt/wlc/Josh/12/20","mt/wlc/Josh/12/21"]);
        assert.deepEqual(m.lxx, ["lxx/swete/Josh/12/20","lxx/swete/Josh/12/21"]);
        assert.match(r("mt/wlc",24).layers.direct.text, /thirty-one/);
        assert.match(r("lxx/swete",24).layers.direct.text, /twenty-nine/);
        assert.match(r("mt/wlc",9).layers.direct.text, /Beth El/);
        assert.doesNotMatch(r("lxx/swete",9).layers.direct.text, /Beth El/);
        assert.match(r("lxx/swete",21).layers.direct.text, /Azeiph/);
    }

    if (idIndex.has("mt/wlc/Josh/13/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/13/" + n);
        for (const [a,b] of [[7,8],[10,11],[16,17],[32,33]]) {
            const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/13/" + a));
            assert.deepEqual(m.mt,[a,b].map(n => "mt/wlc/Josh/13/" + n));
            assert.deepEqual(m.lxx,(a === 32 ? [a] : [a,b]).map(n => "lxx/swete/Josh/13/" + n));
        }
        assert.match(r("mt/wlc",14).layers.direct.text, /fire offerings/);
        assert.match(r("lxx/swete",14).layers.direct.text, /Lord.*is their inheritance/);
        assert.match(r("mt/wlc",33).layers.direct.text, /Yahweh.*is their inheritance/);
        assert.equal(r("lxx/swete",33),undefined);
    }

    if (idIndex.has("mt/wlc/Josh/14/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/14/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/14/2"));
        assert.deepEqual(m.mt,["mt/wlc/Josh/14/2","mt/wlc/Josh/14/3"]);
        assert.deepEqual(m.lxx,["lxx/swete/Josh/14/2","lxx/swete/Josh/14/3"]);
        assert.match(r("mt/wlc",2).layers.direct.text, /hand of Moses/);
        assert.match(r("lxx/swete",2).layers.direct.text, /hand of Iesous/);
        assert.match(r("mt/wlc",7).layers.direct.text, /my heart/);
        assert.match(r("lxx/swete",7).layers.direct.text, /his mind/);
        assert.match(r("mt/wlc",15).layers.direct.text, /Kiriath-Arba/);
        assert.match(r("lxx/swete",15).layers.direct.text, /Agrob/);
    }

    if (idIndex.has("mt/wlc/Josh/15/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/15/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/15/59"));
        assert.deepEqual(m.mt,["mt/wlc/Josh/15/59"]);
        assert.deepEqual(m.lxx,["lxx/swete/Josh/15/59","lxx/swete/Josh/15/59a"]);
        const a = r("lxx/swete","59a");
        assert.match(a.layers.direct.text, /Ephratha/);
        assert.match(a.layers.direct.text, /eleven cities/);
        assert.doesNotMatch(a.layers.direct.text, /Bethlehem/);
        assert.match(r("mt/wlc",41).layers.direct.text, /sixteen cities/);
        assert.match(r("lxx/swete",41).layers.direct.text, /ten cities/);
        assert.match(r("mt/wlc",19).layers.direct.text, /springs of water/);
        assert.match(r("lxx/swete",19).layers.direct.text, /Boththaneis/);
    }

    if (idIndex.has("mt/wlc/Josh/16/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/16/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/16/6"));
        assert.deepEqual(m.mt,["mt/wlc/Josh/16/6","mt/wlc/Josh/16/7"]);
        assert.deepEqual(m.lxx,["lxx/swete/Josh/16/6","lxx/swete/Josh/16/7"]);
        assert.match(r("mt/wlc",4).layers.direct.text,/Manasseh and Ephraim/);
        assert.match(r("lxx/swete",4).layers.direct.text,/Ephraim and Manasse/);
        assert.match(r("mt/wlc",10).layers.direct.text,/forced labor/);
        const a = r("lxx/swete",10);
        assert.match(a.layers.direct.text,/dowry/);
        assert.equal(highlight(a,a.layers.direct.tokens.find(t=>t.surface==="burned").id).size,0);
    }

    if (idIndex.has("mt/wlc/Josh/17/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/17/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/17/7"));
        assert.deepEqual(m.mt,["mt/wlc/Josh/17/7","mt/wlc/Josh/17/8"]);
        assert.deepEqual(m.lxx,["lxx/swete/Josh/17/7","lxx/swete/Josh/17/8"]);
        assert.match(r("mt/wlc",3).layers.direct.text,/Zelophehad/);
        assert.match(r("lxx/swete",3).layers.direct.text,/Salpaad/);
        assert.match(r("mt/wlc",5).layers.direct.text,/ten portions/);
        assert.doesNotMatch(r("lxx/swete",5).layers.direct.text,/ten/);
        assert.match(r("mt/wlc",16).layers.direct.text,/iron chariots/);
        assert.match(r("lxx/swete",16).layers.direct.text,/choice horse and iron/);
    }

    if (idIndex.has("mt/wlc/Josh/18/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/18/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/18/18"));
        assert.deepEqual(m.mt,["mt/wlc/Josh/18/18","mt/wlc/Josh/18/19"]);
        assert.deepEqual(m.lxx,["lxx/swete/Josh/18/18","lxx/swete/Josh/18/19"]);
        assert.match(r("mt/wlc",1).layers.direct.text,/tent of meeting/);
        assert.match(r("lxx/swete",1).layers.direct.text,/tent of the testimony/);
        assert.match(r("mt/wlc",28).layers.direct.text,/fourteen cities/);
        assert.match(r("lxx/swete",28).layers.direct.text,/thirteen cities/);
    }


    if (idIndex.has("mt/wlc/Josh/19/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/19/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/19/47"));
        assert.deepEqual(m.mt, [47,48].map(n => "mt/wlc/Josh/19/" + n));
        assert.deepEqual(m.lxx, [48,"48a",47,"47a"].map(n => "lxx/swete/Josh/19/" + n));
        assert.match(r("mt/wlc",47).layers.direct.text, /Leshem/);
        assert.match(r("lxx/swete",47).layers.direct.text, /Iouda.*Lacheis/);
        assert.match(r("lxx/swete","47a").layers.direct.text, /tribute/);
        assert.match(r("mt/wlc",38).layers.direct.text, /nineteen cities/);
        assert.doesNotMatch(r("lxx/swete",38).layers.direct.text, /nineteen cities/);
    }


    if (idIndex.has("mt/wlc/Josh/20/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/20/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/20/3"));
        assert.deepEqual(m.mt, [3,4,5,6].map(n => "mt/wlc/Josh/20/" + n));
        assert.deepEqual(m.lxx, ["lxx/swete/Josh/20/3"]);
        assert.match(r("mt/wlc",6).layers.direct.text, /death of the high priest/);
        assert.match(r("lxx/swete",3).layers.direct.text, /before the assembly/);
        assert.match(r("lxx/swete",9).layers.direct.text, /uninten… stands/);
    }


    if (idIndex.has("mt/wlc/Josh/21/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/21/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/21/42"));
        assert.deepEqual(m.mt, ["mt/wlc/Josh/21/42"]);
        assert.deepEqual(m.lxx, [42,"42a","42b","42c","42d"].map(n => "lxx/swete/Josh/21/" + n));
        assert.match(r("lxx/swete","42d").layers.direct.text, /stone knives/);
        assert.match(r("mt/wlc",35).layers.direct.text, /four cities/);
        assert.match(r("lxx/swete",35).layers.direct.text, /three cities/);
        assert.match(r("mt/wlc",12).layers.direct.text, /to Caleb/);
        assert.match(r("lxx/swete",12).layers.direct.text, /to the sons of Chaleb/);
    }


    if (idIndex.has("mt/wlc/Josh/22/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/22/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/22/7"));
        assert.deepEqual(m.mt, [7,8].map(n => "mt/wlc/Josh/22/" + n));
        assert.deepEqual(m.lxx, [7,8].map(n => "lxx/swete/Josh/22/" + n));
        assert.match(r("mt/wlc",8).layers.direct.text, /bronze/);
        assert.doesNotMatch(r("lxx/swete",8).layers.direct.text, /bronze/);
        assert.match(r("mt/wlc",20).layers.direct.text, /did not perish alone/);
        assert.match(r("lxx/swete",20).layers.direct.text, /died alone/);
        assert.match(r("mt/wlc",34).layers.direct.text, /sons of Reuben.*called the altar/);
        assert.match(r("lxx/swete",34).layers.direct.text, /Iesous named the altar/);
    }


    if (idIndex.has("mt/wlc/Josh/23/1")) {
        const r = (e,n) => idIndex.get(e + "/Josh/23/" + n);
        assert.match(r("lxx/swete",5).layers.direct.text, /wild animals/);
        assert.doesNotMatch(r("mt/wlc",5).layers.direct.text, /wild animals/);
        assert.match(r("mt/wlc",13).layers.direct.text, /whip in your sides/);
        assert.match(r("lxx/swete",13).layers.direct.text, /nails in your heels/);
        assert.match(r("mt/wlc",16).layers.direct.text, /perish quickly/);
        assert.doesNotMatch(r("lxx/swete",16).layers.direct.text, /perish/);
    }


    if (idIndex.has("mt/wlc/Josh/24/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Josh/24/" + n);
        const m = correspondence.find(x => x.mt.includes("mt/wlc/Josh/24/29"));
        assert.deepEqual(m.mt, [29,30,31].map(n => "mt/wlc/Josh/24/" + n));
        assert.deepEqual(m.lxx, [31,29,30,"30a"].map(n => "lxx/swete/Josh/24/" + n));
        const mc = correspondence.find(x => x.mt.includes("mt/wlc/Josh/24/33"));
        assert.deepEqual(mc.lxx, [33,"33a","33b"].map(n => "lxx/swete/Josh/24/" + n));
        assert.match(r("mt/wlc",1).layers.direct.text, /Shechem/);
        assert.match(r("lxx/swete",1).layers.direct.text, /Selo/);
        assert.match(r("mt/wlc",12).layers.direct.text, /two kings/);
        assert.match(r("lxx/swete",12).layers.direct.text, /twelve kings/);
        assert.match(r("lxx/swete","30a").layers.direct.text, /stone knives/);
        assert.match(r("lxx/swete","33b").layers.direct.text, /Eglom.*eighteen years/);
    }


    if (idIndex.has("mt/wlc/Judg/1/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/1/" + n);
        assert.match(r("mt/wlc",18).layers.direct.text, /Judah captured Gaza/);
        assert.match(r("lxx/swete",18).layers.direct.text, /Ioudas did not take possession of Gaza/);
        assert.match(r("lxx/swete",18).layers.direct.text, /Azotos/);
        assert.match(r("mt/wlc",19).layers.direct.text, /iron chariots/);
        assert.match(r("lxx/swete",19).layers.direct.text, /Rhechab/);
        assert.doesNotMatch(r("lxx/swete",19).layers.direct.text, /iron chariots/);
        assert.doesNotMatch(r("mt/wlc",19).layers.literal.text, /BHQ|punctuation/);
    }


    if (idIndex.has("mt/wlc/Judg/2/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/2/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text, /Bochim/);
        assert.match(r("lxx/swete",1).layers.direct.text, /weeping place.*Baithel/);
        assert.match(r("mt/wlc",16).layers.direct.text, /judges and they rescued/);
        assert.match(r("lxx/swete",16).layers.direct.text, /the Lord rescued/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/2/21"));
        assert.deepEqual(p.lxx,[21,22].map(n=>"lxx/swete/Judg/2/"+n));
    }


    if (idIndex.has("mt/wlc/Judg/3/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/3/" + n);
        assert.match(r("mt/wlc",15).layers.direct.text, /restricted in his right hand/);
        assert.match(r("lxx/swete",15).layers.direct.text, /ambidextrous/);
        assert.match(r("mt/wlc",17).layers.direct.text, /very fat/);
        assert.match(r("lxx/swete",17).layers.direct.text, /very distinguished/);
        assert.match(r("mt/wlc",11).layers.direct.text, /forty years/);
        assert.match(r("lxx/swete",10).layers.direct.text, /forty years/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/3/10"));
        assert.deepEqual(p.lxx,[10,11].map(n=>"lxx/swete/Judg/3/"+n));
    }


    if (idIndex.has("mt/wlc/Judg/4/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/4/" + n);
        assert.match(r("mt/wlc",5).layers.direct.text, /Ramah/);
        assert.match(r("lxx/swete",5).layers.direct.text, /Bama/);
        assert.match(r("lxx/swete",8).layers.direct.text, /the messenger/);
        assert.doesNotMatch(r("mt/wlc",8).layers.direct.text, /messenger/);
        assert.match(r("mt/wlc",24).layers.direct.text, /cut off Jabin/);
        assert.doesNotMatch(r("lxx/swete",24).layers.direct.text, /cut off|Canaan/);
    }


    if (idIndex.has("mt/wlc/Judg/5/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/5/" + n);
        assert.match(r("mt/wlc",7).layers.direct.text, /Village life/);
        assert.match(r("lxx/swete",7).layers.direct.text, /Mighty ones/);
        assert.match(r("mt/wlc",16).layers.direct.text, /flocks/);
        assert.match(r("lxx/swete",16).layers.direct.text, /messengers/);
        assert.match(r("mt/wlc",30).layers.direct.text, /womb/);
        assert.match(r("lxx/swete",30).layers.direct.text, /show mercy/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/5/10"));
        assert.deepEqual(p.lxx,[10,11].map(n=>"lxx/swete/Judg/5/"+n));
    }


    if (idIndex.has("mt/wlc/Judg/6/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/6/" + n);
        assert.match(r("mt/wlc",17).layers.direct.text, /a sign/);
        assert.doesNotMatch(r("lxx/swete",17).layers.direct.text, /a sign/);
        assert.match(r("mt/wlc",31).layers.direct.text, /Joash said/);
        assert.match(r("lxx/swete",31).layers.direct.text, /Gedeon son of Ioas said/);
        assert.match(r("mt/wlc",34).layers.direct.text, /clothed Gideon/);
        assert.match(r("lxx/swete",34).layers.direct.text, /empowered Gedeon/);
        assert.match(r("mt/wlc",40).layers.direct.text, /dew on all the ground/);
        assert.doesNotMatch(r("lxx/swete",40).layers.direct.text, /dew|VII/);
        for (const n of [3,6,14]) {
            const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/6/"+n));
            assert.deepEqual(p.lxx,[n,n+1].map(k=>"lxx/swete/Judg/6/"+k));
        }
    }


    if (idIndex.has("mt/wlc/Judg/7/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/7/" + n);
        assert.match(r("mt/wlc",3).layers.direct.text, /ten thousand remained/);
        assert.match(r("lxx/swete",3).layers.direct.text, /thousands were left/);
        assert.doesNotMatch(r("lxx/swete",3).layers.direct.text, /ten thousand/);
        assert.match(r("mt/wlc",11).layers.direct.text, /your hands will grow strong/);
        assert.match(r("lxx/swete",11).layers.direct.text, /the fifty/);
        assert.match(r("mt/wlc",15).layers.direct.text, /into your hand/);
        assert.match(r("lxx/swete",15).layers.direct.text, /into our hand/);
        assert.match(r("lxx/swete",19).layers.direct.text, /they woke the guards/);
        assert.doesNotMatch(r("lxx/swete",25).layers.direct.text, /winepress|heads|VIII/);
    }


    if (idIndex.has("mt/wlc/Judg/8/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/8/" + n);
        assert.match(r("mt/wlc",4).layers.direct.text, /exhausted/);
        assert.match(r("lxx/swete",4).layers.direct.text, /hungry/);
        assert.match(r("mt/wlc",26).layers.direct.text, /seven hundred/);
        assert.match(r("lxx/swete",26).layers.direct.text, /five hundred/);
        assert.match(r("mt/wlc",32).layers.direct.text, /a good old age/);
        assert.match(r("lxx/swete",32).layers.direct.text, /died in his city/);
        assert.match(r("mt/wlc",33).layers.direct.text, /Baal-berith/);
        assert.match(r("lxx/swete",33).layers.direct.text, /covenant.*with Baal/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/8/11"));
        assert.deepEqual(p.lxx,[11,12].map(n=>"lxx/swete/Judg/8/"+n));
    }


    if (idIndex.has("mt/wlc/Judg/9/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/9/" + n);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/9/3"));
        assert.deepEqual(p.lxx,[3,4].map(n=>"lxx/swete/Judg/9/"+n));
        assert.match(r("mt/wlc",4).layers.direct.text, /silver/);
        assert.match(r("lxx/swete",3).layers.direct.text, /silver/);
        assert.match(r("lxx/swete",7).layers.direct.text, /he wept/);
        assert.doesNotMatch(r("mt/wlc",7).layers.direct.text, /wept/);
        assert.match(r("mt/wlc",48).layers.direct.text, /Mount Zalmon/);
        assert.match(r("lxx/swete",48).layers.direct.text, /Mount Hermon/);
        assert.match(r("mt/wlc",54).layers.direct.text, /woman killed him/i);
        assert.doesNotMatch(r("lxx/swete",54).layers.direct.text, /woman/i);
    }


    if (idIndex.has("mt/wlc/Judg/10/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/10/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text, /son of Dodo/);
        assert.match(r("lxx/swete",1).layers.direct.text, /paternal uncle/);
        assert.match(r("mt/wlc",4).layers.direct.text, /thirty sons/);
        assert.match(r("lxx/swete",4).layers.direct.text, /thirty\s*-\s*two sons/);
        assert.match(r("mt/wlc",12).layers.direct.text, /Maon/);
        assert.match(r("lxx/swete",12).layers.direct.text, /Madiam/);
        assert.match(r("mt/wlc",18).layers.direct.text, /as head/);
        assert.doesNotMatch(r("lxx/swete",18).layers.direct.text, /head/);
    }


    if (idIndex.has("mt/wlc/Judg/11/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/11/" + n);
        assert.match(r("mt/wlc",24).layers.direct.text, /Chemosh/);
        assert.match(r("lxx/swete",24).layers.direct.text, /Hamos/);
        assert.match(r("mt/wlc",26).layers.direct.text, /Arnon/);
        assert.match(r("lxx/swete",26).layers.direct.text, /Jordan/);
        assert.match(r("mt/wlc",29).layers.direct.text, /spirit of Yahweh/);
        assert.doesNotMatch(r("lxx/swete",29).layers.direct.text, /spirit/);
        assert.match(r("lxx/swete",34).layers.direct.text, /only child/);
        assert.match(r("lxx/swete",40).layers.direct.text, /men of Ephraim/);
        assert.doesNotMatch(r("mt/wlc",40).layers.direct.text, /men of Ephraim/);
        for (const n of [4,17,21]) {
            const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/11/"+n));
            assert.deepEqual(p.lxx,[n,n+1].map(k=>"lxx/swete/Judg/11/"+k));
        }
    }


    if (idIndex.has("mt/wlc/Judg/12/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/12/" + n);
        assert.match(r("lxx/swete",1).layers.direct.text, /^northward/);
        assert.match(r("mt/wlc",6).layers.direct.text, /Shibboleth.*Sibboleth/);
        assert.match(r("lxx/swete",6).layers.direct.text, /ear of grain/);
        assert.doesNotMatch(r("lxx/swete",6).layers.direct.text, /Sibboleth/);
        assert.match(r("mt/wlc",7).layers.direct.text, /six years.*cities of Gilead/);
        assert.match(r("lxx/swete",7).layers.direct.text, /sixty years.*his city in Galaad/);
    }


    if (idIndex.has("mt/wlc/Judg/13/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/13/" + n);
        assert.match(r("mt/wlc",5).layers.direct.text, /razor/);
        assert.match(r("lxx/swete",5).layers.direct.text, /iron/);
        assert.match(r("mt/wlc",7).layers.direct.text, /Nazirite/);
        assert.match(r("lxx/swete",7).layers.direct.text, /holy one/);
        const mt = r("mt/wlc",14);
        const exact = mt.source_tokens.find(t => t.components.some(c => c.morphology === "Pp3fs"));
        assert.deepEqual(exact.components.map(c => [c.surface,c.lemma_id,c.morphology]),
            [["צִוִּיתִ֖י","oshb:6680","Vpp1cs"],["הָ",null,"Pp3fs"]]);
        assert.match(mt.layers.direct.text, /commanded her/);
        assert.match(r("lxx/swete",14).layers.direct.text, /commanded him/);
        assert.match(r("lxx/swete",25).layers.direct.text, /Sampson went down/);
        assert.doesNotMatch(r("mt/wlc",25).layers.direct.text, /went down/);
    }


    if (idIndex.has("mt/wlc/Judg/14/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/14/" + n);
        assert.match(r("lxx/swete",1).layers.direct.text, /^to Thamnatha/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/14/11"));
        assert.deepEqual(p.lxx,[11,12].map(n=>"lxx/swete/Judg/14/"+n));
        assert.match(r("mt/wlc",8).layers.direct.text, /body of the lion/);
        assert.match(r("lxx/swete",8).layers.direct.text, /mouth of the lion/);
        assert.match(r("mt/wlc",15).layers.direct.text, /seventh day/);
        assert.match(r("lxx/swete",15).layers.direct.text, /fourth day/);
        assert.match(r("mt/wlc",18).layers.direct.text, /sun set/);
        assert.match(r("lxx/swete",18).layers.direct.text, /sun rose/);
    }


    if (idIndex.has("mt/wlc/Judg/15/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/15/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text, /harvest of wheat/);
        assert.doesNotMatch(r("lxx/swete",1).layers.direct.text, /harvest/);
        assert.match(r("mt/wlc",13).layers.direct.text, /new ropes/);
        assert.match(r("lxx/swete",13).layers.direct.text, /common cords/);
        assert.match(r("mt/wlc",16).layers.direct.text, /a heap, two heaps/);
        assert.match(r("lxx/swete",16).layers.direct.text, /wiped them out/);
        assert.match(r("mt/wlc",20).layers.direct.text, /judged Israel/);
        assert.doesNotMatch(r("lxx/swete",20).layers.direct.text, /judged/);
    }


    if (idIndex.has("mt/wlc/Judg/16/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/16/" + n);
        assert.match(r("mt/wlc",17).layers.direct.text, /razor/);
        assert.doesNotMatch(r("lxx/swete",17).layers.direct.text, /razor/);
        assert.match(r("mt/wlc",24).layers.direct.text, /slain/);
        assert.match(r("lxx/swete",24).layers.direct.text, /wounded/);
        assert.doesNotMatch(r("mt/wlc",25).layers.direct.text, /slapped/);
        assert.match(r("lxx/swete",25).layers.direct.text, /slapped/);
        assert.match(r("mt/wlc",27).layers.direct.text, /three thousand/);
        assert.match(r("lxx/swete",27).layers.direct.text, /seven hundred/);
    }


    if (idIndex.has("mt/wlc/Judg/17/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/17/" + n);
        assert.match(r("mt/wlc",4).layers.direct.text, /two hundred/);
        assert.doesNotMatch(r("lxx/swete",4).layers.direct.text, /two hundred/);
        assert.match(r("mt/wlc",10).layers.direct.text, /for the days/);
        assert.match(r("lxx/swete",10).layers.direct.text, /per day/);
        assert.match(r("mt/wlc",12).layers.direct.text, /hand of the Levite/);
        assert.doesNotMatch(r("lxx/swete",12).layers.direct.text, /hand of the Levite/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/17/10"));
        assert.deepEqual(p.lxx,[10,11].map(n=>"lxx/swete/Judg/17/"+n));
    }


    if (idIndex.has("mt/wlc/Judg/18/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/18/" + n);
        const g8 = r("lxx/swete",8);
        const rec = g8.source_tokens.flatMap(t => t.components)
            .filter(t => t.language === "grc").map(t => t.surface);
        assert.deepEqual(rec.slice(-3), ["Tt","ὑμεῖς","κάθησθε"]);
        assert.equal(rec.length,21);
        assert.match(g8.layers.direct.text, /Why are you sitting/);
        const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/18/17"));
        assert.deepEqual(p.lxx,[17,18].map(n=>"lxx/swete/Judg/18/"+n));
        assert.match(r("mt/wlc",24).layers.direct.text, /my gods/);
        assert.match(r("lxx/swete",24).layers.direct.text, /my carved image/);
        assert(r("mt/wlc",30).source_tokens.some(t => t.surface === "מְנַשֶּׁ֜ה"));
        assert.match(r("mt/wlc",30).layers.direct.text, /Manasseh/);
        assert.match(r("lxx/swete",31).layers.direct.text, /no king in Israel/);
    }

    if (idIndex.has("mt/wlc/Judg/19/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/19/" + n);
        assert.match(r("mt/wlc",2).layers.direct.text, /unfaithful/);
        const g2 = r("lxx/swete",2);
        assert.doesNotMatch(g2.layers.direct.text, /unfaithful/);
        const him = g2.layers.direct.tokens.filter(t => t.surface === "him");
        const anchors = him.map(t => g2.edges.filter(e => e.target_layer === "direct" && e.target_ids.includes(t.id)).flatMap(e => e.source_ids));
        assert.equal(anchors.length,2);
        assert(anchors.every(a => a.length === 1));
        assert.notEqual(anchors[0][0],anchors[1][0]);
        assert.match(r("mt/wlc",18).layers.direct.text, /house of YHWH/);
        assert.match(r("lxx/swete",18).layers.direct.text, /my house/);
        const g21 = r("lxx/swete",21);
        const feet = g21.layers.direct.tokens.find(t => t.surface === "feet");
        assert(feet);
        assert.ok(!g21.edges.some(e => e.target_layer === "direct" && e.target_ids.includes(feet.id) && e.source_ids.length));
        assert.match(r("mt/wlc",28).layers.direct.text, /no answer/);
        assert.match(r("lxx/swete",28).layers.direct.text, /she was dead/);
        assert.match(r("lxx/swete",30).layers.direct.text, /sons of Israel came out/);
    }

    if (idIndex.has("mt/wlc/Judg/20/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/20/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text, /came out/);
        assert.doesNotMatch(r("lxx/swete",1).layers.direct.text, /came out/);
        assert.match(r("mt/wlc",15).layers.direct.text, /twenty-six/);
        assert.match(r("lxx/swete",15).layers.direct.text, /twenty-three/);
        assert.match(r("mt/wlc",16).layers.direct.text, /left-handed/);
        assert.match(r("lxx/swete",16).layers.direct.text, /ambidextrous/);
        for (const first of [15,27]) {
            const p = correspondence.find(x => x.mt.includes("mt/wlc/Judg/20/" + first));
            assert.deepEqual(p.mt,[first,first+1].map(n=>"mt/wlc/Judg/20/"+n));
            assert.deepEqual(p.lxx,[first,first+1].map(n=>"lxx/swete/Judg/20/"+n));
        }
        assert.match(r("mt/wlc",27).layers.direct.text, /inquired/);
        assert.doesNotMatch(r("lxx/swete",27).layers.direct.text, /inquired/);
        assert.match(r("lxx/swete",28).layers.direct.text, /inquired/);
        const g36 = r("lxx/swete",36);
        const gave = g36.layers.direct.tokens.find(t => t.surface === "gave");
        assert(gave);
        assert.ok(!g36.edges.some(e => e.target_layer === "direct" && e.target_ids.includes(gave.id) && e.source_ids.length));
        assert.match(r("mt/wlc",48).layers.direct.text, /fire/);
        assert.doesNotMatch(r("lxx/swete",48).layers.direct.text, /fire/);
    }

    if (idIndex.has("mt/wlc/Judg/21/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Judg/21/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text, /swore at Mizpah/);
        assert.doesNotMatch(r("lxx/swete",1).layers.direct.text, /swore/);
        assert.match(r("lxx/swete",11).layers.direct.text, /preserve the virgins/);
        assert.doesNotMatch(r("mt/wlc",11).layers.direct.text, /preserve/);
        assert.match(r("mt/wlc",14).layers.direct.text, /not find enough|not find/);
        assert.match(r("lxx/swete",14).layers.direct.text, /pleased them/);
        assert.match(r("mt/wlc",22).layers.direct.text, /dispute with us/);
        assert.match(r("lxx/swete",22).layers.direct.text, /dispute with you/);
        for (const ed of ["mt/wlc","lxx/swete"]) assert.match(r(ed,25).layers.direct.text, /no king in Israel/);
    }

    if (idIndex.has("mt/wlc/Ruth/1/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Ruth/1/" + n);
        assert.match(r("mt/wlc",2).layers.direct.text, /his wife was Naomi/);
        assert.doesNotMatch(r("lxx/swete",2).layers.direct.text, /wife|Noemein/);
        assert.match(r("mt/wlc",6).layers.direct.text, /she had heard/);
        assert.match(r("lxx/swete",6).layers.direct.text, /they heard/);
        assert.match(r("mt/wlc",14).layers.direct.text, /clung to her/);
        assert.match(r("lxx/swete",14).layers.direct.text, /followed her/);
        assert.match(r("mt/wlc",20).layers.direct.text, /call me Mara/);
        assert.match(r("lxx/swete",20).layers.direct.text, /call me Bitter/);
        assert.match(r("mt/wlc",21).layers.direct.text, /testified against me/);
        assert.match(r("lxx/swete",21).layers.direct.text, /humbled me/);
    }

    if (idIndex.has("mt/wlc/Ruth/2/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Ruth/2/" + n);
        assert.match(r("mt/wlc",2).layers.direct.text, /let me glean/);
        assert.doesNotMatch(r("lxx/swete",2).layers.direct.text, /let me glean/);
        assert.match(r("mt/wlc",7).layers.direct.text, /sitting in the house/);
        assert.match(r("lxx/swete",7).layers.direct.text, /not rest in the field/);
        assert.match(r("mt/wlc",13).layers.direct.text, /am not as one/);
        assert.match(r("lxx/swete",13).layers.direct.text, /will be like one/);
        assert.match(r("mt/wlc",14).layers.direct.text, /roasted grain/);
        assert.match(r("lxx/swete",14).layers.direct.text, /barley meal/);
        assert.match(r("mt/wlc",20).layers.direct.text, /redeemers/);
        assert.doesNotMatch(r("lxx/swete",20).layers.direct.text, /redeemers/);
    }

    if (idIndex.has("mt/wlc/Ruth/3/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Ruth/3/" + n);
        assert.match(r("mt/wlc",3).layers.direct.text, /go down.*eating and drinking/);
        assert.match(r("lxx/swete",3).layers.direct.text, /go up.*drinking and eating/);
        assert.match(r("mt/wlc",9).layers.direct.text, /wing.*redeemer/);
        assert.match(r("lxx/swete",9).layers.direct.text, /little wing.*near kinsman/);
        assert.match(r("lxx/swete",13).layers.direct.text, /You are lord/);
        assert.doesNotMatch(r("mt/wlc",13).layers.direct.text, /You are lord/);
        for (const ed of ["mt/wlc","lxx/swete"]) {
            const v = r(ed,15), m = v.layers.direct.tokens.find(t => t.surface === "measures");
            assert(m);
            assert.ok(!v.edges.some(e => e.target_layer === "direct" && e.target_ids.includes(m.id) && e.source_ids.length));
        }
    }

    if (idIndex.has("mt/wlc/Ruth/4/1")) {
        const r = (ed,n) => idIndex.get(ed + "/Ruth/4/" + n);
        assert.match(r("mt/wlc",3).layers.direct.text, /has sold/);
        assert.match(r("lxx/swete",3).layers.direct.text, /has been given/);
        assert.match(r("mt/wlc",5).layers.direct.text, /you acquire it/);
        assert.match(r("lxx/swete",5).layers.direct.text, /must also acquire her/);
        assert.match(r("mt/wlc",14).layers.direct.text, /his name/);
        assert.match(r("lxx/swete",14).layers.direct.text, /your name/);
        assert.match(r("mt/wlc",22).layers.direct.text, /Jesse fathered David/);
        assert.match(r("lxx/swete",17).layers.direct.text, /Daueid/);
        const g22 = r("lxx/swete",22);
        assert.match(g22.layers.direct.text, /and Iessai\s*…$/);
        assert.doesNotMatch(g22.layers.direct.text, /Daueid|David/);
    }

    if (idIndex.has("mt/wlc/1Sam/1/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/1/" + n);
        assert.match(r("mt/wlc",11).layers.direct.text, /razor/);
        assert.doesNotMatch(r("mt/wlc",11).layers.direct.text, /strong drink/);
        assert.match(r("lxx/swete",11).layers.direct.text, /wine and strong drink/);
        assert.match(r("lxx/swete",11).layers.direct.text, /iron/);
        assert.match(r("mt/wlc",24).layers.direct.text, /three bulls/);
        assert.match(r("lxx/swete",24).layers.direct.text, /three-year-old calf/);
        const f = r("lxx/swete",21).source_tokens.find(t => t.surface === "Σηλὼμτὴν");
        assert(f);
        assert.deepEqual(f.components.map(t => t.surface),["Σηλὼμ","τὴν"]);
        assert.notEqual(f.components[0].id,f.components[1].id);
        const heading = r("lxx/swete","28/p2");
        assert.equal(heading.source_text,"II");
        assert.equal(heading.layers.direct.text,"");
        assert.equal(heading.layers.literal.text,"");
        const pair = correspondence.find(x => x.mt.includes("mt/wlc/1Sam/1/26"));
        assert.deepEqual(pair.lxx,[26,27].map(n=>"lxx/swete/1Sam/1/"+n));
    }

    if (idIndex.has("mt/wlc/1Sam/2/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/2/" + n);
        const g1 = r("lxx/swete",1);
        assert.match(g1.source_text,/^II/);
        assert.doesNotMatch(g1.layers.direct.text,/Hannah prayed/);
        assert.match(r("mt/wlc",7).layers.direct.text,/makes poor and makes rich/);
        assert.match(r("lxx/swete",7).layers.direct.text,/puts to death and makes alive/);
        assert.match(r("lxx/swete",10).layers.direct.text,/wise one boast/);
        assert.match(r("lxx/swete",10).layers.direct.text,/our kings/);
        assert.match(r("mt/wlc",10).layers.direct.text,/his king/);
        const pair = correspondence.find(x => x.mt.includes("mt/wlc/1Sam/2/12"));
        assert.deepEqual(pair.lxx,[12,13].map(n=>"lxx/swete/1Sam/2/"+n));
        assert.match(r("mt/wlc",16).layers.direct.text,/by force/);
        assert.doesNotMatch(r("lxx/swete",16).layers.direct.text,/by force/);
        assert.match(r("mt/wlc",32).layers.direct.text,/your house/);
        assert.match(r("lxx/swete",32).layers.direct.text,/my house/);
    }

    if (idIndex.has("mt/wlc/1Sam/3/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/3/" + n);
        assert.match(r("mt/wlc",3).layers.direct.text,/not yet gone out/);
        assert.match(r("lxx/swete",3).layers.direct.text,/lamp of God was tended/);
        const g4 = r("lxx/swete",4);
        assert.match(g4.layers.direct.text,/Samouel, Samouel/);
        assert.match(r("mt/wlc",9).layers.direct.text,/Speak, YHWH/);
        assert.doesNotMatch(r("lxx/swete",9).layers.direct.text,/Speak, (?:YHWH|Lord)/);
        assert.match(r("lxx/swete",9).layers.direct.text,/is listening/);
        assert.match(r("mt/wlc",21).layers.direct.text,/by the word of YHWH/);
        assert.match(r("lxx/swete",21).layers.direct.text,/their way was evil/);
    }

    if (idIndex.has("mt/wlc/1Sam/4/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/4/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/word of Samuel/);
        assert.doesNotMatch(r("lxx/swete",1).layers.direct.text,/word of Samouel/);
        assert.match(r("mt/wlc",15).layers.direct.text,/ninety and eight years old/);
        assert.match(r("lxx/swete",15).layers.direct.text,/ninety years old/);
        assert.match(r("mt/wlc",18).layers.direct.text,/his neck broke.*forty years/);
        assert.match(r("lxx/swete",18).layers.direct.text,/his back broke.*twenty years/);
        assert.match(r("mt/wlc",21).layers.direct.text,/Ichabod/);
        assert.match(r("lxx/swete",21).layers.direct.text,/Bar-Chaboth/);
        const end = correspondence.find(x => x.mt.includes("mt/wlc/1Sam/4/22"));
        assert.deepEqual(end.mt, [21,22].map(n=>"mt/wlc/1Sam/4/"+n));
        assert.deepEqual(end.lxx, ["lxx/swete/1Sam/4/21"]);
    }

    if (idIndex.has("mt/wlc/1Sam/5/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/5/" + n);
        assert.match(r("lxx/swete",3).layers.direct.text,/struck them in their buttocks/);
        assert.match(r("mt/wlc",4).layers.direct.text,/body of Dagon/);
        assert.match(r("lxx/swete",4).layers.direct.text,/backbone of Dagon/);
        assert.match(r("lxx/swete",6).layers.direct.text,/mice sprang up/);
        assert.match(r("mt/wlc",10).layers.direct.text,/Ekron/);
        assert.match(r("lxx/swete",10).layers.direct.text,/Askalon/);
        assert.match(r("mt/wlc",12).layers.direct.text,/to the heavens/);
        const g8=r("lxx/swete",8), g12=r("lxx/swete",12);
        assert.ok(g8.source_tokens.some(t=>t.surface.trim()==="B" && t.kind==="punctuation"));
        assert.ok(g12.source_tokens.some(t=>t.surface.trim()==="VI" && t.kind==="punctuation"));
        assert.doesNotMatch(g12.layers.direct.text,/heaven|VI/);
    }

    if (idIndex.has("mt/wlc/1Sam/6/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/6/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/seven months/);
        assert.doesNotMatch(r("lxx/swete",1).layers.direct.text,/seven/);
        assert.match(r("lxx/swete",1).layers.direct.text,/swarmed with mice/);
        assert.match(r("lxx/swete",7).layers.direct.text,/first calves/);
        assert.match(r("mt/wlc",12).layers.direct.text,/lowed/);
        assert.match(r("lxx/swete",12).layers.direct.text,/grew tired/);
        assert.match(r("mt/wlc",19).layers.direct.text,/seventy men, fifty thousand men/);
        assert.match(r("lxx/swete",19).layers.direct.text,/seventy men and thousands of men/);
        assert.ok(r("lxx/swete",21).source_tokens.some(t=>t.surface.trim()==="VII" && t.kind==="punctuation"));
    }

    if (idIndex.has("mt/wlc/1Sam/7/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/7/" + n);
        assert.match(r("mt/wlc",4).layers.direct.text,/Baals and the Ashtaroth/);
        assert.match(r("lxx/swete",4).layers.direct.text,/groves of Astaroth/);
        const g10 = r("lxx/swete",10);
        const fused = g10.source_tokens.find(t=>t.surface==="συνεχύκαὶ");
        assert.deepEqual(fused.components.map(c=>c.surface),["συνεχύ","καὶ"]);
        assert.match(r("mt/wlc",12).layers.direct.text,/Mizpah and Shen/);
        assert.match(r("lxx/swete",12).layers.direct.text,/Stone of the helper/);
        assert.match(r("mt/wlc",14).layers.direct.text,/Ekron and as far as Gath/);
        assert.match(r("lxx/swete",14).layers.direct.text,/Askalon as far as Azob/);
    }

    if (idIndex.has("mt/wlc/1Sam/8/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/8/" + n);
        assert.match(r("mt/wlc",2).layers.direct.text,/was Abijah/);
        assert.doesNotMatch(r("lxx/swete",2).layers.direct.text,/Abijah|ΑΣ1ΛΕmΝ|VIII/);
        assert.ok(r("lxx/swete",2).source_tokens.some(t=>t.surface.trim()==="VIII" && t.kind==="punctuation"));
        assert.match(r("mt/wlc",12).layers.direct.text,/commanders of fifties/);
        assert.match(r("lxx/swete",12).layers.direct.text,/commanders of hundreds/);
        assert.match(r("mt/wlc",16).layers.direct.text,/young men/);
        assert.match(r("lxx/swete",16).layers.direct.text,/herds/);
        assert.match(r("lxx/swete",21).layers.direct.text,/his name was Keis/);
        const end=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/8/22"));
        assert.deepEqual(end.mt,[21,22].map(n=>"mt/wlc/1Sam/8/"+n));
        assert.deepEqual(end.lxx,["lxx/swete/1Sam/8/21"]);
    }

    if (idIndex.has("mt/wlc/1Sam/9/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/9/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/son of Zeror/);
        assert.match(r("lxx/swete",1).layers.direct.text,/Ared, son of Bachei/);
        assert.match(r("mt/wlc",22).layers.direct.text,/about thirty men/);
        assert.match(r("lxx/swete",22).layers.direct.text,/about seventy men/);
        assert.match(r("mt/wlc",25).layers.direct.text,/spoke with Saul on the roof/);
        assert.match(r("lxx/swete",25).layers.direct.text,/spread out bedding for Saoul on the roof/);
        const g27=r("lxx/swete",27);
        assert.match(g27.layers.direct.text,/flask of the oil/);
        assert.ok(g27.source_tokens.some(t=>t.surface.trim()==="X" && t.kind==="punctuation"));
    }

    if (idIndex.has("mt/wlc/1Sam/10/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/10/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/flask of the oil/);
        const g1=r("lxx/swete",1);
        assert.match(g1.layers.direct.text,/^upon his head/);
        assert.ok(g1.source_tokens.some(t=>t.surface.trim()==="X" && t.kind==="punctuation"));
        assert.match(r("mt/wlc",2).layers.direct.text,/Zelzah/);
        assert.match(r("lxx/swete",2).layers.direct.text,/leaping greatly/);
        assert.doesNotMatch(r("mt/wlc",21).layers.direct.text,/by individuals/);
        assert.match(r("lxx/swete",21).layers.direct.text,/by individuals/);
        assert.match(r("mt/wlc",27).layers.direct.text,/as if silent/);
        assert.doesNotMatch(r("lxx/swete",27).layers.direct.text,/silent/);
    }

    if (idIndex.has("mt/wlc/1Sam/11/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/11/" + n);
        assert.match(r("lxx/swete",1).layers.direct.text,/after about a month/);
        assert.doesNotMatch(r("mt/wlc",1).layers.direct.text,/month/);
        assert.match(r("mt/wlc",8).layers.direct.text,/three hundred thousand/);
        assert.match(r("lxx/swete",8).layers.direct.text,/six hundred thousand/);
        const g11=r("lxx/swete",11);
        assert.ok(g11.source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XI"));
        assert.doesNotMatch(g11.source_text,/παρεμβαλεῖ|fTrt/);
        assert.match(g11.source_text,/σαν ἐν αὐτοῖς/);
        assert.match(r("mt/wlc",13).layers.direct.text,/Saul said/);
        assert.match(r("lxx/swete",13).layers.direct.text,/Samouel said/);
        assert.match(r("lxx/swete",15).layers.direct.text,/Samouel anointed Saoul/);
    }

    if (idIndex.has("mt/wlc/1Sam/12/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/12/" + n);
        assert.match(r("mt/wlc",3).layers.direct.text,/shut my eyes/);
        assert.match(r("lxx/swete",3).layers.direct.text,/a sandal/);
        for (const ns of [[7,8],[10,11]]) {
            const span=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/12/"+ns[0]));
            assert.deepEqual(span.mt,ns.map(n=>"mt/wlc/1Sam/12/"+n));
            assert.deepEqual(span.lxx,ns.map(n=>"lxx/swete/1Sam/12/"+n));
        }
        assert.match(r("mt/wlc",11).layers.direct.text,/Jerubbaal and Bedan/);
        assert.match(r("lxx/swete",11).layers.direct.text,/Ieroboam and Barak/);
        assert.match(r("mt/wlc",25).layers.direct.text,/swept away/);
        assert.match(r("lxx/swete",25).layers.direct.text,/will be added/);
    }

    if (idIndex.has("mt/wlc/1Sam/13/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/13/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/a year old/);
        assert.equal(r("lxx/swete",1).layers.direct.text,"");
        assert.equal(r("lxx/swete",1).source_tokens.length,0);
        assert.deepEqual(r("lxx/swete",10).source_tokens.find(t=>t.surface==="συνετεἀναφέρων").components.map(c=>c.surface),["συνετε","ἀναφέρων"]);
        assert.deepEqual(r("lxx/swete",11).source_tokens.find(t=>t.surface==="οἱἀλλόφυλοι").components.map(c=>c.surface),["οἱ","ἀλλόφυλοι"]);
        assert.match(r("mt/wlc",21).layers.direct.text,/a pim/);
        assert.match(r("lxx/swete",21).layers.direct.text,/three shekels/);
        const end=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/13/23"));
        assert.deepEqual(end.mt,[21,22,23].map(n=>"mt/wlc/1Sam/13/"+n));
        assert.deepEqual(end.lxx,["lxx/swete/1Sam/13/21"]);
    }

    if (idIndex.has("mt/wlc/1Sam/14/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/14/" + n);
        assert.match(r("mt/wlc",18).layers.direct.text,/ark of God/);
        assert.match(r("lxx/swete",18).layers.direct.text,/ephoud/);
        assert.match(r("mt/wlc",41).layers.direct.text,/Give wholeness/);
        assert.match(r("lxx/swete",41).layers.direct.text,/give clear signs/);
        assert.match(r("lxx/swete",41).layers.direct.text,/give indeed holiness/);
        assert.match(r("mt/wlc",45).layers.direct.text,/redeemed Jonathan/);
        assert.match(r("lxx/swete",45).layers.direct.text,/prayed for Ionathan/);
        assert.deepEqual(r("lxx/swete",4).source_tokens.find(t=>t.surface==="καὶὄνοματ").components.map(c=>c.surface),["καὶ","ὄνομα","τ"]);
        assert.deepEqual(r("lxx/swete",48).source_tokens.find(t=>t.surface==="ἐπάταξεντὸν").components.map(c=>c.surface),["ἐπάταξεν","τὸν"]);
        const end=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/14/52"));
        assert.deepEqual(end.mt,[51,52].map(n=>"mt/wlc/1Sam/14/"+n));
        assert.deepEqual(end.lxx,["lxx/swete/1Sam/14/51"]);
    }

    if (idIndex.has("mt/wlc/1Sam/15/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/15/" + n);
        assert.match(r("mt/wlc",4).layers.direct.text,/two hundred thousand/);
        assert.match(r("lxx/swete",4).layers.direct.text,/four hundred thousand/);
        assert.match(r("mt/wlc",20).layers.direct.text,/voice of YHWH/);
        assert.match(r("lxx/swete",20).layers.direct.text,/voice of the people/);
        assert.match(r("lxx/swete",22).layers.direct.text,/surpasses a good sacrifice/);
        assert.match(r("mt/wlc",29).layers.direct.text,/enduring glory of Israel/);
        assert.match(r("lxx/swete",29).layers.direct.text,/Israel will be divided into two/);
        assert.match(r("mt/wlc",35).layers.direct.text,/YHWH regretted/);
        assert.doesNotMatch(r("lxx/swete",35).layers.direct.text,/regret/);
        const bridge=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/15/12"));
        assert.deepEqual(bridge.mt,[12,13].map(n=>"mt/wlc/1Sam/15/"+n));
        assert.deepEqual(bridge.lxx,[12,13].map(n=>"lxx/swete/1Sam/15/"+n));
        const repeated=r("lxx/swete",24);
        const conjunctions=repeated.source_tokens.flatMap(t=>t.components).filter(c=>c.surface==="ὅτι");
        assert.equal(conjunctions.length,2);
        const targets=conjunctions.map(c=>repeated.edges.filter(e=>e.target_layer==="direct" && e.source_ids.includes(c.id)).flatMap(e=>e.target_ids));
        assert.ok(targets.every(ids=>ids.length===1));
        assert.notEqual(targets[0][0],targets[1][0]);
    }

    if (idIndex.has("mt/wlc/1Sam/16/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/16/" + n);
        const g5=r("lxx/swete",5);
        assert.ok(g5.source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="B"));
        assert.match(g5.layers.direct.text,/rejoice with me today/);
        assert.match(r("mt/wlc",7).layers.direct.text,/at the eyes/);
        assert.match(r("lxx/swete",7).layers.direct.text,/at the face/);
        assert.doesNotMatch(r("mt/wlc",12).layers.direct.text,/David/);
        assert.match(r("lxx/swete",12).layers.direct.text,/anoint Daueid/);
        assert.match(r("lxx/swete",14).layers.direct.text,/Tyriou/);
        assert.match(r("mt/wlc",20).layers.direct.text,/a donkey loaded with bread/);
        assert.match(r("lxx/swete",20).layers.direct.text,/a gomor of loaves/);
        const g10=r("lxx/swete",10);
        const bits=g10.source_tokens.flatMap(t=>t.components).slice(1,4);
        assert.deepEqual(bits.map(c=>c.surface),["παρῆγ","ἂγ","ἐν"]);
        for (const component of bits) assert.ok(g10.edges.some(e=>e.target_layer==="direct" && e.source_ids.includes(component.id)));
    }

    if (idIndex.has("mt/wlc/1Sam/17/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/17/" + n);
        assert.match(r("mt/wlc",4).layers.direct.text,/six cubits/);
        assert.match(r("lxx/swete",4).layers.direct.text,/four cubits/);
        for (const n of [...Array.from({length:20},(_,i)=>12+i),50,55,56,57,58]) {
            assert.ok(r("mt/wlc",n));
            assert.equal(r("lxx/swete",n),undefined);
            const m=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/17/"+n));
            assert.equal(m.relation,"unmatched");
            assert.deepEqual(m.lxx,[]);
        }
        for (const [a,b] of [[5,6],[40,41]]) {
            const m=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/17/"+a));
            assert.deepEqual(m.mt,[a,b].map(n=>"mt/wlc/1Sam/17/"+n));
            assert.deepEqual(m.lxx,[a,b].map(n=>"lxx/swete/1Sam/17/"+n));
        }
        assert.deepEqual(r("lxx/swete",7).source_tokens.find(t=>t.surface==="καὶἡ").components.map(c=>c.surface),["καὶ","ἡ"]);
        assert.match(r("lxx/swete",43).layers.direct.text,/worse than a dog/);
        assert.doesNotMatch(r("mt/wlc",43).layers.direct.text,/worse than a dog/);
        assert.match(r("lxx/swete",52).layers.direct.text,/gate of Askalon/);
    }

    if (idIndex.has("mt/wlc/1Sam/18/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/18/" + n);
        assert.equal(r("lxx/swete",1).layers.direct.text,"");
        assert.equal(r("lxx/swete",1).source_tokens.length,0);
        for (const n of [2,3,4,5,10,11,17,18,19,30]) {
            assert.ok(r("mt/wlc",n));
            assert.equal(r("lxx/swete",n),undefined);
            const m=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/18/"+n));
            assert.equal(m.relation,"unmatched"); assert.deepEqual(m.lxx,[]);
        }
        assert.match(r("mt/wlc",6).layers.direct.text,/meet Saul the king/);
        assert.match(r("lxx/swete",6).layers.direct.text,/meet Daueid/);
        assert.deepEqual(r("lxx/swete",25).source_tokens.find(t=>t.surface==="εκδικῆτοῦ").components.map(c=>c.surface),["εκδικῆ","τοῦ"]);
        assert.match(r("mt/wlc",27).layers.direct.text,/two hundred men/);
        assert.match(r("lxx/swete",27).layers.direct.text,/a hundred men/);
        const bridge=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/18/28"));
        assert.deepEqual(bridge.mt,["mt/wlc/1Sam/18/28","mt/wlc/1Sam/18/29"]);
        assert.deepEqual(bridge.lxx,["lxx/swete/1Sam/18/28"]);
    }

    if (idIndex.has("mt/wlc/1Sam/19/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/19/" + n);
        for (const [a,b] of [[1,2],[10,11]]) {
            const span=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/19/"+a));
            assert.deepEqual(span.mt,[a,b].map(n=>"mt/wlc/1Sam/19/"+n));
            assert.deepEqual(span.lxx,[a,b].map(n=>"lxx/swete/1Sam/19/"+n));
        }
        assert.match(r("mt/wlc",9).layers.direct.text,/sitting/);
        assert.match(r("lxx/swete",9).layers.direct.text,/sleeping/);
        assert.match(r("mt/wlc",13).layers.direct.text,/teraphim.*woven piece/);
        assert.match(r("lxx/swete",13).layers.direct.text,/cenotaphs.*liver/);
        assert.doesNotMatch(r("lxx/swete",10).layers.direct.text,/wall/);
        const heading=verses.find(v=>v.id.startsWith("lxx/swete/1Sam/19/24") && v.source_text.trim()==="XX");
        assert.ok(heading);
        assert.equal(heading.layers.direct.text,"");
        assert.ok(heading.source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XX"));
    }

    if (idIndex.has("mt/wlc/1Sam/20/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/20/" + n);
        assert.ok(r("lxx/swete",1).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XX"));
        assert.match(r("mt/wlc",5).layers.direct.text,/sit with the king/);
        assert.match(r("lxx/swete",5).layers.direct.text,/will not sit/);
        assert.match(r("mt/wlc",19).layers.direct.text,/stone Ezel/);
        assert.match(r("lxx/swete",19).layers.direct.text,/Ergab/);
        assert.deepEqual(r("lxx/swete",25).source_tokens.find(t=>t.surface==="ἐπὶτὴν").components.map(c=>c.surface),["ἐπὶ","τὴν"]);
        assert.match(r("lxx/swete",42).layers.direct.text,/a witness/);
        const ending=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/20/42"));
        assert.deepEqual(ending.lxx,[42,43].map(n=>"lxx/swete/1Sam/20/"+n));
    }

    if (idIndex.has("mt/wlc/1Sam/21/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/21/" + n);
        const first=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/21/1"));
        assert.equal(first.relation,"unmatched");
        assert.deepEqual(first.lxx,[]);
        assert.match(first.provenance,/20:43/);
        for (let n=2; n<=16; n++) {
            const row=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/21/"+n));
            assert.deepEqual(row.lxx,["lxx/swete/1Sam/21/"+(n-1)]);
        }
        assert.match(r("mt/wlc",2).layers.direct.text,/Nob.*Ahimelech/);
        assert.match(r("lxx/swete",1).layers.direct.text,/Noma.*Abimelech/);
        assert.match(r("mt/wlc",8).layers.direct.text,/Doeg the Edomite/);
        assert.match(r("lxx/swete",7).layers.direct.text,/Doek the Syrian.*mules/);
        assert.match(r("lxx/swete",13).layers.direct.text,/drumming/);
    }

    if (idIndex.has("mt/wlc/1Sam/22/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/22/" + n);
        assert.match(r("mt/wlc",5).layers.direct.text,/forest of Hereth/);
        assert.match(r("lxx/swete",5).layers.direct.text,/city of Sareik/);
        assert.match(r("mt/wlc",9).layers.direct.text,/Edomite.*servants/);
        assert.match(r("lxx/swete",9).layers.direct.text,/Syrian.*mules/);
        assert.match(r("mt/wlc",20).layers.direct.text,/son of Ahitub/);
        assert.doesNotMatch(r("lxx/swete",20).layers.direct.text,/Achitob|Ahitub/);
        assert.match(r("lxx/swete",23).layers.direct.text,/foreigners are fighting/);
        assert.ok(r("lxx/swete",23).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XXIII"));
    }

    if (idIndex.has("mt/wlc/1Sam/23/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/23/" + n);
        assert.ok(r("lxx/swete",1).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XXIII"));
        assert.match(r("lxx/swete",1).layers.direct.text,/plundering and trampling/);
        assert.match(r("mt/wlc",13).layers.direct.text,/about six hundred/);
        assert.match(r("lxx/swete",13).layers.direct.text,/about four hundred/);
        assert.match(r("lxx/swete",12).layers.direct.text,/He will be shut in/);
        for (const n of [11,17]) {
            const row=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/23/"+n));
            assert.deepEqual(row.mt,[n,n+1].map(k=>"mt/wlc/1Sam/23/"+k));
            assert.deepEqual(row.lxx,[n,n+1].map(k=>"lxx/swete/1Sam/23/"+k));
        }
        assert.match(r("mt/wlc",28).layers.direct.text,/Rock of Divisions/);
        assert.match(r("lxx/swete",28).layers.direct.text,/Divided Rock/);
    }

    if (idIndex.has("mt/wlc/1Sam/24/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/24/" + n);
        assert.ok(r("lxx/swete",2).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="B"));
        assert.match(r("mt/wlc",4).layers.direct.text,/cover his feet/);
        assert.match(r("lxx/swete",4).layers.direct.text,/prepare himself/);
        assert.match(r("mt/wlc",5).layers.direct.text,/your enemy/);
        assert.doesNotMatch(r("lxx/swete",5).layers.direct.text,/enemy/);
        assert.match(r("mt/wlc",14).layers.direct.text,/Wickedness comes forth/);
        assert.doesNotMatch(r("lxx/swete",14).layers.direct.text,/wickedness/i);
        assert.match(r("lxx/swete",23).layers.direct.text,/narrow place Messara/);
    }

    if (idIndex.has("mt/wlc/1Sam/25/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/25/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/wilderness of Paran/);
        assert.match(r("lxx/swete",1).layers.direct.text,/wilderness of Maan/);
        assert.match(r("mt/wlc",3).layers.direct.text,/Calebite/);
        assert.match(r("lxx/swete",3).layers.direct.text,/doglike/);
        assert.match(r("mt/wlc",7).layers.direct.text,/nothing was missing/);
        assert.match(r("mt/wlc",21).layers.direct.text,/nothing was missing/);
        assert.match(r("mt/wlc",18).layers.direct.text,/one hundred raisin cakes/);
        assert.match(r("lxx/swete",18).layers.direct.text,/one gomer of raisins/);
        assert.ok(r("lxx/swete",28).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="V"));
        assert.doesNotMatch(r("lxx/swete",28).layers.direct.text,/transgression/);
        const row=correspondence.find(x=>x.mt.includes("mt/wlc/1Sam/25/43"));
        assert.deepEqual(row.mt,["mt/wlc/1Sam/25/43","mt/wlc/1Sam/25/44"]);
        assert.deepEqual(row.lxx,["lxx/swete/1Sam/25/43"]);
    }

    if (idIndex.has("mt/wlc/1Sam/26/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/26/" + n);
        assert.match(r("lxx/swete",1).layers.direct.text,/Chelmath/);
        assert.match(r("lxx/swete",3).layers.direct.text,/Echela/);
        assert.match(r("mt/wlc",5).layers.direct.text,/encampment circle/);
        assert.match(r("lxx/swete",5).layers.direct.text,/carriage/);
        assert.match(r("mt/wlc",16).layers.direct.text,/did not guard/);
        assert.match(r("lxx/swete",16).layers.direct.text,/you who guard/);
        assert.match(r("mt/wlc",20).layers.direct.text,/one flea.*partridge/);
        assert.match(r("lxx/swete",20).layers.direct.text,/my life.*night raven/);
        assert.equal((r("lxx/swete",24).layers.direct.text.match(/my life be made great/g)||[]).length,2);
    }

    if (idIndex.has("mt/wlc/1Sam/27/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/27/" + n);
        assert.match(r("mt/wlc",2).layers.direct.text,/six hundred.*Maoch/);
        assert.match(r("lxx/swete",2).layers.direct.text,/four hundred.*Ammach/);
        assert.match(r("mt/wlc",6).layers.direct.text,/kings of Judah/);
        assert.match(r("lxx/swete",6).layers.direct.text,/king of Joudaia/);
        assert.match(r("mt/wlc",7).layers.direct.text,/days and four months/);
        assert.match(r("lxx/swete",7).layers.direct.text,/was four months/);
        assert.match(r("mt/wlc",8).layers.direct.text,/Girzites/);
        assert.doesNotMatch(r("lxx/swete",8).layers.direct.text,/Girzites/);
        assert.match(r("lxx/swete",11).layers.direct.text,/I did not preserve alive/);
    }

    if (idIndex.has("mt/wlc/1Sam/28/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/28/" + n);
        assert.match(r("mt/wlc",8).source_text,/קסומי/);
        assert.doesNotMatch(r("mt/wlc",8).source_text,/Yathir/);
        assert.match(r("mt/wlc",6).layers.direct.text,/Urim/);
        assert.match(r("lxx/swete",6).layers.direct.text,/clear signs/);
        const gr=r("lxx/swete",6);
        const dreams=gr.layers.direct.tokens.find(t=>t.surface==="dreams");
        const linked=new Set(gr.edges.filter(e=>e.target_layer==="direct"&&e.target_ids.includes(dreams.id)).flatMap(e=>e.source_ids));
        for(const word of ["ἐνυων","πνίοις"]){
            assert.ok(gr.source_tokens.find(t=>t.surface===word).components.some(c=>linked.has(c.id)));
        }
        assert.match(r("mt/wlc",14).layers.direct.text,/old man/);
        assert.match(r("lxx/swete",14).layers.direct.text,/upright man/);
        assert.match(r("mt/wlc",16).layers.direct.text,/your enemy/);
        assert.match(r("lxx/swete",16).layers.direct.text,/with your neighbor/);
        assert.match(r("mt/wlc",19).layers.direct.text,/with me/);
        assert.match(r("lxx/swete",19).layers.direct.text,/with you will fall/);
    }

    if (idIndex.has("mt/wlc/1Sam/29/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/29/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/spring.*Jezreel/);
        assert.match(r("lxx/swete",1).layers.direct.text,/Aeddon.*Israel/);
        assert.match(r("mt/wlc",6).layers.direct.text,/not good in the eyes of the lords/);
        assert.match(r("lxx/swete",6).layers.direct.text,/you are good in the eyes of the satraps/);
        assert.match(r("mt/wlc",9).layers.direct.text,/messenger of God/);
        assert.doesNotMatch(r("lxx/swete",9).layers.direct.text,/messenger of God/);
        assert.match(r("mt/wlc",11).layers.direct.text,/went up to Jezreel/);
        assert.match(r("lxx/swete",11).layers.direct.text,/to fight against Israel/);
    }

    if (idIndex.has("mt/wlc/1Sam/30/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/30/" + n);
        assert.match(r("mt/wlc",1).layers.direct.text,/came to Ziklag/);
        assert.match(r("lxx/swete",1).layers.direct.text,/Keeila.*Sekelak/);
        assert.match(r("mt/wlc",9).layers.direct.text,/six hundred/);
        assert.match(r("lxx/swete",9).layers.direct.text,/four hundred/);
        assert.match(r("mt/wlc",12).layers.direct.text,/two raisin cakes/);
        assert.doesNotMatch(r("lxx/swete",12).layers.direct.text,/raisin cakes/);
        assert.match(r("mt/wlc",21).layers.direct.text,/Besor/);
        assert.match(r("lxx/swete",21).layers.direct.text,/Beana/);
        assert.match(r("mt/wlc",27).layers.direct.text,/Beth El/);
        assert.match(r("lxx/swete",27).layers.direct.text,/Baithsour/);
    }

    if (idIndex.has("mt/wlc/1Sam/31/1")) {
        const r = (ed,n) => idIndex.get(ed + "/1Sam/31/" + n);
        assert.match(r("mt/wlc",2).layers.direct.text,/Abinadab/);
        assert.match(r("lxx/swete",2).layers.direct.text,/Ionadab/);
        assert.match(r("mt/wlc",6).layers.direct.text,/all his men/);
        assert.doesNotMatch(r("lxx/swete",6).layers.direct.text,/all his men/);
        const fused=r("lxx/swete",8).source_tokens.find(t=>t.surface==="ἐπαύριον,ἔρχονται");
        assert.deepEqual(fused.components.map(c=>c.surface),["ἐπαύριον,","ἔρχονται"]);
        assert.match(r("mt/wlc",13).layers.direct.text,/tamarisk/);
        assert.match(r("lxx/swete",13).layers.direct.text,/field.*Sekelak two days/);
    }

    if (idIndex.has("mt/wlc/2Sam/1/1")) {
        const r = (ed,n) => idIndex.get(ed + "/2Sam/1/" + n);
        assert.ok(r("lxx/swete",1).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="Β."));
        assert.match(r("mt/wlc",12).layers.direct.text,/people of YHWH/);
        assert.match(r("lxx/swete",12).layers.direct.text,/people of Jouda/);
        assert.match(r("mt/wlc",18).layers.direct.text,/the bow/);
        assert.doesNotMatch(r("lxx/swete",18).layers.direct.text,/the bow/);
        assert.deepEqual(r("lxx/swete",19).source_tokens.find(t=>t.surface==="τῶντιθνηκότων").components.map(c=>c.surface),["τῶν","τιθνηκότων"]);
        assert.deepEqual(r("lxx/swete",23).source_tokens.find(t=>t.surface==="θανάτωοὕτων").components.map(c=>c.surface),["θανάτω","οὕτων"]);
        assert.match(r("lxx/swete",24).layers.direct.text,/weep, weep/);
    }

    if (idIndex.has("mt/wlc/2Sam/2/1")) {
        const r = (ed,n) => idIndex.get(ed + "/2Sam/2/" + n);
        const p4=correspondence.find(x=>x.mt.includes("mt/wlc/2Sam/2/4"));
        assert.deepEqual(p4.lxx,["lxx/swete/2Sam/2/4/p1","lxx/swete/2Sam/2/4/p2"]);
        assert.match(r("lxx/swete","4/p1").layers.direct.text,/reign over the house/);
        assert.match(r("lxx/swete","4/p2").layers.direct.text,/buried Saoul/);
        assert.deepEqual(r("lxx/swete",7).source_tokens.find(t=>t.surface==="κραταιουαἱ").components.map(c=>c.surface),["κραταιου","αἱ"]);
        assert.deepEqual(r("lxx/swete",14).source_tokens.find(t=>t.surface==="παιξάἡμῶν").components.map(c=>c.surface),["παιξά","ἡμῶν"]);
        assert.match(r("mt/wlc",16).layers.direct.text,/Field of the flints/);
        assert.match(r("lxx/swete",16).layers.direct.text,/Portion of the plotters/);
        assert.match(r("lxx/swete",32).layers.direct.text,/for a long time between/);
        assert.ok(r("lxx/swete",32).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="III"));
    }

    if (idIndex.has("mt/wlc/2Sam/3/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/3/"+n);
        for (const [n,marker] of [[1,"III"],[39,"IV"]])
            assert.ok(r("lxx/swete",n).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()===marker));
        assert.deepEqual(r("lxx/swete",32).source_tokens.find(t=>t.surface==="ὁλαὸς").components.map(c=>c.surface),["ὁ","λαὸς"]);
        assert.deepEqual(r("lxx/swete",33).source_tokens.find(t=>t.surface==="Ναβὰλἀποθανεῖται").components.map(c=>c.surface),["Ναβὰλ","ἀποθανεῖται"]);
        assert.match(r("mt/wlc",33).layers.direct.text,/fool/);
        assert.match(r("lxx/swete",33).layers.direct.text,/Nabal/);
        assert.match(r("mt/wlc",39).layers.direct.text,/repay/);
        assert.doesNotMatch(r("lxx/swete",39).layers.direct.text,/repay/);
    }

    if (idIndex.has("mt/wlc/2Sam/4/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/4/"+n);
        assert.ok(r("lxx/swete",1).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="IV"));
        assert.match(r("lxx/swete",1).layers.direct.text,/Memphibosthe/);
        assert.doesNotMatch(r("mt/wlc",1).layers.direct.text,/Memphibosheth/);
        assert.match(r("lxx/swete",6).layers.direct.text,/doorwoman/);
        assert.match(r("mt/wlc",6).layers.direct.text,/taking wheat/);
        const v=r("lxx/swete",7), bed=v.layers.direct.tokens.find(t=>t.surface==="bed");
        assert.ok(bed);
        assert.deepEqual(v.edges.filter(e=>e.target_layer==="direct" && e.target_ids.includes(bed.id)).map(e=>[e.relation,e.source_ids]),[["supplied",[]]]);
        assert.match(r("lxx/swete",12).layers.direct.text,/spring/);
        assert.match(r("mt/wlc",12).layers.direct.text,/pool/);
    }

    if (idIndex.has("mt/wlc/2Sam/5/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/5/"+n);
        for (const [n,ids] of [[2,["10YiJ","10C33","102Z4"]],[8,["10cvb"]],[24,["10ayp"]]]) {
            const readings=r("mt/wlc",n).readings;
            assert.deepEqual(readings.map(x=>x.qere.upstream_id),ids);
            assert.ok(readings.every(x=>x.display==="ketiv" && x.ketiv.upstream_id!==x.qere.upstream_id));
        }
        assert.match(r("mt/wlc",8).layers.direct.text,/water shaft/);
        assert.match(r("lxx/swete",8).layers.direct.text,/dagger/);
        const v=r("lxx/swete",11);
        const parts=v.source_tokens.filter(t=>["τέ","κτονας"].includes(t.surface)).flatMap(t=>t.components.map(c=>c.id));
        assert.equal(parts.length,2);
        const word=v.layers.direct.tokens.filter(t=>t.surface==="craftsmen").at(-1);
        assert.ok(v.edges.some(e=>e.target_layer==="direct" && e.target_ids.includes(word.id) && parts.every(id=>e.source_ids.includes(id))));
        assert.match(r("lxx/swete",16).layers.direct.text,/Naphek.*Ianatha.*Eleiphaath/);
        assert.match(r("mt/wlc",25).layers.direct.text,/Geba.*Gezer/);
        assert.match(r("lxx/swete",25).layers.direct.text,/Gabaon.*Gazera/);
    }

    if (idIndex.has("mt/wlc/2Sam/6/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/6/"+n);
        assert.match(r("mt/wlc",1).layers.direct.text,/thirty thousand/);
        assert.match(r("lxx/swete",1).layers.direct.text,/about seventy thousand/);
        assert.match(r("lxx/swete",9).layers.direct.text,/ark of Tyre/);
        assert.match(r("mt/wlc",13).layers.direct.text,/six steps/);
        assert.match(r("lxx/swete",13).layers.direct.text,/seven bands of dancers/);
        const v=r("lxx/swete",15), ark=v.layers.direct.tokens.find(t=>t.surface==="ark");
        assert.ok(ark);
        assert.deepEqual(v.edges.filter(e=>e.target_layer==="direct" && e.target_ids.includes(ark.id)).map(e=>[e.relation,e.source_ids]),[["supplied",[]]]);
        assert.match(r("mt/wlc",22).layers.direct.text,/in my eyes/);
        assert.match(r("lxx/swete",22).layers.direct.text,/in your eyes/);
    }

    if (idIndex.has("mt/wlc/2Sam/7/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/7/"+n);
        assert.match(r("mt/wlc",11).layers.direct.text,/Yahweh will make for you a house/);
        assert.match(r("lxx/swete",11).layers.direct.text,/you will build a house for him/);
        assert.match(r("mt/wlc",19).layers.direct.text,/instruction for humanity/);
        assert.match(r("lxx/swete",26).layers.direct.text,/^May your name be magnified forever/);
        const v=r("lxx/swete",28);
        for (const [surface,components] of [["νῦν,κύριέ",["νῦν,","κύριέ"]],["ὁθεός",["ὁ","θεός"]]])
            assert.deepEqual(v.source_tokens.find(t=>t.surface===surface).components.map(c=>c.surface),components);
    }

    if (idIndex.has("mt/wlc/2Sam/8/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/8/"+n);
        assert.match(r("mt/wlc",2).layers.direct.text,/one full length/);
        assert.match(r("lxx/swete",2).layers.direct.text,/two cord lengths.*two cord lengths/);
        assert.match(r("mt/wlc",4).layers.direct.text,/a thousand and seven hundred horsemen/);
        assert.match(r("lxx/swete",4).layers.direct.text,/a thousand chariots and seven thousand horsemen/);
        assert.match(r("lxx/swete",7).layers.direct.text,/Sousakeim/);
        assert.match(r("lxx/swete",8).layers.direct.text,/bronze sea/);
        const fused=r("lxx/swete",13).source_tokens.find(t=>t.surface==="ὀκτὼκαὶ");
        assert.deepEqual(fused.components.map(c=>c.surface),["ὀκτὼ","καὶ"]);
        assert.match(r("mt/wlc",18).layers.direct.text,/priests/);
        assert.match(r("lxx/swete",18).layers.direct.text,/court chiefs/);
    }

    if (idIndex.has("mt/wlc/2Sam/9/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/9/"+n);
        for (const [n,surface,components] of [[1,"μετ’αὐτοῦ",["μετ’","αὐτοῦ"]],[2,"Σειβά;καὶ",["Σειβά;","καὶ"]]])
            assert.deepEqual(r("lxx/swete",n).source_tokens.find(t=>t.surface===surface).components.map(c=>c.surface),components);
        assert.match(r("lxx/swete",4).layers.direct.text,/Amaer/);
        assert.match(r("lxx/swete",5).layers.direct.text,/Ameiel/);
        assert.match(r("mt/wlc",11).layers.direct.text,/at my table/);
        assert.match(r("lxx/swete",11).layers.direct.text,/at the table of Daueid/);
        assert.equal(r("lxx/swete",11).layers.direct.text.match(/Seiba/g).length,2);
        assert.match(r("lxx/swete",12).layers.direct.text,/servants of the[…]/);
    }

    if (idIndex.has("mt/wlc/2Sam/10/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/10/"+n);
        const v=r("mt/wlc",9);
        assert.deepEqual(v.readings.map(r=>[r.display,r.ketiv.upstream_id,r.qere.upstream_id]),[["ketiv","10GXL","10KEX"]]);
        assert.match(r("mt/wlc",4).layers.direct.text,/half of their beards/);
        assert.match(r("lxx/swete",4).layers.direct.text,/shaved their beards/);
        assert.match(r("mt/wlc",6).layers.direct.text,/Maacah/);
        assert.match(r("lxx/swete",6).layers.direct.text,/Amalek/);
        assert.equal(r("lxx/swete",3).source_tokens.filter(t=>t.surface==="ἀλλ’ὅπως" && t.components.length===2).length,2);
        assert.match(r("mt/wlc",19).layers.direct.text,/made peace/);
        assert.match(r("lxx/swete",19).layers.direct.text,/defected/);
    }

    if (idIndex.has("mt/wlc/2Sam/11/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/11/"+n);
        assert.match(r("mt/wlc",1).layers.literal.text,/messengers/);
        assert.match(r("mt/wlc",1).layers.direct.text,/kings/);
        assert.deepEqual(r("mt/wlc",24).readings.map(r=>r.qere.upstream_id),["109RY","10aqQ"]);
        assert.match(r("mt/wlc",21).layers.direct.text,/Jerubbesheth/);
        assert.match(r("lxx/swete",21).layers.direct.text,/Ieroboam.*Ner/);
        assert.match(r("lxx/swete",22).layers.direct.text,/became angry at Ioab.*Who struck Abeimelech/);
        const v=r("lxx/swete",22);
        for (const [surface,parts] of [["τείχους;τίς",["τείχους;","τίς"]],["θαμασί;ἵνα",["θαμασί;","ἵνα"]]])
            assert.deepEqual(v.source_tokens.find(t=>t.surface===surface).components.map(c=>c.surface),parts);
        const last=r("lxx/swete",27);
        assert.ok(last.source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XII"));
        assert.match(last.layers.direct.text,/the Lord sent Nathan the prophet to[…]/);
    }

    if (idIndex.has("mt/wlc/2Sam/12/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/12/"+n);
        assert.ok(r("lxx/swete",1).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XII"));
        assert.match(r("lxx/swete",1).layers.direct.text,/^Daueid\./);
        assert.match(r("mt/wlc",6).layers.direct.text,/fourfold/);
        assert.match(r("lxx/swete",6).layers.direct.text,/sevenfold/);
        for (const [n,id] of [[9,"10ttW"],[20,"10rXs"],[22,"10cdx"],[24,"10Yoz"],[31,"10NgL"]]) {
            const [variant]=r("mt/wlc",n).readings;
            assert.equal(variant.display,"ketiv");
            assert.equal(variant.qere.upstream_id,id);
        }
        assert.match(r("mt/wlc",14).layers.direct.text,/despised.*enemies/);
        assert.match(r("lxx/swete",14).layers.direct.text,/provoked.*enemies/);
        assert.match(r("lxx/swete",30).layers.direct.text,/Melchol/);
    }

    if (idIndex.has("mt/wlc/2Sam/13/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/13/"+n);
        const g=r("lxx/swete",2);
        const sister=g.layers.direct.tokens.find(t=>t.surface==="sister");
        const ids=g.source_tokens.filter(t=>["ἀδε","λφὴν"].includes(t.surface)).flatMap(t=>t.components.map(c=>c.id));
        assert.equal(ids.length,2);
        assert.ok(g.edges.some(e=>e.target_layer==="direct" && e.target_ids.includes(sister.id) && ids.every(id=>e.source_ids.includes(id))));
        assert.match(r("lxx/swete",21).layers.direct.text,/firstborn/);
        assert.doesNotMatch(r("mt/wlc",21).layers.direct.text,/firstborn/);
        assert.match(r("lxx/swete",34).layers.direct.text,/Oronen/);
        assert.deepEqual(r("mt/wlc",37).readings.map(x=>x.qere.upstream_id),["109ZJ"]);
        assert.match(r("mt/wlc",39).layers.direct.text,/longed/);
        assert.match(r("lxx/swete",39).layers.direct.text,/ceased/);
    }

    if (idIndex.has("mt/wlc/2Sam/14/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/14/"+n);
        for (const [n,id] of [[7,"10mps"],[11,"10RKz"],[22,"10pWC"],[30,"10E6M"]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>[x.display,x.qere.upstream_id]),[["ketiv",id]]);
        assert.match(r("mt/wlc",14).layers.direct.text,/God does not take away life/);
        assert.match(r("lxx/swete",14).layers.direct.text,/God will take life/);
        assert.match(r("mt/wlc",17).layers.direct.text,/be for rest/);
        assert.match(r("lxx/swete",17).layers.direct.text,/be for sacrifices/);
        assert.match(r("mt/wlc",28).layers.direct.text,/two full years/);
        assert.match(r("lxx/swete",28).layers.direct.text,/two days/);
        assert.match(r("lxx/swete",30).layers.direct.text,/having torn their garments/);
    }

    if (idIndex.has("mt/wlc/2Sam/15/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/15/"+n);
        for (const [n,id] of [[8,"10poz"],[20,"10NXX"],[28,"10cj2"]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>[x.display,x.qere.upstream_id]),[["ketiv",id]]);
        assert.match(r("lxx/swete",18).layers.direct.text,/olive tree.*six hundred men.*six hundred men/);
        assert.doesNotMatch(r("mt/wlc",18).layers.direct.text,/olive tree/);
        assert.match(r("lxx/swete",20).layers.direct.text,/the Lord will show you mercy and truth/);
        assert.match(r("lxx/swete",24).layers.direct.text,/from Baithar/);
        assert.deepEqual(r("lxx/swete",8).source_tokens.find(t=>t.surface==="τῷοἰκεῖν").components.map(c=>c.surface),["τῷ","οἰκεῖν"]);
        assert.ok(r("lxx/swete",37).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()==="XVI"));
    }

    if (idIndex.has("mt/wlc/2Sam/16/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/16/"+n);
        for (const [n,label] of [[1,"XVI"],[23,"XVII"]])
            assert.ok(r("lxx/swete",n).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()===label));
        assert.deepEqual(r("mt/wlc",10).readings.map(x=>x.qere.upstream_id),["10Qq5","10Cyg"]);
        assert.deepEqual(r("mt/wlc",18).readings.map(x=>x.qere.upstream_id),["10yrN"]);
        assert.match(r("mt/wlc",1).layers.direct.text,/summer fruit/);
        assert.match(r("lxx/swete",1).layers.direct.text,/dates/);
        assert.match(r("mt/wlc",12).layers.direct.text,/my iniquity/);
        assert.match(r("lxx/swete",12).layers.direct.text,/my humiliation/);
        assert.equal(r("mt/wlc",16).layers.direct.text.match(/Long live/g)?.length,2);
        assert.equal(r("lxx/swete",16).layers.direct.text.match(/Long live/g)?.length,1);
        for (const [n,surface] of [[18,"μετ’αὐτοῦ"],[21,"οἶκον,λ"],[22,"κατ’ὀφθαλμοὺς"]])
            assert.equal(r("lxx/swete",n).source_tokens.find(t=>t.surface===surface).components.map(c=>c.surface).join(""),surface);
    }

    if (idIndex.has("mt/wlc/2Sam/17/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/17/"+n);
        assert.deepEqual(r("mt/wlc",12).readings.map(x=>[x.display,x.qere.upstream_id]),[["ketiv","10DE1"]]);
        for (const [n,mark] of [[1,"XVII"],[25,"β"]])
            assert.ok(r("lxx/swete",n).source_tokens.some(t=>t.kind==="punctuation" && t.surface.trim()===mark));
        assert.match(r("mt/wlc",2).layers.direct.text,/terrify him/);
        assert.doesNotMatch(r("lxx/swete",2).layers.direct.text,/terrify|strike/);
        assert.match(r("lxx/swete",3).layers.direct.text,/bride returns to her husband/);
        assert.doesNotMatch(r("mt/wlc",3).layers.direct.text,/bride/);
        assert.match(r("lxx/swete",8).layers.direct.text,/fierce sow in the plain/);
        assert.match(r("mt/wlc",20).layers.direct.text,/course of the water/);
        assert.match(r("lxx/swete",20).layers.direct.text,/a little of the water/);
        assert.match(r("mt/wlc",25).layers.direct.text,/sister of Zeruiah/);
        assert.match(r("lxx/swete",25).layers.direct.text,/brother of Sarouia/);
        assert.match(r("lxx/swete",28).layers.direct.text,/ten beds.*ten cauldrons/);
        for (const [n,surface] of [[2,"ἐπ’αὐτόν"],[2,"τὸνλ"],[8,"σφόδρακαὶ"],[17,"ἐντῇ"],[18,"Ἀβεσσαλώμ»καὶ"]]) {
            const c=r("lxx/swete",n).source_tokens.find(t=>t.surface===surface).components;
            assert.equal(c.length,2);
            assert.equal(c.map(x=>x.surface).join(""),surface);
        }
    }

    if (idIndex.has("mt/wlc/2Sam/18/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/18/"+n);
        for (const [n,id] of [[3,"10FQw"],[8,"10YV4"],[12,"10uD3"],[13,"10NhT"],[17,"10S4c"],[18,"10zkp"],[20,"10HX9"]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>[x.display,x.qere.upstream_id]),[["ketiv",id]]);
        assert.match(r("mt/wlc",6).layers.direct.text,/into the field/);
        assert.match(r("lxx/swete",6).layers.direct.text,/into the forest/);
        assert.match(r("mt/wlc",9).layers.direct.text,/great terebinth/);
        assert.match(r("lxx/swete",9).layers.direct.text,/great oak/);
        assert.match(r("mt/wlc",14).layers.direct.text,/three staffs.*he thrust/);
        assert.match(r("lxx/swete",14).layers.direct.text,/three darts.*they thrust/);
        assert.match(r("mt/wlc",21).layers.direct.text,/Cushite/);
        assert.match(r("lxx/swete",21).layers.direct.text,/Chousei/);
        assert.match(r("mt/wlc",26).layers.direct.text,/gatekeeper/);
        assert.match(r("lxx/swete",26).layers.direct.text,/toward the gate/);
        assert.deepEqual(r("lxx/swete",31).source_tokens.find(t=>t.surface==="χειρὸςν").components.map(c=>c.surface),["χειρὸς","ν"]);
    }

    if (idIndex.has("mt/wlc/2Sam/19/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/19/"+n);
        const start=correspondence.find(x=>x.mapping_id==="2sam-19-1");
        const last=correspondence.find(x=>x.mapping_id==="2sam-19-43");
        assert.deepEqual(start.lxx,["lxx/swete/2Sam/18/33"]);
        assert.deepEqual(last.mt,["mt/wlc/2Sam/19/43","mt/wlc/2Sam/19/44"]);
        assert.deepEqual(last.lxx,["lxx/swete/2Sam/19/42"]);
        assert.equal(last.relation,"span");
        for (const [n,id] of [[7,"10FK5"],[19,"10CSF"],[32,"10Gd9"],[41,"10JTf"]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>[x.display,x.qere.upstream_id]),[["ketiv",id]]);
        assert.match(r("lxx/swete",24).layers.direct.text,/grandson.*nails/);
        assert.match(r("mt/wlc",25).layers.direct.text,/son of Saul/);
        assert.doesNotMatch(r("mt/wlc",25).layers.direct.text,/nails/);
        assert.match(r("lxx/swete",42).layers.direct.text,/firstborn/);
        assert.doesNotMatch(r("mt/wlc",44).layers.direct.text,/firstborn/);
        for (const mark of [";43","XX"])
            assert.ok(r("lxx/swete",42).source_tokens.some(x=>x.kind==="punctuation" && x.surface.trim()===mark));
        assert.deepEqual(r("lxx/swete",41).source_tokens.find(x=>x.surface==="μετ’αὐτοῦ").components.map(x=>x.surface),["μετ’","αὐτοῦ"]);
    }

    if (idIndex.has("mt/wlc/2Sam/20/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/20/"+n);
        for (const [n,id] of [[5,"10qhb"],[8,"10bus"],[14,"10n34"],[23,"10N2F"],[25,"10buz"]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>[x.display,x.qere.upstream_id]),[["ketiv",id]]);
        assert.ok(r("lxx/swete",1).source_tokens.some(x=>x.kind==="punctuation" && x.surface.trim()==="XX"));
        assert.deepEqual(r("lxx/swete",1).source_tokens.find(t=>t.surface==="Ἰεσσαί.ἀνὴρ").components.map(c=>c.surface),["Ἰεσσαί.","ἀνὴρ"]);
        assert.equal(r("lxx/swete",4).layers.direct.text.match(/Summon/g)?.length,2);
        assert.match(r("lxx/swete",18).layers.direct.text,/Abel and in Lan/);
        assert.doesNotMatch(r("mt/wlc",18).layers.direct.text,/Lan/);
        assert.match(r("lxx/swete",22).layers.direct.text,/she took off.*she removed/);
        assert.match(r("lxx/swete",23).layers.direct.text,/Banaias.*Acheilouth/);
        assert.match(r("mt/wlc",23).layers.direct.text,/Benaiah.*Jehoiada/);
    }

    if (idIndex.has("mt/wlc/2Sam/21/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/21/"+n);
        for (const [n,ids] of [[4,["10njs"]],[6,["10YGC"]],[9,["10o59","10ZbA","10zBH"]],[16,["1079S"]],[20,["10FaA"]],[21,["103y6"]]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>x.qere.upstream_id),ids);
        assert.deepEqual(r("mt/wlc",12).readings.map(x=>[x.ketiv.upstream_id,x.qere.upstream_id]),[["104P3","102PP"],["10nn6","10gnL"],["10srQ","10u2Q"]]);
        assert.match(r("mt/wlc",6).layers.direct.text,/Gibeah of Saul/);
        assert.match(r("lxx/swete",6).layers.direct.text,/Gabaon of Saoul/);
        assert.match(r("lxx/swete",11).layers.direct.text,/Dan, the son of Ioa/);
        assert.doesNotMatch(r("mt/wlc",11).layers.direct.text,/Dan/);
        assert.match(r("mt/wlc",14).layers.direct.text,/in Zela/);
        assert.match(r("lxx/swete",14).layers.direct.text,/at the side/);
        assert.match(r("mt/wlc",19).layers.direct.text,/struck Goliath the Gittite/);
        assert.match(r("lxx/swete",19).layers.direct.text,/struck Godolias the Chettaian/);
    }

    if (idIndex.has("mt/wlc/2Sam/22/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Sam/22/"+n);
        for (const [n,id] of [[8,"10acR"],[15,"10DVe"],[23,"10K9C"],[33,"109MF"],[34,"10LH8"],[51,"10BX2"]])
            assert.deepEqual(r("mt/wlc",n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(r("mt/wlc",6).layers.direct.text,/cords of Sheol/);
        assert.match(r("lxx/swete",6).layers.direct.text,/pangs of death/);
        assert.match(r("mt/wlc",9).layers.direct.text,/nostrils/);
        assert.match(r("lxx/swete",9).layers.direct.text,/anger/);
        assert.match(r("mt/wlc",15).layers.direct.text,/sent arrows/);
        assert.match(r("lxx/swete",15).layers.direct.text,/Most High gave his voice/);
        assert.doesNotMatch(r("lxx/swete",15).layers.direct.text,/arrows/);
        assert.match(r("mt/wlc",32).layers.direct.text,/rock/);
        assert.match(r("lxx/swete",32).layers.direct.text,/creator/);
        assert.match(r("lxx/swete",36).layers.direct.text,/your obedience/);
    }

    if (idIndex.has("mt/wlc/2Sam/23/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/2Sam/23/"+no);
        const pair=n=>correspondence.find(x=>x.mapping_id==="2sam-23-"+n);
        assert.deepEqual(pair(5).lxx,["lxx/swete/2Sam/23/5/p1","lxx/swete/2Sam/23/5/p2"]);
        assert.deepEqual(pair(30).lxx,["lxx/swete/2Sam/23/30a"]);
        assert.deepEqual(pair(31).lxx,["lxx/swete/2Sam/23/31","lxx/swete/2Sam/23/31a"]);
        for (const [no,ids] of [[8,["10PsY","10koV"]],[9,["10BuR","10J1k","10J7S"]],[13,["10saZ"]],[18,["10aPi"]],[20,["10KNk","10zyS"]],[21,["10ycr"]],[35,["10Rhi"]],[37,["10Ucz"]]])
            assert.deepEqual(r("mt/wlc",no).readings.map(x=>x.qere.upstream_id),ids);
        assert.deepEqual(r("lxx/swete",9).source_tokens.find(t=>t.surface==="μετ’αὐτὸν").components.map(c=>c.surface),["μετ’","αὐτὸν"]);
        assert.match(r("lxx/swete",13).layers.direct.text,/Kadon/);
        assert.match(r("mt/wlc",13).layers.direct.text,/at harvest/);
        assert.match(r("lxx/swete",23).layers.direct.text,/names of the mighty ones/);
        assert.doesNotMatch(r("mt/wlc",23).layers.direct.text,/names of the mighty ones/);
    }

    if (idIndex.has("mt/wlc/2Sam/24/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/2Sam/24/"+no);
        for (const [no,id] of [[14,"10MWL"],[16,"10dix"],[18,"10TEw"],[22,"10pLt"]])
            assert.deepEqual(r("mt/wlc",no).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(r("mt/wlc",6).layers.direct.text,/Tahtim-hodshi/);
        assert.match(r("lxx/swete",6).layers.direct.text,/Phabason.*Nadasai/);
        assert.match(r("mt/wlc",13).layers.direct.text,/seven years of famine/);
        assert.match(r("lxx/swete",13).layers.direct.text,/three years of famine/);
        assert.match(r("lxx/swete",15).layers.direct.text,/harvest of wheat/);
        assert.match(r("mt/wlc",16).layers.direct.text,/Aronah/);
        assert.match(r("mt/wlc",18).layers.direct.text,/Aranyah/);
        assert.match(r("lxx/swete",16).layers.direct.text,/Orna/);
        assert.match(r("lxx/swete",25).layers.direct.text,/Salomon added to the altar/);
        assert.doesNotMatch(r("mt/wlc",25).layers.direct.text,/Solomon|Salomon/);
    }

    if (idIndex.has("mt/wlc/1Kgs/1/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/1/"+no);
        for (const [no,k,q] of [[27,"11XMu","11mrn"],[37,"11Ta6","11ER2"],[47,"112oH","11H3W"]])
            assert.deepEqual(r("mt/wlc",no).readings.map(x=>[x.ketiv.upstream_id,x.qere.upstream_id]),[[k,q]]);
        assert.match(r("mt/wlc",3).layers.direct.text,/Abishag the Shunammite/);
        assert.match(r("lxx/swete",3).layers.direct.text,/Abeisa the Somaneitis/);
        assert.match(r("lxx/swete",17).layers.direct.text,/Dalomon/);
        assert.match(r("mt/wlc",40).layers.direct.text,/playing on the flutes/);
        assert.match(r("lxx/swete",40).layers.direct.text,/danced in dances/);
        assert.equal(r("lxx/swete",49).layers.direct.text,"and his way");
        assert.equal(correspondence.find(m=>m.mapping_id==="1kgs-1-49").relation,"partial");
        assert.match(r("lxx/swete",13).layers.direct.text,/O king: you swore/);
        assert.deepEqual(r("lxx/swete",30).source_tokens.find(t=>t.surface==="ἀντ’ἐμοῦ,ὅτι").components.map(c=>c.surface),["ἀντ’","ἐμοῦ,","ὅτι"]);
    }

    if (idIndex.has("mt/wlc/1Kgs/2/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/2/"+no);
        const pair=n=>correspondence.find(x=>x.mapping_id==="1kgs-2-"+n);
        const greekId=no=>"lxx/swete/1Kgs/2/"+no;
        assert.deepEqual(pair(35).lxx,["35","35a","35b","35c","35d","35e","35f","35g","35h","35I","35k","35i","35m","35n","35o"].map(greekId));
        assert.deepEqual(pair(46).lxx,["46","46a","46b","46c","46d","46e","46f","46g","46n","46i","46j/p1","46l"].map(greekId));
        assert.equal(pair(35).relation,"partial");
        assert.equal(pair(46).relation,"partial");
        assert.equal(r("lxx/swete","46j/p2"),undefined);
        assert.deepEqual(r("mt/wlc",24).readings.map(x=>x.qere.upstream_id),["11QNk"]);
        for (const [no,marker] of [["46a","K"],["46j/p1","κ"]]) {
            const first=r("lxx/swete",no).source_tokens[0];
            assert.equal(first.surface,marker);
            assert.equal(first.kind,"punctuation");
        }
        assert.match(r("lxx/swete","35I").layers.direct.text,/upper Baithoron/);
        assert.match(r("lxx/swete","35i").layers.direct.text,/from Chebron/);
        assert.match(r("lxx/swete",19).layers.direct.text,/kissed her/);
        assert.match(r("mt/wlc",19).layers.direct.text,/paid homage to her/);
        assert.match(r("lxx/swete",38).layers.direct.text,/three years/);
        assert.match(r("mt/wlc",38).layers.direct.text,/many days/);
    }

    if (idIndex.has("mt/wlc/1Kgs/3/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/3/"+no);
        const m=correspondence.find(x=>x.mapping_id==="1kgs-3-1");
        assert.equal(m.relation,"unmatched");
        assert.deepEqual(m.lxx,[]);
        assert.equal(r("lxx/swete",1),undefined);
        assert.match(r("lxx/swete",2).layers.direct.text,/^burning incense/);
        assert.match(r("lxx/swete",9).layers.direct.text,/in righteousness/);
        assert.ok(r("lxx/swete",6).source_tokens.some(t=>t.surface==="β"&&t.kind==="punctuation"));
        for (const [n,s,parts] of [[19,"ὁυίὸς",["ὁ","υίὸς"]],[23,"ὁτευνηκώς",["ὁ","τευνηκώς"]]])
            assert.deepEqual(r("lxx/swete",n).source_tokens.find(t=>t.surface===s).components.map(c=>c.surface),parts);
        assert.match(r("lxx/swete",27).layers.direct.text,/one who said/);
        assert.doesNotMatch(r("mt/wlc",27).layers.direct.text,/one who said/);
    }

    if (idIndex.has("mt/wlc/1Kgs/4/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/4/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-4-"+n);
        assert.deepEqual(r("mt/wlc",7).readings.map(x=>x.qere.upstream_id),["11vua"]);
        assert.deepEqual(m(8).lxx,[8,9,10,11].map(n=>"lxx/swete/1Kgs/4/"+n));
        assert.deepEqual(m(17).mt,[17,18,19].map(n=>"mt/wlc/1Kgs/4/"+n));
        assert.deepEqual(m(17).lxx,[17,18,19].map(n=>"lxx/swete/1Kgs/4/"+n));
        assert.match(r("mt/wlc",17).layers.direct.text,/Issachar/);
        assert.match(r("lxx/swete",19).layers.direct.text,/Issachar/);
        assert.match(r("lxx/swete",18).layers.direct.text,/land of Gad/);
        assert.equal(m(20).relation,"unmatched");
        assert.deepEqual(m(20).lxx,[]);
    }

    if (idIndex.has("mt/wlc/1Kgs/5/1")) {
        const r=(ed,ch,no)=>idIndex.get(ed+"/1Kgs/"+ch+"/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-5-"+n);
        const g=(ch,no)=>"lxx/swete/1Kgs/"+ch+"/"+no;
        assert.deepEqual(m(1).lxx,[20,21,22,23,24].map(n=>g(4,n)));
        assert.deepEqual(m(1).mt,[1,2,3,4,5,6,7,8].map(n=>"mt/wlc/1Kgs/5/"+n));
        assert.deepEqual(m(14).lxx,["30/p1",31,32,33].map(n=>g(4,n)));
        assert.equal(r("lxx/swete",4,"30/p2"),undefined);
        assert.match(r("lxx/swete",4,28).layers.direct.text,/songs numbered five thousand/);
        assert.match(r("mt/wlc",5,12).layers.direct.text,/songs numbered a thousand and five/);
        assert.match(r("lxx/swete",5,11).layers.direct.text,/twenty thousand baths/);
        assert.match(r("mt/wlc",5,25).layers.direct.text,/twenty cors/);
        assert.deepEqual(r("mt/wlc",5,17).readings.map(x=>x.qere.upstream_id),["11vkx"]);
        for (const [ch,no,marker] of [[4,33,"V"],[5,1,"V"],[5,17,"VI"]])
            assert.ok(r("lxx/swete",ch,no).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()===marker));
    }

    if (idIndex.has("mt/wlc/1Kgs/6/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/6/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-6-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.deepEqual(m(1).lxx,[1,2,3,4,5].map(n=>"lxx/swete/1Kgs/6/"+n));
        assert.match(mt(1).layers.direct.text,/four hundredth and eightieth year/);
        assert.ok(gr(1).source_tokens.some(t=>t.kind==="punctuation"&&t.surface==="VI"));
        assert.match(mt(2).layers.direct.text,/sixty cubits/);
        assert.match(gr(6).layers.direct.text,/forty cubits/);
        assert.deepEqual(m(11).mt,[11,12,13,14].map(n=>"mt/wlc/1Kgs/6/"+n));
        assert.equal(m(11).relation,"unmatched");
        assert.equal(m(37).relation,"unmatched");
        assert.match(mt(36).layers.direct.text,/hewn stone/);
        assert.match(gr(34).layers.direct.text,/unhewn stones.*curtain/);
        for (const [r,id] of [[5,"11vHx"],[6,"11FvR"],[10,"11T8G"],[16,"11riL"],[21,"114Gd"],[38,"11edn"]])
            assert.deepEqual(mt(r).readings.map(x=>x.qere.upstream_id),[id]);
    }

    if (idIndex.has("mt/wlc/1Kgs/7/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/7/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-7-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(m(1).relation,"unmatched");
        assert.deepEqual(m(1).mt,Array.from({length:12},(_,i)=>"mt/wlc/1Kgs/7/"+(i+1)));
        assert.deepEqual(m(51).lxx,Array.from({length:14},(_,i)=>"lxx/swete/1Kgs/7/"+(i+37)));
        assert.match(mt(21).layers.direct.text,/Jachin.*Boaz/);
        assert.match(gr(7).layers.direct.text,/Iachoum.*Balaz/);
        assert.match(gr(10).layers.direct.text,/thirty and three cubits/);
        assert.match(mt(23).layers.direct.text,/line of thirty cubits/);
        assert.deepEqual(gr(3).source_tokens.find(t=>t.surface==="αὐτόν,τὸ").components.map(c=>c.surface),["αὐτόν,","τὸ"]);
        assert.ok(gr(20).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()==="Β"));
        for (const [r,id] of [[20,"11wu9"],[23,"11kSN"],[36,"11GoM"],[45,"114qA"]])
            assert.deepEqual(mt(r).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/8/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/8/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-8-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(m(12).relation,"unmatched");
        assert.deepEqual(m(12).mt,["mt/wlc/1Kgs/8/12","mt/wlc/1Kgs/8/13"]);
        assert.equal(m(53).relation,"partial");
        assert.deepEqual(m(53).lxx,["lxx/swete/1Kgs/8/53","lxx/swete/1Kgs/8/53a"]);
        assert.match(gr("53a").layers.direct.text,/sun in heaven.*book of the song/);
        assert.match(mt(63).layers.direct.text,/a hundred and twenty thousand sheep/);
        assert.doesNotMatch(gr(63).layers.direct.text,/sheep/);
        assert.match(mt(65).layers.direct.text,/fourteen days/);
        assert.match(gr(65).layers.direct.text,/for seven days/);
        for (const [n,id] of [[26,"11eUw"],[48,"11oHn"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        for (const [n,word,a,b] of [[54,"ἀνέστηἀπὸ","ἀνέστη","ἀπὸ"],[57,"μεθ’ἡμῶν","μεθ’","ἡμῶν"],[58,"ἐπ’αὐτὸν","ἐπ’","αὐτὸν"]])
            assert.deepEqual(gr(n).source_tokens.find(t=>t.surface===word).components.map(c=>c.surface),[a,b]);
    }


    if (idIndex.has("mt/wlc/1Kgs/9/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/9/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-9-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(m(9).relation,"partial");
        assert.match(gr(9).layers.direct.text,/daughter, daughter.*Daueid/);
        assert.equal(m(15).relation,"unmatched");
        assert.deepEqual(m(15).mt,Array.from({length:11},(_,i)=>"mt/wlc/1Kgs/9/"+(i+15)));
        assert.equal(gr(15),undefined);
        assert.match(mt(28).layers.direct.text,/four hundred and twenty talents/);
        assert.match(gr(28).layers.direct.text,/a hundred and twenty talents/);
        assert.deepEqual(gr(3).source_tokens.find(t=>t.surface==="πεποίηκάσοι").components.map(c=>c.surface),["πεποίηκά","σοι"]);
        for (const [n,id] of [[9,"11iog"],[18,"11RKz"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/10/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/10/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-10-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(5).readings.map(x=>x.qere.upstream_id),["11jg4"]);
        assert.match(mt(8).layers.direct.text,/your men/);
        assert.match(gr(8).layers.direct.text,/your women/);
        assert.deepEqual(gr(9).source_tokens.find(t=>t.surface==="ἐπ’αὐτοὺς").components.map(c=>c.surface),["ἐπ’","αὐτοὺς"]);
        assert.match(mt(16).layers.direct.text,/two hundred large shields/);
        assert.match(gr(16).layers.direct.text,/three hundred spears/);
        assert.equal(m(22).relation,"partial");
        assert.deepEqual(m(22).lxx,[22,23,24,25].map(n=>"lxx/swete/1Kgs/10/"+n));
        assert.deepEqual(m(26).lxx,[29,30].map(n=>"lxx/swete/1Kgs/10/"+n));
        for (const [n,mark] of [[23,"(17b-19)"],[24,"(21)"]])
            assert.ok(gr(n).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()===mark));
        assert.match(mt(29).layers.direct.text,/six hundred of silver/);
        assert.match(gr(33).layers.direct.text,/for a hundred of silver.*for fifty of silver/);
    }


    if (idIndex.has("mt/wlc/1Kgs/11/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/11/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-11-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.deepEqual(m(1).mt,[1,2,3].map(n=>"mt/wlc/1Kgs/11/"+n));
        assert.deepEqual(m(4).lxx,[3,4,5,6,7,8].map(n=>"lxx/swete/1Kgs/11/"+n));
        assert.match(gr(14).layers.direct.text,/Esrom.*Damasek/);
        assert.match(mt(23).layers.direct.text,/Rezon/);
        assert.deepEqual(gr(28).source_tokens.find(t=>t.surface==="ἄνθρωφραγμὸν").components.map(c=>c.surface),["ἄνθρω","φραγμὸν"]);
        assert.match(mt(32).layers.direct.text,/one tribe/);
        assert.match(gr(32).layers.direct.text,/two scepters/);
        assert.match(mt(39).layers.direct.text,/afflict the offspring/);
        assert.match(gr(39).layers.direct.text,/lasting house/);
        assert.match(gr(43).layers.direct.text,/father[s].*Ieroboam.*father[s].*Roboam/);
    }


    if (idIndex.has("mt/wlc/1Kgs/12/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/12/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-12-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(gr(2),undefined);
        assert.deepEqual(m(2).mt,[2,3].map(n=>"mt/wlc/1Kgs/12/"+n));
        assert.deepEqual(m(16).lxx,[16,17].map(n=>"lxx/swete/1Kgs/12/"+n));
        const ids=["24",...Array.from("abcdefghijklmnopqrstu"+"xyz",c=>"24"+c)];
        assert.deepEqual(m(24).lxx,ids.map(n=>"lxx/swete/1Kgs/12/"+n));
        assert.equal(m(24).relation,"partial");
        assert.match(gr("24a").layers.direct.text,/sixteen years old.*twelve years/);
        assert.match(mt(20).layers.direct.text,/Jeroboam had returned/);
        assert.match(gr(20).layers.direct.text,/Roboam returned.*Beniamein/);
        assert.match(mt(21).layers.direct.text,/a hundred and eighty thousand/);
        assert.match(gr(21).layers.direct.text,/a hundred and twenty thousand/);
        for (const [n,id] of [[3,"11nqN"],[7,"11b8z"],[12,"113cA"],[21,"11Gfh"],[33,"11H54"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/13/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/13/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-13-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/Altar, altar.*Josiah/);
        assert.match(gr(2).layers.direct.text,/Altar, altar.*Ioseias/);
        assert.deepEqual(gr(16).source_tokens.find(t=>t.surface==="ἐπιτῷ").components.map(c=>c.surface),["ἐπι","τῷ"]);
        assert.equal((gr(17).layers.direct.text.match(/drink water/g)||[]).length,2);
        assert.match(gr(23).layers.direct.text,/a lion found him/);
        assert.match(mt(23).layers.direct.text,/saddled the donkey/);
        assert.deepEqual(m(26).mt,[26,27].map(n=>"mt/wlc/1Kgs/13/"+n));
        assert.equal(m(26).relation,"partial");
        assert.equal(gr(27),undefined);
        assert.match(gr(31).layers.direct.text,/my bones may be preserved/);
        assert.ok(gr(34).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()==="XIV"));
    }


    if (idIndex.has("mt/wlc/1Kgs/14/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/14/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-14-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(m(1).relation,"unmatched");
        assert.deepEqual(m(1).mt,Array.from({length:20},(_,i)=>"mt/wlc/1Kgs/14/"+(i+1)));
        assert.equal(gr(1),undefined);
        assert.match(mt(21).layers.direct.text,/Naamah/);
        assert.match(gr(21).layers.direct.text,/Maacham/);
        assert.match(mt(26).layers.direct.text,/gold shields which Solomon made/);
        assert.match(gr(26).layers.direct.text,/golden spears which Daueid took/);
        assert.ok(gr(31).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()==="XV"));
        for (const [n,id] of [[2,"11PBZ"],[25,"11HBS"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/15/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/15/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-15-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const n of [6,32]) {
            assert.equal(m(n).relation,"unmatched");
            assert.equal(gr(n),undefined);
        }
        assert.match(mt(2).layers.direct.text,/three years/);
        assert.match(gr(2).layers.direct.text,/six years/);
        assert.match(mt(5).layers.direct.text,/Uriah/);
        assert.doesNotMatch(gr(5).layers.direct.text,/Uriah/);
        assert.match(mt(9).layers.direct.text,/twentieth year/);
        assert.match(gr(9).layers.direct.text,/twenty-fourth year/);
        assert.ok(gr(1).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()==="XV"));
        assert.ok(gr(1).source_tokens.some(t=>t.kind==="word"&&t.surface==="αβὰθ"));
        assert.deepEqual(gr(30).source_tokens.find(t=>t.surface==="ᾧπαρώργισεν").components.map(c=>c.surface),["ᾧ","παρώργισεν"]);
        assert.match(gr(34).layers.direct.text,/word of the Lord came through Ieou/);
        assert.ok(gr(34).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()==="XVI"));
        for (const [n,id] of [[15,"116yA"],[18,"11YA5"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/16/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/16/"+no);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-16-"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(m(1).relation,"unmatched");
        assert.equal(gr(1),undefined);
        assert.match(mt(15).layers.direct.text,/seven days/);
        assert.match(gr(15).layers.direct.text,/seven years/);
        assert.match(mt(16).layers.direct.text,/made Omri king/);
        assert.match(gr(16).layers.direct.text,/made Zambrei king/);
        assert.deepEqual(m(28).lxx,["28",...Array.from("abcdefgh",c=>"28"+c)].map(n=>"lxx/swete/1Kgs/16/"+n));
        assert.match(gr("28a").layers.direct.text,/Iosaphath.*Gabouza/);
        assert.match(mt(29).layers.direct.text,/thirty-eighth year of Asa/);
        assert.match(gr(29).layers.direct.text,/second year of Iosaphath/);
        for (const [n,id] of [[19,"11mi6"],[26,"11yiC"],[34,"11nHu"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/17/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/17/"+no);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(6).layers.direct.text,/bread and meat in the morning and bread and meat in the evening/);
        assert.match(gr(6).layers.direct.text,/loaves in the morning and meat in the evening/);
        assert.deepEqual(mt(14).readings.map(x=>x.qere.upstream_id),["11TF6"]);
        assert.deepEqual(mt(15).readings.map(x=>[x.ketiv.upstream_id,x.qere.upstream_id]),[["11fjn","11k9N"],["11CTb","111M5"]]);
        assert.match(mt(21).layers.direct.text,/stretched himself over the child/);
        assert.match(gr(21).layers.direct.text,/breathed into the child/);
        assert.match(gr(22).layers.direct.text,/the child cried out/);
    }


    if (idIndex.has("mt/wlc/1Kgs/18/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/18/"+no);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(gr(9).layers.direct.text,/Abdeiou said.*me/);
        assert.doesNotMatch(gr(9).layers.direct.text,/sinned|servant|kill/);
        assert.match(mt(21).layers.direct.text,/two branches/);
        assert.match(gr(21).layers.direct.text,/both the knees/);
        assert.match(gr(29).layers.direct.text,/Stand aside from now on/);
        for (const [n,id] of [[36,"11VuX"],[42,"11qFQ"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(44).layers.direct.text,/palm of a man/);
        assert.match(gr(44).layers.direct.text,/footprint of a man/);
        for (const [n,joined,...pieces] of [[44,"ἅρμασου","ἅρμα","σου"],[45,"οὐρανὸςσυνεσκότασεν","οὐρανὸς","συνεσκότασεν"]])
            assert.deepEqual(gr(n).source_tokens.find(t=>t.surface===joined).components.map(c=>c.surface),pieces);
        assert.equal((gr(45).layers.direct.text.match(/the rain became heavy/g)||[]).length,2);
    }


    if (idIndex.has("mt/wlc/1Kgs/19/1")) {
        const r=(ed,no)=>idIndex.get(ed+"/1Kgs/19/"+no);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(3).layers.direct.text,/he saw/);
        assert.match(gr(3).layers.direct.text,/became afraid/);
        assert.deepEqual(mt(4).readings.map(x=>[x.ketiv.upstream_id,x.qere.upstream_id]),[["11PMM","11a6j"]]);
        assert.match(mt(11).layers.direct.text,/Yahweh was not in the wind/);
        assert.match(gr(11).layers.direct.text,/tomorrow.*in the wind of the Lord/);
        assert.match(mt(12).layers.direct.text,/sound of thin silence/);
        assert.match(gr(12).layers.direct.text,/sound of a gentle breeze/);
        assert.doesNotMatch(gr(10).layers.direct.text,/covenant/);
        assert.match(gr(14).layers.direct.text,/abandoned you, your covenant/);
        assert.match(mt(18).layers.direct.text,/I will leave.*kiss him/);
        assert.match(gr(18).layers.direct.text,/you leave.*bow in worship to him/);
        assert.match(mt(20).layers.direct.text,/my father and my mother/);
        assert.doesNotMatch(gr(20).layers.direct.text,/mother/);
    }


    if (idIndex.has("mt/wlc/1Kgs/20/1")) {
        const r=(ed,ch,no)=>idIndex.get(ed+"/1Kgs/"+ch+"/"+no);
        const mt=n=>r("mt/wlc",20,n),gr=n=>r("lxx/swete",21,n);
        for (let n=1; n<=43; n++) {
            const m=correspondence.find(x=>x.mapping_id==="1kgs-20-"+n);
            assert.deepEqual(m.mt,[mt(n).id]);
            assert.deepEqual(m.lxx,[gr(n).id]);
        }
        assert.match(mt(11).layers.direct.text,/girding on.*taking off/);
        assert.match(gr(11).layers.direct.text,/the bent.*the upright/);
        assert.match(mt(15).layers.direct.text,/thirty-two.*seven thousand/);
        assert.match(gr(15).layers.direct.text,/two hundred and thirty.*sixty/);
        assert.match(mt(31).layers.direct.text,/his servants said to him.*your life/);
        assert.match(gr(31).layers.direct.text,/he said to his servants.*our lives/);
        assert.deepEqual(mt(41).readings.map(x=>[x.ketiv.upstream_id,x.qere.upstream_id]),[["11oSY","119gC"]]);
        const joins=[[1,"ἐπ’αὐτήν","ἐπ’","αὐτήν"],[6,"σουκαὶ","σου","καὶ"],[9,"δυνήσομαιποιῆσαι","δυνήσομαι","ποιῆσαι"],[23,"δὲπολεμήσωμεν","δὲ","πολεμήσωμεν"],[30,"πόλιν,καὶ","πόλιν,","καὶ"],[31,"Οἶδαὅτι","Οἶδα","ὅτι"],[33,"εἶπονἈδελφός","εἶπον","Ἀδελφός"]];
        for (const [n,joined,...pieces] of joins)
            assert.deepEqual(gr(n).source_tokens.find(t=>t.surface===joined).components.map(c=>c.surface),pieces);
    }


    if (idIndex.has("mt/wlc/1Kgs/21/1")) {
        const r=(ed,ch,no)=>idIndex.get(ed+"/1Kgs/"+ch+"/"+no);
        const mt=n=>r("mt/wlc",21,n),gr=n=>r("lxx/swete",20,n);
        for (let n=1; n<=29; n++) {
            const m=correspondence.find(x=>x.mapping_id==="1kgs-21-"+n);
            assert.deepEqual(m.mt,[mt(n).id]);
            if ([11,12].includes(n)) {
                assert.equal(m.relation,"unmatched");
                assert.deepEqual(m.lxx,[]);
                assert.equal(gr(n),undefined);
            } else {
                assert.deepEqual(m.lxx,[gr(n).id]);
                if (n===10) assert.equal(m.relation,"partial");
            }
        }
        assert.match(mt(1).layers.direct.text,/palace of Ahab/);
        assert.match(gr(1).layers.direct.text,/threshing floor of Achaab/);
        assert.deepEqual(gr(5).source_tokens.find(t=>t.surface==="γυνὴαὐτοὺ").components.map(c=>c.surface),["γυνὴ","αὐτοὺ"]);
        assert.match(gr(16).layers.direct.text,/tore his garments and put on sackcloth/);
        assert.doesNotMatch(mt(16).layers.direct.text,/sackcloth/);
        assert.match(gr(19).layers.direct.text,/pigs and the dogs.*prostitutes/);
        for (const [n,id] of [[8,"11r2a"],[21,"11a57"],[29,"118VB"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
    }


    if (idIndex.has("mt/wlc/1Kgs/22/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Kgs/22/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        const m=n=>correspondence.find(x=>x.mapping_id==="1kgs-22-"+n);
        assert.deepEqual(mt(13).readings.map(x=>x.qere.upstream_id),["11yBS"]);
        assert.deepEqual(mt(49).readings.map(x=>x.qere.upstream_id),["113AH","11cyX"]);
        assert.match(mt(49).layers.literal.text,/ten/);
        assert.match(mt(49).layers.direct.text,/made ships of Tarshish/);
        assert.match(gr(16).layers.direct.text,/Five times/);
        assert.match(mt(16).layers.direct.text,/How many times/);
        for (const [n,k] of [[21,22],[36,37]]) {
            assert.equal(m(n).relation,"span");
            assert.deepEqual(m(n).mt,[n,k].map(x=>mt(x).id));
            assert.deepEqual(m(n).lxx,[n,k].map(x=>gr(x).id));
        }
        assert.match(gr(30).layers.direct.text,/my garment/);
        assert.match(mt(30).layers.direct.text,/your garments/);
        assert.match(gr(38).layers.direct.text,/pigs and the dogs.*bathed in the blood/);
        assert.doesNotMatch(mt(38).layers.direct.text,/pigs|bathed in the blood/);
        assert.doesNotMatch(mt(44).source_text,/KJV|22.43/);
        for (let n=47; n<=50; n++) {
            assert.equal(m(n).relation,"unmatched");
            assert.deepEqual(m(n).lxx,[]);
            assert.equal(gr(n),undefined);
        }
        assert.match(gr(54).layers.direct.text,/Moab rebelled against Israel after Achaab died/);
    }


    if (idIndex.has("mt/wlc/2Kgs/1/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/1/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        const m=n=>correspondence.find(x=>x.mapping_id==="2kgs-1-"+n);
        assert.match(mt(2).layers.direct.text,/Baal-zebub/);
        assert.match(gr(2).layers.direct.text,/Baal Fly/);
        assert.match(mt(12).layers.direct.text,/fire of God came down/);
        assert.doesNotMatch(gr(12).layers.direct.text,/fire of God came down/);
        assert.match(mt(15).layers.direct.text,/do not fear him/);
        assert.match(gr(15).layers.direct.text,/do not fear them/);
        assert.equal(m(17).relation,"partial");
        assert.equal(m(18).relation,"partial");
        assert.deepEqual(m(18).lxx,[18,"18a","18b","18c","18d"].map(n=>gr(n).id));
        assert.match(gr("18a").layers.direct.text,/eighteenth year/);
        assert.match(gr("18b").layers.direct.text,/his brothers.*his mother/);
    }


    if (idIndex.has("mt/wlc/2Kgs/2/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/2/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/from Gilgal/);
        assert.match(gr(1).layers.direct.text,/from Iereeicho/);
        assert.match(gr(5).layers.direct.text,/of your head/);
        assert.doesNotMatch(gr(5).layers.direct.text,/takes your lord/);
        for (const [n,s,...pieces] of [[4,"Ἠλειοὺπρὸς","Ἠλειοὺ","πρὸς"],[5,"Ἰερειχὼπρὸς","Ἰερειχὼ","πρὸς"]])
            assert.deepEqual(gr(n).source_tokens.find(t=>t.surface===s).components.map(c=>c.surface),pieces);
        assert.match(mt(11).layers.direct.text,/Elijah went up in the whirlwind/);
        assert.match(gr(11).layers.direct.text,/Eleiou was taken up as into the heaven/);
        assert.deepEqual(mt(16).readings.map(x=>x.qere.upstream_id),["12Wyn"]);
        assert.match(mt(16).layers.direct.text,/one of the valleys/);
        assert.match(gr(16).layers.direct.text,/in the Iordanes.*one of the hills/);
        assert.equal((mt(23).layers.direct.text.match(/bald one/g)||[]).length,2);
        assert.equal((gr(23).layers.direct.text.match(/bald one/g)||[]).length,1);
    }


    if (idIndex.has("mt/wlc/2Kgs/3/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/3/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(4).layers.direct.text,/wool of a hundred thousand rams/);
        assert.match(gr(4).layers.direct.text,/a hundred thousand woolly rams/);
        assert.match(mt(11).layers.direct.text,/son of Shaphat/);
        assert.match(gr(11).layers.direct.text,/son of Iosaphath/);
        assert.match(mt(20).layers.direct.text,/the offering came up/);
        assert.doesNotMatch(gr(20).layers.direct.text,/offering/);
        assert.deepEqual(gr(21).source_tokens.find(t=>t.surface==="πολεαὐτούς").components.map(c=>c.surface),["πολε","αὐτούς"]);
        assert.deepEqual(mt(24).readings.map(x=>[x.ketiv.upstream_id,x.qere.upstream_id]),[["12xjb","1278y"]]);
        assert.match(mt(27).layers.direct.text,/great wrath against Israel/);
        assert.match(gr(27).layers.direct.text,/great regret upon Israel/);
    }


    if (idIndex.has("mt/wlc/2Kgs/4/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/4/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,...ids] of [[2,"12WRL"],[3,"12r5i"],[5,"1216M"],[7,"12cc4","12MVU"],[16,"12kWB"],[23,"127rm","12F4N"],[34,"12J1i"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),ids);
        assert.match(mt(6).layers.direct.text,/the oil stopped/);
        assert.doesNotMatch(gr(6).layers.direct.text,/oil/);
        assert.match(mt(7).layers.direct.text,/pay your debts/);
        assert.match(gr(7).layers.direct.text,/pay back your interest/);
        assert.match(gr(27).layers.direct.text,/hid it from me and you/);
        assert.match(mt(35).layers.direct.text,/boy sneezed/);
        assert.doesNotMatch(gr(35).layers.direct.text,/sneezed/);
        assert.equal((gr(35).layers.direct.text.match(/seven times/g)||[]).length,2);
        assert.match(mt(42).layers.direct.text,/fresh grain in his sack/);
        assert.match(gr(42).layers.direct.text,/pressed cakes/);
    }


    if (idIndex.has("mt/wlc/2Kgs/5/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/5/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[9,"12JqE"],[12,"126a2"],[25,"12vQm"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(4).layers.direct.text,/he came in and he reported/);
        assert.match(gr(4).layers.direct.text,/she went in and reported to her own lord/);
        assert.match(mt(9).layers.direct.text,/his horses/);
        assert.match(gr(9).layers.direct.text,/with a horse/);
        assert.match(mt(12).layers.direct.text,/Amana and Pharpar/);
        assert.match(gr(12).layers.direct.text,/Abana and Apharxa/);
        assert.match(mt(17).layers.direct.text,/a load of soil/);
        assert.match(gr(17).layers.direct.text,/a gomor for pairs of mules/);
        assert.match(gr(6).layers.direct.text,/king I…/);
        assert.doesNotMatch(gr(6).layers.direct.text,/I have sent/);
        assert.match(mt(26).layers.direct.text,/Is this the time to take/);
        assert.equal((gr(26).layers.direct.text.match(/now you took/g)||[]).length,2);
    }


    if (idIndex.has("mt/wlc/2Kgs/6/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/6/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(5).layers.direct.text,/it was borrowed/);
        assert.match(gr(5).layers.direct.text,/it was hidden/);
        assert.match(mt(19).layers.direct.text,/not the way and this is not the city/);
        assert.match(gr(19).layers.direct.text,/not the city, and this is the way/);
        assert.deepEqual(mt(10).readings.map(x=>x.qere.upstream_id),["12Sxm"]);
        const [group]=mt(25).readings;
        assert.equal(group.display,"ketiv");
        assert.equal(group.ketiv.surface,"חרייונים");
        assert.deepEqual(group.ketiv.components.map(x=>x.upstream_id),["12TtK","12vw5"]);
        assert.deepEqual(mt(25).source_tokens.filter(x=>["12TtK","12vw5"].includes(x.upstream_id)).map(x=>x.surface),["חרי","יונים"]);
        assert.equal(group.qere.upstream_id,"12Bqs");
        assert.doesNotMatch(mt(25).source_text,/exegesis/);
        assert.match(mt(25).layers.direct.text,/eighty pieces of silver/);
        assert.match(gr(25).layers.direct.text,/fifty pieces of silver/);
        assert.deepEqual(gr(22).source_tokens.find(x=>x.surface==="ῄψμαλώἐν").components.map(x=>x.surface),["ῄψμαλώ","ἐν"]);
        assert.match(gr(33).source_text,/VII$/);
        assert.doesNotMatch(gr(33).layers.direct.text,/VII/);
        assert.equal(gr(33).source_tokens.filter(x=>x.surface.trim()==="VII")[0].language,null);
    }


    if (idIndex.has("mt/wlc/2Kgs/7/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/7/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(gr(1).source_text,/^VIIἡ /);
        assert.equal(gr(1).source_tokens[0].language,null);
        assert.match(gr(1).layers.direct.text,/^This time tomorrow/);
        assert.doesNotMatch(gr(1).layers.direct.text,/barley|Yahweh/);
        assert.match(mt(1).layers.direct.text,/barley/);
        for (const [surface,...pieces] of [["ἐὰνκαθίσωμεν","ἐὰν","καθίσωμεν"],["ἐμπέσωμενεἰς","ἐμπέσωμεν","εἰς"]])
            assert.deepEqual(gr(4).source_tokens.find(x=>x.surface===surface).components.map(x=>x.surface),pieces);
        assert.match(mt(5).layers.direct.text,/at twilight.*edge of the camp/);
        assert.match(gr(5).layers.direct.text,/in the darkness.*midst of the camp/);
        assert.match(mt(9).layers.direct.text,/guilt will find us/);
        assert.match(gr(9).layers.direct.text,/we shall find lawlessness/);
        for (const [n,id] of [[12,"12huk"],[13,"12T6a"],[15,"12dMH"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(14).layers.direct.text,/two horse-drawn chariots/);
        assert.match(gr(14).layers.direct.text,/two riders on horses/);
        assert.match(mt(17).layers.direct.text,/the king came down/);
        assert.match(gr(17).layers.direct.text,/the messenger came down/);
    }


    if (idIndex.has("mt/wlc/2Kgs/8/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/8/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[1,"12Wxh"],[10,"125P4"],[17,"12jxp"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.equal(mt(10).readings[0].ketiv.surface,"לא");
        assert.match(mt(10).layers.direct.text,/say to him, You will surely recover/);
        assert.match(gr(10).layers.direct.text,/say: You will surely recover/);
        assert.match(mt(1).layers.direct.text,/seven years/);
        assert.doesNotMatch(gr(1).layers.direct.text,/years/);
        assert.match(mt(13).layers.direct.text,/king over Aram/);
        assert.match(gr(13).layers.direct.text,/reign over Israel/);
        assert.match(mt(17).layers.direct.text,/he reigned eight years/);
        assert.match(gr(17).layers.direct.text,/he reigned forty years/);
        assert.equal((mt(29).layers.direct.text.match(/in Jezreel/g)||[]).length,2);
        assert.equal((gr(29).layers.direct.text.match(/in Israel/g)||[]).length,2);
    }


    if (idIndex.has("mt/wlc/2Kgs/9/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/9/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[15,"12JFe"],[25,"12xcf"],[33,"12x2S"],[37,"126sJ"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(7).layers.direct.text,/I will avenge/);
        assert.match(gr(7).layers.direct.text,/you will avenge/);
        assert.match(mt(10).layers.direct.text,/plot of Jezreel/);
        assert.match(gr(10).layers.direct.text,/portion of Israel/);
        assert.match(mt(17).layers.direct.text,/I see a company/);
        assert.match(gr(17).layers.direct.text,/I see a dust cloud/);
        assert.match(mt(29).layers.direct.text,/eleventh year/);
        assert.match(gr(29).layers.direct.text,/eleventh year/);
        assert.match(mt(32).layers.direct.text,/Who is with me.*two or three court officers/);
        assert.match(gr(32).layers.direct.text,/Who are you.*two eunuchs/);
        assert.match(mt(37).layers.direct.text,/This is Jezebel/);
        assert.doesNotMatch(gr(37).layers.direct.text,/This is Jezebel/);
    }


    if (idIndex.has("mt/wlc/2Kgs/10/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/10/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/officials of Jezreel/);
        assert.match(gr(1).layers.direct.text,/officials of Samaria/);
        assert.match(mt(8).layers.direct.text,/They have brought/);
        assert.match(gr(8).layers.direct.text,/I have brought/);
        assert.match(mt(20).layers.direct.text,/solemn assembly/);
        assert.match(gr(20).layers.direct.text,/sacrificial victim/);
        assert.match(mt(26).layers.direct.text,/pillars of the house of Baal/);
        assert.match(gr(26).layers.direct.text,/robe of Baal/);
        assert.deepEqual(mt(27).readings.map(x=>x.qere.upstream_id),["12m2R"]);
        assert.match(mt(33).layers.direct.text,/Reubenite/);
        assert.doesNotMatch(gr(33).layers.direct.text,/Reuben/);
        assert.match(mt(36).layers.direct.text,/were twenty-eight years/);
        assert.match(gr(36).layers.direct.text,/were twenty, twenty-eight years/);
    }


    if (idIndex.has("mt/wlc/2Kgs/11/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/11/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[1,"12YnQ"],[2,"128fH"],[4,"12PRQ"],[9,"12TnS"],[10,"12SM8"],[15,"12ZxC"],[18,"12omm"],[20,"12k2Q"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        const b=gr(2).source_tokens.find(x=>x.surface.trim()==="Β");
        assert.equal(b.language,null);
        assert.equal(b.components.length,0);
        assert.doesNotMatch(gr(2).layers.direct.text,/Β/);
        assert.equal((gr(2).layers.direct.text.match(/his nurse/g)||[]).length,2);
        assert.match(mt(3).layers.direct.text,/house of Yahweh/);
        assert.match(gr(3).layers.direct.text,/in a house/);
        assert.match(mt(6).layers.direct.text,/gate of Sur/);
        assert.match(gr(6).layers.direct.text,/gate of the roads/);
        assert.match(mt(10).layers.direct.text,/the spear and the shields/);
        assert.doesNotMatch(gr(10).layers.direct.text,/the spear and the shields/);
        assert.match(mt(14).layers.direct.text,/the commanders and the trumpets/);
        assert.match(gr(14).layers.direct.text,/the singers and the trumpets/);
    }


    if (idIndex.has("mt/wlc/2Kgs/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/2Kgs/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/2Kgs/12/"+n);
        const opening=idIndex.get("lxx/swete/2Kgs/11/21");
        const m=n=>correspondence.find(x=>x.mapping_id==="2kgs-12-"+n);
        assert.deepEqual(m(1).lxx,[opening.id]);
        assert.equal(m(1).relation,"partial");
        assert.deepEqual(m(2).lxx,[gr(1).id]);
        assert.deepEqual(m(22).lxx,[gr(21).id]);
        assert.match(mt(1).layers.direct.text,/seven years old/);
        assert.doesNotMatch(opening.layers.direct.text,/seven/);
        assert.match(mt(2).layers.direct.text,/Zibiah/);
        assert.match(gr(1).layers.direct.text,/Abia/);
        assert.deepEqual(mt(10).readings.map(x=>x.qere.upstream_id),["12GsM"]);
        assert.deepEqual(mt(12).readings.map(x=>x.qere.upstream_id),["12L8L","124Hh"]);
        assert.match(mt(17).layers.direct.text,/were not brought/);
        assert.match(gr(16).layers.direct.text,/whatever was brought/);
        assert.match(gr(8).layers.direct.text,/abomination of the house/);
    }


    if (idIndex.has("mt/wlc/2Kgs/13/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/13/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/seventeen years/);
        assert.match(gr(1).layers.direct.text,/seven years and ten years/);
        assert.match(mt(5).layers.direct.text,/a deliverer/);
        assert.match(gr(5).layers.direct.text,/deliverance/);
        assert.deepEqual(mt(6).readings.map(x=>x.qere.upstream_id),["12T4o"]);
        assert.match(mt(7).layers.direct.text,/ten chariots/);
        assert.doesNotMatch(gr(7).layers.direct.text,/ten chariots/);
        assert.match(mt(13).layers.direct.text,/Jeroboam sat on his throne/);
        assert.match(gr(13).layers.direct.text,/Jeroboam sat with his fathers/);
        assert.match(mt(17).layers.direct.text,/Shoot.*he shot/);
        assert.doesNotMatch(gr(17).layers.direct.text,/he shot/);
        assert.match(mt(18).layers.direct.text,/Take the arrows/);
        assert.match(gr(18).layers.direct.text,/Take bows/);
    }


    if (idIndex.has("mt/wlc/2Kgs/14/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/14/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[2,"12rrT"],[6,"12ywD"],[7,"12yHv"],[12,"12frk"],[13,"12zbT"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(2).layers.direct.text,/twenty-five years old/);
        assert.doesNotMatch(gr(2).layers.direct.text,/twenty-five/);
        assert.match(mt(9).layers.direct.text,/an animal of the field/);
        assert.match(gr(9).layers.direct.text,/the creatures of the field/);
        assert.match(mt(13).layers.direct.text,/son of Ahaziah/);
        assert.match(gr(13).layers.direct.text,/son of Joachas/);
        const m=correspondence.find(x=>x.mapping_id==="2kgs-14-28");
        assert.deepEqual(m.mt,[mt(28).id,mt(29).id]);
        assert.deepEqual(m.lxx,[gr(28).id]);
        assert.equal(m.relation,"partial");
        assert.match(mt(29).layers.direct.text,/Zechariah/);
        assert.match(gr(28).layers.direct.text,/Azariah/);
    }


    if (idIndex.has("mt/wlc/2Kgs/15/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/15/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(5).layers.direct.text,/separate house and Jotham/);
        assert.match(gr(5).layers.direct.text,/Haffousoth and Jonathan/);
        assert.match(mt(13).layers.direct.text,/for a month/);
        assert.match(gr(13).layers.direct.text,/for days/);
        assert.deepEqual(gr(17).source_tokens.find(x=>x.surface==="ἐβασίΜαναὴμ").components.map(x=>x.surface),["ἐβασί","Μαναὴμ"]);
        assert.deepEqual(mt(25).readings.map(x=>x.qere.upstream_id),["12jPZ"]);
        assert.match(mt(25).layers.direct.text,/from the Gileadites/);
        assert.match(gr(25).layers.direct.text,/from the four hundred/);
        assert.match(mt(27).layers.direct.text,/fifty-second year/);
        assert.match(gr(27).layers.direct.text,/fiftieth, fifty-second year/);
        assert.match(mt(30).layers.direct.text,/Jotham, son of Uzziah/);
        assert.match(gr(30).layers.direct.text,/Ioatham, son of Achaz/);
        assert.match(gr(35).layers.direct.text,/upper gate of the Lord, the upper/);
    }


    if (idIndex.has("mt/wlc/2Kgs/16/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/16/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[6,"128XN"],[15,"12zJN"],[17,"12XUn"],[18,"12PHM"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(6).readings[0].ketiv.surface,/ארמים/);
        assert.match(mt(6).layers.direct.text,/the Edomites came/);
        assert.match(gr(6).layers.direct.text,/the Idumaeans came/);
        assert.match(mt(8).layers.direct.text,/as a bribe/);
        assert.match(gr(8).layers.direct.text,/as gifts/);
        assert.match(mt(9).layers.direct.text,/to Kir/);
        assert.doesNotMatch(gr(9).layers.direct.text,/Kir/);
        assert.deepEqual(gr(12).source_tokens.find(x=>x.surface==="θυσιακαὶ").components.map(x=>x.surface),["θυσια","καὶ"]);
        assert.match(mt(15).layers.direct.text,/for me to inquire/);
        assert.match(gr(15).layers.direct.text,/for me in the morning/);
        assert.match(mt(20).layers.direct.text,/Hezekiah/);
        assert.doesNotMatch(gr(20).layers.direct.text,/Hezekiah/);
    }


    if (idIndex.has("mt/wlc/2Kgs/17/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/17/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,ids] of [[13,["12z6T"]],[16,["12a9C"]],[21,["12gFy"]],[31,["12eQ5","12ew3"]]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),ids);
        assert.match(mt(4).layers.direct.text,/to So, the king of Egypt/);
        assert.match(gr(4).layers.direct.text,/to Segor, king of Egypt/);
        assert.match(mt(7).layers.direct.text,/sinned against Yahweh/);
        assert.match(gr(7).layers.direct.text,/Israel… the Lord their God/);
        assert.match(mt(18).layers.direct.text,/my presence/);
        assert.match(gr(18).layers.direct.text,/his presence/);
        const compound=gr(26).source_tokens.find(x=>x.surface==="ἀντεκάθισας").components[0];
        const replacement=gr(26).edges.find(e=>e.target_layer==="direct"&&e.source_ids.includes(compound.id));
        assert.deepEqual(replacement.source_ids,[compound.id]);
        assert.deepEqual(replacement.target_ids.map(id=>gr(26).layers.direct.tokens.find(t=>t.id===id).surface),["you","settled","in","place","of","others"]);
        assert.deepEqual(gr(30).source_tokens.find(x=>x.surface==="Ῥοοἱ").components.map(x=>x.surface),["Ῥο","οἱ"]);
        const markup=gr(34).source_tokens.find(x=>x.surface.trim()==='"/>');
        assert.deepEqual(markup.components,[]);
        assert.ok(!gr(34).edges.some(e=>e.source_ids.includes(markup.id)));
        assert.match(mt(34).layers.direct.text,/They do not fear Yahweh/);
        assert.match(gr(34).layers.direct.text,/They fear and they do/);
        assert.match(mt(35).layers.direct.text,/you shall not bow down/);
        assert.match(gr(35).layers.direct.text,/and you shall bow down/);
    }


    if (idIndex.has("mt/wlc/2Kgs/18/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/18/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/Abi/);
        assert.match(gr(2).layers.direct.text,/Abou/);
        assert.match(mt(4).layers.direct.text,/Nehushtan/);
        assert.match(gr(4).layers.direct.text,/Nesthalei/);
        assert.match(mt(11).layers.direct.text,/deported Israel to Assyria/);
        assert.match(gr(11).layers.direct.text,/deported Samaria to the Assyrians/);
        const components=(n,s)=>gr(n).source_tokens.find(t=>t.surface===s).components.map(c=>c.surface);
        assert.deepEqual(components(14,"ἀπ’ἐμοῦ"),["ἀπ’","ἐμοῦ"]);
        assert.deepEqual(components(14,"ἐπ’ἐμὲ"),["ἐπ’","ἐμὲ"]);
        assert.match(mt(15).layers.direct.text,/treasuries/);
        assert.equal(gr(15).layers.direct.text,"And Hezekiah gave all the silver.");
        const readings=mt(27).readings;
        assert.deepEqual(readings.map(x=>x.qere.upstream_id),["1247T","12cPo"]);
        assert.deepEqual(readings[1].qere.components.map(x=>x.upstream_id),["12cPo","12HCo"]);
        assert.equal(readings[1].qere.surface,readings[1].qere.components.map(x=>x.surface).join(" "));
        assert.match(mt(32).layers.direct.text,/Yahweh will deliver us/);
        assert.match(gr(32).layers.direct.text,/The Lord will rescue you/);
        assert.match(mt(37).layers.direct.text,/words of Rabshakeh/);
        assert.match(gr(37).layers.direct.text,/son of Saphan/);
        const header=gr(37).source_tokens.find(t=>t.surface.trim()==="XIX");
        assert.deepEqual(header.components,[]);
        assert.ok(!gr(37).edges.some(e=>e.source_ids.includes(header.id)));
    }


    if (idIndex.has("mt/wlc/2Kgs/19/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/19/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        const printed=gr(1).source_tokens[0], king=gr(1).source_tokens[1];
        assert.equal(printed.surface,"XIX");
        assert.equal(king.surface,"βασιλεὺς");
        assert.equal(printed.end,king.start);
        assert.deepEqual(printed.components,[]);
        assert.match(mt(1).layers.direct.text,/heard it/);
        assert.doesNotMatch(gr(1).layers.direct.text,/heard/);
        assert.match(mt(14).layers.direct.text,/spread it out/);
        assert.match(gr(14).layers.direct.text,/unrolled them/);
        assert.equal(mt(23).readings[0].qere.upstream_id,"12F7i");
        assert.match(mt(23).layers.direct.text,/my chariot force/);
        assert.match(gr(23).layers.direct.text,/the multitude of my chariots/);
        assert.doesNotMatch(mt(31).layers.direct.text,/hosts/);
        assert.match(gr(31).layers.direct.text,/Lord of hosts/);
        assert.match(mt(35).layers.direct.text,/eighty-five thousand/);
        assert.doesNotMatch(gr(35).layers.direct.text,/thousand/);
        assert.doesNotMatch(mt(37).layers.direct.text,/his sons/);
        assert.match(gr(37).layers.direct.text,/his sons/);
        const marker=gr(37).source_tokens.find(t=>t.surface.trim()==="B");
        assert.deepEqual(marker.components,[]);
        assert.ok(!gr(37).edges.some(e=>e.source_ids.includes(marker.id)));
    }


    if (idIndex.has("mt/wlc/2Kgs/20/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/20/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.equal(mt(4).readings[0].qere.upstream_id,"12kL7");
        assert.match(mt(4).layers.direct.text,/middle city/);
        assert.match(gr(4).layers.direct.text,/courtyard/);
        assert.match(mt(5).layers.direct.text,/third day/);
        assert.doesNotMatch(gr(5).layers.direct.text,/third/);
        assert.match(mt(6).layers.direct.text,/fifteen years/);
        assert.doesNotMatch(gr(6).layers.direct.text,/years/);
        assert.match(mt(11).layers.direct.text,/steps of Ahaz/);
        assert.doesNotMatch(gr(11).layers.direct.text,/Ahaz/);
        assert.match(mt(13).layers.direct.text,/Hezekiah listened/);
        assert.match(gr(13).layers.direct.text,/Hezekiah rejoiced/);
        assert.equal(mt(18).readings[0].qere.upstream_id,"12Uf2");
        assert.match(mt(18).layers.direct.text,/some of your sons/);
        assert.doesNotMatch(gr(18).layers.direct.text,/some of/);
        assert.match(mt(19).layers.direct.text,/peace and faithfulness/);
        assert.doesNotMatch(gr(19).layers.direct.text,/peace/);
    }


    if (idIndex.has("mt/wlc/2Kgs/21/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/21/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Hephzibah/);
        assert.match(gr(1).layers.direct.text,/Opheiba/);
        assert.deepEqual(gr(3).source_tokens.find(x=>x.surface==="ἁκατέσπασεν").components.map(x=>x.surface),["ἁ","κατέσπασεν"]);
        assert.match(mt(3).layers.direct.text,/altars for the Baal/);
        assert.match(gr(3).layers.direct.text,/an altar to the Baal/);
        assert.match(mt(6).layers.direct.text,/his son pass through/);
        assert.match(gr(6).layers.direct.text,/his sons through/);
        assert.equal(mt(12).readings[0].qere.upstream_id,"12FsX");
        assert.match(mt(13).layers.direct.text,/the dish/);
        assert.match(gr(13).layers.direct.text,/alabaster vessel/);
        assert.match(mt(19).layers.direct.text,/Amon was/);
        assert.match(gr(19).layers.direct.text,/Amos was/);
        assert.match(mt(24).layers.direct.text,/against the king Amon/);
        assert.doesNotMatch(gr(24).layers.direct.text,/king Amon/);
        assert.match(mt(26).layers.direct.text,/he buried him/);
        assert.match(gr(26).layers.direct.text,/they buried him/);
    }


    if (idIndex.has("mt/wlc/2Kgs/22/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/22/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Jedidah/);
        assert.match(gr(1).layers.direct.text,/Iedeia/);
        assert.match(gr(3).layers.direct.text,/eighth month/);
        assert.doesNotMatch(mt(3).layers.direct.text,/eighth month/);
        assert.match(mt(4).layers.direct.text,/tally the silver/);
        assert.match(gr(4).layers.direct.text,/seal the silver/);
        assert.deepEqual(mt(5).readings.map(x=>x.qere.upstream_id),["124SL","12wRc"]);
        assert.match(mt(14).layers.direct.text,/the wife of Shallum/);
        assert.match(gr(14).layers.direct.text,/the mother of Selleim/);
        assert.match(mt(20).layers.direct.text,/brought back a report/);
        assert.doesNotMatch(gr(20).layers.direct.text,/a report/);
        const marker=gr(20).source_tokens.find(t=>t.surface.trim()==="XXIII");
        assert.deepEqual(marker.components,[]);
        assert.ok(!gr(20).edges.some(e=>e.source_ids.includes(marker.id)));
    }


    if (idIndex.has("mt/wlc/2Kgs/23/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/23/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        const [heading,word]=gr(1).source_tokens;
        assert.equal(heading.surface,"XXIII");
        assert.deepEqual(heading.components,[]);
        assert.equal(heading.end,word.start);
        assert.equal(word.surface,"ἐπέστρεψαν");
        assert.match(gr(1).layers.direct.text,/The kings brought back the report/);
        const q=(n)=>mt(n).readings.map(x=>x.qere.upstream_id);
        assert.deepEqual(q(10),["12X2W"]); assert.deepEqual(q(33),["12QiP"]); assert.deepEqual(q(36),["12aJ7"]);
        assert.match(mt(10).layers.direct.text,/so that no one/);
        assert.doesNotMatch(gr(10).layers.direct.text,/no one/);
        assert.match(mt(21).layers.direct.text,/your God/);
        assert.match(gr(21).layers.direct.text,/our God/);
        assert.match(mt(31).layers.direct.text,/twenty-three years old/);
        assert.match(gr(31).layers.direct.text,/^And he reigned in Jerusalem for three months/);
        assert.ok(!gr(31).source_tokens.some(t=>["om","pr","γνωριστας"].includes(t.surface)));
        assert.match(mt(33).layers.direct.text,/a talent of gold/);
        assert.match(gr(33).layers.direct.text,/one hundred talents of gold/);
        const finalMarker=gr(37).source_tokens.find(t=>t.surface.trim()==="XXIV");
        assert.deepEqual(finalMarker.components,[]);
        assert.match(gr(37).layers.direct.text,/Nebuchadnezzar/);
    }


    if (idIndex.has("mt/wlc/2Kgs/24/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/24/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        const [heading,word]=gr(1).source_tokens;
        assert.equal(heading.surface,"XXIV");
        assert.deepEqual(heading.components,[]);
        assert.equal(heading.end,word.start);
        assert.equal(word.surface,"καὶ");
        for(const [n,id] of [[10,"12QFD"],[14,"12zc4"],[15,"1258m"],[18,"12Q7w"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(8).layers.direct.text,/Jehoiachin/);
        assert.match(mt(8).layers.direct.text,/three months/);
        assert.match(gr(8).layers.direct.text,/Joakeim/);
        assert.doesNotMatch(gr(8).layers.direct.text,/three months/);
        assert.match(mt(10).layers.direct.text,/the servants of Nebuchadnezzar/);
        assert.doesNotMatch(gr(10).layers.direct.text,/servants/);
        assert.match(mt(17).layers.direct.text,/his uncle/);
        assert.match(gr(17).layers.direct.text,/his son/);
        assert.match(gr(20).layers.direct.text,/ninth year of his reign/);
        assert.doesNotMatch(mt(20).layers.direct.text,/ninth year/);
        assert.equal(correspondence.find(m=>m.mapping_id==="2kgs-24-20").relation,"partial");
        const finalMarker=gr(20).source_tokens.find(t=>t.surface.trim()==="XXV");
        assert.deepEqual(finalMarker.components,[]);
    }


    if (idIndex.has("mt/wlc/2Kgs/25/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Kgs/25/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        const [heading,word]=gr(1).source_tokens;
        assert.equal(heading.surface,"XXV");
        assert.deepEqual(heading.components,[]);
        assert.equal(heading.end,word.start);
        assert.equal(word.surface,"πᾶσα");
        const map=n=>correspondence.find(m=>m.mapping_id==="2kgs-25-"+n);
        for(const n of [1,2,3,4,5]) assert.equal(map(n).relation,"partial");
        assert.equal(map(10).relation,"unmatched");
        assert.deepEqual(map(10).mt,[mt(10).id]);
        assert.deepEqual(map(10).lxx,[]);
        assert.equal(gr(10),undefined);
        assert.equal(mt(17).readings[0].qere.upstream_id,"12YoY");
        assert.match(mt(17).layers.direct.text,/pomegranates/);
        assert.doesNotMatch(gr(17).layers.direct.text,/pomegranates/);
        const parts=(token)=>gr(27).source_tokens.find(x=>x.surface===token).components.map(c=>c.surface);
        assert.deepEqual(parts("τῷἐνιαυτῷ"),["τῷ","ἐνιαυτῷ"]);
        assert.deepEqual(parts("Ιουδακαὶ"),["Ιουδα","καὶ"]);
        assert.match(gr(27).layers.direct.text,/Ioakim/);
        assert.match(mt(27).layers.direct.text,/Jehoiachin/);
    }


    if (idIndex.has("mt/wlc/1Chr/1/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/1/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[11,"13bmv"],[46,"13V8b"],[51,"13mGU"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-1-"+n);
        for(const [n,through] of [[11,16],[18,23]]) {
            assert.equal(map(n).relation,"unmatched");
            assert.deepEqual(map(n).lxx,[]);
            for(let i=n;i<=through;i++) assert.equal(gr(i),undefined);
            assert.deepEqual(map(n).mt,Array.from({length:through-n+1},(_,i)=>mt(n+i).id));
        }
        assert.equal(gr(48),undefined);
        assert.equal(map(47).relation,"partial");
        assert.deepEqual(map(47).mt,[47,48,49,50,51].map(n=>mt(n).id));
        assert.deepEqual(map(47).lxx,[47,49,50,51].map(n=>gr(n).id));
        assert.match(gr(51).layers.direct.text,/Samaa from Masekkas reigned/);
        assert.match(mt(10).layers.direct.text,/a mighty man/);
        assert.match(gr(10).layers.direct.text,/a giant hunter/);
        const numeral=gr(10).source_tokens.find(t=>t.surface==="0·");
        assert.deepEqual(numeral.components,[]);
        assert.match(gr(10).source_text,/Νεβρώδ0·/);
        assert.ok(!gr(10).edges.some(e=>e.source_ids.includes(numeral.id)));
        assert.match(gr(54).source_text,/Ζαφωείν·οὗτοι/);
        const joined=gr(54).source_tokens.findIndex(t=>t.surface==="Ζαφωείν");
        const [name,dot,pronoun]=gr(54).source_tokens.slice(joined,joined+3);
        assert.deepEqual(dot.components,[]);
        assert.equal(name.end,dot.start);
        assert.equal(dot.end,pronoun.start);
        assert.equal(pronoun.surface,"οὗτοι");
        const deaths=gr(51).source_tokens.filter(t=>t.surface==="ἀπέθανεν");
        const died=gr(51).layers.direct.tokens.filter(t=>t.surface==="died");
        assert.equal(deaths.length,3);
        assert.equal(died.length,3);
        for(const [i,t] of died.entries()) {
            const active=highlight(gr(51),t.id);
            for(const [j,v] of deaths.entries()) assert.equal(active.has(v.components[0].id),i===j);
        }
    }


    if (idIndex.has("mt/wlc/1Chr/2/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/2/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[16,"13yP1"],[55,"13xKf"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        assert.match(mt(16).layers.direct.text,/sisters were Zeruiah and Abigail/);
        assert.match(gr(16).layers.direct.text,/sister was Sarouia/);
        assert.doesNotMatch(gr(16).layers.direct.text,/Abigail/);
        assert.match(mt(24).layers.direct.text,/in Caleb Ephrathah/);
        assert.match(gr(24).layers.direct.text,/Caleb came into Ephratha/);
        const fused=gr(9).source_tokens.find(t=>t.surface==="καὶυἱοὶ");
        assert.deepEqual(fused.components.map(t=>t.surface),["καὶ","υἱοὶ"]);
        assert.equal(fused.components[0].end,fused.components[1].start);
        const first=gr(9).layers.direct.tokens.find(t=>t.surface==="And");
        const sons=gr(9).layers.direct.tokens.find(t=>t.surface==="sons");
        assert.ok(highlight(gr(9),first.id).has(fused.components[0].id));
        assert.ok(!highlight(gr(9),first.id).has(fused.components[1].id));
        assert.ok(highlight(gr(9),sons.id).has(fused.components[1].id));
        assert.ok(!highlight(gr(9),sons.id).has(fused.components[0].id));
        assert.match(gr(9).layers.direct.text,/Chabel and Aram/);
        assert.doesNotMatch(mt(9).layers.direct.text,/Aram/);
        assert.match(mt(38).layers.direct.text,/fathered Jehu/);
        assert.match(gr(38).layers.direct.text,/fathered Jesous/);
        assert.match(gr(50).layers.direct.text,/The sons of Hor/);
        assert.match(mt(50).layers.direct.text,/son of Hur/);
        for (const n of [9,16,24,38,50]) {
            assert.equal(correspondence.find(m=>m.mapping_id==="1chr-2-"+n).relation,"partial");
        }
    }


    if (idIndex.has("mt/wlc/1Chr/3/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/3/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const n of [1,4,19,21])
            assert.equal(correspondence.find(m=>m.mapping_id==="1chr-3-"+n).relation,"partial");
        assert.match(mt(1).layers.direct.text,/Jezreelite woman/);
        assert.match(gr(1).layers.direct.text,/Israelite woman/);
        assert.match(mt(4).layers.direct.text,/seven years and six months/);
        assert.doesNotMatch(gr(4).layers.direct.text,/seven years|six months/);
        assert.match(mt(19).layers.direct.text,/sons of Pedaiah: Zerubbabel/);
        assert.match(gr(19).layers.direct.text,/sons of Salathel: Zorobabel/);
        assert.match(mt(21).layers.direct.text,/sons of Rephaiah/);
        assert.match(gr(21).layers.direct.text,/Raphal, his son/);
        assert.deepEqual(mt(24).readings.map(x=>x.qere.upstream_id),["13Gjw"]);
        const mark=gr(24).source_tokens.find(t=>t.surface===" ¹");
        const odolia=gr(24).source_tokens.find(t=>t.surface==="Οδολιὰ");
        assert.deepEqual(mark.components,[]);
        assert.equal(mark.end,odolia.start);
        assert.match(gr(24).source_text,/¹Οδολιὰ/);
        assert.ok(!gr(24).edges.some(e=>e.source_ids.includes(mark.id)));
        const source=gr(11).source_tokens.filter(t=>t.surface==="υἱὸς");
        const son=gr(11).layers.direct.tokens.filter(t=>t.surface==="son");
        assert.equal(source.length,3);
        assert.equal(son.length,3);
        for(const [i,t] of son.entries()) {
            const active=highlight(gr(11),t.id);
            for(const [j,v] of source.entries()) assert.equal(active.has(v.components[0].id),i===j);
        }
    }


    if (idIndex.has("mt/wlc/1Chr/4/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/4/"+n);
        const mt=n=>r("mt/wlc",n),gr=n=>r("lxx/swete",n);
        for (const [n,id] of [[7,"13aWe"],[20,"134i9"],[41,"13ojQ"]])
            assert.deepEqual(mt(n).readings.map(x=>x.qere.upstream_id),[id]);
        const mark=gr(9).source_tokens.find(t=>t.surface===" |");
        assert.deepEqual(mark.components,[]);
        assert.match(gr(9).source_text,/ὡς \| γάιβης/);
        assert.ok(!gr(9).edges.some(e=>e.source_ids.includes(mark.id)));
        assert.match(mt(9).layers.direct.text,/in pain/);
        assert.doesNotMatch(gr(9).layers.direct.text,/pain/);
        assert.match(mt(10).layers.direct.text,/keep me from harm/);
        assert.match(gr(10).layers.direct.text,/provide knowledge so as not to humble me/);
        assert.match(mt(26).layers.direct.text,/Hammuel/);
        assert.match(gr(26).layers.direct.text,/^Semeei, his son\.$/);
        assert.match(mt(27).layers.direct.text,/six daughters/);
        assert.match(gr(27).layers.direct.text,/three daughters/);
        assert.match(mt(39).layers.direct.text,/Gedor/);
        assert.match(gr(39).layers.direct.text,/Gerara/);
        assert.match(mt(41).layers.direct.text,/their tents/);
        assert.match(gr(41).layers.direct.text,/their houses/);
        assert.match(mt(43).layers.direct.text,/lived there until this day/);
        assert.doesNotMatch(gr(43).layers.direct.text,/lived there/);
    }


    if (idIndex.has("mt/wlc/1Chr/5/1")) {
        const r=(ed,c,n)=>idIndex.get(ed+"/1Chr/"+c+"/"+n);
        const mt=n=>r("mt/wlc",5,n), gr=(c,n)=>r("lxx/swete",c,n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-5-"+n);
        assert.match(mt(1).layers.direct.text,/defiled his father’s beds/);
        assert.match(mt(1).layers.direct.text,/birthright was given to the sons of Joseph/);
        assert.match(gr(5,1).layers.direct.text,/he gave his blessing to his son Joseph/);
        assert.deepEqual(map(7).mt,[mt(7).id,mt(8).id]);
        assert.deepEqual(map(7).lxx,[gr(5,7).id,gr(5,8).id]);
        assert.match(gr(5,7).layers.direct.text,/Balek, son of Ozouz/);
        assert.doesNotMatch(gr(5,8).layers.direct.text,/Balek/);
        assert.match(mt(13).layers.direct.text,/seven in all/);
        assert.match(gr(5,13).layers.direct.text,/eight in all/);
        assert.match(mt(21).layers.direct.text,/fifty thousand of their camels/);
        assert.match(gr(5,21).layers.direct.text,/five thousand camels/);
        assert.match(mt(26).layers.direct.text,/Hara/);
        assert.doesNotMatch(gr(5,26).layers.direct.text,/Hara/);
        for(let n=27;n<=41;n++) {
            assert.deepEqual(map(n).mt,[mt(n).id]);
            assert.deepEqual(map(n).lxx,[gr(6,n-26).id]);
        }
        assert.equal(gr(5,27),undefined);
        assert.match(gr(6,10).source_text,/ῳᾠκοδόμησεν/);
        assert.match(mt(41).layers.direct.text,/when Yahweh exiled/);
        assert.doesNotMatch(gr(6,15).layers.direct.text,/Yahweh/);
    }


    if (idIndex.has("mt/wlc/1Chr/6/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/6/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-6-"+n);
        assert.deepEqual(map(1).lxx,[gr(16).id]);
        assert.match(gr(16).source_text,/Υἰ ἱοὶ/);
        assert.match(gr(16).layers.direct.text,/^The sons of Levi:/);
        assert.deepEqual(mt(11).readings.map(q=>q.qere.upstream_id),["13cnB"]);
        assert.deepEqual(mt(20).readings.map(q=>q.qere.upstream_id),["13896"]);
        assert.deepEqual(gr(20).source_tokens.find(t=>t.surface==="Λοβενεὶυἱῷ").components.map(t=>t.surface),["Λοβενεὶ","υἱῷ"]);
        assert.match(mt(17).layers.direct.text,/with song/);
        assert.match(gr(32).layers.direct.text,/with instruments/);
        assert.deepEqual(map(42).mt,[mt(42).id,mt(43).id]);
        assert.deepEqual(map(42).lxx,[gr(57).id,gr(58).id]);
        assert.match(gr(58).layers.direct.text,/Jeththar/);
        assert.match(mt(48).layers.direct.text,/tribe of Gad/);
        assert.match(gr(63).layers.direct.text,/tribe of Dan/);
        assert.equal(gr(73),undefined);
        assert.equal(map(58).relation,"unmatched");
        assert.deepEqual(map(58).lxx,[]);
        assert.match(gr(72).layers.direct.text,/Dabor/);
        const joined=gr(76).source_tokens.find(t=>t.surface==="καὶτὰ");
        assert.deepEqual(joined.components.map(t=>t.surface),["καὶ","τὰ"]);
        const withToken=gr(76).layers.direct.tokens.find(t=>t.surface==="with");
        const active=highlight(gr(76),withToken.id);
        assert.ok(active.has(joined.components[0].id));
        assert.ok(!active.has(joined.components[1].id));
        assert.match(mt(63).layers.direct.text,/east of the Jordan/);
        assert.match(gr(78).layers.direct.text,/west of the Jordan/);
        assert.deepEqual(map(66).lxx,[gr(81).id]);
    }


    if (idIndex.has("mt/wlc/1Chr/7/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/7/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-7-"+n);
        for (const [n,ids] of [[1,["13D5E"]],[10,["13tTX"]],[31,["13cpy"]],[34,["13grp","133iU"]]])
            assert.deepEqual(mt(n).readings.map(q=>q.qere.upstream_id),ids);
        for(const n of [16,20]) {
            assert.equal(map(n).relation,"partial");
            assert.deepEqual(map(n).mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(map(n).lxx,[gr(n).id,gr(n+1).id]);
        }
        assert.match(mt(21).layers.direct.text,/killed them/);
        assert.match(gr(21).layers.direct.text,/killed him/);
        assert.match(mt(24).layers.direct.text,/his daughter was Sheerah, and she built/);
        assert.match(gr(24).layers.direct.text,/the sons of Ozan: Seera/);
        assert.doesNotMatch(gr(24).layers.direct.text,/daughter/);
        assert.match(gr(29).layers.direct.text,/Balad/);
        assert.doesNotMatch(mt(29).layers.direct.text,/Balad/);
        const chunks=["ἀνα","τολὰς"].map(form=>gr(28).source_tokens.find(t=>t.surface===form));
        const east=gr(28).layers.direct.tokens.find(t=>t.surface==="east");
        const active=highlight(gr(28),east.id);
        for (const t of chunks) assert.ok(active.has(t.components[0].id));
    }


    if (idIndex.has("mt/wlc/1Chr/8/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/8/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(25).readings.map(q=>q.qere.upstream_id),["13KVb"]);
        const heading=gr(6).source_tokens.find(t=>t.surface==="οὗτοιυἱοὶ");
        assert.deepEqual(heading.components.map(c=>c.surface),["οὗτοι","υἱοὶ"]);
        const [these]=gr(6).layers.direct.tokens.filter(t=>t.surface==="These");
        const sons=gr(6).layers.direct.tokens.find(t=>t.surface==="sons");
        assert.ok(highlight(gr(6),these.id).has(heading.components[0].id));
        assert.ok(!highlight(gr(6),these.id).has(heading.components[1].id));
        assert.ok(highlight(gr(6),sons.id).has(heading.components[1].id));
        assert.match(mt(7).layers.direct.text,/exiled them/);
        assert.doesNotMatch(gr(7).layers.direct.text,/exiled them/);
        assert.match(mt(12).layers.direct.text,/Ono and Lod/);
        assert.doesNotMatch(gr(12).layers.direct.text,/Lod/);
        assert.match(mt(30).layers.direct.text,/his son, the firstborn/);
        assert.match(gr(30).layers.direct.text,/her son, the firstborn/);
        assert.match(gr(32).source_text,/Σεμαά.καὶ/);
        const i=gr(32).source_tokens.findIndex(t=>t.surface==="Σεμαά");
        const [name,dot,conjunction]=gr(32).source_tokens.slice(i,i+3);
        assert.equal(name.end,dot.start);
        assert.equal(dot.end,conjunction.start);
        assert.deepEqual(dot.components,[]);
        const mark=gr(35).source_tokens.find(t=>t.surface===" ᵇ");
        assert.deepEqual(mark.components,[]);
        assert.match(gr(35).source_text,/ᵇερέε/);
        assert.ok(!gr(35).edges.some(e=>e.source_ids.includes(mark.id)));
        assert.match(mt(38).layers.direct.text,/Azrikam, Bocheru/);
        assert.match(gr(38).layers.direct.text,/Ezreikai, his firstborn/);
        const ordinal=gr(39).source_tokens.find(t=>t.surface==="ὁδεύτερος");
        assert.deepEqual(ordinal.components.map(t=>t.surface),["ὁ","δεύτερος"]);
    }


    if (idIndex.has("mt/wlc/1Chr/9/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/9/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const q=mt(4).readings[0];
        assert.equal(q.ketiv.upstream_id,"1339a");
        assert.deepEqual(q.qere.components.map(t=>t.upstream_id),["132VQ","13gJa"]);
        assert.deepEqual(mt(4).source_tokens.find(t=>t.upstream_id==="1339a").components.map(t=>t.surface),["בני","מן"]);
        assert.deepEqual(mt(33).readings.map(t=>t.qere.upstream_id),["13oGq"]);
        assert.deepEqual(mt(35).readings.map(t=>t.qere.upstream_id),["13CrC"]);
        const parts=gr(1).source_tokens.find(t=>t.surface==="καίοι").components;
        assert.deepEqual(parts.map(t=>t.surface),["καί","οι"]);
        const resettled=gr(1).layers.direct.tokens.find(t=>t.surface==="resettled");
        const matched=highlight(gr(1),resettled.id);
        assert.ok(!matched.has(parts[0].id));
        assert.ok(matched.has(parts[1].id));
        assert.ok(matched.has(gr(1).source_tokens.find(t=>t.surface==="κισθέντων").components[0].id));
        assert.match(mt(20).layers.direct.text,/Yahweh was with him/);
        assert.match(gr(20).layers.direct.text,/these were with him/);
        assert.match(mt(28).layers.direct.text,/brought them out/);
        assert.doesNotMatch(gr(28).layers.direct.text,/bring them out/);
        assert.match(gr(31).layers.direct.text,/of the high priest/);
        assert.doesNotMatch(mt(31).layers.direct.text,/high priest/);
        assert.deepEqual(gr(39).source_tokens.find(t=>t.surface==="καὶτὸν").components.map(t=>t.surface),["καὶ","τὸν"]);
        assert.deepEqual(gr(44).source_tokens.find(t=>t.surface==="καὶταῦτα").components.map(t=>t.surface),["καὶ","ταῦτα"]);
        assert.match(mt(44).layers.direct.text,/Azrikam, Bocheru/);
        assert.match(gr(44).layers.direct.text,/Esdreikan, his firstborn/);
    }


    if (idIndex.has("mt/wlc/1Chr/10/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/10/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(3).layers.direct.text,/found him/);
        assert.match(gr(3).layers.direct.text,/found them/);
        assert.match(mt(5).layers.direct.text,/the sword and died/);
        assert.match(gr(5).layers.direct.text,/his sword\.$/);
        assert.match(mt(10).layers.direct.text,/his equipment in the house of their gods/);
        assert.match(gr(10).layers.direct.text,/their equipment in the house of their god,/);
        assert.match(mt(10).layers.direct.text,/his skull in the house of Dagon/);
        assert.match(gr(10).layers.direct.text,/his head in the house of Dagon/);
        assert.match(mt(12).layers.direct.text,/under the terebinth/);
        assert.match(gr(12).layers.direct.text,/under the oak/);
        assert.deepEqual(gr(12).source_tokens.find(t=>t.surface==="καὐτὰ").components.map(t=>t.surface),["κα","ὐτὰ"]);
        assert.doesNotMatch(mt(13).layers.direct.text,/Samuel/);
        assert.match(gr(13).layers.direct.text,/Samuel the prophet answered him/);
        const kept=gr(13).layers.direct.tokens.find(t=>t.surface==="keep");
        const active=highlight(gr(13),kept.id);
        for(const surf of ["ἐφύ","λαξεν"]) assert.ok(active.has(gr(13).source_tokens.find(t=>t.surface===surf).components[0].id));
    }

    if (idIndex.has("mt/wlc/1Chr/11/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/11/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        for(const [n,id] of [[11,"13eUm"],[17,"13yML"],[20,"13WV1"],[44,"13JnZ"]])
            assert.deepEqual(mt(n).readings.map(q=>q.qere.upstream_id),[id]);
        assert.match(mt(4).layers.direct.text,/David and all Israel/);
        assert.match(gr(4).layers.direct.text,/the king and his men/);
        assert.match(mt(8).layers.direct.text,/Millo.*Joab/);
        assert.doesNotMatch(gr(8).layers.direct.text,/Millo|Joab/);
        assert.match(mt(14).layers.direct.text,/they took their stand/);
        assert.match(gr(14).layers.direct.text,/he stood/);
        assert.match(mt(20).layers.direct.text,/he had no name/);
        assert.match(gr(20).layers.direct.text,/he was renowned/);
        assert.match(mt(38).layers.direct.text,/brother of Nathan/);
        assert.match(gr(38).layers.direct.text,/son of Nathan/);
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="όομφαίαν"));
        const thirty=gr(11).layers.direct.tokens.find(t=>t.surface==="thirty");
        const selected=highlight(gr(11),thirty.id);
        for(const surf of ["τριά","κοντα"])
            assert.ok(selected.has(gr(11).source_tokens.find(t=>t.surface===surf).components[0].id));
    }

    if (idIndex.has("mt/wlc/1Chr/12/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/12/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-12-"+n);
        for(const [n,id] of [[3,"13cLd"],[6,"13FpW"],[16,"13hNu"],[19,"13icS"]])
            assert.deepEqual(mt(n).readings.map(q=>q.qere.upstream_id),[id]);
        for(const [m,g] of [[4,4],[8,7]]) {
            assert.equal(map(m).relation,"partial");
            assert.deepEqual(map(m).mt,[mt(m).id,mt(m+1).id]);
            assert.deepEqual(map(m).lxx,[gr(g).id]);
        }
        assert.equal(gr(8),undefined);
        const digit=gr(7).source_tokens.find(t=>t.surface.trim()==="⁸");
        assert.equal(digit.components.length,0);
        assert.match(mt(18).layers.direct.text,/God of our fathers/);
        assert.match(gr(17).layers.direct.text,/God of your fathers/);
        assert.match(mt(19).layers.direct.text,/We are for you/);
        assert.match(gr(18).layers.direct.text,/Go, and your people/);
        assert.match(mt(34).layers.direct.text,/without a divided heart/);
        assert.match(gr(33).layers.direct.text,/not empty-handed/);
        assert.match(mt(36).layers.direct.text,/six hundred/);
        assert.match(gr(35).layers.direct.text,/eight hundred/);
        assert.deepEqual(map(41).lxx,[gr(40).id]);
        for(const [n,word,sources] of [[15,"east",["ἀνα","τολῶν"]],[39,"brothers",["ἀδελ","φοὶ"]]]) {
            const v=gr(n);
            const active=highlight(v,v.layers.direct.tokens.find(t=>t.surface===word).id);
            for(const surface of sources) assert.ok(active.has(v.source_tokens.find(t=>t.surface===surface).components[0].id));
        }
    }

    if (idIndex.has("mt/wlc/1Chr/13/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/13/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/our brothers/);
        assert.match(gr(2).layers.direct.text,/your brothers/);
        assert.match(mt(3).layers.direct.text,/we did not seek it/);
        assert.match(gr(3).layers.direct.text,/they did not seek it/);
        assert.match(mt(6).layers.direct.text,/to Baalah, to Kiriath Jearim/);
        assert.match(gr(6).layers.direct.text,/to the city of David/);
        assert.match(mt(7).layers.direct.text,/Uzza and Ahio/);
        assert.match(gr(7).layers.direct.text,/Oza and his brothers/);
        assert.match(mt(9).layers.direct.text,/threshing floor of Kidon/);
        assert.match(gr(9).layers.direct.text,/the calf tipped it/);
        assert.match(mt(11).layers.direct.text,/David was angry/);
        assert.match(gr(11).layers.direct.text,/David was disheartened/);
        assert.match(mt(14).layers.direct.text,/blessed the household of Obed Edom/);
        assert.match(gr(14).layers.direct.text,/blessed Adeddaram/);
        const send=gr(2).layers.direct.tokens.find(t=>t.surface==="send");
        const active=highlight(gr(2),send.id);
        for(const surface of ["ἀποστεί","λωμεν"]) assert.ok(active.has(gr(2).source_tokens.find(t=>t.surface===surface).components[0].id));
        const there=gr(10).layers.direct.tokens.filter(t=>t.surface==="there");
        const src=gr(10).source_tokens.filter(t=>["ἐκεῖ","εκει"].includes(t.surface)).map(t=>t.components[0].id);
        for(const [i,t] of there.entries()) {
            const picked=highlight(gr(10),t.id);
            assert.ok(picked.has(src[i]));
            assert.ok(!picked.has(src[1-i]));
        }
    }

    if (idIndex.has("mt/wlc/1Chr/14/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/14/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        for(const [n,id] of [[1,"13WLs"],[10,"13XTu"]])
            assert.deepEqual(mt(n).readings.map(q=>q.qere.upstream_id),[id]);
        assert.match(mt(2).layers.direct.text,/established him as king/);
        assert.doesNotMatch(gr(2).layers.direct.text,/as king/);
        assert.match(mt(3).layers.direct.text,/David fathered/);
        assert.match(gr(3).layers.direct.text,/were born to David/);
        assert.match(mt(10).layers.direct.text,/my hand\?/);
        assert.match(gr(10).layers.direct.text,/my hands\?/);
        assert.match(mt(11).layers.direct.text,/God broke through/);
        assert.match(gr(11).layers.direct.text,/He broke through/);
        assert.match(mt(14).layers.direct.text,/baca trees/);
        assert.match(gr(14).layers.direct.text,/pear trees/);
        assert.match(mt(16).layers.direct.text,/they struck/);
        assert.match(gr(16).layers.direct.text,/he struck/);
        const camp=gr(16).layers.direct.tokens.find(t=>t.surface==="camp");
        const active=highlight(gr(16),camp.id);
        for(const surf of ["παρεμ","βολὴν"])
            assert.ok(active.has(gr(16).source_tokens.find(t=>t.surface===surf).components[0].id));
    }

    if (idIndex.has("mt/wlc/1Chr/15/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/15/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(24).readings.map(q=>q.qere.upstream_id),["13r8i"]);
        assert.match(mt(2).layers.direct.text,/chose them to carry the ark/);
        assert.doesNotMatch(gr(2).layers.direct.text,/chose them to carry the ark/);
        assert.match(mt(5).layers.direct.text,/a hundred and twenty/);
        assert.match(gr(5).layers.direct.text,/a hundred and ten/);
        assert.match(mt(6).layers.direct.text,/two hundred and twenty/);
        assert.match(gr(6).layers.direct.text,/two hundred and fifty/);
        assert.match(mt(7).layers.direct.text,/a hundred and thirty/);
        assert.match(gr(7).layers.direct.text,/a hundred and fifty/);
        assert.ok(mt(13).source_tokens.some(t=>t.components.some(c=>c.surface==="מַ")));
        assert.ok(!mt(13).source_tokens.some(t=>t.surface.includes("exegesis")));
        assert.match(mt(15).layers.direct.text,/on their shoulders/);
        assert.match(gr(15).layers.direct.text,/according to the writing/);
        assert.ok(gr(15).source_tokens.some(t=>t.surface==="κιβαωτὸν"));
        assert.match(mt(18).layers.direct.text,/Zechariah, Ben/);
        assert.doesNotMatch(gr(18).layers.direct.text,/\bBen\b/);
        assert.match(mt(22).layers.direct.text,/instructed in the carrying/);
        assert.match(gr(22).layers.direct.text,/leader of the songs/);
        assert.match(mt(27).layers.direct.text,/an ephod of linen/);
        assert.match(gr(27).layers.direct.text,/a robe of fine linen on David/);
    }

    if (idIndex.has("mt/wlc/1Chr/16/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/16/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-16-"+n);
        assert.equal(gr(24),undefined);
        assert.equal(gr(39),undefined);
        assert.equal(map(24).relation,"unmatched");
        assert.deepEqual(map(24).lxx,[]);
        assert.deepEqual(map(39).lxx,[gr(93).id]);
        assert.ok(verses.indexOf(gr(38)) < verses.indexOf(gr(93)));
        assert.ok(verses.indexOf(gr(93)) < verses.indexOf(gr(40)));
        assert.match(gr(7).layers.direct.text,/A song:/);
        assert.ok(gr(8).source_text.startsWith("8Ἐξομολογεῖσθε"));
        assert.ok(gr(10).source_text.startsWith("10 αἰνεῖτε"));
        assert.ok(gr(11).source_text.startsWith("¹¹ζητήσατε"));
        assert.equal(gr(8).source_tokens[0].components.length,0);
        assert.match(mt(15).layers.direct.text,/^Remember his covenant/);
        assert.match(gr(15).layers.direct.text,/^We remember his covenant/);
        assert.match(mt(28).layers.direct.text,/families of the peoples/);
        assert.match(gr(28).layers.direct.text,/Father of the nations/);
        assert.ok(!gr(28).source_tokens.some(t=>t.surface==="B"));
        const give=gr(28).layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="give");
        const greekGive=gr(28).source_tokens.filter(t=>["δότε","δότε"].includes(t.surface)).map(t=>t.components[0].id);
        assert.equal(greekGive.length,2);
        for(const [i,t] of give.entries()) {
            const active=highlight(gr(28),t.id);
            assert.ok(active.has(greekGive[i]));
            assert.ok(!active.has(greekGive[1-i]));
        }
        assert.match(mt(35).layers.direct.text,/Save us.*gather us/);
        assert.match(gr(35).layers.direct.text,/saved us.*deliver us/);
        assert.match(mt(36).layers.direct.text,/to everlasting/);
        assert.doesNotMatch(gr(36).layers.direct.text,/to everlasting/);
        assert.match(gr(40).layers.direct.text,/through Moses, the servant of God/);
        assert.doesNotMatch(mt(40).layers.direct.text,/through Moses/);
    }

    if (idIndex.has("mt/wlc/1Chr/17/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/17/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/under curtains/);
        assert.match(gr(1).layers.direct.text,/underneath skins/);
        assert.match(mt(6).layers.direct.text,/one of the judges/);
        assert.match(gr(6).layers.direct.text,/one tribe/);
        assert.match(mt(10).layers.direct.text,/build for you a house/);
        assert.match(gr(10).layers.direct.text,/build you up/);
        assert.match(mt(11).layers.direct.text,/from your sons/);
        assert.match(gr(11).layers.direct.text,/from your body/);
        assert.match(mt(14).layers.direct.text,/in my kingdom/);
        assert.match(gr(14).layers.direct.text,/in his kingdom/);
        assert.match(mt(16).layers.direct.text,/brought me as far as here/);
        assert.match(gr(16).layers.direct.text,/loved me forever/);
        assert.match(mt(27).layers.direct.text,/it is blessed forever/);
        assert.match(gr(27).layers.direct.text,/bless it forever/);
        const willBuild=gr(12).layers.direct.tokens.find(t=>t.surface==="build");
        const active=highlight(gr(12),willBuild.id);
        for(const surf of ["οἰκοδομ","μήκει"])
            assert.ok(active.has(gr(12).source_tokens.find(t=>t.surface===surf).components[0].id));
    }

    if (idIndex.has("mt/wlc/1Chr/18/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/18/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(10).readings.map(q=>q.qere.upstream_id),["13Qnx"]);
        assert.match(mt(1).layers.direct.text,/Gath and its dependent towns/);
        assert.match(gr(1).layers.direct.text,/Teth and its villages/);
        assert.match(mt(7).layers.direct.text,/gold shields/);
        assert.match(gr(7).layers.direct.text,/gold collars/);
        assert.match(mt(8).layers.direct.text,/from Tibhath and from Cun/);
        assert.match(gr(8).layers.direct.text,/from Metabechas and from the selected wars/);
        assert.match(mt(10).layers.direct.text,/gold and silver and bronze/);
        assert.match(gr(10).layers.direct.text,/silver and gold utensils/);
        assert.doesNotMatch(gr(10).layers.direct.text,/bronze/);
        assert.match(mt(13).layers.direct.text,/garrisons in Edom/);
        assert.match(gr(13).layers.direct.text,/garrisons in the valley/);
        assert.match(mt(16).layers.direct.text,/Shavsha was the scribe/);
        assert.match(gr(16).layers.direct.text,/Iesous was the scribe/);
        assert.match(mt(17).layers.direct.text,/the Cherethites and the Pelethites/);
        assert.match(gr(17).layers.direct.text,/the priests and Phalteia/);
    }

    if (idIndex.has("mt/wlc/1Chr/19/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/19/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Nahash, king/);
        assert.doesNotMatch(gr(1).layers.direct.text,/Nahash/);
        assert.match(gr(1).layers.direct.text,/Hanan, his son/);
        assert.match(mt(3).layers.direct.text,/to overturn/);
        assert.match(gr(3).layers.direct.text,/search out the city/);
        assert.match(mt(6).layers.direct.text,/they became odious to David/);
        assert.match(gr(6).layers.direct.text,/people of David were ashamed/);
        assert.match(mt(13).layers.direct.text,/Be strong/);
        assert.equal(gr(13).layers.direct.text,"And the Lord will do what is good.”");
        assert.match(mt(15).layers.direct.text,/from before Abishai/);
        assert.match(gr(15).layers.direct.text,/from before Ioab and from before his brother/);
        assert.match(mt(17).layers.direct.text,/David drew up/);
        assert.match(gr(17).layers.direct.text,/the Syrian draws up/);
        const comforters=gr(3).layers.direct.tokens.find(t=>t.surface==="comforters");
        assert.ok(highlight(gr(3),comforters.id).has(gr(3).source_tokens.find(t=>t.surface==="παρακα").components[0].id));
    }

    if (idIndex.has("mt/wlc/1Chr/20/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/20/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-20-"+n);
        assert.equal(gr(3),undefined);
        assert.deepEqual(map(2).mt,[mt(2).id,mt(3).id]);
        assert.deepEqual(map(2).lxx,[gr(2).id]);
        assert.deepEqual(mt(5).readings.map(q=>q.qere.upstream_id),["13oQN"]);
        assert.match(mt(2).layers.direct.text,/crown of their king/);
        assert.match(gr(2).layers.direct.text,/crown of Molchol, their king/);
        assert.ok(gr(2).source_text.includes("³καὶ"));
        assert.equal(gr(2).source_tokens.find(t=>t.surface.trim()==="³").components.length,0);
        const fused=gr(2).source_tokens.find(t=>t.surface==="Δαυείδκαὶ");
        assert.deepEqual(fused.components.map(t=>t.surface),["Δαυείδ","καὶ"]);
        for(const [i,c] of fused.components.entries()) {
            const selection=highlight(gr(2),c.id);
            assert.ok(!selection.has(fused.components[1-i].id));
        }
        assert.match(mt(4).layers.direct.text,/at Gezer/);
        assert.match(gr(4).layers.direct.text,/at Gazer/);
        assert.match(mt(4).layers.direct.text,/they were subdued/);
        assert.match(gr(4).layers.direct.text,/he humbled him/);
        assert.match(mt(7).layers.direct.text,/Shimea, brother of David/);
        assert.match(gr(7).layers.direct.text,/Samaa, son of the brother of David/);
        assert.doesNotMatch(mt(8).layers.direct.text,/four giants/);
        assert.match(gr(8).layers.direct.text,/four giants/);
    }

    if (idIndex.has("mt/wlc/1Chr/21/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/21/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/against Israel/);
        assert.match(gr(1).layers.direct.text,/in Israel/);
        assert.match(mt(4).layers.direct.text,/word of the king prevailed over Joab/);
        assert.equal(gr(4).layers.direct.text,"And he came to Jerusalem.");
        assert.match(mt(5).layers.direct.text,/in Judah/);
        assert.doesNotMatch(gr(5).layers.direct.text,/Judah/);
        assert.match(mt(6).layers.direct.text,/detestable to Joab/);
        assert.match(gr(6).layers.direct.text,/prevailed over Ioab/);
        assert.match(mt(13).layers.direct.text,/the hand of Yahweh/);
        assert.match(gr(13).layers.direct.text,/the hands of the Lord/);
        assert.match(mt(20).layers.direct.text,/saw the angel/);
        assert.match(gr(20).layers.direct.text,/saw the king/);
        assert.match(mt(23).layers.direct.text,/the threshing sledges/);
        assert.match(gr(23).layers.direct.text,/the plow/);
        assert.ok(gr(23).source_tokens.some(t=>t.surface==="δ"));
        assert.doesNotMatch(mt(26).layers.direct.text,/consumed/);
        assert.match(gr(26).layers.direct.text,/consumed the whole burnt offering/);
        assert.match(mt(30).layers.direct.text,/terror-stricken/);
        assert.match(gr(30).layers.direct.text,/did not hurry/);
    }

    if (idIndex.has("mt/wlc/1Chr/22/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/22/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(7).readings.map(q=>q.qere.upstream_id),["13W2d"]);
        assert.match(mt(3).layers.direct.text,/doors of the gates.*fittings/);
        assert.match(gr(3).layers.direct.text,/doorways and of the gates.*hinges/);
        assert.match(mt(5).layers.direct.text,/prepare for it/);
        assert.match(gr(5).layers.direct.text,/prepare for him/);
        assert.match(mt(7).layers.direct.text,/to Solomon, his son/);
        assert.match(gr(7).layers.direct.text,/Child, it came upon my soul/);
        assert.match(mt(10).layers.direct.text,/over Israel/);
        assert.match(gr(10).layers.direct.text,/in Israel/);
        assert.match(mt(14).layers.direct.text,/in my hardship/);
        assert.match(gr(14).layers.direct.text,/in my poverty/);
        assert.match(mt(15).layers.direct.text,/there are abundant workmen/);
        assert.match(gr(15).layers.direct.text,/add to the abundance of workers/);
        assert.match(mt(18).layers.direct.text,/into my hand/);
        assert.match(gr(18).layers.direct.text,/into hands/);
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="υῦν"));
    }

    if (idIndex.has("mt/wlc/1Chr/23/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/23/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(9).readings.map(q=>q.qere.upstream_id),["13UFD"]);
        assert.doesNotMatch(mt(1).layers.direct.text,/in his place/);
        assert.match(gr(1).layers.direct.text,/in his place/);
        assert.match(mt(3).layers.direct.text,/were counted from the age of thirty/);
        assert.match(gr(3).layers.direct.text,/made a count from age thirty/);
        assert.match(mt(5).layers.direct.text,/were gatekeepers/);
        assert.doesNotMatch(gr(5).layers.direct.text,/gatekeepers/);
        assert.match(mt(5).layers.direct.text,/instruments that I made/);
        assert.match(gr(5).layers.direct.text,/instruments which he made/);
        assert.match(mt(13).layers.direct.text,/to bless/);
        assert.match(gr(13).layers.direct.text,/call in prayer/);
        assert.match(mt(24).layers.direct.text,/age of twenty/);
        assert.match(gr(24).layers.direct.text,/twenty years old/);
        assert.match(mt(28).layers.direct.text,/the sons of Aaron/);
        assert.match(gr(28).layers.direct.text,/under the hand of Aaron/);
        assert.match(mt(32).layers.direct.text,/the charge of the holy place/);
        assert.doesNotMatch(gr(32).layers.direct.text,/the holy place/);
    }

    if (idIndex.has("mt/wlc/1Chr/24/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/24/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const map=n=>correspondence.find(m=>m.mapping_id==="1chr-24-"+n);
        assert.deepEqual(mt(24).readings.map(q=>q.qere.upstream_id),["13bXf"]);
        assert.match(mt(4).layers.direct.text,/eight for their ancestral houses/);
        assert.doesNotMatch(gr(4).layers.direct.text,/eight/);
        assert.match(mt(17).layers.direct.text,/twenty-second, for Gamul/);
        assert.match(gr(17).layers.direct.text,/twenty-first, for Gamoul/);
        assert.match(mt(18).layers.direct.text,/twenty-fourth/);
        assert.doesNotMatch(gr(18).layers.direct.text,/twenty-fourth/);
        assert.equal(gr(24),undefined);
        assert.deepEqual(map(23).mt,[mt(23).id,mt(24).id]);
        assert.deepEqual(map(23).lxx,[gr(23).id]);
        assert.ok(gr(23).source_text.includes("τέταρτος.²⁴Οζειὴλ"));
        assert.equal(gr(23).source_tokens.find(t=>t.surface==="²⁴").components.length,0);
        const fused=gr(26).source_tokens.find(t=>t.surface==="υἱοὶΜεραρεὶ");
        assert.deepEqual(fused.components.map(t=>t.surface),["υἱοὶ","Μεραρεὶ"]);
        const merarei=gr(26).layers.direct.tokens.find(t=>t.surface==="Merarei");
        for(const c of fused.components) assert.ok(highlight(gr(26),merarei.id).has(c.id));
        assert.match(gr(28).layers.direct.text,/Eleazar and Ithamar/);
    }


    if (idIndex.has("mt/wlc/1Chr/25/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/25/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(1).readings.map(q=>q.qere.upstream_id),["13veq"]);
        assert.match(mt(1).layers.direct.text,/the prophets/);
        assert.match(gr(1).layers.direct.text,/who spoke aloud/);
        assert.match(mt(3).layers.direct.text,/Jeshaiah, Hashabiah, and Mattithiah; six/);
        assert.match(gr(3).layers.direct.text,/Saia and Semeei and Asabia and Mattathias; six/);
        assert.doesNotMatch(mt(9).layers.direct.text,/first lot for his sons/);
        assert.match(gr(9).layers.direct.text,/first lot for his sons and his brothers.*Heneia/);
        assert.match(mt(10).layers.direct.text,/his sons and his brothers/);
        assert.match(gr(10).layers.direct.text,/his son and his brothers/);
        assert.match(mt(31).layers.direct.text,/Romamti Ezer/);
        const v=gr(28);
        const fused=(raw,parts)=> {
            const token=v.source_tokens.find(t=>t.surface===raw);
            assert.deepEqual(token.components.map(t=>t.surface),parts);
            return token.components;
        };
        const [sons, possessive]=fused("υἱρὶαὐτοῦ",["υἱρὶ","αὐτοῦ"]);
        const [and, brothers]=fused("καὶἀδελφοὶ",["καὶ","ἀδελφοὶ"]);
        const d=surface=>v.layers.direct.tokens.find(t=>t.surface===surface);
        for (const [word,wanted,other] of [["his",possessive,sons],["sons",sons,possessive],["and",and,brothers],["brothers",brothers,and]]) {
            const hits=highlight(v,d(word).id);
            assert.ok(hits.has(wanted.id));
            assert.ok(!hits.has(other.id));
        }
    }


    if (idIndex.has("mt/wlc/1Chr/26/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/26/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(25).readings.map(q=>q.qere.upstream_id),["13F7i"]);
        assert.match(mt(1).layers.direct.text,/sons of Asaph/);
        assert.match(gr(1).layers.direct.text,/sons of Abia, Saphar/);
        assert.ok(gr(3).source_text.includes("δ)δομος"));
        assert.match(gr(3).layers.direct.text,/Elionais the seventh/);
        const v=gr(4);
        assert.ok(v.source_text.includes("Ἰωάθ,Σωχάρ"));
        const [a,b]=["Ἰωάθ","Σωχάρ"].map(s=>v.source_tokens.find(t=>t.surface===s).components[0]);
        for (const [word,wanted,other] of [["Ioath",a,b],["Sochar",b,a]]) {
            const t=v.layers.direct.tokens.find(t=>t.surface===word);
            const hits=highlight(v,t.id);
            assert.ok(hits.has(wanted.id));
            assert.ok(!hits.has(other.id));
        }
        assert.match(mt(18).layers.direct.text,/four for the highway, two for the Parbar/);
        assert.match(gr(18).layers.direct.text,/three;.*east, six per day;.*west, four/);
        assert.match(mt(20).layers.direct.text,/Ahijah/);
        assert.match(gr(20).layers.direct.text,/their brothers/);
        assert.match(mt(27).layers.direct.text,/From the battles/);
        assert.match(gr(27).layers.direct.text,/from cities.*not to delay the building/);
        assert.match(mt(31).layers.direct.text,/mighty men of valor were found/);
        assert.match(gr(31).layers.direct.text,/a capable man was found/);
    }


    if (idIndex.has("mt/wlc/1Chr/27/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/27/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/officers, who served the king/);
        assert.match(gr(1).layers.direct.text,/scribes who served the people/);
        assert.match(mt(4).layers.direct.text,/Mikloth/);
        assert.doesNotMatch(gr(4).layers.direct.text,/Mikloth/);
        assert.equal(gr(7),undefined);
        const merged=correspondence.find(m=>m.mapping_id==="1chr-27-6");
        assert.deepEqual(merged.mt,[mt(6).id,mt(7).id]);
        assert.deepEqual(merged.lxx,[gr(6).id]);
        assert.ok(gr(6).source_text.includes("⁷ὁ τέταρτος"));
        assert.equal(gr(6).source_tokens.find(t=>t.surface.trim()==="⁷").components.length,0);
        assert.match(gr(6).layers.direct.text,/Laibazath.*Asael.*Abdeias.*the brothers/);
        const grouped=mt(12).readings[0].qere;
        assert.deepEqual(grouped.components.map(q=>q.upstream_id),["13mHz","13Eb6"]);
        assert.ok(grouped.surface.includes("׀"));
        assert.equal(mt(29).readings[0].qere.upstream_id,"13poL");
        assert.match(mt(29).layers.direct.text,/in Sharon was Shitrai/);
        assert.match(gr(29).layers.direct.text,/in Aseidon was Asartais/);
        assert.match(mt(32).layers.direct.text,/a scribe/);
        assert.doesNotMatch(gr(32).layers.direct.text,/scribe/);
        const v=gr(32);
        const fused=v.source_tokens.find(t=>t.surface==="καὶἸεὴλ");
        assert.deepEqual(fused.components.map(t=>t.surface),["καὶ","Ἰεὴλ"]);
        const [c,n]=fused.components;
        const hits=highlight(v,v.layers.direct.tokens.find(t=>t.surface==="Ieel").id);
        assert.ok(hits.has(n.id));
        assert.ok(!hits.has(c.id));
    }


    if (idIndex.has("mt/wlc/1Chr/28/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/28/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.equal(gr(3),undefined);
        const merged=correspondence.find(m=>m.mapping_id==="1chr-28-2");
        assert.deepEqual(merged.mt,[mt(2).id,mt(3).id]);
        assert.deepEqual(merged.lxx,[gr(2).id]);
        assert.ok(gr(2).source_text.includes("³καὶ"));
        assert.ok(gr(2).source_text.includes("ἡτοίμασα"));
        assert.equal(gr(2).source_tokens.find(t=>t.surface.trim()==="³").components.length,0);
        assert.match(mt(3).layers.direct.text,/build a house for my name/);
        assert.match(gr(2).layers.direct.text,/build for me a house to call my name upon it/);
        assert.match(mt(6).layers.direct.text,/shall build my house and my courts/);
        assert.match(gr(6).layers.direct.text,/shall inherit my house and my court/);
        assert.match(mt(8).layers.direct.text,/your God.*your sons/);
        assert.match(gr(8).layers.direct.text,/our God.*our sons/);
        assert.doesNotMatch(mt(18).layers.direct.text,/wings/);
        assert.match(gr(18).layers.direct.text,/spread out with the wings/);
        assert.match(gr(19).layers.direct.text,/Daueid gave all things to Salomon/);
        const v=gr(20);
        assert.match(v.layers.direct.text,/pattern of the temple.*inner storerooms.*pattern of the house of the Lord/);
        const [a,b]=v.source_tokens.filter(t=>t.surface==="παράδειγμα").map(t=>t.components[0]);
        const [x,y]=v.layers.direct.tokens.filter(t=>t.surface==="pattern");
        assert.ok(highlight(v,x.id).has(a.id));
        assert.ok(!highlight(v,x.id).has(b.id));
        assert.ok(highlight(v,y.id).has(b.id));
        assert.ok(!highlight(v,y.id).has(a.id));
    }


    if (idIndex.has("mt/wlc/1Chr/29/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/1Chr/29/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(16).readings.map(q=>q.qere.upstream_id),["139Vh"]);
        assert.match(mt(1).layers.direct.text,/the palace is not for a man/);
        assert.doesNotMatch(gr(1).layers.direct.text,/palace/);
        assert.match(mt(5).layers.direct.text,/fill his hand today/);
        assert.match(gr(5).layers.direct.text,/fill his hands today/);
        assert.match(mt(7).layers.direct.text,/ten thousand darics/);
        assert.match(gr(7).layers.direct.text,/ten thousand gold coins/);
        assert.match(mt(8).layers.direct.text,/Jehiel/);
        assert.match(gr(8).layers.direct.text,/Besiel/);
        assert.match(mt(11).layers.direct.text,/belongs the kingdom/);
        assert.match(gr(11).layers.direct.text,/every king and nation are troubled/);
        assert.match(mt(16).layers.direct.text,/that we prepared to build/);
        assert.match(gr(16).layers.direct.text,/which I have prepared.*to be built/);
        const v=gr(16);
        const fused=v.source_tokens.find(t=>t.surface==="τοῦτοὅ");
        assert.deepEqual(fused.components.map(t=>t.surface),["τοῦτο","ὅ"]);
        const [a,b]=fused.components;
        for (const [word,wanted,other] of [["this",a,b],["which",b,a]]) {
            const t=v.layers.direct.tokens.find(t=>t.surface===word);
            const hits=highlight(v,t.id);
            assert.ok(hits.has(wanted.id));
            assert.ok(!hits.has(other.id));
        }
        assert.match(mt(20).layers.direct.text,/your God/);
        assert.match(gr(20).layers.direct.text,/our God/);
        assert.match(mt(22).layers.direct.text,/a second time/);
        assert.doesNotMatch(gr(22).layers.direct.text,/a second time/);
        assert.match(mt(23).layers.direct.text,/throne of Yahweh/);
        assert.match(gr(23).layers.direct.text,/throne of Daueid/);
        assert.doesNotMatch(mt(30).layers.direct.text,/Solomon/);
        assert.match(gr(30).layers.direct.text,/Salomon.*grew strong in his reign.*made him exceedingly great/);
    }


    if (idIndex.has("mt/wlc/2Chr/1/1")) {
        const r=(ed,ch,n)=>idIndex.get(ed+"/2Chr/"+ch+"/"+n);
        const mt=n=>r("mt/wlc",1,n), gr=n=>r("lxx/swete",1,n);
        assert.match(mt(3).layers.direct.text,/tent of meeting/);
        assert.match(gr(3).layers.direct.text,/tent of the testimony/);
        assert.match(mt(5).layers.direct.text,/he placed the bronze altar/);
        assert.match(gr(5).layers.direct.text,/was there in front of the tent/);
        assert.match(mt(9).layers.direct.text,/your word be confirmed/);
        assert.match(gr(9).layers.direct.text,/your name be confirmed/);
        assert.match(mt(10).layers.direct.text,/wisdom and knowledge/);
        assert.match(gr(10).layers.direct.text,/wisdom and understanding/);
        assert.match(mt(13).layers.direct.text,/to the high place/);
        assert.match(gr(13).layers.direct.text,/from Maba/);
        assert.match(mt(16).layers.direct.text,/horses.*Kue.*Kue/);
        assert.match(gr(16).layers.direct.text,/horsemen/);
        assert.doesNotMatch(gr(16).layers.direct.text,/Kue/);
        assert.equal(gr(18),undefined);
        const m=correspondence.find(m=>m.mapping_id==="2chr-1-18");
        const bridge=r("lxx/swete",2,1);
        assert.deepEqual(m.mt,[mt(18).id]);
        assert.deepEqual(m.lxx,[bridge.id]);
        assert.match(bridge.layers.direct.text,/said to build a house for the name of the Lord/);
    }


    if (idIndex.has("mt/wlc/2Chr/2/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/2/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        for (let n=1;n<=17;n++) {
            const m=correspondence.find(m=>m.mapping_id==="2chr-2-"+n);
            assert.deepEqual(m.mt,[mt(n).id]);
            assert.deepEqual(m.lxx,[gr(n+1).id]);
        }
        assert.match(mt(1).layers.direct.text,/counted seventy thousand men as burden bearers/);
        assert.match(gr(2).layers.direct.text,/gathered seventy thousand men and eighty thousand quarrymen/);
        assert.match(mt(5).layers.direct.text,/contain him/);
        assert.match(gr(6).layers.direct.text,/bear his glory/);
        assert.match(mt(6).layers.direct.text,/crimson and blue/);
        assert.doesNotMatch(gr(7).layers.direct.text,/blue/);
        assert.match(gr(14).layers.direct.text,/weave in purple and in blue/);
        assert.match(mt(7).layers.direct.text,/my servants will be with your servants/);
        assert.match(gr(8).layers.direct.text,/your servants with my servants/);
        assert.match(mt(9).layers.direct.text,/twenty thousand baths of oil/);
        assert.doesNotMatch(gr(10).layers.direct.text,/oil/);
        assert.match(mt(11).layers.direct.text,/who will build/);
        assert.match(gr(12).layers.direct.text,/who had built/);
        assert.match(mt(17).layers.direct.text,/stonecutters in the hill country/);
        assert.doesNotMatch(gr(18).layers.direct.text,/hill country/);
    }


    if (idIndex.has("mt/wlc/2Chr/3/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/3/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Moriah.*Ornan/);
        assert.match(gr(1).layers.direct.text,/Amoreia.*Phrna/);
        const yh=mt(1).layers.direct.tokens.filter(t=>t.surface==="Yahweh");
        assert.equal(yh.length,2);
        assert.ok(mt(1).edges.some(e=>e.target_ids.includes(yh[0].id)));
        assert.ok(mt(1).edges.some(e=>e.target_ids.includes(yh[1].id)&&e.relation==="supplied"&&e.source_ids.length===0));
        assert.match(mt(2).layers.direct.text,/on the second day/);
        assert.doesNotMatch(gr(2).layers.direct.text,/second day/);
        assert.match(mt(5).layers.direct.text,/cypresses/);
        assert.match(gr(5).layers.direct.text,/cedar wood/);
        assert.match(gr(8).layers.direct.text,/length was twenty cubits.*he gilded it/);
        assert.match(mt(8).layers.direct.text,/width was twenty cubits/);
        const v=gr(8);
        const t=v.source_tokens.find(t=>t.surface==="ἐχρύσαοσεναὐτὸν");
        assert.deepEqual(t.components.map(c=>c.surface),["ἐχρύσαοσεν","αὐτὸν"]);
        const a=highlight(v,v.layers.direct.tokens.find(t=>t.surface==="gilded").id);
        const it=highlight(v,v.layers.direct.tokens.find(t=>t.surface==="it").id);
        assert.ok(a.has(t.components[0].id)&&!a.has(t.components[1].id));
        assert.ok(it.has(t.components[1].id)&&!it.has(t.components[0].id));
        assert.equal(gr(12),undefined);
        const missing=correspondence.find(m=>m.mapping_id==="2chr-3-12");
        assert.equal(missing.relation,"unmatched");
        assert.deepEqual(missing.mt,[mt(12).id]);
        assert.deepEqual(missing.lxx,[]);
        assert.deepEqual(mt(17).readings.map(q=>q.qere.upstream_id),["14Bxn"]);
        assert.match(mt(17).layers.direct.text,/Jachin.*Boaz/);
        assert.match(gr(17).layers.direct.text,/Establishment.*Strength/);
    }


    if (idIndex.has("mt/wlc/2Chr/4/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/4/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/from its rim to its rim/);
        assert.match(gr(2).layers.direct.text,/ten cubits in the diameter/);
        assert.match(mt(3).layers.direct.text,/ten to the cubit/);
        assert.match(gr(3).layers.direct.text,/ten cubits surround the basin/);
        assert.match(mt(4).layers.direct.text,/standing upon twelve oxen/);
        assert.match(gr(4).layers.direct.text,/made them twelve calves/);
        assert.match(mt(5).layers.direct.text,/three thousand baths/);
        assert.match(gr(5).layers.direct.text,/three thousand measure vessels/);
        assert.deepEqual(mt(11).readings.map(q=>q.qere.upstream_id),["14Zy7"]);
        assert.match(mt(11).layers.direct.text,/Huram.*Hiram/);
        assert.match(mt(13).layers.direct.text,/four hundred pomegranates/);
        assert.match(gr(13).layers.direct.text,/four hundred gold bells/);
        assert.match(mt(18).layers.direct.text,/was not determined/);
        assert.match(gr(18).layers.direct.text,/did not fail/);
        assert.equal(gr(20),undefined);
        const m=correspondence.find(m=>m.mapping_id==="2chr-4-20");
        assert.deepEqual(m.mt,[mt(20).id]);
        assert.deepEqual(m.lxx,[gr(220).id]);
        assert.ok(gr(22).source_text.includes("χρυσᾶς.¹καὶ"));
        assert.equal(gr(22).source_tokens.find(t=>t.surface==="¹").components.length,0);
        assert.match(gr(22).layers.direct.text,/all the work was completed which Salomon made/);
    }


    if (idIndex.has("mt/wlc/2Chr/5/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/5/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/all the work.*was completed/);
        assert.doesNotMatch(gr(1).layers.direct.text,/was completed/);
        const prior=idIndex.get("lxx/swete/2Chr/4/22");
        if(prior) assert.match(prior.layers.direct.text,/all the work was completed/);
        assert.match(mt(5).layers.direct.text,/tent of meeting/);
        assert.match(gr(5).layers.direct.text,/tent of the testimony/);
        assert.match(mt(9).layers.direct.text,/from the ark.*it was there/);
        assert.match(gr(9).layers.direct.text,/from the holy places.*they were there/);
        assert.deepEqual(mt(12).readings.map(q=>q.qere.upstream_id),["14Tvm"]);
        assert.deepEqual(mt(13).readings.map(q=>q.qere.upstream_id),["14iTM"]);
        assert.match(mt(12).layers.direct.text,/standing east of the altar/);
        assert.match(gr(12).layers.direct.text,/standing opposite the altar/);
        const v=gr(13);
        assert.ok(v.source_text.includes("Ἐξομολογεῖσθε τῷ κυρίῳ"));
        assert.ok(v.source_text.includes("τὸ ἔλεος αὐτοῦ"));
        assert.ok(!v.source_tokens.some(t=>t.surface==="P"));
        assert.match(v.layers.direct.text,/Give thanks to the Lord, because it is good, because his mercy lasts forever/);
        assert.match(v.layers.direct.text,/cloud of glory of the Lord/);
    }


    if (idIndex.has("mt/wlc/2Chr/6/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/6/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.doesNotMatch(mt(2).layers.direct.text,/your name/);
        assert.match(gr(2).layers.direct.text,/for your name/);
        assert.ok(gr(4).source_text.includes("ἐλάλησευ"));
        assert.match(mt(6).layers.direct.text,/chose Jerusalem for my name to be there/);
        assert.doesNotMatch(gr(6).layers.direct.text,/Ierousalem/);
        assert.match(mt(13).layers.direct.text,/five cubits.*five cubits.*three cubits/);
        assert.match(gr(13).layers.direct.text,/five cubits.*five cubits.*three cubits/);
        assert.match(mt(16).layers.direct.text,/to walk in my law/);
        assert.match(gr(16).layers.direct.text,/to walk in my name/);
        assert.match(mt(21).layers.direct.text,/hear and forgive/);
        assert.match(gr(21).layers.direct.text,/hear and be gracious/);
        assert.match(gr(23).layers.direct.text,/from the heaven of the heaven/);
        assert.match(mt(30).layers.direct.text,/forgive and give/);
        assert.match(gr(30).layers.direct.text,/heal and give/);
        assert.ok(gr(32).source_text.includes("ἔλθωσιν"));
        assert.match(mt(41).layers.direct.text,/your faithful ones/);
        assert.match(gr(41).layers.direct.text,/let your sons rejoice/);
        assert.match(mt(42).layers.direct.text,/face of your anointed ones/);
        assert.match(gr(42).layers.direct.text,/do not turn away your face/);
    }


    if (idIndex.has("mt/wlc/2Chr/7/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/7/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.doesNotMatch(mt(2).layers.direct.text,/at that time/);
        assert.match(gr(2).layers.direct.text,/at that time/);
        assert.ok(gr(3).source_text.includes("λιθόστρατπον"));
        assert.ok(gr(3).source_text.includes("Ὅτι ἀγαθόν, ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος αὐτοῦ"));
        assert.match(mt(3).layers.direct.text,/For he is good/);
        assert.match(gr(3).layers.direct.text,/For it is good/);
        assert.match(mt(5).layers.direct.text,/a hundred and twenty thousand/);
        assert.doesNotMatch(gr(5).layers.direct.text,/a hundred and twenty thousand/);
        assert.deepEqual(mt(6).readings.map(q=>q.qere.upstream_id),["14sYk"]);
        assert.match(mt(13).layers.direct.text,/eat the land/);
        assert.match(gr(13).layers.direct.text,/consume the wood/);
        assert.match(mt(14).layers.direct.text,/forgive their sin/);
        assert.match(gr(14).layers.direct.text,/gracious to their sins/);
        assert.ok(gr(19).source_text.includes("προσκυνήσητε"));
        assert.match(mt(20).layers.direct.text,/uproot them from my land/);
        assert.match(gr(20).layers.direct.text,/remove you from the land/);
    }

    if (idIndex.has("mt/wlc/2Chr/8/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/8/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(4).layers.direct.text,/Tadmor.*storage cities/);
        assert.match(gr(4).layers.direct.text,/Oedomor.*fortified cities/);
        assert.match(mt(8).layers.direct.text,/had not wiped out/);
        assert.match(gr(8).layers.direct.text,/sons of Israel destroyed utterly/);
        assert.deepEqual(mt(10).readings.map(q=>q.qere.upstream_id),["14q1J"]);
        assert.match(mt(11).layers.direct.text,/house of David.*places.*are holy/);
        assert.match(gr(11).layers.direct.text,/city of Daueid.*it is holy/);
        assert.match(gr(14).layers.direct.text,/An Bardotou of God/);
        assert.match(mt(16).layers.direct.text,/up to the day of the foundation/);
        assert.match(gr(16).layers.direct.text,/from the day when it was founded/);
        assert.deepEqual(mt(18).readings.map(q=>q.qere.upstream_id),["14fnp"]);
        assert.match(mt(18).layers.direct.text,/they took.*four hundred and fifty/);
        assert.match(gr(18).layers.direct.text,/he went.*he took.*four hundred and fifty.*they came/);
    }

    if (idIndex.has("mt/wlc/2Chr/9/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/9/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(4).layers.direct.text,/his ascent.*no spirit remained/);
        assert.match(gr(4).layers.direct.text,/the burnt offerings.*she was beside herself/);
        assert.deepEqual(mt(10).readings.map(q=>q.qere.upstream_id),["14VEv"]);
        assert.match(mt(10).layers.direct.text,/Huram.*Ophir.*algum wood/);
        assert.match(gr(10).layers.direct.text,/Keiram.*Soupheir.*pine wood/);
        assert.equal((gr(15).layers.direct.text.match(/six hundred/g)||[]).length,2);
        assert.match(mt(16).layers.direct.text,/three hundred of gold went on each shield/);
        assert.doesNotMatch(gr(16).layers.direct.text,/went on each shield/);
        assert.match(mt(18).layers.direct.text,/a gold footstool/);
        assert.doesNotMatch(gr(18).layers.direct.text,/footstool/);
        assert.match(mt(21).layers.direct.text,/exotic birds/);
        assert.match(gr(21).layers.direct.text,/elephant tusks.*apes/);
        assert.doesNotMatch(gr(21).layers.direct.text,/birds/);
        assert.match(mt(25).layers.direct.text,/four thousand stalls/);
        assert.match(gr(25).layers.direct.text,/four thousand mares/);
        assert.ok(gr(28).source_text.includes("?ἵππων"));
        assert.deepEqual(mt(29).readings.map(q=>q.qere.upstream_id),["14KEV"]);
        assert.match(mt(29).layers.direct.text,/Iddo the seer/);
        assert.match(gr(29).layers.direct.text,/Ioel, the seer/);
    }

    if (idIndex.has("mt/wlc/2Chr/10/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/10/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(gr(2).layers.direct.text,/Ieroboam settled in Aigyptos/);
        assert.doesNotMatch(mt(2).layers.direct.text,/settled/);
        assert.match(mt(7).layers.direct.text,/please them/);
        assert.match(gr(7).layers.direct.text,/If today.*you approve/);
        assert.match(mt(9).layers.direct.text,/we may give/);
        assert.match(gr(9).layers.direct.text,/I may give/);
        assert.match(mt(10).layers.direct.text,/My little one/);
        assert.match(gr(10).layers.direct.text,/My little finger/);
        assert.match(mt(14).layers.direct.text,/I will make your yoke heavy/);
        assert.match(gr(14).layers.direct.text,/My father made heavy our yoke/);
        assert.match(mt(15).layers.direct.text,/so that Yahweh/);
        assert.match(gr(15).layers.direct.text,/I say, the Lord established/);
        assert.match(mt(17).layers.direct.text,/Rehoboam reigned/);
        assert.match(gr(17).layers.direct.text,/Ieroboam reigned/);
        assert.ok(gr(17).source_tokens.some(t=>t.surface==="ἐθάσι"));
        assert.ok(gr(17).source_tokens.some(t=>t.surface==="λευσεν"));
        assert.match(mt(18).layers.direct.text,/Rehoboam sent Hadoram.*Rehoboam made haste/);
        assert.match(gr(18).layers.direct.text,/Roboam sent Adoneiram.*Ieroboam hastened/);
    }

    if (idIndex.has("mt/wlc/2Chr/11/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/11/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/to fight against Israel/);
        assert.match(gr(1).layers.direct.text,/was fighting against Israel/);
        for (const [first,last,mark,joined] of [[2,3,"3","3Εἰπὸν"],[15,16,"¹⁶","¹⁶καὶ"]]) {
            const m=correspondence.find(m=>m.mapping_id==="2chr-11-"+first);
            assert.deepEqual(m.mt,[mt(first).id,mt(last).id]);
            assert.deepEqual(m.lxx,[gr(first).id]);
            assert.equal(gr(last),undefined);
            assert.ok(gr(first).source_text.includes(joined));
            assert.equal(gr(first).source_tokens.find(t=>t.surface.trim()===mark).components.length,0);
        }
        assert.match(mt(13).layers.direct.text,/priests and the Levites/);
        assert.match(gr(13).layers.direct.text,/Levites and the priests/);
        assert.match(mt(15).layers.direct.text,/goat spirits/);
        assert.match(gr(15).layers.direct.text,/idols and for the vain things/);
        assert.deepEqual(mt(18).readings.map(q=>q.qere.upstream_id),["14jsc"]);
        assert.match(gr(18).layers.direct.text,/Mollath, daughter of Ierimouth/);
        assert.match(mt(21).layers.direct.text,/sixty concubines/);
        assert.match(gr(21).layers.direct.text,/thirty concubines/);
    }

    if (idIndex.has("mt/wlc/2Chr/12/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/12/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.ok(gr(2).source_tokens.some(t=>t.surface==="Αἰγύπτου"));
        assert.match(mt(3).layers.direct.text,/sixty thousand horsemen/);
        assert.match(gr(3).layers.direct.text,/sixty thousand horses/);
        assert.match(mt(4).layers.direct.text,/he captured/);
        assert.match(gr(4).layers.direct.text,/they took control/);
        assert.match(mt(5).layers.direct.text,/have abandoned you/);
        assert.match(gr(5).layers.direct.text,/will abandon you/);
        assert.match(mt(6).layers.direct.text,/humbled themselves/);
        assert.match(gr(6).layers.direct.text,/were ashamed/);
        assert.match(mt(7).layers.direct.text,/by the hand of Shishak/);
        assert.doesNotMatch(gr(7).layers.direct.text,/Sousakeim/);
        assert.match(gr(10).layers.direct.text,/Sousakeim appointed/);
        assert.match(mt(11).layers.direct.text,/chamber of the runners/);
        assert.doesNotMatch(gr(11).layers.direct.text,/chamber/);
        assert.match(mt(15).layers.direct.text,/Iddo.*genealogical record/);
        assert.match(gr(15).layers.direct.text,/Atha.*his actions/);
        assert.equal((gr(16).layers.direct.text.match(/was buried/g)||[]).length,2);
    }

    if (idIndex.has("mt/wlc/2Chr/13/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/13/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/over Judah/);
        assert.match(gr(1).layers.direct.text,/over Israel/);
        assert.match(mt(2).layers.direct.text,/Micaiah.*Gibeah/);
        assert.match(gr(2).layers.direct.text,/Maacha.*Gabaon/);
        assert.match(mt(4).layers.direct.text,/Zemaraim/);
        assert.match(gr(4).layers.direct.text,/Somoron/);
        assert.match(mt(5).layers.direct.text,/gave the kingship/);
        assert.match(gr(5).layers.direct.text,/gave a king/);
        assert.match(mt(12).layers.direct.text,/against you.*do not fight/);
        assert.match(gr(12).layers.direct.text,/against us.*you will fight/);
        assert.deepEqual(mt(14).readings.map(q=>q.qere.upstream_id),["14yLe"]);
        assert.deepEqual(mt(19).readings.map(q=>q.qere.upstream_id),["14Lmq"]);
        assert.match(mt(19).layers.direct.text,/Jeshanah.*Ephrain/);
        assert.match(gr(19).layers.direct.text,/Kana.*Ephron/);
        const successor=idIndex.get("lxx/swete/2Chr/14/1");
        const m=correspondence.find(m=>m.mapping_id==="2chr-13-23");
        assert.deepEqual(m.mt,[mt(23).id]); assert.deepEqual(m.lxx,[successor.id]);
        assert.match(successor.layers.direct.text,/In the days of Aka, the land of Iouda was quiet ten years/);
    }

    if (idIndex.has("mt/wlc/2Chr/14/1")) {
        const mt=n=>idIndex.get("mt/wlc/2Chr/14/"+n);
        const gr=n=>verses.find(v=>v.id==="lxx/swete/2Chr/14/"+(n+1));
        for (let n=1;n<=14;n++) {
            const m=correspondence.find(m=>m.mapping_id==="2chr-14-"+n);
            assert.deepEqual(m.mt,[mt(n).id]); assert.deepEqual(m.lxx,[gr(n).id]);
        }
        assert.match(mt(4).layers.direct.text,/high places and the incense altars/);
        assert.match(gr(4).layers.direct.text,/altars and the idols/);
        assert.match(mt(6).layers.direct.text,/We sought him/);
        assert.match(gr(6).layers.direct.text,/he sought us/);
        assert.match(mt(9).layers.direct.text,/valley of Zephathah at Mareshah/);
        assert.match(gr(9).layers.direct.text,/valley north of Mareise/);
        assert.ok(gr(10).source_tokens.some(t=>t.surface==="πεποίθαμεν"));
        assert.match(mt(10).layers.direct.text,/Help us, Yahweh/);
        assert.match(gr(10).layers.direct.text,/Strengthen us, Lord/);
        assert.match(mt(12).layers.direct.text,/Gerar/);
        assert.match(gr(12).layers.direct.text,/Gedor/);
        assert.doesNotMatch(mt(14).layers.direct.text,/Amazoneis/);
        assert.match(gr(14).layers.direct.text,/Amazoneis/);
    }

    if (idIndex.has("mt/wlc/2Chr/15/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/15/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.ok(gr(1).source_tokens.some(t=>t.surface==="0δῆδ"));
        assert.match(mt(2).layers.direct.text,/when you are with him/);
        assert.match(gr(2).layers.direct.text,/while we are with him/);
        assert.match(mt(3).layers.direct.text,/teaching priest/);
        assert.doesNotMatch(gr(3).layers.direct.text,/priest/);
        assert.match(mt(4).layers.direct.text,/Israel returned in its distress/);
        assert.match(gr(4).layers.direct.text,/he will turn them/);
        assert.match(mt(8).layers.direct.text,/Oded the prophet.*porch/);
        assert.match(gr(8).layers.direct.text,/Adad the prophet.*temple/);
        assert.match(mt(12).layers.direct.text,/they entered into a covenant/);
        assert.match(gr(12).layers.direct.text,/he entered into a covenant/);
        assert.match(mt(16).layers.direct.text,/queen mother.*Asherah/);
        assert.match(gr(16).layers.direct.text,/serve Astarte/);
        assert.match(mt(18).layers.direct.text,/his dedicated things into the house/);
        assert.match(gr(18).layers.direct.text,/Daueid, his father.*dedicated things of the house/);
    }

    if (idIndex.has("mt/wlc/2Chr/16/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/16/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/thirty-sixth year/);
        assert.match(gr(1).layers.direct.text,/thirty-eighth year/);
        assert.match(mt(3).layers.direct.text,/break your covenant with Baasha/);
        assert.match(gr(3).layers.direct.text,/scatter Baasa/);
        assert.match(mt(4).layers.direct.text,/the stores of the cities of Naphtali/);
        assert.match(gr(4).layers.direct.text,/the environs of Nephthalei/);
        assert.match(mt(7).layers.direct.text,/Hanani the seer/);
        assert.match(gr(7).layers.direct.text,/Hanamei the prophet/);
        assert.match(mt(8).layers.direct.text,/with chariots/);
        assert.match(gr(8).layers.direct.text,/with courage/);
        assert.match(mt(13).layers.direct.text,/forty-first year/);
        assert.match(gr(13).layers.direct.text,/thirtieth year/);
        assert.match(mt(14).layers.direct.text,/a very great fire/);
        assert.match(gr(14).layers.direct.text,/a very great funeral procession/);
    }

    if (idIndex.has("mt/wlc/2Chr/17/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/17/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(3).layers.direct.text,/David.*Baals/);
        assert.match(gr(3).layers.direct.text,/his father.*idols/);
        assert.match(mt(6).layers.direct.text,/Asherim/);
        assert.match(gr(6).layers.direct.text,/groves/);
        assert.match(mt(7).layers.direct.text,/Ben Hail.*Obadiah/);
        assert.match(gr(7).layers.direct.text,/sons of the mighty ones.*Abia/);
        assert.deepEqual(mt(8).readings.map(q=>q.qere.upstream_id),["14C4J"]);
        assert.match(mt(8).layers.direct.text,/Tobijah.*Tob Adonijah/);
        assert.match(gr(8).layers.direct.text,/Tobadobeia/);
        const m=correspondence.find(m=>m.mapping_id==="2chr-17-11");
        assert.deepEqual(m.mt,[mt(11).id]); assert.deepEqual(m.lxx,[gr(111).id]);
        assert.match(mt(11).layers.direct.text,/male goats/);
        assert.doesNotMatch(gr(111).layers.direct.text,/goats/);
        assert.match(mt(12).layers.direct.text,/fortresses and cities of stores/);
        assert.match(gr(12).layers.direct.text,/dwellings.*fortified cities/);
    }

    if (idIndex.has("mt/wlc/2Chr/18/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/18/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(4).layers.direct.text,/word of Yahweh/);
        assert.match(gr(4).layers.direct.text,/today the Lord/);
        assert.match(mt(5).layers.direct.text,/Shall we go/);
        assert.match(gr(5).layers.direct.text,/Shall I go/);
        assert.deepEqual(mt(8).readings.map(q=>q.qere.upstream_id),["14RDi"]);
        assert.match(mt(9).layers.direct.text,/threshing floor/);
        assert.match(gr(9).layers.direct.text,/open place/);
        assert.match(mt(18).layers.direct.text,/Therefore listen/);
        assert.match(gr(18).layers.direct.text,/Not so. Listen/);
        const spirits=gr(23).layers.direct.text.toLowerCase().match(/spirit/g)||[];
        assert.equal(spirits.length,3);
        assert.match(mt(24).layers.direct.text,/when you go/);
        assert.match(gr(24).layers.direct.text,/he will enter/);
        assert.deepEqual(mt(33).readings.map(q=>q.qere.upstream_id),["14sbC"]);
        assert.match(mt(34).layers.direct.text,/battle grew intense/);
        assert.match(gr(34).layers.direct.text,/battle turned/);
    }

    if (idIndex.has("mt/wlc/2Chr/19/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/19/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/in peace/);
        assert.doesNotMatch(gr(1).layers.direct.text,/peace/);
        assert.match(mt(2).layers.direct.text,/those who hate Yahweh/);
        assert.match(gr(2).layers.direct.text,/one hated by the Lord/);
        assert.match(mt(6).layers.direct.text,/he is with you in the matter of judgment/);
        assert.match(gr(6).layers.direct.text,/with you are the words of the judgment/);
        assert.match(mt(8).layers.direct.text,/they returned to Jerusalem/);
        assert.match(gr(8).layers.direct.text,/to judge those living in Ierousalem/);
        assert.match(mt(10).layers.direct.text,/your brothers who live in their cities, between blood and blood/);
        assert.match(gr(10).layers.direct.text,/our brothers.*there will be no wrath/);
        assert.match(mt(11).layers.direct.text,/Levites are officers.*may Yahweh be with/);
        assert.match(gr(11).layers.direct.text,/scribes and the Levites.*the Lord will be with/);
    }

    if (idIndex.has("mt/wlc/2Chr/20/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/20/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/some from the Ammonites/);
        assert.match(gr(1).layers.direct.text,/some from the Meinaians/);
        assert.match(mt(7).layers.direct.text,/Abraham, your friend/);
        assert.match(gr(7).layers.direct.text,/Abraham, your beloved/);
        assert.match(mt(20).layers.direct.text,/Trust in his prophets/);
        assert.match(gr(20).layers.direct.text,/Trust in his prophet and/);
        const hymn=gr(21);
        assert.ok(hymn.source_text.includes("Ἐξομολογεῖσθε τῷ κυρίῳ."));
        assert.ok(hymn.source_text.includes("ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος αὐτοῦ."));
        assert.match(hymn.layers.direct.text,/Give thanks to the Lord, because his mercy lasts forever/);
        assert.match(mt(25).layers.direct.text,/corpses/);
        assert.match(gr(25).layers.direct.text,/livestock and baggage/);
        assert.match(mt(26).layers.direct.text,/valley of Berakah/);
        assert.match(gr(26).layers.direct.text,/valley of blessing/);
        assert.match(mt(34).layers.direct.text,/Jehu, son of Hanani/);
        assert.match(gr(34).layers.direct.text,/Iesous, son of Ananei/);
        assert.ok(gr(37).source_tokens.some(t=>t.surface==="bαρσείς"));
    }

    if (idIndex.has("mt/wlc/2Chr/21/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/21/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/Azariah.*Azariahu.*king of Israel/);
        assert.match(gr(2).layers.direct.text,/six brothers.*king of Iouda/);
        assert.doesNotMatch(gr(2).layers.direct.text,/Azariah/);
        assert.ok(gr(2).source_text.startsWith("καὶ>"));
        assert.equal(gr(2).source_tokens.find(t=>t.surface===">").components.length,0);
        assert.match(mt(9).layers.direct.text,/all the chariots/);
        assert.match(gr(9).layers.direct.text,/all the cavalry/);
        assert.match(mt(11).layers.direct.text,/high places in the mountains/);
        assert.match(gr(11).layers.direct.text,/high places in the cities/);
        assert.match(mt(17).layers.direct.text,/his wives.*Jehoahaz/);
        assert.match(gr(17).layers.direct.text,/his daughters.*Ochozeias/);
        assert.match(mt(19).layers.direct.text,/two years.*a burning/);
        assert.match(gr(19).layers.direct.text,/two days.*a funeral procession/);
        assert.match(gr(20).layers.direct.text,/without praise/);
    }

    if (idIndex.has("mt/wlc/2Chr/22/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/22/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/forty-two years old/);
        assert.match(gr(2).layers.direct.text,/twenty years old/);
        assert.match(mt(5).layers.direct.text,/Arameans struck/);
        assert.match(gr(5).layers.direct.text,/archers struck/);
        assert.match(mt(6).layers.direct.text,/Jezreel.*Azariahu/);
        assert.match(gr(6).layers.direct.text,/returned to Israel.*Ochozeias/);
        assert.match(mt(8).layers.direct.text,/sons of brothers/);
        assert.match(gr(8).layers.direct.text,/the brothers of Ochozeia/);
        assert.match(mt(9).layers.direct.text,/hiding himself/);
        assert.match(gr(9).layers.direct.text,/being treated/);
        assert.ok(gr(10).source_text.includes("³Οχοζεία"));
        assert.equal(gr(10).source_tokens.find(t=>t.surface.trim()==="³").components.length,0);
        assert.match(mt(12).layers.direct.text,/hidden with them/);
        assert.match(gr(12).layers.direct.text,/hidden with him/);
    }

    if (idIndex.has("mt/wlc/2Chr/23/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/23/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/seventh year.*in a covenant/);
        assert.match(gr(1).layers.direct.text,/eighth year.*into a house/);
        assert.match(mt(5).layers.direct.text,/Foundation Gate/);
        assert.match(gr(5).layers.direct.text,/middle gate/);
        assert.match(mt(8).layers.direct.text,/coming on duty.*going off duty/);
        assert.match(gr(8).layers.direct.text,/beginning of the Sabbath until the close/);
        assert.match(mt(9).layers.direct.text,/spears.*small shields/);
        assert.match(gr(9).layers.direct.text,/swords.*large shields.*arms/);
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="βασίλειον" && t.components.length===1));
        assert.ok(gr(18).source_tokens.some(t=>t.surface==="διέστειλεν" && t.components.length===1));
        assert.equal(gr(20).source_tokens[0].surface,"ὺς");
        assert.equal(gr(20).source_tokens[0].components.length,0);
        assert.match(gr(20).layers.direct.text,/^… and the rulers.*inner gate/);
        assert.match(mt(20).layers.direct.text,/upper gate/);
    }

    if (idIndex.has("mt/wlc/2Chr/24/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/24/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Zibiah/);
        assert.match(gr(1).layers.direct.text,/Abia/);
        assert.ok(gr(1).source_text.startsWith("Ων ἑπτὰ"));
        assert.ok(gr(1).source_text.includes("ἐβασίύλευσεν"));
        assert.match(mt(5).layers.direct.text,/did not hurry/);
        assert.match(gr(5).layers.direct.text,/did not believe/);
        assert.match(mt(10).layers.direct.text,/rejoiced/);
        assert.match(gr(10).layers.direct.text,/gave/);
        assert.match(mt(20).layers.direct.text,/Zechariah.*says God/);
        assert.match(gr(20).layers.direct.text,/Azarias.*says the Lord/);
        assert.equal(mt(25).readings[0].qere.upstream_id,"14qX2");
        assert.equal(mt(27).readings[0].qere.upstream_id,"1425M");
        assert.ok(gr(25).source_text.includes("²⁶καὶ"));
        assert.equal(gr(25).source_tokens.find(t=>t.surface.trim()==="²⁶").components.length,0);
        assert.match(mt(25).layers.direct.text,/blood of the sons/);
        assert.match(gr(25).layers.direct.text,/blood of the son of Iodae/);
        assert.match(gr(26).layers.direct.text,/the five came to him/);
        assert.equal(gr(27),undefined);
        const x = findMappingForMT(mt(25).id);
        assert.deepEqual(x.mt,[mt(25).id,mt(26).id]);
        assert.deepEqual(x.lxx,[gr(25).id]);
        const y = findMappingForMT(mt(27).id);
        assert.deepEqual(y.lxx,[gr(26).id]);
    }

    if (idIndex.has("mt/wlc/2Chr/25/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/25/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Jehoaddan/);
        assert.match(gr(1).layers.direct.text,/Ionaa/);
        assert.match(mt(4).layers.direct.text,/book of Moses/);
        assert.match(gr(4).layers.direct.text,/covenant of the law/);
        assert.match(mt(5).layers.direct.text,/Judah and Benjamin/);
        assert.match(gr(5).layers.direct.text,/Iouda and Ierousalem/);
        const fused = gr(9).source_tokens.find(t=>t.surface==="δοῦναίσοι");
        assert.deepEqual(fused.components.map(c=>c.surface),["δοῦναί","σοι"]);
        assert.match(gr(15).layers.direct.text,/sent prophets/);
        assert.match(mt(15).layers.direct.text,/sent a prophet/);
        assert.equal(mt(17).readings[0].qere.upstream_id,"14tNx");
        assert.equal(gr(17).layers.direct.text,"And Amaseias took counsel.");
        assert.match(mt(20).layers.direct.text,/give them.*they sought/);
        assert.match(gr(20).layers.direct.text,/hand him over.*he sought/);
        assert.match(mt(28).layers.direct.text,/city of Judah/);
        assert.match(gr(28).layers.direct.text,/city of Daueid/);
    }

    if (idIndex.has("mt/wlc/2Chr/26/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/26/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/people of Judah took Uzziahu/);
        assert.match(gr(1).layers.direct.text,/people of the land took Ochozeias/);
        assert.match(gr(3).layers.direct.text,/^Ozeias/);
        assert.match(mt(5).layers.direct.text,/visions of God/);
        assert.match(gr(5).layers.direct.text,/fear of the Lord/);
        assert.match(mt(8).layers.direct.text,/Ammonites gave tribute/);
        assert.match(gr(8).layers.direct.text,/Meinaioi gave gifts/);
        assert.match(mt(15).layers.direct.text,/his fame spread/);
        assert.match(gr(15).layers.direct.text,/construction of them was heard/);
        assert.match(mt(18).layers.direct.text,/burn incense/);
        assert.match(gr(18).layers.direct.text,/to sacrifice/);
        assert.match(mt(20).layers.direct.text,/Azariahu.*Yahweh had struck/);
        assert.match(gr(20).layers.direct.text,/the Lord had reproved/);
        assert.match(mt(22).layers.direct.text,/Isaiah, son of Amoz/);
        assert.match(gr(22).layers.direct.text,/Iesseios/);
        for (const [n,id] of [[3,"14cKK"],[7,"14dbh"],[11,"14fYJ"],[21,"14DcB"]]) {
            assert.equal(mt(n).readings[0].qere.upstream_id,id);
        }
    }

    if (idIndex.has("mt/wlc/2Chr/27/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/27/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/Jerushah, daughter of Zadok/);
        assert.match(gr(1).layers.direct.text,/Ieroussa, daughter of Sador/);
        assert.ok(gr(3).source_tokens.some(t=>t.surface==="Ὄπλα" && t.components.length===1));
        assert.match(gr(3).layers.direct.text,/he built cities$/);
        assert.match(gr(4).layers.direct.text,/^in the hill country/);
        assert.equal(gr(5),undefined);
        assert.match(mt(5).layers.direct.text,/prevailed over them/);
        assert.match(gr(6).layers.direct.text,/prevailed over him.*king of Ammon brought/);
        assert.ok(gr(7).source_text.includes("εοῦ"));
        assert.match(gr(8).layers.direct.text,/kings of Iouda and Israel/);
        assert.match(mt(7).layers.direct.text,/kings of Israel and Judah/);
        const group = findMappingForMT(mt(3).id);
        assert.deepEqual(group.mt,[mt(3).id,mt(4).id]);
        assert.deepEqual(group.lxx,[gr(3).id,gr(4).id]);
        const only = findMappingForMT(mt(8).id);
        assert.deepEqual(only.lxx,[]);
        assert.equal(only.relation,"unmatched");
    }

    if (idIndex.has("mt/wlc/2Chr/28/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/28/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(4).layers.direct.text,/on the hills/);
        assert.match(gr(4).layers.direct.text,/on the rooftops/);
        assert.match(mt(5).layers.direct.text,/to Damascus/);
        assert.doesNotMatch(gr(5).layers.direct.text,/Damaskos/);
        assert.match(mt(6).layers.direct.text,/killed one hundred twenty thousand/);
        assert.match(gr(6).layers.direct.text,/sent one hundred twenty thousand/);
        assert.ok(gr(6).source_text.includes("'ἰσχύι"));
        assert.equal(gr(6).source_tokens.find(t=>t.surface.trim()==="'").components.length,0);
        assert.match(mt(8).layers.direct.text,/two hundred thousand/);
        assert.match(gr(8).layers.direct.text,/three hundred thousand/);
        assert.match(mt(15).layers.direct.text,/gave drink.*donkeys/);
        assert.match(gr(15).layers.direct.text,/beasts of burden/);
        assert.match(mt(19).layers.direct.text,/king of Israel/);
        assert.match(gr(19).layers.direct.text,/king of Iouda/);
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="ἐταπείνωσεν" && t.components.length===1));
        assert.ok(gr(23).source_text.includes("Fεοὶ"));
        assert.ok(gr(23).source_text.includes("ἀντιλήμψονπαί"));
        assert.match(mt(27).layers.direct.text,/in Jerusalem/);
        assert.match(gr(27).layers.direct.text,/city of Daueid/);
    }

    if (idIndex.has("mt/wlc/2Chr/29/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/29/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(3).layers.direct.text,/first year of his reign/);
        assert.doesNotMatch(gr(3).layers.direct.text,/first year/);
        assert.match(mt(7).layers.direct.text,/doors of the porch/);
        assert.match(gr(7).layers.direct.text,/doors of the temple/);
        assert.match(mt(17).layers.direct.text,/first day.*sixteenth day/);
        assert.match(gr(17).layers.direct.text,/third day.*thirteenth day/);
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="θυσίαστηρίου" && t.components.length===1));
        assert.match(mt(21).layers.direct.text,/on behalf of Judah/);
        assert.match(gr(21).layers.direct.text,/for Israel/);
        assert.match(mt(22).layers.direct.text,/slaughtered the lambs/);
        assert.doesNotMatch(gr(22).layers.direct.text,/lambs/);
        assert.match(gr(33).layers.direct.text,/three thousand five hundred sheep/);
        assert.doesNotMatch(mt(33).layers.direct.text,/five hundred/);
        for (const [n,id] of [[8,"14FaA"],[13,"14poL"],[14,"14PYi"],[28,"14x92"]]) {
            assert.equal(mt(n).readings[0].qere.upstream_id,id);
        }
    }

    if (idIndex.has("mt/wlc/2Chr/30/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/30/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(3).layers.direct.text,/had not consecrated themselves in sufficient numbers/);
        assert.match(gr(3).layers.direct.text,/had not purified themselves in sufficient numbers/);
        assert.match(mt(6).layers.direct.text,/he will return to the survivors/);
        assert.match(gr(6).layers.direct.text,/bring back the ones having escaped/);
        assert.match(mt(8).layers.direct.text,/harden your neck.*Give the hand/);
        assert.match(gr(8).layers.direct.text,/harden your hearts.*Give glory/);
        assert.match(gr(9).layers.direct.text,/if we return to him/);
        assert.ok(gr(14).source_tokens.some(t=>t.surface==="ἐθυμιῶσαν" && t.components.length===1));
        assert.match(mt(16).layers.direct.text,/dashing the blood/);
        assert.match(gr(16).layers.direct.text,/received the blood/);
        assert.match(mt(18).layers.direct.text,/make atonement for$/);
        assert.match(gr(19).layers.direct.text,/^on behalf of every heart/);
        assert.match(mt(24).layers.direct.text,/many priests consecrated themselves/);
        assert.match(gr(24).layers.direct.text,/holy gifts of the priests were in abundance/);
    }

    if (idIndex.has("mt/wlc/2Chr/31/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/31/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/camps of Yahweh/);
        assert.match(gr(2).layers.direct.text,/courts of the house of the Lord.*portion of the king/);
        assert.equal(gr(3),undefined);
        const group = findMappingForMT(mt(2).id);
        assert.deepEqual(group.mt,[mt(2).id,mt(3).id]);
        assert.deepEqual(group.lxx,[gr(2).id]);
        assert.match(mt(4).layers.direct.text,/law of Yahweh/);
        assert.match(gr(4).layers.direct.text,/service of the house of the Lord/);
        assert.match(gr(6).layers.direct.text,/tithes of goats/);
        assert.match(mt(10).layers.direct.text,/had enough/);
        assert.match(gr(10).layers.direct.text,/we have drunk/);
        assert.equal(mt(12).readings[0].qere.upstream_id,"14YHd");
        assert.equal(mt(13).readings[0].qere.upstream_id,"14kR1");
        const token=gr(13).source_tokens.find(t=>t.surface==="καὶἈσαὴλ");
        assert.deepEqual(token.components.map(x=>x.surface),["καὶ","Ἀσαὴλ"]);
        assert.ok(gr(14).source_text.includes("Κωρὴ ,ὁ"));
        assert.equal(gr(14).source_tokens.find(t=>t.surface.trim()===",").components.length,0);
        assert.match(mt(21).layers.direct.text,/with all his heart/);
        assert.match(gr(21).layers.direct.text,/with all his soul/);
    }

    if (idIndex.has("mt/wlc/2Chr/32/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/32/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(3).layers.direct.text,/his officials/);
        assert.match(gr(3).layers.direct.text,/his elders/);
        assert.match(mt(6).layers.direct.text,/gate of the city/);
        assert.match(gr(6).layers.direct.text,/gate of the ravine/);
        assert.match(mt(8).layers.direct.text,/an arm of flesh/);
        assert.match(gr(8).layers.direct.text,/arms of flesh/);
        assert.match(mt(11).layers.direct.text,/will deliver us/);
        assert.match(gr(11).layers.direct.text,/will save you/);
        assert.equal(mt(21).readings[0].qere.upstream_id,"14mZJ");
        assert.ok(gr(21).source_text.endsWith("ῥομφαία.\u008d"));
        assert.equal(gr(21).source_tokens.at(-1).components.length,0);
        assert.match(mt(22).layers.direct.text,/he guided them/);
        assert.match(gr(22).layers.direct.text,/he gave rest to them/);
        assert.match(mt(30).layers.direct.text,/Gihon.*westward/);
        assert.match(gr(30).layers.direct.text,/Seion.*southwest/);
        assert.match(mt(32).layers.direct.text,/vision of Isaiah/);
        assert.match(gr(32).layers.direct.text,/prophecy of Isaias/);
    }

    if (idIndex.has("mt/wlc/2Chr/33/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/33/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.ok(gr(1).source_tokens.some(t=>t.surface==="πεντήκοντα" && t.components.length===1));
        assert.match(mt(3).layers.direct.text,/altars for the Baals/);
        assert.match(gr(3).layers.direct.text,/pillars for the Baalim/);
        assert.match(gr(6).layers.direct.text,/the cast image.*in this house/i);
        assert.equal(gr(7),undefined);
        const group = findMappingForMT(mt(6).id);
        assert.deepEqual(group.mt,[mt(6).id,mt(7).id]);
        assert.deepEqual(group.lxx,[gr(6).id]);
        assert.match(mt(10).layers.direct.text,/they did not listen/);
        assert.match(gr(10).layers.direct.text,/he did not listen/);
        assert.match(mt(11).layers.direct.text,/with hooks.*bronze shackles/);
        assert.match(gr(11).layers.direct.text,/in bonds.*in fetters/);
        assert.equal(mt(16).readings[0].qere.upstream_id,"14jd4");
        assert.ok(gr(19).source_text.includes("¹¹⁹προσευχῆς"));
        assert.equal(gr(19).source_tokens.find(t=>t.surface.trim()==="¹¹⁹").components.length,0);
        assert.match(mt(20).layers.direct.text,/in his house.*Amon/);
        assert.match(gr(20).layers.direct.text,/garden of his house.*Amos/);
    }


    if (idIndex.has("mt/wlc/2Chr/34/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/34/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.ok(gr(1).source_text.startsWith("Ὢυ ὀκτὼ ἐτῶν"));
        assert.match(mt(3).layers.direct.text,/Asherim, the carved images/);
        assert.match(gr(3).layers.direct.text,/the groves and from the cast images/);
        assert.match(mt(6).layers.direct.text,/hill of their houses/);
        assert.deepEqual(mt(6).readings[0].ketiv.components.map(c=>c.upstream_id),["14iDc","14rFV"]);
        assert.equal(mt(6).readings[0].qere.upstream_id,"14CXE");
        assert.equal(mt(9).readings[0].qere.upstream_id,"14d7c");
        assert.match(gr(9).layers.direct.text,/and the rulers/);
        assert.match(mt(13).layers.direct.text,/scribes, officers/);
        assert.match(gr(13).layers.direct.text,/scribes, judges/);
        assert.match(mt(22).layers.direct.text,/the keeper of the garments/);
        assert.match(gr(22).layers.direct.text,/She kept the commandments/);
        assert.equal(mt(25).readings[0].qere.upstream_id,"14LnE");
        assert.match(mt(32).layers.direct.text,/acted according to the covenant/);
        assert.match(gr(32).layers.direct.text,/made a covenant in the house/);
        assert.match(mt(33).layers.direct.text,/they did not turn aside/);
        assert.match(gr(33).layers.direct.text,/he did not turn aside/);
    }


    if (idIndex.has("mt/wlc/2Chr/35/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/35/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/in Jerusalem/);
        assert.ok(!gr(1).layers.direct.text.includes("Jerusalem"));
        assert.equal(mt(3).readings[0].qere.upstream_id,"14LZM");
        assert.equal(mt(9).readings[0].qere.upstream_id,"141sn");
        assert.deepEqual(gr(9).source_tokens.find(t=>t.surface==="Ναθαναὴλἀδελφὸς").components.map(c=>c.surface),["Ναθαναὴλ","ἀδελφὸς"]);
        assert.match(mt(12).layers.direct.text,/for the cattle/);
        assert.match(gr(12).layers.direct.text,/until the morning/);
        assert.match(mt(15).layers.direct.text,/seer of the king/);
        assert.match(gr(15).layers.direct.text,/prophets of the king/);
        const group = findMappingForMT(mt(19).id);
        assert.deepEqual(group.mt,[mt(19).id]);
        assert.deepEqual(group.lxx,[19,"19a","19b","19c","19d"].map(n=>gr(n).id));
        assert.equal(group.relation,"partial");
        assert.match(mt(20).layers.direct.text,/Carchemish/);
        assert.match(gr(20).layers.direct.text,/king of the Assyrians/);
        assert.match(mt(22).layers.direct.text,/disguised himself/);
        assert.match(gr(22).layers.direct.text,/strengthened himself/);
        assert.match(mt(25).layers.direct.text,/women singers/);
        assert.match(gr(25).layers.direct.text,/female rulers/);
    }


    if (idIndex.has("mt/wlc/2Chr/36/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/2Chr/36/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(gr(1).layers.direct.text,/anointed him/);
        assert.ok(!mt(1).layers.direct.text.includes("anointed"));
        for(const [n,seq] of [[2,[2,"2a","2b","2c"]],[4,[4,"4a"]],[5,[5,"5a","5b","5c","5d"]]]){
            const group=findMappingForMT(mt(n).id);
            assert.deepEqual(group.mt,[mt(n).id]);
            assert.deepEqual(group.lxx,seq.map(x=>gr(x).id));
            assert.equal(group.relation,"partial");
        }
        for(const [n,label] of [["4a","a"],["5a","α"]]){
            assert.ok(gr(n).source_text.startsWith(label+" "));
            assert.equal(gr(n).source_tokens[0].components.length,0);
        }
        assert.deepEqual(gr("4a").source_tokens.find(t=>t.surface==="καὶτὸ").components.map(c=>c.surface),["καὶ","τὸ"]);
        assert.deepEqual(gr(16).source_tokens.find(t=>t.surface==="καὶἐξουδενοῦντες").components.map(c=>c.surface),["καὶ","ἐξουδενοῦντες"]);
        assert.match(mt(10).layers.direct.text,/Zedekiah, his brother/);
        assert.match(gr(10).layers.direct.text,/Sedekias, the brother of his father/);
        assert.equal(mt(17).readings[0].qere.upstream_id,"14UwH");
        assert.match(gr(17).layers.direct.text,/did not spare Sedekias/);
        assert.match(mt(20).layers.direct.text,/kingdom of Persia/);
        assert.match(gr(20).layers.direct.text,/kingdom of the Medes/);
        assert.match(mt(21).layers.direct.text,/the days of its desolation/);
        assert.ok(!gr(21).layers.direct.text.includes("desolation"));
        assert.match(mt(22).layers.direct.text,/first year of Cyrus/);
        assert.match(gr(22).layers.direct.text,/first year of the king of the Persians/);
        assert.match(gr(23).layers.direct.text,/His God will be with him/);
    }


    if (idIndex.has("mt/wlc/Ezra/1/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/1/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(1).layers.direct.text,/word of Yahweh.*Yahweh stirred up/);
        assert.match(gr(1).layers.direct.text,/what was spoken.*he stirred up/);
        assert.ok(!gr(1).layers.direct.text.includes("the Lord"));
        assert.match(mt(2).layers.direct.text,/kingdoms of the earth/);
        assert.ok(!gr(2).layers.direct.text.includes("of the earth"));
        assert.match(mt(3).layers.direct.text,/let him build the house of Yahweh/);
        assert.ok(gr(3).layers.direct.text.endsWith("Jerusalem."));
        assert.match(mt(4).layers.direct.text,/support him/);
        assert.match(gr(4).layers.direct.text,/receive him/);
        assert.match(mt(8).layers.direct.text,/Mithredath, the treasurer/);
        assert.match(gr(8).layers.direct.text,/Mithradates Tasbarenos/);
        assert.match(mt(10).layers.direct.text,/four hundred and ten second-class silver basins/);
        assert.match(gr(10).layers.direct.text,/six silver ones/);
        assert.match(mt(11).layers.direct.text,/five thousand and four hundred/);
        assert.match(gr(11).layers.direct.text,/five thousand and four hundred/);
    }


    if (idIndex.has("mt/wlc/Ezra/2/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/2/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.equal(mt(1).readings[0].qere.upstream_id,"15PGK");
        assert.match(mt(4).layers.direct.text,/Shephatiah, three hundred seventy-two/);
        assert.match(gr(4).layers.direct.text,/Asaph, four hundred seventy-two/);
        assert.match(mt(12).layers.direct.text,/a thousand two hundred twenty-two/);
        assert.match(gr(12).layers.direct.text,/three thousand two hundred twenty-two/);
        for (const [n,mark] of [[13,"14"],[21,"²²"]]) {
            assert.ok(gr(n).source_text.includes(mark+"υἱοὶ"));
            assert.equal(gr(n).source_tokens.find(t=>t.surface.trim()===mark).components.length,0);
            const group=findMappingForMT(mt(n).id);
            assert.deepEqual(group.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(group.lxx,[gr(n).id]);
            assert.equal(group.relation,"span");
        }
        assert.equal(gr(16),undefined); assert.equal(gr(22),undefined); assert.equal(gr(39),undefined);
        assert.deepEqual(findMappingForMT(mt(16).id).lxx,[gr(15).id]);
        assert.match(gr(15).layers.direct.text,/ninety-two/);
        assert.match(mt(16).layers.direct.text,/ninety-eight/);
        assert.deepEqual(findMappingForMT(mt(39).id).lxx,[]);
        assert.equal(mt(46).readings[0].qere.upstream_id,"15Sjh");
        assert.deepEqual(mt(50).readings.map(x=>x.qere.upstream_id),["15Abd","15gMU"]);
        assert.match(mt(58).layers.direct.text,/three hundred ninety-two/);
        assert.match(gr(58).layers.direct.text,/three hundred seventy-two/);
        assert.match(mt(63).layers.direct.text,/Urim and with Thummim/);
        assert.match(gr(63).layers.direct.text,/giving light and with the perfect ones/);
        assert.match(mt(67).layers.direct.text,/six thousand seven hundred and twenty/);
        assert.match(gr(67).layers.direct.text,/donkeys, seven hundred twenty/);
        assert.match(mt(69).layers.direct.text,/gold darics.*priests’ tunics/);
        assert.match(gr(69).layers.direct.text,/minas of pure gold.*drinking vessels of the priests/);
    }


    if (idIndex.has("mt/wlc/Ezra/3/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/3/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.match(mt(2).layers.direct.text,/Zerubbabel/);
        assert.ok(!gr(2).layers.direct.text.includes("Zorobabel"));
        assert.equal(mt(3).readings[0].qere.upstream_id,"156Tj");
        assert.match(mt(3).layers.direct.text,/terror was upon them.*he offered up/);
        assert.match(gr(3).layers.direct.text,/a burnt offering went up/);
        assert.match(mt(7).layers.direct.text,/Sidonians.*Tyrians/);
        assert.match(gr(7).layers.direct.text,/Sedamein.*Sorein/);
        assert.match(mt(10).layers.direct.text,/trumpets.*cymbals/);
        assert.ok(!gr(10).layers.direct.text.includes("cymbals"));
        assert.ok(gr(11).source_text.includes("Ὅτι ἀγαθόν, ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος αὐτοῦ ἐπὶ Ἰσραήλ."));
        assert.match(mt(11).layers.direct.text,/his steadfast love toward Israel/);
        assert.match(gr(11).layers.direct.text,/his mercy toward Israel/);
        assert.match(gr(12).layers.direct.text,/raise a song/);
    }


    if (idIndex.has("mt/wlc/Ezra/4/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/4/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const langs=v=>[...new Set(v.source_tokens.flatMap(t=>t.components.map(c=>c.language)))];
        for(let n=1;n<=7;n++) assert.deepEqual(langs(mt(n)),["hbo"]);
        for(let n=8;n<=24;n++) assert.deepEqual(langs(mt(n)),["arc"]);
        assert.equal(mt(2).readings[0].qere.upstream_id,"15ozy");
        assert.match(mt(2).layers.direct.text,/we have not sacrificed/);
        assert.match(gr(2).layers.direct.text,/our God.*we have sacrificed to him/);
        assert.deepEqual(mt(7).readings.map(x=>x.qere.upstream_id),["15to2","15dPn"]);
        assert.deepEqual(mt(9).readings.map(x=>x.qere.upstream_id),["15mQU","15QHV"]);
        assert.deepEqual(mt(12).readings.map(x=>x.qere.upstream_id),["15DK9","15Zzg","15Q2N"]);
        assert.match(mt(12).layers.direct.text,/from your presence/);
        assert.match(gr(12).layers.direct.text,/from Cyrus/);
        assert.match(mt(14).layers.direct.text,/eat the salt of the palace/);
        assert.ok(!gr(14).layers.direct.text.includes("salt"));
        assert.match(mt(16).layers.direct.text,/will not have a portion/);
        assert.match(gr(16).layers.direct.text,/no peace for you/);
        assert.match(mt(18).layers.direct.text,/document.*was read/);
        assert.match(gr(18).layers.direct.text,/tax collector.*was summoned/);
        assert.ok(gr(19).source_text.includes("ἐπαίρεται,καὶ"));
        assert.deepEqual(gr(22).source_tokens.find(t=>t.surface==="περὶτούτου").components.map(c=>c.surface),["περὶ","τούτου"]);
        assert.equal(mt(23).readings[0].qere.upstream_id,"155hr");
        assert.match(gr(23).layers.direct.text,/with horses and force/);
    }


    if (idIndex.has("mt/wlc/Ezra/5/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/5/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.deepEqual(mt(1).readings.map(x=>x.qere.upstream_id),["15KNH","15nkE"]);
        assert.equal(mt(2).readings[0].qere.upstream_id,"15MWU");
        assert.match(mt(4).layers.direct.text,/we said/);
        assert.match(gr(4).layers.direct.text,/they said.*eyes of God.*captivity of Judah.*tax collector/);
        assert.match(mt(5).layers.direct.text,/eye of their God.*elders of the Judeans/);
        assert.ok(gr(4).source_text.includes("⁵καὶ"));
        assert.equal(gr(4).source_tokens.find(t=>t.surface.trim()==="⁵").components.length,0);
        assert.equal(gr(5),undefined);
        const group=findMappingForMT(mt(4).id);
        assert.deepEqual(group.mt,[mt(4).id,mt(5).id]);
        assert.deepEqual(group.lxx,[gr(4).id]);
        assert.equal(group.relation,"span");
        assert.match(mt(8).layers.direct.text,/with large stones/);
        assert.match(gr(8).layers.direct.text,/with choice stones/);
        assert.equal(mt(12).readings[0].qere.upstream_id,"15mxT");
        assert.match(mt(14).layers.direct.text,/Sheshbazzar/);
        assert.match(gr(14).layers.direct.text,/Bagasar, the treasury keeper/);
        assert.equal(mt(15).readings[0].qere.upstream_id,"15vkL");
        assert.match(gr(16).layers.direct.text,/Sarbagar/);
        for(let n=1;n<=17;n++) assert.ok(mt(n).source_tokens.flatMap(t=>t.components).every(c=>c.language==="arc"));
    }


    if (idIndex.has("mt/wlc/Ezra/6/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/6/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const langs=v=>[...new Set(v.source_tokens.flatMap(t=>t.components.map(c=>c.language)))];
        for(let n=1;n<=18;n++) assert.deepEqual(langs(mt(n)),["arc"]);
        for(let n=19;n<=22;n++) assert.deepEqual(langs(mt(n)),["hbo"]);
        assert.match(mt(2).layers.direct.text,/Aḥmetha.*Media/);
        assert.ok(!gr(2).layers.direct.text.includes("Media"));
        assert.match(mt(3).layers.direct.text,/width, sixty cubits/);
        assert.ok(!gr(3).layers.direct.text.includes("width"));
        assert.match(mt(7).layers.direct.text,/governor of the Judeans/);
        assert.ok(!gr(7).layers.direct.text.includes("governor"));
        assert.match(mt(9).layers.direct.text,/without fail/);
        assert.match(gr(9).layers.direct.text,/whatever they ask/);
        assert.match(mt(11).layers.direct.text,/his house shall become a ruin/);
        assert.match(gr(11).layers.direct.text,/his house shall become mine/);
        assert.equal(mt(14).readings[0].qere.upstream_id,"15xRq");
        assert.match(gr(14).layers.direct.text,/the Levites were building/);
        assert.equal(mt(17).readings[0].qere.upstream_id,"15Upn");
        assert.ok(gr(19).source_text.includes("20ὅτι"));
        assert.equal(gr(19).source_tokens.find(t=>t.surface.trim()==="20").components.length,0);
        assert.equal(gr(20),undefined);
        const group=findMappingForMT(mt(19).id);
        assert.deepEqual(group.mt,[mt(19).id,mt(20).id]);
        assert.deepEqual(group.lxx,[gr(19).id]);
        assert.equal(group.relation,"span");
        assert.match(mt(22).layers.direct.text,/Yahweh made them glad/);
        assert.match(gr(22).layers.direct.text,/he made them glad/);
    }


    if (idIndex.has("mt/wlc/Ezra/7/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/7/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const langs=v=>[...new Set(v.source_tokens.flatMap(t=>t.components.map(c=>c.language)))];
        for(let n=1;n<=28;n++) assert.deepEqual(langs(mt(n)),[n>=12&&n<=26?"arc":"hbo"]);
        assert.match(mt(5).layers.direct.text,/chief priest/);
        assert.match(gr(5).layers.direct.text,/ancestral priest/);
        assert.match(mt(8).layers.direct.text,/he came to Jerusalem/);
        assert.match(gr(8).layers.direct.text,/they came to Jerusalem/);
        assert.match(mt(9).layers.direct.text,/first month.*from Babylon.*fifth month/);
        assert.ok(!gr(9).layers.direct.text.includes("Babylon"));
        assert.deepEqual(mt(18).readings.map(x=>x.qere.upstream_id),["15cH4","15Qs2"]);
        assert.match(mt(21).layers.direct.text,/treasurers/);
        assert.match(gr(21).layers.direct.text,/treasuries/);
        assert.match(mt(22).layers.direct.text,/a hundred talents of silver.*a hundred baths of oil/);
        assert.ok(!gr(22).layers.direct.text.includes("oil"));
        assert.match(mt(24).layers.direct.text,/tribute, duty and toll/);
        assert.match(gr(24).layers.direct.text,/enslave them/);
        assert.equal(mt(25).readings[0].qere.upstream_id,"15kMd");
        assert.match(mt(25).layers.direct.text,/magistrates and judges/);
        assert.match(gr(25).layers.direct.text,/scribes and judges/);
        assert.equal(mt(26).readings[0].qere.upstream_id,"15jaw");
        assert.match(mt(26).layers.direct.text,/banishment.*imprisonment/);
        assert.match(gr(26).layers.direct.text,/discipline.*handing over/);
    }

    if (idIndex.has("mt/wlc/Ezra/8/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/8/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        assert.equal(gr(5),undefined);
        const only=findMappingForMT(mt(5).id);
        assert.deepEqual(only.mt,[mt(5).id]);
        assert.deepEqual(only.lxx,[]);
        assert.equal(only.relation,"unmatched");
        assert.match(mt(5).layers.direct.text,/Jahaziel.*three hundred/);
        assert.match(mt(11).layers.direct.text,/twenty-eight/);
        assert.match(gr(11).layers.direct.text,/seventy-eight/);
        assert.equal(mt(14).readings[0].qere.upstream_id,"15mUy");
        assert.match(mt(14).layers.direct.text,/Zabbud.*seventy/);
        assert.match(gr(14).layers.direct.text,/Outhi.*eighty/);
        assert.deepEqual(mt(17).readings.map(x=>x.qere.upstream_id),["15D5E","15x1h"]);
        assert.match(mt(17).layers.direct.text,/Iddo.*Casiphia.*ministers/);
        assert.match(gr(17).layers.direct.text,/silver of the place.*singers/);
        assert.match(gr(20).layers.direct.text,/two hundred and twenty/);
        assert.match(mt(24).layers.direct.text,/and ten from their brothers/);
        assert.match(gr(24).layers.direct.text,/and twelve from their brothers/);
        assert.equal(mt(25).readings[0].qere.upstream_id,"15cZW");
        assert.match(mt(26).layers.direct.text,/vessels of silver weighing a hundred talents/);
        assert.match(gr(26).layers.direct.text,/a hundred silver vessels/);
        assert.match(gr(27).source_text,/καφουδὴθ.*τὴυ.*χαμανεὶμ/);
        assert.match(mt(28).layers.direct.text,/your ancestors/);
        assert.match(gr(28).layers.direct.text,/our ancestors/);
        assert.match(mt(29).layers.direct.text,/until you weigh/);
        assert.match(gr(29).layers.direct.text,/until you stand/);
        assert.match(gr(35).source_text,/ὁλοκαυτωμάτααον/);
        assert.ok(!gr(35).layers.direct.text.includes("Lord"));
    }

    if (idIndex.has("mt/wlc/Ezra/9/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/9/"+n);
        const mt=n=>r("mt/wlc",n).layers.direct.text, gr=n=>r("lxx/swete",n).layers.direct.text;
        assert.match(mt(1),/Egyptians/);
        assert.match(gr(1),/Moserei/);
        assert.match(mt(2),/deputies was first/);
        assert.ok(!gr(2).includes("first"));
        assert.match(mt(3),/I sat appalled/);
        assert.match(gr(3),/I shook.*I sat keeping still/);
        assert.match(mt(6),/My God.*my God/);
        assert.ok(!gr(6).includes("my God"));
        assert.match(mt(7),/our priests/);
        assert.match(gr(7),/our sons/);
        assert.match(mt(8),/brief moment.*a peg/);
        assert.match(gr(8),/made provision.*a support/);
        assert.match(gr(9),/for them to raise the house/);
        assert.match(mt(13),/upon us because of our evil deeds/);
        assert.match(gr(13),/upon you because of your evil deeds/);
        assert.match(mt(14),/Shall we return.*Will you not be angry/);
        assert.match(gr(14),/we turned back.*Do not be provoked/);
    }

    if (idIndex.has("mt/wlc/Ezra/10/1")) {
        const r=(ed,n)=>idIndex.get(ed+"/Ezra/10/"+n);
        const mt=n=>r("mt/wlc",n), gr=n=>r("lxx/swete",n);
        const m=n=>mt(n).layers.direct.text, g=n=>gr(n).layers.direct.text;
        assert.match(m(1),/prostrating himself.*children/);
        assert.match(g(1),/young men/);
        for (const [v, expected] of [[gr(1), ["their","voices"]], [mt(14), ["we"]]]) {
            const words=v.layers.direct.tokens.filter(t=>expected.includes(t.surface));
            assert.deepEqual(words.map(t=>t.surface),expected);
            for (const word of words) {
                const edges=v.edges.filter(e=>e.target_ids.includes(word.id));
                assert.equal(edges.length,1);
                assert.equal(edges[0].relation,"supplied");
                assert.deepEqual(edges[0].source_ids,[]);
            }
        }
        assert.match(m(2),/sons of Olam.*hope for Israel/);
        assert.match(g(2),/sons of Elam.*expectation for Israel/);
        assert.match(m(3),/counsel of my lord.*those who tremble/);
        assert.match(g(3),/however you wish.*Rise and warn them/);
        assert.match(m(5),/leaders of the priests/);
        assert.ok(!g(5).includes("priests"));
        assert.match(gr(5).source_text,/ἡῆμα/);
        assert.match(m(7),/sons of the exile to gather themselves/);
        assert.ok(!g(7).includes("gather"));
        assert.match(m(9),/trembling.*rains/);
        assert.match(g(9),/disturbance.*storm/);
        assert.match(m(12),/with a loud voice/);
        assert.match(g(12),/This word of yours is great/);
        assert.match(m(15),/took a stand/);
        assert.match(g(15),/with me concerning this/);
        assert.match(m(16),/first day of the tenth month/);
        assert.match(g(16),/a day of the tenth month/);
        assert.equal((m(25).match(/Malchijah/g)||[]).length,2);
        assert.equal((g(25).match(/Melcheia/g)||[]).length,1);
        assert.match(m(37),/Jaasu/);
        assert.match(g(37),/they did/);
        for (const [n,q] of [[2,"15GwE"],[12,"15Kbe"],[29,"15SCH"],[35,"15wi3"],[37,"15ikF"],[43,"15Ua5"],[44,"15wX7"]]) {
            assert.equal(mt(n).readings[0].qere.upstream_id,q);
        }
        assert.ok(gr(43).source_text.includes("⁴⁴πάντες"));
        assert.equal(gr(43).source_tokens.find(t=>t.surface.trim()==="⁴⁴").components.length,0);
        assert.match(g(43),/All these took foreign wives and they begot sons from them/);
        assert.equal(gr(44),undefined);
        const group=findMappingForMT(mt(43).id);
        assert.deepEqual(group.mt,[mt(43).id,mt(44).id]);
        assert.deepEqual(group.lxx,[gr(43).id]);
        assert.equal(group.relation,"span");
    }

    if (idIndex.has("mt/wlc/Neh/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/11/"+n);
        for(let n=1;n<=11;n++) {
            assert.ok(gr(n));
            assert.ok(!idIndex.has("lxx/swete/Neh/1/"+n));
            const passage=findMappingForMT(mt(n).id);
            assert.deepEqual(passage.lxx,[gr(n).id]);
        }
        assert.equal(mt(1).readings[0].qere.upstream_id,"16LN3");
        assert.equal(mt(9).readings[0].qere.upstream_id,"16sKn");
        assert.match(mt(1).layers.direct.text,/Hacaliah.*Kislev.*the citadel/);
        assert.match(gr(1).layers.direct.text,/Chelkeia.*Secheelou.*Habeira/);
        assert.match(mt(3).layers.direct.text,/the province.*the wall of Jerusalem/);
        assert.match(gr(3).layers.direct.text,/in a city.*the walls of Ierousalem/);
        const eye=gr(6).source_tokens.find(t=>t.surface==="ὀφθαλμοίσου");
        assert.deepEqual(eye.components.map(c=>c.surface),["ὀφθαλμοί","σου"]);
        assert.notDeepEqual(
            gr(6).edges.filter(e=>e.target_layer==="direct"&&e.source_ids.includes(eye.components[0].id)).flatMap(e=>e.target_ids),
            gr(6).edges.filter(e=>e.target_layer==="direct"&&e.source_ids.includes(eye.components[1].id)).flatMap(e=>e.target_ids)
        );
        assert.match(gr(7).source_text,/διαλύσει διελύσαμεν/);
        assert.match(mt(11).layers.direct.text,/a cupbearer to the king/);
        assert.match(gr(11).layers.direct.text,/a eunuch to the king/);
    }

    if (idIndex.has("mt/wlc/Neh/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/12/"+n);
        const m=n=>mt(n).layers.direct.text, g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=20;n++) {
            const passage=findMappingForMT(mt(n).id);
            assert.deepEqual(passage.lxx,[gr(n).id]);
        }
        assert.match(m(1),/wine before him.*not been sad/);
        assert.match(g(1),/wine before me.*no one else/);
        assert.match(m(5),/send me to Judah/);
        assert.match(g(5),/send him to Iouda/);
        assert.match(m(6),/royal consort/);
        assert.match(g(6),/concubine/);
        assert.match(m(8),/gates of the citadel/);
        assert.ok(!g(8).includes("citadel"));
        assert.match(m(10),/Tobiah/);
        assert.ok(!g(10).includes("Tobia"));
        assert.match(m(12),/my God.*for Jerusalem/);
        assert.match(g(12),/God.*with Israel/);
        assert.match(m(13),/Dragon Spring.*inspecting/);
        assert.match(g(13),/spring of the figs.*breaking/);
        const oral=mt(13).readings[0];
        assert.equal(oral.ketiv.upstream_id,"16pXi");
        assert.deepEqual(oral.qere.components.map(c=>c.upstream_id),["16Nq4","16rZH"]);
        assert.match(oral.qere.surface,/ ׀ /);
        assert.match(m(18),/they said: Let us rise/);
        assert.match(g(18),/I said: Let us rise/);
        assert.match(m(19),/they despised us/);
        assert.match(g(19),/they came against us/);
        assert.match(g(20),/his pure servants/);
    }

    if (idIndex.has("mt/wlc/Neh/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/3/"+n);
        const gr=(c,n)=>idIndex.get("lxx/swete/Neh/"+c+"/"+n);
        const mapping=n=>findMappingForMT(mt(n).id);
        assert.equal(gr(13,7),undefined);
        assert.deepEqual(mapping(7).lxx,[]);
        assert.equal(mapping(7).relation,"unmatched");
        assert.match(mt(7).layers.direct.text,/Melatiah.*Jadon/);
        assert.match(mt(4).layers.direct.text,/Meshullam/);
        assert.ok(!gr(13,4).layers.direct.text.includes("Mesoulam"));
        assert.match(mt(8).layers.direct.text,/Uzziel/);
        assert.match(gr(13,8).layers.direct.text,/Hananias.*Ioakeim/);
        assert.match(mt(15).layers.direct.text,/Shallun.*Spring Gate.*Shelah/);
        assert.match(gr(13,15).layers.direct.text,/pool of the fleeces/);
        assert.match(mt(30).layers.direct.text,/After me/);
        assert.match(gr(13,30).layers.direct.text,/After him/);
        for(const [n,q] of [[15,"16BYi"],[20,"16fZA"],[30,"16Y6k"],[31,"166R1"]])
            assert.equal(mt(n).readings[0].qere.upstream_id,q);
        assert.deepEqual(mapping(33).lxx,[gr(14,1).id]);
        assert.deepEqual(mapping(36).lxx,[gr(14,4).id,gr(14,5).id]);
        assert.equal(mapping(36).relation,"span");
        assert.deepEqual(mapping(37).lxx,[gr(14,6).id]);
        assert.deepEqual(mapping(38).lxx,[]);
        assert.equal(mapping(38).relation,"unmatched");
        assert.ok(!idIndex.has("lxx/swete/Neh/13/33"));
    }

    if (idIndex.has("mt/wlc/Neh/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/14/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        assert.match(m(1),/Ashdodites/);
        assert.ok(!g(7).includes("Ashdodites"));
        assert.match(m(4),/strength of the burden carrier/);
        assert.match(g(10),/strength of the enemies/);
        assert.equal(gr(11),undefined);
        assert.ok(gr(10).source_text.includes("¹¹καὶ"));
        assert.equal(gr(10).source_tokens.find(t=>t.surface.trim()==="¹¹").components.length,0);
        const span=findMappingForMT(mt(4).id);
        assert.deepEqual(span.mt,[mt(4).id,mt(5).id]);
        assert.deepEqual(span.lxx,[gr(10).id]);
        assert.equal(span.relation,"span");
        assert.match(m(6),/ten times/);
        assert.ok(!g(12).includes("ten times"));
        assert.match(m(7),/bare places/);
        assert.match(g(13),/sheltered places/);
        assert.equal(mt(7).readings[0].qere.upstream_id,"16j2a");
        assert.equal(mt(9).readings[0].qere.upstream_id,"16V8j");
        assert.ok(gr(14).source_text.includes("θυγατέρων"));
        assert.match(m(12),/was beside me/);
        assert.match(g(18),/was beside him/);
        assert.match(m(17),/at the water/);
        assert.ok(!g(23).includes("water"));
    }

    if (idIndex.has("mt/wlc/Neh/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/15/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=19;n++) {
            const passage=findMappingForMT(mt(n).id);
            assert.deepEqual(passage.lxx,[gr(n).id]);
        }
        assert.match(m(3),/during the famine/);
        assert.match(g(3),/take grain and we will eat/);
        assert.ok(!m(4).includes("houses"));
        assert.match(g(4),/our houses/);
        assert.match(m(5),/belong to others/);
        assert.match(g(5),/belong to the prominent ones/);
        assert.equal(mt(7).readings[0].qere.upstream_id,"16kWB");
        assert.equal(mt(9).readings[0].qere.upstream_id,"16TmV");
        assert.match(m(9),/^And he said/);
        assert.match(g(9),/^And I said/);
        assert.match(m(11),/hundredth.*fresh oil/);
        assert.ok(!g(11).includes("hundredth") && !g(11).includes("oil"));
        assert.match(m(14),/of Artaxerxes.*bread of the governor/);
        assert.match(g(14),/of Arsenatha.*their exaction/);
        assert.match(m(15),/forty shekels/);
        assert.match(g(15),/forty silver didrachms/);
        assert.match(m(18),/six choice sheep.*birds/);
        assert.match(g(18),/choice sheep.*a kid/);
    }

    if (idIndex.has("mt/wlc/Neh/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/16/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=19;n++) {
            const passage=findMappingForMT(mt(n).id);
            assert.deepEqual(passage.lxx,[gr(n).id]);
        }
        assert.match(m(1),/I had built the wall.*no breach/);
        assert.match(g(1),/the wall was built.*no breathing space/);
        assert.match(m(3),/Why should the work stop/);
        assert.match(g(3),/When I complete it, I will go down/);
        assert.match(m(4),/four times/);
        assert.ok(!g(4).includes("four"));
        assert.match(m(5),/fifth time/);
        assert.ok(!g(5).includes("fifth"));
        assert.match(m(6),/Gashmu says so/);
        assert.ok(!g(6).includes("Gashmu"));
        assert.match(m(9),/strengthen my hands/);
        assert.match(g(9),/I strengthened my hands/);
        assert.match(m(11),/I will not enter/);
        assert.ok(!g(11).includes("not enter"));
        assert.match(m(14),/prophetess.*rest of the prophets/);
        assert.match(g(14),/the prophet.*the priests/);
        assert.match(m(15),/Elul.*fifty-two days/);
        assert.match(g(15),/Edoud.*fifty-two days/);
        assert.match(m(19),/good deeds/);
        assert.match(g(19),/his words/);
    }


    if (idIndex.has("mt/wlc/Neh/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/17/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=72;n++) {
            const mapping=findMappingForMT(mt(n).id);
            const native=n===68?79:n>=69?n+1:n;
            assert.deepEqual(mapping.lxx,[26,27].includes(n)?[]:[gr(native).id]);
        }
        assert.equal(mt(3).readings.length,1);
        assert.equal(mt(52).readings.length,1);
        assert.match(m(3),/he said.*heat of the sun/);
        assert.match(g(3),/I said.*sun is up/);
        assert.match(m(13),/eight hundred forty-five/);
        assert.match(g(13),/eight hundred forty/);
        assert.doesNotMatch(g(13),/five/);
        assert.match(m(26),/Bethlehem.*Netophah/);
        assert.match(m(27),/Anathoth/);
        assert.match(m(68),/Camels.*six thousand seven hundred and twenty/);
        assert.match(g(79),/Donkeys.*two thousand seven hundred/);
        assert.match(m(69),/five hundred and thirty/);
        assert.match(g(70),/garments for the priests, thirty/);
        assert.match(m(72),/seventh month came/);
        assert.doesNotMatch(g(73),/seventh month/);
        const labels=verses.filter(v=>v.id.startsWith("lxx/swete/Neh/17/")).map(v=>v.id);
        assert.equal(labels.length,70);
    }


    if (idIndex.has("mt/wlc/Neh/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/18/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for (let n=1;n<=18;n++) {
            const mapping=findMappingForMT(mt(n).id);
            assert.deepEqual(mapping.lxx,[gr(n===3?2:n).id]);
            if (n===2) assert.deepEqual(mapping.mt,[mt(2).id,mt(3).id]);
        }
        assert.equal(gr(3),undefined);
        for (const [n,label] of [[1,"(¹)"],[2,"³"]]) {
            assert.ok(gr(n).source_text.includes(label+"καὶ"));
            const marker=gr(n).source_tokens.find(t=>t.surface.trim()===label);
            assert.ok(marker);
            assert.equal(marker.components.length,0);
        }
        assert.match(g(1),/seventh month arrived.*Water Gate/);
        assert.doesNotMatch(m(1),/seventh month/);
        assert.match(m(6),/Amen, amen.*their hands raised/);
        assert.equal((g(6).match(/amen/gi)||[]).length,1);
        assert.doesNotMatch(g(6),/hands raised/);
        assert.match(g(8),/Ezra was teaching.*knowledge of the Lord/);
        assert.match(m(10),/joy of Yahweh is your stronghold/);
        assert.match(g(10),/it is our strength/);
        assert.match(g(15),/with trumpets.*cypress trees/);
        assert.match(m(15),/oil trees/);
        assert.match(m(18),/according to the regulation/);
        assert.doesNotMatch(g(18),/according to the regulation/);
    }


    if (idIndex.has("mt/wlc/Neh/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/19/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for (let n=1;n<=37;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(mt(6).readings[0].qere.upstream_id,"1662m");
        assert.equal(mt(17).readings[0].qere.upstream_id,"161pu");
        assert.match(m(1),/earth upon them/);
        assert.doesNotMatch(g(1),/earth/);
        assert.match(m(3),/a fourth of the day.*another fourth/);
        assert.doesNotMatch(g(3),/fourth/);
        assert.match(g(6),/Ezra said/);
        assert.doesNotMatch(m(6),/Ezra/);
        assert.match(m(7),/Ur of the Chaldeans/);
        assert.match(g(7),/country of the Chaldeans/);
        assert.match(m(9),/Sea of Reeds/);
        assert.match(g(9),/Red Sea/);
        assert.match(m(18),/This is your god who brought you up/);
        assert.match(g(18),/These are the gods who brought us out/);
        assert.match(m(27),/they delivered them/);
        assert.match(g(27),/you saved them/);
        assert.match(m(35),/their kingdom/);
        assert.match(g(35),/your kingdom/);
        const connective=gr(37).layers.direct.tokens.find(token=>token.surface==="goes");
        assert.ok(connective);
        assert.equal(highlight(gr(37),connective.id).size,0);
    }


    if (idIndex.has("mt/wlc/Neh/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/20/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        assert.deepEqual(findMappingForMT(mt(1).id).lxx,["lxx/swete/Neh/19/38"]);
        assert.deepEqual(findMappingForMT(mt(12).id).lxx,[]);
        assert.equal(gr(11),undefined);
        const span=findMappingForMT(mt(21).id);
        assert.deepEqual(span.mt,[mt(21).id,mt(22).id]);
        assert.deepEqual(span.lxx,[gr(20).id,gr(21).id]);
        assert.equal(mt(20).readings[0].qere.upstream_id,"16B4V");
        assert.match(m(2),/Nehemiah the governor/);
        assert.doesNotMatch(g(1),/governor/);
        assert.match(g(29),/They cursed them.*our commandments/);
        assert.doesNotMatch(m(30),/They cursed them/);
        assert.match(m(33),/a third of the shekel/);
        assert.match(g(32),/a third of the didrachm/);
        assert.match(m(38),/first of our dough and our contributions/);
        assert.match(g(37),/firstfruits of our grain/);
        assert.match(m(39),/a son of Aaron/);
        assert.match(g(38),/the priest Aaron/);
        assert.match(m(40),/the ministering priests/);
        assert.match(g(39),/the priests and the ministers/);
    }


    if (idIndex.has("mt/wlc/Neh/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/21/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        const gaps=new Set([16,20,21,28,29,32,33,34,35]);
        for(let n=1;n<=36;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,gaps.has(n)?[]:[gr(n).id]);
        assert.equal(mt(17).readings[0].qere.upstream_id,"16v9T");
        assert.match(m(3),/temple servants/);
        assert.doesNotMatch(g(3),/temple servants/);
        assert.match(m(6),/sons of Perez.*four hundred sixty-eight/);
        assert.match(g(6),/sons of Seres.*four hundred sixty-eight/);
        assert.match(m(12),/eight hundred twenty-two/);
        assert.doesNotMatch(g(12),/eight hundred/);
        assert.match(g(18),/^Two hundred eighty-four\.$/);
        assert.match(m(23),/fixed provision/);
        assert.doesNotMatch(g(23),/fixed provision/);
        assert.match(m(30),/valley of Hinnom/);
        assert.doesNotMatch(g(30),/Hinnom/);
    }


    if (idIndex.has("mt/wlc/Neh/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/22/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        const gaps=new Set([4,5,6,15,16,17,18,19,20,21,38,40,41]);
        for (let n=1;n<=47;n++) {
            const mapping=findMappingForMT(mt(n).id);
            assert.deepEqual(mapping.lxx,gaps.has(n)?[]:[gr(n===9?8:n).id]);
        }
        assert.deepEqual(findMappingForMT(mt(8).id).mt,[mt(8).id,mt(9).id]);
        for(const [n,id] of [[9,"16ZT8"],[14,"16mHM"],[16,"16rRa"],[46,"16EUu"]])
            assert.equal(mt(n).readings[0].qere.upstream_id,id);
        assert.match(m(27),/lyres/);
        assert.match(g(27),/tholatha/);
        assert.match(m(30),/the gates/);
        assert.match(g(30),/the gatekeepers/);
        assert.match(m(31),/I brought up.*two great thanksgiving companies/);
        assert.match(g(31),/they brought up/);
        assert.doesNotMatch(g(31),/thanksgiving/);
        assert.match(m(37),/Fountain Gate/);
        assert.match(g(37),/Praise Gate/);
        assert.match(m(47),/days of Nehemiah/);
        assert.doesNotMatch(g(47),/Nehemiah/);
    }


    if (idIndex.has("mt/wlc/Neh/13/1")) {
        const mt=n=>idIndex.get("mt/wlc/Neh/13/"+n);
        const gr=n=>idIndex.get("lxx/swete/Neh/23/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(23).readings.map(x=>x.qere.upstream_id),["16TsQ","16HAP"]);
        assert.match(m(2),/he hired Balaam/);
        assert.match(g(2),/they hired Balaam/);
        assert.match(m(3),/they separated all mixed company/);
        assert.match(g(3),/every mixed person in Israel was granted favor/);
        assert.match(m(5),/he made for him a large chamber/);
        assert.match(g(5),/he made for himself a large storehouse/);
        assert.match(m(9),/they purified.*grain offering/);
        assert.match(g(9),/I cleansed.*manna/);
        assert.match(m(16),/the Tyrians/);
        assert.doesNotMatch(g(16),/Tyrians/);
        assert.ok(gr(16).source_tokens.some(t=>t.surface==="Ἰερουσαλήμ"));
        assert.match(m(19),/I gave the order and the doors were shut/);
        assert.match(g(19),/I closed the gates/);
        const until=gr(19).layers.direct.tokens.find(t=>t.surface==="until");
        assert.ok(until);
        assert.equal(highlight(gr(19),until.id).size,0);
        assert.match(m(28),/I drove him away/);
        assert.match(g(28),/I expelled them/);
        assert.match(m(31),/Remember me, my God/);
        assert.match(g(31),/Remember me, our God/);
    }


    if (idIndex.has("mt/wlc/Esth/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/1/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(mt(16).readings[0].qere.upstream_id,"172tG");
        for (const [v, name] of [[mt(1),"Ahasuerus"],[gr(1),"Artaxerxes"]]) {
            const [a,b]=v.layers.direct.tokens.filter(t=>t.surface===name);
            assert.ok(a && b);
            assert.ok(!highlight(v,a.id).has(b.id));
            assert.ok(!highlight(v,b.id).has(a.id));
        }
        assert.match(m(1),/India.*Cush/);
        assert.doesNotMatch(g(1),/Cush/);
        assert.match(m(5),/seven days/);
        assert.match(g(5),/wedding.*six days/);
        assert.match(g(7),/thirty thousand talents/);
        assert.doesNotMatch(m(7),/talents/);
        assert.match(m(8),/according to the law.*no compulsion/);
        assert.match(g(8),/not according to a prescribed law/);
        assert.match(m(9),/Vashti/);
        assert.match(g(9),/Astin/);
        assert.match(m(22),/every man should rule/);
        assert.match(g(22),/fear for them in their houses/);
    }


    if (idIndex.has("mt/wlc/Esth/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/2/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const control=gr(3).source_tokens.find(t=>t.surface.trim()==="\u0081");
        assert.ok(control);
        assert.equal(control.components.length,0);
        assert.match(m(1),/he remembered Vashti/);
        assert.match(g(1),/no longer remembered Astin/);
        assert.match(m(7),/Hadassah.*as a daughter/);
        assert.match(g(7),/Ameinadab.*as a wife/);
        assert.match(m(14),/Shaashgaz.*concubines/);
        assert.match(g(14),/Gai.*keeper of the women/);
        assert.match(m(16),/tenth month.*Tebeth/);
        assert.match(g(16),/twelfth month.*Adar/);
        assert.match(m(19),/virgins were gathered a second time/);
        assert.doesNotMatch(g(19),/gathered/);
        assert.match(g(20),/fear God/);
        assert.doesNotMatch(m(20),/fear God/);
        assert.match(m(21),/Bigthan and Teresh/);
        assert.match(g(21),/because Mordochaios had been promoted/);
        assert.match(g(23),/royal library/);
    }


    if (idIndex.has("mt/wlc/Esth/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/3/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(mt(4).readings[0].qere.upstream_id,"171go");
        assert.match(m(1),/Agagite/);
        assert.match(g(1),/Bougaian/);
        assert.match(m(2),/kneeling and bowing down/);
        assert.doesNotMatch(g(2),/kneeling/);
        assert.match(m(7),/month of Nisan.*a pur/);
        assert.doesNotMatch(g(7),/Nisan/);
        assert.match(g(8),/the lot on the fourteenth/);
        assert.match(m(12),/sealed with the ring/);
        assert.doesNotMatch(g(12),/sealed/);
        assert.match(m(15),/sat down to drink/);
        assert.match(g(15),/were feasting/);
    }


    if (idIndex.has("mt/wlc/Esth/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/4/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===6?[]:[gr(n).id]);
        assert.equal(gr(6),undefined);
        assert.equal(mt(7).readings[0].qere.upstream_id,"17iqH");
        assert.match(m(1),/cry.*great and bitter/);
        assert.match(g(1),/A nation that has done no wrong/);
        assert.match(m(8),/before him for her people/);
        assert.match(g(8),/Call upon the Lord/);
        assert.match(m(11),/has not been called.*execute them/);
        assert.match(g(11),/no deliverance/);
        assert.match(m(14),/remain silent/);
        assert.match(g(14),/disregard it/);
        assert.match(m(16),/I perish, I perish/);
        assert.equal((g(16).match(/perish/g) ?? []).length,1);
    }


    if (idIndex.has("mt/wlc/Esth/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/5/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n<3?[]:[gr(n).id]);
        assert.equal(gr(1),undefined);
        assert.equal(gr(2),undefined);
        assert.match(m(2),/gained favor.*gold scepter/);
        assert.match(m(4),/have prepared/);
        assert.match(g(4),/my special day/);
        assert.match(m(6),/half of the kingdom/);
        assert.doesNotMatch(g(6),/half/);
        assert.ok(gr(7).source_tokens.some(t=>t.surface==="Γὸ"));
        assert.match(m(8),/the word of the king/);
        assert.match(g(8),/the same things/);
        assert.match(m(9),/not stand up/);
        assert.doesNotMatch(g(9),/stand/);
        assert.match(m(11),/number of his sons/);
        assert.doesNotMatch(g(11),/sons/);
        const gre=gr(12), pro=gre.source_tokens.find(t=>t.surface==="ἐμέ"),
            conj=gre.source_tokens.find(t=>t.id.endsWith("/18"));
        assert.ok(pro && conj);
        assert.equal(conj.surface,"καὶ");
        assert.match(gre.source_text,/ἐμέκαὶ/);
        assert.ok(!highlight(gre,pro.components[0].id).has(conj.components[0].id));
        assert.match(m(14),/fifty cubits high/);
        assert.match(g(14),/the timber was prepared/);
    }


    if (idIndex.has("mt/wlc/Esth/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/6/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(13).id);
        assert.deepEqual(span.mt,[mt(13).id,mt(14).id]);
        assert.deepEqual(span.lxx,[gr(13).id]);
        assert.equal(gr(14),undefined);
        assert.equal(gr(13).source_tokens.find(t=>t.surface.trim()==="¹⁴")?.components.length,0);
        assert.match(m(1),/sleep of the king fled/);
        assert.match(g(1),/the Lord removed the sleep/);
        assert.match(m(2),/Bigthana and Teresh/);
        assert.doesNotMatch(g(2),/Bigthana/);
        assert.match(m(8),/royal crown/);
        assert.match(g(8),/fine linen/);
        assert.doesNotMatch(g(8),/crown/);
        assert.match(m(10),/sitting at the gate/);
        assert.match(g(10),/serving in the court/);
        assert.match(g(13),/the living God.*the eunuchs came/);
        assert.doesNotMatch(m(13),/living God/);
    }


    if (idIndex.has("mt/wlc/Esth/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/7/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/my people as my request/);
        assert.match(g(3),/my word as my request/);
        assert.match(m(4),/loss of the king/);
        assert.match(g(4),/our children.*not worthy of the court/);
        assert.match(m(7),/in his wrath/);
        assert.doesNotMatch(g(7),/wrath/);
        assert.match(m(8),/covered Haman’s face/);
        assert.match(g(8),/showed dismay/);
        assert.match(m(9),/Harbonah/);
        assert.match(g(9),/Bougathan/);
        assert.match(m(10),/they hanged Haman/);
        assert.match(g(10),/Haman was hanged/);
    }


    if (idIndex.has("mt/wlc/Esth/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/8/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([1,7,13].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["173sH","17spB","17s9p","17wPL"]);
        assert.match(m(3),/wept/);
        assert.doesNotMatch(g(3),/wept/);
        assert.match(m(6),/destruction of my kindred/);
        assert.match(g(6),/destruction of my native land/);
        assert.match(m(9),/third month.*Sivan.*twenty-third/);
        assert.match(g(9),/first month.*Nisa.*twenty-third/);
        assert.match(m(11),/stand for their lives/);
        assert.match(g(11),/use their laws/);
        assert.ok(gr(15).source_tokens.some(t=>t.surface==="ἐχάρησαν"));
        assert.equal((g(17).match(/was published/g) ?? []).length,2);
        assert.match(g(17),/were circumcised/);
        assert.doesNotMatch(m(17),/circumcised/);
    }


    if (idIndex.has("mt/wlc/Esth/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/9/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=29;n++) {
            const refs=n===5?[]:n===27||n===28?[gr(27).id,gr(28).id]:[gr(n).id];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs);
        }
        assert.deepEqual(findMappingForMT(mt(30).id).lxx,[]);
        assert.deepEqual(findMappingForMT(mt(31).id).lxx,[gr(30).id]);
        assert.deepEqual(findMappingForMT(mt(32).id).lxx,[gr(31).id]);
        assert.deepEqual([15,18,19,27].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["17Eoc","17nrb","173Nb","17VLE"]);
        assert.match(m(1),/was reversed/);
        assert.doesNotMatch(g(1),/reversed/);
        assert.match(m(10),/not stretch out their hand against the plunder/);
        assert.match(g(10),/they plundered/);
        assert.match(g(19),/capital cities.*fifteenth/);
        assert.doesNotMatch(m(19),/fifteenth/);
        assert.match(m(24),/Agagite/);
        assert.match(g(24),/Macedonian/);
        assert.match(m(26),/Purim.*Pur/);
        assert.equal((g(26).match(/Phrourai/g) ?? []).length,2);
        assert.match(m(32),/command of Esther/);
        assert.match(g(31),/written for a memorial/);
    }


    if (idIndex.has("mt/wlc/Esth/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Esth/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Esth/10/"+n+"a");
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=3;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(!verses.some(v=>/^lxx\/swete\/Esth\/10\/\d+$/.test(v.id)));
        assert.equal(mt(1).readings[0].qere.upstream_id,"17TQ4");
        assert.match(m(1),/levy/);
        assert.match(g(1),/wrote/);
        assert.match(m(2),/Media and Persia/);
        assert.match(g(2),/Persia and Media/);
        assert.match(m(3),/second to the king/);
        assert.match(g(3),/succeeded the king/);
    }


    if (idIndex.has("mt/wlc/Job/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/1/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([4,10,21].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18wM5","18J9J","182tS"]);
        assert.match(m(1),/Uz/);
        assert.match(g(1),/Ausitis/);
        assert.match(m(5),/burnt offerings.*cursed God/);
        assert.match(g(5),/one calf for sin/);
        assert.match(m(6),/sons of God.*the accuser/);
        assert.match(g(6),/angels of God.*the slanderer/);
        assert.match(m(15),/Sheba/);
        assert.doesNotMatch(g(15),/Sheba/);
        assert.match(m(17),/Chaldeans/);
        assert.match(g(17),/horsemen/);
        assert.ok(gr(17).source_tokens.some(t=>t.surface==="γ" && t.morphology==="NUM.INDECL"));
        assert.match(m(19),/wilderness/);
        assert.doesNotMatch(g(19),/wilderness/);
        assert.match(gr(19).source_text,/ἐκ τῆς ὲτελεύτηησαν/);
        assert.match(g(21),/As it seemed good to the Lord/);
        assert.doesNotMatch(m(21),/seemed good/);
    }


    if (idIndex.has("mt/wlc/Job/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/2/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for (let n=1;n<=13;n++) {
            const refs=n===7||n===8?[7,8]:n===9?[9,"9a","9b","9c","9d"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(k=>gr(k).id));
        }
        assert.equal(mt(7).readings[0].qere.upstream_id,"18vCn");
        assert.match(m(3),/ruin him without reason/);
        assert.equal((g(3).match(/possessions/g) ?? []).length,2);
        assert.match(gr(5).source_text,/αὐτοῦεἰ/);
        assert.match(m(8),/amid the ashes/);
        assert.match(g(8),/dunghill outside the city/);
        for(const [n,sign] of [["9a","ᵃ"],["9b","b"],["9c","c"],["9d","d"]]) {
            const marker=gr(n).source_tokens[0];
            assert.equal(marker.surface,sign);
            assert.equal(marker.components.length,0);
        }
        assert.match(m(9),/Curse God and die/);
        assert.match(g("9d"),/some word to the Lord and die/);
        assert.match(g(11),/king of the Thimanites/);
        assert.doesNotMatch(m(11),/king/);
    }


    if (idIndex.has("mt/wlc/Job/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/3/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=26;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,(n===22||n===23?[22,23]:[n]).map(k=>gr(k).id));
        assert.match(m(4),/That day/);
        assert.match(g(4),/That night/);
        assert.equal(gr(6).source_tokens.find(t=>t.surface.trim()==="⁶")?.components.length,0);
        assert.match(gr(6).source_text,/⁶καὶ/);
        assert.match(m(8),/rouse Leviathan/);
        assert.match(g(8),/master the great sea creature/);
        assert.match(m(9),/eyelids of dawn/);
        assert.match(g(9),/morning star rising/);
        assert.match(m(14),/built ruins/);
        assert.match(g(14),/exulting over swords/);
        assert.match(m(19),/free from his master/);
        assert.match(g(19),/fearing his master/);
        assert.match(m(22),/find a grave/);
        assert.match(g(23),/^death/);
    }


    if (idIndex.has("mt/wlc/Job/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/4/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(5).source_text,/ἐσπούδασας\.5$/);
        assert.equal(gr(5).source_tokens.find(t=>t.surface==="5")?.components.length,0);
        assert.match(m(6),/fear your confidence/);
        assert.match(g(6),/fear grounded in folly/);
        assert.match(m(9),/breath of God/);
        assert.match(g(9),/command of the Lord/);
        assert.match(m(11),/A lion perishes/);
        assert.match(g(11),/ant-lion/);
        assert.match(m(12),/caught a whisper/);
        assert.match(g(12),/some true word/);
        assert.match(m(16),/^It stood/);
        assert.match(g(16),/^I stood up/);
        assert.match(m(21),/cord pulled up/);
        assert.match(g(21),/blew upon them/);
    }


    if (idIndex.has("mt/wlc/Job/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/5/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=27;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/holy ones/);
        assert.match(g(1),/holy angels/);
        assert.match(m(3),/cursed his dwelling/);
        assert.match(g(3),/habitation was devoured/);
        assert.match(m(7),/sparks fly high/);
        assert.match(g(7),/of a vulture/);
        assert.match(m(11),/mourners/);
        assert.match(g(11),/the lost/);
        assert.match(m(15),/from the sword/);
        assert.match(g(15),/may they perish in war/);
        assert.match(m(23),/stones of the field/);
        assert.doesNotMatch(g(23),/stones/);
        assert.match(m(26),/like a heap/);
        assert.match(g(26),/ripe grain.*or like a heap/);
    }


    if (idIndex.has("mt/wlc/Job/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/6/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=30;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([2,21,29].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18jJf","18Env","18zd1"]);
        assert.match(m(4),/my spirit drinks their poison/);
        assert.match(g(4),/drinks up my blood/);
        assert.match(gr(4).source_text,/λαλεῖνἵκεντοῦσί/);
        assert.equal(gr(4).source_tokens.find(t=>t.surface==="ἵ")?.components.length,0);
        assert.match(m(6),/juice of mallow/);
        assert.match(g(6),/empty words/);
        assert.match(m(9),/cut me off/);
        assert.match(g(9),/not destroy me completely/);
        assert.match(m(18),/into the waste/);
        assert.match(g(18),/became homeless/);
        assert.equal(gr(23).source_tokens.find(t=>t.surface.trim()==="²³")?.components.length,0);
        assert.match(m(30),/palate/);
        assert.match(g(30),/throat/);
    }


    if (idIndex.has("mt/wlc/Job/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/7/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===15?14:n).id]);
        assert.equal(gr(15),undefined);
        assert.equal(mt(5).readings[0].qere.upstream_id,"18Nvj");
        assert.match(m(2),/longs for shade/);
        assert.match(g(2),/obtained shade/);
        assert.match(m(6),/weaver’s shuttle/);
        assert.match(g(6),/lighter than speech/);
        assert.match(m(9),/Sheol/);
        assert.match(g(9),/Hades/);
        assert.ok(gr(9).source_tokens.some(t=>t.surface==="ᾅδην"));
        assert.match(m(12),/sea monster/);
        assert.match(g(12),/dragon/);
        assert.match(m(15),/death rather than/);
        assert.match(g(14),/my bones from death/);
        assert.match(m(20),/burden upon myself/);
        assert.match(g(20),/burden to you/);
    }


    if (idIndex.has("mt/wlc/Job/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/8/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Bildad the Shuhite/);
        assert.match(g(1),/Baldad the Saucheiktes/);
        assert.match(m(6),/awake on behalf of you/);
        assert.match(g(6),/hear your supplication/);
        assert.match(m(9),/our days are a shadow/);
        assert.match(g(9),/our life is a shadow/);
        assert.match(m(13),/paths of all who forget God/);
        assert.match(g(13),/end of all who forget the Lord/);
        assert.match(m(19),/joy of his way/);
        assert.match(g(19),/ruin of a godless man/);
        assert.match(m(20),/hand of evildoers/);
        assert.match(g(20),/gift of a godless one/);
        assert.match(m(21),/a joyful shout/);
        assert.match(g(21),/thanksgiving/);
    }


    if (idIndex.has("mt/wlc/Job/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/9/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=35;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([13,30].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18BqY","181ME"]);
        assert.doesNotMatch(m(7),/angels/);
        assert.match(g(7),/his angels/);
        assert.match(m(9),/Bear, Orion and the Pleiades/);
        assert.match(g(9),/Pleiades.*Hesperos.*Arktouros/);
        assert.match(m(13),/not turn away his anger.*helpers of Rahab/);
        assert.match(g(13),/has turned away anger.*sea creatures/);
        assert.match(m(22),/both a blameless one and a wicked one/);
        assert.match(g(22),/Anger destroys a great person and a mighty ruler/);
        assert.match(m(26),/ships of reed/);
        assert.match(g(26),/trace of way/);
        assert.match(m(33),/^There is no arbiter/);
        assert.match(g(33),/^If only there were the mediator/);
    }


    if (idIndex.has("mt/wlc/Job/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/10/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===22?21:n).id]);
        assert.equal(gr(22),undefined);
        assert.deepEqual(mt(20).readings.map(r=>r.qere.upstream_id),["18otL","18KjJ"]);
        assert.match(m(2),/Do not condemn me/);
        assert.match(g(2),/Do not teach me to act impiously/);
        assert.match(m(8),/you swallow me up/);
        assert.match(g(8),/you struck me/);
        assert.equal(gr(9).source_tokens.find(t=>t.surface==="§9")?.components.length,0);
        assert.match(gr(9).source_text,/^§9μνήσθητι/);
        assert.match(m(13),/hid these things in your heart/);
        assert.match(g(13),/nothing is impossible for you/);
        assert.match(m(22),/no order/);
        assert.match(g(21),/life of mortals/);
        assert.equal(gr(21).source_tokens.find(t=>t.surface.trim()==="(22)")?.components.length,0);
    }


    if (idIndex.has("mt/wlc/Job/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/11/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=20;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Zophar the Naamathite/);
        assert.match(g(1),/Sophar the Minaios/);
        assert.match(m(4),/My teaching is pure/);
        assert.match(g(4),/clean in the works/);
        assert.match(m(6),/secrets of wisdom.*some of your guilt/);
        assert.match(g(6),/power of wisdom.*deserved things/);
        assert.match(m(10),/imprisons/);
        assert.match(g(10),/overturns everything/);
        assert.match(m(12),/colt of a wild donkey/);
        assert.match(g(12),/swims in vain in words/);
        assert.match(m(17),/lifetime.*brighter than noon/);
        assert.match(g(17),/prayer.*morning star/);
      }

    if (idIndex.has("mt/wlc/Job/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/12/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/called to God/);
        assert.doesNotMatch(g(4),/called/);
        assert.equal(gr(5).source_tokens.find(t=>t.surface.trim()==="(6)")?.components.length,0);
        assert.match(m(9),/hand of Yahweh/);
        assert.match(g(9),/hand of the Lord/);
        assert.match(m(11),/ear test words/);
        assert.match(g(11),/mind discerns words/);
        assert.match(m(16),/the one straying and the one leading astray/);
        assert.match(g(16),/knowledge and understanding/);
        assert.match(m(18),/loosens the bond of kings/);
        assert.match(g(18),/seats kings upon thrones/);
        assert.match(g(21),/healed the lowly/);
        assert.match(m(23),/makes great the nations/);
        assert.match(g(23),/lays low nations/);
        assert.match(m(25),/^They grope/);
        assert.match(g(25),/^May they grope/);
    }

    if (idIndex.has("mt/wlc/Job/13/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/13/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/13/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=28;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===7||n===8?[gr(7).id,gr(8).id]:[gr(n).id]);
        assert.equal(gr(8).source_tokens.find(t=>t.surface.trim()==="8")?.components.length,0);
        assert.match(m(3),/speak to Shaddai/);
        assert.match(g(3),/if he wishes/);
        assert.match(m(13),/whatever come upon me/);
        assert.match(g(13),/rest from anger/);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["184U9","18Vvg"]]);
        assert.match(m(15),/kill me; I have no hope/);
        assert.match(g(15),/ruler subdues me/);
        assert.match(m(16),/a godless one will not come/);
        assert.match(g(16),/deceit will not enter/);
        assert.match(m(22),/I will speak and you answer me/);
        assert.match(g(22),/you will speak, and I will give an answer/);
        assert.match(m(27),/my feet in the stocks/);
        assert.match(g(28),/a leather bag/);
    }

    if (idIndex.has("mt/wlc/Job/14/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/14/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/14/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===7?6:n).id]);
        assert.equal(gr(7),undefined);
        assert.deepEqual(mt(5).readings.map(r=>r.qere.upstream_id),["18Vg9"]);
        assert.match(m(3),/bring me into judgment/);
        assert.match(g(3),/made this one enter into judgment/);
        assert.match(m(7),/hope for a tree/);
        assert.match(g(6),/hope for a tree/);
        assert.match(m(13),/in Sheol/);
        assert.match(g(13),/in Hades/);
        assert.match(m(14),/will he live again\?/);
        assert.match(g(14),/he will live\./);
        assert.match(m(15),/long for the work/);
        assert.match(g(15),/do not disown the works/);
        assert.match(m(19),/hope of a mortal/);
        assert.match(g(19),/endurance of a human/);
    }

    if (idIndex.has("mt/wlc/Job/15/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/15/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/15/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=35;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([15,22,31].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18Vdb","18Ade","18e1m"]);
        assert.match(m(2),/east wind/);
        assert.match(g(2),/distress of belly/);
        assert.match(m(8),/keep wisdom to yourself/);
        assert.match(g(8),/wisdom has come to you/);
        assert.match(m(11),/consolations of God/);
        assert.match(g(11),/have been whipped/);
        assert.match(m(22),/a sword/);
        assert.match(g(22),/hands of iron/);
        assert.match(g(23),/food for vultures/);
        assert.match(m(30),/flame will dry up his shoot/);
        assert.match(g(30),/wind wither his shoot/);
        assert.match(m(35),/give birth to evil/);
        assert.match(g(35),/receive pains/);
    }

    if (idIndex.has("mt/wlc/Job/16/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/16/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/16/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===4?[gr(4).id,gr(5).id]:[gr(n<4?n:n+1).id]);
        assert.equal(gr(9).source_tokens.find(t=>t.surface.trim()==="⁹")?.components.length,0);
        assert.deepEqual(mt(16).readings.map(r=>r.qere.upstream_id),["18byd"]);
        assert.match(m(2),/miserable comforters/);
        assert.match(g(2),/advocates of evils/);
        assert.match(m(6),/my pain is not relieved/);
        assert.match(g(7),/will not feel the pain/);
        assert.match(m(12),/my neck/);
        assert.match(g(13),/by the hair/);
        assert.match(m(13),/His archers/);
        assert.match(g(14),/with spears/);
        assert.match(m(16),/My face is reddened/);
        assert.match(g(17),/My belly has been burned/);
        assert.match(m(20),/My mockers are my friends/);
        assert.match(g(21),/May my supplication/);
        assert.match(g(23),/numbered years have come/);
    }

    if (idIndex.has("mt/wlc/Job/17/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/17/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/17/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=16;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/my days are extinguished/);
        assert.match(g(1),/ask for burial/);
        assert.match(m(3),/stand surety for me/);
        assert.match(g(3),/strangers stole my belongings/);
        assert.match(m(7),/limbs are like a shadow/);
        assert.match(g(7),/besieged severely by all/);
        assert.match(m(11),/my plans are torn away/);
        assert.match(g(11),/joints of my heart/);
        assert.match(m(12),/They turn night into day/);
        assert.match(g(12),/I turned night into day/);
        assert.match(m(16),/bars of Sheol/);
        assert.match(g(16),/with me into Hades/);
    }

    if (idIndex.has("mt/wlc/Job/18/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/18/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/18/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/counted as a beast/);
        assert.match(g(3),/silent like four-footed animals/);
        assert.match(m(4),/a rock move away/);
        assert.match(g(4),/mountains be overturned/);
        assert.match(m(11),/Terrors terrify him/);
        assert.match(g(11),/a severe famine/);
        assert.match(m(13),/firstborn of death/);
        assert.match(g(13),/death will devour his choice things/);
        assert.match(m(14),/king of terrors/);
        assert.match(g(14),/royal charge/);
        assert.match(m(17),/no name for him abroad/);
        assert.match(g(17),/there exists a name for him abroad/);
        assert.match(m(18),/drive him out from the world/);
        assert.doesNotMatch(g(18),/world/);
        assert.match(g(19),/others will live in what was his/);
    }

    if (idIndex.has("mt/wlc/Job/19/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/19/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/19/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=29;n++){
            const refs=n===4?[4,"4a"]:n===16||n===17?[16,17]:n===25||n===26?[25,26]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(r=>gr(r).id));
        }
        for(const [n,mark] of [[1,"῾"],[1,"᾿"],["4a","a"],[17,"17"],[26,"⁶"]])
            assert.equal(gr(n).source_tokens.find(t=>t.surface.trim()===mark)?.components.length,0);
        assert.deepEqual(mt(29).readings.map(r=>r.qere.upstream_id),["18Exz"]);
        for(const v of [mt(21),gr(21)]){
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
            const verbs=v.source_tokens.flatMap(t=>t.components)
                .filter(c=>["חנ","ελεησατε"].includes(norm(c.surface)));
            const words=v.layers.direct.tokens.filter(t=>t.surface==="mercy");
            assert.equal(verbs.length,2);
            assert.equal(words.length,2);
            for(const [i,word] of words.entries()){
                const active=highlight(v,word.id);
                assert.ok(active.has(verbs[i].id));
                assert.ok(!active.has(verbs[1-i].id));
            }
        }
        assert.match(m(3),/ten times/);
        assert.match(g(3),/the Lord made me thus/);
        assert.match(m(20),/skin of my teeth/);
        assert.doesNotMatch(g(20),/skin of my teeth/);
        assert.match(m(25),/my redeemer lives.*stand upon the dust/);
        assert.match(g(25),/deliver me is everlasting/);
        assert.match(m(26),/from my flesh I will see God/);
        assert.match(g(26),/raise my skin/);
        assert.doesNotMatch(g(26),/see God/);
        assert.match(m(29),/there is judgment/);
        assert.match(g(29),/where their substance is/);
    }

    if (idIndex.has("mt/wlc/Job/20/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/20/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/20/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=29;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(11).readings.map(r=>r.qere.upstream_id),["18R1Q"]);
        assert.match(m(2),/my thoughts move me to answer/);
        assert.match(g(2),/I would contradict you/);
        assert.match(m(6),/his height rises to the heavens/);
        assert.match(g(6),/his gifts should ascend to heaven/);
        assert.match(m(10),/His sons will appease/);
        assert.match(g(10),/weaker people destroy his sons/);
        assert.match(m(15),/God drives it out from his belly/);
        assert.match(g(15),/angel will drag him out from his house/);
        assert.match(m(19),/abandoned the poor/);
        assert.match(g(19),/houses of many mighty people/);
        assert.match(m(24),/weapon of iron/);
        assert.match(g(24),/hand of iron/);
        assert.match(g(29),/from the overseer/);
    }

    if (idIndex.has("mt/wlc/Job/21/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/21/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/21/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=34;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([13,20].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18Kmu","18Pf6"]);
        assert.match(m(3),/you may mock/);
        assert.match(g(3),/will not laugh at me/);
        assert.match(m(5),/on your mouth/);
        assert.match(g(5),/upon a cheek/);
        assert.match(m(13),/in a moment they go down to Sheol/);
        assert.match(g(13),/rest of Hades/);
        assert.match(m(16),/not in their hand/);
        assert.match(g(16),/were in their hands/);
        assert.match(m(17),/^How often/);
        assert.match(g(17),/lamp of godless people will be extinguished/);
        assert.match(m(22),/judges the high ones/);
        assert.match(g(22),/judge murders/);
        assert.match(m(24),/full of milk/);
        assert.match(g(24),/full of fat/);
        assert.match(gr(25).source_text,/οὐφαγὼν/);
        assert.ok(gr(25).source_tokens.some(t=>t.surface==="φαγὼν"&&t.components.length===1));
    }

    if (idIndex.has("mt/wlc/Job/22/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/22/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/22/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=30;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/a man be of use to God/);
        assert.match(g(2),/teaching understanding and knowledge/);
        assert.match(m(10),/sudden fear/);
        assert.match(g(10),/extraordinary war/);
        assert.match(m(14),/he does not see/);
        assert.match(g(14),/he will not be seen/);
        assert.match(m(15),/evildoers trod/);
        assert.match(g(15),/righteous men trod/);
        assert.match(m(18),/far from me/);
        assert.match(g(18),/far from him/);
        assert.match(m(25),/Shaddai will become your gold/);
        assert.match(g(25),/helper against enemies/);
        assert.equal(gr(29).source_tokens.find(t=>t.surface.trim()==="῾")?.components.length,0);
        assert.match(m(30),/one who is not innocent/);
        assert.match(g(30),/deliver an innocent one/);
    }

    if (idIndex.has("mt/wlc/Job/23/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/23/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/23/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(gr(1).source_tokens.find(t=>t.surface.trim()==="᾿")?.components.length,0);
        assert.match(m(2),/my hand is heavy/);
        assert.match(g(2),/his hand has become heavy/);
        assert.match(m(5),/the words with which he would answer me/);
        assert.match(g(5),/the remedies/);
        assert.match(m(6),/Would he contend/);
        assert.match(g(6),/he will come upon me with much strength/);
        assert.match(m(10),/I will come out like gold/);
        assert.match(g(11),/I will come out in his commands/);
        assert.match(m(12),/more than my allotted portion/);
        assert.match(g(12),/hid his words in my bosom/);
        assert.match(m(17),/not been silenced/);
        assert.match(g(17),/did not know that darkness would come/);
    }

    if (idIndex.has("mt/wlc/Job/24/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/24/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/24/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([1,6].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["186Qq","18Afb"]);
        for(const [n,mark] of [[7,"§⁷"],[13,"(1³)"],[19,"19"]])
            assert.equal(gr(n).source_tokens.find(t=>t.surface.trim()===mark)?.components.length,0);
        assert.match(m(1),/times not kept by Shaddai/);
        assert.match(g(1),/hours escape the notice of the Lord/);
        assert.match(g(2),/a flock with a shepherd/);
        assert.match(m(11),/they make oil/);
        assert.match(g(11),/lay in ambush/);
        assert.match(m(14),/At dawn a murderer rises/);
        assert.match(g(14),/knowing their works/);
        assert.match(m(19),/Sheol snatches/);
        assert.match(g(19),/their plants appear upon dry earth/);
        assert.match(m(20),/a maggot finds him sweet/);
        assert.match(g(20),/his sin was remembered/);
        assert.match(m(22),/mighty people/);
        assert.match(g(22),/the weak/);
    }

    if (idIndex.has("mt/wlc/Job/25/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/25/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/25/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Bildad the Shuhite/);
        assert.match(g(1),/Balsas the Saukhite/);
        assert.match(m(2),/he makes peace/);
        assert.match(g(2),/who makes the whole/);
        assert.match(m(3),/his light not rise/);
        assert.match(g(3),/delay for raiders/);
        assert.match(m(4),/be pure/);
        assert.match(g(4),/purify himself/);
        assert.match(g(5),/commands the moon/);
        assert.match(m(6),/a maggot/);
        assert.match(g(6),/a human is decay/);
    }

    if (idIndex.has("mt/wlc/Job/26/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/26/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/26/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([12,14].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18EUu","18jpx","18hwb"]);
        assert.match(m(2),/without strength/);
        assert.match(g(2),/has great strength/);
        assert.match(m(5),/shades tremble/);
        assert.match(g(5),/giants be brought to birth/);
        assert.match(m(6),/Sheol is naked.*Abaddon/);
        assert.match(g(6),/Hades is naked.*destruction/);
        assert.match(m(12),/crushed Rahab/);
        assert.match(g(12),/sea creature has been laid low/);
        assert.match(m(13),/pierced the fleeing serpent/);
        assert.match(g(13),/killed a rebellious dragon/);
        assert.match(m(14),/whisper of a word/);
        assert.match(g(14),/drop of a word/);
    }

    if (idIndex.has("mt/wlc/Job/27/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/27/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/27/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(15).readings.map(r=>r.qere.upstream_id),["18FeL"]);
        assert.match(m(2),/taken away my justice/);
        assert.match(g(2),/judged me thus/);
        assert.match(m(4),/my tongue will not utter deceit/);
        assert.match(g(4),/my soul meditate on unjust things/);
        assert.match(m(15),/widows will not weep/);
        assert.match(g(15),/no one will pity their widows/);
        assert.match(m(16),/prepares clothing/);
        assert.match(g(16),/prepares gold/);
        assert.match(m(18),/a booth/);
        assert.match(g(18),/a spider/);
        assert.match(m(21),/east wind/);
        assert.match(g(21),/scorching wind/);
    }

    if (idIndex.has("mt/wlc/Job/28/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/28/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/28/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=28;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/copper is poured from stone/);
        assert.match(g(2),/copper is quarried like a stone/);
        assert.match(m(4),/cuts a shaft/);
        assert.match(g(4),/forgetting a righteous way/);
        assert.match(m(10),/his eye sees/);
        assert.match(g(10),/my eye saw/);
        assert.match(m(13),/know its value/);
        assert.match(g(13),/know its way/);
        assert.match(m(18),/value of wisdom is above pearls/);
        assert.match(g(18),/draw wisdom beyond the innermost things/);
        assert.match(m(19),/topaz of Cush/);
        assert.match(g(19),/topaz of Aithiopia/);
        assert.match(m(28),/fear of the Lord is wisdom/);
        assert.match(g(28),/reverence for God is wisdom/);
    }

    if (idIndex.has("mt/wlc/Job/29/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/29/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/29/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/days of my prime/);
        assert.match(g(4),/weighing down the paths/);
        assert.match(m(6),/streams of oil/);
        assert.match(g(6),/mountains were poured with milk/);
        assert.match(m(9),/a palm/);
        assert.match(g(9),/a finger/);
        assert.match(m(14),/a robe and a turban/);
        assert.match(g(14),/a double cloak/);
        assert.match(m(18),/my nest.*like sand/);
        assert.match(g(18),/a trunk of a palm tree/);
        assert.match(m(20),/renews itself in my hand/);
        assert.match(g(20),/goes in his hand/);
        assert.match(m(23),/the late rain/);
        assert.match(g(23),/thirsting earth/);
    }

    if (idIndex.has("mt/wlc/Job/30/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/30/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/30/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([11,22].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18EEj","18XBR"]);
        assert.match(m(5),/as at a thief/);
        assert.match(g(5),/Thieves rose against me/);
        assert.match(m(9),/their song/);
        assert.match(g(9),/their lyre/);
        assert.match(m(11),/loosened his cord/);
        assert.match(g(11),/opened his quiver/);
        assert.match(m(17),/my bones are pierced/);
        assert.match(g(17),/my sinews have been undone/);
        assert.match(m(22),/the wind/);
        assert.match(g(22),/cast me away from deliverance/);
        assert.match(m(28),/without sun/);
        assert.match(g(28),/without a muzzle/);
        assert.match(m(29),/a brother to jackals/);
        assert.match(g(29),/a brother of sirens/);
    }

    if (idIndex.has("mt/wlc/Job/31/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/31/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/31/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=40;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(gr(6).source_tokens.find(t=>t.surface.trim()==="§6")?.components.length,0);
        assert.deepEqual([11,20].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18fmp","18NuL","18Bjn"]);
        assert.match(m(5),/walked with falsehood/);
        assert.match(g(5),/walking with mockers/);
        assert.match(m(7),/a stain clings/);
        assert.match(g(7),/touched gifts/);
        assert.match(m(22),/from the shoulder blade/);
        assert.match(g(22),/from the collarbone/);
        assert.match(m(28),/denied God from above/);
        assert.match(g(28),/lied before the Lord the Most High/);
        assert.match(m(35),/let Shaddai answer me/);
        assert.match(g(35),/the hand of the Lord/);
        assert.match(m(40),/The words of Job are completed/);
        assert.doesNotMatch(g(40),/words of Job/);
    }

    if (idIndex.has("mt/wlc/Job/32/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/32/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/32/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===17||n===18?[gr(17).id,gr(18).id]:[gr(n).id]);
        assert.equal(gr(1).source_tokens.find(t=>t.surface.trim()==="(¹)")?.components.length,0);
        assert.match(m(1),/righteous in his eyes/);
        assert.match(g(1),/righteous before them/);
        assert.match(m(2),/he justified himself rather than God/);
        assert.match(g(2),/righteous before the Lord/);
        assert.match(m(7),/Let days speak/);
        assert.match(g(7),/not the time that speaks/);
        assert.match(m(11),/I waited for your words/);
        assert.match(g(11),/Give ear to my words/);
        assert.match(g(17),/Elious answered/);
        assert.match(m(19),/new wineskins/);
        assert.match(g(19),/a bellows of a smith/);
        assert.match(m(22),/my maker takes me away/);
        assert.match(g(22),/moths will eat me/);
    }

    if (idIndex.has("mt/wlc/Job/33/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/33/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/33/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=33;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===32?31:n).id]);
        assert.equal(gr(32),undefined);
        assert.deepEqual([19,21,28].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["18BUv","18koC","18J2d","18Vpi"]);
        assert.match(m(4),/the breath of Shaddai keeps me alive/);
        assert.match(g(4),/breath of the Almighty is what teaches me/);
        assert.match(m(11),/feet in the stocks/);
        assert.match(g(11),/foot in wood/);
        assert.match(m(16),/uncovers the ear/);
        assert.match(g(16),/uncovers the mind/);
        assert.match(m(23),/a messenger over him/);
        assert.match(g(23),/a thousand death-bearing angels/);
        assert.match(m(24),/I have found a ransom/);
        assert.match(g(24),/fill his bones with marrow/);
        assert.match(m(28),/He redeemed my soul/);
        assert.match(g(28),/Save my soul/);
        assert.match(m(32),/I desire to justify you/);
        assert.match(g(31),/I want you to be justified/);
    }

    if (idIndex.has("mt/wlc/Job/34/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/34/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/34/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=37;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===31||n===32?[gr(31).id,gr(32).id]:[gr(n).id]);
        assert.equal(gr(1).source_tokens.find(t=>t.surface.trim()==="῾")?.components.length,0);
        assert.match(m(3),/a palate tastes/);
        assert.match(g(3),/a throat tastes/);
        assert.match(m(6),/arrow wound is incurable/);
        assert.match(g(6),/arrow is violent/);
        assert.match(m(12),/God does not act wickedly/);
        assert.match(g(12),/do you think the Lord will do wrong things/);
        assert.match(m(17),/one who hates judgment govern/);
        assert.match(g(17),/hating lawless things/);
        assert.match(m(20),/at midnight/);
        assert.match(g(20),/will turn out in vain/);
        assert.match(gr(31).source_text,/ἐνεχυράσωἄνευ/);
        assert.ok(gr(31).source_tokens.some(t=>t.surface==="ἄνευ"&&t.components.length===1));
        assert.match(m(35),/speaks without knowledge/);
        assert.match(g(35),/spoke without understanding/);
    }

    if (idIndex.has("mt/wlc/Job/35/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/35/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/35/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=16;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===2||n===3?[gr(2).id]:n===13||n===14?[gr(13).id,gr(14).id]:[gr(n).id]);
        assert.equal(gr(3),undefined);
        assert.match(gr(13).source_text,/ἰδεῖναὐτὸς/);
        for(const item of ["ἰδεῖν","αὐτὸς"]) assert.ok(gr(13).source_tokens.some(t=>t.surface===item&&t.components.length===1));
        assert.match(m(2),/greater than God’s/);
        assert.match(g(2),/righteous before the Lord/);
        assert.match(m(10),/songs in the night/);
        assert.match(g(10),/night watches/);
        assert.match(m(11),/makes us wiser/);
        assert.match(g(11),/sets me apart/);
        assert.match(m(16),/multiplies words/);
        assert.match(g(16),/weighs down words/);
    }

    if (idIndex.has("mt/wlc/Job/36/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/36/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/36/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=33;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===28?[gr(28).id,gr("28a").id,gr("28b").id]:[gr(n).id]);
        assert.match(gr(26).source_text,/γνωσόμεθαἀριθμὸς/);
        for(const item of ["γνωσόμεθα","ἀριθμὸς"]) assert.ok(gr(26).source_tokens.some(t=>t.surface===item&&t.components.length===1));
        assert.match(gr("28b").source_text,/^ᵇἐπὶ ὶ /);
        for(const item of ["ᵇ","ὶ"]) assert.ok(gr("28b").source_tokens.some(t=>t.surface.trim()===item&&t.components.length===0));
        assert.match(m(10),/uncovers their ear to discipline/);
        assert.match(g(10),/will listen to the righteous one/);
        assert.match(m(14),/among cult prostitutes/);
        assert.match(g(14),/wounded by angels/);
        assert.match(g("28a"),/appointed a time for beasts/);
        assert.match(g("28b"),/is your mind not amazed/);
        assert.match(m(30),/spreads his light/);
        assert.match(g(30),/the song will stretch out/);
        assert.match(m(31),/food in abundance/);
        assert.match(g(31),/food to the one who listens/);
    }

    if (idIndex.has("mt/wlc/Job/37/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/37/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/37/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(12).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["18MJT","18w2K"]]);
        assert.match(m(7),/may know his work/);
        assert.match(g(7),/might know his own weakness/);
        assert.match(m(10),/water is in confinement/);
        assert.match(g(10),/steers the water as he wishes/);
        assert.match(m(18),/mirror of cast metal/);
        assert.match(g(18),/a sight of pouring/);
        assert.match(m(22),/From the north comes gold/);
        assert.match(g(22),/golden-gleaming clouds/);
        assert.match(m(24),/does not regard any wise of heart/);
        assert.match(g(24),/the wise in heart will fear him/);
    }

    if (idIndex.has("mt/wlc/Job/38/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/38/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/38/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=41;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const paired=mt(1).readings[0];
        assert.deepEqual(paired.ketiv.components.map(r=>r.upstream_id),["18rDJ","18ZbD"]);
        assert.deepEqual(paired.qere.components.map(r=>r.upstream_id),["18pe5","18Gfh"]);
        assert.match(paired.qere.surface,/ ׀ /);
        assert.deepEqual(mt(12).readings.map(r=>r.qere.upstream_id),["18xRA","18CvE"]);
        assert.deepEqual(mt(41).readings.map(r=>r.qere.upstream_id),["18CGK"]);
        for(const n of [13,15]) assert.match(mt(n).source_text,/רְשָׁעִ֣ים/u);
        assert.match(m(1),/from the whirlwind/);
        assert.match(g(1),/through a whirlwind and clouds/);
        assert.match(m(7),/sons of God/);
        assert.match(g(7),/angels praised me/);
        assert.match(m(13),/the wicked be shaken out/);
        assert.match(g(14),/mold a living creature/);
        assert.match(m(24),/the east wind/);
        assert.match(g(24),/the south wind/);
        assert.ok(gr(34).source_tokens.some(t=>t.surface==="ὑπακούσεταί"&&t.components.length===1));
        assert.ok(gr(36).source_tokens.some(t=>t.surface==="ἐπιστήμηνς"&&t.components.length===1));
        assert.match(g(36),/women wisdom of weaving/);
        assert.match(m(39),/young lions/);
        assert.match(g(39),/souls of dragons/);
    }

    if (idIndex.has("mt/wlc/Job/39/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/39/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/39/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=30;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===27||n===28?[gr(27).id,gr(28).id]:[gr(n).id]);
        assert.deepEqual([12,26,30].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),
                         ["18kyK","18upQ","18dNA"]);
        assert.match(gr(27).source_text,/\(28\)καθεσθεὶς/u);
        assert.ok(gr(27).source_tokens.some(t=>t.surface.trim()==="(28)"&&!t.components.length));
        assert.match(m(7),/shouts of a driver/);
        assert.match(g(7),/reproach of a tax collector/);
        assert.match(m(9),/wild ox/);
        assert.match(g(9),/one-horned animal/);
        assert.match(m(19),/with a mane/);
        assert.match(g(19),/with fear/);
        assert.match(m(20),/leap like a locust/);
        assert.match(g(20),/full armor/);
        assert.match(g(27),/a vulture perched/);
    }

    if (idIndex.has("mt/wlc/Job/40/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/40/"+n);
        const gr=(c,n)=>idIndex.get("lxx/swete/Job/"+c+"/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n<=5?39:40,n<=5?n+30:n-5).layers.direct.text;
        for(let n=1;n<=32;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            [gr(n<=5?39:40,n<=5?n+30:n-5).id]);
        const paired=mt(6).readings[0];
        assert.deepEqual(paired.ketiv.components.map(r=>r.upstream_id),["187qo","18htN"]);
        assert.deepEqual(paired.qere.components.map(r=>r.upstream_id),["189N7","18vNp"]);
        assert.match(paired.qere.surface,/ ׀ /);
        assert.deepEqual(mt(17).readings.map(r=>r.qere.upstream_id),["18SUy"]);
        assert.match(g(4),/Why am I still judged/);
        assert.match(m(6),/from a whirlwind/);
        assert.match(g(6),/from the cloud/);
        assert.match(m(11),/outbursts of your anger/);
        assert.match(g(11),/send out messengers in anger/);
        assert.match(m(15),/Behemoth/);
        assert.match(g(15),/wild beasts/);
        assert.match(g(20),/four-footed creatures in Tartarus/);
        assert.ok(gr(40,15).source_tokens.some(t=>t.surface==="τετράποσιν"&&t.components.length===1));
        assert.match(m(25),/its tongue with a cord/);
        assert.match(g(25),/a muzzle around its nose/);
    }

    if (idIndex.has("mt/wlc/Job/41/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/41/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/41/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=26;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n<=3?[gr(1).id,gr(2).id]:[gr(n-1).id]);
        assert.equal(gr(26),undefined);
        assert.ok(gr(1).source_tokens.some(t=>t.surface.trim()==="(²)"&&!t.components.length));
        assert.deepEqual(mt(4).readings.map(r=>[r.ketiv.surface,r.qere.upstream_id]),[["לא","18m8G"]]);
        assert.match(m(7),/rows of shields/);
        assert.match(g(6),/bronze shields/);
        assert.match(m(10),/eyelids of dawn/);
        assert.match(g(9),/appearance of the morning star/);
        assert.match(m(16),/lower millstone/);
        assert.match(g(15),/unhammered anvil/);
        assert.match(m(24),/makes a path shine/);
        assert.match(g(23),/Tartarus of the abyss/);
        assert.match(m(25),/made to be without fear/);
        assert.match(g(24),/played with by my angels/);
        assert.match(m(26),/sons of pride/);
        assert.match(g(25),/those in the waters/);
    }

    if (idIndex.has("mt/wlc/Job/42/1")) {
        const mt=n=>idIndex.get("mt/wlc/Job/42/"+n);
        const gr=n=>idIndex.get("lxx/swete/Job/42/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        const appendix=["17a","17b","17c","17d","17e"];
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===17?[gr(17).id,...appendix.map(x=>gr(x).id)]:[gr(n).id]);
        for (const [i,n] of appendix.entries()) {
            assert.equal(gr(n).source_tokens[0].surface,["a","ᵇ","c","d","e"][i]);
            assert.equal(gr(n).source_tokens[0].components.length,0);
        }
        assert.match(gr("17a").source_text,/^aγέγραπται/u);
        assert.match(gr("17d").source_text,/θαιμινείτιδος/u);
        assert.deepEqual([2,10,11,16].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),
                         ["18Mpf","18gzf","18bU3","18V52"]);
        assert.match(m(2),/You know that you can/);
        assert.match(g(2),/I know that you can/);
        assert.match(m(6),/concerning dust and ashes/);
        assert.match(g(6),/regard myself as earth and ashes/);
        assert.match(m(8),/offer up a burnt offering for yourselves/);
        assert.match(g(8),/he will make burnt offerings for you/);
        assert.match(m(11),/one kesitah/);
        assert.match(g(11),/one ewe lamb and a four-drachm piece/);
        assert.match(m(16),/one hundred and forty years/);
        assert.match(g(16),/one hundred and seventy years/);
        assert.match(g(16),/two hundred and forty years in all/);
        assert.match(g("17a"),/will rise again/);
        assert.match(g("17b"),/the Syrian book/);
        assert.match(g("17c"),/fifth from Abraham/);
        assert.match(g("17d"),/the kings who reigned in Edom/);
        assert.match(g("17e"),/king of the Minaeans/);
    }

    if (idIndex.has("mt/wlc/Ps/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/1/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const opening=gr(1);
        assert.equal(opening.source_tokens[0].surface,"ΜΑΚAPΙΟΣ");
        assert.equal(opening.source_tokens[0].components[0].lemma_id,"pilot-grc:μακάριος");
        assert.match(opening.layers.transliteration.text,/^Makarios/u);
        assert.ok(!opening.source_tokens.some(t=>t.surface==="B"));
        assert.match(m(1),/seat of scoffers/);
        assert.match(g(1),/a seat of pestilent people/);
        assert.match(m(3),/leaf does not wither/);
        assert.match(g(3),/leaf will not fall off/);
        assert.doesNotMatch(m(4),/face of the earth/);
        assert.match(g(4),/face of the earth/);
        for (const [v,source,expected] of [[mt(1),"לא",3],[gr(1),"οὐκ",3],[gr(4),"οὐχ",2]]) {
            const accents=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
            const neg=v.source_tokens.flatMap(x=>x.components).filter(x=>accents(x.surface)===accents(source));
            const words=v.layers.direct.tokens.filter(x=>x.surface.toLowerCase()==="not");
            assert.equal(neg.length,expected);
            assert.equal(words.length,expected);
            words.forEach((word,i)=>{
                const active=highlight(v,word.id);
                assert.deepEqual(neg.filter(x=>active.has(x.id)).map(x=>x.id),[neg[i].id]);
            });
        }
    }

    if (idIndex.has("mt/wlc/Ps/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/2/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(g(2),/Diapsalma/);
        assert.doesNotMatch(m(2),/Diapsalma|Selah/);
        assert.match(m(6),/I have installed my king/);
        assert.match(g(6),/I was appointed by him/);
        const seventh=gr(7);
        assert.match(seventh.source_text,/⁷ἰός/u);
        const marker=seventh.source_tokens.find(t=>t.surface.trim()==="⁷");
        const son=seventh.source_tokens.find(t=>t.surface==="ἰός");
        assert.equal(marker.components.length,0);
        assert.equal(son.components[0].lemma_id,"pilot-grc:υἱός");
        const sonWord=seventh.layers.direct.tokens.find(t=>t.surface==="son");
        assert.ok(highlight(seventh,sonWord.id).has(son.components[0].id));
        assert.match(m(9),/break them with a rod of iron/);
        assert.match(g(9),/shepherd them with an iron rod/);
        assert.match(m(12),/Kiss the son/);
        assert.match(g(12),/Take hold of instruction/);
        assert.match(g(12),/from the right way/);
    }

    if (idIndex.has("mt/wlc/Ps/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/3/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/A psalm of David, when he fled/);
        assert.match(g(1),/A psalm for Dauid, when he fled/);
        assert.match(m(3),/for him in God.*Selah/);
        assert.match(g(3),/in his God.*Diapsalma/);
        assert.match(m(4),/a shield around me/);
        assert.match(g(4),/my helper/);
        assert.match(m(5),/Selah/);
        assert.match(g(5),/Diapsalma/);
        assert.match(m(8),/enemies on the cheek/);
        assert.match(g(8),/hostile to me in vain/);
        assert.match(m(9),/Selah/);
        assert.doesNotMatch(g(9),/Diapsalma|Selah/);
    }

    if (idIndex.has("mt/wlc/Ps/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/4/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/For the director, with stringed instruments/);
        assert.match(g(1),/For the end, with psalms/);
        assert.match(m(2),/answer me, God of my righteousness/);
        assert.match(g(2),/God of my righteousness heard me/);
        assert.match(m(3),/my glory be turned to reproach/);
        assert.match(g(3),/heavy-hearted/);
        assert.match(m(5),/Tremble and do not sin/);
        assert.match(g(5),/Be angry and do not sin/);
        assert.match(m(7),/lift up the light/);
        assert.match(g(7),/was marked upon us/);
        assert.doesNotMatch(m(8),/oil/);
        assert.match(g(8),/wine and oil/);
        assert.match(m(9),/alone make me dwell in security/);
        assert.match(g(9),/settled me apart in hope/);
    }

    if (idIndex.has("mt/wlc/Ps/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/5/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/for the flutes/);
        assert.match(g(1),/concerning the woman who inherits/);
        assert.match(m(2),/my musing/);
        assert.match(g(2),/my cry/);
        assert.match(m(4),/I will arrange my prayer/);
        assert.match(g(4),/I will present myself/);
        assert.deepEqual(mt(9).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19Ygn","192gM"]]);
        assert.match(m(9),/your way straight before me/);
        assert.match(g(9),/my way straight before you/);
        assert.match(m(10),/in his mouth/);
        assert.match(g(10),/in their mouth/);
        assert.match(m(13),/surround him with favor as with a shield/);
        assert.match(g(13),/crowned us as with a weapon of favor/);
    }

    if (idIndex.has("mt/wlc/Ps/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/6/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(4).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19kwz","19tc4"]]);
        assert.match(m(6),/no remembrance of you in death; in Sheol/);
        assert.match(g(6),/no one who remembers you in death, and in Hades/);
        assert.match(m(7),/flood my bed/);
        assert.match(g(7),/wash my bed/);
        assert.match(m(8),/it has grown old/);
        assert.match(g(8),/I grew old/);
        assert.match(m(10),/will receive my prayer/);
        assert.match(g(10),/received my prayer/);
        for (const [v,source] of [[mt(11),"יבשו"],[gr(11),"αἰσχυνθείησαν"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===norm(source));
            const target=v.layers.direct.tokens.filter(t=>t.surface==="ashamed");
            assert.equal(src.length,2);
            assert.equal(target.length,2);
            for(const [i,t] of target.entries()) {
                const active=highlight(v,t.id);
                assert.ok(active.has(src[i].id));
                assert.ok(!active.has(src[1-i].id));
            }
        }
    }

    if (idIndex.has("mt/wlc/Ps/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/7/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Shiggaion/);
        assert.match(g(1),/psalm for Dauid/);
        assert.match(m(5),/plundered my adversary without cause/);
        assert.match(g(5),/enemies empty-handed/);
        assert.match(m(7),/outbursts of my adversaries/);
        assert.match(g(7),/bounds of my enemies/);
        assert.match(m(11),/My shield rests upon God/);
        assert.match(g(11),/My help is righteous from God/);
        assert.match(m(12),/God is indignant every day/);
        assert.match(g(12),/not bringing on anger every day/);
        assert.match(m(13),/If one does not turn back/);
        assert.match(g(13),/If you do not turn back/);
    }

    if (idIndex.has("mt/wlc/Ps/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/8/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/according to the Gittith/);
        assert.match(g(1),/concerning the winepresses/);
        assert.match(m(3),/established strength/);
        assert.match(g(3),/prepared praise/);
        assert.match(m(6),/a little lower than God/);
        assert.match(g(6),/a little lower than angels/);
        assert.match(m(7),/made him rule over/);
        assert.match(g(7),/appointed him over/);
        assert.match(m(10),/Yahweh, our Lord, how majestic/);
        assert.match(g(10),/Lord, our Lord, how wonderful/);
        for (const [v,surface] of [[mt(10),"יְהוָ֥ה"],[gr(10),"Κύριε"]]) {
            const target=v.layers.direct.tokens.find(t=>t.surface===(v===mt(10)?"Yahweh":"Lord"));
            const pair=v.source_tokens.find(t=>t.surface===surface);
            assert.ok(highlight(v,target.id).has(pair.components[0].id));
        }
    }

    if (idIndex.has("mt/wlc/Ps/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/9/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual([13,19].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),["19y7z","19twL"]);
        assert.match(m(1),/Al-muth Labben/);
        assert.match(g(1),/the hidden things of the son/);
        assert.match(gr(6).source_text,/>τοῦ/u);
        assert.ok(gr(6).source_tokens.some(t=>t.surface.trim()===">"&&!t.components.length));
        assert.match(m(7),/came to an end in ruins/);
        assert.match(g(7),/swords of the enemy/);
        assert.match(m(10),/a stronghold for the crushed/);
        assert.match(g(10),/a refuge for the poor, a helper/);
        assert.match(m(17),/Higgaion Selah/);
        assert.match(g(17),/song of Diaphalma/);
        assert.match(m(19),/hope of the humble/);
        assert.match(g(19),/endurance of the needy/);
        assert.match(m(21),/Put fear on them/);
        assert.match(g(21),/Appoint a lawgiver over them/);
    }

    if (idIndex.has("mt/wlc/Ps/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/9/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,
            n===3||n===4?[gr(24).id,gr(25).id]:[gr(n+21).id]);
        assert.deepEqual(mt(10).readings.map(r=>r.ketiv.upstream_id),["19YHi","19ejK"]);
        assert.deepEqual(mt(10).readings[1].qere.components.map(r=>r.upstream_id),["19Jb3","19XXt"]);
        assert.deepEqual([5,10,12].flatMap(n=>mt(n).readings.map(r=>r.qere.upstream_id)),
                         ["19Fkx","19GV7","19Jb3","19zbA"]);
        assert.match(m(2),/hotly pursues the afflicted/);
        assert.match(g(23),/the poor person is set on fire/);
        assert.match(m(5),/His way prospers/);
        assert.match(g(26),/His ways are profaned/);
        assert.match(m(8),/courtyards/);
        assert.match(g(29),/with rich people/);
        assert.match(m(14),/entrusts himself to you/);
        assert.match(g(35),/the poor one has been left to you/);
        assert.match(m(18),/no longer terrify/);
        assert.match(g(39),/to vaunt on the earth/);
    }

    if (idIndex.has("mt/wlc/Ps/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/10/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(1).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19Ynf","195pP"]]);
        assert.match(m(1),/your mountain, bird/);
        assert.match(g(1),/mountains like a sparrow/);
        assert.match(m(2),/arrow on a string/);
        assert.match(g(2),/arrows for a quiver/);
        assert.match(m(5),/his soul hates a wicked person/);
        assert.match(g(5),/loves injustice hates his own soul/);
        assert.match(m(7),/upright will behold his face/);
        assert.match(g(7),/his face saw uprightness/);
    }

    if (idIndex.has("mt/wlc/Ps/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/11/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/faithful people have vanished/);
        assert.match(g(2),/truths have become few/);
        assert.match(m(3),/with heart and heart/);
        assert.match(g(3),/in heart and in heart/);
        assert.match(m(6),/the one who longs for it in safety/);
        assert.match(g(6),/I will speak boldly in it/);
        assert.match(m(7),/silver refined in the furnace/);
        assert.match(g(7),/purified sevenfold/);
        assert.match(m(8),/keep them; you will guard him/);
        assert.match(g(8),/keep us and will preserve us/);
        assert.match(m(9),/vileness is exalted/);
        assert.match(g(9),/you highly esteemed/);
    }

    if (idIndex.has("mt/wlc/Ps/13/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/13/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/12/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for(const [v,surface] of [[mt(2),"עד"],[mt(3),"עד"],[gr(2),"εως"],[gr(3),"εως"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const clauses=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===surface);
            const target=v.layers.direct.tokens.filter(t=>t.surface==="long");
            assert.equal(clauses.length,2);
            assert.equal(target.length,2);
            for(const [i,t] of target.entries()) {
                const active=highlight(v,t.id);
                assert.ok(active.has(clauses[i].id));
                assert.ok(!active.has(clauses[1-i].id));
            }
        }
        assert.match(m(2),/hide your face/);
        assert.match(g(2),/turn away your face/);
        assert.match(m(4),/my eyes/);
        assert.match(g(4),/the eyes/);
        assert.doesNotMatch(m(6),/Most High/);
        assert.match(g(6),/the name of the Lord, the Most High/);
    }

    if (idIndex.has("mt/wlc/Ps/14/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/14/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/13/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(g(1),/there is not even one/);
        assert.doesNotMatch(m(1),/not even one/);
        assert.match(g(3),/Their throat is an open grave/);
        assert.match(g(3),/There is no fear of God before their eyes/);
        assert.doesNotMatch(m(3),/throat|grave|fear/);
        assert.match(g(5),/where there was no fear/);
        assert.match(m(6),/his refuge/);
        assert.match(g(6),/his hope/);
        assert.match(m(7),/restores the fortunes/);
        assert.match(g(7),/brings back the captivity/);
    }

    if (idIndex.has("mt/wlc/Ps/15/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/15/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/14/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=5;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/A psalm of David/);
        assert.doesNotMatch(g(1),/psalm of|David|Dauid/);
        assert.match(m(3),/does not slander/);
        assert.match(g(3),/did not deceive/);
        assert.match(m(4),/swears to his own hurt/);
        assert.match(g(4),/swears to his neighbor/);
        assert.match(m(5),/a bribe against an innocent person/);
        assert.match(g(5),/gifts against innocent ones/);
        for (const v of [mt(3),gr(3),mt(5),gr(5)]) {
            const negatives=v.source_tokens.flatMap(t=>t.components).filter(t=>["לא","ου","ουκ","ουδε"].includes(t.surface.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()));
            const out=v.layers.direct.tokens.filter(t=>["not","nor"].includes(t.surface.toLowerCase()));
            assert.equal(negatives.length,3);
            assert.equal(out.length,3);
            for (const [i,t] of out.entries()) {
                const active=highlight(v,t.id);
                assert.deepEqual(negatives.map(n=>active.has(n.id)),negatives.map((_,j)=>j===i));
            }
        }
    }

    if (idIndex.has("mt/wlc/Ps/16/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/16/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/15/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/A miktam of David/);
        assert.doesNotMatch(g(1),/inscription|Dauid/);
        assert.match(JSON.stringify(gr(1).notes),/Στηλογραφία τῷ Δαυείδ/);
        assert.match(m(2),/You have said/);
        assert.match(g(2),/I said/);
        assert.doesNotMatch(g(2),/beyond you/);
        assert.match(m(4),/their libations of blood/);
        assert.match(g(4),/their gatherings from blood/);
        assert.match(m(9),/my glory exulted.*in security/);
        assert.match(g(9),/my tongue exulted.*in hope/);
        assert.match(m(10),/faithful one to see the pit/);
        assert.match(g(10),/holy one to see corruption/);
        assert.match(m(11),/the path of life/);
        assert.match(g(11),/the ways of life/);
    }

    if (idIndex.has("mt/wlc/Ps/17/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/17/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/16/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/Προσευχὴ τοῦ Δαυείδ/);
        assert.match(m(2),/your eyes/);
        assert.match(g(2),/my eyes/);
        assert.match(m(4),/paths of a violent one/);
        assert.match(g(4),/kept hard ways/);
        const marker=gr(4).source_tokens.find(t=>t.surface.trim()==="(4)");
        assert.ok(marker);
        assert.equal(marker.components.length,0);
        assert.doesNotMatch(gr(4).layers.literal.text,/\(4\)/);
        assert.match(gr(6).source_text,/κλῖυον/);
        assert.deepEqual([11,14].flatMap(n=>mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id])),[["19H8n","19dV3"],["19sRx","19oGS"]]);
        assert.match(m(14),/sated with children/);
        assert.match(g(14),/sated with swine/);
        assert.match(m(15),/will see your face/);
        assert.match(g(15),/will appear before your face/);
    }

    if (idIndex.has("mt/wlc/Ps/18/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/18/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/17/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=51;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(5),/cords of death/);
        assert.match(g(5),/Pangs of death/);
        assert.match(m(9),/in his nostrils/);
        assert.match(g(9),/in his anger/);
        assert.match(g(13),/hail and coals of fire/);
        assert.match(m(14),/hail and coals of fire/);
        assert.doesNotMatch(g(14),/hail or|hail and|coals/);
        assert.match(g(18),/strong enemies/);
        assert.match(g(21),/strong enemies/);
        assert.doesNotMatch(m(21),/enemy|enemies/);
        assert.match(m(30),/I run against a troop/);
        assert.match(g(30),/I will be rescued from a raiding band/);
        assert.match(m(41),/I destroy them/);
        assert.match(g(41),/you destroyed those hating me/);
        assert.deepEqual(mt(51).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19Xvh","19F23"]]);
        for (const [v,source,target] of [[gr(29),"φωτιεις","light"],[gr(36),"παιδια","instruction"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===source);
            const links=v.layers.direct.tokens.filter(t=>t.surface===target);
            assert.equal(repeated.length,2);
            assert.equal(links.length,2);
            for (const [i,t] of links.entries()) {
                const active=highlight(v,t.id);
                assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
            }
        }
    }

    if (idIndex.has("mt/wlc/Ps/19/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/19/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/18/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/; their voice is not heard/);
        assert.match(g(4),/whose voices are not heard/);
        assert.match(m(5),/their line went out/);
        assert.match(g(5),/their sound went out/);
        assert.match(m(5),/For the sun he set a tent/);
        assert.doesNotMatch(g(5),/sun|tent/);
        assert.match(g(6),/In the sun he set his tent/);
        assert.match(m(11),/much refined gold/);
        assert.match(g(11),/precious stone/);
        assert.match(m(12),/is warned by them/);
        assert.match(g(12),/keeps them; in keeping them/);
        assert.match(m(14),/presumptuous ones/);
        assert.match(g(14),/strangers/);
        assert.match(m(15),/my rock and my redeemer/);
        assert.match(g(15),/my helper and my redeemer/);
        const v=gr(12);
        const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")==="αυτα");
        const links=v.layers.direct.tokens.filter(t=>t.surface==="them");
        assert.equal(repeated.length,2);
        assert.equal(links.length,2);
        for(const [i,t] of links.entries()) {
            const active=highlight(v,t.id);
            assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
        }
    }

    if (idIndex.has("mt/wlc/Ps/20/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/20/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/19/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/regard your burnt offering as fat.*Selah/);
        assert.match(g(4),/make your whole burnt offering fat.*Diapsalma/);
        assert.match(m(6),/we will raise a banner/);
        assert.match(g(6),/we will be magnified/);
        assert.match(m(8),/call to mind the name/);
        assert.match(g(8),/magnified in the name/);
        for(const v of [mt(8),gr(8)]) {
            const supplied=v.layers.direct.tokens.find(t=>t.surface==="trust");
            assert.ok(supplied);
            assert.equal(highlight(v,supplied.id).size,0);
        }
        assert.match(m(9),/They bowed down and fell/);
        assert.match(g(9),/They were fettered and fell/);
        assert.match(m(10),/Yahweh, save! May the king answer us/);
        assert.match(g(10),/Lord, save your king and hear us/);
    }

    if (idIndex.has("mt/wlc/Ps/21/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/21/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/20/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(2).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19enN","19vBq"]]);
        assert.match(m(4),/a crown of refined gold/);
        assert.match(g(4),/a crown of a precious stone/);
        assert.match(m(7),/a source of blessings/);
        assert.match(g(7),/will give to him a blessing/);
        assert.match(m(9),/Your hand will find/);
        assert.match(g(9),/May your hand be found/);
        assert.match(m(10),/Yahweh will swallow them up/);
        assert.match(g(10),/you will throw them into confusion/);
        assert.match(m(13),/with your bowstrings/);
        assert.match(g(13),/among your remaining things/);
        const v=mt(9);
        const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")==="תמצא");
        const links=v.layers.direct.tokens.filter(t=>t.surface==="find");
        assert.equal(repeated.length,2);
        assert.equal(links.length,2);
        for(const [i,t] of links.entries()) {
            const active=highlight(v,t.id);
            assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
        }
    }

    if (idIndex.has("mt/wlc/Ps/22/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/22/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/21/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=32;n++) {
            const map=findMappingForMT(mt(n).id);
            const first=[11,12].includes(n)?11:[31,32].includes(n)?31:null;
            assert.deepEqual(map.lxx,first?[gr(first).id,gr(first+1).id]:[gr(n).id]);
            if(first) {
                assert.deepEqual(map.mt,[mt(first).id,mt(first+1).id]);
                assert.equal(map.relation,"span");
            }
        }
        assert.match(m(1),/doe of the dawn/);
        assert.match(g(1),/help at morning/);
        assert.equal(gr(1).source_tokens.find(t=>t.surface.includes("\u008d")).components.length,0);
        assert.match(m(2),/^My God, my God/);
        assert.match(g(2),/^God, my God, attend to me/);
        assert.match(g(11),/Do not depart from me, for distress is near/);
        assert.match(g(12),/^for there is no one helping/);
        assert.match(m(17),/like a lion, my hands and my feet/);
        assert.doesNotMatch(m(17),/dug|pierced/);
        assert.match(g(17),/they dug into my hands and feet/);
        const into=gr(17).layers.direct.tokens.find(t=>t.surface==="into");
        assert.equal(highlight(gr(17),into.id).size,0);
        assert.match(m(18),/I can count all my bones/);
        assert.match(g(18),/They counted all my bones/);
        assert.match(m(22),/wild oxen you answered me/);
        assert.match(g(22),/my humiliation from the horns/);
        assert.match(m(27),/May your heart live/);
        assert.match(g(27),/Their hearts will live/);
        assert.match(m(30),/he did not preserve his life alive/);
        assert.match(g(30),/my life lives for him/);
        assert.match(m(32),/he has done it/);
        assert.match(g(32),/whom the Lord made/);
    }

    if (idIndex.has("mt/wlc/Ps/23/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/23/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/22/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/Ψαλμὸς τῷ Δαυείδ/);
        assert.match(m(1),/Yahweh is my shepherd/);
        assert.match(g(1),/The Lord shepherds me/);
        assert.match(m(2),/beside waters of rest he leads me/);
        assert.match(g(2),/beside water of rest he nourished me/);
        assert.match(m(4),/valley of deep darkness/);
        assert.match(g(4),/shadow of death/);
        assert.match(m(5),/my cup overflows/);
        assert.doesNotMatch(g(5),/cup|overflows/);
        assert.match(m(6),/goodness and steadfast kindness/);
        assert.doesNotMatch(g(6),/goodness/);
        assert.match(m(6),/will return to the house/);
        assert.match(g(6),/will dwell in the house/);
    }

    if (idIndex.has("mt/wlc/Ps/24/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/24/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/23/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/first day of the week/);
        assert.match(m(4),/my life/);
        assert.match(g(4),/his soul.*his neighbor/);
        assert.match(m(5),/righteousness/);
        assert.match(g(5),/mercy/);
        assert.deepEqual(mt(6).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19bwY","195e6"]]);
        assert.doesNotMatch(m(6),/God of Jacob/);
        assert.match(g(6),/the face of the God of Jacob/);
        assert.match(gr(6).layers.literal.text,/Jacob/);
        assert.match(gr(6).layers.transliteration.text,/Iakōb|Iakob/i);
        assert.match(m(7),/Lift your heads.*be lifted up/);
        assert.match(m(9),/Lift your heads.*and lift up/);
        assert.match(g(7),/the gates, your rulers, and be raised/);
        assert.equal(g(7),g(9));
        assert.match(m(10),/Yahweh of hosts.*Selah/);
        assert.match(g(10),/The Lord of the powers/);
        assert.doesNotMatch(g(10),/Selah|Diapsalma/);
    }

    if (idIndex.has("mt/wlc/Ps/25/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/25/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/24/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) {
            const map=findMappingForMT(mt(n).id);
            assert.deepEqual(map.lxx,[gr(n===14?13:n).id]);
        }
        assert.deepEqual(findMappingForMT(mt(13).id).mt,[mt(13).id,mt(14).id]);
        assert.equal(findMappingForMT(mt(13).id).relation,"span");
        assert.equal(gr(14),undefined);
        assert.match(JSON.stringify(gr(1).notes),/A psalm for David/);
        assert.match(m(7),/my transgressions/);
        assert.match(g(7),/acts of ignorance/);
        assert.match(m(10),/those keeping his covenant/);
        assert.match(g(10),/those seeking out his covenant/);
        assert.match(m(14),/confidential counsel of Yahweh/);
        assert.match(g(13),/stronghold of those fearing him/);
        assert.match(g(13),/the name of the Lord belongs to those fearing him/);
        assert.match(g(16),/I am alone and poor/);
        assert.match(m(21),/May integrity and uprightness keep me/);
        assert.match(g(21),/Innocent ones and upright ones were holding fast/);
        assert.match(g(22),/Redeem Israel/);
        assert.match(gr(22).layers.literal.text,/Israel/);
    }

    if (idIndex.has("mt/wlc/Ps/26/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/26/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/25/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/Τοῦ Δαυείδ.*Of David/);
        assert.deepEqual(mt(2).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19VL7","196Zy"]]);
        assert.match(m(2),/refine my kidneys and my heart/);
        assert.match(g(2),/try my kidneys and my heart by fire/);
        assert.match(m(6),/wash my hands in innocence/);
        assert.match(g(6),/wash my hands among the innocent/);
        assert.match(m(7),/To proclaim/);
        assert.match(g(7),/To hear a voice of praise/);
        assert.match(m(8),/the dwelling of your house/);
        assert.match(g(8),/the beauty of your house/);
        assert.match(m(10),/full of bribes/);
        assert.match(g(10),/filled with gifts/);
        assert.match(m(11),/I will walk/);
        assert.match(g(11),/I walked/);
    }

    if (idIndex.has("mt/wlc/Ps/27/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/27/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/26/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/before he was anointed/);
        assert.match(m(1),/my light and my salvation/);
        assert.match(g(1),/my light and my savior/);
        assert.match(m(5),/he will conceal me/);
        assert.match(g(5),/he hid me/);
        assert.match(m(8),/Seek my face/);
        assert.match(g(8),/I sought out your face/);
        assert.match(m(10),/Yahweh will take me in/);
        assert.match(g(10),/the Lord took me in/);
        assert.match(m(12),/one breathing violence/);
        assert.match(g(12),/injustice lied to itself/);
        assert.match(m(13),/^Unless I believed.*…$/);
        assert.match(g(13),/^I will believe/);
        assert.ok(mt(13).source_text.includes("\u05c4"));
        for (const [v,source] of [[mt(14),"קוה"],[gr(14),"υπομεινον"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===source);
            const links=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="wait");
            assert.equal(repeated.length,2);
            assert.equal(links.length,2);
            for(const [i,t] of links.entries()) {
                const active=highlight(v,t.id);
                assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
            }
        }
    }

    if (idIndex.has("mt/wlc/Ps/28/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/28/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/27/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/Τοῦ Δαυείδ.*Of David/);
        assert.match(m(1),/my rock, do not be deaf/);
        assert.match(g(1),/my God, do not be silent/);
        assert.match(m(2),/holy inner sanctuary/);
        assert.match(g(2),/holy temple/);
        assert.doesNotMatch(m(3),/destroy me/);
        assert.match(g(3),/do not destroy me/);
        assert.match(m(5),/he will tear them down/);
        assert.match(g(5),/you will tear them down/);
        assert.match(m(7),/my heart exulted.*with my song/);
        assert.match(g(7),/my flesh flourished.*of my own will/);
        assert.match(m(8),/strength for them/);
        assert.match(g(8),/stronghold of his people/);
        const v=gr(1);
        const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")==="παρασιωπησης");
        const links=v.layers.direct.tokens.filter(t=>t.surface==="silent");
        assert.equal(repeated.length,2);
        assert.equal(links.length,2);
        for(const [i,t] of links.entries()) {
            const active=highlight(v,t.id);
            assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
        }
    }

    if (idIndex.has("mt/wlc/Ps/29/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/29/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/28/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/departure of the tent/);
        assert.doesNotMatch(m(1),/rams/);
        assert.match(g(1),/sons of rams/);
        assert.match(m(2),/splendor of holiness/);
        assert.match(g(2),/holy court/);
        assert.match(m(6),/Lebanon and Sirion/);
        assert.match(g(6),/and the beloved/);
        assert.match(m(9),/does give birth/);
        assert.match(g(9),/prepares deer/);
        assert.match(m(10),/sat enthroned at the flood/);
        assert.match(g(10),/will settle the flood/);
        for(const [v,source] of [[mt(4),"קול"],[gr(4),"φωνη"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===source);
            const links=v.layers.direct.tokens.filter(t=>t.surface==="voice");
            assert.equal(repeated.length,2);
            assert.equal(links.length,2);
            for(const [i,t] of links.entries()) {
                const active=highlight(v,t.id);
                assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
            }
        }
    }

    if (idIndex.has("mt/wlc/Ps/30/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/30/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/29/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(4).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["198b9","192Bh"]]);
        assert.match(m(6),/anger lasts for a moment/);
        assert.match(g(6),/anger is in his wrath/);
        assert.match(m(8),/strength for my mountain/);
        assert.match(g(8),/strength to my beauty/);
        assert.match(m(11),/Hear, Yahweh/);
        assert.match(g(11),/The Lord heard/);
        assert.match(m(12),/mourning into dancing/);
        assert.match(g(12),/lamentation into joy/);
        assert.match(m(13),/glory may sing praise.*not be silent/);
        assert.match(g(13),/my glory may sing praise.*not be pierced/);
    }

    if (idIndex.has("mt/wlc/Ps/31/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/31/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/30/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(3).source_text,/οδς/);
        assert.match(m(6),/Into your hand I commit my spirit/);
        assert.match(g(6),/Into your hands I will entrust my spirit/);
        assert.match(m(7),/^I hated/);
        assert.match(g(7),/^You hated/);
        assert.match(m(11),/in my guilt/);
        assert.match(g(11),/in poverty/);
        assert.match(m(16),/My times are in your hand/);
        assert.match(g(16),/My lots are in your hands/);
        assert.match(m(18),/silent in Sheol/);
        assert.match(g(18),/brought down to Hades/);
        assert.match(m(24),/Yahweh guards the faithful/);
        assert.match(g(24),/the Lord seeks out truth/);
    }

    if (idIndex.has("mt/wlc/Ps/32/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/32/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/31/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/For understanding, for David/);
        assert.match(m(2),/in whose spirit there is no deceit/);
        assert.match(g(2),/deceit in his mouth/);
        assert.match(m(4),/droughts of summer/);
        assert.match(g(4),/a thorn was stuck into me/);
        assert.match(m(5),/the guilt of my sin/);
        assert.match(g(5),/the ungodliness of my heart/);
        assert.match(m(7),/shouts of deliverance/);
        assert.match(g(7),/redeem me from those encircling me/);
        assert.match(m(8),/my eye is upon you/);
        assert.match(g(8),/my eyes upon you/);
        assert.match(g(9),/restrain the jaws/);
    }

    if (idIndex.has("mt/wlc/Ps/33/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/33/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/32/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/Τῷ Δαυείδ.*For David/);
        assert.match(m(7),/like a heap/);
        assert.match(g(7),/like a skin/);
        assert.match(m(9),/it stood/);
        assert.match(g(9),/they were created/);
        assert.doesNotMatch(m(10),/rulers/);
        assert.match(g(10),/counsels of rulers/);
        assert.match(m(15),/their hearts together/);
        assert.match(g(15),/their hearts individually/);
        assert.match(m(18),/the eye of Yahweh/);
        assert.match(g(18),/the eyes of the Lord/);
        assert.match(m(19),/keep them alive/);
        assert.match(g(19),/nourish them/);
        const v=gr(10), norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
        const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)==="αθετει");
        const links=v.layers.direct.tokens.filter(t=>t.surface==="aside");
        assert.equal(repeated.length,2);
        assert.equal(links.length,2);
        for(const [i,t] of links.entries()) {
            const active=highlight(v,t.id);
            assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
        }
    }

    if (idIndex.has("mt/wlc/Ps/34/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/34/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/33/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/changed his behavior before Abimelech/);
        assert.match(g(1),/altered his face before Abimelech/);
        assert.match(m(5),/all my fears/);
        assert.match(g(5),/all my sojournings/);
        assert.match(m(6),/^They looked/);
        assert.match(g(6),/^Draw near/);
        assert.match(m(11),/^Young lions/);
        assert.match(g(11),/^The rich/);
        assert.match(gr(19).source_text,/σώκεο/);
        assert.match(g(19),/will save the lowly in spirit/);
        assert.match(m(21),/his bones; not one/);
        assert.match(g(21),/their bones; not one/);
        assert.match(m(22),/^Evil kills a wicked one/);
        assert.match(g(22),/^Death of sinners is evil/);
    }

    if (idIndex.has("mt/wlc/Ps/35/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/35/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/34/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=28;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(JSON.stringify(gr(1).notes),/Τῷ Δαυείδ.*For David/);
        assert.match(m(3),/draw out a spear/);
        assert.match(g(3),/Draw out a sword/);
        assert.match(gr(3).source_text,/τῶν·καταδιωκοντων/);
        assert.ok(gr(3).source_tokens.some(t=>t.surface==="καταδιωκοντων"));
        assert.match(m(5),/like chaff/);
        assert.match(g(5),/like dust/);
        assert.match(m(13),/when they were ill/);
        assert.match(g(13),/when they were troubling me/);
        assert.match(m(20),/they do not speak peace/);
        assert.match(g(20),/they spoke peaceful things to me/);
        assert.match(gr(26).source_text,/κακοῖςκοῖς/);
        assert.match(g(26),/my misfortunes/);
        assert.match(m(27),/delighting in the well-being of his servant/);
        assert.match(g(27),/those wanting the peace of his servant/);
    }

    if (idIndex.has("mt/wlc/Ps/36/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/36/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/35/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[6,7].includes(n)?[gr(6).id,gr(7).id]:[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(6).id).mt,[mt(6).id,mt(7).id]);
        assert.equal(findMappingForMT(mt(6).id).relation,"span");
        assert.match(m(2),/the midst of my heart/);
        assert.match(g(2),/in himself in order to sin/);
        assert.match(m(6),/faithfulness reaches as far as clouds/);
        assert.doesNotMatch(g(6),/clouds/);
        assert.match(g(7),/truth reaches as far as the clouds/);
        assert.match(m(8),/precious is your steadfast kindness/);
        assert.match(g(8),/you have multiplied your mercy/);
        for(const [v,sources] of [[mt(10),["אור","אור"]],[gr(10),["φωτι","φως"]]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>sources.includes(norm(t.surface)));
            const links=v.layers.direct.tokens.filter(t=>t.surface==="light");
            assert.equal(repeated.length,2);
            assert.equal(links.length,2);
            for(const [i,t] of links.entries()) {
                const active=highlight(v,t.id);
                assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
            }
        }
    }

    if (idIndex.has("mt/wlc/Ps/37/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/37/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/36/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=40;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/feed on faithfulness/);
        assert.match(g(3),/shepherded upon its wealth/);
        assert.match(m(5),/^Entrust your way/);
        assert.match(g(5),/^Disclose your way/);
        assert.match(m(11),/will inherit the land/);
        assert.doesNotMatch(g(11),/land/);
        assert.match(m(18),/days of the blameless/);
        assert.match(g(18),/ways of the blameless/);
        assert.match(m(22),/those blessed by him/);
        assert.match(g(22),/those blessing him/);
        assert.match(g(28),/Blameless ones will be avenged/);
        assert.match(m(35),/a flourishing native tree/);
        assert.match(g(35),/cedars of Lebanon/);
        assert.match(m(36),/^And he passed away/);
        assert.match(g(36),/^And I passed by/);
        const v=mt(40), norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        const repeated=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)==="יפלט");
        const links=v.layers.direct.tokens.filter(t=>t.surface==="delivers");
        assert.equal(repeated.length,2);
        assert.equal(links.length,2);
        for(const [i,t] of links.entries()) {
            const active=highlight(v,t.id);
            assert.deepEqual(repeated.map(x=>active.has(x.id)),repeated.map((_,j)=>i===j));
        }
    }

    if (idIndex.has("mt/wlc/Ps/38/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/38/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/37/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(m(1),/Sabbath/);
        assert.match(g(1),/concerning the Sabbath/);
        assert.match(m(8),/my loins are full of burning/);
        assert.match(g(8),/my soul was filled with mockeries/);
        assert.match(m(12),/stand away from my affliction/);
        assert.match(g(12),/drew near and stood opposite me/);
        assert.match(gr(16).source_text,/ἰτι/);
        assert.match(m(18),/ready for stumbling/);
        assert.match(g(18),/ready for scourges/);
        assert.deepEqual(mt(21).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["193AT","19MMh"]]);
        assert.match(m(21),/I pursue good/);
        assert.match(g(21),/I pursued righteousness/);
    }

    if (idIndex.has("mt/wlc/Ps/39/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/39/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/38/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) if(n!==4&&n!==5)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(4).id);
        assert.deepEqual(span.mt,[mt(4).id,mt(5).id]);
        assert.deepEqual(span.lxx,[gr(4).id,gr(5).id]);
        assert.match(m(4),/I spoke with my tongue/);
        assert.doesNotMatch(g(4),/I spoke/);
        assert.match(g(5),/^I spoke with my tongue/);
        assert.match(gr(5).source_text,/⁵Γνώρισόν/);
        assert.doesNotMatch(g(5),/[5⁵]/);
        assert.deepEqual(mt(1).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19Q4z","19FYp"]]);
        assert.match(m(6),/my days handbreadths/);
        assert.match(g(6),/my days old/);
        assert.match(m(9),/do not make me the reproach/);
        assert.match(g(9),/You gave me as a reproach/);
        assert.match(m(12),/like a moth/);
        assert.match(g(12),/like a spider/);
        assert.match(m(13),/with you, a resident alien/);
        assert.match(g(13),/in the land and a stranger/);
    }

    if (idIndex.has("mt/wlc/Ps/40/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/40/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/39/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/pit of roaring/);
        assert.match(g(3),/pit of misery/);
        assert.match(m(5),/made Yahweh his trust/);
        assert.match(g(5),/hope is the name of the Lord/);
        assert.match(m(7),/you dug ears for me/);
        assert.match(g(7),/you prepared a body for me/);
        assert.match(gr(7).source_text,/σῶμα/);
        assert.match(m(11),/^I did not hide your righteousness/);
        assert.match(g(11),/^I did not hide my righteousness/);
        assert.match(m(16),/Aha, aha/);
        assert.match(g(16),/Well done, well done/);
        assert.match(g(17),/continually loving your salvation say always/);
    }

    if (idIndex.has("mt/wlc/Ps/41/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/41/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/40/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/consideration for a weak person/);
        assert.match(g(2),/a poor person and a needy person/);
        assert.match(m(3),/will keep him alive/);
        assert.match(g(3),/bless him in the land/);
        assert.doesNotMatch(g(3),/alive/);
        assert.deepEqual(mt(3).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19nou","19P34"]]);
        assert.match(m(9),/will not rise again\.$/);
        assert.match(g(9),/will not rise again\?$/);
        assert.match(m(10),/his heel against me/);
        assert.match(g(10),/treachery against me/);
        assert.match(m(14),/Amen and amen/);
        assert.match(g(14),/So be it\. So be it/);
    }

    if (idIndex.has("mt/wlc/Ps/42/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/42/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/41/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) if(n!==6&&n!==7)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(6).id);
        assert.deepEqual(span.mt,[mt(6).id,mt(7).id]);
        assert.deepEqual(span.lxx,[gr(6).id,gr(7).id]);
        assert.match(m(2),/channels of water/);
        assert.match(g(2),/springs of water/);
        assert.match(m(5),/with the throng/);
        assert.match(g(5),/wondrous tent/);
        assert.match(m(7),/^My God/);
        assert.match(g(6),/my God\.$/);
        assert.match(gr(6).source_text,/σαωτήριον/);
        assert.deepEqual(mt(9).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19B8J","196iZ"]]);
        assert.match(m(9),/his song is with me/);
        assert.match(g(9),/will make known a prayer with me/);
        assert.match(m(10),/my rock/);
        assert.match(g(10),/my helper/);
    }

    if (idIndex.has("mt/wlc/Ps/43/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/43/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/42/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=5;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(gr(1).source_text,/Δαυείδ/);
        assert.match(m(3),/let them guide me/);
        assert.match(g(3),/they guided me and led me/);
        assert.match(m(4),/joy of my exultation/);
        assert.match(g(4),/gladdens my youth/);
        const sibling=idIndex.get("mt/wlc/Ps/42/12");
        if(sibling) assert.equal(m(5),sibling.layers.direct.text);
    }

    if (idIndex.has("mt/wlc/Ps/44/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/44/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/43/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=27;n++) if(n!==8)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(gr(8),undefined);
        const gap=findMappingForMT(mt(8).id);
        assert.equal(gap.relation,"unmatched");
        assert.deepEqual(gap.lxx,[]);
        assert.match(m(8),/saved us from our adversaries/);
        assert.match(gr(13).source_text,/ἣν/);
        assert.match(m(19),/nor have our steps turned aside/);
        assert.match(g(19),/you turned aside our paths/);
        assert.match(m(20),/a place of jackals/);
        assert.match(g(20),/a place of affliction/);
        assert.match(g(20),/a shadow of death/);
        assert.match(m(27),/for the sake of your steadfast kindness/);
        assert.match(g(27),/for the sake of your name/);
    }

    if (idIndex.has("mt/wlc/Ps/45/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/45/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/44/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) if(n!==12&&n!==13)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(12).id);
        assert.deepEqual(span.mt,[mt(12).id,mt(13).id]);
        assert.deepEqual(span.lxx,[gr(12).id,gr(13).id]);
        assert.match(m(1),/according to Lilies/);
        assert.match(g(1),/ones who will be changed/);
        assert.match(gr(8).source_text,/ἐμἱσησας/);
        assert.match(m(9),/aloes/);
        assert.match(g(9),/stacte/);
        assert.match(m(10),/gold of Ophir/);
        assert.match(g(10),/interwoven with gold/);
        assert.match(m(12),/bow down to him/);
        assert.match(g(13),/daughters of Tyre will bow down/);
        assert.match(gr(13).source_text,/τῆς\s*$/);
        assert.match(g(13),/of the land/);
        assert.match(g(14),/Heshbon/);
        assert.match(m(18),/^I will cause your name/);
        assert.match(g(18),/^They will remember your name/);
    }

    if (idIndex.has("mt/wlc/Ps/46/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/46/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/45/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/according to Alamoth/);
        assert.match(g(1),/for the hidden things/);
        assert.match(m(5),/holy site of the dwellings/);
        assert.match(g(5),/Most High sanctified his dwelling/);
        assert.match(m(6),/at the turning of morning/);
        assert.match(g(6),/with the face\.$/);
        assert.match(m(9),/made desolations/);
        assert.match(g(9),/wonders which he set/);
        assert.match(m(10),/burns wagons/);
        assert.match(g(10),/burn up shields/);
        assert.equal(m(8),m(12));
        assert.match(g(8),/Interlude\.$/);
        assert.doesNotMatch(g(12),/Interlude/);
    }

    if (idIndex.has("mt/wlc/Ps/47/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/47/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/46/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(2).source_text,/^ΙΙάντα/);
        assert.match(m(5),/our inheritance/);
        assert.match(g(5),/his inheritance/);
        for(const v of [mt(7),gr(7)]) assert.equal((v.layers.direct.text.match(/sing praises/gi)??[]).length,4);
        assert.match(m(8),/sing a maskil/);
        assert.match(g(8),/sing praises with understanding/);
        assert.match(m(10),/the shields of the earth belong to God/);
        assert.match(g(10),/the mighty ones of the earth are God’s/);
        assert.match(m(10),/He is greatly exalted/);
        assert.match(g(10),/they were greatly exalted/);
    }

    if (idIndex.has("mt/wlc/Ps/48/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/48/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/47/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=15;n++) if(n!==6&&n!==7)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(6).id);
        assert.deepEqual(span.mt,[mt(6).id,mt(7).id]);
        assert.deepEqual(span.lxx,[gr(6).id]);
        assert.equal(gr(7),undefined);
        assert.match(gr(1).source_text,/υἱοῖα/);
        assert.match(g(1),/second day of the week/);
        assert.match(m(8),/east wind/);
        assert.match(g(8),/violent wind/);
        assert.match(m(10),/midst of your temple/);
        assert.match(g(10),/midst of your people/);
        assert.match(gr(14).source_text,/θέοθε/);
        assert.match(m(15),/guide us unto death/);
        assert.doesNotMatch(g(15),/guide|death/);
    }

    if (idIndex.has("mt/wlc/Ps/49/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/49/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/48/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(8),/cannot possibly redeem a brother/);
        assert.match(g(8),/will a human redeem\?/);
        assert.match(m(12),/Their inward thought/);
        assert.match(g(12),/their graves are their houses/);
        assert.match(m(13),/does not stay overnight/);
        assert.match(g(13),/did not understand/);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19wi9","19T67"]]);
        assert.match(m(15),/their form is for wearing away in Sheol/);
        assert.match(g(15),/their help will grow old in Hades/);
        assert.match(m(16),/for he will take me/);
        assert.match(g(16),/when he takes me/);
        assert.match(m(20),/^You will go/);
        assert.match(g(20),/^He will go/);
        assert.match(gr(21).source_text,/ὧν/);
    }

    if (idIndex.has("mt/wlc/Ps/50/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/50/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/49/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) if(n!==2&&n!==3)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(2).id);
        assert.deepEqual(span.mt,[mt(2).id,mt(3).id]);
        assert.deepEqual(span.lxx,[gr(2).id,gr(3).id]);
        assert.match(m(1),/A psalm of Asaph/);
        assert.doesNotMatch(gr(1).source_text,/Ἀσάφ/);
        assert.match(m(2),/God shone forth/);
        assert.match(g(3),/God will come openly/);
        assert.match(m(5),/my faithful ones for me/);
        assert.match(g(5),/his faithful ones for him/);
        assert.match(m(11),/birds of the mountains/);
        assert.match(g(11),/birds of the heaven/);
        assert.equal((g(15).match(/you will glorify me/gi)??[]).length,2);
        assert.match(gr(17).source_text,/παιδίαν/);
        assert.match(m(17),/hated discipline/);
        assert.match(g(17),/hated childishness/);
    }

    if (idIndex.has("mt/wlc/Ps/51/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/51/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/50/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/Bathsheba/);
        assert.match(g(2),/Bathsheba/);
        assert.deepEqual(mt(4).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["199uw","19M4p"]]);
        assert.match(m(6),/in your judging/);
        assert.match(g(6),/when you are judged/);
        assert.match(m(8),/truth in the inner parts/);
        assert.match(g(8),/hidden things of your wisdom/);
        assert.match(m(10),/bones you crushed/);
        assert.match(g(10),/Humbled bones/);
        assert.match(m(14),/a willing spirit/);
        assert.match(g(14),/a governing spirit/);
        assert.match(gr(19).source_text,/ἐξ ουθενώσει/);
        assert.match(g(19),/God will not despise/);
        assert.match(m(21),/bring up bulls/);
        assert.match(g(21),/bring up calves/);
    }

    if (idIndex.has("mt/wlc/Ps/52/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/52/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/51/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(1).source_text,/συέσεως/);
        assert.match(m(2),/house of Ahimelech/);
        assert.match(g(2),/house of Abimelech/);
        assert.match(gr(2).source_text,/εἰπεῖὰ/);
        assert.match(m(3),/steadfast kindness of God/);
        assert.match(gr(3).source_text,/ἡμέρανς/);
        assert.match(g(3),/Lawlessness all day long/);
        assert.match(m(9),/God his stronghold/);
        assert.match(g(9),/God his helper/);
        assert.match(m(10),/flourishing olive tree/);
        assert.match(g(10),/fruitful olive tree/);
    }

    if (idIndex.has("mt/wlc/Ps/53/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/53/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/52/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/according to Mahalath/);
        assert.match(g(1),/for Mahalath/);
        assert.match(gr(5).source_text,/ἐπεκαλέσαυτο/);
        assert.match(m(6),/bones of those encamping against you/);
        assert.match(g(6),/bones of people-pleasers/);
        assert.match(m(6),/You put them to shame/);
        assert.match(g(6),/They were put to shame/);
        assert.match(m(7),/God restores the fortunes/);
        assert.match(g(7),/Lord turns back the captivity/);
    }

    if (idIndex.has("mt/wlc/Ps/54/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/54/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/53/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/the Ziphites came and they said/);
        assert.match(g(2),/the Ziphites came and he said/);
        assert.match(gr(5).source_text,/διάφαλμα/);
        assert.deepEqual(mt(7).readings.map(r=>r.qere.upstream_id),["19imY"]);
        assert.match(m(7),/^The evil will return/);
        assert.match(g(7),/^He will turn back the evils/);
        assert.match(m(8),/With a freewill offering/);
        assert.match(g(8),/^Willingly/);
        assert.match(m(9),/he delivered me/);
        assert.match(g(9),/you rescued me/);
    }

    if (idIndex.has("mt/wlc/Ps/55/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/55/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/54/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=24;n++) if(n!==6&&n!==11&&n!==12)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const gap=findMappingForMT(mt(6).id);
        assert.deepEqual(gap.lxx,[]);
        assert.equal(gap.relation,"unmatched");
        assert.equal(gr(6),undefined);
        const span=findMappingForMT(mt(11).id);
        assert.deepEqual(span.mt,[mt(11).id,mt(12).id]);
        assert.deepEqual(span.lxx,[gr(11).id,gr(12).id]);
        assert.match(g(9),/faintheartedness and…$/);
        assert.match(m(15),/sweet counsel/);
        assert.match(g(15),/made sweet foods/);
        assert.match(m(16),/^Desolations be upon them/);
        assert.match(g(16),/^Let death come upon them/);
        const oral=mt(16).readings.find(r=>r.ketiv.upstream_id==="19V7Q").qere;
        assert.deepEqual(oral.components.map(w=>w.upstream_id),["19LQP","19aiP"]);
        assert.match(oral.surface,/מָ֨וֶת׀$/);
        assert.match(m(22),/drawn swords/);
        assert.match(g(22),/they are darts/);
        assert.match(m(23),/Cast your burden upon Yahweh/);
        assert.match(g(23),/Cast your care upon the Lord/);
    }

    if (idIndex.has("mt/wlc/Ps/56/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/56/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/55/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) if(n!==3&&n!==4)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(3).id);
        assert.deepEqual(span.mt,[mt(3).id,mt(4).id]);
        assert.deepEqual(span.lxx,[gr(3).id,gr(4).id]);
        assert.match(m(1),/Dove of Silence/);
        assert.match(g(1),/removed far from the holy things/);
        assert.match(m(4),/the day I fear/);
        assert.match(g(4),/^will fear/);
        assert.match(m(5),/praise his word/);
        assert.match(g(5),/praise my words/);
        assert.deepEqual(mt(7).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["195bN","19Djm"]]);
        assert.match(m(9),/tears in your wineskin/);
        assert.match(g(9),/tears before you/);
        assert.match(m(14),/walk before God/);
        assert.match(g(14),/be pleasing before God/);
    }

    if (idIndex.has("mt/wlc/Ps/57/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/57/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/56/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const first=gr(1);
        assert.match(first.source_text,/στηλοΣαούλ γραφίαν/);
        const oc=first.source_tokens.filter(t=>["στηλο","Σαούλ","γραφίαν"].includes(t.surface));
        assert.deepEqual(oc.map(t=>t.surface),["στηλο","Σαούλ","γραφίαν"]);
        const target=first.layers.direct.tokens.find(t=>t.surface==="Saul");
        const edge=first.edges.find(e=>e.target_layer==="direct"&&e.target_ids.includes(target.id));
        assert.deepEqual(edge.source_ids,[oc[1].components[0].id]);
        assert.match(g(1),/engraving on a pillar.*fled from Saul/);
        assert.match(m(2),/disasters pass by/);
        assert.match(g(2),/lawlessness passes by/);
        assert.match(m(5),/soul is amid lions/);
        assert.match(g(5),/rescued my soul from the midst of lion cubs/);
        assert.match(m(9),/awaken the dawn/);
        assert.match(g(9),/awake at dawn/);
        assert.match(m(7),/Selah/);
        assert.doesNotMatch(g(7),/Interlude/);
        assert.match(g(11),/Interlude/);
    }

    if (idIndex.has("mt/wlc/Ps/58/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/58/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/57/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/speak righteousness in silence/);
        assert.doesNotMatch(g(2),/silence/);
        assert.match(m(7),/God, break their teeth/);
        assert.match(g(7),/God crushed their teeth/);
        assert.deepEqual(mt(8).readings.map(r=>r.qere.upstream_id),["19oxz"]);
        assert.match(m(8),/his arrow/);
        assert.match(g(8),/his bow/);
        assert.match(m(9),/a snail dissolving/);
        assert.match(g(9),/melted wax/);
        assert.match(m(11),/washes his feet/);
        assert.match(g(11),/wash his hands/);
    }

    if (idIndex.has("mt/wlc/Ps/59/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/59/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/58/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/and they watched the house/);
        assert.match(g(1),/and he kept watch over his house/);
        for(const n of [7,15]) {
            assert.match(m(n),/growl like a dog/);
            assert.match(g(n),/be hungry like a dog/);
        }
        assert.equal(g(7),g(15));
        assert.match(m(10),/his strength/);
        assert.match(g(10),/my strength/);
        assert.deepEqual(mt(11).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19xsk","19CmJ"]]);
        assert.deepEqual(mt(16).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["19Cjf","199Hn"]]);
        assert.match(m(12),/lest my people forget/);
        assert.match(g(12),/lest they forget your law/);
        assert.match(m(16),/if they are not satisfied/);
        assert.match(g(16),/if they are satisfied/);
    }

    if (idIndex.has("mt/wlc/Ps/60/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/60/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/59/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=3;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(1).id);
        assert.deepEqual(span.mt,[mt(1).id,mt(2).id]);
        assert.deepEqual(span.lxx,[gr(1).id,gr(2).id]);
        assert.match(m(1),/Lily of Testimony/);
        assert.match(g(1),/inscription on a pillar/);
        assert.match(m(2),/struck Edom in the Valley of Salt/);
        assert.match(g(2),/struck the valley of Salt/);
        assert.match(m(6),/a banner.*because of truth/);
        assert.match(g(6),/to flee from a bow/);
        assert.match(gr(6).source_text,/ἔδξδωκας/);
        assert.deepEqual(mt(7).readings.map(r=>r.qere.upstream_id),["19LQV"]);
        assert.match(m(7),/answer us/);
        assert.match(g(7),/listen to me/);
        assert.match(m(8),/valley of Succoth/);
        assert.match(g(8),/valley of the tents/);
        assert.match(m(10),/my washing basin/);
        assert.match(g(10),/cauldron of my hope/);
    }

    if (idIndex.has("mt/wlc/Ps/61/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/61/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/60/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/Lead me onto a rock higher than me/);
        assert.match(g(3),/You raised me onto a rock/);
        assert.match(m(5),/wings\. Selah/);
        assert.match(g(5),/Interlude\. I will be sheltered/);
        assert.match(m(6),/listened to my vows/);
        assert.match(g(6),/heard my prayers/);
        assert.match(m(8),/Appoint steadfast kindness and truth/);
        assert.match(g(8),/Who among them will seek out his mercy and truth\?/);
        assert.match(gr(9).source_text,/ἀνόματί/);
    }

    if (idIndex.has("mt/wlc/Ps/62/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/62/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/61/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/my soul waits in silence/);
        assert.match(g(2),/Will not my soul be subjected to God\?/);
        assert.ok(mt(2).notes.some(x=>x.includes("silent waiting")));
        assert.ok(gr(2).notes.some(x=>x.includes("distinct links")));
        assert.match(gr(2).source_text,/ψυχἠμου/);
        const t=gr(2).source_tokens;
        const source=t.findIndex(x=>x.surface==="ψυχἠ");
        assert.equal(t[source+1].surface,"μου");
        const soul=gr(2).layers.direct.tokens.find(x=>x.surface==="soul");
        const edge=gr(2).edges.find(e=>e.target_layer==="direct"&&e.target_ids.includes(soul.id));
        assert.deepEqual(edge.source_ids,[t[source].components[0].id]);
        assert.match(m(6),/my hope comes from him/);
        assert.match(g(6),/my endurance comes from him/);
        assert.match(gr(8).source_text,/διάγαλμα/);
        assert.match(m(10),/lighter than breath/);
        assert.match(g(10),/balances to act unjustly/);
    }

    if (idIndex.has("mt/wlc/Ps/63/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/63/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/62/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/wilderness of Judah/);
        assert.match(g(1),/wilderness of Idumea/);
        assert.ok(gr(1).notes.some(x=>x.includes("Judah")));
        assert.match(m(3),/I have beheld you/);
        assert.match(g(3),/I appeared to you/);
        assert.match(g(6),/praise your name/);
        assert.doesNotMatch(m(6),/your name/);
        assert.match(m(10),/seek my life for destruction/);
        assert.match(g(10),/sought my soul in vain/);
        assert.match(m(11),/portion for jackals/);
        assert.match(g(11),/portions of foxes/);
    }

    if (idIndex.has("mt/wlc/Ps/64/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/64/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/63/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) if(n!==3)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(3).id).lxx,[]);
        assert.equal(findMappingForMT(mt(3).id).relation,"unmatched");
        assert.equal(gr(3),undefined);
        assert.ok(mt(3).notes.some(x=>x.includes("apparatus")));
        assert.match(m(4),/their arrow, a bitter word/);
        assert.match(g(4),/a bow, a bitter thing/);
        assert.match(m(7),/We have finished a thorough search/);
        assert.match(g(7),/He will search out/);
        assert.match(m(8),/God shot them with an arrow/);
        assert.match(g(8),/God will be exalted/);
        assert.match(g(8),/arrow of infants/);
        assert.match(gr(1).source_text,/^Bἰς/);
    }

    if (idIndex.has("mt/wlc/Ps/65/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/65/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/64/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/hearer of prayer/);
        assert.match(g(3),/Hear my prayer/);
        assert.ok(mt(3).notes.some(x=>x.includes("first-person possessive")));
        assert.ok(gr(3).notes.some(x=>x.includes("imperative")));
        assert.match(m(8),/Stilling the roar of the seas/);
        assert.match(g(8),/stirring up the water of the sea/);
        assert.match(m(14),/pastures clothe themselves with the flock/);
        assert.match(g(14),/rams of the flocks put on clothing/);
    }

    if (idIndex.has("mt/wlc/Ps/66/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/66/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/65/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=20;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(m(1),/resurrection/);
        assert.match(g(1),/of resurrection/);
        assert.ok(mt(1).notes.some(x=>x.includes("of resurrection")));
        assert.ok(gr(1).notes.some(x=>x.includes("ἀναστάσεως")));
        assert.match(gr(6).source_text,/ποτσμῷ/);
        assert.match(m(9),/our soul alive/);
        assert.match(g(9),/my soul into life/);
        assert.match(m(12),/a place of abundance/);
        assert.match(g(12),/into refreshment/);
        assert.match(gr(13).source_text,/ὁλοκαθτώμασιν/);
    }

    if (idIndex.has("mt/wlc/Ps/67/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/67/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/66/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/stringed instruments/);
        assert.match(g(1),/With hymns/);
        assert.match(gr(1).source_text,/δμνοις/);
        assert.equal(m(4),m(6));
        assert.doesNotMatch(g(4),/to you/);
        assert.equal((g(6).match(/to you/g)||[]).length,2);
        assert.ok(gr(4).notes.some(x=>x.includes("second refrain")));
    }

    if (idIndex.has("mt/wlc/Ps/68/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/68/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/67/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=36;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(5),/desert plains/);
        assert.match(g(5),/upon the west/);
        assert.ok(mt(5).notes.some(x=>x.includes("δυσμῶν")));
        assert.ok(gr(5).notes.some(x=>x.includes("Yah")));
        assert.match(gr(12).source_text,/\(12\)κύριος/);
        assert.match(m(16),/mountain of Bashan/);
        assert.match(g(16),/curdled mountain/);
        assert.match(m(19),/You took gifts/);
        assert.match(g(19),/You took gifts/);
        assert.match(m(28),/ruling them/);
        assert.match(g(28),/in a trance/);
        assert.match(m(34),/of ancient times/);
        assert.match(g(34),/toward the east/);
    }

    if (idIndex.has("mt/wlc/Ps/69/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/69/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/68/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=37;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Lilies/);
        assert.match(g(1),/those who will be changed/);
        assert.ok(mt(1).notes.some(x=>x.includes("musical designation")));
        assert.match(m(10),/has consumed me/);
        assert.match(g(10),/will consume me/);
        assert.match(m(18),/do not hide your face/);
        assert.doesNotMatch(g(18),/face/);
        assert.doesNotMatch(g(23),/recompense/);
        assert.match(g(24),/recompense and for a stumbling block/);
        assert.ok(gr(24).notes.some(x=>x.includes("not moved")));
        assert.match(m(36),/will build the cities of Judah/);
        assert.match(g(36),/cities of Judea will be built/);
    }

    if (idIndex.has("mt/wlc/Ps/70/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/70/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/69/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(m(1),/save me/);
        assert.match(g(1),/for the Lord to save me/);
        assert.ok(gr(1).notes.some(x=>x.includes("Greek heading adds")));
        assert.ok(gr(3).source_tokens.some(x=>x.surface==="βουλόμενοί"));
        assert.ok(gr(5).source_tokens.some(x=>x.surface==="ζητοῦντές"));
        assert.ok(gr(5).source_tokens.some(x=>x.surface==="ἀγαπῶντες"));
        assert.match(m(4),/as a result of their shame/);
        assert.match(g(4),/at once/);
    }

    if (idIndex.has("mt/wlc/Ps/71/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/71/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/70/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(m(1),/Jonadab/);
        assert.match(g(1),/sons of Jonadab/);
        assert.ok(mt(1).notes.some(x=>x.includes("first captives")));
        assert.match(m(12),/hasten to my help/);
        assert.doesNotMatch(g(12),/hasten/);
        assert.match(m(15),/know the numbers/);
        assert.match(g(15),/know affairs/);
        assert.match(m(20),/revive us again/);
        assert.match(m(20),/bring me up again/);
        assert.match(g(20),/gave life to me/);
        assert.ok(mt(20).notes.some(x=>x.includes("oral reading")));
    }

    if (idIndex.has("mt/wlc/Ps/72/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/72/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/71/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=20;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/For Solomon/);
        assert.doesNotMatch(g(1),/Solomon/);
        assert.ok(gr(1).notes.some(x=>x.includes("Εἰς Σολομών")));
        assert.match(m(5),/May they fear you/);
        assert.match(g(5),/continue alongside the sun/);
        assert.match(gr(12).source_text,/βοηθόςφείσεται/);
        const t=gr(12).source_tokens;
        assert.equal(t[t.findIndex(x=>x.surface==="βοηθός")+1].surface,"φείσεται");
        assert.match(g(12),/He will spare$/);
        assert.match(m(14),/blood will be precious/);
        assert.match(g(14),/name is honored/);
        assert.match(m(20),/prayers of David/);
        assert.match(g(20),/hymns of David/);
    }

    if (idIndex.has("mt/wlc/Ps/73/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/73/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/72/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=28;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/psalm of Asaph/);
        assert.ok(gr(1).notes.some(x=>x.includes("unnumbered heading")));
        assert.match(m(10),/waters in plenty/);
        assert.match(g(10),/full days/);
        assert.match(m(11),/knowledge in the Most High/);
        assert.doesNotMatch(g(11),/Most High/);
        assert.match(g(12),/knowledge in the Most High/);
        assert.match(m(20),/when you rouse yourself/);
        assert.match(g(20),/in your city/);
        assert.match(m(21),/my heart became bitter/);
        assert.match(g(21),/my heart was gladdened/);
        assert.match(g(28),/gates of the daughter Zion/);
    }

    if (idIndex.has("mt/wlc/Ps/74/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/74/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/73/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/Lift your steps toward the lasting ruins/);
        assert.match(g(3),/Lift your hands against their proud deeds/);
        assert.ok(mt(3).notes.some(x=>x.includes("pride")));
        assert.match(m(14),/heads of Leviathan/);
        assert.doesNotMatch(g(14),/Leviathan/);
        const tokens=gr(16).source_tokens;
        assert.match(gr(16).source_text,/νύξσὺ/);
        assert.equal(tokens[tokens.findIndex(x=>x.surface==="νύξ")+1].surface,"σὺ");
        assert.match(m(17),/summer and winter/);
        assert.match(g(17),/summer and spring/);
        assert.match(m(23),/voice of your adversaries/);
        assert.match(g(23),/voice of your suppliants/);
    }

    if (idIndex.has("mt/wlc/Ps/75/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/75/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/74/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/your name is near/);
        assert.match(g(2),/call on your name/);
        assert.match(m(6),/speak with a proud neck/);
        assert.match(g(6),/speak injustice against God/);
        assert.match(m(7),/exaltation comes/);
        assert.doesNotMatch(g(7),/exaltation/);
        assert.match(g(9),/cup of unmixed wine/);
        assert.match(g(9),/full of mixture/);
        assert.ok(gr(9).notes.some(x=>x.includes("rather than reconciled")));
    }

    if (idIndex.has("mt/wlc/Ps/76/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/76/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/75/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(m(1),/Assyrian/);
        assert.match(g(1),/concerning the Assyrian/);
        assert.ok(mt(1).notes.some(x=>x.includes("no Assyrian")));
        assert.match(m(3),/shelter was in Salem/);
        assert.match(g(3),/place came to be in peace/);
        assert.match(m(5),/mountains of prey/);
        assert.match(g(5),/everlasting mountains/);
        assert.match(m(11),/human wrath will praise you/);
        assert.match(g(11),/thought of a person will give thanks/);
        assert.match(gr(12).source_text,/^εδξασθε/);
    }

    if (idIndex.has("mt/wlc/Ps/77/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/77/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/76/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/remember God and I groan/);
        assert.match(g(4),/remembered God and I was gladdened/);
        assert.ok(mt(4).notes.some(x=>x.includes("groaning")));
        assert.match(m(5),/lids of my eyes/);
        assert.match(g(5),/My enemies seized first the watches/);
        assert.match(gr(14).source_text,/σουοὐ$/);
        const t=gr(14).source_tokens;
        assert.equal(t[t.findIndex(x=>x.surface==="σου")+1].surface,"οὐ");
        assert.match(g(15),/are our God/);
        assert.match(m(19),/lightning lit up the world/);
        assert.doesNotMatch(g(19),/lightning/);
    }

    if (idIndex.has("mt/wlc/Ps/78/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/78/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/77/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=72;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("unnumbered Greek heading")));
        assert.match(m(13),/like a heap/);
        assert.match(g(13),/like a skin bottle/);
        assert.match(m(25),/bread of the mighty ones/);
        assert.match(g(25),/bread of angels/);
        assert.match(m(26),/east wind/);
        assert.match(g(26),/southwest wind/);
        assert.match(gr(36).source_text,/καὶσσῃ/);
        const t=gr(36).source_tokens;
        assert.equal(t[t.findIndex(x=>x.surface==="σσῃ")-1].surface,"καὶ");
        assert.match(m(50),/life to the pestilence/);
        assert.match(g(50),/livestock to death/);
        assert.match(m(69),/like the heights/);
        assert.match(g(69),/one-horned animals/);
        assert.match(m(72),/skill of his hands/);
        assert.match(g(72),/understanding of his hands/);
    }

    if (idIndex.has("mt/wlc/Ps/79/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/79/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/78/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/heaps of ruins/);
        assert.match(g(1),/a watch hut for fruit/);
        assert.ok(gr(1).notes.some(x=>x.includes("unnumbered heading")));
        assert.match(m(7),/he devoured Jacob, and they laid waste/);
        assert.match(g(7),/they devoured Jacob and they made desolate/);
        assert.match(m(11),/preserve those doomed to die/);
        assert.match(g(11),/preserve the sons of the ones put to death/);
    }

    if (idIndex.has("mt/wlc/Ps/80/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/80/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/79/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=20;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for(const n of [4,8,20]) {
            assert.match(m(n),/restore us[; ]+(and )?make your face shine/);
            assert.match(g(n),/restore us and make your face shine/);
        }
        assert.ok(mt(4).notes.some(x=>x.includes("repeated plea")));
        assert.match(m(5),/prayer of your people/);
        assert.match(g(5),/prayer of your servant/);
        assert.match(mt(14).source_text,/יָּ֑עַר/);
        assert.match(g(14),/wild donkey/);
        assert.ok(gr(1).source_tokens.some(x=>x.surface==="μαρτύριον"));
        assert.match(m(16),/rootstock/);
        assert.match(g(16),/restore what your right hand planted/);
    }

    if (idIndex.has("mt/wlc/Ps/81/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/81/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/80/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/the Gittith/);
        assert.match(g(1),/the winepresses/);
        assert.match(m(4),/full moon/);
        assert.match(g(4),/notable day/);
        assert.match(m(7),/passed free from the basket/);
        assert.match(g(7),/worked in the basket/);
        assert.ok(gr(7).notes.some(x=>x.includes("third-person")));
        assert.match(m(17),/I would satisfy you/);
        assert.match(g(17),/he satisfied them/);
    }

    if (idIndex.has("mt/wlc/Ps/82/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/82/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/81/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/assembly of El/);
        assert.match(g(1),/assembly of gods/);
        assert.match(g(1),/he judges the gods/);
        assert.ok(gr(1).notes.some(x=>x.includes("direct object")));
        assert.match(m(6),/You are gods/);
        assert.match(g(6),/You are gods/);
        assert.match(m(7),/you will die like human beings/);
        assert.match(g(7),/you die like human beings/);
    }

    if (idIndex.has("mt/wlc/Ps/83/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/83/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/82/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=19;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/no silence from you/);
        assert.match(g(2),/who will be like you/);
        assert.ok(gr(2).notes.some(x=>x.includes("threefold plea")));
        assert.match(m(8),/Gebal/);
        assert.match(g(8),/Naibal/);
        assert.match(m(13),/dwelling places of God/);
        assert.match(g(13),/altar of God/);
        assert.match(m(19),/whose name is Yahweh/);
        assert.match(g(19),/whose name is Lord/);
    }

    if (idIndex.has("mt/wlc/Ps/84/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/84/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/83/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(7),/Valley of Baca/);
        assert.match(g(7),/valley of weeping/);
        assert.match(m(8),/appear before God in Zion/);
        assert.match(g(8),/God of gods will appear in Zion/);
        assert.match(m(11),/stand at a threshold/);
        assert.match(g(11),/be cast aside/);
        assert.match(m(12),/sun and a shield/);
        assert.match(g(12),/loves mercy and truth/);
        assert.ok(mt(12).notes.some(x=>x.includes("mercy and truth")));
    }

    if (idIndex.has("mt/wlc/Ps/85/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/85/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/84/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/fortunes of Jacob/);
        assert.ok(mt(2).readings.length);
        assert.match(g(2),/captivity of Jacob/);
        assert.match(m(9),/not return to folly/);
        assert.match(g(9),/turn their heart toward him/);
        assert.ok(mt(9).notes.some(x=>x.includes("Swete")));
        assert.ok(gr(9).notes.some(x=>x.includes("folly")));
        assert.match(m(12),/will sprout/);
        assert.match(g(12),/sprang up/);
    }

    if (idIndex.has("mt/wlc/Ps/86/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/86/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/85/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^A prayer for David/);
        assert.doesNotMatch(g(1),/A prayer for David/);
        assert.ok(gr(1).notes.some(x=>x.includes("unnumbered")));
        assert.match(m(7),/you will answer me/);
        assert.match(g(7),/you heard me/);
        assert.match(m(11),/Unite my heart to fear your name/);
        assert.match(g(11),/my heart rejoice in fearing your name/);
        assert.ok(mt(11).notes.some(x=>x.includes("rejoice")));
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="δήγησόν"));
    }

    if (idIndex.has("mt/wlc/Ps/87/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/87/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/86/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/Philistia and Tyre with Cush/);
        assert.match(g(4),/foreigners and Tyre and the people of the Ethiopians/);
        assert.doesNotMatch(m(5),/Mother/);
        assert.match(g(5),/Mother Zion/);
        assert.ok(mt(5).notes.some(x=>x.includes("Mother Zion")));
        assert.ok(gr(5).notes.some(x=>x.includes("Mother Zion")));
        assert.match(m(7),/my springs are in you/);
        assert.match(g(7),/dwelling is in you/);
        assert.ok(gr(6).source_tokens.some(t=>t.surface==="γεγενημέναων"));
    }

    if (idIndex.has("mt/wlc/Ps/88/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/88/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/87/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=19;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Heman the Ezrahite/);
        assert.match(g(1),/Heman the Israelite/);
        assert.match(m(7),/^You placed/);
        assert.match(g(7),/^They placed/);
        assert.match(m(11),/the shades rise/);
        assert.match(g(11),/physicians raise them/);
        assert.ok(mt(11).notes.some(x=>x.includes("physicians")));
        assert.ok(gr(11).notes.some(x=>x.includes("shades")));
        assert.match(m(15),/reject my soul/);
        assert.match(g(15),/reject my prayer/);
        assert.match(m(19),/my acquaintances are darkness/);
        assert.doesNotMatch(g(19),/darkness/);
    }

    if (idIndex.has("mt/wlc/Ps/89/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/89/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/88/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=53;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===48?84:n).id]);
        assert.equal(gr(48),undefined);
        assert.match(g(84),/Remember what my existence is/);
        assert.ok(mt(48).notes.some(x=>x.includes("88:84")));
        assert.ok(gr(84).notes.some(x=>x.includes("88:84")));
        assert.match(m(13),/the north and the south/i);
        assert.match(g(13),/the north and seas/);
        assert.match(m(18),/you will raise our horn/);
        assert.match(g(18),/our horn will be lifted up/);
        assert.equal(mt(18).readings[0].ketiv.surface,"תרים");
        assert.equal(mt(29).readings[0].ketiv.surface,"אשמור");
        assert.match(m(21),/holy oil/);
        assert.match(g(21),/holy mercy/);
        assert.match(m(40),/profaned his crown/);
        assert.match(g(40),/profaned his sanctuary/);
        assert.match(m(46),/days of his youth/);
        assert.match(g(46),/days of his throne/);
        assert.match(m(53),/Amen and amen/);
        assert.match(g(53),/May it be, may it be/);
    }

    if (idIndex.has("mt/wlc/Ps/90/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/90/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/89/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^A prayer for Moses/);
        assert.ok(gr(1).notes.some(x=>x.includes("Moses")&&x.includes("unnumbered")));
        assert.equal(mt(8).readings[0].ketiv.surface,"שת");
        assert.match(m(10),/we fly away/);
        assert.match(g(10),/we will be disciplined/);
        assert.match(m(12),/teach us to number our days/);
        assert.match(g(12),/Make known your right hand/);
        assert.ok(mt(12).notes.some(x=>x.includes("right hand")));
        assert.ok(gr(12).notes.some(x=>x.includes("number its days")));
        assert.equal((m(17).match(/work of our hands/g)||[]).length,2);
        assert.equal((g(17).match(/works of our hands/g)||[]).length,1);
    }

    if (idIndex.has("mt/wlc/Ps/91/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/91/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/90/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=16;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/^I will say to Yahweh/);
        assert.match(g(2),/^He will say to God/);
        assert.match(m(3),/destructive pestilence/);
        assert.match(g(3),/troubling word/);
        assert.match(m(6),/destruction that ravages at noon/);
        assert.match(g(6),/a noonday demon/);
        assert.ok(mt(6).notes.some(x=>x.includes("noonday demon")));
        assert.ok(gr(6).notes.some(x=>x.includes("pestilence and destruction")));
        assert.match(g(13),/an asp and a basilisk/);
        assert.doesNotMatch(m(16),/Sabbath/);
        assert.match(g(16),/my salvation\. A psalm of song, for the Sabbath day/);
        assert.ok(gr(16).notes.some(x=>x.includes("numbered heading of the next psalm")));
    }

    if (idIndex.has("mt/wlc/Ps/92/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/92/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/91/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(15).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(15).id,mt(16).id]);
        assert.deepEqual(span.lxx,[gr(15).id]);
        assert.equal(gr(16),undefined);
        assert.match(m(11),/a wild ox/);
        assert.match(g(11),/a one-horned animal/);
        assert.match(m(16),/Yahweh, my rock, is upright/);
        assert.match(g(15),/the Lord, my God, is upright/);
        assert.ok(gr(10).source_tokens.some(t=>t.surface==="ἀνομίαν"));
        assert.ok(mt(16).readings.length);
    }

    if (idIndex.has("mt/wlc/Ps/93/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/93/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/92/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=5;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/the world stands firm/);
        assert.match(g(1),/he made firm the inhabited world/);
        assert.ok(mt(1).notes.some(x=>x.includes("Swete")));
        assert.ok(gr(1).notes.some(x=>x.includes("day before the Sabbath")));
        assert.match(m(3),/the rivers lift up their pounding/);
        assert.doesNotMatch(g(3),/pounding/);
        assert.match(m(4),/Yahweh is mighty on high/);
        assert.match(g(4),/the Lord is wondrous on high/);
    }

    if (idIndex.has("mt/wlc/Ps/94/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/94/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/93/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/shine forth/);
        assert.match(g(1),/spoke boldly/);
        assert.ok(gr(1).notes.some(x=>x.includes("fourth day")));
        assert.match(m(15),/judgment will return to righteousness/);
        assert.match(g(15),/righteousness returns to judgment/);
        assert.ok(mt(15).notes.some(x=>x.includes("Swete")));
        assert.ok(gr(15).notes.some(x=>x.includes("upright cling")));
        assert.match(m(17),/dwelt in silence/);
        assert.match(g(17),/lodged in Hades/);
        assert.ok(gr(18).source_tokens.some(t=>t.surface==="τ"));
    }

    if (idIndex.has("mt/wlc/Ps/95/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/95/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/94/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(const n of [1,2,3,4,5,6,9,10,11]) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(7).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(7).id,mt(8).id]);
        assert.deepEqual(span.lxx,[gr(7).id,gr(8).id]);
        assert.match(m(6),/let us kneel/);
        assert.match(g(6),/let us weep/);
        assert.ok(mt(6).notes.some(x=>x.includes("weeping")));
        assert.doesNotMatch(m(4),/thrust away his people/);
        assert.match(g(4),/will not thrust away his people/);
        assert.match(m(7),/Today/);
        assert.doesNotMatch(g(7),/Today/);
        assert.match(g(8),/^Today/);
        assert.match(m(8),/Meribah.*Massah/);
        assert.match(g(8),/Provocation.*Testing/);
        assert.match(m(11),/They will not enter into my rest/);
        assert.match(g(11),/They will not enter into my rest/);
    }

    if (idIndex.has("mt/wlc/Ps/96/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/96/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/95/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("after the captivity")));
        assert.match(m(5),/the peoples are idols/);
        assert.match(g(5),/the nations are demons/);
        assert.ok(mt(5).notes.some(x=>x.includes("demons")));
        assert.ok(gr(5).notes.some(x=>x.includes("idols")));
        assert.match(m(9),/splendor of holiness/);
        assert.match(g(9),/his holy court/);
        assert.match(m(11),/the sea and its fullness roar/);
        assert.match(g(11),/the sea and its fullness be shaken/);
    }

    if (idIndex.has("mt/wlc/Ps/97/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/97/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/96/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("his land is established")));
        assert.match(m(7),/Bow down to him, all gods/);
        assert.match(g(7),/Bow down to him, all his angels/);
        assert.ok(mt(7).notes.some(x=>x.includes("all his angels")));
        assert.ok(gr(7).notes.some(x=>x.includes("all gods")));
        assert.match(m(11),/^Light is sown/);
        assert.match(g(11),/^Light dawned/);
    }

    if (idIndex.has("mt/wlc/Ps/98/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/98/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/97/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("A psalm for David")));
        assert.doesNotMatch(m(3),/Jacob/);
        assert.match(g(3),/mercy toward Jacob/);
        assert.ok(mt(3).notes.some(x=>x.includes("Jacob")));
        assert.match(m(7),/its fullness roar/);
        assert.match(g(7),/its fullness be shaken/);
        assert.match(m(8),/mountains sing for joy together/);
        assert.match(g(8),/Rivers will clap their hands together/);
    }

    if (idIndex.has("mt/wlc/Ps/99/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/99/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/98/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(const n of [1,2,3,4,7,8,9]) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(5).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(5).id,mt(6).id]);
        assert.deepEqual(span.lxx,[gr(5).id,gr(6).id]);
        assert.match(m(1),/let the peoples tremble/);
        assert.match(g(1),/let the peoples be angry/);
        assert.match(m(5),/He is holy/);
        assert.doesNotMatch(g(5),/He is holy/);
        assert.match(g(6),/^He is holy\. Moses/);
        assert.ok(gr(6).source_text.includes("(6)Μωυσῆς"));
        assert.ok(gr(6).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()==="(6)"&&t.components.length===0));
        assert.ok(gr(6).source_tokens.some(t=>t.kind==="word"&&t.surface==="Μωυσῆς"));
    }

    if (idIndex.has("mt/wlc/Ps/100/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/100/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/99/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=5;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^A psalm for thanksgiving/);
        assert.doesNotMatch(g(1),/A psalm/);
        assert.ok(gr(1).notes.some(x=>x.includes("heading")&&x.includes("thanksgiving")));
        assert.match(m(3),/He made us, and not we ourselves/);
        assert.match(g(3),/He made us, and not we ourselves/);
        assert.ok(mt(3).readings.length);
        assert.ok(mt(3).notes.some(x=>x.includes("we are his")));
        assert.ok(gr(3).notes.some(x=>x.includes("we are his")));
    }

    if (idIndex.has("mt/wlc/Ps/101/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/101/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/100/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(const n of [1,3]) {
            const span=findMappingForMT(mt(n).id);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(span.lxx,[gr(n).id,gr(n+1).id]);
        }
        for(let n=5;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/a blameless way/);
        assert.match(g(2),/a blameless song/);
        assert.match(m(4),/^A crooked heart/);
        assert.match(g(3),/a crooked heart/);
        assert.match(m(5),/I cannot endure him/);
        assert.match(g(5),/I did not eat with him/);
        assert.ok(mt(5).readings.length);
        assert.ok(mt(5).notes.some(x=>x.includes("would not eat")));
    }

    if (idIndex.has("mt/wlc/Ps/102/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/102/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/101/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=29;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(5),/^My heart was struck/);
        assert.match(g(5),/^I was struck/);
        assert.match(m(24),/he shortened my days/);
        assert.match(g(24),/Tell me how few my days are/);
        assert.ok(mt(24).readings.length);
        assert.ok(mt(24).notes.some(x=>x.includes("Tell me how few")||x.includes("tell me how few")));
        assert.ok(gr(24).notes.some(x=>x.includes("he shortened my days")));
        assert.match(g(26),/you, Lord, laid the foundation/);
        assert.doesNotMatch(m(26),/Lord/);
        assert.match(g(27),/you will roll them up like a cloak/);
    }

    if (idIndex.has("mt/wlc/Ps/103/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/103/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/102/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/his benefits/);
        assert.match(g(2),/his praises/);
        assert.match(m(5),/satisfies your adornment/);
        assert.match(g(5),/fills your desire/);
        assert.ok(mt(5).notes.some(x=>x.includes("its sense in this line is uncertain")));
        assert.ok(gr(5).notes.some(x=>x.includes("your adornment")));
        assert.match(m(14),/he remembers that we are dust/);
        assert.match(g(14),/remember that we are dust/);
        assert.match(m(16),/its place will not again recognize it/);
        assert.match(g(16),/it will not recognize its place again/);
    }

    if (idIndex.has("mt/wlc/Ps/104/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/104/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/103/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=35;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/makes winds his messengers/);
        assert.match(g(4),/makes his angels winds/);
        assert.match(m(12),/among the branches/);
        assert.match(g(12),/among the rocks/);
        assert.match(m(26),/There ships pass; this Leviathan/);
        assert.match(g(26),/the dragon that you formed to play with/);
        assert.doesNotMatch(g(26),/ships/);
        assert.ok(mt(26).notes.some(x=>x.includes("Swete has no ships")));
        assert.ok(gr(26).notes.some(x=>x.includes("Leviathan")));
        assert.match(m(35),/Praise Yah/);
        assert.doesNotMatch(g(35),/Praise Yah/);
    }

    if (idIndex.has("mt/wlc/Ps/105/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/105/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/104/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=45;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("Hallelujah")));
        assert.match(m(4),/Yahweh and his strength/);
        assert.match(g(4),/the Lord and be strengthened/);
        assert.ok(mt(18).readings.length);
        assert.match(m(22),/bind his officials/);
        assert.match(g(22),/instruct his rulers/);
        assert.ok(mt(28).readings.length);
        assert.match(m(28),/did not rebel against his words/);
        assert.match(g(28),/they provoked his words/);
        assert.match(m(45),/Praise Yah/);
        assert.doesNotMatch(g(45),/Praise Yah/);
    }

    if (idIndex.has("mt/wlc/Ps/106/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/106/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/105/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=48;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah/);
        assert.doesNotMatch(g(1),/^Praise Yah/);
        assert.match(m(4),/^Remember me/);
        assert.match(g(4),/^Remember us/);
        assert.match(m(15),/wasting into their lives/);
        assert.match(g(15),/fullness into their soul/);
        assert.ok(gr(15).notes.some(x=>x.includes("wasting")));
        assert.match(m(30),/he intervened/);
        assert.match(g(30),/he made atonement/);
        assert.ok(mt(45).readings.length);
        assert.match(m(48),/Amen! Praise Yah/);
        assert.match(g(48),/may it be/i);
    }

    if (idIndex.has("mt/wlc/Ps/107/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/107/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/106/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        const inversions=new Set([20,21,22,23,24,25,39]);
        for(let n=1;n<=43;n++) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
            const signs=mt(n).source_tokens.filter(t=>t.surface==="׆");
            assert.equal(signs.length,Number(inversions.has(n)));
            if (inversions.has(n)) {
                assert.equal(signs[0].kind,"punctuation");
                assert.equal(signs[0].components.length,0);
                assert.ok(mt(n).notes.some(x=>x.includes("inverted nun")));
            }
        }
        for(const n of [6,13,19,28]) assert.match(m(n),/Then they cried out to Yahweh/);
        for(const n of [8,15,21,31]) assert.match(g(n),/Let them give thanks to the Lord/);
        assert.match(m(30),/their desired harbor/);
        assert.match(g(30),/by the care of his will/);
        assert.match(m(35),/dry land into springs of water/);
        assert.doesNotMatch(g(35),/dry land/);
    }

    if (idIndex.has("mt/wlc/Ps/108/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/108/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/107/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(mt(1).notes.some(x=>x.includes("Psalm 57")&&x.includes("Psalm 60")));
        assert.match(m(3),/I will awaken the dawn/);
        assert.match(g(3),/I will awake at dawn/);
        assert.match(m(8),/I will exult/);
        assert.match(g(8),/I will be exalted/);
        assert.match(m(10),/over Philistia I will raise a shout/);
        assert.match(g(10),/foreigners were subjected to me/);
        assert.match(m(12),/you do not go out/);
        assert.match(g(12),/will you not go out/);
    }

    if (idIndex.has("mt/wlc/Ps/109/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/109/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/108/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/my love.*I am prayer/);
        assert.match(g(4),/loving me.*I was praying/);
        assert.ok(mt(6).notes.some(x=>x.includes("new speaker")));
        assert.ok(gr(6).notes.some(x=>x.includes("new speaker")));
        assert.match(m(13),/another generation.*their name/);
        assert.match(g(13),/one generation.*his name/);
        assert.match(m(22),/heart is pierced/);
        assert.match(g(22),/heart has been shaken/);
        assert.match(m(31),/judging his life/);
        assert.match(g(31),/pursuing my soul/);
    }

    if (idIndex.has("mt/wlc/Ps/110/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/110/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/109/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/of Yahweh to my lord/);
        assert.match(g(1),/The Lord said to my lord/);
        assert.match(m(3),/dew of your youth/);
        assert.match(g(3),/before the morning star, I begot you/);
        assert.ok(mt(3).notes.some(x=>x.includes("morning star")));
        assert.match(m(4),/manner of Melchizedek/);
        assert.match(g(4),/order of Melchizedek/);
        assert.match(m(5),/^The Lord at your right hand/);
        assert.ok(gr(5).notes.some(x=>x.includes("clipped to βασι")));
        assert.match(m(6),/corpses.*a head/);
        assert.match(g(6),/a fallen body.*heads/);
    }

    if (idIndex.has("mt/wlc/Ps/111/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/111/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/110/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah!/);
        assert.doesNotMatch(g(1),/Hallelujah/);
        assert.ok(mt(1).notes.some(x=>x.includes("alphabetic acrostic")));
        assert.match(m(2),/all who delight in them/);
        assert.match(g(2),/all his wishes/);
        assert.match(m(3),/splendor and majesty/);
        assert.match(g(3),/thanksgiving and magnificence/);
        assert.match(m(10),/who do them/);
        assert.match(g(10),/who do it/);
    }

    if (idIndex.has("mt/wlc/Ps/112/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/112/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/111/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah!/);
        assert.doesNotMatch(g(1),/Hallelujah/);
        assert.match(m(3),/Wealth and riches/);
        assert.match(g(3),/Glory and wealth/);
        assert.ok(mt(4).notes.some(x=>x.includes("Psalm 111:4")&&x.includes("unstated")));
        assert.match(m(7),/steadfast, trusting in Yahweh/);
        assert.match(g(7),/ready to hope in the Lord/);
        assert.match(m(9),/His horn will be lifted in glory/);
        assert.ok(gr(9).notes.some(x=>x.includes("2 Corinthians 9:9")));
    }

    if (idIndex.has("mt/wlc/Ps/113/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/113/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/112/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah!/);
        assert.doesNotMatch(g(1),/Hallelujah/);
        assert.match(m(5),/sits on high/);
        assert.match(m(6),/stoops to look/);
        assert.match(g(6),/looking upon the lowly things/);
        assert.match(m(9),/joyful mother of children.*Praise Yah!/);
        assert.match(g(9),/mother of rejoicing children/);
        assert.ok(gr(9).notes.some(x=>x.includes("Greek genitive plural")&&x.includes("children")));
    }

    if (idIndex.has("mt/wlc/Ps/114/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/114/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/113/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("Greek 113:9")));
        assert.match(m(5),/you flee/);
        assert.match(g(5),/you fled/);
        assert.match(m(6),/Hills, like lambs/);
        assert.doesNotMatch(g(6),/hills/i);
        assert.match(m(7),/tremble, earth/);
        assert.match(g(7),/the earth was shaken/);
        assert.match(m(8),/a pool of water.*a spring of water/);
        assert.match(g(8),/pools of water.*springs of water/);
    }

    if (idIndex.has("mt/wlc/Ps/115/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/115/"+n);
        const gr=n=>verses.find(v=>v.id==="lxx/swete/Ps/113/"+(n+8));
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/^Why should/);
        assert.match(g(2),/^Lest/);
        assert.doesNotMatch(m(3),/earth/);
        assert.match(g(3),/upon the earth/);
        for(const n of [9,10,11]) {
            assert.match(m(n),/trust in Yahweh!.*their shield/);
            assert.match(g(n),/put (?:its|their) hope.*their defender/);
        }
        assert.match(m(12),/will bless/);
        assert.match(g(12),/blessed us/);
        assert.match(m(17),/go down to silence/);
        assert.match(g(17),/go down to Hades/);
        assert.match(m(18),/Praise Yah!$/);
        assert.match(g(18),/let us, the living, bless/);
    }

    if (idIndex.has("mt/wlc/Ps/116/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/116/"+n);
        const gr=n=>verses.find(v=>v.id===(n<=9?"lxx/swete/Ps/114/"+n:"lxx/swete/Ps/115/"+(n===15?5:n-9)));
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=19;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===14?[]:[gr(n).id]);
        assert.ok(!idIndex.has("lxx/swete/Ps/115/6"));
        assert.match(m(2),/my days/);
        assert.match(g(2),/his days/);
        assert.match(m(8),/you have delivered/);
        assert.match(g(8),/he rescued/);
        assert.match(m(10),/I believed when I spoke/);
        assert.match(g(10),/I believed, therefore I spoke/);
        assert.ok(mt(14).notes.some(x=>x.includes("first vow line")));
        assert.match(m(17),/call on the name of Yahweh/);
        assert.doesNotMatch(g(17),/call/);
        assert.match(g(18),/pay my vows/);
    }

    if (idIndex.has("mt/wlc/Ps/117/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/117/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/116/"+n);
        for(let n=1;n<=2;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Extol him, all the peoples/);
        assert.match(gr(1).layers.direct.text,/Let all the peoples praise him/);
        assert.ok(gr(1).notes.some(x=>x.includes("Romans 15:11")));
        assert.match(mt(2).layers.direct.text,/Praise Yah!$/);
        assert.match(gr(2).layers.direct.text,/truth of the Lord remains forever/);
        assert.doesNotMatch(gr(2).layers.direct.text,/Praise Yah|Hallelujah/);
    }

    if (idIndex.has("mt/wlc/Ps/118/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/118/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/117/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=29;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===4?[]:[gr(n).id]);
        assert.ok(!gr(4));
        assert.match(m(4),/those who fear Yahweh/);
        assert.match(g(3),/that he is good/);
        assert.match(m(12),/were extinguished like a fire of thorns/);
        assert.match(g(12),/bees surround a honeycomb.*were kindled/);
        assert.match(m(16),/acts valiantly/);
        assert.match(g(16),/raised me/);
        assert.match(m(22),/stone that the builders rejected.*cornerstone/);
        assert.match(g(22),/stone that the builders rejected.*cornerstone/);
        assert.ok(mt(22).notes.some(x=>x.includes("Matthew 21:42")));
        assert.match(m(27),/festal offering with cords/);
        assert.match(g(27),/feast with thick boughs/);
        assert.ok(g(28).endsWith(g(21)));
    }

    if (idIndex.has("mt/wlc/Ps/119/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/119/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/118/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        const mapping=n=>findMappingForMT(mt(n).id);
        assert.equal(verses.filter(v=>v.id.startsWith("mt/wlc/Ps/119/")).length,176);
        assert.equal(verses.filter(v=>v.id.startsWith("lxx/swete/Ps/118/")).length,166);
        for(let n=1;n<=176;n++){
            const missing=n>=28&&n<=35;
            const label=({19:18,51:50,131:31,133:33})[n]??n;
            assert.deepEqual(mapping(n).lxx,missing?[]:[gr(label).id]);
        }
        assert.deepEqual(mapping(18).mt,[mt(18).id,mt(19).id]);
        assert.deepEqual(mapping(50).mt,[mt(50).id,mt(51).id]);
        for(const n of [19,28,29,30,32,34,35,51,131,133]) assert.ok(!gr(n));
        assert.match(g(31),/opened my mouth.*drew in breath/);
        assert.match(g(33),/Direct my steps/);
        assert.match(g(18),/I am a sojourner/);
        assert.match(g(50),/did not turn aside from your utterance/);
        assert.match(m(51),/arrogant mocked me/);
        assert.ok(mt(1).notes.some(x=>x.includes("twenty-two eight-verse stanzas")));
        for(const n of [79,147,161]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(70),/dull like fat/);
        assert.match(g(70),/curdled like milk/);
        assert.match(m(105),/Your word is a lamp/);
        assert.match(g(105),/Your law is a lamp/);
        assert.match(g(114),/hoped in your people/);
        assert.match(m(176),/seek your servant/);
        assert.match(g(176),/revive your servant/);
    }

    if (idIndex.has("mt/wlc/Ps/120/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/120/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/119/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===4?3:n).id]);
        assert.deepEqual(findMappingForMT(mt(3).id).mt,[mt(3).id,mt(4).id]);
        assert.ok(!gr(4));
        assert.match(m(1),/^A song of ascents/);
        assert.match(m(5),/sojourned in Meshech/);
        assert.match(g(5),/sojourn was prolonged/);
        assert.doesNotMatch(g(5),/Meshech/);
        assert.match(m(7),/they are for war/);
        assert.match(g(7),/they fought me without cause/);
    }

    if (idIndex.has("mt/wlc/Ps/121/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/121/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/120/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/will my help come/);
        assert.match(g(1),/will the help come/);
        assert.match(m(3),/^May he not/);
        assert.match(g(3),/^Do not give/);
        assert.match(m(4),/not doze or sleep/);
        assert.match(g(4),/not doze nor awaken/);
        assert.match(m(8),/your going out and your coming in/);
        assert.match(g(8),/your coming in and your going out/);
    }

    if (idIndex.has("mt/wlc/Ps/122/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/122/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/121/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/your gates, Jerusalem/);
        assert.match(g(2),/courts of Jerusalem/);
        assert.match(m(3),/joined closely together/);
        assert.match(g(3),/fellowship is held in common/);
        assert.match(m(6),/^Ask for the peace of Jerusalem/);
        assert.match(g(6),/prosperity come.*ask now/);
        assert.ok(mt(6).notes.some(x=>x.includes("shalom")));
        assert.ok(gr(9).notes.some(x=>x.includes("supplied")));
    }

    if (idIndex.has("mt/wlc/Ps/123/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/123/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/122/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=4;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/enthroned in the heavens/);
        assert.match(g(1),/dwelling in the heaven/);
        assert.match(m(2),/hand of their masters.*hand of her mistress/);
        assert.match(g(2),/hands of their masters.*hands of her mistress/);
        assert.match(m(3),/Be gracious to us, Yahweh; be gracious to us/);
        assert.match(g(3),/Have mercy on us, Lord; have mercy on us/);
    }

    if (idIndex.has("mt/wlc/Ps/124/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/124/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/123/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/Yahweh had not been for us/);
        assert.match(g(2),/the Lord was among us/);
        assert.match(m(4),/a torrent would have passed over our soul/);
        assert.match(g(4),/our soul passed through a torrent/);
        assert.match(m(5),/raging waters would have passed over our soul/);
        assert.match(g(5),/our soul passed through the irresistible water/);
        assert.match(m(7),/escaped like a bird/);
        assert.match(g(7),/was rescued like a sparrow/);
    }

    if (idIndex.has("mt/wlc/Ps/125/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/125/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/124/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=5;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/Mount Zion; it will not be shaken; it abides forever/);
        assert.match(g(1),/one dwelling in Jerusalem will not be shaken forever/);
        assert.match(m(2),/mountains all around her.*Yahweh surrounds his people/);
        assert.match(g(2),/Mountains are round about her/);
        assert.match(m(3),/scepter of wickedness will not rest/);
        assert.match(g(3),/he will not leave the rod of sinners/);
        assert.match(m(5),/their crooked ways/);
        assert.match(g(5),/into the entanglements/);
    }

    if (idIndex.has("mt/wlc/Ps/126/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/126/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/125/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/like dreamers/);
        assert.match(g(1),/^A song of the ascents.*had been comforted/);
        assert.match(m(2),/filled with laughter/);
        assert.match(g(2),/filled with joy.*they will say/);
        assert.ok(mt(4).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(4),/streambeds in the Negev/);
        assert.match(g(4),/torrent in the south/);
        assert.match(m(6),/he will surely come back/);
        assert.match(g(6),/they will come back/);
    }

    if (idIndex.has("mt/wlc/Ps/127/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/127/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/126/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=5;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/For Solomon.*Unless Yahweh builds/);
        assert.doesNotMatch(g(1),/Solomon/);
        assert.match(m(2),/gives sleep to his beloved/);
        assert.match(g(2),/when he gives sleep to his beloved ones/);
        assert.match(m(4),/sons of youth/);
        assert.match(g(4),/sons of the ones shaken out/);
        assert.match(m(5),/filled his quiver.*They will not/);
        assert.match(g(5),/will fill his desire.*He will not.*they speak/);
    }

    if (idIndex.has("mt/wlc/Ps/128/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/128/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/127/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/labor of your hands/);
        assert.match(g(2),/fruits of your labors/);
        assert.match(m(3),/saplings of olive trees around your table/);
        assert.match(g(3),/young plants of olives around your table/);
        assert.ok(gr(3).notes.some(x=>x.includes("your your")));
        assert.match(m(6),/Peace be upon Israel/);
        assert.match(g(6),/Peace be upon Israel/);
    }

    if (idIndex.has("mt/wlc/Ps/129/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/129/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/128/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(3),/plowers plowed.*made their furrows long/);
        assert.match(g(3),/sinners were working.*prolonged their lawlessness/);
        assert.ok(mt(3).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(4),/cut the cords/);
        assert.match(g(4),/broke the neck/);
        assert.match(m(8),/blessing of Yahweh be upon you/);
        assert.match(g(8),/blessing of the Lord be upon us/);
    }

    if (idIndex.has("mt/wlc/Ps/130/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/130/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/129/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===6||n===7?[gr(6).id,gr(7).id]:[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(6).id).mt,[mt(6).id,mt(7).id]);
        assert.match(m(4),/forgiveness.*you may be feared/);
        assert.match(g(4),/atonement.*for the sake of your name/);
        assert.match(m(5),/I hope for his word/);
        assert.match(g(5),/waited for his law/);
        assert.match(m(6),/watchmen for the morning, watchmen for the morning/);
        assert.doesNotMatch(g(6),/morning/);
        assert.match(m(7),/Let Israel hope in Yahweh/);
        assert.match(g(7),/from the watch of morning until night/);
    }

    if (idIndex.has("mt/wlc/Ps/131/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/131/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/130/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=3;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^A song of ascents\. For David/);
        assert.doesNotMatch(g(1),/For David/);
        assert.match(m(2),/calmed and I quieted my soul/);
        assert.equal((m(2).match(/weaned child/g)||[]).length,2);
        assert.equal((g(2).match(/weaned child/g)||[]).length,1);
        assert.match(g(2),/I raised my soul.*until you repay/);
    }

    if (idIndex.has("mt/wlc/Ps/132/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/132/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/131/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/hardships/);
        assert.match(g(1),/gentleness/);
        assert.match(m(8),/ark of your strength/);
        assert.match(g(8),/ark of your sanctity/);
        assert.match(m(15),/bless her provisions/);
        assert.match(g(15),/bless her widow/);
        assert.match(m(17),/my anointed one/);
        assert.match(g(17),/your anointed one/);
        assert.match(m(18),/his crown will blossom/);
        assert.match(g(18),/my sanctity will blossom/);
        assert.ok(gr(13).notes.some(x=>x.includes("Κύρμιος")));
    }

    if (idIndex.has("mt/wlc/Ps/133/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/133/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/132/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=3;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^A song of ascents\. For David/);
        assert.doesNotMatch(g(1),/For David/);
        assert.ok(gr(1).notes.some(x=>x.includes("ἡ τὸ")));
        assert.match(m(2),/good oil.*opening of his garments/);
        assert.match(g(2),/perfumed oil.*edge of his garment/);
        assert.match(m(3),/blessing: life forever/);
        assert.match(g(3),/blessing and life forever/);
    }

    if (idIndex.has("mt/wlc/Ps/134/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/134/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/133/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=2;n++) {
            assert.deepEqual(findMappingForMT(mt(n).id).mt,[mt(1).id,mt(2).id]);
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(1).id,gr(2).id]);
        }
        assert.deepEqual(findMappingForMT(mt(3).id).lxx,[gr(3).id]);
        assert.match(m(1),/house of Yahweh at night/);
        assert.match(g(1),/courts of the house of our God/);
        assert.doesNotMatch(g(1),/at night/i);
        assert.match(g(2),/^At night lift your hands/);
        assert.match(m(3),/^May Yahweh.*bless you from Zion/);
        assert.match(g(3),/^The Lord.*will bless you from Zion/);
    }

    if (idIndex.has("mt/wlc/Ps/135/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/135/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/134/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah!/);
        assert.match(m(21),/Praise Yah!$/);
        assert.doesNotMatch(g(21),/Praise Yah|Alleluia/);
        assert.match(m(12),/Israel, his people/);
        assert.match(g(12),/Israel, his servant/);
        assert.match(m(14),/will judge.*will relent/);
        assert.match(g(14),/pities.*will be comforted/);
        assert.match(m(17),/do not hear/);
        assert.match(g(17),/will not hear/);
        assert.match(g(18),/^May .*become like them/);
    }

    if (idIndex.has("mt/wlc/Ps/136/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/136/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/135/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=26;n++) {
            const mapping=findMappingForMT(mt(n).id);
            assert.match(m(n),/for his steadfast love endures forever\.$/);
            if(n===23) {
                assert.deepEqual(mapping.lxx,[]);
                assert.equal(mapping.relation,"unmatched");
                assert.equal(gr(n),undefined);
                assert.match(m(n),/remembered us in our low estate/);
                continue;
            }
            assert.deepEqual(mapping.lxx,[gr(n).id]);
            assert.match(g(n),/for his mercy endures forever\.$/);
        }
        assert.doesNotMatch(m(7),/alone/);
        assert.match(g(7),/made great lights alone/);
        assert.match(m(13),/Sea of Reeds/);
        assert.match(g(13),/Red Sea/);
        assert.match(g(24),/redeemed us from the hand/);
        assert.match(m(26),/God of the heavens/);
        assert.match(g(26),/Lord of heaven/);
    }

    if (idIndex.has("mt/wlc/Ps/137/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/137/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/136/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/our lyres/);
        assert.match(g(2),/our instruments/);
        assert.match(m(3),/tormentors for mirth/);
        assert.doesNotMatch(g(3),/mirth/);
        assert.match(m(5),/may my right hand forget/);
        assert.match(g(5),/may my right hand be forgotten/);
        assert.match(m(6),/cling to my palate/);
        assert.match(g(6),/cling to my throat/);
        assert.match(m(8),/^Devastated daughter/);
        assert.match(g(8),/^Wretched daughter/);
    }

    if (idIndex.has("mt/wlc/Ps/138/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/138/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/137/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/before the gods/);
        assert.match(g(1),/before angels/);
        assert.match(m(2),/your utterance above all your name/);
        assert.match(g(2),/your holy name above every name/);
        assert.match(m(3),/you answered me/);
        assert.match(g(3),/hear me quickly/);
        assert.match(m(7),/will stretch out your hand.*will save me/);
        assert.match(g(7),/stretched out my hands.*saved me/);
    }

    if (idIndex.has("mt/wlc/Ps/139/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/139/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/138/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(mt(6).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.ok(mt(16).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(9),/wings of dawn/);
        assert.match(g(9),/my wings straight ahead/);
        assert.match(m(12),/night will shine like the day/);
        assert.doesNotMatch(g(12),/night|shine|day/);
        assert.match(m(14),/I was made wonderful/);
        assert.match(g(14),/you were shown wonderful/);
        assert.match(m(16),/^Your eyes saw my unformed body/);
        assert.match(g(16),/^My eyes saw your unformed thing/);
        assert.match(m(23),/disquieting thoughts/);
        assert.match(g(23),/my paths/);
    }

    if (idIndex.has("mt/wlc/Ps/140/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/140/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/139/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===11||n===12?[gr(11).id,gr(12).id]:[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(11).id).mt,[mt(11).id,mt(12).id]);
        assert.match(m(9),/desires of a wicked person/);
        assert.match(g(9),/Do not hand over me|Do not hand me over/);
        assert.match(m(11),/deep pits/);
        assert.match(g(12),/^Waterless places/);
        assert.match(m(12),/man of slander/);
        assert.doesNotMatch(g(12),/slander/);
        for(const n of [10,11,13]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
    }

    if (idIndex.has("mt/wlc/Ps/141/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/141/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/140/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/incense.*evening offering/);
        assert.match(g(2),/incense.*evening sacrifice/);
        assert.match(m(4),/eat of their delicacies/);
        assert.match(g(4),/associate with their chosen ones/);
        assert.match(m(5),/head not refuse it/);
        assert.match(g(5),/oil of a sinner not anoint my head/);
        assert.match(m(7),/mouth of Sheol/);
        assert.match(g(7),/beside Hades/);
        assert.match(g(10),/I am alone until I pass by/);
    }

    if (idIndex.has("mt/wlc/Ps/142/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/142/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/141/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/in the cave\. A prayer/);
        assert.doesNotMatch(g(1),/cave|prayer/);
        assert.match(g(1),/in the ?…$/);
        assert.match(m(5),/^Look to the right/);
        assert.match(g(5),/^I looked to the right/);
        assert.match(m(6),/my refuge/);
        assert.match(g(6),/my hope/);
        assert.match(m(8),/righteous will gather around me/);
        assert.match(g(8),/righteous will wait for me/);
    }

    if (idIndex.has("mt/wlc/Ps/143/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/143/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/142/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).notes.some(x=>x.includes("his son was pursuing him")));
        assert.match(m(3),/^For an enemy pursued my life/);
        assert.doesNotMatch(g(3),/enemy|pursued/);
        assert.match(m(6),/parched land.*Selah/);
        assert.match(g(6),/waterless land.*Diapsalma/);
        assert.match(m(10),/good spirit.*level land/);
        assert.match(g(10),/holy spirit.*straight way/);
    }

    if (idIndex.has("mt/wlc/Ps/144/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/144/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/143/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===10||n===11?[gr(10).id,gr(11).id]:[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(10).id).mt,[mt(10).id,mt(11).id]);
        assert.match(m(1),/Yahweh, my rock/);
        assert.match(g(1),/the Lord, my God/);
        assert.match(m(4),/a breath.*a passing shadow/);
        assert.match(g(4),/futility.*pass by like a shadow/);
        assert.match(m(10),/from a harmful sword/);
        assert.match(g(11),/^From a harmful sword/);
        assert.match(m(12),/our sons.*our daughters/);
        assert.match(g(12),/^Whose sons.*their daughters/);
        assert.match(m(14),/^Our cattle/);
        assert.match(g(14),/^Their cattle/);
    }

    if (idIndex.has("mt/wlc/Ps/145/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/145/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/144/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(2),/forever and ever/);
        assert.doesNotMatch(g(2),/forever/);
        assert.ok(mt(6).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(9),/good to all/);
        assert.match(g(9),/good to the ones waiting for him/);
        assert.match(m(14),/^Yahweh upholds all who fall/);
        assert.match(g(14),/^The Lord is faithful in his words.*The Lord upholds all who fall/);
        assert.match(m(16),/open your hand and/);
        assert.match(g(16),/open your hands and/);
    }

    if (idIndex.has("mt/wlc/Ps/146/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/146/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/145/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah!/);
        assert.ok(gr(1).notes.some(x=>x.includes("Haggai and Zechariah")));
        assert.match(m(4),/his plans perish/);
        assert.match(g(4),/all their plans will perish/);
        assert.match(m(8),/opens the eyes of the blind.*raises up/);
        assert.match(g(8),/raises upright.*makes the blind wise/);
        assert.match(m(10),/Praise Yah!$/);
        assert.doesNotMatch(g(10),/Praise Yah|Alleluia/);
    }

    if (idIndex.has("mt/wlc/Ps/147/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/147/"+n);
        const gr=n=>verses.find(v=>v.id==="lxx/swete/Ps/"+(n<12?"146/"+n:"147/"+(n-11)));
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=20;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(g(12),/^Praise the Lord, Jerusalem/);
        assert.ok(gr(12).notes.some(x=>x.includes("Haggai and Zechariah")));
        assert.doesNotMatch(m(8),/greenery/);
        assert.match(g(8),/greenery.*service of humans/);
        assert.match(m(16),/frost like ash/);
        assert.match(g(16),/mist like ash/);
        assert.ok(mt(19).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(20),/do not know the judgments/);
        assert.match(g(20),/did not make known his judgments/);
    }

    if (idIndex.has("mt/wlc/Ps/148/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/148/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/148/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===4||n===5?[gr(4).id,gr(5).id]:[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(4).id).mt,[mt(4).id,mt(5).id]);
        assert.ok(mt(2).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(3),/stars of light/);
        assert.match(g(3),/the stars and the light/);
        assert.match(m(4),/waters that are above/);
        assert.doesNotMatch(g(4),/water/);
        assert.match(g(5),/water above.*he spoke.*he commanded/);
        assert.match(m(13),/majesty is above/);
        assert.match(g(13),/praise is upon/);
        assert.match(g(14),/will raise a horn/);
    }

    if (idIndex.has("mt/wlc/Ps/149/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/149/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/149/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah! Sing/);
        assert.match(g(1),/^Sing to the Lord a new song/);
        assert.match(m(4),/adorns the humble with deliverance/);
        assert.match(g(4),/will raise the gentle with salvation/);
        assert.match(m(6),/a double-edged sword is/);
        assert.match(g(6),/double-edged swords are/);
        assert.match(m(9),/written judgment.*Praise Yah!$/);
        assert.match(g(9),/written judgment/);
        assert.doesNotMatch(g(9),/Praise Yah|Alleluia/);
    }

    if (idIndex.has("mt/wlc/Ps/150/1")) {
        const mt=n=>idIndex.get("mt/wlc/Ps/150/"+n);
        const gr=n=>idIndex.get("lxx/swete/Ps/150/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(1),/^Praise Yah! Praise God in his sanctuary/);
        assert.match(g(1),/^Praise God in his holy places/);
        assert.match(m(3),/blast of a horn/);
        assert.match(g(3),/sound of a trumpet/);
        assert.match(m(4),/strings and pipe/);
        assert.match(g(4),/strings and an instrument/);
        assert.match(m(6),/everything that breathes praise Yah\. Praise Yah!$/);
        assert.match(g(6),/everything that breathes praise the Lord\. Alleluia!$/);
    }

    if (idIndex.has("mt/wlc/Prov/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/1/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=33;n++) {
            const row=findMappingForMT(mt(n).id);
            if(n===16) {
                assert.equal(gr(n),undefined);
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(m(7),/fear of Yahweh is the beginning of knowledge/);
        assert.match(g(7),/beginning of wisdom is the fear of God/);
        assert.match(m(17),/net is spread in vain/);
        assert.match(g(17),/nets are not spread without reason/);
        assert.doesNotMatch(mt(17).source_text,/BHS|BHQ/);
        const fused=gr(22).source_tokens.find(t=>t.surface==="αἰσχυνθήοἱ");
        assert.deepEqual(fused.components.map(c=>c.surface),["αἰσχυνθή","οἱ"]);
        assert.ok(mt(27).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(29),/fear of Yahweh/);
        assert.match(g(29),/word of the Lord/);
    }

    if (idIndex.has("mt/wlc/Prov/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/2/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,n===7||n===8?[gr(7).id,gr(8).id]:[gr(n).id]);
        assert.deepEqual(findMappingForMT(mt(7).id).mt,[mt(7).id,mt(8).id]);
        for(const n of [7,8]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(6),/from his mouth/);
        assert.match(g(6),/from his presence/);
        assert.match(m(16),/a strange woman/);
        assert.match(g(16),/evil counsel/);
        assert.doesNotMatch(gr(16).layers.direct.text,/woman/);
        assert.match(m(21),/the blameless will remain/);
        assert.doesNotMatch(mt(21).source_text,/BHS|BHQ|anomalous/);
    }

    if (idIndex.has("mt/wlc/Prov/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/3/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=35;n++) {
            let refs=n===3||n===4?[3,4]:n===16||n===22?[n,n+"a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.deepEqual(findMappingForMT(mt(4).id).mt,[mt(3).id,mt(4).id]);
        assert.match(m(3),/tablet of your heart/);
        assert.match(g(3),/find favor/);
        assert.doesNotMatch(g(3),/tablet/);
        assert.match(m(6),/acknowledge him/);
        assert.match(g(6),/she may straighten/);
        const deity=gr(9).source_tokens.find(t=>t.surface==="τὸκύριον");
        assert.deepEqual(deity.components.map(c=>c.surface),["τὸ","κύριον"]);
        assert.match(g("16a"),/^Righteousness goes out from her mouth/);
        assert.match(g("22a"),/healing for your flesh/);
        assert.ok(gr("16a").source_text.startsWith("a ¹⁶aἐκ"));
        assert.ok(gr("22a").source_text.startsWith("aἔσται"));
        for(const n of [15,27,28,30,34]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(g(32),/he does not sit in council with the righteous/);
    }

    if (idIndex.has("mt/wlc/Prov/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/4/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=27;n++) {
            const row=findMappingForMT(mt(n).id);
            if(n===7) {
                assert.equal(row.relation,"unmatched");
                assert.equal(gr(n),undefined);
                assert.deepEqual(row.lxx,[]);
            } else {
                let refs=n===4||n===5?[4,5]:n===27?[27,"27a","27b"]:[n];
                assert.deepEqual(row.lxx,refs.map(ref=>gr(ref).id));
            }
        }
        assert.deepEqual(findMappingForMT(mt(5).id).mt,[mt(4).id,mt(5).id]);
        assert.match(m(4),/keep my commands and live/);
        assert.match(g(5),/^Keep commands/);
        assert.ok(mt(16).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(18),/shining until the day is full/);
        assert.match(g(21),/your springs/);
        assert.ok(gr("27a").source_text.startsWith("aὁδοὺς"));
        assert.ok(gr("27b").source_text.startsWith("ᵇαὐτὸς"));
        assert.match(g("27b"),/will make your tracks straight/);
    }

    if (idIndex.has("mt/wlc/Prov/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/5/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(4),/wormwood/);
        assert.match(g(4),/gall/);
        assert.match(m(9),/your honor/);
        assert.match(g(9),/your life to others/);
        assert.match(m(15),/your cistern.*your well/);
        assert.match(g(15),/your vessels.*your wells/);
        assert.match(m(16),/^Should your springs spread outside/);
        assert.match(g(16),/^Do not let your waters overflow/);
        assert.doesNotMatch(mt(22).source_text,/BHS|BHQ/);
        assert.match(g(23),/cast out from the fullness of his own life/);
    }

    if (idIndex.has("mt/wlc/Prov/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/6/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=35;n++) {
            const refs=n===8?[8,"8a","8b","8c"]:n===11?[11,"11a"]:[n];
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.lxx,refs.map(ref=>gr(ref).id));
        }
        assert.match(m(6),/the ant/);
        assert.match(g("8a"),/go to the bee/);
        assert.ok(gr("8a").source_text.startsWith("aἢ"));
        assert.ok(gr("8b").source_text.startsWith("ᵇἧς"));
        assert.match(g("11a"),/your harvest will come like a spring/);
        for(const n of [14,16]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        for(const n of [13,16,22]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ|Dothan/);
        assert.match(m(16),/^Six things Yahweh hates/);
        assert.match(g(16),/^Because he delights in all that God hates/);
        assert.match(g(26),/the price of a prostitute/);
    }

    if (idIndex.has("mt/wlc/Prov/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/7/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=27;n++) {
            const refs=n===1?[1,"1a"]:n===18?[17]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.deepEqual(findMappingForMT(mt(18).id).mt,[mt(17).id,mt(18).id]);
        assert.equal(gr(18),undefined);
        assert.ok(gr("1a").source_text.startsWith("aυἱέ,"));
        assert.match(g("1a"),/honor the Lord/);
        assert.match(m(6),/my house.*I looked out/);
        assert.match(g(6),/her house/);
        assert.match(m(17),/myrrh.*aloes.*cinnamon/);
        assert.match(g(17),/saffron/);
        assert.match(m(20),/full moon/);
        assert.match(g(20),/after many days/);
        assert.ok(gr(23).source_text.startsWith("ἡ ὡς"));
        assert.match(g(23),/like a deer struck by an arrow/);
        for (const n of [13,22]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ/);
    }

    if (idIndex.has("mt/wlc/Prov/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/8/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=36;n++) {
            const refs=n===21?[21,"21a"]:n>=32&&n<=34?[32,34]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.match(m(1),/^Does not wisdom call/);
        assert.match(g(1),/^You will proclaim wisdom/);
        assert.ok(gr("21a").source_text.startsWith("aἐὰν"));
        assert.match(m(22),/^Yahweh acquired me/);
        assert.match(g(22),/^The Lord created me/);
        assert.match(m(27),/drew a circle upon the face of the deep/);
        assert.match(g(27),/his own throne upon the winds/);
        assert.match(m(30),/as a master worker/);
        assert.match(g(30),/fitting things together/);
        assert.equal(gr(33),undefined);
        assert.deepEqual(findMappingForMT(mt(33).id).mt,[32,33,34].map(n=>mt(n).id));
        for (const n of [17,35]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(35),/finds me finds life/);
        assert.match(g(35),/my ways out are ways of life/);
        for (const n of [20,26,28,35]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ/);
    }

    if (idIndex.has("mt/wlc/Prov/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/9/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=18;n++) {
            const refs=[12,18].includes(n)?[n,n+"a",n+"b",n+"c"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.match(m(4),/^Whoever is naive, let him turn aside here/);
        assert.match(m(16),/^Whoever is naive, let him turn aside here/);
        assert.match(g(16),/most foolish among you/);
        assert.match(m(6),/and live/);
        assert.match(g(6),/reign forever/);
        assert.match(g("12a"),/shepherds winds/);
        assert.ok(gr("12a").source_text.startsWith("aὃς"));
        assert.ok(gr("18b").source_text.startsWith("ᵇἀπὸ"));
        assert.ok(gr("18c").source_text.startsWith("cἵνᾷ"));
        assert.match(g("18c"),/years of life may be added/);
        assert.match(m(18),/the depths of Sheol/);
        assert.match(g(18),/a trap of Hades/);
    }

    if (idIndex.has("mt/wlc/Prov/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/10/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=32;n++) {
            const refs=n===4?[4,"4a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.match(m(1),/^Proverbs of Solomon/);
        assert.doesNotMatch(g(1),/Solomon/);
        assert.ok(gr("4a").source_text.startsWith("aυἱὸς"));
        assert.match(g("4a"),/disciplined will be wise/);
        assert.doesNotMatch(mt(10).source_text,/BHS|BHQ/);
        assert.match(m(10),/a fool of lips will come to ruin/);
        assert.match(g(10),/makes peace/);
        assert.match(m(11),/mouth of a righteous person is a fountain of life/);
        assert.match(g(11),/fountain of life is in the hand/);
        assert.match(m(12),/love covers over all offenses/);
        assert.match(g(12),/friendship covers all who do not quarrel/);
        assert.match(m(26),/vinegar.*sluggard/i);
        assert.match(g(26),/an unripe grape.*lawlessness/);
    }

    if (idIndex.has("mt/wlc/Prov/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/11/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        assert.equal(gr(4),undefined);
        for(let n=1;n<=31;n++) {
            const refs=n===4?[]:n===10||n===11?[10,11]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.ok(mt(3).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(4),/day of wrath/);
        assert.match(m(7),/a wicked person dies/);
        assert.match(g(7),/a righteous man dies/);
        assert.deepEqual(findMappingForMT(mt(11).id).mt,[mt(10).id,mt(11).id]);
        assert.match(m(25),/will be watered/);
        assert.match(g(25),/Every blessed soul is sincere/);
        assert.doesNotMatch(mt(30).source_text,/BHS|BHQ/);
        assert.match(m(31),/will be repaid on the earth/);
        assert.match(g(31),/scarcely saved/);
    }

    if (idIndex.has("mt/wlc/Prov/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/12/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=28;n++) {
            const refs=[11,13].includes(n)?[n,n+"a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.match(m(4),/decay in his bones/);
        assert.match(g(4),/a worm is in wood/);
        assert.ok(gr("11a").source_text.startsWith("a ὅς"));
        assert.ok(gr("13a").source_text.startsWith("a ὁ"));
        assert.ok(mt(14).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(m(14),/recompense for a person’s hands/);
        assert.match(g(14),/recompense of his lips/);
        assert.match(m(18),/thrusts of a sword/);
        assert.match(g(18),/the tongues of wise people heal/);
        assert.match(m(28),/there is no death/);
        assert.match(g(28),/ways of the resentful lead to death/);
        for(const n of [1,18,24]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ/);
    }

    if (idIndex.has("mt/wlc/Prov/13/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/13/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/13/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=25;n++) {
            const refs=n===6?[]:[9,13].includes(n)?[n,n+"a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.equal(gr(6),undefined);
        assert.ok(gr("9a").source_text.startsWith("a ψυχαὶ"));
        assert.ok(gr("13a").source_text.startsWith("a υἱῷ"));
        assert.match(m(12),/^Hope deferred makes the heart sick/);
        assert.match(g(12),/good desire is a tree of life/);
        assert.match(m(17),/wicked messenger falls into trouble/);
        assert.match(g(17),/rash king will fall into troubles/);
        assert.equal(mt(20).readings.filter(x=>x.display==="ketiv"&&x.qere).length,2);
        assert.doesNotMatch(mt(20).source_text,/BHS|BHQ/);
        assert.match(m(23),/the tilled soil of poor people/);
        assert.match(g(23),/many years in wealth/);
    }

    if (idIndex.has("mt/wlc/Prov/14/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/14/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/14/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=35;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(m(12),/its end is ways of death/);
        assert.match(g(12),/the depths of Hades/);
        assert.match(m(13),/Even in laughter/);
        assert.match(g(13),/grief does not mingle/);
        assert.ok(mt(21).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(g(22),/Plotters of evil do not know mercy/);
        assert.match(m(27),/^The fear of Yahweh is a fountain of life/);
        assert.match(g(27),/^The command of the Lord is a fountain of life/);
        assert.match(m(32),/takes refuge in his death/);
        assert.match(g(32),/trusts in his own piety/);
        for(const n of [13,31]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ/);
    }

    if (idIndex.has("mt/wlc/Prov/15/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/15/"+n);
        const gr=(n,c=15)=>idIndex.get("lxx/swete/Prov/"+c+"/"+n);
        const m=n=>mt(n).layers.direct.text,g=(n,c=15)=>gr(n,c).layers.direct.text;
        for(let n=1;n<=33;n++) {
            const refs=n===18?[gr(18),gr("18a")]:n===31?[]:n===30?[gr(2,16)]:n===32?[gr(3,16)]:n===33?[gr(4,16)]:[gr(n)];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>ref.id));
        }
        assert.match(m(1),/^A gentle answer turns away wrath/);
        assert.match(g(1),/^Anger destroys even sensible people/);
        assert.ok(mt(14).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.ok(gr(27).source_text.includes(" (6)ἐλεημοσύναις"));
        assert.ok(gr(28).source_text.includes(" (7)δεκταὶ"));
        assert.ok(gr(29).source_text.includes(" §(8)κρείσσων"));
        assert.match(g(2,16),/An eye that sees good things gladdens the heart/);
        assert.match(g(4,16),/^The fear of God is discipline and wisdom/);
        for(const n of [3,18,31,32]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ/);
    }

    if (idIndex.has("mt/wlc/Prov/16/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/16/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/16/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=33;n++) {
            const refs=n<=9?[1,5,6,7,8,9]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.deepEqual(findMappingForMT(mt(9).id).mt,Array.from({length:9},(_,i)=>mt(i+1).id));
        assert.match(m(1),/the answer of the tongue/);
        assert.match(g(1),/his steps may be set straight by God/);
        assert.match(m(6),/iniquity is atoned for/);
        assert.match(g(6),/Every proud-hearted person is unclean/);
        assert.match(m(15),/the light of a king’s face/);
        assert.match(g(15),/a son of a king/);
        assert.match(m(25),/its end is ways of death/);
        assert.match(g(25),/the depths of Hades/);
        for(const n of [19,27]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        for(const n of [4,28]) assert.doesNotMatch(mt(n).source_text,/BHQ|without a superscript/);
        assert.match(m(33),/lot is cast into the lap/);
        assert.match(g(33),/all the just things come from the Lord/);
    }

    if (idIndex.has("mt/wlc/Prov/17/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/17/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/17/"+n);
        const m=n=>mt(n).layers.direct.text,g=n=>gr(n).layers.direct.text;
        for(let n=1;n<=28;n++) {
            const refs=n===6?[6,"6a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.ok(gr("6a").source_text.startsWith("aτοῦ"));
        assert.ok(gr(16).source_text.includes(" (19)ὃς"));
        assert.ok(gr(16).source_text.includes(" (20)ὁ"));
        assert.match(m(8),/bribe is a stone of favor/);
        assert.match(g(8),/^Discipline is a reward/);
        assert.match(m(17),/A friend loves at every time/);
        assert.match(g(17),/Let a friend be yours at every time/);
        assert.match(m(28),/a fool who keeps silent is considered wise/);
        for (const n of [13,27]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
    }

    if (idIndex.has("mt/wlc/Prov/18/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/18/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/18/"+n);
        for(let n=1;n<=24;n++) {
            const refs=n===22?[22,"22a"]:n<23?[n]:[];
            const map=findMappingForMT(mt(n).id);
            assert.deepEqual(map.lxx,refs.map(ref=>gr(ref).id));
            if(n>=23) assert.equal(map.relation,"unmatched");
        }
        for(const n of [17,19]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(10).layers.direct.text,/name of Yahweh is a tower of strength/);
        assert.match(gr(10).layers.direct.text,/name of the Lord is from greatness of strength/);
        assert.match(mt(19).layers.direct.text,/An offended brother/);
        assert.match(gr(19).layers.direct.text,/A brother helped by a brother/);
        assert.match(gr("22a").layers.direct.text,/casts out a good wife/);
    }

    if (idIndex.has("mt/wlc/Prov/19/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/19/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/19/"+n);
        for(let n=1;n<=29;n++) {
            const refs=n<3?[]:n===3?["lxx/swete/Prov/18/23"]:[gr(n-3).id];
            const map=findMappingForMT(mt(n).id);
            assert.deepEqual(map.lxx,refs);
            if(n<3) assert.equal(map.relation,"unmatched");
        }
        for(const n of [7,16,19]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        for(const n of [4,11,27]) assert.doesNotMatch(mt(n).source_text,/BHS|BHQ/);
        assert.match(mt(3).layers.direct.text,/his heart rages against Yahweh/);
        const damaged=gr(6);
        assert.equal(damaged.source_text,"μάρτυς ψευδὴς οὐκ ἀτιμώρητος ἔσται, ͎܎ҏďĎ̠εἰμι ἢ δράκων, ὅτι κατέταξας ἐπʼ ἐμέ φυλ");
        assert.equal(damaged.source_tokens.filter(x=>x.kind==="word").length,5);
        assert.deepEqual(damaged.source_tokens.at(-1).components,[]);
        assert.equal(damaged.layers.direct.text,"A false witness will not go unpunished.");
        assert.match(mt(16).layers.direct.text,/will be put to death/);
        assert.match(gr(13).layers.direct.text,/will perish/);
    }

    if (idIndex.has("mt/wlc/Prov/20/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/20/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/20/"+n);
        const refs=[1,2,3,4,5,6,7,8,9,13,14,15,16,0,0,0,0,0,0,10,11,12,17,18,19,20,21,22,23,24];
        for(let n=1;n<=30;n++) {
            const map=findMappingForMT(mt(n).id), ref=refs[n-1];
            assert.deepEqual(map.lxx,ref?[gr(ref).id]:[]);
            if(!ref) assert.equal(map.relation,"unmatched");
        }
        for(const n of [4,16,20,21,30]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.ok(gr(2).source_text.includes("βασλέως"));
        assert.match(mt(13).layers.direct.text,/Do not love sleep/);
        assert.match(gr(16).layers.direct.text,/Do not love slandering/);
        assert.match(mt(29).layers.direct.text,/their strength/);
        assert.match(gr(23).layers.direct.text,/Wisdom is an adornment for young men/);
    }

    if (idIndex.has("mt/wlc/Prov/21/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/21/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/21/"+n);
        for(let n=1;n<=31;n++) {
            const map=findMappingForMT(mt(n).id);
            assert.deepEqual(map.lxx,n===5?[]:[gr(n).id]);
            if(n===5) assert.equal(map.relation,"unmatched");
        }
        assert.equal(mt(19).readings.filter(x=>x.display==="ketiv"&&x.qere).length,1);
        assert.equal(mt(29).readings.filter(x=>x.display==="ketiv"&&x.qere).length,2);
        assert.match(mt(29).layers.direct.text,/makes firm his ways/);
        assert.match(gr(29).layers.direct.text,/understands his ways/);
        assert.match(mt(30).layers.direct.text,/counsel against Yahweh/);
        assert.match(gr(30).layers.direct.text,/counsel for the ungodly one/);
        assert.match(mt(31).layers.direct.text,/deliverance belongs to Yahweh/);
        assert.match(gr(31).layers.direct.text,/help comes from the Lord/);
    }

    if (idIndex.has("mt/wlc/Prov/22/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/22/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/22/"+n);
        for(let n=1;n<=29;n++) {
            const refs=n===6?[]:[n===27?26:n===29?28:n,...([8,9,14].includes(n)?[n+"a"]:[])];
            const map=findMappingForMT(mt(n).id);
            assert.deepEqual(map.lxx,refs.map(ref=>gr(ref).id));
            if(n>=26) assert.equal(map.mt.length,2);
            if(n===6) assert.equal(map.relation,"unmatched");
        }
        for(const n of [3,8,11,14,20,25]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(6).layers.direct.text,/Train a youth according to his way/);
        assert.match(gr("8a").layers.direct.text,/God blesses a cheerful man and a giver/);
        assert.ok(gr("9a").source_text.startsWith("aνίκην"));
        assert.ok(gr("14a").source_text.startsWith("aεἰσὶν"));
        assert.ok(gr(17).source_text.includes(" § C §τὴν"));
        assert.match(gr(25).layers.direct.text,/for your…$/);
    }

    if (idIndex.has("mt/wlc/Prov/23/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/23/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/23/"+n);
        for(let n=1;n<=35;n++) {
            const map=findMappingForMT(mt(n).id);
            assert.deepEqual(map.lxx,n===23?[]:[gr(n).id]);
            if(n===23) assert.equal(map.relation,"unmatched");
        }
        for(const [n,count] of [[5,2],[6,1],[24,4],[26,1],[29,1],[31,1]]) {
            assert.equal(mt(n).readings.filter(x=>x.display==="ketiv"&&x.qere).length,count);
        }
        assert.ok(gr(3).source_text.includes(" ³μὴ"));
        assert.ok(gr(30).source_text.includes("ἐο οἴνοις"));
        assert.match(mt(14).layers.direct.text,/from Sheol/);
        assert.match(gr(14).layers.direct.text,/from death/);
        assert.match(mt(34).layers.direct.text,/top of a mast/);
        assert.match(gr(34).layers.direct.text,/helmsman in a great swell/);
    }

    if (idIndex.has("mt/wlc/Prov/24/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/24/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/24/"+n);
        for(let n=1;n<=34;n++) {
            const refs=n===22?[22,"22a","22b","22c","22d","22e"]:[n<23?n:n+15];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        for(const n of [1,17]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        for(const [letter,first] of [["a","λόγον"],["b","μηδὲν"],["c","μάχαιρα"],["d","ἐὰν"],["e","καὶ"]]) {
            const v=gr("22"+letter);
            assert.ok(v.source_text.startsWith(letter+first));
            assert.equal(v.source_tokens[0].kind,"punctuation");
        }
        assert.match(mt(17).layers.direct.text,/fall of your enemies/);
        assert.match(gr(17).layers.direct.text,/your enemy falls/);
        assert.match(mt(34).layers.direct.text,/like an armed man/);
        assert.match(gr(49).layers.direct.text,/like a good runner/);
    }

    if (idIndex.has("mt/wlc/Prov/25/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/25/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/25/"+n);
        for(let n=1;n<=28;n++) {
            const refs=n===10?[10,"10a"]:n===20?[20,"29a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        assert.ok(mt(24).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.ok(gr(1).source_text.startsWith("Aὗται"));
        assert.ok(gr("29a").source_text.startsWith("aὥσπερ"));
        assert.equal(gr("29a").source_tokens[0].kind,"punctuation");
        assert.match(mt(11).layers.direct.text,/apples of gold in settings of silver/);
        assert.match(gr(11).layers.direct.text,/golden apple in a necklace of carnelian/);
        assert.match(mt(20).layers.direct.text,/vinegar on natron/);
        assert.match(gr(20).layers.direct.text,/vinegar is harmful to a wound/);
    }

    if (idIndex.has("mt/wlc/Prov/26/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/26/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/26/"+n);
        for(let n=1;n<=28;n++) {
            const refs=n===11?[11,"11a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        for(const n of [2,21,24]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(4).layers.direct.text,/^Do not answer a fool/);
        assert.match(mt(5).layers.direct.text,/^Answer a fool/);
        assert.match(gr(4).layers.direct.text,/^Do not answer a fool/);
        assert.match(gr(5).layers.direct.text,/^But answer a fool/);
        assert.match(gr("11a").layers.direct.text,/shame bringing on sin/);
        assert.match(mt(17).layers.direct.text,/the ears of a dog/);
        assert.match(gr(17).layers.direct.text,/the tail of a dog/);
    }

    if (idIndex.has("mt/wlc/Prov/27/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/27/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/27/"+n);
        for(let n=1;n<=27;n++) {
            const refs=[20,21].includes(n)?[n,n+"a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        for(const n of [10,15,20,24]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.ok(gr("20a").source_text.startsWith("aβδέλυγμα"));
        assert.ok(gr("21a").source_text.startsWith("aκαρδία"));
        assert.ok(gr(26).source_text.includes(" 26ἵνα"));
        assert.match(mt(17).layers.direct.text,/Iron is sharpened by iron/);
        assert.match(gr(17).layers.direct.text,/Iron sharpens iron/);
        assert.match(mt(19).layers.direct.text,/in water the face answers to the face/);
        assert.match(gr(19).layers.direct.text,/faces are unlike other faces/);
    }

    if (idIndex.has("mt/wlc/Prov/28/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/28/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/28/"+n);
        for(let n=1;n<=28;n++) {
            const refs=n===17?[17,"17a"]:[n];
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,refs.map(ref=>gr(ref).id));
        }
        for(const n of [8,16]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.ok(gr(8).source_text.includes("μῶνπλεονασ"));
        assert.ok(gr(23).source_text.includes("ἱδοὺς"));
        assert.ok(gr("17a").source_text.startsWith("aπαίδευε"));
        assert.match(mt(13).layers.direct.text,/confesses and forsakes them will receive mercy/);
        assert.match(gr(13).layers.direct.text,/recounts reproofs will be loved/);
    }

    if (idIndex.has("mt/wlc/Prov/29/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/29/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/29/"+n);
        for(let n=1;n<=27;n++) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(18).layers.direct.text,/Without vision, a people casts off restraint/);
        assert.match(gr(18).layers.direct.text,/No interpreter will arise for a lawless nation/);
        assert.ok(gr(20).source_text.includes("ἴβῃς"));
        assert.match(gr(24).layers.direct.text,/do not report…$/);
        assert.match(gr(25).layers.direct.text,/will rejoice.*will be saved/);
    }


    if (idIndex.has("mt/wlc/Prov/30/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/30/"+n);
        const gr=n=>idIndex.get("lxx/swete/Prov/24/"+n);
        for(let n=1;n<=33;n++) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n+(n<=14?23:35)).id]);
        }
        for(const n of [10,18]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(1).layers.direct.text,/Agur, son of Jakeh/);
        assert.match(mt(3).layers.direct.text,/not learned wisdom/);
        assert.match(gr(26).layers.direct.text,/God has taught me wisdom/);
        assert.match(mt(15).layers.direct.text,/the leech has two daughters/i);
        assert.match(gr(50).layers.direct.text,/the leech had three daughters/i);
        assert.match(mt(19).layers.direct.text,/a man with a young woman/);
        assert.match(gr(54).layers.direct.text,/a man in youth/);
    }


    if (idIndex.has("mt/wlc/Prov/31/1")) {
        const mt=n=>idIndex.get("mt/wlc/Prov/31/"+n);
        const gr=(chapter,n)=>idIndex.get("lxx/swete/Prov/"+chapter+"/"+n);
        for(let n=1;n<=31;n++) {
            const grec=n<=9?gr(24,68+n):gr(29,n===25?44:n===26?43:n+18);
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[grec.id]);
        }
        for(const n of [4,16,18]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        const oracle=gr(24,69);
        assert.deepEqual(oracle.source_tokens.find(x=>x.surface==="θεοῦβασιλέως").components.map(x=>x.surface),["θεοῦ","βασιλέως"]);
        assert.ok(gr(29,31).source_text.includes("εδχρηστον"));
        assert.ok(gr(29,46).source_text.includes(" ⁴⁶ἀνέστησεν"));
        assert.ok(gr(29,48).source_text.startsWith("§⁴⁸ψευδεῖς"));
        assert.match(mt(1).layers.direct.text,/King Lemuel/);
        assert.match(oracle.layers.direct.text,/God the king/);
        const parse=(v,s)=>v.source_tokens.flatMap(t=>t.components).find(c=>c.surface===s);
        assert.equal(parse(oracle,"ἐμοὶ").morphology,"A-NPM");
        assert.equal(parse(gr(24,70),"ῥήσεις").lemma_id,"pilot-grc:ῥῆσις");
        assert.match(gr(24,70).layers.direct.text,/The sayings of God/);
        assert.equal(parse(gr(24,73),"κρῖναι").morphology,"V-AAN");
        assert.equal(parse(gr(29,45),"οἴκων").lemma_id,"pilot-grc:οἶκος");
        assert.match(mt(25).layers.direct.text,/she laughs at the day to come/);
        assert.match(gr(29,44).layers.direct.text,/she rejoiced in the last days/);
        assert.match(mt(31).layers.direct.text,/fruit of her hands/);
        assert.match(gr(29,49).layers.direct.text,/fruits of her lips/);
    }


    if (idIndex.has("mt/wlc/Eccl/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/1/"+n);
        const span=findMappingForMT(mt(16).id);
        assert.deepEqual(span.mt,[mt(16).id,mt(17).id]);
        assert.deepEqual(span.lxx,[gr(16).id,gr(17).id]);
        assert.equal(span.relation,"span");
        assert.match(mt(2).layers.direct.text,/Vapor of vapors/);
        assert.match(gr(2).layers.direct.text,/Futility of futilities/);
        assert.doesNotMatch(mt(1).layers.direct.text,/Israel/);
        assert.match(gr(1).layers.direct.text,/king of Israel in Jerusalem/);
        assert.match(gr(17).layers.direct.text,/^And my heart saw much wisdom and knowledge/);
        assert.match(mt(18).layers.direct.text,/there is much vexation/);
        assert.match(gr(18).layers.direct.text,/there is abundance of knowledge/);
        assert.equal(gr(1).source_artifact.license,"CC0 1.0");
    }


    if (idIndex.has("mt/wlc/Eccl/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/2/"+n);
        for(let n=1;n<=26;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(8).layers.direct.text,/a concubine and concubines/);
        assert.match(gr(8).layers.direct.text,/a male cupbearer and female wine-pourers/);
        assert.match(mt(12).layers.direct.text,/after the king/);
        assert.match(gr(12).layers.direct.text,/after the counsel/);
        assert.ok(gr(13).source_tokens.some(t=>t.surface==="ἀφροσύνην"));
        assert.match(mt(22).layers.direct.text,/^For what comes to a person.*\?$/);
        assert.match(gr(22).layers.direct.text,/^For it comes to be in the person.*\.$/);
        assert.match(mt(25).layers.direct.text,/who will hasten apart from me/);
        assert.match(gr(25).layers.direct.text,/who will drink apart from him/);
    }


    if (idIndex.has("mt/wlc/Eccl/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/3/"+n);
        for(let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(5).source_tokens.some(t=>t.surface==="περιλήμψεως"));
        assert.match(mt(11).layers.direct.text,/put eternity in their hearts/);
        assert.match(gr(11).layers.direct.text,/put the whole age in their hearts/);
        assert.match(mt(15).layers.direct.text,/seek what is pursued/);
        assert.match(gr(15).layers.direct.text,/seek the pursued one/);
        assert.match(mt(16).layers.direct.text,/wickedness.*wickedness/);
        assert.match(gr(16).layers.direct.text,/godless one.*devout one/);
        assert.match(gr(21).layers.direct.text,/whether it goes upward.*whether it goes downward/);
        assert.doesNotMatch(mt(21).layers.direct.text,/whether/);
    }


    if (idIndex.has("mt/wlc/Eccl/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/4/"+n);
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for(const n of [8,17]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(8).layers.direct.text,/his eyes are not sated/);
        assert.match(gr(8).layers.direct.text,/his eye is not filled/);
        assert.match(mt(12).layers.direct.text,/one person overpowers him/);
        assert.match(gr(12).layers.direct.text,/the one is overpowered/);
        assert.match(mt(17).layers.direct.text,/^Guard your feet/);
        assert.match(gr(17).layers.direct.text,/^Guard your foot.*your sacrifice/);
    }


    if (idIndex.has("mt/wlc/Eccl/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/5/"+n);
        for(let n=1;n<=19;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for(const n of [8,10,17]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(1).layers.direct.text,/^Do not be hasty with your mouth/);
        assert.match(mt(5).layers.direct.text,/before the messenger/);
        assert.match(gr(5).layers.direct.text,/lest God become angry/);
        assert.match(mt(8).layers.direct.text,/a king is served by a field/);
        assert.match(gr(8).layers.direct.text,/a king of the cultivated field/);
        assert.match(mt(16).layers.direct.text,/he eats in the darkness/);
        assert.match(gr(16).layers.direct.text,/in darkness and in mourning/);
        assert.match(gr(19).layers.direct.text,/remember other things during the days/);
    }


    if (idIndex.has("mt/wlc/Eccl/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/6/"+n);
        const gr=(c,n)=>idIndex.get("lxx/swete/Eccl/"+c+"/"+n);
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(6,n).id]);
        const span=findMappingForMT(mt(11).id);
        assert.deepEqual(span.mt,[mt(11).id,mt(12).id]);
        assert.deepEqual(span.lxx,[gr(6,11).id,gr(7,1).id]);
        assert.equal(span.relation,"span");
        assert.ok(mt(10).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(6).layers.direct.text,/a thousand years twice/);
        assert.match(gr(6,6).layers.direct.text,/courses of a thousand years/);
        assert.match(mt(8).layers.direct.text,/For what advantage/);
        assert.match(gr(6,8).layers.direct.text,/For there is an advantage/);
        assert.match(gr(7,1).layers.direct.text,/^What advantage is there for a person/);
    }


    if (idIndex.has("mt/wlc/Eccl/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/7/"+n);
        for(let n=1;n<=29;n++) {
            if(n===23||n===24) continue;
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n+1).id]);
        }
        const span=findMappingForMT(mt(23).id);
        assert.deepEqual(span.mt,[mt(23).id,mt(24).id]);
        assert.deepEqual(span.lxx,[gr(24).id,gr(25).id]);
        assert.equal(span.relation,"span");
        assert.ok(mt(22).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(7).layers.direct.text,/a gift destroys the heart/);
        assert.match(gr(8).layers.direct.text,/destroys his heart of nobility/);
        assert.match(gr(30).layers.direct.text,/Who knows wise people/);
    }


    if (idIndex.has("mt/wlc/Eccl/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/8/"+n);
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Who is like the wise one.*hardness of his face is changed/);
        assert.match(gr(1).layers.direct.text,/^The wisdom of a person.*the brazen-faced one will be hated/);
        assert.match(mt(6).layers.direct.text,/the trouble of the person/);
        assert.match(gr(6).layers.direct.text,/the knowledge of the person/);
        assert.match(mt(10).layers.direct.text,/they were forgotten in the city/);
        assert.match(gr(10).layers.direct.text,/they were praised in the city/);
        assert.match(gr(17).layers.direct.text,/For I put all this into my heart/);
    }

    if (idIndex.has("mt/wlc/Eccl/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/9/"+n);
        for(let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(mt(4).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.doesNotMatch(mt(2).layers.direct.text,/to the evil/);
        assert.match(gr(2).layers.direct.text,/to the good and to the evil/);
        assert.match(mt(10).layers.direct.text,/Sheol, where you are going/);
        assert.match(gr(10).layers.direct.text,/Hades, where you go/);
        assert.match(mt(12).layers.direct.text,/an evil net/);
        assert.match(gr(12).layers.direct.text,/a good net/);
        for (const v of [mt(15),gr(15)]) assert.match(v.layers.direct.text,/a wise poor man/);
    }

    if (idIndex.has("mt/wlc/Eccl/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/10/"+n);
        for(let n=1;n<=20;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for(const n of [3,10,20]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(1).layers.direct.text,/A little folly is weightier than wisdom/);
        assert.match(gr(1).layers.direct.text,/The saying of wisdom is more precious than the glory of great folly/);
        assert.match(mt(10).layers.direct.text,/wisdom has the advantage/);
        assert.match(gr(10).layers.direct.text,/wisdom is no advantage/);
        assert.match(mt(16).layers.direct.text,/Woe to you, land/);
        assert.match(gr(16).layers.direct.text,/Woe to you, city/);
        assert.match(gr(19).layers.direct.text,/wine and oil/);
    }

    if (idIndex.has("mt/wlc/Eccl/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/11/"+n);
        for(let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(2).source_text,/ηʹ/);
        assert.match(gr(2).layers.direct.text,/even to eight/);
        assert.match(mt(9).layers.direct.text,/in the sights of your eyes/);
        assert.match(gr(9).layers.direct.text,/walk blameless in paths, and not by what your eyes see/);
        assert.match(mt(10).layers.direct.text,/the dawn of life are vapor/);
        assert.match(gr(10).layers.direct.text,/folly are futility/);
    }

    if (idIndex.has("mt/wlc/Eccl/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Eccl/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Eccl/12/"+n);
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(mt(6).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(5).layers.direct.text,/the grasshopper drags itself/);
        assert.match(gr(5).layers.direct.text,/the grasshopper may grow fat/);
        assert.match(mt(6).layers.direct.text,/the cord of silver is removed/);
        assert.match(gr(6).layers.direct.text,/the cord of silver is overturned/);
        for (const v of [mt(7), gr(7)]) assert.match(v.layers.direct.text,/the dust returns to the earth.*the spirit returns to God/);
        assert.match(mt(13).layers.direct.text,/everything has been heard/);
        assert.match(gr(13).layers.direct.text,/hear the whole/);
    }

    if (idIndex.has("mt/wlc/Song/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/1/"+n);
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(2).layers.direct.text,/expressions of love/);
        assert.match(gr(2).layers.direct.text,/your breasts/);
        assert.match(gr(3).source_text,/^§³καὶ.* 3 ἀρώματα/u);
        assert.equal(gr(3).source_tokens.filter(w=>w.kind==="word").some(w=>/3|³/.test(w.surface)),false);
        assert.match(mt(5).layers.direct.text,/daughters of Jerusalem/);
        assert.match(gr(5).layers.direct.text,/daughters of Israel/);
        assert.equal(gr(14).layers.direct.text,"In the vineyards of En-gedi.");
        assert.match(mt(14).layers.direct.text,/cluster of henna/);
        assert.ok(mt(17).readings.some(x=>x.display==="ketiv"&&x.qere));
    }

    if (idIndex.has("mt/wlc/Song/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/2/"+n);
        for(let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/flower of Sharon/);
        assert.match(gr(1).layers.direct.text,/flower of the plain/);
        assert.match(mt(5).layers.direct.text,/raisin cakes.*sick with love/);
        assert.match(gr(5).layers.direct.text,/perfumed oils.*wounded with love/);
        assert.match(mt(7).layers.direct.text,/gazelles.*hinds of the field/);
        assert.match(gr(7).layers.direct.text,/powers.*strengths of the field/);
        assert.match(gr(9).layers.direct.text,/mountains of Bethel/);
        for(const n of [11,13]) assert.ok(mt(n).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(12).layers.direct.text,/time of singing/);
        assert.match(gr(12).layers.direct.text,/season of pruning/);
    }

    if (idIndex.has("mt/wlc/Song/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/3/"+n);
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(mt(1).layers.direct.text,/I called him/);
        assert.match(gr(1).layers.direct.text,/I called him, but he did not answer me/);
        assert.match(mt(10).layers.direct.text,/inlaid with love/);
        assert.match(gr(10).layers.direct.text,/stone paving/);
        assert.match(mt(11).layers.direct.text,/daughters of Zion/);
        assert.doesNotMatch(gr(11).layers.direct.text,/daughters of Zion/);
    }

    if (idIndex.has("mt/wlc/Song/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/4/"+n);
        for(let n=1;n<=16;n++) {
            const map=findMappingForMT(mt(n).id);
            if(n===7||n===8) {
                assert.equal(map.relation,"span");
                assert.deepEqual(map.mt,[mt(7).id,mt(8).id]);
                assert.deepEqual(map.lxx,[gr(7).id]);
            } else assert.deepEqual(map.lxx,[gr(n).id]);
        }
        assert.equal(gr(8),undefined);
        assert.match(gr(7).source_text,/ 8 δεῦρο ἀπὸ Λιβάνου/u);
        assert.ok(!gr(7).source_tokens.some(w=>w.kind==="word"&&w.surface==="8"));
        assert.match(gr(7).layers.direct.text,/from Lebanon.*beginning of faith.*mountains of leopards/);
        assert.match(mt(8).layers.direct.text,/summit of Amana/);
        assert.ok(mt(9).readings.some(x=>x.display==="ketiv"&&x.qere));
        assert.match(mt(12).layers.direct.text,/a locked spring/);
        assert.match(gr(12).layers.direct.text,/a shut garden, a shut garden/);
        assert.match(mt(16).layers.direct.text,/let its spices flow.*Let my beloved come/);
        assert.doesNotMatch(gr(16).layers.direct.text,/beloved/);
    }

    if (idIndex.has("mt/wlc/Song/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/5/"+n);
        for(let n=1;n<=16;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        if(gr(17)) assert.ok(idIndex.has("mt/wlc/Song/6/1"));
        assert.match(mt(1).layers.direct.text,/^I came to my garden.*honeycomb/);
        assert.match(gr(1).layers.direct.text,/^Let my beloved come down.*I entered the garden.*my bread/);
        assert.match(gr(1).source_text,/\(¹\)Εἰοῆλθον/u);
        assert.ok(!gr(1).source_tokens.some(w=>w.kind==="word"&&w.surface.includes("¹")));
        assert.match(mt(8).layers.direct.text,/sick with love/);
        assert.match(gr(8).layers.direct.text,/strengths of the field.*wounded with love/);
        assert.match(mt(11).layers.direct.text,/locks are curls/);
        assert.match(gr(11).layers.direct.text,/locks are fir trees/);
        assert.match(gr(12).source_text,/^Ζφθαλμοὶ/u);
    }

    if (idIndex.has("mt/wlc/Song/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/6/"+n);
        const gr=n=>verses.find(v=>v.id===(n===1?"lxx/swete/Song/5/17":"lxx/swete/Song/6/"+(n-1)));
        for(let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(2).layers.direct.text,/My beloved.*beds of balsam/);
        assert.match(gr(2).layers.direct.text,/My brother.*bowls of spice/);
        assert.match(mt(4).layers.direct.text,/like Tirzah/);
        assert.match(gr(4).layers.direct.text,/like delight/);
        assert.doesNotMatch(mt(6).layers.direct.text,/scarlet cord/);
        assert.match(gr(6).layers.direct.text,/scarlet cord/);
        assert.doesNotMatch(mt(11).layers.direct.text,/my breasts/);
        assert.match(gr(11).layers.direct.text,/There I will give my breasts to you/);
        assert.match(mt(12).layers.direct.text,/my noble people/);
        assert.match(gr(12).layers.direct.text,/Amminadab/);
    }

    if (idIndex.has("mt/wlc/Song/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/7/"+n);
        const tail=idIndex.get("lxx/swete/Song/6/12");
        const span=findMappingForMT(mt(1).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(1).id,mt(2).id]);
        assert.deepEqual(span.lxx,[tail.id,gr(1).id]);
        for(let n=3;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n-1).id]);
        assert.equal((tail.source_text.match(/ἐπίστρεφε/giu)||[]).length,4);
        assert.match(tail.source_text,/ἐπίστρεφε, ἐπίστρεφε, καὶ ὀψόμεθα ἐν σοί/u);
        assert.match(gr(1).source_text,/ \(2\) Ὡραιώθησαν/u);
        assert.ok(!gr(1).source_tokens.some(w=>w.kind==="word"&&w.surface.includes("2")));
        assert.match(gr(1).layers.direct.text,/Shulammite.*beautiful in sandals, daughter of Nadab/);
        assert.match(mt(2).layers.direct.text,/daughter of a noble one/);
        assert.match(mt(10).layers.direct.text,/lips of sleepers/);
        assert.match(gr(9).layers.direct.text,/my lips and teeth/);
        assert.match(mt(11).layers.direct.text,/his desire/);
        assert.match(gr(10).layers.direct.text,/his turning/);
    }

    if (idIndex.has("mt/wlc/Song/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Song/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Song/8/"+n);
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(2).layers.direct.text,/my pomegranate/);
        assert.doesNotMatch(gr(2).layers.direct.text,/pomegranates?/);
        assert.match(gr(3).layers.direct.text,/juice of your pomegranates/);
        assert.match(gr(5).source_text,/^Tίς/u);
        assert.match(mt(6).layers.direct.text,/a flame of Yah/);
        assert.match(gr(6).layers.direct.text,/wings of fire/);
        assert.doesNotMatch(gr(6).layers.direct.text,/Yah/);
        assert.match(mt(10).layers.direct.text,/in his eyes/);
        assert.match(gr(10).layers.direct.text,/in their eyes/);
    }


    if (idIndex.has("mt/wlc/Isa/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/1/"+n);
        for (let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(1).source_text,/^OPAΣΙΣ/u);
        assert.match(gr(1).layers.direct.text,/son of Amoz.*which he saw/);
        assert.match(mt(2).layers.direct.text,/I raised children/);
        assert.match(gr(2).layers.direct.text,/I begot sons/);
        assert.match(gr(13).layers.direct.text,/If you bring fine flour, it is in vain/);
        assert.match(mt(18).layers.direct.text,/they will become white like snow.*they will be like wool/);
        const line=gr(18);
        const white=line.source_tokens.flatMap(token=>token.components).filter(c=>c.surface==="λευκανῶ");
        const english=line.layers.direct.tokens.filter(token=>token.surface==="whiten");
        const supplied=line.layers.direct.tokens.filter(token=>token.surface==="them");
        assert.equal(white.length,2);
        assert.equal(english.length,2);
        assert.equal(supplied.length,2);
        for (let i=0;i<2;i++) {
            const active=highlight(line,english[i].id);
            assert.ok(active.has(white[i].id));
            assert.ok(!active.has(white[1-i].id));
            const unlinked=highlight(line,supplied[i].id);
            assert.ok(!white.some(({id})=>unlinked.has(id)));
        }
        assert.match(mt(22).layers.direct.text,/wine is diluted/);
        assert.match(gr(22).layers.direct.text,/dealers mix the wine/);
        assert.match(mt(29).layers.direct.text,/oaks/);
        assert.match(gr(29).layers.direct.text,/idols/);
    }


    if (idIndex.has("mt/wlc/Isa/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/2/"+n);
        for (let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const tail=findMappingForMT(mt(22).id);
        assert.equal(tail.relation,"unmatched");
        assert.deepEqual(tail.lxx,[]);
        assert.equal(gr(22),undefined);
        assert.match(gr(1).source_text,/καὶ περὶ Ἰερουσαλήμ/u);
        assert.match(gr(1).layers.direct.text,/and concerning Jerusalem/);
        assert.equal(gr(3).source_tokens.filter(w=>w.surface==="ἔθνη").length,1);
        assert.match(mt(4).layers.direct.text,/swords into plowshares.*spears into pruning hooks/);
        assert.match(gr(4).layers.direct.text,/swords into plows.*spears into sickles/);
        const swords=gr(4).source_tokens.flatMap(w=>w.components).find(c=>c.surface==="μαχαίρας");
        const sword=gr(4).source_tokens.flatMap(w=>w.components).find(c=>c.surface==="μάχαιραν");
        const words=gr(4).layers.direct.tokens.filter(w=>/^(swords|sword)$/.test(w.surface));
        assert.equal(words.length,2);
        assert.ok(highlight(gr(4),words[0].id).has(swords.id));
        assert.ok(!highlight(gr(4),words[0].id).has(sword.id));
        assert.ok(highlight(gr(4),words[1].id).has(sword.id));
        assert.ok(!highlight(gr(4),words[1].id).has(swords.id));
        assert.match(gr(9).layers.direct.text,/I will never forgive/);
        assert.match(mt(9).layers.direct.text,/do not forgive/);
        assert.match(mt(16).layers.direct.text,/ships of Tarshish/);
        assert.doesNotMatch(gr(16).layers.direct.text,/Tarshish/);
        assert.match(mt(22).layers.direct.text,/breath is in his nostrils/);
    }


    if (idIndex.has("mt/wlc/Isa/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/3/"+n);
        for (let n=1;n<=26;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(6).layers.direct.text,/this ruin.*under your hand/);
        assert.match(gr(6).layers.direct.text,/my food be under you/);
        assert.match(mt(10).layers.direct.text,/say of the righteous/i);
        assert.match(gr(10).layers.direct.text,/bind the righteous/);
        const variants=mt(16).readings;
        assert.ok(variants.some(r=>r.ketiv.upstream_id==="23MVx"&&r.qere.upstream_id==="234dp"));
        assert.match(gr(16).source_text,/νεύμασιυ/u);
        assert.match(gr(17).source_text,/μρχούσας/u);
        assert.equal(gr(18).source_tokens.filter(w=>w.surface==="μηνίσκους").length,1);
        assert.match(mt(21).layers.direct.text,/nose rings/);
        assert.match(gr(21).layers.direct.text,/purple-bordered garments/);
        const line=gr(25);
        const swords=line.source_tokens.flatMap(w=>w.components).filter(c=>c.surface==="μαχαίρᾳ");
        const words=line.layers.direct.tokens.filter(w=>w.surface==="sword");
        assert.equal(swords.length,2);
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const active=highlight(line,word.id);
            assert.ok(active.has(swords[i].id));
            assert.ok(!active.has(swords[1-i].id));
        }
    }


    if (idIndex.has("mt/wlc/Isa/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/4/"+n);
        for (let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/on that day/);
        assert.doesNotMatch(gr(1).layers.direct.text,/on that day/);
        assert.match(mt(2).layers.direct.text,/branch of Yahweh/);
        assert.match(gr(2).layers.direct.text,/God will shine forth/);
        assert.doesNotMatch(mt(4).layers.direct.text,/sons and daughters/);
        assert.match(gr(4).layers.direct.text,/sons and daughters of Zion/);
        assert.match(mt(5).layers.direct.text,/Yahweh will create.*canopy/);
        assert.match(gr(5).layers.direct.text,/cloud will overshadow/);
        assert.match(mt(6).layers.direct.text,/booth for shade.*downpour/);
        assert.match(gr(6).layers.direct.text,/shade from heat.*harshness/);
    }


    if (idIndex.has("mt/wlc/Isa/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/5/"+n);
        for (let n=1;n<=30;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const n of [2,4]) {
            assert.match(mt(n).layers.direct.text,/bad grapes/);
            assert.match(gr(n).layers.direct.text,/thorns/);
        }
        assert.match(mt(7).layers.direct.text,/justice.*bloodshed/);
        assert.match(gr(7).layers.direct.text,/justice.*lawlessness/);
        assert.match(gr(5).source_text,/ἔστιι/u);
        assert.equal(gr(11).source_tokens.filter(w=>w.surface==="σίκερα").length,1);
        assert.equal(gr(25).source_tokens.filter(w=>w.surface==="ἐπάταξεν").length,1);
        assert.ok(mt(29).readings.some(r=>r.ketiv.upstream_id==="23yrZ"&&r.qere.upstream_id==="23cpd"));
        const row=gr(20);
        const dark=row.source_tokens.flatMap(w=>w.components).filter(c=>c.surface==="σκότος");
        const words=row.layers.direct.tokens.filter(w=>w.surface==="darkness");
        assert.equal(dark.length,2);
        assert.equal(words.length,2);
        for (let i=0;i<2;i++) {
            const active=highlight(row,words[i].id);
            assert.ok(active.has(dark[i].id));
            assert.ok(!active.has(dark[1-i].id));
        }
    }


    if (idIndex.has("mt/wlc/Isa/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/6/"+n);
        for (let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/robe hems filled the temple/);
        assert.match(gr(1).layers.direct.text,/house was full of his glory/);
        for (const [row,form] of [[mt(3),"קדוש"],[gr(3),"αγιος"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const source=row.source_tokens.flatMap(w=>w.components).filter(c=>norm(c.surface)===form);
            const words=row.layers.direct.tokens.filter(w=>w.surface.toLowerCase()==="holy");
            assert.equal(source.length,3);
            assert.equal(words.length,3);
            for (let i=0;i<3;i++) {
                const active=highlight(row,words[i].id);
                assert.ok(active.has(source[i].id));
                for (const j of [0,1,2].filter(j=>j!==i)) assert.ok(!active.has(source[j].id));
            }
        }
        assert.match(mt(8).layers.direct.text,/go for us/);
        assert.match(gr(8).layers.direct.text,/go to this people/);
        const g=gr(10);
        assert.match(g.source_text,/τοῖς\/ ὠσὶν/u);
        assert.equal(g.source_tokens.filter(w=>w.kind==="word"&&w.surface==="ὠσὶν").length,2);
        assert.ok(!g.source_tokens.some(w=>w.kind==="word"&&w.surface.includes("/")));
        assert.match(g.layers.direct.text,/I will heal them/);
        assert.match(mt(13).layers.direct.text,/holy seed/);
        assert.doesNotMatch(gr(13).layers.direct.text,/holy seed/);
    }


    if (idIndex.has("mt/wlc/Isa/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/7/"+n);
        for (let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(3).layers.direct.text,/Shear-jashub/);
        assert.match(gr(3).layers.direct.text,/one left behind, Jasub/);
        assert.match(mt(9).layers.direct.text,/not believe.*not stand firm/);
        assert.match(gr(9).layers.direct.text,/not believe.*not understand/);
        assert.match(mt(14).layers.direct.text,/young woman is pregnant.*she will call his name Immanuel/);
        assert.match(gr(14).layers.direct.text,/virgin will conceive.*you will call his name Immanuel/);
        for (const [row,form,english] of [[mt(14),"עלמה","woman"],[gr(14),"παρθενος","virgin"]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
            const source=row.source_tokens.flatMap(w=>w.components).find(c=>norm(c.surface)===form);
            const target=row.layers.direct.tokens.find(w=>w.surface===english);
            assert.ok(highlight(row,target.id).has(source.id));
        }
        assert.match(mt(22).layers.direct.text,/eat curds.*eat curds and honey/);
        assert.match(gr(22).layers.direct.text,/eat butter and honey/);
        assert.match(gr(23).layers.direct.text,/shekels/);
        assert.doesNotMatch(mt(23).layers.direct.text,/shekels/);
    }


    if (idIndex.has("mt/wlc/Isa/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/8/"+n);
        for (let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const tail=findMappingForMT(mt(22).id);
        assert.equal(tail.relation,"span");
        assert.deepEqual(tail.mt,[mt(22).id,mt(23).id]);
        assert.deepEqual(tail.lxx,[gr(22).id,"lxx/swete/Isa/9/1"]);
        assert.equal(gr(23),undefined);
        assert.match(gr(22).layers.direct.text,/the one who is in distress/);
        assert.match(idIndex.get("lxx/swete/Isa/9/1").layers.direct.text,/Zebulun.*Naphtali/);
        assert.match(mt(3).layers.direct.text,/Maher-shalal-hash-baz/);
        assert.match(gr(3).layers.direct.text,/Take spoil quickly.*take plunder swiftly/);
        assert.equal(gr(7).source_tokens.filter(w=>w.surface==="τεῖχος").length,1);
        assert.match(mt(12).layers.direct.text,/calls conspiracy a conspiracy/);
        assert.match(gr(12).layers.direct.text,/say: Hard.*is hard/);
        assert.match(gr(14).layers.direct.text,/if you are trusting in him/);
        assert.match(mt(16).layers.direct.text,/Bind up the testimony/);
        assert.match(gr(16).layers.direct.text,/those who seal up the law/);
    }


    if (idIndex.has("mt/wlc/Isa/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/9/"+n);
        for (const n of [1,2,3,4,5,6,7,10,11,12,15,16,17,18,19,20]) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n+1).id]);
        }
        const speech=findMappingForMT(mt(8).id);
        assert.equal(speech.relation,"span");
        assert.deepEqual(speech.mt,[mt(8).id,mt(9).id]);
        assert.deepEqual(speech.lxx,[gr(9).id]);
        const heads=findMappingForMT(mt(13).id);
        assert.equal(heads.relation,"span");
        assert.deepEqual(heads.mt,[mt(13).id,mt(14).id]);
        assert.deepEqual(heads.lxx,[gr(14).id,gr(15).id]);
        assert.equal(gr(10),undefined);
        assert.match(gr(9).source_text,/ 10 ΙΙλίνθοι/u);
        assert.ok(!gr(9).source_tokens.some(w=>w.kind==="word"&&w.surface==="10"));
        assert.match(mt(2).layers.direct.text,/not increased the joy/);
        assert.ok(mt(2).readings.some(r=>r.ketiv.upstream_id==="23qch"&&r.qere.upstream_id==="23VmY"));
        assert.ok(mt(6).readings.some(r=>r.ketiv.upstream_id==="23ssX"&&r.qere.upstream_id==="237TK"));
        assert.match(mt(5).layers.direct.text,/Wonderful Counselor, Mighty God, Father of Eternity, Prince of Peace/);
        assert.match(gr(6).layers.direct.text,/Messenger of Great Counsel.*peace upon the rulers/);
        assert.doesNotMatch(gr(6).layers.direct.text,/Mighty God/);
        assert.match(mt(7).layers.direct.text,/sent a word/);
        assert.match(gr(8).layers.direct.text,/sent death/);
    }


    if (idIndex.has("mt/wlc/Isa/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/10/"+n);
        for (let n=1;n<=34;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/decree decrees of injustice/);
        assert.match(gr(1).layers.direct.text,/write evil/);
        assert.match(mt(6).layers.direct.text,/I will send him/);
        assert.match(gr(6).layers.direct.text,/I will send my anger/);
        assert.match(mt(9).layers.direct.text,/Carchemish/);
        assert.match(gr(9).layers.direct.text,/Babylon.*Arabia/);
        assert.ok(gr(12).source_tokens.filter(w=>w.surface==="ἐπὶ").length>=3);
        assert.ok(!gr(12).source_tokens.some(w=>w.kind==="word" && /^ἐπὶτὸ/u.test(w.surface)));
        assert.ok(gr(13).source_tokens.some(w=>w.surface==="εἶπεν"));
        for (const [n,k,q] of [[6,"23e9Z","23fc3"],[13,"23H5x","23Lft"],[32,"23RAc","231AV"]]) {
            assert.ok(mt(n).readings.some(r=>r.ketiv.upstream_id===k&&r.qere.upstream_id===q));
        }
        assert.match(mt(27).layers.direct.text,/yoke will be broken because of oil/);
        assert.match(gr(27).layers.direct.text,/yoke will be destroyed from your shoulders/);
        assert.match(gr(34).source_text,/ιιαχαίρᾳ/u);
    }


    if (idIndex.has("mt/wlc/Isa/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/11/"+n);
        for (let n=1;n<=16;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/shoot.*stump of Jesse.*branch.*bear fruit/);
        assert.match(gr(1).layers.direct.text,/rod.*root of Jesse.*flower/);
        assert.match(mt(4).layers.direct.text,/rod of his mouth/);
        assert.match(gr(4).layers.direct.text,/word of his mouth/);
        assert.match(mt(6).layers.direct.text,/calf.*young lion.*fatling/);
        assert.match(gr(6).layers.direct.text,/calf.*bull.*lion/);
        assert.match(mt(14).layers.direct.text,/shoulder of the Philistines/);
        assert.match(gr(14).layers.direct.text,/ships of foreigners/);
        assert.match(mt(16).layers.direct.text,/his people who will remain from Assyria/);
        assert.match(gr(16).layers.direct.text,/my remaining people in Egypt/);
        assert.ok(gr(16).source_tokens.some(w=>w.surface==="¹6"&&w.kind==="punctuation"));
        assert.ok(!gr(16).source_tokens.some(w=>w.kind==="word"&&w.surface.includes("¹")));
    }


    if (idIndex.has("mt/wlc/Isa/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/12/"+n);
        for (let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/may your anger turn back/);
        assert.match(gr(1).layers.direct.text,/you turned away your anger.*had mercy/);
        assert.match(mt(2).layers.direct.text,/Yah Yahweh.*strength and song/);
        assert.match(gr(2).layers.direct.text,/the Lord is my glory and my praise/);
        for (const v of [mt(3),gr(3)]) assert.match(v.layers.direct.text,/with joy from the springs of salvation/);
        assert.ok(mt(5).readings.some(r=>r.ketiv.upstream_id==="23ESF"&&r.qere.upstream_id==="234Rb"));
        assert.match(gr(5).layers.direct.text,/announce these things/);
        assert.match(mt(6).layers.direct.text,/inhabitant of Zion.*is great in your midst/);
        assert.match(gr(6).layers.direct.text,/inhabitants of Zion.*was exalted in her midst/);
    }


    if (idIndex.has("mt/wlc/Isa/13/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/13/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/13/"+n);
        for (const n of [...Array.from({length:18},(_,i)=>i+1),21,22]) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const joined=findMappingForMT(mt(19).id);
        assert.equal(joined.relation,"span");
        assert.deepEqual(joined.mt,[mt(19).id,mt(20).id]);
        assert.deepEqual(joined.lxx,[gr(19).id]);
        assert.equal(gr(20),undefined);
        assert.ok(gr(19).source_tokens.some(w=>w.surface.trim()==="20"&&w.kind==="punctuation"));
        assert.ok(gr(1).source_tokens.some(w=>w.surface.trim()==="¹"&&w.kind==="punctuation"));
        assert.match(gr(19).source_text,/20 oὐ/u);
        assert.match(mt(10).layers.direct.text,/their constellations/);
        assert.match(gr(10).layers.direct.text,/Orion/);
        assert.match(mt(12).layers.direct.text,/gold of Ophir/);
        assert.match(gr(12).layers.direct.text,/stone in Sophir/);
        assert.ok(mt(16).readings.some(r=>r.ketiv.upstream_id==="231pu"&&r.qere.upstream_id==="23fNB"));
        assert.match(gr(21).layers.direct.text,/sirens.*demons/);
        assert.match(gr(22).layers.direct.text,/donkey-centaurs.*hedgehogs/);
    }


    if (idIndex.has("mt/wlc/Isa/14/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/14/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/14/"+n);
        for (let n=1;n<=32;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(4).layers.direct.text,/taunt against the king of Babylon/);
        assert.match(gr(4).layers.direct.text,/lament against the king of Babylon/);
        assert.match(mt(9).layers.direct.text,/Sheol.*shades/);
        assert.match(gr(9).layers.direct.text,/Hades.*giants/);
        assert.match(mt(12).layers.direct.text,/shining one, son of dawn/);
        assert.match(gr(12).layers.direct.text,/morning star.*rising at dawn/);
        assert.match(mt(13).layers.direct.text,/stars of God/);
        assert.match(gr(13).layers.direct.text,/stars of the heaven/);
        for (const v of [mt(14),gr(14)]) assert.match(v.layers.direct.text,/the Most High/);
        assert.match(mt(21).layers.direct.text,/with cities/);
        assert.match(gr(21).layers.direct.text,/with wars/);
        assert.match(mt(32).layers.direct.text,/messengers of a nation/);
        assert.match(gr(32).layers.direct.text,/kings of nations/);
    }


    if (idIndex.has("mt/wlc/Isa/15/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/15/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/15/"+n);
        for (let n=1;n<=9;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Ar of Moab.*Kir of Moab/);
        assert.match(gr(1).layers.direct.text,/the wall of Moab/);
        assert.equal(gr(2).source_tokens.filter(w=>w.surface==="Μωαβείτιδος"&&w.kind==="word").length,1);
        assert.match(mt(5).layers.direct.text,/Eglath-shelishiyah/);
        assert.match(gr(5).layers.direct.text,/three-year-old heifer/);
        assert.match(mt(7).layers.direct.text,/wadi of the willows/);
        assert.match(gr(7).layers.direct.text,/Arabs against the ravine/);
        assert.match(mt(9).layers.direct.text,/a lion for the survivors/);
        assert.match(gr(9).layers.direct.text,/Ariel.*Adama/);
    }


    if (idIndex.has("mt/wlc/Isa/16/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/16/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/16/"+n);
        for (let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Send a lamb.*Sela/);
        assert.match(gr(1).layers.direct.text,/I will send them like creeping things/);
        assert.ok(mt(3).readings.some(r=>r.ketiv.upstream_id==="23LXv"&&r.qere.upstream_id==="23YrG"));
        assert.match(mt(4).layers.direct.text,/my outcasts.*Moab/);
        assert.match(gr(4).layers.direct.text,/fugitives of Moab/);
        assert.match(mt(5).layers.direct.text,/established in steadfast love.*tent of David/);
        assert.match(gr(5).layers.direct.text,/established with mercy.*tent of David/);
        assert.match(mt(7).layers.direct.text,/raisin cakes of Kir-hareseth/);
        assert.match(gr(7).layers.direct.text,/those inhabiting Deseth/);
        for (const [n,w] of [[9,"καταπατήσω"],[10,"ἀγαλλίαμα"],[14,"ὀλγοστὸς"]]) {
            assert.equal(gr(n).source_tokens.filter(t=>t.kind==="word"&&t.surface===w).length,1);
        }
        assert.ok(!gr(11).source_tokens.some(w=>w.surface==="καὶτὰ"));
    }


    if (idIndex.has("mt/wlc/Isa/17/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/17/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/17/"+n);
        for (let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/oracle concerning Damascus/);
        assert.doesNotMatch(gr(1).source_text,/Τὸ ῥῆμα/u);
        assert.match(mt(2).layers.direct.text,/cities of Aroer/);
        assert.match(mt(7).layers.direct.text,/look toward his Maker/);
        assert.match(gr(7).layers.direct.text,/will trust in the one who made him/);
        assert.match(mt(8).layers.direct.text,/Asherah poles.*incense altars/);
        assert.match(gr(8).layers.direct.text,/trees.*abominations/);
        assert.ok(gr(9).source_tokens.some(t=>t.kind==="word"&&t.surface==="κατέλιπον"));
        assert.match(mt(14).layers.direct.text,/terror/);
        assert.match(gr(14).layers.direct.text,/mourning/);
    }


    if (idIndex.has("mt/wlc/Isa/18/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/18/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/18/"+n);
        for (let n=1;n<=7;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/whirring wings.*Cush/);
        assert.match(gr(1).layers.direct.text,/wings of ships.*Ethiopia/);
        assert.match(mt(2).layers.direct.text,/vessels of papyrus/);
        assert.match(gr(2).layers.direct.text,/hostages.*papyrus letters/);
        assert.match(mt(4).layers.direct.text,/I will be quiet.*my dwelling place/);
        assert.match(gr(4).layers.direct.text,/Safety will be in my city/);
        assert.ok(mt(4).readings.some(r=>r.ketiv.upstream_id==="23ywr"&&r.qere.upstream_id==="23oym"));
        assert.match(mt(6).layers.direct.text,/spend summer.*spend winter/);
        assert.doesNotMatch(gr(6).layers.direct.text,/summer|winter/);
        assert.match(gr(7).source_text,/λαοῦ τεθλιμμένου/u);
    }


    if (idIndex.has("mt/wlc/Isa/19/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/19/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/19/"+n);
        for (let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/riding upon a swift cloud/);
        assert.match(gr(1).layers.direct.text,/sits upon a light cloud/);
        assert.doesNotMatch(gr(1).source_text,/Ὅρασις Αἰγύπτου/u);
        assert.match(gr(5).layers.direct.text,/Egyptians will drink water/);
        assert.match(gr(10).layers.direct.text,/making the beer/);
        assert.match(mt(18).layers.direct.text,/City of Destruction/);
        assert.match(gr(18).layers.direct.text,/City Asedek/);
        assert.ok(gr(6).source_tokens.some(w=>w.surface==="συναγωγὴ"));
        assert.ok(gr(18).source_tokens.some(w=>w.surface==="Αἰγύπτῳ"));
        assert.match(mt(23).layers.direct.text,/Egyptians will worship with Assyria/);
        assert.match(gr(23).layers.direct.text,/Egyptians will serve the Assyrians/);
        assert.match(mt(25).layers.direct.text,/Egypt, my people.*Assyria, the work of my hands/);
        assert.match(gr(25).layers.direct.text,/my people, those in Egypt and those among the Assyrians/);
        assert.doesNotMatch(gr(25).layers.direct.text,/work of my hands/);
    }


    if (idIndex.has("mt/wlc/Isa/20/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/20/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/20/"+n);
        for (let n=1;n<=6;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Tartan.*Sargon/);
        assert.match(gr(1).layers.direct.text,/Tanathan.*Arna/);
        assert.match(mt(2).layers.direct.text,/he did so/);
        assert.match(gr(2).layers.direct.text,/do thus/);
        assert.equal((gr(3).layers.direct.text.match(/three years/g)||[]).length,2);
        assert.ok(gr(3).source_tokens.some(w=>w.surface==="Αἰθίοψιν"));
        assert.ok(gr(4).source_tokens.some(w=>w.surface==="νεανίοους"));
        assert.match(mt(4).layers.direct.text,/buttocks exposed/);
        assert.match(gr(4).layers.direct.text,/covered as to the shame of Egypt/);
        assert.match(mt(6).layers.direct.text,/coastland/);
        assert.match(gr(6).layers.direct.text,/island/);
    }


    if (idIndex.has("mt/wlc/Isa/21/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/21/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/21/"+n);
        const lead=findMappingForMT(mt(1).id);
        assert.equal(lead.relation,"span");
        assert.deepEqual(lead.mt,[mt(1).id,mt(2).id]);
        assert.deepEqual(lead.lxx,[gr(1).id,gr(2).id]);
        for (const n of [3,4,5,6,7,8,9,12,13,14,15,16,17]) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.deepEqual(findMappingForMT(mt(10).id).lxx,[gr("10/p1").id]);
        assert.deepEqual(findMappingForMT(mt(11).id).lxx,[gr("10/p2").id,gr(11).id]);
        assert.equal(gr(10),undefined);
        assert.match(gr("10/p2").layers.direct.text,/vision of Idumea/);
        assert.doesNotMatch(gr(1).source_text,/Τὸ ὅραμα/u);
        assert.ok(gr(3).source_tokens.some(w=>w.surface==="ἐσπούδασα"));
        assert.match(gr(7).source_text,/ἀναβάτην ὄνου/u);
        assert.match(mt(8).layers.direct.text,/called out like a lion/);
        assert.match(gr(8).layers.direct.text,/call Ourias/);
        for (const v of [mt(9),gr(9)]) assert.match(v.layers.direct.text,/Fallen, fallen is Babylon/);
    }


    if (idIndex.has("mt/wlc/Isa/22/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/22/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/22/"+n);
        for (let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(23).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(23).id,mt(24).id,mt(25).id]);
        assert.deepEqual(span.lxx,[gr(23).id]);
        assert.equal(gr(24),undefined);
        assert.equal(gr(25),undefined);
        for (const mark of ["24","²⁵"]) assert.ok(gr(23).source_tokens.some(t=>t.kind==="punctuation"&&t.surface.trim()===mark));
        assert.doesNotMatch(gr(1).source_text,/Τὸ ῥῆμα/u);
        assert.match(mt(15).layers.direct.text,/steward.*Shebna/);
        assert.match(gr(15).layers.direct.text,/Somnas.*treasurer/);
        assert.match(mt(22).layers.direct.text,/key of the house of David/);
        assert.match(gr(22).layers.direct.text,/glory of David/);
        assert.ok(gr(22).source_tokens.some(w=>w.surface==="ἀνοίγων"));
        assert.match(mt(25).layers.direct.text,/peg.*load/);
        assert.match(gr(23).layers.direct.text,/man who is established.*glory resting on him/);
    }


    if (idIndex.has("mt/wlc/Isa/23/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/23/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/23/"+n);
        for (const n of [...Array.from({length:15},(_,i)=>i+1),18]) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(16).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(16).id,mt(17).id]);
        assert.deepEqual(span.lxx,[gr(16).id,gr(17).id]);
        for (const n of [1,6,14]) {
            assert.match(mt(n).layers.direct.text,/Tarshish/);
            assert.match(gr(n).layers.direct.text,/Carthage/);
        }
        assert.doesNotMatch(gr(1).source_text,/Τὸ ῥῆμα Τύρου/u);
        assert.ok(gr(2).source_tokens.some(t=>t.surface==="ἐνοικοῦντες"));
        assert.ok(gr(9).source_tokens.some(t=>t.surface==="ἔνδοξον"));
        assert.ok(mt(12).readings.some(r=>r.ketiv.upstream_id==="23Qpi"&&r.qere.upstream_id==="23p6Q"));
        assert.ok(mt(13).readings.some(r=>r.ketiv.upstream_id==="239MH"&&r.qere.upstream_id==="23k2Q"));
        assert.match(gr(16).source_text,/Γύρου/u);
        assert.match(gr(16).layers.direct.text,/God of Gyros/);
        assert.match(gr(18).layers.direct.text,/memorial contribution/);
    }


    if (idIndex.has("mt/wlc/Isa/24/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/24/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/24/"+n);
        for (let n=1;n<=23;n++) if (n!==15 && n!==16) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(15).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(15).id,mt(16).id]);
        assert.deepEqual(span.lxx,[gr(15).id,gr(16).id]);
        assert.match(mt(6).layers.direct.text,/are scorched/);
        assert.match(gr(6).layers.direct.text,/will be poor/);
        assert.match(mt(12).layers.direct.text,/gate has been smashed/);
        assert.match(gr(12).layers.direct.text,/abandoned houses will perish/);
        assert.match(mt(16).layers.direct.text,/I waste away, I waste away/);
        assert.match(gr(16).layers.direct.text,/O Lord, the God of Israel.*hope for the devout/);
        assert.ok(gr(13).source_tokens.some(t=>t.surface==="πάντα"));
        assert.ok(gr(13).source_tokens.some(t=>t.surface==="ἔσονται"));
        assert.ok(gr(22).source_tokens.some(t=>t.surface==="ἀποκλείσουσιν"));
        assert.match(mt(22).layers.direct.text,/after many days/);
        assert.match(gr(22).layers.direct.text,/after many generations/);
        assert.match(mt(23).layers.direct.text,/moon will be abashed.*sun will be ashamed/);
        assert.match(gr(23).layers.direct.text,/brick will melt.*wall will fall/);
    }


    if (idIndex.has("mt/wlc/Isa/25/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/25/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/25/"+n);
        for (let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(5).layers.direct.text,/heat in a dry land/);
        assert.match(gr(5).layers.direct.text,/thirsting in Zion/);
        assert.match(mt(6).layers.direct.text,/feast of rich foods.*feast of wine on its lees/);
        assert.match(gr(6).layers.direct.text,/drink gladness.*drink wine/);
        assert.ok(gr(6).source_tokens.some(t=>t.surface==="τοῖςσ"));
        assert.ok(gr(6).source_tokens.some(t=>t.surface==="ἔθυεσιν"));
        assert.match(mt(8).layers.direct.text,/He will swallow up death forever/);
        assert.match(gr(8).layers.direct.text,/Death, having prevailed, swallowed up/);
        assert.ok(gr(8).source_tokens.some(t=>t.surface==="θάνατος"));
        assert.match(mt(9).layers.direct.text,/his salvation/);
        assert.match(gr(9).layers.direct.text,/our salvation/);
        assert.ok(mt(10).readings.some(r=>r.ketiv.upstream_id==="23gMf"&&r.qere.upstream_id==="23E6M"));
        assert.match(mt(10).layers.direct.text,/waters of a dung heap/);
        assert.match(gr(10).layers.direct.text,/threshing floor with wagons/);
        assert.match(mt(11).layers.direct.text,/swimmer/);
        assert.doesNotMatch(gr(11).layers.direct.text,/swim/);
    }


    if (idIndex.has("mt/wlc/Isa/26/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/26/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/26/"+n);
        for (const [a,b] of [[2,4],[8,9]]) {
            const span=findMappingForMT(mt(a).id);
            const ns=Array.from({length:b-a+1},(_,i)=>a+i);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,ns.map(n=>mt(n).id));
            assert.deepEqual(span.lxx,ns.map(n=>gr(n).id));
        }
        for (let n=1;n<=21;n++) if (![2,3,4,8,9].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(3).layers.direct.text,/peace, peace/);
        assert.match(mt(4).layers.direct.text,/Yah Yahweh.*rock of ages/);
        assert.match(gr(4).layers.direct.text,/They hoped.*God.*eternal One/);
        assert.ok(gr(1).source_tokens.some(t=>t.surface==="Ἰδσὺ"));
        assert.match(mt(14).layers.direct.text,/shades will not rise/);
        assert.match(gr(14).layers.direct.text,/physicians.*raise/);
        assert.match(mt(18).layers.direct.text,/gave birth to wind.*did not bring about deliverances/);
        assert.match(gr(18).layers.direct.text,/spirit of your salvation/);
        assert.match(mt(19).layers.direct.text,/Your dead will live.*dew of lights/);
        assert.match(gr(19).layers.direct.text,/those in the tombs will be raised.*healing/);
        assert.deepEqual(mt(20).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23s1q","23L75"],["23bm3","23X1G"]]);
        assert.equal(gr(20).source_tokens.filter(t=>t.surface==="ὅσον").length,2);
    }


    if (idIndex.has("mt/wlc/Isa/27/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/27/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/27/"+n);
        for (let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal((mt(1).layers.direct.text.match(/Leviathan/g)||[]).length,2);
        assert.equal((gr(1).layers.direct.text.match(/dragon/g)||[]).length,3);
        assert.match(gr(1).layers.direct.text,/holy and great and strong sword/);
        assert.match(mt(3).layers.direct.text,/night and day.*watch/);
        assert.match(gr(3).layers.direct.text,/taken at night.*by day a wall will fall/);
        for (const spelling of ["τοὐκ","ἐπεάβετο","αὐτὴς","πολεμίιν"]) assert.ok(gr(4).source_tokens.some(t=>t.surface===spelling));
        assert.match(mt(9).layers.direct.text,/Asherim and sun pillars/);
        assert.match(gr(9).layers.direct.text,/their trees and their idols/);
        assert.match(mt(12).layers.direct.text,/wadi of Egypt.*will be gathered/);
        assert.match(gr(12).layers.direct.text,/Rhinocorura.*gather the children/);
        assert.match(mt(13).layers.direct.text,/those perishing.*those driven away/);
        assert.equal(gr(13).source_tokens.filter(t=>t.surface==="ἀπολόμενοι").length,2);
    }


    if (idIndex.has("mt/wlc/Isa/28/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/28/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/28/"+n);
        for (const n of [2,5,27]) {
            const span=findMappingForMT(mt(n).id);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(span.lxx,[gr(n).id,gr(n+1).id]);
        }
        for (let n=1;n<=29;n++) if (![2,3,5,6,27,28].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(1).layers.direct.text,/drunkards of Ephraim/);
        assert.match(gr(1).layers.direct.text,/hired people of Ephraim.*drunk without wine/);
        assert.ok(gr(7).source_tokens.some(t=>t.surface==="κατεπιθησαν"));
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="νυκτὶ"));
        for (const n of [10,13]) {
            assert.equal((mt(n).layers.direct.text.match(/command upon command/g)||[]).length,2);
            assert.equal((mt(n).layers.direct.text.match(/line upon line/g)||[]).length,2);
        }
        assert.match(gr(10).layers.direct.text,/distress upon distress, hope upon hope/);
        assert.match(gr(13).layers.direct.text,/distress upon distress, hope upon hope/);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23q9y","23VHs"],["23BF8","236WH"]]);
        assert.match(mt(15).layers.direct.text,/with death.*with Sheol/);
        assert.match(gr(15).layers.direct.text,/with Hades.*with death/);
        assert.match(mt(16).layers.direct.text,/will not hurry/);
        assert.match(gr(16).layers.direct.text,/will by no means be put to shame/);
        assert.match(gr(27).layers.direct.text,/but the cumin/);
        assert.match(gr(28).layers.direct.text,/Will be eaten with bread/);
    }


    if (idIndex.has("mt/wlc/Isa/29/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/29/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/29/"+n);
        for (let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Ariel, Ariel.*David camped/);
        assert.match(gr(1).layers.direct.text,/David fought.*with Moab/);
        assert.match(gr(3).layers.direct.text,/like David/);
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="Ἀωάγνωθι"));
        assert.deepEqual(mt(11).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23o7T","238B7"]]);
        assert.match(mt(13).layers.direct.text,/fear of me.*a taught command of people/);
        assert.match(gr(13).layers.direct.text,/revere me in vain.*human commandments and teachings/);
        assert.match(mt(14).layers.direct.text,/a wonder and a wonder/);
        assert.match(gr(14).layers.direct.text,/move this people/);
        assert.match(mt(23).layers.direct.text,/work of my hands/);
        assert.match(gr(23).layers.direct.text,/my works because of me/);
        assert.match(gr(24).layers.direct.text,/stammering tongues.*speak peace/);
    }


    if (idIndex.has("mt/wlc/Isa/30/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/30/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/30/"+n);
        for (let n=1;n<=33;n++) if (![5,6].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.deepEqual(findMappingForMT(mt(5).id).lxx,[gr("5/p1").id]);
        assert.deepEqual(findMappingForMT(mt(6).id).lxx,[gr("5/p2").id,gr(6).id]);
        assert.match(gr("5/p2").layers.direct.text,/four-footed animals in the wilderness/);
        assert.ok(gr(6).source_tokens.some(t=>t.surface==="ἀσπίδες"));
        assert.ok(gr(22).source_tokens.some(t=>t.surface==="περικεχρυσωμένα"));
        assert.match(mt(7).layers.direct.text,/Rahab, who sits still/);
        assert.match(gr(7).layers.direct.text,/this appeal of yours is vain/);
        assert.match(mt(15).layers.direct.text,/In returning and rest you will be saved/);
        assert.match(gr(15).layers.direct.text,/turn back and you groan/);
        assert.match(mt(20).layers.direct.text,/your teacher/);
        assert.match(gr(20).layers.direct.text,/those misleading you/);
        assert.match(mt(26).layers.direct.text,/seven days/);
        assert.doesNotMatch(gr(26).layers.direct.text,/seven days/);
        assert.match(mt(33).layers.direct.text,/Topheth/);
        assert.match(gr(33).layers.direct.text,/a deep ravine/);
        for (const [n,ketiv,qere] of [[5,"239CS","23ozE"],[32,"23VTn","231Ff"],[33,"23ShE","23xk4"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[ketiv,qere]]);
        }
    }


    if (idIndex.has("mt/wlc/Isa/31/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/31/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/31/"+n);
        for (const n of [1,4,5,6,7,8,9]) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(2).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(2).id,mt(3).id]);
        assert.deepEqual(span.lxx,[gr(2).id,gr(3).id]);
        assert.match(mt(3).layers.direct.text,/horses are flesh and not spirit/);
        assert.match(gr(3).layers.direct.text,/flesh of horses, and there is no help/);
        assert.match(mt(4).layers.direct.text,/company of shepherds/);
        assert.match(gr(4).layers.direct.text,/hills are filled/);
        assert.match(mt(5).layers.direct.text,/passing over and rescuing/);
        assert.match(gr(5).layers.direct.text,/preserve and he will save/);
        assert.match(mt(8).layers.direct.text,/forced labor/);
        assert.match(gr(8).layers.direct.text,/flee not from/);
        assert.match(mt(9).layers.direct.text,/a fire in Zion.*a furnace in Jerusalem/);
        assert.match(gr(9).layers.direct.text,/one fleeing will be captured/);
        assert.ok(gr(9).source_tokens.some(t=>t.surface==="χὰυακι"));
    }


    if (idIndex.has("mt/wlc/Isa/32/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/32/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/32/"+n);
        for (let n=1;n<=20;n++) if (![13,14,15].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(13).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(13).id,mt(14).id,mt(15).id]);
        assert.deepEqual(span.lxx,[gr(13).id,gr(14).id,gr(15).id]);
        assert.doesNotMatch(gr(1).source_text,/Μακάριος/u);
        assert.ok(gr(1).source_tokens.some(t=>t.surface==="ἄρυβήσεται"));
        assert.match(mt(4).layers.direct.text,/speak clearly/);
        assert.match(gr(4).layers.direct.text,/learn to speak peace/);
        assert.deepEqual(mt(7).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23Nac","237qo"]]);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23X8a","23N8o"]]);
        assert.match(mt(15).layers.direct.text,/wilderness will become fruitful land/);
        assert.match(gr(15).layers.direct.text,/Chermel will be a wilderness/);
        assert.match(gr(19).layers.direct.text,/will not come upon you/);
        assert.ok(gr(20).source_tokens.some(t=>t.surface==="ἐπὶτες"));
    }


    if (idIndex.has("mt/wlc/Isa/33/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/33/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/33/"+n);
        for (let n=1;n<=24;n++) if (![5,6,18,19].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        for (const n of [5,18]) {
            const span=findMappingForMT(mt(n).id);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(span.lxx,[gr(n).id,gr(n+1).id]);
        }
        assert.match(gr(1).layers.direct.text,/moth upon a garment/);
        assert.match(mt(6).layers.direct.text,/fear of Yahweh.*treasure/);
        assert.match(gr(6).layers.direct.text,/treasuries of righteousness/);
        assert.match(mt(9).layers.direct.text,/Sharon has become like a desert plain/);
        assert.match(gr(9).layers.direct.text,/Sharon became marshes/);
        assert.match(mt(14).layers.direct.text,/dwell with devouring fire/);
        assert.match(gr(14).layers.direct.text,/announce to you that fire is burning/);
        assert.match(mt(18).layers.direct.text,/counting the towers/);
        assert.match(gr(18).layers.direct.text,/counting those being fed/);
        assert.match(mt(22).layers.direct.text,/our judge.*our lawgiver.*our king/);
        assert.match(gr(22).layers.direct.text,/our judge.*our ruler.*our king/);
        assert.match(mt(24).layers.direct.text,/I am sick/);
        assert.match(gr(24).layers.direct.text,/I am weary/);
    }


    if (idIndex.has("mt/wlc/Isa/34/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/34/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/34/"+n);
        for (let n=1;n<=17;n++) if (![9,10].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(9).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(9).id,mt(10).id]);
        assert.deepEqual(span.lxx,[gr(9).id,gr(10).id]);
        assert.match(mt(3).layers.direct.text,/mountains will melt/);
        assert.match(gr(3).layers.direct.text,/mountains will be drenched/);
        assert.match(mt(4).layers.direct.text,/host of the heavens/);
        assert.match(gr(4).layers.direct.text,/all the stars will fall/);
        assert.match(mt(6).layers.direct.text,/kidneys of rams/);
        assert.match(gr(6).layers.direct.text,/Bosor/);
        assert.doesNotMatch(gr(6).layers.direct.text,/kidneys/);
        assert.match(mt(14).layers.direct.text,/Lilith/);
        assert.match(gr(14).layers.direct.text,/donkey-centaurs/);
        assert.match(mt(16).layers.direct.text,/book of Yahweh/);
        assert.doesNotMatch(gr(16).layers.direct.text,/book/);
    }


    if (idIndex.has("mt/wlc/Isa/35/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/35/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/35/"+n);
        for (const n of [1,2,5,6,7,8]) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const middle=findMappingForMT(mt(3).id);
        assert.equal(middle.relation,"span");
        assert.deepEqual(middle.mt,[mt(3).id,mt(4).id]);
        assert.deepEqual(middle.lxx,[gr(3).id]);
        assert.equal(gr(4),undefined);
        const end=findMappingForMT(mt(9).id);
        assert.equal(end.relation,"span");
        assert.deepEqual(end.mt,[mt(9).id,mt(10).id]);
        assert.deepEqual(end.lxx,[gr(9).id,gr(10).id]);
        assert.match(gr(2).layers.direct.text,/wildernesses of the Jordan/);
        assert.match(mt(2).layers.direct.text,/Carmel and Sharon/);
        assert.match(mt(6).layers.direct.text,/mute one will shout for joy/);
        assert.match(gr(6).layers.direct.text,/stammerers will be clear/);
        assert.match(mt(8).layers.direct.text,/fools will not wander/);
        assert.match(gr(8).layers.direct.text,/scattered will travel/);
        assert.match(gr(10).layers.direct.text,/gathered because of the Lord/);
    }


    if (idIndex.has("mt/wlc/Isa/36/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/36/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/36/"+n);
        for (let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(7).layers.direct.text,/high places and whose altars/);
        assert.doesNotMatch(gr(7).layers.direct.text,/altars/);
        assert.ok(gr(8).source_tokens.some(t=>t.surface==="κυρίη"));
        const readings=mt(12).readings;
        assert.deepEqual(readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23r46","233dV"],["23AnP","23Qsw"]]);
        assert.deepEqual(readings[1].qere.components.map(c=>c.upstream_id),["23Qsw","23CF2"]);
        assert.match(readings[1].qere.surface,/^מֵימֵ֥י רַגְלֵיהֶ֖ם$/u);
        assert.match(mt(12).layers.direct.text,/their excrement.*their urine/);
        assert.match(gr(12).layers.direct.text,/eat dung and drink urine/);
        assert.ok(gr(13).source_tokens.some(t=>t.surface==="Ῥαψάκης"));
        assert.match(mt(16).layers.direct.text,/water from your own cistern/);
        assert.match(gr(16).layers.direct.text,/water from your bronze vessel/);
        assert.match(mt(18).layers.direct.text,/Yahweh will deliver us/);
        assert.match(gr(18).layers.direct.text,/God will rescue you/);
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="Ἐπφαρουαίμ"));
    }


    if (idIndex.has("mt/wlc/Isa/37/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/37/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/37/"+n);
        for (let n=1;n<=38;n++) if (![10,11,14,15].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        for (const [n,mark,word] of [[10,"¹¹","σὺ"],[14,"15","καὶ"]]) {
            const span=findMappingForMT(mt(n).id);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(span.lxx,[gr(n).id]);
            assert.equal(gr(n+1),undefined);
            assert.ok(gr(n).source_text.includes(mark+" "+word));
            assert.ok(!gr(n).source_tokens.some(t=>t.surface===mark+word));
        }
        assert.match(mt(14).layers.direct.text,/spread it out before Yahweh/);
        assert.match(gr(14).layers.direct.text,/opened it before the Lord/);
        assert.equal((gr(17).layers.direct.text.match(/Lord/g)??[]).length,4);
        assert.match(mt(25).layers.direct.text,/channels of Egypt/);
        assert.match(gr(25).layers.direct.text,/set up a bridge/);
        assert.match(gr(26).layers.direct.text,/Did I not hear/);
        assert.deepEqual(mt(30).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23vVb","23SPW"]]);
        assert.match(mt(31).layers.direct.text,/fruit upward/);
        assert.match(gr(31).layers.direct.text,/seed upward/);
        assert.match(mt(38).layers.direct.text,/land of Ararat/);
        assert.match(gr(38).layers.direct.text,/Armenia/);
    }


    if (idIndex.has("mt/wlc/Isa/38/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/38/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/38/"+n);
        for (let n=1;n<=22;n++) if (![16,17].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(16).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(16).id,mt(17).id]);
        assert.deepEqual(span.lxx,[gr(16).id]);
        assert.equal(gr(17),undefined);
        assert.match(mt(8).layers.direct.text,/steps of Ahaz/);
        assert.match(gr(8).layers.direct.text,/steps of the house of your father/);
        assert.match(mt(9).layers.direct.text,/A writing of Hezekiah/);
        assert.match(gr(9).layers.direct.text,/A prayer of Hezekiah/);
        assert.ok(gr(9).source_text.includes("τῆς μαλακίας αὐτοῦ."));
        assert.ok(gr(12).source_tokens.some(t=>t.surface==="ἐπί"));
        assert.ok(gr(12).source_tokens.some(t=>t.surface==="λοιπον"));
        assert.ok(gr(16).source_tokens.some(t=>t.surface==="κἵλου"));
        assert.match(gr(16).layers.direct.text,/sins behind me/);
        assert.match(mt(17).layers.direct.text,/sins behind your back/);
        assert.match(mt(20).layers.direct.text,/our lives/);
        assert.match(gr(20).layers.direct.text,/my life/);
        assert.ok(gr(20).source_tokens.some(t=>t.surface==="θιὲ"));
    }


    if (idIndex.has("mt/wlc/Isa/39/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/39/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/39/"+n);
        for (let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(1).layers.direct.text,/letters and envoys and gifts/);
        assert.doesNotMatch(mt(1).layers.direct.text,/envoys/);
        const reading=mt(2).readings[0];
        assert.deepEqual([reading.ketiv.upstream_id,reading.qere.upstream_id],["23Dza","23X3B"]);
        assert.match(reading.ketiv.morphology,/Sp3fs$/);
        assert.match(reading.qere.morphology,/Sp3ms$/);
        assert.ok(gr(2).source_tokens.some(t=>t.surface==="νεχωθὰ"));
        assert.match(mt(2).layers.direct.text,/all his domain/);
        assert.ok(gr(5).source_tokens.some(t=>t.surface==="κἶπεν"));
        assert.match(mt(7).layers.direct.text,/will become eunuchs/);
        assert.match(gr(7).layers.direct.text,/will make them eunuchs/);
        assert.match(mt(8).layers.direct.text,/which you spoke.*peace and faithfulness/);
        assert.match(gr(8).layers.direct.text,/which he spoke.*let there be peace and righteousness/);
    }


    if (idIndex.has("mt/wlc/Isa/40/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/40/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/40/"+n);
        for (let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const v of [mt(1),gr(1)]) {
            for (const layer of ["direct","literal"]) {
                const comfort=v.layers[layer].tokens.filter(t=>t.surface.toLowerCase()==="comfort");
                assert.equal(comfort.length,2);
                const links=comfort.map(t=>v.edges.filter(e=>e.target_layer===layer&&e.target_ids.includes(t.id)).flatMap(e=>e.source_ids));
                assert.deepEqual(links,v.source_tokens.slice(0,2).map(w=>[w.components[0].id]));
            }
        }
        assert.match(gr(2).layers.direct.text,/^Priests, /);
        assert.match(mt(3).layers.direct.text,/calling: In the wilderness/);
        assert.match(gr(3).layers.direct.text,/crying in the wilderness:/);
        assert.match(gr(5).layers.direct.text,/salvation of God/);
        assert.doesNotMatch(mt(5).layers.direct.text,/salvation/);
        assert.match(mt(7).layers.direct.text,/breath of Yahweh/);
        assert.doesNotMatch(gr(7).layers.direct.text,/breath/);
        assert.ok(gr(13).source_tokens.some(t=>t.surface==="συφοῦ"));
        assert.ok(gr(25).source_tokens.some(t=>t.surface==="υῦν"));
        assert.match(gr(26).layers.direct.text,/nothing escaped your notice/);
        assert.match(gr(29).layers.direct.text,/pain to those not being in pain/);
        assert.match(mt(31).layers.direct.text,/walk and will not grow faint/);
        assert.match(gr(31).layers.direct.text,/walk and will not hunger/);
    }


    if (idIndex.has("mt/wlc/Isa/41/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/41/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/41/"+n);
        for (let n=1;n<=29;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Be silent/);
        assert.match(gr(1).layers.direct.text,/Renew yourselves/);
        assert.ok(gr(7).source_tokens.some(t=>t.surface==="ἰσχύρωσεν"));
        assert.ok(!gr(7).source_tokens.some(t=>t.surface==="ἰσ"||t.surface==="χύρωσεν"));
        assert.match(mt(8).layers.direct.text,/Abraham, my friend/);
        assert.match(gr(8).layers.direct.text,/Abraham whom I loved/);
        assert.match(mt(10).layers.direct.text,/look around in fear/);
        assert.match(gr(10).layers.direct.text,/go astray/);
        assert.match(mt(14).layers.direct.text,/worm Jacob/);
        assert.match(gr(14).layers.direct.text,/little Israel/);
        assert.deepEqual(mt(23).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23M1s","23BYD"]]);
        assert.match(mt(27).layers.direct.text,/a herald of good news/);
        assert.match(gr(27).layers.direct.text,/a beginning to Sion/);
    }


    if (idIndex.has("mt/wlc/Isa/42/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/42/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/42/"+n);
        for (let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(1).layers.direct.text,/Jacob, my servant.*Israel, my chosen one/);
        assert.doesNotMatch(mt(1).layers.direct.text,/Jacob|Israel/);
        assert.match(mt(4).layers.direct.text,/coastlands will wait for his instruction/);
        assert.match(gr(4).layers.direct.text,/nations will hope in his name/);
        assert.match(mt(6).layers.direct.text,/light to nations/);
        assert.doesNotMatch(gr(6).layers.direct.text,/light/);
        assert.ok(gr(10).source_tokens.some(t=>t.surface==="Ὑνήσατε"));
        assert.deepEqual(mt(20).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23YHd","23yvx"]]);
        assert.match(mt(21).layers.direct.text,/magnify instruction/);
        assert.match(gr(21).layers.direct.text,/magnify praise/);
        assert.deepEqual(mt(24).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23aQ8","23oUN"]]);
        assert.match(mt(24).layers.direct.text,/we sinned/);
        assert.match(gr(24).layers.direct.text,/they sinned/);
        assert.ok(gr(24).source_tokens.some(t=>t.surface==="αὐτόυ"));
    }


    if (idIndex.has("mt/wlc/Isa/43/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/43/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/43/"+n);
        for (let n=1;n<=28;n++) if (![18,19].includes(n)) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(18).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(18).id,mt(19).id]);
        assert.deepEqual(span.lxx,[gr(18).id]);
        assert.equal(gr(19),undefined);
        assert.ok(gr(18).source_text.includes("¹9 ἰδοὺ"));
        assert.ok(!gr(18).source_tokens.some(t=>t.surface==="¹9ἰδοὺ"));
        assert.match(mt(3).layers.direct.text,/Cush and Seba/);
        assert.match(gr(3).layers.direct.text,/Ethiopia and Soene/);
        assert.match(gr(10).layers.direct.text,/I am a witness/);
        assert.match(mt(19).layers.direct.text,/will you not recognize it/);
        assert.match(gr(18).layers.direct.text,/you will know them/);
        assert.match(mt(22).layers.direct.text,/you did not call on me/);
        assert.match(gr(22).layers.direct.text,/did I call you/);
        assert.match(mt(28).layers.direct.text,/I profaned the princes/);
        assert.match(gr(28).layers.direct.text,/the rulers defiled my holy things/);
    }


    if (idIndex.has("mt/wlc/Isa/44/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/44/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/44/"+n);
        for (let n=1;n<=28;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(2).layers.direct.text,/Jeshurun/);
        assert.match(gr(2).layers.direct.text,/beloved Israel/);
        assert.match(mt(6).layers.direct.text,/I am the last/);
        assert.match(gr(6).layers.direct.text,/I am after these things/);
        assert.ok(!gr(12).source_tokens.some(t=>t.surface==="αὐτοῦκαὶ"));
        assert.ok(mt(14).source_tokens.some(t=>t.surface==="אֹ֖רֶן"));
        assert.deepEqual(mt(17).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23mdJ","23ZkF"]]);
        assert.match(mt(21).layers.direct.text,/will not be forgotten by me/);
        assert.match(gr(21).layers.direct.text,/do not forget me/);
        const group=mt(24).readings[0];
        assert.deepEqual(group.ketiv.components.map(c=>c.upstream_id),["23Pzf","23yH3"]);
        assert.equal(group.qere.upstream_id,"23BvR");
        assert.match(mt(24).layers.direct.text,/Who was with me/);
        assert.match(gr(26).layers.direct.text,/Idumaea/);
        assert.match(mt(28).layers.direct.text,/Cyrus, My shepherd/);
        assert.match(gr(28).layers.direct.text,/Cyrus to be prudent/);
    }


    if (idIndex.has("mt/wlc/Isa/45/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/45/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/45/"+n);
        for (let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/his anointed one, to Cyrus/);
        assert.match(gr(1).layers.direct.text,/my anointed one, Cyrus/);
        assert.match(mt(1).layers.direct.text,/gates will not be shut/);
        assert.match(gr(1).layers.direct.text,/cities will not be shut/);
        assert.deepEqual(mt(2).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23xi7","23woV"]]);
        assert.match(mt(4).layers.direct.text,/by your name/);
        assert.match(gr(4).layers.direct.text,/by my name/);
        assert.match(mt(8).layers.direct.text,/created it/);
        assert.match(gr(8).layers.direct.text,/created you/);
        assert.ok(gr(14).source_tokens.some(t=>t.surface==="Κύριρς"));
        assert.match(mt(15).layers.direct.text,/hiding yourself/);
        assert.match(gr(15).layers.direct.text,/we did not know/);
        assert.match(mt(23).layers.direct.text,/every tongue will swear\.$/);
        assert.match(gr(23).layers.direct.text,/every tongue will swear by God/);
    }

    if (idIndex.has("mt/wlc/Isa/46/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/46/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/46/"+n);
        for (let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/Nebo is stooping/);
        assert.match(gr(1).layers.direct.text,/Nabo was shattered/);
        assert.match(gr(2).layers.direct.text,/^exhausted and hungry/);
        assert.match(mt(4).layers.direct.text,/I will carry you/);
        assert.match(gr(4).layers.direct.text,/I will release you/);
        assert.ok(gr(8).source_tokens.some(t=>t.surface==="μετανοἡσατε"));
        assert.match(mt(8).layers.direct.text,/stand firm/);
        assert.match(gr(8).layers.direct.text,/Repent/);
        const verse=gr(7);
        const words=verse.layers.direct.tokens.filter(t=>t.surface==="certainly");
        assert.equal(words.length,3);
        for (const [i,word] of words.entries()) {
            const active=highlight(verse,word.id);
            for (const [j,slots] of [[17,18],[26,27],[31,32]].entries())
                for (const slot of slots) assert.equal(active.has(verse.source_tokens.find(t=>t.id===verse.id+"/src/"+slot).components[0].id),i===j);
        }
        assert.deepEqual(mt(11).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23Vtp","23a1F"]]);
        assert.match(mt(11).layers.direct.text,/bird of prey.*his counsel/);
        assert.match(gr(11).layers.direct.text,/his way prosper/);
        assert.match(mt(12).layers.direct.text,/stouthearted/);
        assert.match(gr(12).layers.direct.text,/lost heart/);
        assert.match(mt(13).layers.direct.text,/it is not far off/);
        assert.match(gr(13).layers.direct.text,/I will not delay/);
    }

    if (idIndex.has("mt/wlc/Isa/47/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/47/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/47/"+n);
        for (let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===8?7:n).id]);
        assert.equal(gr(8),undefined);
        assert.deepEqual(findMappingForMT(mt(7).id).mt,[mt(7).id,mt(8).id]);
        assert.equal(findMappingForMT(mt(8).id).relation,"span");
        const digit=gr(7).source_tokens.find(t=>t.surface.trim()==="8");
        assert.equal(digit.kind,"punctuation");
        assert.deepEqual(digit.components,[]);
        assert.ok(gr(7).source_tokens.some(t=>t.surface==="Νῦν"));
        assert.match(mt(1).layers.direct.text,/there is no throne/);
        assert.doesNotMatch(gr(1).layers.direct.text,/throne/);
        assert.match(gr(2).layers.direct.text,/gray hairs/);
        assert.match(mt(10).layers.direct.text,/No one sees me/);
        const repeated=gr(10).source_tokens.filter(t=>t.surface==="ἑτέρα");
        const others=gr(10).layers.direct.tokens.filter(t=>t.surface==="other");
        assert.equal(repeated.length,2);
        assert.equal(others.length,2);
        for (const [i,t] of others.entries()) {
            const ids=highlight(gr(10),t.id);
            assert.ok(ids.has(repeated[i].components[0].id));
            assert.ok(!ids.has(repeated[1-i].components[0].id));
        }
        assert.ok(gr(12).source_tokens.some(t=>t.surface==="υῦν"));
        assert.deepEqual(mt(13).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23C6x","23p2N"]]);
        assert.match(mt(14).layers.direct.text,/There is no coal/);
        assert.match(gr(14).layers.direct.text,/you have coals of fire/);
    }

    if (idIndex.has("mt/wlc/Isa/48/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/48/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/48/"+n);
        for (let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/waters of Judah/);
        assert.doesNotMatch(gr(1).layers.direct.text,/waters/);
        assert.match(mt(10).layers.direct.text,/refined you.*furnace of affliction/);
        assert.match(gr(10).layers.direct.text,/sold you.*furnace of poverty/);
        const first=mt(11);
        const pair=first.source_tokens.slice(0,2);
        const words=first.layers.direct.tokens.filter(t=>t.surface==="sake");
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const ids=highlight(first,word.id);
            assert.ok(ids.has(pair[i].components[1].id));
            assert.ok(!ids.has(pair[1-i].components[1].id));
        }
        assert.match(mt(12).layers.direct.text,/I am the last/);
        assert.match(gr(12).layers.direct.text,/I am forever/);
        for (const [n,sign,form] of [[13,"n","ἅμα"],[20,"20","Ἔξελθε"]]) {
            const source=gr(n).source_tokens;
            const marker=source.find(t=>t.surface.trim()===sign);
            assert.equal(marker.kind,"punctuation");
            assert.deepEqual(marker.components,[]);
            assert.ok(source.some(t=>t.surface===form && t.kind==="word"));
        }
        assert.ok(gr(16).source_tokens.some(t=>t.surface==="πυεῦμα"));
        assert.match(gr(21).layers.direct.text,/if they thirst.*my people will drink/);
        assert.match(mt(22).layers.direct.text,/no peace/);
        assert.match(gr(22).layers.direct.text,/no rejoicing/);
    }

    if (idIndex.has("mt/wlc/Isa/49/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/49/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/49/"+n);
        for (let n=1;n<=26;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===13?12:n).id]);
        assert.equal(gr(13),undefined);
        assert.deepEqual(findMappingForMT(mt(13).id).mt,[mt(12).id,mt(13).id]);
        for (const [n,a,b] of [[5,"234WA","23Xmm"],[6,"23k88","23PiS"],[13,"23VKZ","23ruf"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[a,b]]);
        assert.match(mt(5).layers.direct.text,/Israel will not be gathered/);
        assert.match(gr(5).layers.direct.text,/I shall be gathered/);
        assert.match(mt(6).layers.direct.text,/too slight/);
        assert.match(gr(6).layers.direct.text,/great thing.*covenant of a people/);
        const marker=gr(12).source_tokens.find(t=>t.surface.trim()==="¹³");
        assert.equal(marker.kind,"punctuation");
        assert.deepEqual(marker.components,[]);
        assert.ok(gr(12).source_tokens.some(t=>t.surface==="εὐφραίνεσθε"));
        assert.match(mt(12).layers.direct.text,/land of Sinim/);
        assert.match(gr(12).layers.direct.text,/land of the Persians/);
        assert.equal(gr(14).source_tokens[0].surface,"Εἶπεν");
        assert.match(mt(16).layers.direct.text,/inscribed you/);
        assert.match(gr(16).layers.direct.text,/drawn your walls/);
        const verse=gr(18);
        const source=verse.source_tokens.filter(t=>t.surface==="κόσμον");
        const words=verse.layers.direct.tokens.filter(t=>t.surface==="ornament");
        assert.equal(source.length,2);
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const ids=highlight(verse,word.id);
            assert.ok(ids.has(source[i].components[0].id));
            assert.ok(!ids.has(source[1-i].components[0].id));
        }
        assert.match(mt(24).layers.direct.text,/a righteous one/);
        assert.match(gr(24).layers.direct.text,/unjustly/);
    }

    if (idIndex.has("mt/wlc/Isa/50/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/50/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/50/"+n);
        for (let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/your mother was sent away/);
        assert.match(gr(1).layers.direct.text,/I sent away your mother/);
        assert.match(mt(2).layers.direct.text,/hand grown too short.*fish stink/);
        assert.match(gr(2).layers.direct.text,/hand not strong enough.*fish will dry up/);
        assert.equal(gr(2).source_tokens.filter(t=>t.surface==="οὐκ").length,4);
        assert.ok(!gr(2).source_tokens.some(t=>t.surface==="κ"));
        assert.ok(gr(4).source_tokens.some(t=>t.surface==="παιδίας"));
        assert.ok(gr(5).source_tokens.some(t=>t.surface==="παιδία"));
        assert.match(mt(7).layers.direct.text,/face like flint/);
        assert.match(gr(7).layers.direct.text,/face as a solid rock/);
        const verse=gr(8);
        const source=verse.source_tokens.filter(t=>t.surface==="κρινόμενός");
        const words=verse.layers.direct.tokens.filter(t=>t.surface==="disputing");
        assert.equal(source.length,2);
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const ids=highlight(verse,word.id);
            assert.ok(ids.has(source[i].components[0].id));
            assert.ok(!ids.has(source[1-i].components[0].id));
        }
        assert.match(mt(11).layers.direct.text,/from my hand/);
        assert.match(gr(11).layers.direct.text,/because of me/);
    }

    if (idIndex.has("mt/wlc/Isa/51/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/51/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/51/"+n);
        for (let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/from which you were hewn/);
        assert.match(gr(1).layers.direct.text,/which you quarried/);
        assert.match(mt(2).layers.direct.text,/I multiplied him/);
        assert.match(gr(2).layers.direct.text,/I loved him/);
        assert.match(mt(6).layers.direct.text,/heavens will disperse like smoke/);
        assert.match(gr(6).layers.direct.text,/heaven was made firm like smoke/);
        assert.match(gr(8).layers.direct.text,/eaten by time/);
        assert.match(mt(9).layers.direct.text,/arm of Yahweh.*Rahab/);
        assert.match(gr(9).layers.direct.text,/Jerusalem.*you the one$/);
        assert.match(gr(10).layers.direct.text,/^who dried up the sea/);
        assert.match(gr(11).layers.direct.text,/^and for those redeemed\? For they will be brought back by the Lord/);
        assert.match(mt(20).layers.direct.text,/wild animal in a net/);
        assert.match(gr(20).layers.direct.text,/half-boiled beet/);
        const verse=gr(13);
        const sources=verse.source_tokens.filter(t=>t.surface==="θλίβοντός");
        const targets=verse.layers.direct.tokens.filter(t=>t.surface==="oppressing");
        assert.equal(sources.length,2);
        assert.equal(targets.length,2);
        for (const [i,word] of targets.entries()) {
            const ids=highlight(verse,word.id);
            assert.ok(ids.has(sources[i].components[0].id));
            assert.ok(!ids.has(sources[1-i].components[0].id));
        }
    }

    if (idIndex.has("mt/wlc/Isa/52/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/52/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/52/"+n);
        for (let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n===3?2:n).id]);
        assert.equal(gr(3),undefined);
        assert.deepEqual(findMappingForMT(mt(3).id).mt,[mt(2).id,mt(3).id]);
        assert.match(gr(2).layers.direct.text,/For nothing you were sold.*not be redeemed with silver/);
        assert.deepEqual(mt(2).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23125","238eG"]]);
        const [p,r]=mt(5).readings;
        assert.deepEqual(p.ketiv.components.map(c=>c.upstream_id),["235WL","23JfN"]);
        assert.deepEqual(p.qere.components.map(c=>c.upstream_id),["23VCc","23aeF"]);
        assert.equal(p.ketiv.surface,"מי־לי");
        assert.equal(p.qere.surface,"מַה־לִּי");
        assert.deepEqual([r.ketiv.upstream_id,r.qere.upstream_id],["23PsQ","23MNk"]);
        assert.match(mt(5).layers.direct.text,/who is here for me/);
        assert.match(gr(5).layers.direct.text,/why are you here/);
        assert.match(mt(8).layers.direct.text,/Yahweh returns to Zion/);
        assert.match(gr(8).layers.direct.text,/the Lord has mercy on Zion/);
        assert.match(mt(12).layers.direct.text,/rear guard/);
        assert.match(gr(12).layers.direct.text,/one gathering you/);
        assert.match(mt(14).layers.direct.text,/his appearance was marred/);
        assert.match(gr(14).layers.direct.text,/your appearance will be without honor/);
        assert.match(mt(15).layers.direct.text,/he will sprinkle many nations/);
        assert.match(gr(15).layers.direct.text,/many nations will marvel at him/);
        const verse=gr(11);
        const source=verse.source_tokens.filter(t=>t.surface==="ἀπόστητε");
        const words=verse.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="depart");
        assert.equal(source.length,2);
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const ids=highlight(verse,word.id);
            assert.ok(ids.has(source[i].components[0].id));
            assert.ok(!ids.has(source[1-i].components[0].id));
        }
    }

    if (idIndex.has("mt/wlc/Isa/53/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/53/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/53/"+n);
        for (let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(gr(1).layers.direct.text,/^Lord, who/);
        assert.match(mt(1).layers.direct.text,/^Who/);
        const sign=gr(3).source_tokens.find(t=>t.surface.trim()==="Γ");
        assert.equal(sign.kind,"punctuation");
        assert.deepEqual(sign.components,[]);
        assert.match(mt(4).layers.direct.text,/carried our sicknesses/);
        assert.match(gr(4).layers.direct.text,/carries our sins/);
        assert.ok(gr(5).source_tokens.some(t=>t.surface==="παιδία"));
        assert.match(mt(10).layers.direct.text,/willing to crush him/);
        assert.match(gr(10).layers.direct.text,/wills to cleanse him/);
        assert.match(mt(11).layers.direct.text,/my righteous servant will justify the many/);
        assert.match(gr(11).layers.direct.text,/show him light.*justify a righteous one/);
        assert.match(mt(12).layers.direct.text,/intercedes for the transgressors/);
        const verse=gr(12);
        const source=verse.source_tokens.filter(t=>t.surface==="παρεδόθη");
        const words=verse.layers.direct.tokens.filter(t=>t.surface==="handed");
        assert.equal(source.length,2);
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const ids=highlight(verse,word.id);
            assert.ok(ids.has(source[i].components[0].id));
            assert.ok(!ids.has(source[1-i].components[0].id));
        }
    }

    if (idIndex.has("mt/wlc/Isa/54/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/54/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/54/"+n);
        for (let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.ok(gr(1).source_tokens.some(t=>t.surface==="ὠίνουσα"));
        assert.ok(gr(5).source_tokens.some(t=>t.surface==="σαβαλὼθ"));
        assert.match(mt(5).layers.direct.text,/Maker is your husband/);
        assert.doesNotMatch(gr(5).layers.direct.text,/husband/);
        assert.match(mt(6).layers.direct.text,/called you like a woman/);
        assert.match(gr(6).layers.direct.text,/called you not as a woman/);
        assert.match(mt(7).layers.direct.text,/I will gather you/);
        assert.match(gr(7).layers.direct.text,/I will have mercy on you/);
        assert.match(mt(10).layers.direct.text,/mountains may depart/);
        assert.match(gr(10).layers.direct.text,/nor will your hills be shifted/);
        assert.match(gr(15).layers.direct.text,/newcomers will approach you through me/);
        assert.deepEqual(mt(16).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23MaM","23HEm"]]);
        assert.match(mt(16).layers.direct.text,/I created a smith.*I created a destroyer/);
        const verse=gr(16);
        const source=verse.source_tokens.filter(t=>t.surface==="ἔκτισά");
        const words=verse.layers.direct.tokens.filter(t=>t.surface==="created");
        assert.equal(source.length,2);
        assert.equal(words.length,2);
        for (const [i,word] of words.entries()) {
            const ids=highlight(verse,word.id);
            assert.ok(ids.has(source[i].components[0].id));
            assert.ok(!ids.has(source[1-i].components[0].id));
        }
    }


    if (idIndex.has("mt/wlc/Isa/55/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/55/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/55/"+n);
        for (let n=1;n<=13;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/wine and milk/);
        assert.match(gr(1).layers.direct.text,/wine and fat/);
        assert.match(mt(5).layers.direct.text,/you will call a nation/);
        assert.match(gr(5).layers.direct.text,/Nations which do not know you will call upon you/);
        const verse=gr(8);
        const halves=verse.source_tokens.filter(t=>["ὥστ","περ"].includes(t.surface));
        const single=verse.source_tokens.find(t=>t.surface==="ὥσπερ");
        const english=verse.layers.direct.tokens.filter(t=>t.surface==="like");
        assert.deepEqual(halves.map(t=>t.surface),["ὥστ","περ"]);
        assert.equal(english.length,2);
        const [first,second]=english.map(t=>highlight(verse,t.id));
        assert.ok(first.has(single.components[0].id));
        assert.ok(!second.has(single.components[0].id));
        for (const t of halves) {
            assert.ok(second.has(t.components[0].id));
            assert.ok(!first.has(t.components[0].id));
        }
        assert.match(mt(10).layers.direct.text,/rain and the snow/);
        assert.match(gr(10).layers.direct.text,/rain or snow/);
        assert.match(mt(12).layers.direct.text,/led in peace/);
        assert.match(gr(12).layers.direct.text,/taught in joy/);
        assert.ok(gr(12).source_tokens.some(t=>t.surface==="ἐπικροἰήσει"));
        assert.deepEqual(mt(13).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23wFK","23tZn"]]);
        assert.match(mt(13).layers.direct.text,/it will be for Yahweh/);
        assert.match(gr(13).layers.direct.text,/the Lord will be for a name/);
    }


    if (idIndex.has("mt/wlc/Isa/56/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/56/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/56/"+n);
        for (let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/my righteousness to be revealed/);
        assert.match(gr(1).layers.direct.text,/my mercy to be revealed/);
        assert.match(mt(5).layers.direct.text,/a monument and a name/);
        const verse=gr(5);
        assert.match(verse.layers.direct.text,/a renowned place/);
        const source=verse.source_tokens.filter(t=>t.surface==="αὐτοῖς");
        const words=verse.layers.direct.tokens.filter(t=>t.surface==="them");
        assert.equal(source.length,2);
        assert.equal(words.length,2);
        for (const [i,w] of words.entries()) {
            assert.ok(highlight(verse,w.id).has(source[i].components[0].id));
            assert.ok(!highlight(verse,w.id).has(source[1-i].components[0].id));
        }
        assert.match(gr(6).layers.direct.text,/male servants and female servants/);
        assert.deepEqual(mt(10).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23va8","237Pb"]]);
        assert.match(mt(10).layers.direct.text,/^They watched/);
        assert.match(gr(10).layers.direct.text,/^See that they have all been blinded/);
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="πλησμοήν"));
        const final=findMappingForMT(mt(12).id);
        assert.equal(final.relation,"unmatched");
        assert.deepEqual(final.lxx,[]);
    }


    if (idIndex.has("mt/wlc/Isa/57/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/57/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/57/"+n);
        for (let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(2).layers.direct.text,/rest on their beds/);
        assert.match(gr(2).layers.direct.text,/His burial will be in peace/);
        assert.match(mt(10).layers.direct.text,/It is hopeless/);
        assert.ok(gr(10).source_tokens.some(t=>t.surface==="ΙΙαύσομαι"));
        assert.match(gr(10).layers.direct.text,/I will stop/);
        assert.match(mt(15).layers.direct.text,/I dwell.*with the crushed/);
        assert.match(gr(15).layers.direct.text,/giving patience to the fainthearted/);
        assert.deepEqual(mt(19).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23MQX","23UMC"]]);
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="Ἰἀσομαι"));
        for (const [verse, form] of [[mt(19),/^שָׁל/],[gr(19),/^εἰρήνην$/]]) {
            const source=verse.source_tokens.filter(t=>form.test(t.surface));
            const english=verse.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="peace");
            assert.equal(source.length,2);
            assert.equal(english.length,2);
            for (const [i,e] of english.entries()) {
                assert.ok(highlight(verse,e.id).has(source[i].components[0].id));
                assert.ok(!highlight(verse,e.id).has(source[1-i].components[0].id));
            }
        }
        assert.match(mt(21).layers.direct.text,/no peace/);
        assert.match(gr(21).layers.direct.text,/no rejoicing/);
    }


    if (idIndex.has("mt/wlc/Isa/58/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/58/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/58/"+n);
        for (let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(5).layers.direct.text,/head like a reed/);
        assert.match(gr(5).layers.direct.text,/neck like a ring/);
        const verse=mt(6);
        const source=verse.source_tokens.filter(t=>t.surface.startsWith("מוֹטָ"));
        const english=verse.layers.direct.tokens.filter(t=>t.surface==="yoke");
        assert.equal(source.length,2);
        assert.equal(english.length,2);
        for (const [i,e] of english.entries()) {
            assert.ok(highlight(verse,e.id).has(source[i].components[0].id));
            assert.ok(!highlight(verse,e.id).has(source[1-i].components[0].id));
        }
        const greek=gr(6);
        const transaction=greek.source_tokens.find(t=>t.surface==="συυαλλαγμάτων");
        const contract=greek.source_tokens.find(t=>t.surface==="συνγραφὴν");
        const words=greek.layers.direct.tokens;
        assert.ok(highlight(greek,words.find(t=>t.surface==="dealings").id).has(transaction.components[0].id));
        assert.ok(highlight(greek,words.find(t=>t.surface==="contract").id).has(contract.components[0].id));
        assert.match(greek.layers.direct.text,/tear up every unjust contract/);
        assert.match(mt(9).layers.direct.text,/pointing of a finger/);
        assert.match(gr(9).layers.direct.text,/a hand gesture/);
        assert.match(mt(12).layers.direct.text,/repairer of the breach, restorer of paths/);
        assert.match(gr(12).layers.direct.text,/builder of fences/);
    }


    if (idIndex.has("mt/wlc/Isa/59/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/59/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/59/"+n);
        for (let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(5).layers.direct.text,/will die/);
        assert.match(gr(5).layers.direct.text,/a wind egg.*a basilisk/);
        for (const [verse, patt] of [[mt(8),/^שָׁל/],[gr(8),/^εἰρήν/]]) {
            const source=verse.source_tokens.filter(t=>patt.test(t.surface));
            const english=verse.layers.direct.tokens.filter(t=>t.surface==="peace");
            assert.equal(source.length,2);
            assert.equal(english.length,2);
            for (const [i,e] of english.entries()) {
                assert.ok(highlight(verse,e.id).has(source[i].components[0].id));
                assert.ok(!highlight(verse,e.id).has(source[1-i].components[0].id));
            }
        }
        assert.match(mt(16).layers.direct.text,/his arm brought salvation for him/);
        assert.match(gr(16).layers.direct.text,/he defended them with his arm/);
        const vengeance=gr(17).source_tokens.find(t=>t.surface==="ἐκδικήσεως");
        assert.ok(vengeance);
        assert.ok(!gr(17).source_tokens.some(t=>["ἐκδι","κήσεως"].includes(t.surface)));
        assert.ok(highlight(gr(17),gr(17).layers.direct.tokens.find(t=>t.surface==="vengeance").id).has(vengeance.components[0].id));
        assert.match(mt(20).layers.direct.text,/come to Zion and to those turning back from rebellion/);
        assert.match(gr(20).layers.direct.text,/come for the sake of Zion, and will turn away ungodliness/);
        assert.equal(mt(21).layers.direct.tokens.filter(t=>t.surface==="mouth").length,4);
        assert.equal(gr(21).layers.direct.tokens.filter(t=>t.surface==="mouth").length,3);
    }


    if (idIndex.has("mt/wlc/Isa/60/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/60/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/60/"+n);
        for (let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/^Arise, shine/);
        const verse=gr(1);
        const source=verse.source_tokens.filter(t=>t.surface.toLowerCase()==="φωτίζου");
        const english=verse.layers.direct.tokens.filter(t=>t.surface==="illumined");
        assert.equal(source.length,2);
        assert.equal(english.length,2);
        for (const [i,e] of english.entries()) {
            assert.ok(highlight(verse,e.id).has(source[i].components[0].id));
            assert.ok(!highlight(verse,e.id).has(source[1-i].components[0].id));
        }
        assert.match(mt(3).layers.direct.text,/nations will go to your light/);
        assert.match(gr(3).layers.direct.text,/kings will go by your light/);
        assert.ok(gr(8).source_tokens.some(t=>t.surface==="oἵδε"));
        assert.match(mt(8).layers.direct.text,/doves to their roosts/);
        assert.match(gr(8).layers.direct.text,/doves with nestlings to me/);
        assert.match(mt(18).layers.direct.text,/gates Praise/);
        assert.match(gr(18).layers.direct.text,/gates Carving/);
        assert.deepEqual(mt(21).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23eDf","23ML6"]]);
        assert.match(mt(21).layers.direct.text,/his planting, a work of my hands/);
        assert.match(gr(21).layers.direct.text,/the planting, works of his hands/);
        assert.match(mt(22).layers.direct.text,/I, Yahweh, will hasten it/);
        assert.match(gr(22).layers.direct.text,/will gather them at the right time/);
    }


    if (idIndex.has("mt/wlc/Isa/61/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/61/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/61/"+n);
        for (let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const opening=mt(1);
        const openingParts=opening.source_tokens.filter(t=>["פְּקַח","קֽוֹחַ"].includes(t.surface));
        assert.equal(openingParts.length,2);
        const openingWord=opening.layers.direct.tokens.find(t=>t.surface==="opening");
        for (const t of openingParts) assert.ok(highlight(opening,openingWord.id).has(t.components[0].id));
        assert.match(gr(1).layers.direct.text,/recovery of sight to blind people/);
        assert.ok(gr(2).source_tokens.some(t=>t.surface==="ἀνταποδόσεαως"));
        assert.match(mt(3).layers.direct.text,/terebinths of righteousness/);
        assert.match(gr(3).layers.direct.text,/generations of righteousness/);
        assert.ok(gr(4).source_tokens.some(t=>t.surface==="ἐξηρημαομένας"));
        assert.match(mt(7).layers.direct.text,/double portion.*double portion/);
        assert.match(gr(7).layers.direct.text,/a second time.*over their heads/);
        assert.match(mt(8).layers.direct.text,/robbery in a burnt offering/);
        assert.match(gr(8).layers.direct.text,/plunder from injustice/);
        assert.match(mt(10).layers.direct.text,/a robe of righteousness/);
        assert.match(gr(10).layers.direct.text,/a tunic of gladness/);
        const v=gr(11), src=v.source_tokens.filter(t=>t.surface.toLowerCase()==="κύριος");
        const en=v.layers.direct.tokens.filter(t=>t.surface==="Lord");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,e] of en.entries()) {
            assert.ok(highlight(v,e.id).has(src[i].components[0].id));
            assert.ok(!highlight(v,e.id).has(src[1-i].components[0].id));
        }
    }


    if (idIndex.has("mt/wlc/Isa/62/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/62/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/62/"+n);
        for (let n=1;n<=12;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/her salvation/);
        assert.match(gr(1).layers.direct.text,/my salvation/);
        assert.deepEqual(mt(3).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["232Hk","23xrM"]]);
        assert.match(mt(3).layers.direct.text,/a royal turban/);
        assert.match(gr(3).layers.direct.text,/a royal diadem/);
        assert.match(mt(4).layers.direct.text,/your land Married/);
        assert.match(gr(4).layers.direct.text,/your land Inhabited/);
        assert.match(mt(5).layers.direct.text,/your sons will marry you/);
        assert.match(gr(5).layers.direct.text,/your sons will dwell/);
        const v=gr(9);
        const source=v.source_tokens.filter(t=>t.surface==="συναγαγόντες");
        const en=v.layers.direct.tokens.filter(t=>t.surface==="gathered");
        assert.equal(source.length,2);
        assert.equal(en.length,2);
        for (const [i,w] of en.entries()) {
            assert.ok(highlight(v,w.id).has(source[i].components[0].id));
            assert.ok(!highlight(v,w.id).has(source[1-i].components[0].id));
        }
        assert.match(mt(11).layers.direct.text,/your salvation comes/);
        assert.match(gr(11).layers.direct.text,/the Savior has arrived for you/);
    }


    if (idIndex.has("mt/wlc/Isa/63/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/63/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/63/"+n);
        for (let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(3).layers.direct.text,/I trod a winepress alone/);
        assert.doesNotMatch(gr(3).layers.direct.text,/I trod a winepress alone/);
        assert.deepEqual(mt(9).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23jyx","23vWE"]]);
        assert.match(mt(9).layers.direct.text,/messenger of his presence saved them/);
        assert.match(gr(9).layers.direct.text,/Not an envoy nor an angel but he himself saved them/);
        assert.match(mt(11).layers.direct.text,/Moses/);
        assert.doesNotMatch(gr(11).layers.direct.text,/Moses/);
        assert.match(mt(18).layers.direct.text,/adversaries have trampled your sanctuary/);
        assert.match(gr(18).layers.direct.text,/a little of your holy mountain/);
        const last=findMappingForMT(mt(19).id);
        assert.equal(last.relation,"span");
        assert.deepEqual(last.lxx,["lxx/swete/Isa/63/19","lxx/swete/Isa/64/1"]);
        assert.match(idIndex.get("lxx/swete/Isa/64/1").layers.direct.text,/^If you open the heaven/);
    }


    if (idIndex.has("mt/wlc/Isa/64/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/64/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/64/"+n);
        for (let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n+1).id]);
        assert.match(mt(1).layers.direct.text,/fire kindles brushwood.*fire boils waters/);
        assert.match(gr(2).layers.direct.text,/wax melts from fire/);
        const v=mt(1), src=v.source_tokens.filter(t=>["אֵ֣שׁ","אֵ֔שׁ"].includes(t.surface));
        const en=v.layers.direct.tokens.filter(t=>t.surface==="fire");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,w] of en.entries()) {
            assert.ok(highlight(v,w.id).has(src[i].components[0].id));
            assert.ok(!highlight(v,w.id).has(src[1-i].components[0].id));
        }
        const greek=gr(5), just=greek.source_tokens.find(t=>t.surface==="δίκαιον");
        assert.ok(just);
        assert.ok(!greek.source_tokens.some(t=>["δί","καιον"].includes(t.surface)));
        assert.ok(highlight(greek,greek.layers.direct.tokens.find(t=>t.surface==="just").id).has(just.components[0].id));
        assert.match(mt(7).layers.direct.text,/you are our potter/);
        assert.doesNotMatch(gr(8).layers.direct.text,/potter/);
        assert.match(gr(8).layers.direct.text,/works of your hands/);
        assert.match(mt(11).layers.direct.text,/Will you restrain yourself/);
        assert.match(gr(12).layers.direct.text,/you restrained yourself/);
    }


    if (idIndex.has("mt/wlc/Isa/65/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/65/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/65/"+n);
        for (const n of [...Array.from({length:19},(_,i)=>i+1),23,24,25])
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(4).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["238Zw","23b3J"]]);
        assert.deepEqual(mt(7).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["23S1J","23WZc"]]);
        assert.match(mt(17).layers.direct.text,/creating new heavens/);
        assert.match(gr(17).layers.direct.text,/there will be a new heaven/);
        const v=gr(20), span=findMappingForMT(mt(20).id);
        assert.deepEqual(span.mt,[20,21,22].map(n=>mt(n).id));
        assert.deepEqual(span.lxx,[v.id]);
        assert.equal(span.relation,"span");
        assert.equal(gr(21),undefined);
        assert.equal(gr(22),undefined);
        const markers=v.source_tokens.filter(t=>["²¹","²²"].includes(t.surface.trim()));
        assert.deepEqual(markers.map(t=>t.surface.trim()),["²¹","²²"]);
        for (const t of markers) {
            assert.deepEqual(t.components,[]);
            assert.ok(v.edges.every(e=>!e.source_ids.includes(t.id)));
        }
        const src=v.source_tokens.filter(t=>t.surface==="ἑκατὸν");
        const en=v.layers.direct.tokens.filter(t=>t.surface==="hundred");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,w] of en.entries()) {
            assert.ok(highlight(v,w.id).has(src[i].components[0].id));
            assert.ok(!highlight(v,w.id).has(src[1-i].components[0].id));
        }
        assert.match(v.layers.direct.text,/tree of life/);
        assert.match(mt(24).layers.direct.text,/I will hear/);
        assert.match(gr(24).layers.direct.text,/What is it\?/);
    }


    if (idIndex.has("mt/wlc/Isa/66/1")) {
        const mt=n=>idIndex.get("mt/wlc/Isa/66/"+n);
        const gr=n=>idIndex.get("lxx/swete/Isa/66/"+n);
        for (let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(2).layers.direct.text,/all these came to be/);
        assert.match(gr(2).layers.direct.text,/all these things are mine/);
        for (const [v, pattern] of [[mt(6),/^ק[֤֖֣]?וֹל$/],[gr(6),/^φωνὴ$/]]) {
            const src=v.source_tokens.filter(t=>pattern.test(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="sound");
            assert.equal(src.length,3);
            assert.equal(en.length,3);
            for (const [i,w] of en.entries()) {
                const linked=highlight(v,w.id);
                for(const [j,t] of src.entries()) assert.equal(linked.has(t.components[0].id),i===j);
            }
        }
        assert.deepEqual(mt(17).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["232Tq","23RUH"]]);
        assert.match(mt(20).layers.direct.text,/a clean vessel/);
        assert.match(gr(20).layers.direct.text,/with psalms/);
        assert.match(mt(22).layers.direct.text,/new heavens/);
        assert.match(gr(22).layers.direct.text,/new heaven and/);
        assert.doesNotMatch(mt(23).layers.direct.text,/Jerusalem/);
        assert.match(gr(23).layers.direct.text,/before me in Jerusalem/);
        assert.match(mt(24).layers.direct.text,/an abhorrence to all flesh/);
        assert.match(gr(24).layers.direct.text,/a sight to all flesh/);
    }


    if (idIndex.has("mt/wlc/Jer/1/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/1/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/1/"+n);
        for (let n=1;n<=19;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/^The words of Jeremiah/);
        assert.match(gr(1).layers.direct.text,/^The word of God/);
        assert.ok(gr(1).source_tokens.some(t=>t.surface==="Χελκίουυ"));
        assert.ok(gr(1).source_tokens.every(t=>t.surface!=="B"));
        for (const exact of ["Ἰωσεία","Ἀμὼς","ούδα"]) assert.ok(gr(2).source_tokens.some(t=>t.surface===exact));
        assert.match(mt(2).layers.direct.text,/son of Amon/);
        assert.match(gr(2).layers.direct.text,/son of Amos/);
        assert.match(mt(4).layers.direct.text,/to me/);
        assert.match(gr(4).layers.direct.text,/to him/);
        assert.deepEqual(mt(5).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24hh7","24BsK"]]);
        const sw=gr(9), source=sw.source_tokens.filter(t=>t.surface==="μέ");
        const english=sw.layers.direct.tokens.filter(t=>t.surface==="me");
        assert.equal(source.length,2);
        assert.equal(english.length,2);
        for (const [i,en] of english.entries()) {
            const active=highlight(sw,en.id);
            assert.ok(active.has(source[i].components[0].id));
            assert.ok(!active.has(source[1-i].components[0].id));
        }
        assert.match(mt(11).layers.direct.text,/almond branch/);
        assert.match(gr(11).layers.direct.text,/staff of nut wood/);
        assert.match(mt(17).layers.direct.text,/lest I dismay you/);
        assert.match(gr(17).layers.direct.text,/to rescue you/);
        assert.match(mt(18).layers.direct.text,/pillar of iron/);
        assert.doesNotMatch(gr(18).layers.direct.text,/pillar|priest/);
    }


    if (idIndex.has("mt/wlc/Jer/2/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/2/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/2/"+n);
        for (const [n, end, greekNumbers] of [[1,2,[2]],[5,6,[5]],[16,17,[16,17]],[36,37,[36]]]) {
            const row=findMappingForMT(mt(n).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,[mt(n).id,mt(end).id]);
            assert.deepEqual(row.lxx,greekNumbers.map(g=>gr(g).id));
            assert.equal(row,findMappingForMT(mt(end).id));
        }
        for (const n of [1,6,37]) assert.equal(gr(n),undefined);
        assert.match(mt(2).layers.direct.text,/wilderness in a land not sown/);
        assert.match(gr(2).layers.direct.text,/Holy One of Israel/);
        assert.match(mt(7).layers.direct.text,/land of orchards/);
        assert.match(gr(7).layers.direct.text,/Carmel/);
        for (const [n,k,q] of [[15,"24idA","24Z4D"],[16,"24gcK","24p7s"],[20,"24irW","24x72"],
            [24,"24CqN","24Cpt"],[25,"24ifL","24LZU"],[27,"24yXK","24hDf"],[33,"24WVH","24WMK"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        const cisterns=mt(13);
        const src=cisterns.source_tokens.filter(t=>["בֹּאר֔וֹת","בֹּארֹת֙"].includes(t.surface));
        const en=cisterns.layers.direct.tokens.filter(t=>t.surface==="cisterns");
        assert.equal(en.length,2);
        assert.equal(src.length,2);
        for (const [i,w] of en.entries()) {
            const active=highlight(cisterns,w.id);
            assert.ok(active.has(src[i].components[0].id));
            assert.ok(!active.has(src[1-i].components[0].id));
        }
        assert.equal(gr(13).layers.direct.tokens.filter(t=>t.surface==="cisterns").length,1);
        assert.match(gr(17).layers.direct.text,/^Says the Lord, your God\.$/);
        assert.match(mt(20).layers.direct.text,/I broke your yoke/);
        assert.match(gr(20).layers.direct.text,/you shattered your yoke/);
        assert.match(gr(36).layers.direct.text,/your hands upon your head/);
    }


    if (idIndex.has("mt/wlc/Jer/3/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/3/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/3/"+n);
        for (let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,pairs] of [[2,[["24t98","24YfW"]]],[4,[["24Gne","24uXm"]]],
            [5,[["24tQE","24wtX"]]],[7,[["24JH9","24Cdg"]]],[19,[["24AkY","24e5T"],["24WBd","24jGt"]]]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),pairs);
        }
        assert.match(mt(1).layers.direct.text,/Will he return to her/);
        assert.match(gr(1).layers.direct.text,/will she really return to him/);
        assert.match(mt(1).layers.direct.text,/many lovers/);
        assert.match(gr(1).layers.direct.text,/many shepherds/);
        const v=gr(8), source=v.source_tokens.filter(t=>t.surface==="εἶδον");
        const seen=v.layers.direct.tokens.filter(t=>t.surface==="saw");
        assert.equal(source.length,2);
        assert.equal(seen.length,2);
        for (const [i,w] of seen.entries()) {
            const active=highlight(v,w.id);
            assert.ok(active.has(source[i].components[0].id));
            assert.ok(!active.has(source[1-i].components[0].id));
        }
        assert.match(mt(16).layers.direct.text,/ark of Yahweh’s covenant/);
        assert.match(gr(16).layers.direct.text,/ark of the covenant of the Holy One of Israel/);
        const verb=gr(20).source_tokens.find(t=>t.surface==="ἡθέτησεν");
        assert.ok(verb);
        assert.ok(!gr(20).source_tokens.some(t=>["ἡθέ","τησεν"].includes(t.surface)));
        assert.match(mt(22).layers.direct.text,/we have come to you/);
        assert.match(gr(22).layers.direct.text,/we will be your servants/);
    }


    if (idIndex.has("mt/wlc/Jer/4/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/4/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/4/"+n);
        for (let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,pairs] of [[5,[["24Lz7","24C5b"]]],[19,[["24ikx","245Xt"],["24abv","249XH"]]],
            [30,[["24Bi2","24DdX"]]]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),pairs);
        }
        assert.match(mt(4).layers.direct.text,/foreskins of your hearts/);
        assert.match(gr(4).layers.direct.text,/circumcise your hardness of heart/);
        assert.match(mt(8).layers.direct.text,/from us/);
        assert.match(gr(8).layers.direct.text,/from you/);
        assert.match(mt(11).layers.direct.text,/not to winnow and not to cleanse/);
        assert.match(gr(11).layers.direct.text,/spirit of wandering/);
        assert.match(mt(23).layers.direct.text,/formlessness and emptiness/);
        assert.match(gr(23).layers.direct.text,/nothing/);
        const fragment=gr(23).source_tokens.find(t=>t.surface==="Ἐ");
        assert.equal(fragment.kind,"punctuation");
        assert.deepEqual(fragment.components,[]);
        assert.ok(gr(23).edges.every(e=>!e.source_ids.includes(fragment.id)));
        const v=gr(31);
        assert.ok(v.source_tokens.some(t=>t.surface==="Σειών"));
        assert.ok(v.source_tokens.some(t=>t.surface==="ἐκλυθήσεται"));
        assert.match(v.source_text,/Σειών·/u);
        assert.match(mt(31).layers.direct.text,/because of killers/);
        assert.match(gr(31).layers.direct.text,/over the slain/);
    }


    if (idIndex.has("mt/wlc/Jer/5/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/5/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/5/"+n);
        for (let n=1;n<=31;n++) if (n!==16 && n!==17) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const pair=findMappingForMT(mt(16).id);
        assert.equal(pair.relation,"span");
        assert.deepEqual(pair.mt,[mt(16).id,mt(17).id]);
        assert.deepEqual(pair.lxx,[gr(16).id,gr(17).id]);
        assert.equal(pair,findMappingForMT(mt(17).id));
        assert.match(mt(16).layers.direct.text,/quiver/);
        assert.doesNotMatch(gr(16).layers.direct.text,/quiver/);
        assert.match(gr(16).layers.direct.text,/devour your harvest/);
        assert.match(gr(17).layers.direct.text,/olive orchards/);
        for (const [n,k,q] of [[6,"24txJ","24pBm"],[7,"24rPn","24BPG"],[24,"24qex","24GE5"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        assert.ok(gr(6).source_tokens.some(t=>t.surface==="sἴσχυσαν"));
        assert.match(mt(10).layers.direct.text,/Remove her branches/);
        assert.match(gr(10).layers.direct.text,/Leave behind her supports/);
        assert.match(mt(31).layers.direct.text,/priests ruled at their direction/);
        assert.match(gr(31).layers.direct.text,/priests clapped their hands/);
        for (const n of [9,29]) {
            assert.match(mt(n).layers.direct.text,/call to account/);
            assert.match(gr(n).layers.direct.text,/take vengeance/);
        }
    }


    if (idIndex.has("mt/wlc/Jer/6/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/6/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/6/"+n);
        for (let n=1;n<=30;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,pairs] of [[7,[["249Nr","24FSa"]]],[21,[["24uoD","24vu4"]]],
            [25,[["24VR2","24MrQ"],["24YS7","24ST2"]]],[29,[["24qeA","243Hf"]]]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),pairs);
        }
        assert.deepEqual(mt(29).readings[0].qere.components.map(c=>c.upstream_id),["243Hf","247G6"]);
        assert.equal(mt(29).readings[0].ketiv.surface,"מאשתם");
        const v=gr(9), src=v.source_tokens.filter(t=>["Καλαμάσθε","καλαμᾶσθε"].includes(t.surface));
        const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="glean");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,w] of en.entries()) {
            const active=highlight(v,w.id);
            assert.ok(active.has(src[i].components[0].id));
            assert.ok(!active.has(src[1-i].components[0].id));
        }
        assert.match(mt(14).layers.direct.text,/there is no peace/);
        assert.match(gr(14).layers.direct.text,/where is peace\?/);
        assert.match(mt(16).layers.direct.text,/rest for your souls/);
        assert.match(gr(16).layers.direct.text,/purification for your souls/);
        assert.match(mt(20).layers.direct.text,/sweet cane/);
        assert.match(gr(20).layers.direct.text,/cinnamon/);
        assert.match(gr(29).layers.direct.text,/wickedness was not melted/);
    }


    if (idIndex.has("mt/wlc/Jer/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/7/"+n);
        for (let n=1;n<=34;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n===1 || n===27) {
                assert.equal(gr(n),undefined);
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        for (const [v, count, srcPattern] of [[mt(4),3,/^היכל$/u],[gr(4),2,/^ναὸς$/iu]]) {
            const src=v.source_tokens.filter(t=>srcPattern.test(v.id.startsWith("mt/")?t.surface.normalize("NFD").replace(/\p{M}/gu,""):t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface==="temple");
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,q] of src.entries()) assert.equal(active.has(q.components[0].id),i===j);
            }
        }
        assert.match(mt(10).layers.direct.text,/We are rescued/);
        assert.match(gr(10).layers.direct.text,/We have held back from doing/);
        assert.match(mt(18).layers.direct.text,/queen of heaven/);
        assert.match(gr(18).layers.direct.text,/host of the heaven/);
        assert.deepEqual(mt(22).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24L6v","24mn4"]]);
        assert.match(mt(31).layers.direct.text,/high places of Topheth/);
        assert.match(gr(31).layers.direct.text,/altar of Topheth/);
    }


    if (idIndex.has("mt/wlc/Jer/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/8/"+n);
        for (let n=1;n<=22;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n===11 || n===12) {
                assert.equal(gr(n),undefined);
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.equal(gr(23),undefined);
        const lament=idIndex.get("lxx/swete/Jer/9/1");
        assert.deepEqual(findMappingForMT(mt(23).id).lxx,[lament.id]);
        assert.match(mt(23).layers.direct.text,/the slain/);
        assert.match(lament.layers.direct.text,/the ones wounded/);
        for (const [n,k,q] of [[1,"24BJi","24dp9"],[6,"249sB","24Sgi"],[7,"2446t","24vWK"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        for (const [v,stem] of [[mt(1),"עצמות"],[gr(1),"οστα"]]) {
            const src=v.source_tokens.filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="bones");
            assert.equal(src.length,5);
            assert.equal(en.length,5);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,token] of src.entries()) assert.equal(active.has(token.components[0].id),i===j);
            }
        }
        assert.match(mt(8).layers.direct.text,/false pen/);
        assert.match(gr(8).layers.direct.text,/false reed/);
        assert.match(mt(22).layers.direct.text,/balm in Gilead/);
        assert.match(gr(22).layers.direct.text,/resin in Gilead/);
    }

    if (idIndex.has("mt/wlc/Jer/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/9/"+n);
        for (let n=1;n<=25;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n+1).id]);
        assert.ok(!correspondence.some(r=>r.mt.some(id=>id.startsWith("mt/wlc/Jer/9/")) && r.lxx.includes("lxx/swete/Jer/9/1")));
        assert.deepEqual(mt(7).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24ZeR","24hgx"]]);
        assert.equal(mt(7).readings[0].ketiv.surface,"שוחט");
        assert.ok(gr(14).source_tokens.some(t=>t.surface==="zxὀπίσω"));
        for (const [v,source] of [[mt(22),"יתהלל"],[gr(23),"καυχασθω"]]) {
            const src=v.source_tokens.filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")===source);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="boast");
            assert.equal(src.length,3);
            assert.equal(en.length,3);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,token] of src.entries()) assert.equal(active.has(token.components[0].id),i===j);
            }
        }
        assert.match(mt(10).layers.direct.text,/dwelling for jackals/);
        assert.match(gr(11).layers.direct.text,/dwelling of dragons/);
        assert.match(mt(23).layers.direct.text,/knowing me/);
        assert.match(gr(24).layers.direct.text,/knowing that I am the Lord/);
        assert.match(mt(25).layers.direct.text,/upon Judah and upon Edom/);
        assert.match(gr(26).layers.direct.text,/upon Idumea and upon Edom/);
    }

    if (idIndex.has("mt/wlc/Jer/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/10/"+n);
        const row=findMappingForMT(mt(5).id);
        assert.equal(row.relation,"span");
        assert.deepEqual(row.mt,[5,6,7,8,9].map(n=>mt(n).id));
        assert.deepEqual(row.lxx,["5a",9,"5b"].map(n=>gr(n).id));
        assert.deepEqual(verses.filter(v=>row.lxx.includes(v.id)).map(v=>v.id),row.lxx);
        assert.ok(gr("5a").source_tokens.some(t=>t.surface==="aἀργύριον"));
        assert.ok(gr("5b").source_tokens.some(t=>t.surface==="bαἰρόμενα"));
        for (const n of [6,7,8,10]) assert.equal(gr(n),undefined);
        assert.equal(findMappingForMT(mt(10).id).relation,"unmatched");
        assert.deepEqual(findMappingForMT(mt(10).id).lxx,[]);
        const aramaic=mt(11).source_tokens.flatMap(t=>t.components);
        assert.equal(aramaic.length,25);
        assert.ok(aramaic.every(c=>c.language==="arc"));
        for (const n of [10,12]) assert.ok(mt(n).source_tokens.flatMap(t=>t.components).every(c=>c.language==="hbo"));
        for (const [n,k,q] of [[13,"24Yth","24fZb"],[17,"24yxB","24EMh"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        const c=gr("5b"), tokens=c.source_tokens.filter(t=>["bαἰρόμενα","ἀρθήσονται"].includes(t.surface));
        assert.equal(tokens.length,2);
        for (const [w,i] of [["indeed",0],["carried",1]]) {
            const token=c.layers.direct.tokens.find(t=>t.surface===w);
            const active=highlight(c,token.id);
            assert.ok(active.has(tokens[i].components[0].id));
            assert.ok(!active.has(tokens[1-i].components[0].id));
        }
        assert.match(mt(13).layers.direct.text,/out the wind/);
        assert.match(gr(13).layers.direct.text,/out light/);
        assert.match(mt(24).layers.direct.text,/Correct me/);
        assert.match(gr(24).layers.direct.text,/Discipline us/);
    }

    if (idIndex.has("mt/wlc/Jer/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/11/"+n);
        for (let n=1;n<=23;n++) if (n!==7) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(gr(7),undefined);
        assert.equal(findMappingForMT(mt(7).id).relation,"unmatched");
        assert.deepEqual(findMappingForMT(mt(7).id).lxx,[]);
        assert.equal(gr(8).layers.direct.text,"And they did not do it.");
        assert.match(mt(6).layers.direct.text,/streets of Jerusalem/);
        assert.match(gr(6).layers.direct.text,/outside Jerusalem/);
        const v=mt(13);
        const src=v.source_tokens.filter(t=>t.surface.normalize("NFD").replace(/\p{M}/gu,"")==="מזבחות");
        const words=v.layers.direct.tokens.filter(t=>t.surface==="altars");
        assert.equal(src.length,2);
        assert.equal(words.length,2);
        for (const [i,w] of words.entries()) {
            const active=highlight(v,w.id);
            for (const [j,t] of src.entries()) assert.equal(active.has(t.components[0].id),i===j);
        }
        assert.equal(gr(13).layers.direct.tokens.filter(t=>t.surface==="altars").length,1);
        assert.ok(gr(10).source_tokens.some(t=>t.surface==="αἶκος"));
        assert.match(mt(19).layers.direct.text,/destroy the tree with its bread/);
        assert.match(gr(19).layers.direct.text,/put wood into his bread/);
        assert.match(mt(21).layers.direct.text,/seeking your life/);
        assert.match(gr(21).layers.direct.text,/seeking my life/);
    }

    if (idIndex.has("mt/wlc/Jer/12/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/12/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/12/"+n);
        for (let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [v,stem,word] of [[mt(9),"עיט","prey"],[gr(9),"σπηλαιον","den"],[mt(10),"חלקת","plot"],[gr(10),"μεριδα","portion"]]) {
            const sources=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const terms=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(sources.length,2);
            assert.equal(terms.length,2);
            for (const [i,w] of terms.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of sources.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(5).layers.direct.text,/run with footmen/);
        assert.match(gr(5).layers.direct.text,/Your feet run/);
        assert.match(mt(9).layers.direct.text,/speckled bird of prey/);
        assert.match(gr(9).layers.direct.text,/den of a hyena/);
        assert.ok(gr(12).source_tokens.some(t=>t.surface==="καταφάγιται"));
        assert.match(mt(17).layers.direct.text,/says Yahweh/);
        assert.doesNotMatch(gr(17).layers.direct.text,/says the Lord/);
    }

    if (idIndex.has("mt/wlc/Jer/13/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/13/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/13/"+n);
        for (let n=1;n<=27;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(7).layers.direct.text,/to Perath/);
        assert.match(gr(7).layers.direct.text,/Euphrates river/);
        assert.match(mt(18).layers.direct.text,/queen mother/);
        assert.match(gr(18).layers.direct.text,/ones in power/);
        assert.deepEqual(mt(16).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["242K9","24Xqr"]]);
        assert.deepEqual(mt(20).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24yqG","246ev"],["24gZp","24dmq"]]);
        assert.ok(gr(17).source_tokens.some(t=>t.surface==="κεκρυμμέναως"));
        for (const [v,src,word] of [[mt(12),"נבל","jar"],[gr(12),"ασκος","wineskin"],[mt(9),"גאון","pride"],[gr(9),"υβριν","arrogance"]]) {
            const source=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===src);
            const terms=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(source.length,2);
            assert.equal(terms.length,2);
            for (const [i,w] of terms.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of source.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
    }

    if (idIndex.has("mt/wlc/Jer/14/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/14/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/14/"+n);
        for (let n=1;n<=22;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(3).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24nVn","24rN2"]]);
        assert.deepEqual(mt(14).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24FwU","249Yo"],["24jBe","24t1Z"]]);
        for (const [v,stem] of [[mt(14),"לא"],[gr(14),"ουκ"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="not");
            assert.equal(src.length,3);
            assert.equal(en.length,3);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        const vv=gr(15);
        const sources=vv.source_tokens.flatMap(t=>t.components).filter(c=>/^προφητ(ων|αι)$/u.test(c.surface.normalize("NFD").replace(/\p{M}/gu,"")));
        const targets=vv.layers.direct.tokens.filter(t=>t.surface==="prophets");
        assert.equal(sources.length,3);
        assert.equal(targets.length,3);
        for (const [i,w] of targets.entries()) {
            const active=highlight(vv,w.id);
            for (const [j,c] of sources.entries()) assert.equal(active.has(c.id),i===j);
        }
        assert.match(mt(9).layers.direct.text,/Do not leave us/);
        assert.match(gr(9).layers.direct.text,/Do not forget us/);
        assert.match(mt(17).layers.direct.text,/my eyes shed tears night and day/);
        assert.match(gr(17).layers.direct.text,/your eyes by day and by night/);
    }

    if (idIndex.has("mt/wlc/Jer/15/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/15/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/15/"+n);
        for (let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,k,q] of [[4,"24Njp","24U8E"],[9,"24Ps1","24x3o"],[11,"24SsZ","24gHx"],[16,"24oke","24Wom"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        for (const [v,stem] of [[mt(2),"מות"],[gr(2),"θανατον"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="death");
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(16).layers.direct.text,/I ate them/);
        assert.match(gr(16).layers.direct.text,/rejecting your words/);
        assert.match(mt(19).layers.direct.text,/from what is worthless/);
        assert.match(gr(19).layers.direct.text,/from what is worthy/);
    }

    if (idIndex.has("mt/wlc/Jer/16/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/16/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/16/"+n);
        const open=findMappingForMT(mt(1).id);
        assert.equal(open.relation,"span");
        assert.equal(open,findMappingForMT(mt(2).id));
        assert.deepEqual(open.mt,[mt(1).id,mt(2).id]);
        assert.deepEqual(open.lxx,[gr(1).id,gr(2).id]);
        for (let n=3;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(16).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24yVJ","24Jp4"]]);
        for (const [v,stem] of [[mt(9),"קול"],[gr(9),"φωνην"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="sound");
            assert.equal(src.length,4);
            assert.equal(en.length,4);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(13).layers.direct.text,/I will not give/);
        assert.match(gr(13).layers.direct.text,/who will not give/);
        assert.match(mt(15).layers.direct.text,/sons of Israel/);
        assert.match(gr(15).layers.direct.text,/house of Israel/);
        assert.match(mt(18).layers.direct.text,/repay double/);
        assert.doesNotMatch(gr(18).layers.direct.text,/double/);
    }

    if (idIndex.has("mt/wlc/Jer/17/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/17/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/17/"+n);
        for (let n=1;n<=27;n++) {
            const map=findMappingForMT(mt(n).id);
            if (n<=4) {
                assert.equal(map.relation,"unmatched");
                assert.deepEqual(map.lxx,[]);
                assert.equal(gr(n),undefined);
            } else if (n===22 || n===23) {
                assert.equal(map.relation,"span");
                assert.deepEqual(map.mt,[mt(22).id,mt(23).id]);
                assert.deepEqual(map.lxx,[gr(22).id,gr(23).id]);
            } else assert.deepEqual(map.lxx,[gr(n).id]);
        }
        for (const [n,k,q] of [[8,"24xRk","24agE"],[10,"24VMR","24nHt"],[11,"245Q5","24qJK"],[13,"24Qsp","24q5z"],[19,"249WF","24Ddt"],[23,"248ms","244aE"],[24,"24M4p","248MU"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        assert.equal(gr(5).source_tokens[0].surface,"⁵Ἐπικατάρατος");
        for (const [v,stem,word] of [[gr(8),"φοβηθησεται","fear"],[mt(22),"שבת","Sabbath"],[gr(22),"σαββατων","Sabbaths"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(8).layers.direct.text,/not see when heat comes/);
        assert.match(mt(9).layers.direct.text,/deceitful.*incurable/);
        assert.match(gr(9).layers.direct.text,/deep.*it is a human being/);
        assert.match(mt(21).layers.direct.text,/bring it through the gates/);
        assert.match(gr(21).layers.direct.text,/go out through the gates/);
        assert.match(mt(26).layers.direct.text,/grain offering/);
        assert.match(gr(26).layers.direct.text,/incense offerings and manna/);
    }

    if (idIndex.has("mt/wlc/Jer/18/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/18/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/18/"+n);
        for (let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,k,q] of [[3,"24j9y","24FZn"],[10,"24TKy","24Zvg"],[16,"24k8w","24Jo5"],[22,"24bUa","24L1P"],[23,"24GHd","24CbA"]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[[k,q]]);
        }
        const oral=mt(3).readings[0].qere;
        assert.deepEqual(oral.components.map(c=>c.upstream_id),["24FZn","24HhN"]);
        assert.equal(oral.surface,"וְהִנֵּה־ה֛וּא");
        for (const [v,stem,word] of [[mt(6),"יוצר","potter"],[mt(6),"יד","hand"],[mt(6),"ישראל","Israel"],[gr(19),"εισακουσον","Listen"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===word.toLowerCase());
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(4).layers.direct.text,/in the clay was spoiled/);
        assert.match(gr(4).layers.direct.text,/fell in his hands/);
        assert.match(mt(12).layers.direct.text,/It is hopeless/);
        assert.match(gr(12).layers.direct.text,/We will be bold/);
        assert.match(mt(18).layers.direct.text,/let us not heed/);
        assert.match(gr(18).layers.direct.text,/we will hear all his words/);
        assert.ok(gr(21).source_tokens.some(t=>t.surface==="υεανίσκοι"));
    }

    if (idIndex.has("mt/wlc/Jer/19/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/19/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/19/"+n);
        for (let n=1;n<=15;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(2).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24sBg","24mtF"]]);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24w2K","24NL7"]]);
        for (const [v,stem,word,count] of [[mt(9),"בשר","flesh",3],[gr(9),"σαρκας","flesh",3],[gr(7),"βουλην","counsel",2]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(2).layers.direct.text,/Potsherd Gate/);
        assert.match(gr(2).layers.direct.text,/Tharseis Gate/);
        assert.match(mt(7).layers.direct.text,/empty out the counsel/);
        assert.match(gr(7).layers.direct.text,/slaughter the counsel/);
        assert.match(mt(11).layers.direct.text,/bury the dead in Topheth/);
        assert.doesNotMatch(gr(11).layers.direct.text,/bury/);
        assert.ok(gr(15).source_tokens.some(t=>t.surface==="ἀποντα"));
    }

    if (idIndex.has("mt/wlc/Jer/20/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/20/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/20/"+n);
        for (let n=1;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(3).layers.direct.text,/Terror on Every Side/);
        assert.match(gr(3).layers.direct.text,/rather Exile/);
        assert.match(mt(4).layers.direct.text,/a terror to yourself/);
        assert.match(gr(4).layers.direct.text,/into exile/);
        assert.match(mt(7).layers.direct.text,/enticed me.*was enticed/);
        assert.match(gr(7).layers.direct.text,/deceived me.*was deceived/);
        for (const [v,pattern,word] of [[mt(10),/^(הגידו|נגיד)$/u,"report"],[gr(10),/^κυκλοθεν$/u,"around"],[gr(9),/^(ονομα|ανοματι)$/u,"name"]]) {
            const sources=v.source_tokens.flatMap(t=>t.components).filter(t=>pattern.test(t.surface.normalize("NFD").replace(/\p{M}/gu,"")));
            let en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===word);
            if (v===gr(9)) en=en.slice(1); // the verb “name” links a different Greek occurrence
            assert.equal(sources.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of sources.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.ok(gr(9).source_tokens.some(t=>t.surface==="ἀνόματι"));
        assert.match(mt(9).layers.direct.text,/my heart/);
        assert.doesNotMatch(gr(9).layers.direct.text,/heart/);
    }

    if (idIndex.has("mt/wlc/Jer/21/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/21/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/21/"+n);
        for (let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(9).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24AcS","24Ui1"]]);
        assert.deepEqual(mt(12).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24phZ","24ytA"]]);
        for (const [v,stem,word] of [[mt(8),"דרך","way"],[gr(8),"οδον","way"],[gr(9),"ζησεται","live"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        for (const [n,form] of [[1,"ὀ"],[4,"συνκεκλεικότας"],[5,"ἀργῆς"],[9,"ἐκπορευὀμενος"],[11,"οἰκος"]])
            assert.ok(gr(n).source_tokens.some(t=>t.surface===form));
        assert.match(mt(7).layers.direct.text,/He will not spare/);
        assert.match(gr(7).layers.direct.text,/I will not spare/);
        assert.match(mt(13).layers.direct.text,/rock of the level ground/);
        assert.match(gr(13).layers.direct.text,/valley of Sor/);
    }

    if (idIndex.has("mt/wlc/Jer/22/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/22/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/22/"+n);
        for (let n=1;n<=30;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,pairs] of [[4,[["24dUR","24Xge"]]],[6,[["241h7","24yT7"]]],[23,[["24HVc","24zeo"],["24kf1","24ZPC"]]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),pairs);
        for (const [v,stem,count] of [[mt(29),"ארץ",3],[gr(29),"γη",2]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="land");
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        for (const [n,form] of [[5,"ἐὸν"],[15,"ποεῖν"],[15,"δικαιοσ;υνην"],[16,"ἔγναωσαν"],[22,"ὕτι"]])
            assert.ok(gr(n).source_tokens.some(t=>t.surface===form));
        assert.match(mt(15).layers.direct.text,/compete with cedar/);
        assert.match(gr(15).layers.direct.text,/Ahaz/);
        assert.match(mt(16).layers.direct.text,/He judged/);
        assert.match(gr(16).layers.direct.text,/did not judge/);
        assert.match(mt(30).layers.direct.text,/childless/);
        assert.match(gr(30).layers.direct.text,/banished/);
    }

    if (idIndex.has("mt/wlc/Jer/23/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/23/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/23/"+n);
        for (let n=1;n<=40;n++) {
            const mapping=findMappingForMT(mt(n).id);
            if (n===30 || n===31) {
                assert.equal(mapping.relation,"unmatched");
                assert.deepEqual(mapping.lxx,[]);
                assert.equal(gr(n),undefined);
            } else assert.deepEqual(mapping.lxx,[gr(n).id]);
            if (n===7 || n===8) assert.match(mapping.provenance,/after 23:40/);
        }
        assert.deepEqual(mt(18).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["246EF","24ght"]]);
        assert.deepEqual(gr(6).source_tokens.slice(-4).map(t=>t.surface),["Ἐν","τοῖς","προφήταις","."]);
        assert.match(mt(6).layers.direct.text,/Yahweh Our Righteousness/);
        assert.match(gr(6).layers.direct.text,/Iosedek. Among the prophets/);
        for (const [v,pattern,word] of [[mt(25),/^חלמתי$/u,"dreamed"],[gr(33),/^λημμα$/u,"burden"],[mt(33),/^משא$/u,"burden"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>pattern.test(c.surface.normalize("NFD").replace(/\p{M}/gu,"")));
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(29).layers.direct.text,/hammer/);
        assert.match(gr(29).layers.direct.text,/axe/);
        assert.match(gr(33).layers.direct.text,/You are the burden/);
    }

    if (idIndex.has("mt/wlc/Jer/24/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/24/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/24/"+n);
        for (let n=1;n<=10;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(9).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24hFJ","2466z"]]);
        for (const [v,stem,word] of [[mt(2),"דוד","basket"],[gr(2),"καλαθος","basket"],[mt(3),"טבות","good"],[gr(3),"χρηστα","good"],[mt(3),"רעות","bad"],[gr(3),"πονηρα","bad"],[gr(6),"αγαθα","good"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
        assert.match(mt(1).layers.direct.text,/smiths/);
        assert.match(gr(1).layers.direct.text,/prisoners and the neighbors/);
        assert.match(mt(9).layers.direct.text,/horror/);
        assert.match(gr(9).layers.direct.text,/scattering/);
        assert.match(mt(10).layers.direct.text,/their ancestors/);
        assert.doesNotMatch(gr(10).layers.direct.text,/ancestors/);
    }

    if (idIndex.has("mt/wlc/Jer/25/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/25/"+n);
        const gr=(c,n)=>idIndex.get("lxx/swete/Jer/"+c+"/"+n);
        for (let n=1;n<=38;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n===14) {
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
            } else if ([19,20,30,31].includes(n)) {
                const start=n<25?19:30;
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(start).id,mt(start+1).id]);
                assert.deepEqual(row.lxx,[gr(32,start-14).id,gr(32,start-13).id]);
            } else assert.deepEqual(row.lxx,[n<=13?gr(25,n).id:gr(32,n-14).id]);
        }
        // This native Greek record opens the Elam oracle, not MT Jeremiah 25.
        // It was absent until chapter 49 was translated, but may now be present.
        // Resolve the verse once rather than rescanning the full corpus for each mapping.
        const elamOpening = gr(25,14);
        if (elamOpening) {
            const elam = correspondence.find(row => row.lxx.includes(elamOpening.id));
            assert.ok(elam);
            assert.equal(elam.mt[0],"mt/wlc/Jer/49/34");
            assert.equal(elam.mt.at(-1),"mt/wlc/Jer/49/39");
        }
        assert.deepEqual(mt(7).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24L7y","24nu8"]]);
        assert.deepEqual(mt(13).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24oD3","24FpP"]]);
        assert.ok(gr(25,1).source_tokens.some(t=>t.surface==="¹Ἰούδα"));
        assert.match(mt(10).layers.direct.text,/sound of millstones/);
        assert.match(gr(25,10).layers.direct.text,/scent of perfumed oil/);
        assert.match(mt(15).layers.direct.text,/wine of wrath/);
        assert.match(gr(32,1).layers.direct.text,/undiluted wine/);
        assert.match(gr(32,2).layers.direct.text,/vomit/);
        for (const [v,stem,count] of [[mt(10),"קול",5],[gr(25,10),"φωνην",4]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")===stem);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="sound");
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
    }

    if (idIndex.has("mt/wlc/Jer/26/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/26/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/33/"+n);
        for (let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.deepEqual(mt(6).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24PyF","24h7X"]]);
        assert.deepEqual(mt(18).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["24fjn","24CTb"]]);
        assert.match(mt(8).layers.direct.text,/the priests and the prophets/);
        assert.match(gr(8).layers.direct.text,/the priests and the false prophets/);
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="ὑσὶν"));
        assert.match(mt(18).layers.direct.text,/heaps of rubble/);
        assert.match(gr(18).layers.direct.text,/untrodden place/);
        assert.match(mt(22).layers.direct.text,/Elnathan/);
        assert.doesNotMatch(gr(22).layers.direct.text,/Elnathan/);
        for (const [v,pattern,word] of [[mt(6),/^(נתתי|אתן)$/u,"make"],[gr(6),/^δωσω$/u,"will"]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>pattern.test(c.surface.normalize("NFD").replace(/\p{M}/gu,"")));
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,w] of en.entries()) {
                const active=highlight(v,w.id);
                for (const [j,c] of src.entries()) assert.equal(active.has(c.id),i===j);
            }
        }
    }

    if (idIndex.has("mt/wlc/Jer/27/1")) {
        const mt=n=>idIndex.get("mt/wlc/Jer/27/"+n);
        const gr=n=>idIndex.get("lxx/swete/Jer/34/"+n);
        const expected={2:1,3:2,4:3,5:4,6:5,8:6,9:7,10:8,11:9,12:10,14:11,15:12,18:15,19:16,20:17};
        for (let n=1;n<=22;n++) {
            const m=findMappingForMT(mt(n).id);
            if ([1,7,13,17].includes(n)) {
                assert.equal(m.relation,"unmatched");
                assert.deepEqual(m.lxx,[]);
            } else if (n===16) {
                assert.equal(m.relation,"span");
                assert.deepEqual(m.lxx,[gr(13).id,gr(14).id]);
            } else if (n===21 || n===22) {
                assert.equal(m.relation,"span");
                assert.deepEqual(m.mt,[mt(21).id,mt(22).id]);
                assert.deepEqual(m.lxx,[gr(18).id]);
            } else assert.deepEqual(m.lxx,[gr(expected[n]).id]);
        }
        const neck=gr(1);
        const components=neck.source_tokens.flatMap(t=>t.components);
        const put=neck.layers.direct.tokens.find(t=>t.surface==="put");
        const active=highlight(neck,put.id);
        for (const form of ["περί","θου"]) assert.ok(active.has(components.find(c=>c.surface===form).id));
        assert.ok(neck.source_tokens.some(t=>t.surface==="Ποἰησον"));
        assert.match(mt(8).layers.direct.text,/plague/);
        assert.doesNotMatch(gr(6).layers.direct.text,/plague/);
        assert.match(mt(22).layers.direct.text,/bring them back/);
        assert.doesNotMatch(gr(18).layers.direct.text,/back/);
    }

    const jer28 = idIndex.get("mt/wlc/Jer/28/1");
    if (jer28) {
        const mt = n => idIndex.get(`mt/wlc/Jer/28/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/35/${n}`);
        for (let n = 1; n <= 17; n++) {
            const map = findMappingForMT(mt(n).id);
            assert.equal(map.relation, "equivalent");
            assert.deepEqual(map.lxx, [gr(n).id]);
        }
        const firstReading = jer28.readings[0];
        assert.equal(firstReading.ketiv.upstream_id, "24KKj");
        assert.equal(firstReading.qere.upstream_id, "24wRc");
        assert.doesNotMatch(jer28.layers.direct.text, /false prophet/);
        assert.match(gr(1).layers.direct.text, /false prophet/);
        assert.match(mt(5).layers.direct.text, /priests.*people/);
        assert.match(gr(5).layers.direct.text, /people.*priests/);
        assert.match(mt(10).layers.direct.text, /the yoke bar.*broke it/);
        assert.match(gr(10).layers.direct.text, /the collars.*broke them/);
        const contrast = gr(13);
        const grCollars = contrast.source_tokens.flatMap(token => token.components)
            .filter(c => c.surface.toLowerCase() === "κλοιοὺς");
        const enCollars = contrast.layers.direct.tokens.filter(t => t.surface === "collars");
        assert.equal(grCollars.length, 2);
        assert.equal(enCollars.length, 2);
        for (const [i, word] of enCollars.entries()) {
            const active = highlight(contrast, word.id);
            assert.ok(active.has(grCollars[i].id));
            assert.ok(!active.has(grCollars[1-i].id));
        }
        assert.match(mt(13).layers.direct.text, /you shall make iron bars/);
        assert.match(contrast.layers.direct.text, /I will make iron collars/);
        assert.match(mt(16).layers.direct.text, /spoken rebellion against Yahweh/);
        assert.doesNotMatch(gr(16).layers.direct.text, /rebellion/);
        assert.match(mt(17).layers.direct.text, /that year, in the seventh month/);
        assert.doesNotMatch(gr(17).layers.direct.text, /that year/);
    }

    const jer29 = idIndex.get("mt/wlc/Jer/29/1");
    if (jer29) {
        const mt = n => idIndex.get(`mt/wlc/Jer/29/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/36/${n}`);
        for (let n = 1; n <= 32; n++) {
            const map = findMappingForMT(mt(n).id);
            if (n >= 16 && n <= 20) {
                assert.equal(map.relation, "unmatched");
                assert.deepEqual(map.lxx, []);
                assert.equal(gr(n), undefined);
            } else {
                assert.equal(map.relation, "equivalent");
                assert.deepEqual(map.lxx, [gr(n).id]);
            }
        }
        assert.equal(mt(14).readings[0].qere.upstream_id, "24pPf");
        assert.equal(mt(18).readings[0].qere.upstream_id, "24J16");
        const read23 = mt(23).readings[0];
        assert.deepEqual(read23.ketiv.components.map(c => c.upstream_id), ["24pmm", "24ATv"]);
        assert.equal(read23.qere.upstream_id, "24xzj");
        assert.match(mt(7).layers.direct.text, /city.*on behalf of it/);
        assert.match(gr(7).layers.direct.text, /land.*for them/);
        const normalized = s => s.normalize("NFD").replace(/\p{M}/gu, "");
        const peace = gr(7);
        const sourcePeace = peace.source_tokens.flatMap(t => t.components)
            .filter(c => ["ειρηνην","ειρηνη"].includes(normalized(c.surface)));
        const englishPeace = peace.layers.direct.tokens.filter(t => t.surface === "peace");
        assert.equal(sourcePeace.length, 3);
        assert.equal(englishPeace.length, 3);
        for (const [i, token] of englishPeace.entries()) {
            const active = highlight(peace, token.id);
            assert.deepEqual(sourcePeace.map(c => active.has(c.id)), sourcePeace.map((_, j) => i === j));
        }
        assert.match(mt(11).layers.direct.text, /a future and a hope/);
        assert.match(gr(11).layers.direct.text, /a plan of peace/);
        assert.doesNotMatch(gr(11).layers.direct.text, /a future/);
        assert.match(mt(14).layers.direct.text, /restore your fortunes/);
        assert.match(gr(14).layers.direct.text, /^And I will appear to you/);
        assert.match(gr(25).layers.direct.text, /I did not send you in my name/);
        assert.match(mt(25).layers.direct.text, /you sent letters in your own name/);
        assert.match(gr(32).layers.direct.text, /they will not see/);
        assert.ok(gr(6).source_tokens.some(t => t.surface === "καὶ|"));
        assert.ok(gr(23).source_tokens.some(t => normalized(t.surface) === "συνεταξζ"));
    }

    const jer30 = idIndex.get("mt/wlc/Jer/30/1");
    if (jer30) {
        const mt = n => idIndex.get(`mt/wlc/Jer/30/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/37/${n}`);
        for (let n = 1; n <= 24; n++) {
            const m = findMappingForMT(mt(n).id);
            if ([10, 11, 22].includes(n)) {
                assert.equal(m.relation, "unmatched");
                assert.deepEqual(m.lxx, []);
                assert.equal(gr(n), undefined);
            } else if ([7, 8].includes(n)) {
                assert.equal(m.relation, "span");
                assert.deepEqual(m.mt, [mt(7).id, mt(8).id]);
                assert.deepEqual(m.lxx, [gr(7).id, gr(8).id]);
            } else if ([15, 16].includes(n)) {
                assert.equal(m.relation, "span");
                assert.deepEqual(m.mt, [mt(15).id, mt(16).id]);
                assert.deepEqual(m.lxx, [gr(16).id]);
                assert.equal(gr(15), undefined);
            } else {
                assert.equal(m.relation, "equivalent");
                assert.deepEqual(m.lxx, [gr(n).id]);
            }
        }
        assert.match(mt(7).layers.direct.text, /saved from it/);
        assert.match(gr(8).layers.direct.text, /^but he will be saved from this/);
        assert.match(mt(16).layers.direct.text, /captivity/);
        assert.match(gr(16).layers.direct.text, /eat all their flesh/);
        assert.match(mt(18).layers.direct.text, /palace/);
        assert.match(gr(18).layers.direct.text, /the people will settle/);
        const fury = gr(23);
        const src = fury.source_tokens.flatMap(t => t.components).filter(c => c.surface === "ὀργὴ");
        const en = fury.layers.direct.tokens.filter(t => t.surface === "anger");
        assert.equal(src.length, 2);
        assert.equal(en.length, 2);
        for (const [i, token] of en.entries()) {
            const active = highlight(fury, token.id);
            assert.ok(active.has(src[i].id));
            assert.ok(!active.has(src[1-i].id));
        }
    }

    const jer31 = idIndex.get("mt/wlc/Jer/31/1");
    if (jer31) {
        const mt = n => idIndex.get(`mt/wlc/Jer/31/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/38/${n}`);
        const reordered = new Map([[35,36],[36,37],[37,35]]);
        for (let n = 1; n <= 40; n++) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation, "equivalent");
            assert.deepEqual(row.lxx, [gr(reordered.get(n) ?? n).id]);
        }
        const first = gr(1);
        const marker = first.source_tokens.find(t => t.surface === "(24)");
        assert.equal(marker.kind, "punctuation");
        assert.deepEqual(marker.components, []);
        const at = first.layers.direct.tokens.find(t => t.surface === "At");
        const atLinks = highlight(first, at.id);
        assert.ok(atLinks.has(first.source_tokens.find(t => t.surface === "Ἐν").components[0].id));
        assert.ok(!atLinks.has(marker.id));
        assert.match(mt(7).layers.direct.text, /Save, Yahweh/);
        assert.match(gr(7).layers.direct.text, /Lord has saved/);
        assert.doesNotMatch(mt(8).layers.direct.text, /Passover/);
        assert.match(gr(8).layers.direct.text, /feast of Passover/);
        assert.match(mt(22).layers.direct.text, /woman will surround a man/);
        assert.match(gr(22).layers.direct.text, /new planting/);
        assert.match(mt(32).layers.direct.text, /I was their husband/);
        assert.match(gr(32).layers.direct.text, /I disregarded them/);
        assert.match(mt(33).layers.direct.text, /my instruction within them/);
        assert.match(gr(33).layers.direct.text, /my laws into their mind/);
        assert.equal(mt(21).readings[0].qere.upstream_id,"24fUh");
        assert.equal(mt(39).readings[0].qere.upstream_id,"24KUc");
        assert.equal(mt(40).readings[0].qere.upstream_id,"24s5d");
        assert.ok(mt(38).source_tokens.every(t => t.upstream_id !== "24hu2"));
        assert.match(mt(37).layers.direct.text, /I will reject/);
        assert.match(gr(35).layers.direct.text, /I do not reject/);
    }

    const jer32 = idIndex.get("mt/wlc/Jer/32/1");
    if (jer32) {
        const mt = n => idIndex.get(`mt/wlc/Jer/32/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/39/${n}`);
        for (let n = 1; n <= 44; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n === 21 || n === 22) {
                assert.equal(row.relation, "span");
                assert.deepEqual(row.mt, [mt(21).id, mt(22).id]);
                assert.deepEqual(row.lxx, [gr(21).id, gr(22).id]);
            } else {
                assert.equal(row.relation, "equivalent");
                assert.deepEqual(row.lxx, [gr(n).id]);
            }
        }
        assert.equal(jer32.readings[0].qere.upstream_id,"24mRt");
        assert.equal(mt(4).readings[0].qere.upstream_id,"24Gnb");
        assert.equal(mt(23).readings[0].qere.upstream_id,"24qeu");
        assert.equal(mt(35).readings[0].qere.upstream_id,"24jmt");
        assert.match(mt(11).layers.direct.text, /open copy/);
        assert.doesNotMatch(gr(11).layers.direct.text, /open/);
        assert.match(mt(14).layers.direct.text, /open deed.*put them/);
        assert.match(gr(14).layers.direct.text, /document that was read.*put it/);
        assert.match(mt(21).layers.direct.text, /great terror/);
        assert.match(gr(22).layers.direct.text, /^and with great visions/);
        assert.match(mt(24).layers.direct.text, /siege ramps.*pestilence/);
        assert.match(gr(24).layers.direct.text, /a crowd/);
        assert.doesNotMatch(gr(24).layers.direct.text, /pestilence/);
        assert.match(gr(25).layers.direct.text, /I wrote a document/);
        const teaching = gr(33);
        const src = teaching.source_tokens.flatMap(t => t.components).filter(c => c.surface.normalize("NFC") === "ἐδίδαξα");
        const en = teaching.layers.direct.tokens.filter(t => t.surface === "taught");
        assert.equal(src.length, 2);
        assert.equal(en.length, 2);
        for (const [i, token] of en.entries()) {
            const active = highlight(teaching, token.id);
            assert.ok(active.has(src[i].id));
            assert.ok(!active.has(src[1-i].id));
        }
        assert.match(mt(39).layers.direct.text, /one heart and one way/);
        assert.match(gr(39).layers.direct.text, /another way and another heart/);
    }

    const jer33 = idIndex.get("mt/wlc/Jer/33/1");
    if (jer33) {
        const mt = n => idIndex.get(`mt/wlc/Jer/33/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/40/${n}`);
        for (let n = 1; n <= 26; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n <= 13) {
                assert.equal(row.relation, "equivalent");
                assert.deepEqual(row.lxx, [gr(n).id]);
            } else {
                assert.equal(row.relation, "unmatched");
                assert.deepEqual(row.lxx, []);
                assert.equal(gr(n), undefined);
            }
        }
        assert.equal(mt(8).readings[0].qere.upstream_id,"24HJr");
        assert.equal(mt(26).readings[0].ketiv.upstream_id,"24enK");
        assert.equal(mt(26).readings[0].qere.upstream_id,"24K5U");
        assert.match(mt(3).layers.direct.text, /inaccessible things/);
        assert.match(gr(3).layers.direct.text, /strong things/);
        assert.match(mt(8).layers.direct.text, /I will forgive/);
        assert.match(gr(8).layers.direct.text, /certainly not remember/);
        assert.match(mt(15).layers.direct.text, /a righteous Branch/);
        assert.match(mt(18).layers.direct.text, /the Levites/);
        for (const verse of [mt(11),gr(11)]) {
            const normalize = s => s.normalize("NFD").replace(/\p{M}/gu,"");
            const forms = ["קול","φωνη"];
            const src = verse.source_tokens.flatMap(t => t.components)
                .filter(c => forms.includes(normalize(c.surface)));
            const en = verse.layers.direct.tokens.filter(t => t.surface === "sound");
            assert.equal(src.length,5);
            assert.equal(en.length,5);
            for (const [i,token] of en.entries()) {
                const active = highlight(verse,token.id);
                assert.deepEqual(src.map(c => active.has(c.id)),src.map((_,j) => i === j));
            }
        }
        assert.match(mt(11).layers.direct.text,/bring thanksgiving/);
        assert.match(gr(11).layers.direct.text,/bring in gifts/);
    }

    const jer34 = idIndex.get("mt/wlc/Jer/34/1");
    if (jer34) {
        const mt = n => idIndex.get(`mt/wlc/Jer/34/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/41/${n}`);
        for (let n = 1; n <= 22; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n === 10 || n === 11) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(10).id,mt(11).id]);
                assert.deepEqual(row.lxx,[gr(10).id,gr(11).id]);
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        assert.equal(mt(11).readings[0].ketiv.upstream_id,"24a1E");
        assert.equal(mt(11).readings[0].qere.upstream_id,"249Ga");
        assert.equal(mt(17).readings[0].qere.upstream_id,"24L7e");
        assert.match(mt(14).layers.direct.text,/end of seven years.*serve you six years/);
        assert.match(gr(14).layers.direct.text,/When six years.*serves you six years/);
        assert.match(mt(18).layers.direct.text,/cut into two.*between its pieces/);
        assert.doesNotMatch(gr(18).layers.direct.text,/cut into two/);
        assert.ok(gr(16).source_tokens.some(t => t.surface === "ἐβεβηλώσατε"));
        assert.ok(gr(18).source_tokens.some(t => t.surface === "παρεληλυθότας"));
        for (const [verse,word,form] of [[mt(17),"liberty","דרור"],[gr(17),"release","αφεσιν"]]) {
            const normalize = s => s.normalize("NFD").replace(/\p{M}/gu,"");
            const src = verse.source_tokens.flatMap(t => t.components).filter(c => normalize(c.surface) === form);
            const en = verse.layers.direct.tokens.filter(t => t.surface === word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i, token] of en.entries()) {
                const active = highlight(verse,token.id);
                assert.ok(active.has(src[i].id));
                assert.ok(!active.has(src[1-i].id));
            }
        }
        assert.match(mt(22).layers.direct.text,/back to this city/);
        assert.match(gr(22).layers.direct.text,/back to this land/);
    }

    const jer35 = idIndex.get("mt/wlc/Jer/35/1");
    if (jer35) {
        const mt = n => idIndex.get(`mt/wlc/Jer/35/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/42/${n}`);
        for (let n = 1; n <= 19; n++) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"equivalent");
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(5).layers.direct.text,/bowls filled with wine and cups/);
        assert.match(gr(5).layers.direct.text,/an earthen jar of wine and cups/);
        assert.match(mt(7).layers.direct.text,/plant a vineyard/);
        assert.doesNotMatch(gr(7).layers.direct.text,/plant a vineyard/);
        assert.match(mt(11).layers.direct.text,/of Aram/);
        assert.match(gr(11).layers.direct.text,/of the Assyrians/);
        assert.match(mt(14).layers.direct.text,/to this day/);
        assert.doesNotMatch(gr(14).layers.direct.text,/to this day/);
        assert.match(mt(18).layers.direct.text,/you listened/);
        assert.match(gr(18).layers.direct.text,/the sons of Jonadab.*listened/);
        assert.match(mt(19).layers.direct.text,/all the days\./);
        assert.match(gr(19).layers.direct.text,/all the days of the earth/);
        for (const [verse,forms,english] of [
            [mt(14),["דברתי","דבר"],["spoke","speaking"]],
            [gr(14),["ελαλησα","ελαλησα"],["spoke","spoke"]],
            [mt(17),["דברתי","דברתי"],["pronounced","spoke"]],
        ]) {
            const normalize = s => s.normalize("NFD").replace(/\p{M}/gu,"");
            const src = verse.source_tokens.flatMap(t => t.components)
                .filter(c => forms.includes(normalize(c.surface)));
            const en = verse.layers.direct.tokens.filter(t => english.includes(t.surface));
            assert.deepEqual(src.map(c => normalize(c.surface)),forms);
            assert.deepEqual(en.map(t => t.surface),english);
            for (const [i,token] of en.entries()) {
                const active = highlight(verse,token.id);
                assert.ok(active.has(src[i].id));
                assert.ok(!active.has(src[1-i].id));
            }
        }
    }

    const jer36 = idIndex.get("mt/wlc/Jer/36/1");
    if (jer36) {
        const mt = n => idIndex.get(`mt/wlc/Jer/36/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/43/${n}`);
        for (let n = 1; n <= 32; n++) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"equivalent");
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(2).layers.direct.text,/concerning Israel/);
        assert.match(gr(2).layers.direct.text,/concerning Jerusalem/);
        assert.match(mt(9).layers.direct.text,/fifth year.*ninth month/);
        assert.match(gr(9).layers.direct.text,/eighth year.*ninth month/);
        assert.match(mt(17).layers.direct.text,/How did you write/);
        assert.match(gr(17).layers.direct.text,/Where did you write/);
        assert.ok(gr(17).source_tokens.some(t => t.surface === "ἠρώτησαν"));
        for (const word of ["Εἰσπορευόμενος","εἰσπορεύσεται"]) {
            assert.ok(gr(29).source_tokens.some(t => t.surface === word));
        }
        assert.match(mt(25).layers.direct.text,/not to burn/);
        assert.match(gr(25).layers.direct.text,/suggested burning up/);
        assert.match(mt(26).layers.direct.text,/Yahweh hid them/);
        assert.match(gr(26).layers.direct.text,/they were hidden/);
        assert.match(mt(32).layers.direct.text,/Jeremiah took another scroll/);
        assert.match(gr(32).layers.direct.text,/Baruch took another sheet/);
        for (const [verse,form,word] of [
            [mt(23),"אש","fire"],[mt(23),"אח","brazier"],
            [gr(23),"πυρ","fire"],[gr(23),"εσχαρας","brazier"],
            [gr(6),"αναγνωση","read"],
        ]) {
            const normalize = s => s.normalize("NFD").replace(/\p{M}/gu,"");
            const src = verse.source_tokens.flatMap(t => t.components)
                .filter(c => normalize(c.surface) === form);
            const en = verse.layers.direct.tokens.filter(t => t.surface === word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,token] of en.entries()) {
                const active = highlight(verse,token.id);
                assert.ok(active.has(src[i].id));
                assert.ok(!active.has(src[1-i].id));
            }
        }
    }

    const jer37 = idIndex.get("mt/wlc/Jer/37/1");
    if (jer37) {
        const mt = n => idIndex.get(`mt/wlc/Jer/37/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/44/${n}`);
        for (let n = 1; n <= 21; n++) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"equivalent");
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.equal(mt(4).readings[0].ketiv.upstream_id,"242Kx");
        assert.equal(mt(4).readings[0].qere.upstream_id,"24fJr");
        assert.equal(mt(19).readings[0].ketiv.upstream_id,"24EvC");
        assert.equal(mt(19).readings[0].qere.upstream_id,"24sQJ");
        assert.match(mt(1).layers.direct.text,/in place of Coniah/);
        assert.match(gr(1).layers.direct.text,/instead of Joakim/);
        assert.match(mt(5).layers.direct.text,/withdrew from Jerusalem/);
        assert.match(gr(5).layers.direct.text,/went up against Jerusalem/);
        assert.match(gr(11).layers.direct.text,/went up away from Jerusalem/);
        assert.match(mt(12).layers.direct.text,/to take a share/);
        assert.match(gr(12).layers.direct.text,/to buy/);
        assert.match(mt(20).layers.direct.text,/do not send me back/);
        assert.match(gr(20).layers.direct.text,/why do you send me back/);
        assert.match(gr(21).layers.direct.text,/house of detention.*court of the guard/);
        const verse = mt(21);
        const normalize = s => s.normalize("NFD").replace(/\p{M}/gu,"");
        for (const [form,word] of [["חצר","court"],["מטרה","guard"]]) {
            const src = verse.source_tokens.flatMap(t => t.components)
                .filter(c => normalize(c.surface) === form);
            const en = verse.layers.direct.tokens.filter(t => t.surface === word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,token] of en.entries()) {
                const active = highlight(verse,token.id);
                assert.ok(active.has(src[i].id));
                assert.ok(!active.has(src[1-i].id));
            }
        }
    }

    const jer38 = idIndex.get("mt/wlc/Jer/38/1");
    if (jer38) {
        const mt = n => idIndex.get(`mt/wlc/Jer/38/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/45/${n}`);
        for (let n = 1; n <= 28; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n === 6 || n === 7) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(6).id,mt(7).id]);
                assert.deepEqual(row.lxx,[gr(6).id,gr(7).id]);
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        assert.equal(mt(2).readings[0].ketiv.upstream_id,"24bXn");
        assert.equal(mt(2).readings[0].qere.upstream_id,"2411s");
        assert.equal(mt(11).readings[0].ketiv.upstream_id,"24htK");
        assert.equal(mt(11).readings[0].qere.upstream_id,"24srU");
        assert.equal(mt(16).readings[0].ketiv.upstream_id,"24Xr8");
        assert.equal(mt(16).readings[0].qere,null);
        assert.equal(mt(16).readings[0].display,"ketiv");
        const written = mt(16).source_tokens.find(t => t.upstream_id === "24Xr8");
        assert.equal(written.surface,"את");
        assert.ok(written.components.every(c => !mt(16).edges.some(e =>
            e.target_layer === "direct" && e.source_ids.includes(c.id))));
        assert.match(gr(7).source_text,/⁷/);
        assert.ok(!gr(7).source_tokens.flatMap(t => t.components).some(c => c.surface.includes("⁷")));
        assert.match(mt(2).layers.direct.text,/by plague/);
        assert.doesNotMatch(gr(2).layers.direct.text,/plague/);
        assert.match(mt(12).layers.direct.text,/under your armpits/);
        assert.doesNotMatch(gr(12).layers.direct.text,/armpits/);
        assert.match(mt(23).layers.direct.text,/you will burn this city/);
        assert.match(gr(23).layers.direct.text,/this city will be burned/);
        assert.match(mt(25).layers.direct.text,/you spoke to the king.*the king say to you/);
        assert.match(gr(25).layers.direct.text,/the king spoke to you.*the king say to you/);
        assert.match(gr(27).layers.direct.text,/a word of the Lord had not been heard/);
        const verse = gr(25);
        const src = verse.source_tokens.flatMap(t => t.components)
            .filter(c => c.surface.normalize("NFD").replace(/\p{M}/gu,"") === "ελαλησεν");
        const en = verse.layers.direct.tokens.filter(t => ["spoke","say"].includes(t.surface) &&
            src.some(c => highlight(verse,t.id).has(c.id)));
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,token] of en.entries()) {
            const active = highlight(verse,token.id);
            assert.ok(active.has(src[i].id));
            assert.ok(!active.has(src[1-i].id));
        }
    }

    const jer39 = idIndex.get("mt/wlc/Jer/39/1");
    if (jer39) {
        const mt = n => idIndex.get(`mt/wlc/Jer/39/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/46/${n}`);
        for (let n = 1; n <= 18; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n >= 4 && n <= 13) {
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
                assert.equal(gr(n),undefined);
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        assert.equal(mt(12).readings[0].ketiv.upstream_id,"249iA");
        assert.equal(mt(12).readings[0].qere,null);
        assert.equal(mt(16).readings[0].ketiv.upstream_id,"24LMb");
        assert.equal(mt(16).readings[0].qere.upstream_id,"24tzm");
        const small = mt(13).source_tokens.find(t => t.upstream_id === "24T8V");
        assert.match(small.surface,/ן֙$/u);
        assert.match(mt(1).layers.direct.text,/ninth year.*tenth month/);
        assert.match(gr(1).layers.direct.text,/ninth month/);
        assert.doesNotMatch(gr(1).layers.direct.text,/ninth year/);
        assert.match(mt(14).layers.direct.text,/to the house/);
        assert.doesNotMatch(gr(14).layers.direct.text,/to the house/);
        assert.match(mt(18).layers.direct.text,/as plunder/);
        assert.match(gr(18).layers.direct.text,/as a gain/);
        const verse = mt(3);
        const src = verse.source_tokens.flatMap(t => t.components)
            .filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")==="נרגל");
        const en = verse.layers.direct.tokens.filter(t=>t.surface==="Nergal-sharezer");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,token] of en.entries()) {
            const active = highlight(verse,token.id);
            assert.ok(active.has(src[i].id));
            assert.ok(!active.has(src[1-i].id));
        }
    }

    const jer40 = idIndex.get("mt/wlc/Jer/40/1");
    if (jer40) {
        const mt = n => idIndex.get(`mt/wlc/Jer/40/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/47/${n}`);
        for (let n = 1; n <= 16; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n === 4 || n === 5) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(4).id,mt(5).id]);
                assert.deepEqual(row.lxx,[gr(4).id,gr(5).id]);
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        for (const [n,k,q] of [[3,"24DfV","242Lg"],[8,"24MkT","24sir"],[16,"24QRV","249Tk"]]) {
            assert.equal(mt(n).readings[0].ketiv.upstream_id,k);
            assert.equal(mt(n).readings[0].qere.upstream_id,q);
        }
        assert.match(mt(1).layers.direct.text,/from Ramah/);
        assert.match(gr(1).layers.direct.text,/from Daman/);
        assert.match(mt(5).layers.direct.text,/a ration and a gift/);
        assert.match(gr(5).layers.direct.text,/gifts/);
        assert.match(mt(9).layers.direct.text,/fear serving the Chaldeans/);
        assert.match(gr(9).layers.direct.text,/fear the servants of the Chaldeans/);
        assert.doesNotMatch(mt(12).layers.direct.text,/oil/);
        assert.match(gr(12).layers.direct.text,/oil/);
        const verse = gr(5);
        const fused = verse.source_tokens.find(t=>t.surface==="Ἰούδαεἰς");
        assert.deepEqual(fused.components.map(c=>c.surface),["Ἰούδα","εἰς"]);
        const ja = verse.layers.direct.tokens.filter(t=>t.surface==="Juda");
        assert.equal(ja.length,2);
        assert.ok(!highlight(verse,ja[0].id).has(fused.components[0].id));
        assert.ok(highlight(verse,ja[1].id).has(fused.components[0].id));
        assert.ok(!highlight(verse,ja[1].id).has(fused.components[1].id));
        const ta = verse.layers.direct.tokens.filter(t=>t.surface==="to" && highlight(verse,t.id).has(fused.components[1].id));
        assert.equal(ta.length,1);
        assert.ok(!highlight(verse,ta[0].id).has(fused.components[0].id));
        const eye = mt(4);
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        const src=eye.source_tokens.flatMap(t=>t.components).filter(c=>["עיני","עינ"].includes(norm(c.surface)));
        const en=eye.layers.direct.tokens.filter(t=>t.surface==="eyes");
        assert.equal(src.length,4);
        assert.equal(en.length,4);
        for (const [i,t] of en.entries()) {
            assert.deepEqual(src.map(c=>highlight(eye,t.id).has(c.id)),src.map((_,j)=>i===j));
        }
    }

    const jer41 = idIndex.get("mt/wlc/Jer/41/1");
    if (jer41) {
        const mt = n => idIndex.get(`mt/wlc/Jer/41/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/48/${n===11?"11s":n}`);
        for (let n = 1; n <= 18; n++) {
            const row = findMappingForMT(mt(n).id);
            const span = n === 2 || n === 3 ? [2,3] : n === 13 || n === 14 ? [13,14] : null;
            if (span) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,span.map(i=>mt(i).id));
                assert.deepEqual(row.lxx,span.map(i=>gr(i).id));
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        assert.equal(mt(17).readings[0].ketiv.upstream_id,"24hJ4");
        assert.equal(mt(17).readings[0].qere.upstream_id,"24aMS");
        assert.ok(!idIndex.has("lxx/swete/Jer/48/11"));
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="δυνάμεαως"));
        assert.match(gr(15).source_text,/καὶ᾿/);
        assert.equal(gr(15).source_tokens.find(t=>t.surface==="καὶ")?.kind,"word");
        assert.ok(gr(15).source_tokens.some(t=>t.kind==="punctuation" && t.surface==="᾿"));
        assert.match(mt(5).layers.direct.text,/Shiloh.*grain offering/);
        assert.match(gr(5).layers.direct.text,/Salem.*manna/);
        assert.match(mt(6).layers.direct.text,/weeping as he went/);
        assert.match(gr(6).layers.direct.text,/They were going and were weeping/);
        assert.match(mt(13).layers.direct.text,/they rejoiced/);
        assert.doesNotMatch(gr(13).layers.direct.text,/rejoiced/);
        assert.match(mt(17).layers.direct.text,/Chimham/);
        assert.match(gr(17).layers.direct.text,/Gaberochamaa/);
        const verse = mt(10);
        const normalize=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        const src=verse.source_tokens.flatMap(t=>t.components).filter(c=>["ישב","ישבה"].includes(normalize(c.surface)));
        const en=verse.layers.direct.tokens.filter(t=>t.surface==="captive");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for (const [i,t] of en.entries()) {
            assert.deepEqual(src.map(c=>highlight(verse,t.id).has(c.id)),src.map((_,j)=>i===j));
        }
    }

    const jer42 = idIndex.get("mt/wlc/Jer/42/1");
    if (jer42) {
        const mt = n => idIndex.get(`mt/wlc/Jer/42/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/49/${n}`);
        for (let n = 1; n <= 22; n++) {
            const row = findMappingForMT(mt(n).id);
            const span = n === 1 || n === 2 ? [1,2] : n === 19 || n === 20 ? [19,20] : null;
            if (span) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,span.map(i=>mt(i).id));
                assert.deepEqual(row.lxx,span.map(i=>gr(i).id));
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        assert.equal(mt(6).readings[0].ketiv.upstream_id,"248yL");
        assert.equal(mt(6).readings[0].qere.upstream_id,"24JrR");
        assert.equal(mt(20).readings[0].ketiv.upstream_id,"24mjk");
        assert.equal(mt(20).readings[0].qere.upstream_id,"24NKg");
        assert.match(mt(1).layers.direct.text,/Jezaniah/);
        assert.match(gr(1).layers.direct.text,/Azarias/);
        assert.match(mt(10).layers.direct.text,/I have relented/);
        assert.match(gr(10).layers.direct.text,/I am at rest/);
        assert.match(mt(12).layers.direct.text,/he will return you/);
        assert.match(gr(12).layers.direct.text,/I will return you/);
        assert.match(gr(17).layers.direct.text,/foreigners/);
        for (const n of [17,22]) {
            assert.match(mt(n).layers.direct.text,/plague/);
            assert.doesNotMatch(gr(n).layers.direct.text,/plague/);
        }
        assert.ok(gr(19).source_tokens.some(t=>t.surface==="γνώσεσθ"));
        for (const [verse,forms] of [[mt(6),["קול"]],[gr(6),["φωνην","φωνης"]]]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
            const src=verse.source_tokens.flatMap(t=>t.components).filter(c=>forms.includes(norm(c.surface)));
            const en=verse.layers.direct.tokens.filter(t=>t.surface==="voice");
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,t] of en.entries()) {
                assert.deepEqual(src.map(c=>highlight(verse,t.id).has(c.id)),src.map((_,j)=>i===j));
            }
        }
    }

    const jer43 = idIndex.get("mt/wlc/Jer/43/1");
    if (jer43) {
        const mt = n => idIndex.get(`mt/wlc/Jer/43/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/50/${n}`);
        for (let n = 1; n <= 13; n++) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"equivalent");
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        for (const [n,k,q] of [[10,"24yxi","24GLo"],[11,"24cPQ","24cbW"]]) {
            assert.equal(mt(n).readings[0].ketiv.upstream_id,k);
            assert.equal(mt(n).readings[0].qere.upstream_id,q);
        }
        assert.match(mt(10).layers.direct.text,/I will set his throne.*I hid.*his canopy/);
        assert.match(gr(10).layers.direct.text,/he will set his throne.*you hid.*raise the arms/);
        assert.match(mt(12).layers.direct.text,/I will kindle.*wrap the land of Egypt around himself/);
        assert.match(gr(12).layers.direct.text,/he will kindle.*delouse the land of Egypt/);
        assert.match(mt(13).layers.direct.text,/Beth-shemesh/);
        assert.match(gr(13).layers.direct.text,/City of the Sun.*On/);
        assert.ok(gr(8).source_tokens.some(t=>t.surface==="λθγος"));
        assert.ok(gr(9).source_tokens.some(t=>t.surface==="oύδα"));
        assert.ok(gr(11).source_tokens.some(t=>t.surface==="όομφαίαν"));
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        for (const [verse,form,word] of [
            [mt(11),/^מות$/,"death"],[gr(11),/^θανατον$/,"death"],
            [mt(11),/^חרב$/,"sword"],[gr(11),/ομφαιαν$/,"sword"],
        ]) {
            const src=verse.source_tokens.flatMap(t=>t.components).filter(c=>form.test(norm(c.surface)));
            const en=verse.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [i,t] of en.entries()) {
                assert.deepEqual(src.map(c=>highlight(verse,t.id).has(c.id)),src.map((_,j)=>i===j));
            }
        }
    }

    const jer44 = idIndex.get("mt/wlc/Jer/44/1");
    if (jer44) {
        const mt = n => idIndex.get(`mt/wlc/Jer/44/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/51/${n}`);
        for (let n = 1; n <= 30; n++) {
            const row = findMappingForMT(mt(n).id);
            if (n === 11 || n === 12) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(11).id,mt(12).id]);
                assert.deepEqual(row.lxx,[gr(11).id,gr(12).id]);
            } else {
                assert.equal(row.relation,"equivalent");
                assert.deepEqual(row.lxx,[gr(n).id]);
            }
        }
        assert.match(mt(1).layers.direct.text,/Memphis/);
        assert.doesNotMatch(gr(1).layers.direct.text,/Memphis/);
        assert.match(mt(6).layers.direct.text,/cities of Judah.*streets of Jerusalem/);
        assert.match(gr(6).layers.direct.text,/gates of Juda.*outside Jerusalem/);
        assert.match(mt(13).layers.direct.text,/plague/);
        assert.doesNotMatch(gr(13).layers.direct.text,/plague/);
        assert.match(mt(19).layers.direct.text,/form an image of her/);
        assert.doesNotMatch(gr(19).layers.direct.text,/form an image/);
        assert.match(mt(25).layers.direct.text,/You and your wives/);
        assert.match(gr(25).layers.direct.text,/You women/);
        assert.match(mt(28).layers.direct.text,/mine or theirs/);
        assert.doesNotMatch(gr(28).layers.direct.text,/mine or theirs/);
        assert.match(mt(30).layers.direct.text,/his enemies/);
        assert.match(gr(30).layers.direct.text,/his enemy/);
        for (const [verse,forms,count] of [
            [mt(25),["נדרי"],3],
            [gr(25),["ομολογιας","ομολογιαις"],2],
        ]) {
            const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
            const src=verse.source_tokens.flatMap(t=>t.components).filter(c=>forms.includes(norm(c.surface)));
            const en=verse.layers.direct.tokens.filter(t=>t.surface==="vows");
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for (const [i,t] of en.entries()) {
                assert.deepEqual(src.map(c=>highlight(verse,t.id).has(c.id)),src.map((_,j)=>i===j));
            }
        }
    }


    const jer45 = idIndex.get("mt/wlc/Jer/45/1");
    if (jer45) {
        const mt = n => idIndex.get(`mt/wlc/Jer/45/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/51/${n}`);
        for (let n = 1; n <= 5; n++) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"equivalent");
            assert.deepEqual(row.lxx,[gr(n+30).id]);
        }
        for (const word of ["λγγος","δν","λθγους","Ἰοόδα"])
            assert.ok(gr(31).source_tokens.some(t => t.surface === word));
        assert.match(mt(2).layers.direct.text,/God of Israel/);
        assert.doesNotMatch(gr(32).layers.direct.text,/God of Israel/);
        assert.match(mt(3).layers.direct.text,/I am weary with my groaning/);
        assert.match(gr(33).layers.direct.text,/I slept amid groans/);
        assert.match(mt(4).layers.direct.text,/the whole land/);
        assert.doesNotMatch(gr(34).layers.direct.text,/the whole land/);
        assert.match(mt(5).layers.direct.text,/as plunder/);
        assert.match(gr(35).layers.direct.text,/as a gain/);
        const alas = gr(33).layers.direct.tokens.filter(t => /^alas$/i.test(t.surface));
        const cries = gr(33).source_tokens.flatMap(t => t.components)
            .filter(c => ["Οἶμοι","ομιοι"].includes(c.surface));
        assert.equal(alas.length,2);
        assert.equal(cries.length,2);
        for (const [i,t] of alas.entries())
            assert.deepEqual(cries.map(c=>highlight(gr(33),t.id).has(c.id)),cries.map((_,j)=>i===j));
    }


    const jer46 = idIndex.get("mt/wlc/Jer/46/1");
    if (jer46) {
        const mt = n => idIndex.get(`mt/wlc/Jer/46/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/26/${n}`);
        for (const n of [1,26]) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"unmatched");
            assert.deepEqual(row.lxx,[]);
        }
        for (const [first,last,greek] of [[6,7,[6]],[22,23,[22,23]]]) {
            for (const n of [first,last]) {
                const row = findMappingForMT(mt(n).id);
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(first).id,mt(last).id]);
                assert.deepEqual(row.lxx,greek.map(n=>gr(n).id));
            }
        }
        assert.ok(gr(2).source_tokens.some(t=>t.surface==="βασι"));
        assert.ok(gr(2).source_tokens.some(t=>t.surface==="λεὺς"));
        assert.equal(mt(11).readings[0].ketiv.upstream_id,"24Uzp");
        assert.equal(mt(11).readings[0].qere.upstream_id,"24RTA");
        assert.match(mt(11).layers.direct.text,/I multiplied/);
        assert.match(gr(11).layers.direct.text,/you multiplied/);
        assert.doesNotMatch(mt(15).layers.direct.text,/Apis/);
        assert.match(gr(15).layers.direct.text,/Apis/);
        assert.match(gr(16).layers.direct.text,/the Greek sword/);
        assert.match(mt(20).layers.direct.text,/gadfly/);
        assert.match(gr(20).layers.direct.text,/detachment/);
        assert.match(gr(28).layers.direct.text,/The fearless and delicate one was handed over/);
        const pharaoh = mt(25).layers.direct.tokens.filter(t => t.surface==="Pharaoh");
        const source = mt(25).source_tokens.flatMap(t => t.components)
            .filter(c => c.surface.normalize("NFD").replace(/\p{M}/gu,"")==="פרעה");
        assert.equal(pharaoh.length,2);
        assert.equal(source.length,2);
        for (const [i,t] of pharaoh.entries())
            assert.deepEqual(source.map(c=>highlight(mt(25),t.id).has(c.id)),source.map((_,j)=>i===j));
    }


    const jer47 = idIndex.get("mt/wlc/Jer/47/1");
    if (jer47) {
        const mt = n => idIndex.get(`mt/wlc/Jer/47/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/29/${n}`);
        assert.deepEqual(findMappingForMT(mt(1).id).lxx,[gr("1/p1").id]);
        assert.deepEqual(findMappingForMT(mt(2).id).lxx,[gr("1/p2").id,gr(2).id]);
        for (const n of [5,6]) {
            const row = findMappingForMT(mt(n).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,[mt(5).id,mt(6).id]);
            assert.deepEqual(row.lxx,[gr(5).id,gr(6).id]);
        }
        for (const [verse,marker,word] of [[gr("1/p2"),"(2)","Τάδε"],[gr(6),"(⁶)","ἡ"]]) {
            assert.ok(verse.source_text.includes(marker+word));
            const label = verse.source_tokens.find(t=>t.surface.trim()===marker);
            const lex = verse.source_tokens.find(t=>t.surface===word);
            assert.equal(label.kind,"punctuation");
            assert.equal(lex.kind,"word");
            assert.equal(label.end,lex.start);
            assert.deepEqual(label.components,[]);
        }
        assert.match(mt(1).layers.direct.text,/before Pharaoh struck Gaza/);
        assert.doesNotMatch(gr("1/p1").layers.direct.text,/Pharaoh|Gaza/);
        assert.match(mt(4).layers.direct.text,/Caphtor/);
        assert.doesNotMatch(gr(4).layers.direct.text,/Caphtor/);
        assert.match(gr(4).layers.direct.text,/I will destroy Tyre and Sidon/);
        assert.match(gr(5).layers.direct.text,/Enakeim/);
        assert.match(mt(6).layers.direct.text,/be still/);
        assert.match(gr(6).layers.direct.text,/be lifted/);
        const en=gr(6).layers.direct.tokens.filter(t=>/^how$/i.test(t.surface));
        const src=gr(6).source_tokens.flatMap(t=>t.components).filter(c=>c.surface==="ἕως");
        assert.equal(en.length,2);
        assert.equal(src.length,2);
        for (const [i,t] of en.entries())
            assert.deepEqual(src.map(c=>highlight(gr(6),t.id).has(c.id)),src.map((_,j)=>i===j));
    }


    const jer48 = idIndex.get("mt/wlc/Jer/48/1");
    if (jer48) {
        const mt = n => idIndex.get(`mt/wlc/Jer/48/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/31/${n}`);
        assert.deepEqual(findMappingForMT(mt(1).id).lxx,[gr("1/p1").id,gr("1/p2").id]);
        for (let n=2;n<=44;n++)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const n of [45,46,47]) {
            assert.equal(findMappingForMT(mt(n).id).relation,"unmatched");
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[]);
        }
        for (const [n,ids] of [
            [4,[["24qG7","24zaA"]]],[5,[["248sB","24Khg"]]],
            [7,[["24bWA","24snw"],["24M3t","24Ydf"]]],[18,[["246LG","24MLT"]]],
            [20,[["246JY","247z2"],["24oLj","24cLh"]]],[21,[["249oa","24Hdc"]]],
            [27,[["24xX6","24teg"]]],[44,[["24PtS","24Rwm"]]],
        ]) assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),ids);
        assert.match(mt(6).layers.direct.text,/shrub/);
        assert.match(gr(6).layers.direct.text,/wild donkey/);
        assert.match(mt(11).layers.direct.text,/rested upon his lees/);
        assert.match(gr(11).layers.direct.text,/trusting in his glory/);
        assert.match(mt(26).layers.direct.text,/wallow in his vomit/);
        assert.match(gr(26).layers.direct.text,/strike with his hand/);
        assert.match(gr(33).layers.direct.text,/morning.*evening/);
        assert.match(mt(43).layers.direct.text,/Terror and pit and snare/);
        assert.match(gr(43).layers.direct.text,/snare and terror and pit/);
        const en=mt(33).layers.direct.tokens.filter(t=>t.surface==="shout");
        const src=mt(33).source_tokens.flatMap(t=>t.components)
            .filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")==="הידד");
        assert.equal(en.length,3);
        assert.equal(src.length,3);
        for (const [i,t] of en.entries())
            assert.deepEqual(src.map(c=>highlight(mt(33),t.id).has(c.id)),src.map((_,j)=>i===j));
    }


    const jer49 = idIndex.get("mt/wlc/Jer/49/1");
    if (jer49) {
        const mt = n => idIndex.get(`mt/wlc/Jer/49/${n}`);
        const gr = (c,n) => idIndex.get(`lxx/swete/Jer/${c}/${n}`);
        for (const [n,c,v] of [[1,30,1],[7,29,8],[23,30,12],[28,30,6]]) {
            const row=findMappingForMT(mt(n).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.lxx,[gr(c,`${v}/p1`).id,gr(c,`${v}/p2`).id]);
        }
        assert.equal(findMappingForMT(mt(6).id).relation,"unmatched");
        assert.deepEqual(findMappingForMT(mt(6).id).lxx,[]);
        const edom = findMappingForMT(mt(10).id);
        assert.deepEqual(edom.mt,[mt(10).id,mt(11).id]);
        assert.deepEqual(edom.lxx,[gr(29,11).id,gr(29,12).id]);
        const elam = findMappingForMT(mt(34).id);
        assert.equal(elam.relation,"span");
        assert.deepEqual(elam.mt,[34,35,36,37,38,39].map(n=>mt(n).id));
        assert.deepEqual(elam.lxx,[14,15,16,17,18,19].map(n=>gr(25,n).id).concat(gr(26,1).id));
        assert.match(gr(26,1).layers.direct.text,/Zedekiah/);
        assert.match(mt(1).layers.direct.text,/Gad/);
        assert.match(gr(30,"1/p2").layers.direct.text,/Melchol.*Galaad/);
        assert.match(mt(3).layers.direct.text,/Ai is devastated/);
        assert.doesNotMatch(gr(30,3).layers.direct.text,/\bAi\b/);
        assert.match(mt(21).layers.direct.text,/was heard at the Sea of Reeds/);
        assert.match(gr(29,22).layers.direct.text,/was not heard/);
        assert.match(mt(33).layers.direct.text,/jackals/);
        assert.match(gr(30,11).layers.direct.text,/birds/);
        for (const [n,ids] of [
            [25,[["24kPH","249XL"]]],[28,[["24awP","249Xm"]]],
            [30,[["24fNd","24e1F"]]],[36,[["24dWq","246gu"]]],
            [39,[["247YJ","249Jg"],["24ETP","241No"]]],
        ]) assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),ids);
    }


    const jer50 = idIndex.get("mt/wlc/Jer/50/1");
    if (jer50) {
        const mt = n => idIndex.get(`mt/wlc/Jer/50/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/27/${n}`);
        for (let n=1;n<=46;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n>=36 && n<=38) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[36,37,38].map(n=>mt(n).id));
                assert.deepEqual(row.lxx,[36,37,38].map(n=>gr(n).id));
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        for (const [n,ids] of [
            [6,[["24Wn3","24K4p"],["24eGE","24sjy"]]],[8,[["244nj","24BBy"]]],
            [11,[["24xuL","24Pdb"],["249cJ","24Tum"],["247M5","24zT5"],["244tT","24EJj"]]],
            [15,[["24Euc","24bRx"]]],[44,[["24pkp","24eYS"]]]
        ]) assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),ids);
        assert.ok(mt(29).notes.some(note=>note.includes("24CRs")));
        assert.ok(!mt(29).source_tokens.some(t=>t.upstream_id==="24CRs"));
        assert.match(mt(8).layers.direct.text,/he-goats/);
        assert.match(gr(8).layers.direct.text,/serpents/);
        assert.match(mt(19).layers.direct.text,/Bashan/);
        assert.doesNotMatch(gr(19).layers.direct.text,/Bashan/);
        assert.match(mt(28).layers.direct.text,/vengeance for his temple/);
        assert.doesNotMatch(gr(28).layers.direct.text,/temple/);
        assert.match(mt(38).layers.direct.text,/A drought/);
        assert.match(gr(38).layers.direct.text,/Upon her water/);
        const en=mt(2).layers.direct.tokens.filter(t=>t.surface==="heard");
        const src=mt(2).source_tokens.flatMap(t=>t.components)
            .filter(c=>c.surface.normalize("NFD").replace(/\p{M}/gu,"")==="השמיעו");
        assert.equal(en.length,2);
        assert.equal(src.length,2);
        for (const [i,t] of en.entries())
            assert.deepEqual(src.map(c=>highlight(mt(2),t.id).has(c.id)),src.map((_,j)=>i===j));
    }


    const jer51 = idIndex.get("mt/wlc/Jer/51/1");
    if (jer51) {
        const mt = n => idIndex.get(`mt/wlc/Jer/51/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/28/${n}`);
        for (let n=1;n<=64;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n>=45&&n<=48) {
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
                assert.equal(gr(n),undefined);
            } else if ([21,22,31,32].includes(n)) {
                const first=n<30?21:31;
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(first).id,mt(first+1).id]);
                assert.deepEqual(row.lxx,[gr(first).id,gr(first+1).id]);
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        const repeat=mt(3).readings[0];
        assert.equal(repeat.ketiv.upstream_id,"24ooM");
        assert.equal(repeat.ketiv.surface,"ידרך");
        assert.equal(repeat.qere,null);
        for (const [n,ids] of [
            [9,[["24XAv","24snx"]]],[13,[["24wKv","24Xh2"]]],
            [34,[["24VBi","24fqc"],["24uEY","24QAy"],["24KaQ","24BMJ"],["244yn","24GLM"],["24Eok","2464g"]]],
        ]) assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),ids);
        for (const [v,english,source,count] of [[mt(34),"us","נו",5],[gr(34),"me","με",4]]) {
            const en=v.layers.direct.tokens.filter(t=>t.surface===english);
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface===source);
            assert.equal(en.length,count);
            assert.equal(src.length,count);
            for (const [i,t] of en.entries())
                assert.deepEqual(src.map(c=>highlight(v,t.id).has(c.id)),src.map((_,j)=>i===j));
        }
        assert.match(mt(11).layers.direct.text,/vengeance for his temple/);
        assert.match(gr(11).layers.direct.text,/vengeance for his people/);
        assert.match(mt(16).layers.direct.text,/wind from his stores/);
        assert.match(gr(16).layers.direct.text,/light from his stores/);
        assert.match(mt(59).layers.direct.text,/official of lodging/);
        assert.match(gr(59).layers.direct.text,/official of gifts/);
        assert.match(mt(64).layers.direct.text,/Thus far are the words of Jeremiah/);
        assert.doesNotMatch(gr(64).layers.direct.text,/words of Jeremiah/);
    }

    const jer52 = idIndex.get("mt/wlc/Jer/52/1");
    if (jer52) {
        const mt = n => idIndex.get(`mt/wlc/Jer/52/${n}`);
        const gr = n => idIndex.get(`lxx/swete/Jer/52/${n}`);
        for (let n=1;n<=34;n++) {
            const row=findMappingForMT(mt(n).id);
            if ([2,3,15,28,29,30].includes(n)) {
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
                assert.equal(gr(n),undefined);
            } else if (n===8||n===9) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(8).id,mt(9).id]);
                assert.deepEqual(row.lxx,[gr(8).id]);
                assert.equal(gr(9),undefined);
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        const markIndex=gr(8).source_tokens.findIndex(t=>t.surface.endsWith("⁹"));
        assert.ok(markIndex>=0);
        const mark=gr(8).source_tokens[markIndex], next=gr(8).source_tokens[markIndex+1];
        assert.equal(mark.kind,"punctuation");
        assert.deepEqual(mark.components,[]);
        assert.equal(next.surface,"καὶ");
        assert.equal(mark.end,next.start);
        assert.match(gr(8).source_text,/⁹καὶ/);
        for (const [n,ids] of [
            [1,["242Pm","24v3H"]],[11,["24nWx","24JoE"]],[21,["24kWd","24GkJ"]],
            [31,["24ph4","24Bxf"]],[32,["24vD8","24chJ"]],
        ]) assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[ids]);
        for (const [v,word] of [[mt(21),"eighteen"],[gr(21),"thirty-five"]]) {
            assert.ok(v.layers.direct.text.includes(word+" cubits"));
            assert.match(v.layers.direct.text,/cord of twelve cubits/);
        }
        assert.match(mt(11).layers.direct.text,/house of custody/);
        assert.match(gr(11).layers.direct.text,/house of a mill/);
        assert.match(mt(31).layers.direct.text,/twenty-fifth/);
        assert.match(gr(31).layers.direct.text,/twenty-fourth/);
        assert.match(gr(31).layers.direct.text,/sheared him/);
        assert.match(mt(34).layers.direct.text,/all the days of his life/);
        assert.doesNotMatch(gr(34).layers.direct.text,/all the days of his life/);
        for (const [v,english,slot] of [[mt(19),"gold",["24bRz","24hx7"]],[mt(19),"silver",["242L2","24ruh"]],
            [gr(19),"gold",[21,22]],[gr(19),"silver",[26,27]]]) {
            const en=v.layers.direct.tokens.filter(t=>t.surface===english);
            const src=slot.map(k=>v.source_tokens.find(t=>t.id===`${v.id}/src/${k}`).components[0]);
            assert.equal(en.length,2);
            for (const [i,t] of en.entries())
                assert.deepEqual(src.map(c=>highlight(v,t.id).has(c.id)),src.map((_,j)=>i===j));
        }
    }

    const lam1 = idIndex.get("mt/wlc/Lam/1/1");
    if (lam1) {
        const mt=n=>idIndex.get(`mt/wlc/Lam/1/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Lam/1/${n}`);
        const labels=["Ἄλεφ.","Ἄλεφ.","Γἱμελ","Δάλεθ.","Ἥ","Οὐαύ","Ζάιν.",
            "Ἤθ.","Τήθ.","Ἰώθ.","Χάφ.","Αάμεδ.","Μήμ.","Nούν.","Σάμχ.",
            "Ἅιν.","Φή.","Γωδή.","Κώφ.","Ῥήχς.","Χσέν.","Θαύ."];
        assert.equal(verses.filter(v=>v.id.startsWith("lxx/swete/Lam/1/")).length,22);
        for (let n=1;n<=22;n++) {
            const greek=gr(n), row=findMappingForMT(mt(n).id);
            const actual=greek.source_tokens[0];
            assert.equal(actual.surface,labels[n-1]);
            assert.equal(actual.start,0);
            assert.equal(actual.kind,"punctuation");
            assert.deepEqual(actual.components,[]);
            assert.ok(greek.layers.direct.tokens.every(t=>!highlight(greek,t.id).has(actual.id)));
            if (n===15||n===16) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(15).id,mt(16).id]);
                assert.deepEqual(row.lxx,[gr(15).id,gr(16).id]);
            } else assert.deepEqual(row.lxx,[greek.id]);
        }
        assert.match(gr(1).notes.join(" "),/ΚAI ἐγένετο.*καὶ εἶπεν.*Jeremiah sat weeping/);
        assert.doesNotMatch(gr(1).source_text,/αἰχμαλωτισθῆναι/);
        assert.match(mt(1).layers.direct.text,/forced labor/);
        assert.match(gr(1).layers.direct.text,/tribute/);
        assert.match(mt(6).layers.direct.text,/like deer/);
        assert.match(gr(6).layers.direct.text,/like rams/);
        const grouped=mt(6).readings[0];
        assert.equal(grouped.ketiv.surface,"מן־בת");
        assert.deepEqual(grouped.ketiv.components.map(c=>c.upstream_id),["25fQr","25L7t"]);
        assert.equal(grouped.qere.upstream_id,"25A74");
        for (const [n,ids] of [[11,["25FMU","25SaV"]],[18,["25LAe","25qK3"]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[ids]);
        assert.match(gr(15).layers.direct.text,/Over these things I weep/);
        assert.match(mt(16).layers.direct.text,/Over these things I am weeping/);
        const he=mt(16), eye=he.layers.direct.tokens.filter(t=>t.surface==="eye");
        const src=he.source_tokens.flatMap(t=>t.components).filter(c=>c.surface==="עֵינִ֤"||c.surface==="עֵינִ");
        assert.equal(eye.length,2);
        assert.equal(src.length,2);
        for (const [i,t] of eye.entries())
            assert.deepEqual(src.map(c=>highlight(he,t.id).has(c.id)),src.map((_,j)=>i===j));
        assert.equal(gr(16).layers.direct.tokens.filter(t=>t.surface==="eye").length,1);
        assert.match(gr(22).layers.direct.text,/they did a gleaning/);
    }

    const lam2=idIndex.get("mt/wlc/Lam/2/1");
    if (lam2) {
        const mt=n=>idIndex.get(`mt/wlc/Lam/2/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Lam/2/${n}`);
        for (let n=1;n<=22;n++)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [n,ids] of [[2,["25xkK","25rGa"]],[14,["25pYb","25g5u"]],[19,["25dWm","25BYg"]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[ids]);
        const verse=gr(2), pos=verse.source_tokens.findIndex(t=>t.surface.endsWith("¹"));
        assert.ok(pos>=0);
        const mark=verse.source_tokens[pos], following=verse.source_tokens[pos+1];
        assert.equal(mark.kind,"punctuation");
        assert.deepEqual(mark.components,[]);
        assert.equal(following.surface,"κατεπόντισεν");
        assert.equal(mark.end,following.start);
        assert.match(verse.source_text,/¹κατεπόντισεν/);
        for (const [n,forms] of [[8,["καταπατήματος","ἡσθένησεν"]],[18,["ὀφθαλμός"]],
            [19,["ἐκλυομένων"]],[20,["θηλάζοντα"]],[21,["αίχμαλωσία"]]]) {
            for (const form of forms)
                assert.equal(gr(n).source_tokens.filter(t=>t.kind==="word"&&t.surface===form).length,1);
        }
        assert.match(mt(3).layers.direct.text,/cut off every horn/);
        assert.match(gr(3).layers.direct.text,/called together every horn/);
        assert.match(mt(11).layers.direct.text,/my liver/);
        assert.match(gr(11).layers.direct.text,/my glory/);
        assert.match(mt(13).layers.direct.text,/like the sea/);
        assert.match(gr(13).layers.direct.text,/the cup of your breaking/);
        const he=mt(5), en=he.layers.direct.tokens.filter(t=>t.surface==="swallowed");
        const lexical=he.source_tokens.flatMap(t=>t.components).filter(c=>["בִּלַּ֣ע","בִּלַּע֙"].includes(c.surface));
        assert.equal(en.length,2);
        assert.equal(lexical.length,2);
        for (const [i,t] of en.entries())
            assert.deepEqual(lexical.map(c=>highlight(he,t.id).has(c.id)),lexical.map((_,j)=>i===j));
    }

    const lam3=idIndex.get("mt/wlc/Lam/3/1");
    if (lam3) {
        const mt=n=>idIndex.get(`mt/wlc/Lam/3/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Lam/3/${n}`);
        assert.equal(verses.filter(v=>v.id.startsWith("lxx/swete/Lam/3/")).length,62);
        for (let n=1;n<=66;n++) {
            const row=findMappingForMT(mt(n).id);
            if ([22,23,24,29].includes(n)) {
                assert.equal(gr(n),undefined);
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
            } else if (n===45||n===46) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(45).id,mt(46).id]);
                assert.deepEqual(row.lxx,[gr(45).id,gr(46).id]);
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(22).layers.direct.text,/we are not consumed/);
        assert.match(mt(23).layers.direct.text,/new every morning/);
        assert.match(mt(24).layers.direct.text,/Yahweh is my portion/);
        assert.match(gr(46).source_text,/λαῶν, ⁴⁶ διήνοιξαν/);
        const marker=gr(46).source_tokens.find(t=>t.surface.endsWith("⁴⁶"));
        assert.equal(marker.kind,"punctuation");
        assert.deepEqual(marker.components,[]);
        assert.match(gr(46).layers.direct.text,/You set us in the midst of the peoples/);
        for (const [n,ids] of [[10,["25bvs","25Gxe"]],[20,["25twL","253MS"]],
            [32,["25zkf","25941"]],[39,["257Jo","25wKF"]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[ids]);
        for (const [n,label] of [[1,"Ἅλεφ."],[5,"Βή."],[8,"Γμελ."],[9,"Δάλεθ."],[25,"Ἥθ."]]) {
            const first=gr(n).source_tokens[0];
            assert.equal(first.surface,label);
            assert.deepEqual(first.components,[]);
        }
        const he=mt(20), en=he.layers.direct.tokens.filter(t=>["Remembering","remembers"].includes(t.surface));
        const es=he.source_tokens.filter(t=>t.kind==="word").slice(0,2).map(t=>t.components[0]);
        assert.equal(en.length,2);
        for (const [i,t] of en.entries())
            assert.deepEqual(es.map(c=>highlight(he,t.id).has(c.id)),es.map((_,j)=>i===j));
        assert.match(mt(59).layers.direct.text,/Judge my case/);
        assert.match(gr(59).layers.direct.text,/you judged my case/);
    }

    const lam4=idIndex.get("mt/wlc/Lam/4/1");
    if (lam4) {
        const mt=n=>idIndex.get(`mt/wlc/Lam/4/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Lam/4/${n}`);
        for (let n=1;n<=22;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n>=17&&n<=19) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[17,18,19].map(k=>mt(k).id));
                assert.deepEqual(row.lxx,[17,18,19].map(k=>gr(k).id));
            } else assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(1).layers.direct.text,/fine gold/);
        assert.match(gr(1).layers.direct.text,/good silver/);
        assert.match(mt(3).layers.direct.text,/jackals/);
        assert.match(gr(3).layers.direct.text,/serpents/);
        assert.deepEqual(mt(3).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),
            [["25f13","255on"],["257vQ","25Zzg"]]);
        assert.equal(mt(3).readings[1].ketiv.surface,"כי ענים");
        assert.deepEqual(mt(3).readings[1].ketiv.components.map(c=>c.upstream_id),["257vQ","25JoL"]);
        for (const [n,ids] of [[12,["25Vfr","25tkY"]],[16,["25P5E","25yrH"]],
            [17,["25rbK","25fQG"]],[21,["25FrL","25q3X"]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[ids]);
        assert.equal(gr(12).source_tokens.filter(t=>t.kind==="word"&&t.surface==="Ἰερουσαλήμ").length,1);
        assert.equal(gr(18).source_tokens.filter(t=>t.kind==="word"&&t.surface==="πλατείαις").length,1);
        assert.match(mt(21).layers.direct.text,/land of Uz/);
        assert.doesNotMatch(gr(21).layers.direct.text,/Uz/);
        assert.match(gr(21).layers.direct.text,/cup of the Lord/);
        const he=mt(18), words=he.layers.direct.tokens.filter(t=>t.surface==="end");
        const src=he.source_tokens.flatMap(t=>t.components).filter(c=>["קִצֵּ֛י","קִצֵּֽי"].includes(c.surface));
        assert.equal(words.length,2);
        assert.equal(src.length,2);
        for (const [i,t] of words.entries())
            assert.deepEqual(src.map(c=>highlight(he,t.id).has(c.id)),src.map((_,j)=>i===j));
    }

    const lam5=idIndex.get("mt/wlc/Lam/5/1");
    if (lam5) {
        const mt=n=>idIndex.get(`mt/wlc/Lam/5/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Lam/5/${n}`);
        for (let n=1;n<=22;n++) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
            assert.equal(gr(n).source_tokens[0].kind,"word");
        }
        for (const [n,ids] of [[1,[["25dhD","256uw"]]],[3,[["25MWU","25vD2"]]],
            [5,[["255AY","25HUX"]]],[7,[["25fqZ","257ev"],["25eWV","25DUZ"]]],[21,[["251SP","25TZB"]]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),ids);
        assert.match(mt(4).layers.direct.text,/water for silver/);
        assert.doesNotMatch(gr(4).layers.direct.text,/water|silver/);
        assert.match(mt(6).layers.direct.text,/We gave our hand to Egypt/);
        assert.match(gr(6).layers.direct.text,/Egypt gave a hand/);
        assert.match(mt(13).layers.direct.text,/grinding work/);
        assert.match(gr(13).layers.direct.text,/weeping/);
        assert.match(mt(21).layers.direct.text,/we will return/);
        assert.match(gr(21).layers.direct.text,/we shall be turned back/);
        assert.match(mt(22).layers.direct.text,/^Unless/);
        assert.match(gr(22).layers.direct.text,/^For/);
        const v=gr(22);
        const repeated=v.layers.direct.tokens.filter(t=>["rejecting","rejected"].includes(t.surface.toLowerCase()));
        const words=v.source_tokens.filter(t=>["ἀπωθούμενος","ἀπώσω"].includes(t.surface)).map(t=>t.components[0]);
        assert.equal(repeated.length,2);
        assert.equal(words.length,2);
        for (const [i,t] of repeated.entries())
            assert.deepEqual(words.map(c=>highlight(v,t.id).has(c.id)),words.map((_,j)=>i===j));
    }

    const ezek1=idIndex.get("mt/wlc/Ezek/1/1");
    if (ezek1) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/1/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/1/${n}`);
        assert.equal(verses.filter(v=>v.id.startsWith("lxx/swete/Ezek/1/")).length,27);
        for (let n=1;n<=28;n++) {
            const row=findMappingForMT(mt(n).id);
            if (n===2||n===3) {
                assert.equal(row.relation,"span");
                assert.deepEqual(row.mt,[mt(2).id,mt(3).id]);
                assert.deepEqual(row.lxx,[gr(2).id,gr(3).id]);
            } else if (n===14) {
                assert.equal(row.relation,"unmatched");
                assert.deepEqual(row.lxx,[]);
                assert.equal(gr(n),undefined);
            } else {
                assert.deepEqual(row.lxx,[gr(n).id]);
                if (n===28) assert.equal(row.relation,"partial");
            }
        }
        const markerVerse=gr(2);
        const i=markerVerse.source_tokens.findIndex(t=>t.surface.endsWith("(3)"));
        assert.ok(i>=0);
        const mark=markerVerse.source_tokens[i], next=markerVerse.source_tokens[i+1];
        assert.deepEqual(mark.components,[]);
        assert.equal(mark.kind,"punctuation");
        assert.equal(next.surface,"καὶ");
        assert.equal(mark.end,next.start);
        assert.match(markerVerse.source_text,/\(3\)καὶ/);
        assert.match(mt(3).layers.direct.text,/upon him there/);
        assert.match(gr(3).layers.direct.text,/upon me/);
        assert.deepEqual(mt(8).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["26PzC","26NPq"]]);
        assert.match(mt(7).layers.direct.text,/sole of the foot of a calf/);
        assert.match(gr(7).layers.direct.text,/feet were winged/);
        assert.match(mt(20).layers.direct.text,/spirit of the living creature/);
        assert.match(gr(20).layers.direct.text,/Wherever the cloud was/);
        assert.match(gr(20).layers.direct.text,/spirit of life/);
        assert.match(mt(28).layers.direct.text,/I fell upon my face/);
        assert.doesNotMatch(gr(28).layers.direct.text,/fell upon my face/);
        for (const [v,forms] of [[mt(2),["חֲמִשָּׁ֖ה","חֲמִישִׁ֔ית"]],[gr(2),["πέμπτῃ","πέμπτον"]]]) {
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>forms.includes(c.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface==="fifth");
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for (const [j,t] of en.entries())
                assert.deepEqual(src.map(c=>highlight(v,t.id).has(c.id)),src.map((_,k)=>j===k));
        }
    }

    const ezek2=idIndex.get("mt/wlc/Ezek/2/1");
    if (ezek2) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/2/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/2/${n}`);
        for (let n=1;n<=10;n++) {
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.lxx,[gr(n).id]);
            if(n===1) assert.equal(row.relation,"partial");
        }
        const v=gr(1), mark=v.source_tokens.find(t=>t.surface===" (1)");
        assert.ok(mark);
        assert.deepEqual(mark.components,[]);
        assert.match(v.source_text,/λαλοῦντος, \(1\) καὶ εἶπεν/);
        assert.match(v.layers.direct.text,/I fall upon my face.*stand on your feet/);
        assert.doesNotMatch(mt(1).layers.direct.text,/fall upon my face/);
        assert.match(gr(2).layers.direct.text,/took me up and raised me/);
        assert.match(mt(3).layers.direct.text,/the sons of Israel.*rebellious nations/);
        assert.match(gr(3).layers.direct.text,/the house of Israel/);
        assert.match(mt(6).layers.direct.text,/briars and thorns/);
        assert.doesNotMatch(gr(6).layers.direct.text,/briars or thorns|briars and thorns/);
        assert.match(mt(10).layers.direct.text,/laments and moaning and woe/);
        assert.match(gr(10).layers.direct.text,/a lament and a song and woe/);
        const he=mt(6), en=he.layers.direct.tokens.filter(t=>t.surface==="afraid");
        const src=he.source_tokens.flatMap(t=>t.components).filter(c=>["תִּירָ֨א","תִּירָ֗א","תִּירָא֙"].includes(c.surface));
        assert.equal(en.length,3);
        assert.equal(src.length,3);
        for (const [i,t] of en.entries())
            assert.deepEqual(src.map(c=>highlight(he,t.id).has(c.id)),src.map((_,j)=>i===j));
    }

    const ezek3=idIndex.get("mt/wlc/Ezek/3/1");
    if (ezek3) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/3/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/3/${n}`);
        for (let n=1;n<=27;n++)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const gv=gr(3);
        assert.match(gv.source_text,/στόματίμου/);
        const st=gv.source_tokens.find(t=>t.surface==="στόματί");
        const after=gv.source_tokens.find(t=>t.start===st.end&&t.surface==="μου");
        assert.ok(after);
        const heard=gr(12);
        assert.match(heard.source_text,/καὶ ἤκουσα κατόπισθέν μου, καὶἤκουσα/);
        for (const [v,word,source] of [[mt(1),"eat",["אֱכ֑וֹל","אֱכוֹל֙"]],[heard,"heard",["ἤκουσα"]]]) {
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===word);
            const src=v.source_tokens.flatMap(t=>t.components).filter(c=>source.includes(c.surface));
            assert.equal(en.length,2);
            assert.equal(src.length,2);
            for (const [i,t] of en.entries())
                assert.deepEqual(src.map(c=>highlight(v,t.id).has(c.id)),src.map((_,j)=>i===j));
        }
        assert.match(mt(3).layers.direct.text,/feed your belly/);
        assert.match(gr(3).layers.direct.text,/your mouth will eat and your belly will be filled/);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[["26Gbx","26H82"]]);
        assert.match(mt(15).layers.direct.text,/Tel-abib.*appalled/);
        assert.doesNotMatch(gr(15).layers.direct.text,/Tel-abib/);
        assert.match(mt(20).layers.direct.text,/stumbling block/);
        assert.match(gr(20).layers.direct.text,/torment/);
        assert.match(mt(26).layers.direct.text,/stick to your palate/);
        assert.match(gr(26).layers.direct.text,/bind your tongue/);
    }

    const ezek4=idIndex.get("mt/wlc/Ezek/4/1");
    if (ezek4) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/4/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/4/${n}`);
        for (let n=1;n<=17;n++)
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const n of [5,9]) {
            assert.match(mt(n).layers.direct.text,/three hundred ninety days/);
            assert.match(gr(n).layers.direct.text,/one hundred ninety days/);
        }
        assert.match(gr(4).layers.direct.text,/one hundred fifty/);
        assert.doesNotMatch(mt(4).layers.direct.text,/hundred/);
        assert.match(mt(6).layers.direct.text,/forty days/);
        assert.match(gr(6).layers.direct.text,/forty days/);
        for (const [n,ids] of [[6,["26TMW","26KvW"]],[15,["26DK9","267vQ"]]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id]),[ids]);
        const v=mt(6), en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="day");
        const src=v.source_tokens.flatMap(t=>t.components).filter(c=>["י֧וֹם","י֥וֹם"].includes(c.surface));
        assert.equal(en.length,2);
        assert.equal(src.length,2);
        for (const [i,t] of en.entries())
            assert.deepEqual(src.map(c=>highlight(v,t.id).has(c.id)),src.map((_,j)=>i===j));
        assert.equal(gr(6).layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="day").length,1);
        assert.match(mt(7).layers.direct.text,/your arm shall be uncovered/);
        assert.match(gr(7).layers.direct.text,/make firm your arm/);
        assert.match(mt(13).layers.direct.text,/I will banish them/);
        assert.doesNotMatch(gr(13).layers.direct.text,/banish them/);
    }

    const ezek5=idIndex.get("mt/wlc/Ezek/5/1");
    if(ezek5){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/5/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/5/${n}`);
        for (let n=1;n<=17;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        for (const [v,word,form,count] of [[mt(2),"third",/^שלשית$/u,3],[gr(2),"fourth",/^τεταρτον$/u,4]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>form.test(t.surface.normalize("NFD").replace(/\p{M}/gu,"")));
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for (let i=0;i<count;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
        assert.match(mt(13).layers.direct.text,/they will know/);
        assert.match(gr(13).layers.direct.text,/you will know/);
        assert.match(mt(11).layers.direct.text,/my sanctuary/);
        assert.match(gr(11).layers.direct.text,/my holy things/);
    }

    const ezek6=idIndex.get("mt/wlc/Ezek/6/1");
    if(ezek6){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/6/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/6/${n}`);
        for (let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const readings=mt(3).readings;
        assert.equal(readings.length,1);
        assert.equal(readings[0].display,"ketiv");
        assert.equal(readings[0].ketiv.surface,"ולגאית");
        assert.equal(readings[0].qere.surface,"וְלַגֵּאָי֗וֹת");
        assert.match(mt(10).layers.direct.text,/did not speak in vain/);
        assert.match(gr(10).layers.direct.text,/have spoken/);
        assert.doesNotMatch(gr(10).layers.direct.text,/vain|calamity/);
        const gv=gr(11);
        const exclamations=gv.source_tokens.flatMap(t=>t.components).filter(t=>["Εὐγε","εὗγε"].includes(t.surface));
        const tokens=gv.layers.direct.tokens.filter(t=>t.surface==="Well");
        assert.equal(exclamations.length,2);
        assert.equal(tokens.length,2);
        for(let i=0;i<2;i++) assert.deepEqual(exclamations.filter(t=>highlight(gv,tokens[i].id).has(t.id)).map(t=>t.id),[exclamations[i].id]);
    }

    const ezek7=idIndex.get("mt/wlc/Ezek/7/1");
    if(ezek7){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/7/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/7/${n}`);
        const ordered=[1,2,7,8,null,3,4,5,6,9,"11s",12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27];
        for(const [i,g] of ordered.entries()){
            const mapping=findMappingForMT(mt(i+1).id);
            assert.deepEqual(mapping.lxx,g===null?[]:[gr(g).id]);
        }
        assert.equal(findMappingForMT(mt(5).id).relation,"unmatched");
        assert.equal(gr(10),undefined);
        assert.equal(gr("11s").native_reference,"Ezek 7:11s");
        assert.equal(mt(2).readings[0].ketiv.surface,"ארבעת");
        assert.equal(mt(2).readings[0].qere.surface,"אַרְבַּ֖ע");
        assert.equal(mt(21).readings[0].ketiv.surface,"וחללה");
        assert.equal(mt(21).readings[0].qere.surface,"וְחִלְּלֽוּהוּ");
        const v=gr(9), mark=v.source_tokens.find(t=>t.surface===" ¹0");
        const first=v.source_tokens.find(t=>t.surface==="᾿δοὺ");
        const second=v.source_tokens.find(t=>t.surface==="ἰδοὺ");
        assert.equal(mark.kind,"punctuation");
        assert.equal(mark.end,first.start);
        assert.equal(mark.components.length,0);
        assert.deepEqual(highlight(v,mark.id),new Set([mark.id]));
        const looks=v.layers.direct.tokens.filter(t=>t.surface==="Look");
        assert.equal(looks.length,2);
        for(const [i,t] of [first,second].entries()){
            assert.ok(highlight(v,t.components[0].id).has(looks[i].id));
            assert.ok(!highlight(v,t.components[0].id).has(looks[1-i].id));
        }
        const eye=gr(8), eyeWord=eye.layers.direct.tokens.find(t=>t.surface==="eye");
        for(const token of ["ὀφθαλ","μός"]){
            const frag=eye.source_tokens.find(t=>t.surface===token);
            assert.ok(highlight(eye,eyeWord.id).has(frag.components[0].id));
        }
    }

    const ezek8=idIndex.get("mt/wlc/Ezek/8/1");
    if(ezek8){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/8/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/8/${n}`);
        const span=findMappingForMT(ezek8.id);
        assert.deepEqual(span.mt,[mt(1).id,mt(2).id]);
        assert.deepEqual(span.lxx,[gr(1).id]);
        assert.equal(span.relation,"span");
        assert.equal(gr(2),undefined);
        for(let n=3;n<=18;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/sixth month/);
        const v=gr(1);
        assert.match(v.layers.direct.text,/fifth month/);
        const mark=v.source_tokens.find(t=>t.surface===" ²");
        const next=v.source_tokens.find(t=>t.start===mark.end);
        assert.equal(next.surface,"καὶ");
        assert.equal(mark.components.length,0);
        assert.deepEqual(highlight(v,mark.id),new Set([mark.id]));
        const fifths=v.layers.direct.tokens.filter(t=>t.surface==="fifth");
        assert.equal(fifths.length,2);
        for(const [i,form] of ["πέμπτῳ","πέμπτῃ"].entries()){
            const slot=v.source_tokens.find(t=>t.surface===form).components[0];
            assert.ok(highlight(v,slot.id).has(fifths[i].id));
            assert.ok(!highlight(v,slot.id).has(fifths[1-i].id));
        }
        const reading=mt(6).readings[0];
        assert.equal(reading.display,"ketiv");
        assert.equal(reading.ketiv.surface,"מהם");
        assert.deepEqual(reading.qere.components.map(t=>t.surface),["מָ֣ה","הֵ֣ם"]);
        const g16=gr(16),twenty=g16.source_tokens.find(t=>t.surface==="εἴκοσι"),men=g16.source_tokens.find(t=>t.surface==="ἄνδρες");
        assert.equal(twenty.end,men.start);
        const twentyWord=g16.layers.direct.tokens.find(t=>t.surface==="twenty"),menWord=g16.layers.direct.tokens.find(t=>t.surface==="men");
        assert.ok(highlight(g16,twenty.components[0].id).has(twentyWord.id));
        assert.ok(!highlight(g16,twenty.components[0].id).has(menWord.id));
        assert.ok(highlight(g16,men.components[0].id).has(menWord.id));
        assert.match(mt(16).layers.direct.text,/twenty-five men/);
    }

    const ezek9=idIndex.get("mt/wlc/Ezek/9/1");
    if(ezek9){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/9/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/9/${n}`);
        for(let n=1;n<=11;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const first=gr(1),rec=first.layers.direct.tokens.find(t=>t.surface==="reckoning");
        for(const form of ["ἐκδί","κησις"]){
            const part=first.source_tokens.find(t=>t.surface===form).components[0];
            assert.ok(highlight(first,rec.id).has(part.id));
        }
        assert.match(mt(2).layers.direct.text,/scribe’s writing kit/);
        assert.match(gr(2).layers.direct.text,/sapphire belt/);
        const v=gr(3),dash=v.source_tokens.find(t=>t.surface==="—");
        assert.equal(v.source_tokens.find(t=>t.end===dash.start).surface,"τὸ");
        assert.equal(v.source_tokens.find(t=>t.start===dash.end).surface,"αἴθριον");
        assert.deepEqual(highlight(v,dash.id),new Set([dash.id]));
        assert.equal(mt(4).readings[0].ketiv.surface,"אלו");
        assert.deepEqual(mt(5).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["על","אַל"],["עיניכם","עֵינְכֶ֖ם"]]);
        const oral=mt(11).readings[0];
        assert.equal(oral.ketiv.surface,"כאשר");
        assert.deepEqual(oral.qere.components.map(t=>t.surface),["כְּכֹ֖ל","אֲשֶׁ֥ר"]);
        for(const [x,surfaces,english] of [[mt(9),["מְאֹ֣ד","מְאֹ֔ד"],"very"],[gr(9),["σφόδρα","σφόδρα"],"exceedingly"]]){
            const occ=x.source_tokens.flatMap(t=>t.components).filter(t=>surfaces.includes(t.surface));
            const words=x.layers.direct.tokens.filter(t=>t.surface===english);
            assert.equal(occ.length,2);
            assert.equal(words.length,2);
            for(let i=0;i<2;i++) assert.deepEqual(occ.filter(t=>highlight(x,words[i].id).has(t.id)).map(t=>t.id),[occ[i].id]);
        }
    }

    const ezek10=idIndex.get("mt/wlc/Ezek/10/1");
    if(ezek10){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/10/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/10/${n}`);
        for(let n=1;n<=22;n++){
            const m=findMappingForMT(mt(n).id);
            assert.deepEqual(m.lxx,n===14?[]:[gr(n).id]);
        }
        assert.equal(gr(14),undefined);
        assert.equal(findMappingForMT(mt(14).id).relation,"unmatched");
        assert.match(mt(13).layers.direct.text,/wheelwork/);
        assert.match(gr(13).layers.direct.text,/Gelgel/);
        assert.match(mt(21).layers.direct.text,/four faces and four wings/);
        assert.match(gr(21).layers.direct.text,/four faces and eight wings/);
        const h=mt(21), f=h.layers.direct.tokens.filter(t=>t.surface==="four");
        const numerals=h.source_tokens.flatMap(t=>t.components).filter(t=>["אַרְבָּעָ֨ה","אַרְבָּעָ֤ה","אַרְבַּ֥ע"].includes(t.surface));
        assert.equal(f.length,2);
        assert.equal(numerals.length,3);
        assert.deepEqual(numerals.filter(t=>highlight(h,f[0].id).has(t.id)).map(t=>t.id),numerals.slice(0,2).map(t=>t.id));
        assert.deepEqual(numerals.filter(t=>highlight(h,f[1].id).has(t.id)).map(t=>t.id),[numerals[2].id]);
        for(const [v,form] of [[mt(11),"יִסַּ֖בּוּ"],[gr(11),"ἐπέστρεφον"]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface===form);
            const en=v.layers.direct.tokens.filter(t=>t.surface==="turn");
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }

    const ezek11=idIndex.get("mt/wlc/Ezek/11/1");
    if(ezek11){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/11/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/11/${n}`);
        for(let n=1;n<=25;n++){
            const m=findMappingForMT(mt(n).id);
            assert.deepEqual(m.lxx,[11,12].includes(n)?[]:[gr(n).id]);
            if([11,12].includes(n)){
                assert.equal(gr(n),undefined);
                assert.equal(m.relation,"unmatched");
            }
        }
        assert.match(mt(19).layers.direct.text,/one heart.*midst of you/);
        assert.match(gr(19).layers.direct.text,/a different heart.*spirit in them/);
        const groups=[
            [mt(4),["הִנָּבֵ֣א","הִנָּבֵ֖א"],"prophesy",2],
            [gr(4),["προφήτευσον"],"prophesy",2],
            [mt(19),["נָתַתִּ֤י","אֶתֵּ֣ן","נָתַתִּ֥י"],"give",3],
            [gr(19),["δώσω"],"give",3],
        ];
        for(const [v,forms,term,count] of groups){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===term);
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for(let i=0;i<count;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }

    const ezek12=idIndex.get("mt/wlc/Ezek/12/1");
    if(ezek12){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/12/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/12/${n}`);
        for(let n=1;n<=28;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const reading=mt(14).readings[0];
        assert.equal(reading.display,"ketiv");
        assert.equal(reading.ketiv.surface,"עזרה");
        assert.equal(reading.qere.surface,"עֶזְר֛וֹ");
        assert.match(mt(14).layers.direct.text,/her help/);
        assert.match(gr(14).layers.direct.text,/his helpers/);
        assert.match(mt(6).layers.direct.text,/you shall carry/);
        assert.match(gr(6).layers.direct.text,/you shall be taken up/);
        assert.match(mt(28).layers.direct.text,/it will be done/);
        assert.match(gr(28).layers.direct.text,/I will do it/);
        for(const [v,forms,count] of [[mt(25),["אֲדַבֵּר֙","אֲדַבֵּ֤ר","אֲדַבֵּ֤ר"],3],[gr(25),["λαλήσω"],3],[gr(28),["λαλήσω"],2]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface==="speak");
            assert.equal(src.length,count);
            assert.equal(en.length,count);
            for(let i=0;i<count;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }

    const ezek13=idIndex.get("mt/wlc/Ezek/13/1");
    if(ezek13){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/13/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/13/${n}`);
        for(let n=1;n<=23;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(4).layers.direct.text,/foxes in the ruins/);
        assert.match(gr(4).layers.direct.text,/foxes in the deserted places/);
        const gv=gr(6), verb=gv.layers.direct.tokens.find(t=>t.surface==="see");
        for(const form of ["βλέ","ποντες"]){
            const part=gv.source_tokens.find(t=>t.surface===form).components[0];
            assert.ok(highlight(gv,verb.id).has(part.id));
        }
        for(const [v,forms] of [[mt(10),["שָׁל֖וֹם","שָׁל֑וֹם"]],[gr(10),["Εἰρήνη","εἰρήνη"]]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="peace");
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
        assert.match(mt(18).layers.direct.text,/my hands/);
        assert.match(gr(18).layers.direct.text,/under every elbow/);
        assert.match(mt(23).layers.direct.text,/you will know/);
        assert.match(gr(23).layers.direct.text,/they will know/);
    }


    const ezek14=idIndex.get("mt/wlc/Ezek/14/1");
    if(ezek14){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/14/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/14/${n}`);
        for(let n=1;n<=21;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        const span=findMappingForMT(mt(22).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(22).id,mt(23).id]);
        assert.deepEqual(span.lxx,[gr(22).id,gr(23).id]);
        assert.match(mt(3).layers.direct.text,/their idols/);
        assert.match(gr(3).layers.direct.text,/their thoughts/);
        assert.match(gr(22).layers.direct.text,/their ways$/);
        assert.match(gr(23).layers.direct.text,/^and their thoughts/);
        for(const [n,ketiv,qere] of [[4,"בה","בָ֖א"],[14,"דנאל","דָּנִיֵּ֣אל"],[20,"דנאל","דָּנִיֵּ֣אל"]]){
            assert.equal(mt(n).readings.length,1);
            assert.equal(mt(n).readings[0].display,"ketiv");
            assert.equal(mt(n).readings[0].ketiv.surface,ketiv);
            assert.equal(mt(n).readings[0].qere.surface,qere);
        }
        for(const [v,english,hebrew] of [[mt(3),"idols","גִלּֽוּלֵי"],[gr(3),"thoughts","διανοήματα"]]){
            const en=v.layers.direct.tokens.find(t=>t.surface===english);
            const src=v.source_tokens.flatMap(t=>t.components).find(t=>t.surface===hebrew);
            assert.ok(highlight(v,en.id).has(src.id));
        }
    }


    const ezek15=idIndex.get("mt/wlc/Ezek/15/1");
    if(ezek15){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/15/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/15/${n}`);
        for(let n=1;n<=8;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(4).layers.direct.text,/both its ends.*its middle was charred/);
        assert.match(gr(4).layers.direct.text,/annual pruning/);
        assert.match(mt(7).layers.direct.text,/you will know/);
        assert.match(gr(7).layers.direct.text,/they will know/);
        for(const [v,forms] of [[mt(7),["פָּנַ","פָּנַ֖"]],[gr(7),["πρόσαοπόν","πρόσωπόν"]]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface==="face");
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }


    const ezek16=idIndex.get("mt/wlc/Ezek/16/1");
    if(ezek16){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/16/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/16/${n}`);
        for(let n=1;n<=63;n++) {
            if(n!==44&&n!==45) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(44).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(44).id,mt(45).id]);
        assert.deepEqual(span.lxx,[gr(44).id,gr(45).id]);
        assert.match(gr(45).source_text,/θυγάτηρ· \(⁴⁵\)θυγάτηρ/u);
        assert.equal(gr(45).source_tokens.filter(t=>t.kind==="punctuation"&&t.surface===" (⁴⁵)").length,1);
        assert.match(mt(4).layers.direct.text,/your cord was not cut/);
        assert.match(gr(4).layers.direct.text,/you did not bind your breasts/);
        assert.match(gr(6).layers.direct.text,/From your blood, life/);
        for(const [v,enWord,forms] of [[mt(6),"live",["חֲיִ֔י","חֲיִֽי"]],[gr(45),"daughter",["θυγάτηρ"]]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface===enWord);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
        assert.equal([13,18,20,22,25,31,43,47,51,53,59].flatMap(n=>mt(n).readings).length,17);
        assert.deepEqual(mt(53).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id,r.qere.surface]),[
            ["26k15","26UXx","שְׁב֤וּת"],["26yhT","26PxD","שְׁב֥וּת"],["26RHd","26LYs","וּשְׁב֥וּת"],
        ]);
        for(const [n,word,forms] of [[40,"stone",["λιθοβολή","σουσίν"]],[63,"did",["ἐποί","ησας"]]]){
            const v=gr(n), tgt=v.layers.direct.tokens.find(t=>t.surface===word);
            const links=highlight(v,tgt.id);
            const parts=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            assert.equal(parts.length,2);
            for(const part of parts) assert.ok(links.has(part.id));
        }
        assert.match(mt(61).layers.direct.text,/as daughters/);
        assert.match(gr(61).layers.direct.text,/for building up/);
    }


    const ezek17=idIndex.get("mt/wlc/Ezek/17/1");
    if(ezek17){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/17/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/17/${n}`);
        for(let n=1;n<=24;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(3).layers.direct.text,/full of plumage/);
        assert.match(gr(3).layers.direct.text,/full of talons/);
        assert.match(mt(16).layers.direct.text,/whose oath.*whose covenant/);
        assert.match(gr(16).layers.direct.text,/my curse.*my covenant/);
        assert.match(mt(20).layers.direct.text,/bring him to Babylon/);
        assert.doesNotMatch(gr(20).layers.direct.text,/Babylon/);
        assert.match(gr(23).layers.direct.text,/I will hang it.*Its branches will be restored/);
        assert.equal(mt(21).readings[0].ketiv.surface,"מברחו");
        assert.equal(mt(21).readings[0].qere.surface,"מִבְרָחָ֤יו");
        for(const [v,word,forms] of [[mt(15),"escape",["יִמָּלֵט֙","נִמְלָֽט"]],[gr(15),"rescued",["διασωθήσεται"]]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface===word);
            assert.equal(src.length,2);
            assert.equal(en.length,2);
            for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }


    const ezek18=idIndex.get("mt/wlc/Ezek/18/1");
    if(ezek18){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/18/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/18/${n}`);
        for(let n=1;n<=32;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.doesNotMatch(mt(2).layers.direct.text,/Son of a human/);
        assert.match(gr(2).layers.direct.text,/Son of a human/);
        assert.match(gr(14).layers.direct.text,/he fears/);
        assert.match(mt(19).layers.direct.text,/justice and righteousness/);
        assert.match(gr(19).layers.direct.text,/righteousness and mercy/);
        assert.match(mt(32).layers.direct.text,/turn away and live/);
        assert.doesNotMatch(gr(32).layers.direct.text,/turn away and live/);
        const v=mt(14);
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>["יַּ֕רְא","יִּרְאֶ֕ה"].includes(t.surface));
        const en=v.layers.direct.tokens.filter(t=>t.surface==="sees");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        for(const [n,ketiv,qere] of [[20,"רשע","הָרָשָׁ֖ע"],[21,"חטאתו","חַטֹּאתָיו֙"],[24,"צדקתו","צִדְקֹתָ֤יו"],[28,"וישוב","וַיָּ֔שָׁב"]]){
            assert.equal(mt(n).readings.length,1);
            assert.equal(mt(n).readings[0].ketiv.surface,ketiv);
            assert.equal(mt(n).readings[0].qere.surface,qere);
        }
    }


    const ezek19=idIndex.get("mt/wlc/Ezek/19/1");
    if(ezek19){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/19/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/19/${n}`);
        for(let n=1;n<=14;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.match(mt(1).layers.direct.text,/princes of Israel/);
        assert.match(gr(1).layers.direct.text,/ruler of Israel/);
        assert.match(mt(10).layers.direct.text,/in your blood/);
        assert.match(gr(10).layers.direct.text,/a flower on a pomegranate tree/);
        const gv=gr(14);
        assert.match(gv.source_text,/εἰςθρῆνον\.$/u);
        const last=gv.source_tokens.filter(t=>t.kind==="word").at(-1);
        const prev=gv.source_tokens.filter(t=>t.kind==="word").at(-2);
        assert.equal(prev.surface,"εἰς");
        assert.equal(last.surface,"θρῆνον");
        assert.equal(prev.end,last.start);
        const lament=gv.layers.direct.tokens.filter(t=>t.surface==="lament").at(-1);
        const as=gv.layers.direct.tokens.filter(t=>t.surface==="as").at(-1);
        assert.ok(highlight(gv,lament.id).has(last.components[0].id));
        assert.ok(!highlight(gv,lament.id).has(prev.components[0].id));
        assert.ok(highlight(gv,as.id).has(prev.components[0].id));
    }


    const ezek20=idIndex.get("mt/wlc/Ezek/20/1");
    if(ezek20){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/20/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/20/${n}`);
        for(let n=1;n<=44;n++) {
            if(n!==31&&n!==32) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const span=findMappingForMT(mt(31).id);
        assert.equal(span.relation,"span");
        assert.deepEqual(span.mt,[mt(31).id,mt(32).id]);
        assert.deepEqual(span.lxx,[gr(31).id,gr(32).id]);
        assert.match(mt(1).layers.direct.text,/fifth month.*tenth/);
        assert.match(gr(1).layers.direct.text,/fifteenth of the month/);
        assert.doesNotMatch(gr(1).layers.direct.text,/fifth month/);
        assert.match(mt(37).layers.direct.text,/bond of the covenant/);
        assert.match(gr(37).layers.direct.text,/my rod.*by number/);
        const g26=gr(26);
        assert.match(g26.source_text,/διαπορεύεσθαίμε/u);
        const pass=g26.source_tokens.find(t=>t.surface==="διαπορεύεσθαί");
        const me=g26.source_tokens.find(t=>t.surface==="με");
        assert.equal(pass.end,me.start);
        const en=g26.layers.direct.tokens;
        const targetPass=en.find(t=>t.surface==="pass");
        const targetMe=en.filter(t=>t.surface==="I")[1];
        assert.ok(highlight(g26,targetPass.id).has(pass.components[0].id));
        assert.ok(highlight(g26,targetMe.id).has(me.components[0].id));
        assert.ok(!highlight(g26,targetMe.id).has(pass.components[0].id));
        for(const [v,forms,count] of [[mt(28),["שָׁ֤ם","שָׁם֙","שָׁ֗ם","שָׁ֖ם"],4],[gr(28),["ἐκεῖ"],3]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const words=v.layers.direct.tokens.filter(t=>t.surface==="there");
            assert.equal(src.length,count);
            assert.equal(words.length,count);
            for(let i=0;i<count;i++) assert.deepEqual(src.filter(t=>highlight(v,words[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }


    const ezek21=idIndex.get("mt/wlc/Ezek/21/1");
    if(ezek21){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/21/${n}`);
        const gr=n=>verses.find(v=>v.id===(n<=5?`lxx/swete/Ezek/20/${44+n}`:`lxx/swete/Ezek/21/${n-5}`));
        for(let n=1;n<=37;n++) {
            if(n<24||n>27) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        for(const n of [24,26]){
            const row=findMappingForMT(mt(n).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(row.lxx,[gr(n).id,gr(n+1).id]);
        }
        assert.match(gr(3).source_text,/ΝάγεβἌκουε/u);
        const name=gr(3).source_tokens.find(t=>t.surface==="Νάγεβ");
        const hear=gr(3).source_tokens.find(t=>t.surface==="Ἄκουε");
        assert.equal(name.end,hear.start);
        const hearEN=gr(3).layers.direct.tokens.find(t=>t.surface==="Hear");
        assert.ok(highlight(gr(3),hearEN.id).has(hear.components[0].id));
        assert.ok(!highlight(gr(3),hearEN.id).has(name.components[0].id));
        assert.match(gr(25).source_text,/²⁵δοῦ/u);
        assert.equal(gr(25).source_tokens.filter(t=>t.kind==="punctuation"&&t.surface===" ²⁵").length,1);
        assert.equal(mt(28).readings[0].ketiv.surface,"כקסום");
        assert.equal(mt(28).readings[0].qere.surface,"כִּקְסָם");
        for(const [v,word,forms] of [[mt(32),"ruin",["עַוָּ֥ה","עַוָּ֖ה","עַוָּ֣ה"]],[gr(32),"injustice",["ἀδικίαν"]]]){
            const src=v.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(t.surface));
            const en=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===word);
            assert.equal(src.length,3);
            assert.equal(en.length,3);
            for(let i=0;i<3;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
        }
    }


    const ezek22=idIndex.get("mt/wlc/Ezek/22/1");
    if(ezek22){
        const mt=n=>idIndex.get(`mt/wlc/Ezek/22/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/22/${n}`);
        for(let n=1;n<=31;n++) assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        assert.equal(mt(2).layers.direct.tokens.filter(t=>t.surface==="judge").length,2);
        assert.equal(gr(2).layers.direct.tokens.filter(t=>t.surface==="judge").length,1);
        assert.equal(mt(18).readings[0].ketiv.surface,"לסוג");
        assert.equal(mt(18).readings[0].qere.surface,"לְסִ֑יג");
        assert.match(mt(18).layers.direct.text,/dross/);
        assert.match(gr(18).layers.direct.text,/mingled/);
        assert.match(mt(30).layers.direct.text,/building a wall.*in the breach/);
        assert.match(gr(30).layers.direct.text,/living uprightly/);
        assert.ok(gr(4).source_tokens.some(t=>t.surface==="μασιν"));
        const v=gr(26);
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface==="διέστελλον");
        const en=v.layers.direct.tokens.filter(t=>t.surface==="distinguish");
        assert.equal(src.length,2);
        assert.equal(en.length,2);
        for(let i=0;i<2;i++) assert.deepEqual(src.filter(t=>highlight(v,en[i].id).has(t.id)).map(t=>t.id),[src[i].id]);
    }

    const ezek23=idIndex.get("mt/wlc/Ezek/23/1");
    if (ezek23) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/23/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/23/${n}`);
        const first=findMappingForMT(mt(3).id);
        assert.equal(first.relation,"span");
        assert.deepEqual(first.mt,[mt(2).id,mt(3).id]);
        assert.deepEqual(first.lxx,[gr(2).id]);
        assert.equal(gr(3),undefined);
        assert.match(gr(2).source_text,/3καὶ/);
        const marker=gr(2).source_tokens.find(w=>w.surface.trim()==="3");
        assert.equal(marker.kind,"punctuation");
        assert.deepEqual(marker.components,[]);
        for (const [n,fragments,target] of [[5,["ἐπέ","θετο"],"attached"],[12,["ἐνδεδυ","κοτας"],"clothed"]]) {
            const v=gr(n), t=v.layers.direct.tokens.find(q=>q.surface===target);
            const active=highlight(v,t.id);
            assert.ok(fragments.every(f=>active.has(v.source_tokens.find(w=>w.surface===f).components[0].id)));
        }
        assert.match(mt(7).layers.direct.text,/their idols/);
        assert.match(gr(7).layers.direct.text,/her thoughts/);
        assert.match(mt(24).layers.direct.text,/set judgment before them/);
        assert.match(gr(25).layers.direct.text,/^And I will give judgment/);
        assert.deepEqual(findMappingForMT(mt(25).id).lxx,[gr(24).id,gr(25).id]);
        for (const [n,readings] of [[14,[["כשדיים","כַשְׂדִּ֔ים"]]],
            [16,[["ותעגב","וַתַּעְגְּבָ֥ה"]]],[42,[["סובאים","סָבָאִ֖ים"]]],
            [43,[["עת","עַתָּ֛ה"],["יזנה","יִזְנ֥וּ"]]]]) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),readings);
        }
        const v=gr(25), remnant=v.layers.direct.tokens.filter(t=>t.surface==="survivors");
        const originals=v.source_tokens.filter(w=>w.surface==="καταλοίπους");
        assert.equal(remnant.length,2);
        assert.equal(originals.length,2);
        for (let i=0;i<2;i++) {
            const active=highlight(v,remnant[i].id);
            assert.ok(active.has(originals[i].components[0].id));
            assert.ok(!active.has(originals[1-i].components[0].id));
        }
    }
    const ezek24=idIndex.get("mt/wlc/Ezek/24/1");
    if (ezek24) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/24/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/24/${n}`);
        assert.deepEqual(mt(2).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["כתוב","כְּתָב"]]);
        assert.match(mt(4).layers.direct.text,/choice bones/);
        assert.match(gr(4).layers.direct.text,/stripped from the bones/);
        assert.match(mt(9).layers.direct.text,/fire pile/);
        assert.match(gr(9).layers.direct.text,/the people/);
        assert.match(mt(18).layers.direct.text,/my wife died in the evening/);
        assert.match(gr(18).layers.direct.text,/commanded me in the evening/);
        assert.doesNotMatch(gr(18).layers.direct.text,/wife|died/);
        assert.equal(findMappingForMT(mt(18).id).relation,"partial");
        assert.match(mt(23).layers.direct.text,/each one will groan/);
        assert.match(gr(23).layers.direct.text,/each one will comfort/);
        for (const [n,source,target,count] of [[5,"ἔζεσεν","boiled",2],[14,"κρινῶ","judge",3]]) {
            const v=gr(n), originals=v.source_tokens.filter(w=>w.surface===source);
            const outputs=v.layers.direct.tokens.filter(t=>t.surface===target).slice(0,count);
            assert.equal(originals.length,count);
            assert.equal(outputs.length,count);
            for (const [i,t] of outputs.entries()) {
                const active=highlight(v,t.id);
                for (const [j,w] of originals.entries()) assert.equal(active.has(w.components[0].id),i===j);
            }
        }
        const intro=gr(25);
        assert.match(intro.source_text,/^Καὶσύ,/);
        const [and,you]=intro.source_tokens;
        assert.deepEqual([and.surface,you.surface],["Καὶ","σύ"]);
        const direct=intro.layers.direct.tokens.filter(t=>t.kind==="word");
        assert.ok(highlight(intro,and.components[0].id).has(direct[0].id));
        assert.ok(!highlight(intro,and.components[0].id).has(direct[1].id));
        assert.ok(highlight(intro,you.components[0].id).has(direct[1].id));
    }
    if (idIndex.has("mt/wlc/Ezek/25/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/25/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/25/${n}`);
        assert.match(mt(3).layers.direct.text,/Aha/);
        assert.match(gr(3).layers.direct.text,/you rejoiced/);
        assert.match(mt(4).layers.direct.text,/your milk/);
        assert.match(gr(4).layers.direct.text,/your richness/);
        assert.match(mt(5).layers.direct.text,/Rabbah/);
        assert.match(gr(5).layers.direct.text,/city of Ammon/);
        for (const [n,written,oral] of [[7,"לבג","לְבַז֙"],[9,"וקריתמה","וְקִרְיָתָֽיְמָה"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[[written,oral]]);
        assert.match(mt(8).layers.direct.text,/Moab and Seir/);
        assert.doesNotMatch(gr(8).layers.direct.text,/Seir/);
        assert.match(mt(16).layers.direct.text,/Cherethites/);
        assert.match(gr(16).layers.direct.text,/Cretans/);
    }

    if (idIndex.has("mt/wlc/Ezek/26/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/26/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/26/${n}`);
        assert.match(mt(2).layers.direct.text,/gates of the peoples were broken/);
        assert.match(gr(2).layers.direct.text,/nations have perished/);
        const gr2=gr(2), said=gr2.layers.direct.tokens.find(t=>t.surface==="said");
        for (const form of ["εἶπ","εν"]) {
            assert.ok(highlight(gr2,said.id).has(gr2.source_tokens.find(w=>w.surface===form).components[0].id));
        }
        const v=gr(4), cast=v.layers.direct.tokens.filter(t=>t.surface==="cast");
        const source=v.source_tokens.filter(w=>["καταβαλοῦσιν","καταβαλοῦσι"].includes(w.surface));
        assert.equal(cast.length,2);
        assert.equal(source.length,2);
        for (const [i,t] of cast.entries()) {
            const active=highlight(v,t.id);
            assert.ok(active.has(source[i].components[0].id));
            assert.ok(!active.has(source[1-i].components[0].id));
        }
        assert.match(mt(12).layers.direct.text,/they will plunder your wealth/);
        assert.match(gr(12).layers.direct.text,/he will plunder your strength/);
        assert.match(mt(20).layers.direct.text,/set splendor in the land of the living/);
        assert.match(gr(20).layers.direct.text,/nor rise on the land of life/);
        assert.equal(findMappingForMT(mt(20).id).relation,"partial");
        assert.match(mt(21).layers.direct.text,/will be sought/);
        assert.doesNotMatch(gr(21).layers.direct.text,/sought/);
    }
    if (idIndex.has("mt/wlc/Ezek/27/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/27/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/27/${n}`);
        assert.match(mt(12).layers.direct.text,/Tarshish/);
        assert.match(gr(12).layers.direct.text,/Carthaginians/);
        assert.doesNotMatch(mt(12).layers.direct.text,/gold/);
        assert.match(gr(12).layers.direct.text,/gold/);
        for (const [n,written,oral] of [[3,"הישבתי","הַיֹּשֶׁ֨בֶת֙"],[6,"כתים","כִּתִּיִּֽים"],[15,"והובנים","וְהָבְנִ֔ים"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[[written,oral]]);
        const marker=gr(18).source_tokens.find(t=>t.surface.trim()==="(19)");
        assert.equal(marker.kind,"punctuation");
        assert.deepEqual(marker.components,[]);
        assert.match(gr(18).source_text,/\(19\) καὶ/);
        assert.deepEqual(findMappingForMT(mt(19).id).lxx,[gr(19).id]);
        assert.match(mt(26).layers.direct.text,/east wind/);
        assert.match(gr(26).layers.direct.text,/south wind/);
        assert.equal(gr(31),undefined);
        assert.equal(findMappingForMT(mt(31).id).relation,"unmatched");
        assert.deepEqual(findMappingForMT(mt(31).id).lxx,[]);
        assert.match(gr(32).layers.direct.text,/their sons/);
        assert.match(mt(36).layers.direct.text,/hissed over you/);
        assert.match(gr(36).layers.direct.text,/hissed at you/);
    }
    if (idIndex.has("mt/wlc/Ezek/28/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/28/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/28/${n}`);
        assert.deepEqual(mt(3).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["מדנאל","מִדָּֽנִיֵּ֑אל"]]);
        assert.match(mt(14).layers.direct.text,/an anointed cherub, the guardian/);
        assert.match(gr(14).layers.direct.text,/you were created with the cherub/);
        assert.match(gr(16).layers.direct.text,/the cherub led you/);
        for (const [n,fragments,target] of [[18,["σ","ποθὸν"],"ash"],[23,["μα","χαίροις"],"swords"]]) {
            const v=gr(n), t=v.layers.direct.tokens.find(q=>q.surface===target);
            const active=highlight(v,t.id);
            for (const fragment of fragments)
                assert.ok(active.has(v.source_tokens.find(w=>w.surface===fragment).components[0].id));
        }
        for (const n of [13,25]) {
            const span=findMappingForMT(mt(n+1).id);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(span.lxx,[gr(n).id,gr(n+1).id]);
        }
        const v=gr(26);
        assert.match(v.source_text,/Ἰακώβ,\(26\)καὶ/);
        const marker=v.source_tokens.find(w=>w.surface==="(26)");
        assert.equal(marker.kind,"punctuation");
        assert.deepEqual(marker.components,[]);
        const hope=v.layers.direct.tokens.filter(t=>t.surface==="hope");
        const source=v.source_tokens.filter(w=>w.surface==="ἐλπίδι");
        assert.equal(hope.length,2);
        assert.equal(source.length,2);
        for (const [i,t] of hope.entries()) {
            const active=highlight(v,t.id);
            assert.ok(active.has(source[i].components[0].id));
            assert.ok(!active.has(source[1-i].components[0].id));
        }
        assert.match(mt(26).layers.direct.text,/in safety/);
        assert.match(v.layers.direct.text,/God of their fathers/);
    }
    if (idIndex.has("mt/wlc/Ezek/29/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/29/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/29/${n}`);
        assert.match(mt(1).layers.direct.text,/tenth year.*twelfth day/);
        assert.match(gr(1).layers.direct.text,/twelfth year.*first day/);
        assert.match(mt(3).layers.direct.text,/I made myself/);
        assert.match(gr(3).layers.direct.text,/I made them/);
        assert.match(mt(4).layers.direct.text,/scales/);
        assert.match(gr(4).layers.direct.text,/wings/);
        for (const [n,written,oral] of [[4,"חחיים","חַחִים֙"],[7,"בכפך","בַכַּף֙"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[[written,oral]]);
        assert.match(mt(7).layers.direct.text,/stiffened/);
        assert.match(gr(7).layers.direct.text,/you broke/);
        const v=gr(18), son=v.layers.direct.tokens.find(t=>t.surface==="Son");
        assert.match(v.source_text,/^Υἱ ἱὲ/);
        for (const fragment of ["Υἱ","ἱὲ"])
            assert.ok(highlight(v,son.id).has(v.source_tokens.find(w=>w.surface===fragment).components[0].id));
        assert.match(mt(21).layers.direct.text,/I will make a horn sprout/);
        assert.match(gr(21).layers.direct.text,/a horn will spring up/);
    }
    if (idIndex.has("mt/wlc/Ezek/30/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/30/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/30/${n}`);
        assert.match(mt(3).layers.direct.text,/day of cloud/);
        assert.match(gr(3).layers.direct.text,/end of nations/);
        assert.doesNotMatch(gr(3).layers.direct.text,/cloud/);
        const v=gr(4), come=v.layers.direct.tokens.find(t=>t.surface==="come");
        assert.match(v.source_text,/ἤ ξει/);
        for (const fragment of ["ἤ","ξει"])
            assert.ok(highlight(v,come.id).has(v.source_tokens.find(w=>w.surface===fragment).components[0].id));
        assert.match(mt(9).layers.direct.text,/in ships/);
        assert.doesNotMatch(gr(9).layers.direct.text,/ships/);
        assert.match(mt(13).layers.direct.text,/destroy idols/);
        assert.match(gr(13).layers.direct.text,/destroy magnates/);
        assert.deepEqual(mt(16).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["תחיל","תָּחוּל֙"]]);
        assert.match(mt(18).layers.direct.text,/yokes of Egypt/);
        assert.match(gr(18).layers.direct.text,/scepters of Egypt/);
        assert.match(mt(21).layers.direct.text,/the arm of Pharaoh/);
        assert.match(gr(21).layers.direct.text,/the arms of Pharaoh/);
        assert.match(mt(24).layers.direct.text,/groan/);
        assert.match(gr(24).layers.direct.text,/he will plunder/);
    }
    if (idIndex.has("mt/wlc/Ezek/31/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/31/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/31/${n}`);
        assert.match(mt(3).layers.direct.text,/cedar in Lebanon.*thick boughs/);
        assert.match(gr(3).layers.direct.text,/cypress in Lebanon.*clouds/);
        assert.deepEqual(mt(5).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["פארתו","פֹארֹתָ֛יו"]]);
        assert.match(mt(15).layers.direct.text,/I caused mourning/);
        assert.match(gr(15).layers.direct.text,/the deep mourned him/);
        assert.match(mt(16).layers.direct.text,/were comforted/);
        assert.match(gr(16).layers.direct.text,/were comforting him/);
        assert.match(mt(17).layers.direct.text,/his arm/);
        assert.match(gr(17).layers.direct.text,/his offspring/);
        assert.match(mt(18).layers.direct.text,/you will be brought down/);
        assert.match(gr(18).layers.direct.text,/Go down and be brought down/);
    }
    if (idIndex.has("mt/wlc/Ezek/32/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/32/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/32/${n}`);
        assert.match(mt(1).layers.direct.text,/twelfth year.*twelfth month/);
        assert.match(gr(1).layers.direct.text,/twelfth year.*tenth month/);
        assert.match(mt(17).layers.direct.text,/fifteenth day of the month/);
        assert.match(gr(17).layers.direct.text,/fifteenth day of the first month/);
        assert.match(mt(3).layers.direct.text,/my net.*my dragnet/);
        const v=gr(3);
        const word=v.source_tokens.find(t=>t.surface==="τά\u009aδε");
        assert.match(v.source_text,/τά\u009aδε/);
        const thus=v.layers.direct.tokens.find(t=>t.surface==="Thus");
        assert.ok(highlight(v,thus.id).has(word.components[0].id));
        assert.match(v.layers.transliteration.text,/^tade /);
        assert.match(v.layers.direct.text,/nets of many peoples.*my hook/);
        assert.equal(gr(19),undefined);
        for (const [start,m,g] of [[19,[19,20,21],[20,21]],[22,[22,23],[22,23]],[24,[24,25],[24,25]]]) {
            const span=findMappingForMT(mt(start).id);
            assert.equal(span.relation,"span");
            assert.deepEqual(span.mt,m.map(n=>mt(n).id));
            assert.deepEqual(span.lxx,g.map(n=>gr(n).id));
        }
        assert.match(mt(27).layers.direct.text,/will not lie/);
        assert.match(gr(27).layers.direct.text,/lay down.*long ago/);
        assert.match(mt(29).layers.direct.text,/Edom/);
        assert.match(gr(29).layers.direct.text,/Assyria/);
        for (const [n,written,oral] of [[31,"המונה","הֲמוֹנ֑וֹ"],[32,"חתיתו","חִתִּיתִ֖י"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[[written,oral]]);
        assert.match(mt(32).layers.direct.text,/my terror/);
        assert.match(gr(32).layers.direct.text,/his terror/);
    }
    if (idIndex.has("mt/wlc/Ezek/33/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/33/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/33/${n}`);
        assert.match(mt(7).layers.direct.text,/warn them on my behalf/);
        assert.doesNotMatch(gr(7).layers.direct.text,/warn/);
        const v=mt(11), calls=v.layers.direct.tokens.filter(t=>t.surface==="Turn");
        const verbs=v.source_tokens.filter(t=>t.surface==="שׁ֣וּבוּ"||t.surface==="שׁ֜וּבוּ");
        assert.equal(calls.length,2);
        assert.equal(verbs.length,2);
        for (const [i,word] of calls.entries()) {
            const active=highlight(v,word.id);
            assert.ok(active.has(verbs[i].components[0].id));
            assert.ok(!active.has(verbs[1-i].components[0].id));
        }
        for (const [n,written,oral] of [[13,"צדקתו","צִדְקֹתָיו֙"],[16,"חטאתו","חַטֹּאתָיו֙"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[[written,oral]]);
        assert.match(mt(21).layers.direct.text,/tenth month.*fugitive from Jerusalem/);
        assert.match(gr(21).layers.direct.text,/twelfth month.*one who escaped from Jerusalem/);
        assert.match(gr(21).source_text,/πέμπτῃ τοῖ μηνός/);
        assert.equal(gr(26),undefined);
        assert.equal(findMappingForMT(mt(25).id).relation,"partial");
        assert.equal(findMappingForMT(mt(26).id).relation,"unmatched");
        assert.deepEqual(findMappingForMT(mt(26).id).lxx,[]);
        assert.match(mt(31).layers.direct.text,/their own unjust gain/);
        assert.match(gr(31).layers.direct.text,/falsehood.*defilements/);
        assert.match(mt(32).layers.direct.text,/song of love/);
        assert.match(gr(32).layers.direct.text,/stringed instrument/);
    }
    if (idIndex.has("mt/wlc/Ezek/34/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/34/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/34/${n}`);
        assert.match(mt(3).layers.direct.text,/eat the fat/);
        assert.match(gr(3).layers.direct.text,/consume the milk/);
        assert.equal(findMappingForMT(mt(9).id).relation,"partial");
        const v=gr(12);
        assert.match(v.source_text,/^Xώσπερ .*διεσ πάρησαν/);
        assert.match(v.layers.transliteration.text,/^hōsper /);
        const word=v.layers.direct.tokens.find(t=>t.surface==="scattered"&&highlight(v,t.id).has(v.source_tokens.find(w=>w.surface==="διεσ").components[0].id));
        assert.ok(word);
        for (const s of ["διεσ","πάρησαν"])
            assert.ok(highlight(v,word.id).has(v.source_tokens.find(w=>w.surface===s).components[0].id));
        assert.match(mt(16).layers.direct.text,/destroy the fat one and the strong one/);
        assert.match(gr(16).layers.direct.text,/guard the strong one/);
        assert.match(mt(25).layers.direct.text,/covenant of peace with them/);
        assert.match(gr(25).layers.direct.text,/covenant of peace with David/);
        assert.match(mt(29).layers.direct.text,/a planting for renown/);
        assert.match(gr(29).layers.direct.text,/a plant of peace/);
        assert.match(mt(31).layers.direct.text,/You are humans/);
        assert.doesNotMatch(gr(31).layers.direct.text,/humans/);
    }
    if (idIndex.has("mt/wlc/Ezek/35/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/35/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/35/${n}`);
        for (const [n,phrase,english,parts] of [[2,/ἐπί στρεψον/,"turn",["ἐπί","στρεψον"]],[11,/γνωσθή\. σομαί/,"known",["γνωσθή","σομαί"]]]) {
            const v=gr(n);
            assert.match(v.source_text,phrase);
            const token=v.layers.direct.tokens.find(t=>t.surface===english);
            const active=highlight(v,token.id);
            for (const part of parts)
                assert.ok(active.has(v.source_tokens.find(w=>w.surface===part).components[0].id));
        }
        assert.equal((mt(6).layers.direct.text.match(/blood will pursue you/g)||[]).length,2);
        assert.equal((gr(6).layers.direct.text.match(/blood will pursue you/g)||[]).length,1);
        assert.match(mt(7).layers.direct.text,/passing through.*returning/);
        assert.match(gr(7).layers.direct.text,/people and livestock/);
        for (const [n,written,oral] of [[9,"תישבנה","תָשֹׁ֑בְנָה"],[12,"שממה","שָׁמֵ֑מוּ"]])
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[[written,oral]]);
        assert.match(mt(9).layers.direct.text,/will not be restored/);
        assert.match(gr(9).layers.direct.text,/will never again be inhabited/);
        assert.match(mt(10).layers.direct.text,/we shall possess it.*Yahweh was there/);
        assert.match(gr(10).layers.direct.text,/I will inherit them.*the Lord is there/);
        assert.equal(findMappingForMT(mt(15).id).relation,"partial");
    }
    if (idIndex.has("mt/wlc/Ezek/36/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/36/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/36/${n}`);
        assert.match(mt(8).layers.direct.text,/branches.*fruit.*will soon come/);
        assert.match(gr(8).layers.direct.text,/eat your grapes and fruit.*hope to come/);
        assert.deepEqual(mt(13).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["אתי","אָ֑תְּ"],["גויך","גּוֹיַ֖יִךְ"]]);
        assert.deepEqual(mt(14).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["וגויך","וְגוֹיַ֖יִךְ"],["תכשלי","תְשַׁכְּלִי"]]);
        assert.deepEqual(mt(15).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["וגויך","וְגוֹיַ֨יִךְ֙"]]);
        assert.equal(findMappingForMT(mt(15).id).relation,"partial");
        for (const n of [17,29]) {
            const s=findMappingForMT(mt(n).id);
            assert.equal(s.relation,"span");
            assert.deepEqual(s.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(s.lxx,[gr(n).id,gr(n+1).id]);
        }
        assert.match(mt(18).layers.direct.text,/blood which they shed/);
        assert.doesNotMatch(gr(18).layers.direct.text,/blood/);
        assert.match(mt(26).layers.direct.text,/heart of stone.*heart of flesh/);
        assert.match(gr(26).layers.direct.text,/stony heart.*heart made of flesh/);
        assert.match(gr(30).layers.direct.text,/multiply it.*famine/);
        assert.match(mt(35).layers.direct.text,/garden of Eden/);
        assert.match(gr(35).layers.direct.text,/garden of delight/);
        assert.match(mt(36).layers.direct.text,/have done it/);
        assert.match(gr(36).layers.direct.text,/will do it/);
    }
    if (idIndex.has("mt/wlc/Ezek/37/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/37/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/37/${n}`);
        assert.match(gr(4).source_text,/ΙΙροφήτευσον.*Tὰ ὀστᾶ/);
        assert.match(gr(5).layers.direct.text,/breath of life/);
        assert.match(mt(6).layers.direct.text,/put breath into you/);
        assert.match(gr(6).layers.direct.text,/put my spirit into you/);
        assert.match(mt(9).layers.direct.text,/from the four winds, O breath/);
        assert.match(gr(9).layers.direct.text,/from the four winds and breathe/);
        assert.match(mt(10).layers.direct.text,/a very great army/);
        assert.match(gr(10).layers.direct.text,/an exceedingly great gathering/);
        assert.deepEqual(mt(16).readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]),[
            ["26XHX","חברו","26HZ4","חֲבֵרָ֑יו"],
            ["267E1","חברו","26uQs","חֲבֵרָֽיו"]
        ]);
        const v=mt(16), mates=v.layers.direct.tokens.filter(t=>t.surface==="companions");
        assert.equal(mates.length,2);
        for (const [i,t] of mates.entries()) {
            const current=v.source_tokens.find(w=>w.upstream_id===v.readings[i].ketiv.upstream_id);
            const sibling=v.source_tokens.find(w=>w.upstream_id===v.readings[1-i].ketiv.upstream_id);
            const h=highlight(v,t.id);
            assert.ok(h.has(current.components[0].id));
            assert.ok(!h.has(sibling.components[0].id));
        }
        assert.deepEqual(mt(19).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["חברו","חֲבֵרָ֑יו"]]);
        assert.match(mt(19).layers.direct.text,/one in my hand/);
        assert.match(gr(19).layers.direct.text,/one rod in the hand of Judah/);
        assert.deepEqual(mt(22).readings.map(r=>[r.ketiv.surface,r.qere.surface]),[["יהיה","יִֽהְיוּ"]]);
        assert.match(mt(23).layers.direct.text,/dwelling places where they sinned/);
        assert.match(gr(23).layers.direct.text,/lawless deeds in which they sinned/);
    }
    if (idIndex.has("mt/wlc/Ezek/38/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/38/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/38/${n}`);
        assert.match(mt(2).layers.direct.text,/chief prince of Meshech and Tubal/);
        assert.match(gr(2).layers.direct.text,/ruler of Rhos, Mesoch and Thobel/);
        assert.match(mt(4).layers.direct.text,/hooks in your jaws/);
        assert.doesNotMatch(gr(4).layers.direct.text,/hooks/);
        assert.match(gr(5).source_text,/^ΙΙέρσαι/);
        assert.match(gr(5).layers.direct.text,/^Persians/);
        assert.match(mt(7).layers.direct.text,/a guard for them/);
        assert.match(gr(7).layers.direct.text,/a guard for me/);
        const v7=gr(7), fused=v7.source_tokens.find(t=>t.surface==="καἴπᾶσα");
        const direct7=v7.layers.direct.tokens.filter(t=>t.surface==="and" || t.surface==="all");
        assert.equal(direct7.length,3);
        assert.ok(highlight(v7,direct7[0].id).has(fused.components[0].id));
        assert.ok(highlight(v7,direct7[1].id).has(fused.components[0].id));
        assert.ok(!highlight(v7,direct7[2].id).has(fused.components[0].id));
        assert.match(mt(12).layers.direct.text,/turn your hand/);
        assert.match(gr(12).layers.direct.text,/turn my hand/);
        assert.match(mt(13).layers.direct.text,/merchants of Tarshish/);
        const v13=gr(13), carthage=v13.layers.direct.tokens.find(t=>t.surface==="Carthaginian");
        assert.match(v13.source_text,/Καρχη· δόνιοι/);
        for (const fragment of ["Καρχη","δόνιοι"]) {
            assert.ok(highlight(v13,carthage.id).has(v13.source_tokens.find(t=>t.surface===fragment).components[0].id));
        }
        assert.match(mt(14).layers.direct.text,/Will you not know/);
        assert.match(gr(14).layers.direct.text,/Will you not be roused/);
        assert.match(mt(20).layers.direct.text,/the steep slopes will fall/);
        assert.match(gr(20).layers.direct.text,/the ravines will fall/);
        assert.match(mt(22).layers.direct.text,/pestilence/);
        assert.match(gr(22).layers.direct.text,/with death/);
        assert.doesNotMatch(mt(23).layers.direct.text,/glorified/);
        assert.match(gr(23).layers.direct.text,/I will be glorified/);
    }

    if (idIndex.has("mt/wlc/Ezek/39/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/39/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/39/${n}`);
        for (const [lo,hi] of [[3,4],[11,13]]) {
            const map=findMappingForMT(mt(lo).id);
            assert.equal(map.relation,"span");
            assert.deepEqual(map.mt,Array.from({length:hi-lo+1},(_,i)=>mt(lo+i).id));
            assert.deepEqual(map.lxx,Array.from({length:hi-lo+1},(_,i)=>gr(lo+i).id));
        }
        assert.equal(findMappingForMT(mt(28).id).relation,"partial");
        assert.match(gr(3).source_text,/^§ ³καὶ/u);
        assert.match(gr(3).source_text,/\(⁴\) καὶ/u);
        assert.match(gr(13).source_text,/\(¹³\) καὶ/u);
        for (const [n,marks] of [[3,["³","(⁴)"]],[13,["(¹³)"]]]) {
            const verse=gr(n);
            for (const mark of marks) {
                const token=verse.source_tokens.find(t=>t.surface.trim()===mark);
                assert.equal(token.kind,"punctuation");
                assert.deepEqual(highlight(verse,token.id),new Set([token.id]));
            }
        }
        for (const [n,english,fragments] of [[9,"fire",["π","ῦρ"]],[12,"Gog",["Γ","ὼγ"]],[27,"gather",["συνα","γαγεῖν"]]]) {
            const verse=gr(n), target=verse.layers.direct.tokens.find(t=>t.surface===english);
            const active=highlight(verse,target.id);
            for (const fragment of fragments) assert.ok(active.has(verse.source_tokens.find(t=>t.surface===fragment).components[0].id));
            if (n===12) {
                assert.ok(!active.has(verse.source_tokens.find(t=>t.surface==="Γώγ").components[0].id));
            }
        }
        assert.match(mt(6).layers.direct.text,/fire upon Magog/);
        assert.match(gr(6).layers.direct.text,/fire upon Gog/);
        assert.match(mt(20).layers.direct.text,/horse and chariot/);
        assert.match(gr(20).layers.direct.text,/horse and rider/);
        assert.deepEqual(mt(25).readings.map(r=>[r.ketiv.surface,r.ketiv.upstream_id,r.qere.surface,r.qere.upstream_id]),
            [["שבית","26RGN","שְׁב֣וּת","26taf"]]);
        const v25=mt(25), fortunes=v25.layers.direct.tokens.find(t=>t.surface==="fortunes");
        assert.ok(highlight(v25,fortunes.id).has(v25.source_tokens.find(t=>t.upstream_id==="26RGN").components[0].id));
        assert.match(gr(25).source_text,/Nῦν/);
        assert.match(mt(29).layers.direct.text,/poured out my spirit/);
        assert.match(gr(29).layers.direct.text,/poured out my wrath/);
    }

    if (idIndex.has("mt/wlc/Ezek/40/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/40/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/40/${n}`);
        const expected={
            6: [["26TE3","26S85","במעלותו","בְּמַֽעֲלוֹתָ֑יו"]],
            9: [["262Sq","26M6J","ואילו","וְאֵילָ֖יו"]],
            15: [["26qAb","26K9x","היאתון","הָֽאִית֔וֹן"]],
            21: [["26PeF","26iyu","ותאו","וְתָאָ֗יו"],["26EPB","26BpP","ואילו","וְאֵילָ֤יו"],["26RS6","26QeB","ואלמו","וְאֵֽלַמָּיו֙"]],
            22: [["268Rd","26ff8","וחלונו","וְחַלּוֹנָ֤יו"],["26d4k","26Qr5","ואלמו","וְאֵֽלַמָּיו֙"],["261hR","266Qc","ותמרו","וְתִ֣מֹרָ֔יו"],["26GGJ","26pEU","ואילמו","וְאֵֽילַמָּ֖יו"]],
            24: [["26TES","26APL","אילו","אֵילָיו֙"],["26ZDp","2615v","ואילמו","וְאֵ֣ילַמָּ֔יו"]],
            25: [["268US","26Hoy","ולאילמו","וּלְאֵֽילַמָּיו֙"]],
            26: [["26JEr","26QiW","עלותו","עֹֽלוֹתָ֔יו"],["26CT6","26xLM","ואלמו","וְאֵֽלַמָּ֖יו"],["26ZBY","26mqh","אילו","אֵילָֽיו"]],
            29: [["26hkB","26KCZ","ותאו","וְתָאָ֞יו"],["26Rdk","26pi8","ואילו","וְאֵילָ֤יו"],["26QjT","26cGB","ואלמו","וְאֵֽלַמָּיו֙"],["26fmg","2615j","ולאלמו","וּלְאֵלַמָּ֖יו"]],
            31: [["26zi4","26KVs","אילו","אֵילָ֑יו"],["26fYp","26Bgt","מעלו","מַעֲלָֽיו"]],
            33: [["26JdL","26kL5","ותאו","וְתָאָ֞יו"],["26cPL","26pEE","ואלו","וְאֵלָ֤יו"],["26DJz","266kc","ואלמו","וְאֵֽלַמָּיו֙"],["26r9A","26JTd","ולאלמו","וּלְאֵלַמָּ֖יו"]],
            34: [["26pWm","26JSR","ואלמו","וְאֵלַמָּ֗יו"],["26JVN","26HTu","אלו","אֵלָ֖יו"],["26yWZ","26aqk","מעלו","מַעֲלָֽיו"]],
            36: [["26SEo","26QQV","תאו","תָּאָיו֙"],["26hQg","26Rqg","אלו","אֵלָ֣יו"],["26uWB","26SXR","ואלמו","וְאֵֽלַמָּ֔יו"]],
            37: [["26srU","26a4E","ואילו","וְאֵילָ֗יו"],["26dtY","26tt3","אילו","אֵילָ֖יו"],["26kje","261gK","מעלו","מַעֲלָֽיו"]]
        };
        for (const [n,readings] of Object.entries(expected)) {
            assert.deepEqual(mt(n).readings.map(r=>[r.ketiv.upstream_id,r.qere.upstream_id,r.ketiv.surface,r.qere.surface]),readings);
        }
        for (const [lo,hi] of [[7,10],[38,41]]) {
            const row=findMappingForMT(mt(lo).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,Array.from({length:hi-lo+1},(_,i)=>mt(lo+i).id));
            assert.deepEqual(row.lxx,Array.from({length:hi-lo+1},(_,i)=>gr(lo+i).id));
        }
        assert.equal(gr(30),undefined);
        assert.equal(findMappingForMT(mt(30).id).relation,"unmatched");
        assert.deepEqual(findMappingForMT(mt(30).id).lxx,[]);
        assert.deepEqual(findMappingForMT(mt(31).id).lxx,[gr(31).id]);
        const v9=gr(9), two=v9.layers.direct.tokens.find(t=>t.surface==="two");
        const ands=v9.layers.direct.tokens.filter(t=>t.surface==="and" || t.surface==="And");
        const fused=v9.source_tokens.find(t=>t.surface==="δύοκαὶ").components[0].id;
        assert.equal(ands.length,3);
        assert.ok(highlight(v9,two.id).has(fused));
        assert.ok(highlight(v9,ands[2].id).has(fused));
        assert.ok(!highlight(v9,ands[1].id).has(fused));
        assert.match(mt(13).layers.direct.text,/from the roof.*to its roof/);
        assert.match(gr(13).layers.direct.text,/from the wall.*to the wall/);
        assert.match(mt(14).layers.direct.text,/sixty cubits/);
        assert.match(gr(14).layers.direct.text,/twenty cubits/);
        const v16=gr(16), palms=v16.layers.direct.tokens.find(t=>t.surface==="palms");
        for (const fragment of ["φοί","νικες"]) {
            assert.ok(highlight(v16,palms.id).has(v16.source_tokens.find(t=>t.surface===fragment).components[0].id));
        }
        assert.match(mt(17).layers.direct.text,/outer court/);
        assert.match(gr(17).layers.direct.text,/inner court/);
        assert.match(mt(42).layers.direct.text,/one cubit and a half long/);
        assert.match(gr(42).layers.direct.text,/two and a half cubits long/);
        assert.match(mt(49).layers.direct.text,/eleven cubits/);
        assert.match(gr(49).layers.direct.text,/twelve cubits/);
        assert.match(gr(49).layers.direct.text,/ten steps/);
    }

    if (idIndex.has("mt/wlc/Ezek/41/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/41/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/41/${n}`);
        for (const [lo,hi] of [[1,2],[21,24]]) {
            const row=findMappingForMT(mt(lo).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,Array.from({length:hi-lo+1},(_,i)=>mt(lo+i).id));
            assert.deepEqual(row.lxx,Array.from({length:hi-lo+1},(_,i)=>gr(lo+i).id));
        }
        assert.match(gr(2).source_text,/ἔνθεν, \(2\) καὶ/u);
        assert.match(gr(16).source_text,/τρισὶν \/ὤστε/u);
        for (const [verse, mark] of [[gr(2),"(2)"],[gr(16),"/"]]) {
            const punct=verse.source_tokens.find(t=>t.surface.trim()===mark);
            assert.equal(punct.kind,"punctuation");
            assert.deepEqual(highlight(verse,punct.id),new Set([punct.id]));
        }
        const v16=gr(16), conjunction=v16.source_tokens.find(t=>t.surface==="ὤστε");
        const so=v16.layers.direct.tokens.find(t=>t.surface==="so");
        assert.ok(highlight(v16,so.id).has(conjunction.components[0].id));
        assert.ok(!highlight(v16,so.id).has(v16.source_tokens.find(t=>t.surface.trim()==="/").id));
        assert.match(mt(4).layers.direct.text,/its length: twenty cubits/);
        assert.match(gr(4).layers.direct.text,/doors: forty cubits/);
        assert.match(mt(6).layers.direct.text,/thirty-three times/);
        assert.match(gr(6).layers.direct.text,/thirty, three times, twice/);
        for (const [n,k,ks,q,qs,english] of [
            [8,"26dhx","מיסדות","26vRK","מוּסְד֤וֹת","foundations"],
            [15,"26ZRL","ואתוקיהא","26jaX","וְאַתִּיקֶ֛יהָא","galleries"],
        ]) {
            const v=mt(n);
            assert.deepEqual(v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]),[[k,ks,q,qs]]);
            const eng=v.layers.direct.tokens.find(t=>t.surface===english);
            assert.ok(highlight(v,eng.id).has(v.source_tokens.find(t=>t.upstream_id===k).components.find(c=>c.morphology.startsWith("N")).id));
        }
        assert.match(mt(20).source_text,/הַׄהֵׄיׄכָֽׄלׄ/u);
        assert.match(mt(22).layers.direct.text,/corners.*length.*walls were of wood/);
        assert.match(gr(22).layers.direct.text,/width, two cubits.*horns.*base/);
        assert.match(mt(22).layers.direct.text,/before Yahweh/);
        assert.doesNotMatch(gr(22).layers.direct.text,/before the Lord|Yahweh/);
    }

    if (idIndex.has("mt/wlc/Ezek/42/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/42/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/42/${n}`);
        for (const [lo,hi] of [[3,6],[9,12],[18,19]]) {
            const row=findMappingForMT(mt(lo).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,Array.from({length:hi-lo+1},(_,i)=>mt(lo+i).id));
            assert.deepEqual(row.lxx,Array.from({length:hi-lo+1},(_,i)=>gr(lo+i).id));
        }
        assert.match(mt(1).layers.direct.text,/outer court/);
        assert.match(gr(1).layers.direct.text,/inner court/);
        assert.match(mt(4).layers.direct.text,/a way of one cubit/);
        assert.match(gr(3).layers.direct.text,/one hundred cubits long/);
        const actual=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]);
        assert.deepEqual(actual(mt(9)),[["26Mwv","ומתחתה","262Lg","וּמִתַּ֖חַת"],
            ["26DfV","לשכות","26CYE","הַלְּשָׁכ֣וֹת"],["26pCg","המבוא","26wTv","הַמֵּבִיא֙"]]);
        assert.deepEqual(actual(mt(14)),[["26eXX","ילבשו","26EEg","וְלָבְשׁוּ֙"]]);
        assert.deepEqual(actual(mt(16)),[["269vJ","אמות","26T6b","מֵא֥וֹת"]]);
        const v9=mt(9), first=v9.source_tokens.find(t=>t.upstream_id==="26Mwv"),
            second=v9.source_tokens.find(t=>t.upstream_id==="26DfV");
        const active=word=>highlight(v9,v9.layers.direct.tokens.find(t=>t.surface===word).id);
        assert.ok(active("below").has(first.components.find(c=>c.surface==="תחת").id));
        assert.ok(!active("below").has(second.components[0].id));
        assert.ok(active("chambers").has(second.components[0].id));
        assert.ok(!active("chambers").has(first.components.find(c=>c.surface==="תחת").id));
        assert.match(gr(13).layers.direct.text,/sons of Saddouk/);
        assert.doesNotMatch(mt(13).layers.direct.text,/Zadok|Saddouk/);
        assert.match(mt(17).layers.direct.text,/five hundred reeds/);
        assert.match(gr(17).layers.direct.text,/five hundred cubits/);
        assert.match(mt(18).layers.direct.text,/side of the south/);
        assert.match(gr(19).layers.direct.text,/toward the south/);
        assert.match(mt(19).layers.direct.text,/side of the sea/);
        assert.match(gr(18).layers.direct.text,/toward the sea/);
    }

    if (idIndex.has("mt/wlc/Ezek/43/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/43/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/43/${n}`);
        assert.match(mt(2).layers.direct.text,/sound of many waters/);
        assert.match(gr(2).layers.direct.text,/sound of the camp/);
        assert.match(mt(3).layers.direct.text,/destroy the city/);
        assert.match(gr(3).layers.direct.text,/anoint the city.*vision of the chariot/);
        assert.match(mt(7).layers.direct.text,/where I will dwell.*corpses of their kings/);
        assert.match(gr(7).layers.direct.text,/my name will dwell.*bloodshed of the rulers/);
        assert.match(mt(10).layers.direct.text,/be ashamed.*measure the plan/);
        assert.match(gr(10).layers.direct.text,/cease from their sins/);
        const readingIds=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]);
        assert.deepEqual(readingIds(mt(11)),[["26WVg","צורתי","26eP8","צ֨וּרֹתָ֤יו"],["26bie","תורתו","26Ape","תּוֹרֹתָיו֙"]]);
        assert.deepEqual(readingIds(mt(16)),[["26jjs","והאראיל","26d63","וְהָאֲרִיאֵ֗ל"]]);
        assert.deepEqual(readingIds(mt(26)),[["26zuf","ידו","266uN","יָדָֽיו"]]);
        const forms=mt(11).layers.direct.tokens.filter(t=>t.surface==="forms");
        assert.equal(forms.length,2);
        const variantForm=mt(11).source_tokens.find(t=>t.upstream_id==="26WVg").components[0].id;
        assert.ok(!highlight(mt(11),forms[0].id).has(variantForm));
        assert.ok(highlight(mt(11),forms[1].id).has(variantForm));
        assert.match(mt(15).layers.direct.text,/four horns/);
        assert.match(gr(15).layers.direct.text,/above the horns, was a cubit/);
        assert.match(mt(22).layers.direct.text,/an unblemished male kid/);
        const g22=gr(22),calf=g22.layers.direct.tokens.find(t=>t.surface==="calf");
        assert.match(g22.layers.direct.text,/two unblemished kids/);
        for (const fragment of ["μόσ","χῳ"]) {
            assert.ok(highlight(g22,calf.id).has(g22.source_tokens.find(t=>t.surface===fragment).components[0].id));
        }
        assert.match(mt(26).layers.direct.text,/fill its hands/);
        assert.match(gr(26).layers.direct.text,/fill their hands/);
    }

    if (idIndex.has("mt/wlc/Ezek/44/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/44/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/44/${n}`);
        for (let n=1;n<=31;++n) {
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.mt,[mt(n).id]);
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(2).layers.direct.text,/has entered through it/);
        assert.match(gr(2).layers.direct.text,/will enter through it/);
        const readingIds=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]);
        assert.deepEqual(readingIds(mt(5)),[["26Z74","תורתו","26uBg","תּֽוֹרֹתָ֑יו"]]);
        assert.deepEqual(readingIds(mt(24)),[["26738","לשפט","26h9i","לְמִשְׁפָּ֔ט"],["26y7B","ושפטהו","26992","יִשְׁפְּט֑וּהוּ"]]);
        const m24=mt(24),judges=m24.layers.direct.tokens.filter(t=>t.surface==="judge");
        assert.equal(judges.length,2);
        for (const [i,id] of ["26738","26y7B"].entries()) {
            const occurrence=m24.source_tokens.find(t=>t.upstream_id===id).components.find(c=>c.surface==="שפט");
            assert.ok(highlight(m24,judges[i].id).has(occurrence.id));
            assert.ok(!highlight(m24,judges[1-i].id).has(occurrence.id));
        }
        assert.match(mt(24).layers.direct.text,/in a dispute/);
        assert.match(gr(24).layers.direct.text,/a case involving blood/);
        const v9=gr(9), no=v9.layers.direct.tokens.find(t=>t.surface==="No");
        for (const p of ["Π","ᾶς"])
            assert.ok(highlight(v9,no.id).has(v9.source_tokens.find(t=>t.surface===p).components[0].id));
        const v20=gr(20);
        assert.match(v20.source_text,/^§ 20 καὶ/);
        for (const surface of ["§"," 20"]) {
            const token=v20.source_tokens.find(w=>w.surface===surface);
            assert.equal(token.kind,"punctuation");
            assert.deepEqual(token.components,[]);
            assert.deepEqual(highlight(v20,token.id),new Set([token.id]));
        }
        assert.match(mt(20).layers.direct.text,/grow long.*trim the hair/);
        assert.match(v20.layers.direct.text,/clip their hair bare.*cover their heads/);
        for (const [word,surface] of [["cover","καλύψουσιν"],["indeed","καλύπτοντες"]]) {
            const key=v20.source_tokens.find(t=>t.surface===surface).components[0].id;
            assert.ok(highlight(v20,v20.layers.direct.tokens.find(t=>t.surface===word).id).has(key));
        }
        assert.match(mt(30).layers.direct.text,/your dough/);
        assert.match(gr(30).layers.direct.text,/the firstborn of everything/);
    }


    if (idIndex.has("mt/wlc/Ezek/45/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/45/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/45/${n}`);
        for (let n=1;n<=25;++n) {
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.mt,[mt(n).id]);
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        for (const n of [1,3,5]) {
            assert.match(mt(n).layers.direct.text,/twenty-five thousand in length and ten thousand in width/);
            assert.match(gr(n).layers.direct.text,/twenty-five thousand in length and twenty thousand in width/i);
        }
        const v1=gr(1), lengths=v1.layers.direct.tokens.filter(t=>t.surface==="thousand");
        const sourceThousands=v1.source_tokens.filter(t=>t.surface==="χιλιάδας");
        assert.equal(lengths.length,2);
        for (const [i,t] of lengths.entries()) {
            const set=highlight(v1,t.id);
            assert.ok(set.has(sourceThousands[i].components[0].id));
            assert.ok(!set.has(sourceThousands[1-i].components[0].id));
        }
        const readingIds=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]);
        assert.deepEqual(readingIds(mt(3)),[["26ETb","חמש","26Qet","חֲמִשָּׁ֤ה"]]);
        assert.deepEqual(readingIds(mt(5)),[["26hW7","יהיה","26GwM","וְֽהָיָ֡ה"]]);
        assert.match(mt(5).layers.direct.text,/twenty chambers/);
        assert.match(gr(5).layers.direct.text,/cities to live in/);
        assert.match(mt(12).layers.direct.text,/twenty gerahs.*twenty-five shekels, fifteen shekels/);
        assert.match(gr(12).layers.direct.text,/twenty obols.*ten shekels and fifty shekels/);
        assert.match(mt(15).layers.direct.text,/out of two hundred.*atonement for them/);
        assert.match(gr(15).layers.direct.text,/from ten.*atonement for you/);
        assert.match(mt(19).layers.direct.text,/four corners of the ledge of the altar/);
        assert.match(gr(19).layers.direct.text,/four corners of the temple, and on the altar/);
        assert.match(mt(20).layers.direct.text,/seventh day of the month/);
        assert.match(gr(20).layers.direct.text,/seventh month, on the first day/);
        assert.match(mt(24).layers.direct.text,/an ephah for the bull and an ephah for the ram/);
        assert.match(gr(24).layers.direct.text,/a cake for the calf and a cake for the ram/);
    }


    if (idIndex.has("mt/wlc/Ezek/46/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/46/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/46/${n}`);
        for (const n of [2,21]) {
            const row=findMappingForMT(mt(n).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(row.lxx,[gr(n).id,gr(n+1).id]);
        }
        assert.match(mt(2).layers.direct.text,/bow down on the threshold.*until the evening/);
        assert.doesNotMatch(gr(2).layers.direct.text,/bow down/);
        assert.match(gr(3).layers.direct.text,/bow down at the threshold.*until evening/);
        assert.match(mt(5).layers.direct.text,/an ephah for the ram/);
        assert.match(gr(5).layers.direct.text,/a cake for the ram/);
        assert.match(mt(10).layers.direct.text,/they shall go out/);
        assert.match(gr(10).layers.direct.text,/he shall go out/);
        assert.match(mt(12).layers.direct.text,/shall be opened for him/);
        assert.match(gr(12).layers.direct.text,/shall open .* for himself/);
        const readings=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]);
        assert.deepEqual(readings(mt(9)),[["262oU","יצאו","26CHT","יֵצֵֽא"]]);
        assert.deepEqual(readings(mt(15)),[["26SZz","ועשו","26oWQ","יַעֲשׂ֨וּ"]]);
        assert.deepEqual(readings(mt(19)),[["26FZ9","בירכתם","26rgN","בַּיַּרְכָתַ֖יִם"]]);
        for (const v of [mt(9),gr(9)]) {
            const gates=v.layers.direct.tokens.filter(t=>t.surface==="gate");
            assert.equal(gates.length,5);
            // Opposite gate occurrences are not interchangeable, even with the same English surface.
            for (const g of gates.slice(0,4))
                for (const other of gates.filter(t=>t.id!==g.id))
                    assert.ok(!highlight(v,g.id).has(other.id));
        }
        const v22=gr(22), mark=v22.source_tokens.find(t=>t.surface===" (22)");
        assert.match(v22.source_text,/αὐλή, \(22\) αὐλὴ/u);
        assert.equal(mark.kind,"punctuation");
        assert.deepEqual(mark.components,[]);
        assert.deepEqual(highlight(v22,mark.id),new Set([mark.id]));
        assert.match(v22.layers.direct.text,/forty cubits in length and thirty cubits in width/);
        assert.match(mt(19).layers.direct.text,/toward the west/);
        assert.doesNotMatch(gr(19).layers.direct.text,/toward the west/);
    }


    if (idIndex.has("mt/wlc/Ezek/47/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/47/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/47/${n}`);
        for (const n of [15,19]) {
            const row=findMappingForMT(mt(n).id);
            assert.equal(row.relation,"span");
            assert.deepEqual(row.mt,[mt(n).id,mt(n+1).id]);
            assert.deepEqual(row.lxx,[gr(n).id,gr(n+1).id]);
        }
        assert.match(mt(3).layers.direct.text,/up to the ankles/);
        assert.match(gr(3).layers.direct.text,/water of release/);
        assert.match(mt(4).layers.direct.text,/up to the knees.*up to the waist/);
        assert.match(gr(4).layers.direct.text,/up to the thighs.*up to the waist/);
        assert.match(mt(9).layers.direct.text,/two streams/);
        assert.doesNotMatch(gr(9).layers.direct.text,/two streams/);
        const readingIds=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere.upstream_id,r.qere.surface]);
        assert.deepEqual(readingIds(mt(8)),[["265oH","ונרפאו","26NV2","וְנִרְפּ֥וּ"]]);
        assert.deepEqual(readingIds(mt(10)),[["26Vqs","יעמדו","26v1M","עָמְד֨וּ"]]);
        assert.deepEqual(readingIds(mt(11)),[["26Fo9","בצאתו","26aY5","בִּצֹּאתָ֧יו"]]);
        assert.deepEqual(readingIds(mt(12)),[["26zTR","והיו","266we","וְהָיָ֤ה"]]);
        const v20=gr(20),mark=v20.source_tokens.find(t=>t.surface===" (20)");
        assert.match(v20.source_text,/\. \(20\)τοῦτο/u);
        assert.equal(mark.kind,"punctuation");
        assert.deepEqual(mark.components,[]);
        assert.deepEqual(highlight(v20,mark.id),new Set([mark.id]));
        const thisSrc=v20.source_tokens.filter(t=>t.surface==="τοῦτο");
        const thisEng=v20.layers.direct.tokens.filter(t=>t.surface==="This");
        assert.equal(thisSrc.length,2);
        assert.equal(thisEng.length,2);
        for (let i=0;i<2;++i) {
            assert.ok(highlight(v20,thisEng[i].id).has(thisSrc[i].components[0].id));
            assert.ok(!highlight(v20,thisEng[i].id).has(thisSrc[1-i].components[0].id));
        }
        assert.match(mt(12).layers.direct.text,/its leaf for healing/);
        assert.match(gr(12).layers.direct.text,/their growth for health/);
        assert.match(mt(22).layers.direct.text,/their share shall fall with you/);
        assert.match(gr(22).layers.direct.text,/they shall eat with you/);
    }


    if (idIndex.has("mt/wlc/Ezek/48/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Ezek/48/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Ezek/48/${n}`);
        for (let n=1;n<=35;++n) {
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.mt,[mt(n).id]);
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(9).layers.direct.text,/ten thousand in width/);
        assert.match(gr(9).layers.direct.text,/twenty-five thousand in width/);
        assert.match(mt(10).layers.direct.text,/sanctuary of Yahweh/);
        assert.match(gr(10).layers.direct.text,/mountain of the holy things/);
        assert.match(mt(13).layers.direct.text,/width is ten thousand/);
        assert.match(gr(13).layers.direct.text,/width is twenty thousand/);
        const readingIds=v=>v.readings.map(r=>[r.ketiv.upstream_id,r.ketiv.surface,r.qere?.upstream_id??null,r.qere?.surface??null]);
        assert.deepEqual(readingIds(mt(14)),[["26jeb","יעבור","26pDo","יַעֲבִ֖יר"]]);
        assert.deepEqual(readingIds(mt(15)),[["26zsv","בתוכה","26PV1","בְּתוֹכֽוֹ"]]);
        assert.deepEqual(readingIds(mt(16)),[["26kGq","חמש",null,null]]);
        assert.deepEqual(readingIds(mt(18)),[["264Pm","תבואתה","26kfc","תְבֽוּאָתוֹ֙"]]);
        assert.deepEqual(readingIds(mt(21)),[["26K9Z","בתוכה","26fX4","בְּתוֹכֽוֹ"]]);
        const v16=mt(16), extra=v16.source_tokens.find(w=>w.upstream_id==="26kGq").components[0].id;
        const readFives=["26Z44","26mxZ","26P6j","26j3B"].map(k=>v16.source_tokens.find(w=>w.upstream_id===k).components[0].id);
        const fives=v16.layers.direct.tokens.filter(t=>t.surface==="five");
        assert.equal(fives.length,4);
        assert.ok(!v16.edges.some(e=>e.target_layer==="direct"&&e.source_ids.includes(extra)));
        assert.match(v16.accounting.find(a=>a.layer==="direct"&&a.id===extra).reason,/explicitly empty oral reading/);
        for (const [i,token] of fives.entries()) {
            const set=highlight(v16,token.id);
            assert.ok(set.has(readFives[i]));
            assert.ok(!set.has(extra));
            readFives.forEach((id,j)=>{if(i!==j) assert.ok(!set.has(id));});
        }
        assert.match(mt(35).layers.direct.text,/Yahweh Is There/);
        assert.match(gr(35).layers.direct.text,/shall be its name/);
        assert.doesNotMatch(gr(35).layers.direct.text,/Yahweh|Lord is there/i);
    }


    if (idIndex.has("mt/wlc/Hos/1/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Hos/1/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Hos/1/${n}`);
        for (let n=1;n<=9;++n) {
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.mt,[mt(n).id]);
            assert.deepEqual(row.lxx,[gr(n).id]);
        }
        assert.match(mt(4).layers.direct.text,/house of Jehu/);
        assert.match(gr(4).layers.direct.text,/house of Judah/);
        assert.match(mt(6).layers.direct.text,/No Compassion.*pardon them at all/);
        assert.match(gr(6).layers.direct.text,/Not Shown Mercy.*oppose them in earnest/);
        assert.match(mt(7).layers.direct.text,/house of Judah/);
        assert.doesNotMatch(gr(7).layers.direct.text,/Judah/);
        assert.match(mt(9).layers.direct.text,/will not be for you/);
        assert.match(gr(9).layers.direct.text,/am not yours/);
        for (const v of [mt(9),gr(9)]) {
            const people=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="people");
            const neg=v.source_tokens.filter(t=>t.surface==="לֹ֣א"||t.surface==="Οὐ"||t.surface==="οὐ");
            assert.equal(people.length,2);
            assert.ok(!highlight(v,people[0].id).has(people[1].id));
            assert.ok(!highlight(v,people[1].id).has(people[0].id));
            assert.ok(neg.length>=2);
        }
        const forms=gr(2).source_tokens.filter(t=>["Ὡσκῆε","Ὡσηέ"].includes(t.surface));
        assert.equal(forms.length,2);
        const names=gr(2).layers.direct.tokens.filter(t=>t.surface==="Hosea");
        assert.equal(names.length,2);
        for (let i=0;i<2;++i) {
            const hit=highlight(gr(2),names[i].id);
            assert.ok(hit.has(forms[i].components[0].id));
            assert.ok(!hit.has(forms[1-i].components[0].id));
        }
    }


    if (idIndex.has("mt/wlc/Hos/2/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Hos/2/${n}`);
        const gr=(c,n)=>idIndex.get(`lxx/swete/Hos/${c}/${n}`);
        for (let n=1;n<=25;++n) {
            const row=findMappingForMT(mt(n).id);
            assert.deepEqual(row.mt,[mt(n).id]);
            assert.deepEqual(row.lxx,[gr(n<3?1:2,n<3?n+9:n-2).id]);
        }
        assert.match(mt(4).layers.direct.text,/remove her acts of prostitution from her face/);
        assert.match(gr(2,2).layers.direct.text,/I will remove her prostitution from my face/);
        assert.match(mt(11).layers.direct.text,/for covering her nakedness/);
        assert.match(gr(2,9).layers.direct.text,/not to cover her nakedness/);
        assert.match(mt(17).layers.direct.text,/a door of hope/);
        assert.match(gr(2,15).layers.direct.text,/to open her understanding/);
        assert.match(mt(20).layers.direct.text,/make them lie down in safety/);
        const hope=gr(2,18);
        assert.match(hope.layers.direct.text,/settle you in hope/);
        const parts=hope.source_tokens.flatMap(x=>x.components).filter(x=>["ἐλπ","ίδι"].includes(x.surface));
        const english=hope.layers.direct.tokens.filter(x=>x.surface==="hope");
        assert.deepEqual(parts.map(x=>x.surface),["ἐλπ","ίδι"]);
        assert.equal(english.length,1);
        for (const p of parts) {
            assert.ok(highlight(hope,english[0].id).has(p.id));
            assert.ok(highlight(hope,p.id).has(english[0].id));
        }
        for (const [v,form] of [[mt(21),"אֵרַשְׂתִּ֥י"],[gr(2,19),"μνηστεύσομαί"]]) {
            const paired=v.source_tokens.flatMap(x=>x.components).filter(x=>x.surface===form);
            const targets=v.layers.direct.tokens.filter(x=>x.surface==="betroth");
            assert.equal(paired.length,2);
            assert.equal(targets.length,2);
            for (let i=0;i<2;++i) {
                const h=highlight(v,targets[i].id);
                assert.ok(h.has(paired[i].id)&&!h.has(paired[1-i].id));
            }
        }
        const last=gr(2,23);
        assert.match(mt(25).layers.direct.text,/he will say, “My God/);
        assert.match(last.layers.direct.text,/You are Lord, my God/);
        const copulas=last.source_tokens.flatMap(x=>x.components).filter(x=>["εἶ","εἰ"].includes(x.surface));
        assert.deepEqual(copulas.map(x=>[x.surface,x.lemma_id]),[["εἶ","pilot-grc:εἰμί"],["εἰ","pilot-grc:εἰμί"]]);
        const are=last.layers.direct.tokens.filter(x=>x.surface==="are");
        assert.equal(are.length,2);
        for (let i=0;i<2;++i) {
            const h=highlight(last,are[i].id);
            assert.ok(h.has(copulas[i].id)&&!h.has(copulas[1-i].id));
        }
    }

    if (idIndex.has("mt/wlc/Hos/3/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Hos/3/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Hos/3/${n}`);
        for (let n=1;n<=5;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(1).layers.direct.text,/loved by a companion/);
        assert.match(gr(1).layers.direct.text,/loves evil things/);
        assert.match(mt(2).layers.direct.text,/a homer of barley and a lethech of barley/);
        assert.match(gr(2).layers.direct.text,/a measure of barley and a jar of wine/);
        assert.match(mt(4).layers.direct.text,/pillar.*ephod.*teraphim/);
        assert.match(gr(4).layers.direct.text,/altar.*priesthood.*things that disclose/);
        assert.match(mt(5).layers.direct.text,/David.*tremble before Yahweh.*his goodness/);
        assert.match(gr(5).layers.direct.text,/David.*astonished at the Lord.*his good things/);
        const v=mt(2);
        const grains=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface.includes("שְׂעֹרִ"));
        const barley=v.layers.direct.tokens.filter(t=>t.surface==="barley");
        assert.equal(grains.length,2);
        assert.equal(barley.length,2);
        for (let i=0;i<2;++i) {
            const seen=highlight(v,barley[i].id);
            assert.ok(seen.has(grains[i].id)&&!seen.has(grains[1-i].id));
        }
    }

    if (idIndex.has("mt/wlc/Hos/4/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Hos/4/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Hos/4/${n}`);
        for (let n=1;n<=19;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(6).layers.direct.text,/destroyed for lack of knowledge/);
        assert.match(gr(6).layers.direct.text,/likened to someone without knowledge/);
        assert.match(gr(10).layers.direct.text,/keep prostitution/);
        assert.match(mt(11).layers.direct.text,/Prostitution and wine and new wine/);
        assert.match(gr(11).layers.direct.text,/heart of my people received wine/);
        assert.match(mt(14).layers.direct.text,/does not understand will come to ruin/);
        assert.match(gr(14).layers.direct.text,/who understood became entangled/);
        assert.match(mt(17).layers.direct.text,/Leave him alone/);
        assert.match(gr(17).layers.direct.text,/placed stumbling blocks for himself/);
        assert.match(mt(19).layers.direct.text,/their sacrifices/);
        assert.match(gr(19).layers.direct.text,/their altars/);
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        for (const [record,forms] of [[mt(2),["דמים","דמים"]],[gr(2),["αιματα","αιμασιν"]]]) {
            const source=record.source_tokens.flatMap(t=>t.components).filter(t=>forms.includes(norm(t.surface)));
            const target=record.layers.direct.tokens.filter(t=>t.surface==="bloodshed");
            assert.deepEqual(source.map(t=>norm(t.surface)),forms);
            assert.equal(target.length,2);
            for (let i=0;i<2;++i) {
                const h=highlight(record,target[i].id);
                assert.ok(h.has(source[i].id)&&!h.has(source[1-i].id));
            }
        }
    }

    if (idIndex.has("mt/wlc/Hos/5/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Hos/5/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Hos/5/${n}`);
        for (let n=1;n<=15;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(7).layers.direct.text,/a new moon will devour/);
        assert.match(gr(7).layers.direct.text,/the blight will devour/);
        assert.match(mt(11).layers.direct.text,/Ephraim is oppressed/);
        assert.match(gr(11).layers.direct.text,/Ephraim oppressed his opponent/);
        assert.match(mt(12).layers.direct.text,/a moth.*rot/);
        assert.match(gr(12).layers.direct.text,/turmoil.*a goad/);
        assert.match(mt(13).layers.direct.text,/King Jareb/);
        assert.match(gr(13).layers.direct.text,/ambassadors to King Jareim/);
        assert.match(mt(14).layers.direct.text,/a lion.*a young lion/);
        assert.match(gr(14).layers.direct.text,/a panther.*a lion/);
        assert.match(mt(15).layers.direct.text,/acknowledge their guilt.*In their distress/);
        assert.match(gr(15).layers.direct.text,/until they disappear/);
        assert.doesNotMatch(gr(15).layers.direct.text,/their distress/);
        const map=findMappingForMT(mt(15).id);
        assert.equal(map.relation,"partial");
        assert.match(map.provenance,/Swete 6:1/);
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        const v=mt(14);
        const pair=v.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)==="אני");
        assert.equal(pair.length,2);
        for (let i=0;i<2;++i) {
            const active=highlight(v,pair[i].id);
            assert.ok(v.layers.direct.tokens.some(t=>t.surface==="I"&&active.has(t.id)));
            assert.ok(!active.has(pair[1-i].id));
        }
    }

    if (idIndex.has("mt/wlc/Hos/6/1")) {
        const mt=n=>idIndex.get(`mt/wlc/Hos/6/${n}`);
        const gr=n=>idIndex.get(`lxx/swete/Hos/6/${n}`);
        for (let n=1;n<=11;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        for (const n of [1,9,10,11]) {
            assert.equal(findMappingForMT(mt(n).id).relation,"partial");
        }
        assert.match(findMappingForMT(mt(1).id).provenance,/Hebrew 5:15/);
        assert.match(gr(1).layers.direct.text,/^In their distress/);
        assert.match(mt(2).layers.direct.text,/he will raise us up/);
        assert.match(gr(2).layers.direct.text,/we will rise/);
        assert.match(mt(5).layers.direct.text,/by the prophets.*your judgments/);
        assert.match(gr(5).layers.direct.text,/cut down your prophets.*my judgment/);
        assert.match(mt(6).layers.direct.text,/steadfast love, and not sacrifice/);
        assert.match(gr(6).layers.direct.text,/mercy rather than sacrifice/);
        const conjuncts=gr(6).source_tokens.flatMap(t=>t.components).filter(t=>["ἡ","ἢ"].includes(t.surface));
        assert.deepEqual(conjuncts.map(t=>[t.surface,t.lemma_id]),[["ἡ","pilot-grc:ἤ"],["ἢ","pilot-grc:ἤ"]]);
        assert.match(mt(7).layers.direct.text,/like Adam/);
        assert.match(gr(7).layers.direct.text,/as a human being/);
        assert.match(gr(10).layers.direct.text,/Israel and Judah were defiled/);
        assert.match(mt(11).layers.direct.text,/Judah.*set a harvest/);
        assert.match(gr(11).layers.direct.text,/^Begin to harvest/);
        const [reading]=mt(10).readings;
        assert.equal(reading.display,"ketiv");
        assert.deepEqual([reading.ketiv.surface,reading.ketiv.upstream_id,reading.qere.surface,reading.qere.upstream_id],
            ["שעריריה","28wz5","שַׁעֲרֽוּרִיָּ֑ה","28g5b"]);
        assert.match(mt(10).layers.transliteration.text,/šʿryryh/);
        assert.doesNotMatch(mt(10).source_text,/שַׁעֲרֽוּרִיָּ֑ה/);
        for (const v of [mt(4),gr(4)]) {
            const what=v.layers.direct.tokens.filter(t=>t.surface==="What");
            assert.equal(what.length,2);
            for (let i=0;i<2;++i) {
                const active=highlight(v,what[i].id);
                assert.ok(active.size>1&&!active.has(what[1-i].id));
            }
        }
    }

    if (idIndex.has("mt/wlc/Hos/7/1")) {
        const mt=n=>idIndex.get("mt/wlc/Hos/7/"+n);
        const gr=n=>idIndex.get("lxx/swete/Hos/7/"+n);
        for (let n=1;n<=16;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.equal(findMappingForMT(mt(1).id).relation,"partial");
        assert.match(findMappingForMT(mt(1).id).provenance,/Swete 6:11/);
        assert.match(mt(6).layers.direct.text,/their baker slept/);
        assert.match(gr(6).layers.direct.text,/Ephraim was filled with sleep/);
        assert.match(mt(8).layers.direct.text,/a cake without being turned/);
        assert.match(gr(8).layers.direct.text,/a cake baked in embers/);
        assert.match(mt(13).layers.direct.text,/would redeem them/);
        assert.match(gr(13).layers.direct.text,/redeemed them/);
        assert.match(mt(14).layers.direct.text,/they gather themselves/);
        assert.match(gr(14).layers.direct.text,/they cut themselves/);
        assert.match(mt(16).layers.direct.text,/a treacherous bow/);
        assert.match(gr(16).layers.direct.text,/a drawn bow/);
        const verse=gr(6);
        assert.match(verse.source_text,/ἐνεπλήσθηπρωὶ/u);
        const pieces=verse.source_tokens.flatMap(t=>t.components)
            .filter(t=>["ἐνεπλήσθη","πρωὶ"].includes(t.surface));
        assert.deepEqual(pieces.map(x=>x.surface),["ἐνεπλήσθη","πρωὶ"]);
        assert.equal(pieces[0].end,pieces[1].start);
        for (const [i,word] of ["filled","morning"].entries()) {
            const target=verse.layers.direct.tokens.find(t=>t.surface===word);
            const active=highlight(verse,target.id);
            assert.ok(active.has(pieces[i].id)&&!active.has(pieces[1-i].id));
        }
    }

    if (idIndex.has("mt/wlc/Hos/8/1")) {
        const mt=n=>idIndex.get("mt/wlc/Hos/8/"+n);
        const gr=n=>idIndex.get("lxx/swete/Hos/8/"+n);
        for (let n=1;n<=14;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(1).layers.direct.text,/a horn to your mouth/);
        assert.match(gr(1).layers.direct.text,/Into their bosom like earth/);
        assert.match(mt(3).layers.direct.text,/an enemy will pursue him/);
        assert.match(gr(3).layers.direct.text,/they pursued an enemy/);
        assert.match(mt(7).layers.direct.text,/sow wind.*reap whirlwind/);
        assert.match(gr(7).layers.direct.text,/sowed things spoiled by wind.*destruction awaits/);
        assert.match(mt(10).layers.direct.text,/the burden of the king of princes/);
        assert.match(gr(10).layers.direct.text,/anointing a king and rulers/);
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        for (const [verse,spelling] of [[mt(11),"מזבחת"],[gr(11),"θυσιαστηρια"]]) {
            const source=verse.source_tokens.flatMap(t=>t.components).filter(t=>norm(t.surface)===spelling||norm(t.surface)==="מזבחות");
            const target=verse.layers.direct.tokens.filter(t=>t.surface==="altars");
            assert.equal(source.length,2);
            assert.equal(target.length,2);
            for (let i=0;i<2;++i) {
                const h=highlight(verse,target[i].id);
                assert.ok(h.has(source[i].id)&&!h.has(source[1-i].id));
            }
        }
        const readings=mt(12).readings;
        assert.deepEqual(readings.map(r=>[r.display,r.ketiv.surface,r.ketiv.upstream_id,r.qere.upstream_id]),
            [["ketiv","אכתוב","28Pv9","28u6Y"],["ketiv","רבו","28jDe","28uHz"]]);
        assert.match(gr(12).layers.direct.text,/The beloved altars/);
        assert.match(gr(13).layers.direct.text,/unclean things among the Assyrians/);
        assert.match(mt(14).layers.direct.text,/her palaces/);
        assert.match(gr(14).layers.direct.text,/their foundations/);
    }

    if (idIndex.has("mt/wlc/Hos/9/1")) {
        const mt=n=>idIndex.get("mt/wlc/Hos/9/"+n);
        const gr=n=>idIndex.get("lxx/swete/Hos/9/"+n);
        for (let n=1;n<=17;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.match(mt(6).layers.direct.text,/Egypt will gather them; Memphis will bury them/);
        assert.match(gr(6).layers.direct.text,/Memphis will receive them, and Machmas will bury them/);
        assert.match(mt(7).layers.direct.text,/the prophet is a fool/);
        assert.match(gr(7).layers.direct.text,/Israel will be afflicted like the prophet/);
        assert.match(mt(9).layers.direct.text,/days of Gibeah/);
        assert.match(gr(9).layers.direct.text,/days of the hill/);
        assert.match(mt(13).layers.direct.text,/Tyre planted in a pasture/);
        assert.doesNotMatch(gr(13).layers.direct.text,/Tyre/);
        assert.match(mt(14).layers.direct.text,/a womb that miscarries/);
        assert.match(gr(14).layers.direct.text,/A womb without children/);
        const [v]=mt(16).readings;
        assert.deepEqual([v.display,v.ketiv.surface,v.ketiv.upstream_id,v.qere.surface,v.qere.upstream_id],
            ["ketiv","בלי","28htk","בַֽל","28mPM"]);
        const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
        const verse=mt(14);
        const source=verse.source_tokens.flatMap(t=>t.components).filter(t=>["תן","תתן"].includes(norm(t.surface)));
        const target=verse.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="give");
        assert.equal(source.length,3);
        assert.equal(target.length,3);
        for (let i=0;i<3;++i) {
            const h=highlight(verse,target[i].id);
            assert.ok(h.has(source[i].id));
            assert.ok(source.every((t,j)=>i===j||!h.has(t.id)));
        }
    }

    if (idIndex.has("mt/wlc/Hos/10/1")) {
        const mt=n=>idIndex.get("mt/wlc/Hos/10/"+n);
        const gr=n=>idIndex.get("lxx/swete/Hos/10/"+n);
        for (let n=1;n<15;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        const map=findMappingForMT(mt(15).id);
        const dawn=idIndex.get("lxx/swete/Hos/11/1/p1");
        assert.equal(map.relation,"partial");
        assert.deepEqual(map.lxx,[gr(15).id,dawn.id]);
        assert.match(mt(2).layers.direct.text,/heart is deceitful/);
        assert.match(gr(2).layers.direct.text,/divided their hearts/);
        assert.match(mt(7).layers.direct.text,/like foam/);
        assert.match(gr(7).layers.direct.text,/like a twig/);
        assert.match(mt(12).layers.direct.text,/reap according to steadfast love/);
        assert.match(gr(12).layers.direct.text,/harvest the fruit of life/);
        assert.match(mt(14).layers.direct.text,/Shalman devastated Beth-arbel/);
        assert.match(gr(14).layers.direct.text,/Salaman from the house of Jeroboam/);
        assert.match(mt(15).layers.direct.text,/At daybreak, the king of Israel/);
        assert.match(dawn.layers.direct.text,/At dawn.*the king of Israel/);
        const [reading]=mt(10).readings;
        assert.deepEqual([reading.display,reading.ketiv.surface,reading.ketiv.upstream_id,reading.qere.surface,reading.qere.upstream_id],
            ["ketiv","עינתם","28iS2","עוֹנֹתָֽם","28Ua3"]);
        const source=dawn.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id==="pilot-grc:ἀπορρίπτω");
        const target=dawn.layers.direct.tokens.filter(t=>t.surface==="cast");
        assert.equal(source.length,2);
        assert.equal(target.length,2);
        for (let i=0;i<2;++i) {
            const h=highlight(dawn,target[i].id);
            assert.ok(h.has(source[i].id)&&!h.has(source[1-i].id));
        }
    }


    if (idIndex.has("mt/wlc/Hos/11/1")) {
        const mt=n=>idIndex.get("mt/wlc/Hos/11/"+n);
        const gr=n=>idIndex.get("lxx/swete/Hos/11/"+(n===1?"1/p2":n));
        const opening=findMappingForMT(mt(1).id);
        assert.equal(opening.relation,"partial");
        assert.deepEqual(opening.lxx,[gr(1).id]);
        for (let n=2;n<=11;++n) {
            assert.deepEqual(findMappingForMT(mt(n).id).lxx,[gr(n).id]);
        }
        assert.ok(!idIndex.has("lxx/swete/Hos/11/1"));
        assert.match(mt(1).layers.direct.text,/called my son/);
        assert.match(gr(1).layers.direct.text,/called back his children/);
        assert.match(mt(3).layers.direct.text,/taught Ephraim to walk/);
        assert.match(gr(3).layers.direct.text,/bound the feet of Ephraim/);
        assert.match(mt(5).layers.direct.text,/not return to the land of Egypt/);
        assert.match(gr(5).layers.direct.text,/Ephraim dwelt in Egypt/);
        assert.match(mt(8).layers.direct.text,/hand you over, Israel/);
        assert.match(gr(8).layers.direct.text,/I will defend you, Israel/);
        assert.match(mt(10).layers.direct.text,/They will walk after Yahweh/);
        assert.match(gr(10).layers.direct.text,/I will go after the Lord/);
        const verse=mt(10);
        const src=verse.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id==="oshb:7580");
        const dst=verse.layers.direct.tokens.filter(t=>t.surface==="roar");
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for (let n=0;n<2;++n) {
            const links=highlight(verse,dst[n].id);
            assert.ok(links.has(src[n].id)&&!links.has(src[1-n].id));
        }
    }


}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
    checkChapterRegressions(data);
    console.log(`Chapter regressions passed for ${data.verses.length} records.`);
}
