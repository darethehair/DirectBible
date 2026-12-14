export function highlight(verse, selected) {
    const word = verse.source_tokens.find(token => token.id === selected);
    const incoming = verse.edges.filter(edge => edge.target_ids.includes(selected));
    if (incoming.length && incoming.every(edge => edge.source_ids.length === 0)) return new Set();
    const sourceIds = new Set(word
        ? word.components.map(component => component.id)
        : incoming.length ? incoming.flatMap(edge => edge.source_ids) : [selected]);
    return new Set([selected, ...sourceIds, ...verse.edges
        .filter(edge => edge.source_ids.some(id => sourceIds.has(id)))
        .flatMap(edge => edge.target_ids)]);
}
