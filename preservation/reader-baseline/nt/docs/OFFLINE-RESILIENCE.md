# Offline resilience contract (NT)

After successful installation, core Scripture, word alignment, grammar, concordance, TBESG, local timeline and reviewed geography should be available without a server. External Bible Hub links, new detailed map tiles, uncached manuscript photographs and undownloaded audio are not promised offline; their failure must not block reading. Missing resources must not be substituted with unrelated HTML.

The Pages browser gate stops a dedicated HTTP server, verifies cold offline startup/reload and dictionary lookup, navigates to an unread chapter, opens a word-specific map, checks graceful manuscript failure, opens a query-specific timeline, rejects missing data and restarts the server. Further audit targets: reading-plan persistence, downloaded audio, Firefox offline behavior and interrupted updates.

Initial evidence: v0.153 run 48576864098 passed offline startup/reload and dictionary retrieval. v0.154 extends the gate; added checks are pending verification.
