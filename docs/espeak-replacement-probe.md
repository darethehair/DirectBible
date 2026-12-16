# Alternative eSpeak phonemizer — investigation only

Candidate: dimacurrentai/offline-speech at 9fdb771e5bfeec518ed7e9f7afc0f27985623a97, generated module SHA256 1c8622bd1568bb4bfc987121baae32141535a3d78798ca47051967fcf6a3bc5e.
Corresponding source: https://github.com/espeak-ng/espeak-ng/tree/890071ff30231883d761e4d59edabd6d69faf159 plus the candidate's pinned build script, wrapper and three patches at the same revision, Emscripten 7.0.0. Candidate English-only API is appropriate for Latin runs in the Hebrew streaming model; ReNikud and the independent Greek narration stay untouched.
Probe compares real old WASM versus new API for en-us and en. It does not assert exact phonetic equivalence, model output quality, or reproducibility until verified.
Important: replacing the active dependency does not remove its historical blob or generated JS wrapper from existing repository history. Until the maintainer supplies corresponding source (issue https://github.com/ianmarmour/espeak-ng.js/issues/3), or owner explicitly approves a suitable history remediation, no whole-repository publication. No history rewrite or visibility changes here.
