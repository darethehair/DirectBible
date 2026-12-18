// All parts are ordered by the publisher, not by download completion or file name.
const fields = ["correspondence", "verses"];

export async function loadCorpusIndex(index, readPart) {
    if (index?.format !== 1 || !index.metadata || !index.parts ||
        fields.some(field => Object.hasOwn(index.metadata, field))) {
        throw new Error("Invalid Scripture data index");
    }
    const corpus = { ...index.metadata };
    const seen = new Set();
    for (const field of fields) {
        if (!Array.isArray(index.parts[field]) || !index.parts[field].length) {
            throw new Error(`Missing Scripture data: ${field}`);
        }
        const result = corpus[field] = [];
        for (const part of index.parts[field]) {
            if (!new RegExp(`^${field}-[a-f0-9]{64}\\.json\\.gz$`).test(part.file) ||
                !Number.isSafeInteger(part.count) || part.count < 1 || seen.has(part.file)) {
                throw new Error("Invalid Scripture data part");
            }
            seen.add(part.file);
            const data = await readPart(part.file);
            if (!Array.isArray(data) || data.length !== part.count) {
                throw new Error(`Incomplete Scripture data part: ${part.file}`);
            }
            for (const item of data) result.push(item);
        }
    }
    return corpus;
}

export async function loadScripture(base = import.meta.url, fetcher = fetch) {
    const indexUrl = new URL("./corpus/index.json", base);
    const response = await fetcher(indexUrl);
    if (response.status === 404) { // Legacy single-verse local fixture only.
        const single = await fetcher(new URL("./verse.json", base));
        if (!single.ok) throw new Error(`HTTP ${single.status}`);
        return single.json();
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return loadCorpusIndex(await response.json(), async name => {
        const part = await fetcher(new URL(name, indexUrl));
        if (!part.ok || !part.body) throw new Error(`Scripture data unavailable (HTTP ${part.status})`);
        const decoded = part.body.pipeThrough(new DecompressionStream("gzip"));
        return new Response(decoded).json();
    });
}

// A single reader-scoped parse also feeds the shell navigation bridge. Fetch
// inside the native iframe so the existing OT service worker can answer offline.
const indexes = new Map();
export function readReaderIndex(base = import.meta.url, fetcher = fetch) {
    const url = new URL("./corpus/index.json", base);
    const read = async () => {
        const response = await fetcher(url);
        if (response.status === 404) return null;
        if (!response.ok) throw Error(`HTTP ${response.status}`);
        return response.json();
    };
    if (fetcher !== fetch) return read();
    if (!indexes.has(url.href)) indexes.set(url.href, read().catch(error => {
        indexes.delete(url.href);
        throw error;
    }));
    return indexes.get(url.href);
}

function eager(corpus) {
    return {...corpus, hasBook: () => true, allLoaded: () => true,
        loadBooks: async () => {}, loadVerses: async () => {}, loadAll: async () => {}};
}

/** Hydrate exact native records without changing their object identities. */
export async function loadReaderCorpus(base = import.meta.url, fetcher = fetch) {
    const indexUrl = new URL("./corpus/index.json", base);
    const index = await readReaderIndex(base, fetcher);
    if (!index) {
        const single = await fetcher(new URL("./verse.json", base));
        if (!single.ok) throw new Error(`HTTP ${single.status}`);
        return eager(await single.json());
    }
    const readPart = async name => {
        const part = await fetcher(new URL(name, indexUrl));
        if (!part.ok || !part.body) throw Error(`Scripture data unavailable (HTTP ${part.status})`);
        const bytes = await part.arrayBuffer();
        // HTTPS and localhost also verify the compressed content address; the
        // legacy LAN HTTP reader retains structural validation below.
        if (globalThis.crypto?.subtle) {
            const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
            const digest = Array.from(sum, b => b.toString(16).padStart(2, "0")).join("");
            if (!name.endsWith("-"+digest+".json.gz")) throw Error("Scripture data checksum mismatch: "+name);
        }
        return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
    };
    if (!index.navigation) return eager(await loadCorpusIndex(index, readPart));
    if (index.format !== 1 || !index.metadata || !index.parts ||
        !Array.isArray(index.navigation) || !index.navigation.length ||
        fields.some(field => Object.hasOwn(index.metadata, field))) throw Error("Invalid Scripture navigation index");

    const parts = new Map(), seen = new Set();
    for (const field of fields) {
        if (!Array.isArray(index.parts[field]) || !index.parts[field].length) throw Error("Missing Scripture data: "+field);
        for (const part of index.parts[field]) {
            if (!new RegExp(`^${field}-[a-f0-9]{64}\\.json\\.gz$`).test(part.file) ||
                !Number.isSafeInteger(part.count) || part.count < 1 || seen.has(part.file)) throw Error("Invalid Scripture data part");
            seen.add(part.file);
            if (field === "verses") {
                if (typeof part.book !== "string" || !/^[A-Za-z0-9]+$/.test(part.book)) throw Error("Invalid Scripture book");
                if (!parts.has(part.book)) parts.set(part.book, []);
                parts.get(part.book).push(part);
            }
        }
    }

    const shards = index.parts.verses, ordinals = index.passageParts;
    const precise = Object.hasOwn(index, "passageParts");
    if (precise && (!Array.isArray(ordinals) || ordinals.length !== index.navigation.length))
        throw Error("Incomplete Scripture shard index");
    const expected = new Map(shards.map(p => [p, new Set()]));
    const verses = index.navigation.map(v => ({id:v.id, native_reference:v.native_reference}));
    const byId = new Map(), byBook = new Map(), byPart = new Map();
    for (const [i,v] of verses.entries()) {
        const book = typeof v.id === "string" ? v.id.split("/")[2] : null;
        if (!parts.has(book) || typeof v.native_reference !== "string" || byId.has(v.id)) throw Error("Invalid Scripture navigation record");
        byId.set(v.id,v);
        if (!byBook.has(book)) byBook.set(book, new Set());
        byBook.get(book).add(v.id);
        if (precise) {
            const n=ordinals[i], part=shards[n];
            if (!Number.isSafeInteger(n) || !part || part.book !== book) throw Error("Invalid Scripture shard assignment");
            expected.get(part).add(v.id);
            byPart.set(v.id, part);
        }
    }
    for (const [book, group] of parts) {
        if (group.reduce((n,p)=>n+p.count,0) !== byBook.get(book)?.size) throw Error("Incomplete Scripture navigation book: "+book);
    }
    if (precise && shards.some(p => expected.get(p).size !== p.count)) throw Error("Incomplete Scripture shard coverage");
    async function checked(part) {
        const rows = await readPart(part.file);
        if (!Array.isArray(rows) || rows.length !== part.count) throw Error("Incomplete Scripture data part: "+part.file);
        return rows;
    }
    const correspondence = (await Promise.all(index.parts.correspondence.map(checked))).flat();
    const loaded = new Set(), pending = new Map();
    function loadPart(part) {
        if (loaded.has(part)) return Promise.resolve();
        if (pending.has(part)) return pending.get(part);
        const task = (async () => {
            const found = new Map();
            const allowed = precise ? expected.get(part) : byBook.get(part.book);
            for (const v of await checked(part)) {
                const stub = byId.get(v.id);
                if (!allowed.has(v.id) || !stub || found.has(v.id) || stub.source_tokens ||
                    v.native_reference !== stub.native_reference ||
                    !Array.isArray(v.source_tokens) || !v.layers || !Array.isArray(v.edges)) throw Error("Invalid Scripture verse: "+v.id);
                found.set(v.id,v);
            }
            for (const [id,v] of found) Object.assign(byId.get(id), v);
            loaded.add(part);
        })().finally(()=>pending.delete(part));
        pending.set(part,task);
        return task;
    }
    async function loadParts(todo, current=()=>true) {
        // Sequential within a selection bounds decode memory. Superseded
        // selections stop enqueueing after any already-started shard finishes.
        for (const part of todo) { if (!current()) return; await loadPart(part); }
    }
    async function loadVerses(ids,current) {
        const todo=new Set();
        for(const id of ids) {
            if (!byId.has(id)) throw Error("Unknown Scripture verse: "+id);
            if (precise) todo.add(byPart.get(id));
            else for(const part of parts.get(id.split("/")[2])) todo.add(part);
        }
        await loadParts(todo,current);
        if ((!current || current()) && ids.some(id => !byId.get(id).source_tokens)) throw Error("Incomplete Scripture selection");
    }
    return {...index.metadata, verses, correspondence,
        hasBook: book => !parts.has(book) || parts.get(book).every(p=>loaded.has(p)),
        allLoaded: () => loaded.size === shards.length,
        loadBooks: books => loadParts(new Set([...books].flatMap(b=>parts.get(b)||[]))),
        loadVerses,
        loadAll: () => loadParts(shards)};
}
