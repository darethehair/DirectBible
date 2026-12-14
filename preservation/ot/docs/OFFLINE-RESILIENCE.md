# OT offline resilience audit

The existing OT service worker uses a deployment-specific cache, explicitly precaches the reader and all generated corpus partitions, and serves the core cache first. Optional external manuscript photographs remain network-dependent; metadata is cached on use. The offline status is currently an installation indicator, not a complete functional test.

The independent offline-resilience CI job uses the verified preview artifact rather than rebuilding the corpus. It verifies every partition is cached, stops the HTTP server, opens a new reader page, navigates to Exodus, checks MT and LXX word popups and whole-corpus search, reloads offline, and restarts the server. It is initially a diagnostic job, not a dependency of Pages deployment, to avoid blocking concurrent chapter translation. It runs for reader/infrastructure changes or manual workflow dispatch, not routine chapter-only pushes.

Pending: test results, both manuscript viewers' external-resource failure/recovery, interrupted updates and Firefox offline behavior. Never claim complete offline functionality without evidence.
