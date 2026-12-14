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

/** Minimal navigation data first; hydrate original object identities on demand.
 *  Old deployments and local single-verse fixtures retain the eager path. */
export async function loadReaderCorpus(base = import.meta.url, fetcher = fetch) {
    const indexUrl = new URL("./corpus/index.json", base);
    const response = await fetcher(indexUrl);
    if (response.status === 404) {
        const single = await fetcher(new URL("./verse.json", base));
        if (!single.ok) throw new Error(`HTTP ${single.status}`);
        return { ...(await single.json()), hasBook: () => true, allLoaded: () => true,
            loadBooks: async () => {}, loadAll: async () => {} };
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const index = await response.json();
    const readPart = async name => {
        const part = await fetcher(new URL(name, indexUrl));
        if (!part.ok || !part.body) throw new Error(`Scripture data unavailable (HTTP ${part.status})`);
        return new Response(part.body.pipeThrough(new DecompressionStream("gzip"))).json();
    };
    if (!index.navigation) {
        return { ...(await loadCorpusIndex(index, readPart)), hasBook: () => true,
            allLoaded: () => true, loadBooks: async () => {}, loadAll: async () => {} };
    }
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
    const verses = index.navigation.map(v => ({id:v.id, native_reference:v.native_reference}));
    const byId = new Map(), byBook = new Map();
    for (const v of verses) {
        const book = typeof v.id === "string" ? v.id.split("/")[2] : null;
        if (!parts.has(book) || typeof v.native_reference !== "string" || byId.has(v.id)) throw Error("Invalid Scripture navigation record");
        byId.set(v.id,v);
        if (!byBook.has(book)) byBook.set(book, new Set());
        byBook.get(book).add(v.id);
    }
    for (const [book, group] of parts) {
        if (group.reduce((n,p)=>n+p.count,0) !== byBook.get(book)?.size) throw Error("Incomplete Scripture navigation book: "+book);
    }
    async function checked(part) {
        const rows = await readPart(part.file);
        if (!Array.isArray(rows) || rows.length !== part.count) throw Error("Incomplete Scripture data part: "+part.file);
        return rows;
    }
    const correspondence = (await Promise.all(index.parts.correspondence.map(checked))).flat();
    const loaded = new Set(), pending = new Map();
    function loadBook(book) {
        if (loaded.has(book) || !parts.has(book)) return Promise.resolve();
        if (pending.has(book)) return pending.get(book);
        // Keep peak decoding memory bounded: one part at a time per book.
        const task = (async () => {
            const found = new Map();
            for (const part of parts.get(book)) {
                for (const v of await checked(part)) {
                    const stub = byId.get(v.id);
                    if (!byBook.get(book).has(v.id) || !stub || found.has(v.id) ||
                        v.native_reference !== stub.native_reference ||
                        !Array.isArray(v.source_tokens) || !v.layers || !Array.isArray(v.edges)) throw Error("Invalid Scripture verse: "+v.id);
                    found.set(v.id,v);
                }
            }
            if (found.size !== byBook.get(book).size) throw Error("Incomplete Scripture book: "+book);
            for (const [id,v] of found) Object.assign(byId.get(id), v);
            loaded.add(book);
        })().finally(()=>pending.delete(book));
        pending.set(book,task);
        return task;
    }
    return {...index.metadata, verses, correspondence,
        hasBook: book => loaded.has(book) || !parts.has(book),
        allLoaded: () => loaded.size === parts.size,
        loadBooks: async books => { for (const book of new Set(books)) await loadBook(book); },
        loadAll: async () => { for (const book of parts.keys()) await loadBook(book); }};
}
