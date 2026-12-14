import assert from "node:assert/strict";
import { highlight } from "./highlight.mjs";

// Pure per-record assertions shared by the exhaustive and incremental gates.
export function checkUnicodeSpans(verse) {
    for (const [text, tokens] of [
        [verse.source_text, verse.source_tokens.flatMap(word =>
            [word, ...word.components])],
        ...Object.values(verse.layers).map(layer => [layer.text, layer.tokens]),
    ]) {
        // Offsets count Unicode code points, not UTF-16 code units.
        const codePoints = Array.from(text);
        for (const { start, end, surface } of tokens) {
            assert.equal(codePoints.slice(start, end).join(""), surface);
        }
    }
}

export function checkOccurrenceAccounting(verse) {
    const components = new Set(verse.source_tokens.flatMap(word => word.components.map(c => c.id)));
    for (const [key, layer] of Object.entries(verse.layers)) {
        const ids = new Set(layer.tokens.map(token => token.id));
        assert.equal(ids.size, layer.tokens.length);
        const edges = verse.edges.filter(edge => edge.target_layer === key);
        const linked = new Set(edges.flatMap(edge => edge.source_ids));
        const represented = new Set(edges.flatMap(edge => edge.target_ids));
        assert.ok([...linked].every(id => components.has(id)));
        assert.ok([...represented].every(id => ids.has(id)));
        assert.ok(layer.tokens.filter(token => token.kind === "word")
            .every(token => represented.has(token.id)));
        const accounting = verse.accounting.filter(item => item.layer === key);
        assert.deepEqual(new Set(accounting.map(item => item.id)), components);
        assert.equal(accounting.length, components.size);
        for (const item of accounting) {
            assert.equal(linked.has(item.id), item.status === "linked");
            if (item.status === "omitted") assert.ok(item.reason);
        }
        for (const edge of edges.filter(edge => edge.relation === "supplied")) {
            assert.ok(edge.reason);
            assert.equal(edge.source_ids.length, 0);
            for (const id of edge.target_ids) assert.equal(highlight(verse, id).size, 0);
        }
    }
}
