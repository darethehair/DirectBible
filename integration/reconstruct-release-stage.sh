#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
permanent() {
python3 preservation/verify-inputs.py
mkdir -p integrated
cp -a preservation/reader-baseline/nt integrated/nt
cp -a preservation/reader-baseline/ot integrated/ot
}
provenance() {
test -f integrated/nt/reader-lab.html
test -f integrated/nt/gui-lab/reader.js
test -f integrated/nt/data/books.json
test -f integrated/ot/index.html
test -f integrated/ot/reader.mjs
test -f integrated/ot/highlight.mjs
test -f integrated/ot/corpus/index.json
python3 - <<'PY'
import hashlib,json
from pathlib import Path
result={}
for edition,revision in [('nt','6c388d2280b9b4bb6b65ea8704588d548cedbdea'),('ot','edc45dcd9c9eaa1b73f3e35df63eae6a16837652')]:
    root=Path('integrated')/edition
    files={}
    for p in sorted(root.rglob('*')):
        if p.is_file():
            with p.open('rb') as f: files[str(p.relative_to(root))]=hashlib.file_digest(f,'sha256').hexdigest()
    result[edition]={'revision':revision,'fileCount':len(files),'files':files}
    print(edition,len(files),'original files staged')
Path('reader-provenance.json').write_text(json.dumps(result,indent=2)+'\n')
PY
}
shell() {
cp integration/index.html integrated/index.html
cp integration/epub.mjs integrated/epub.mjs
cp -a integration/fonts integrated/fonts
test -f integrated/index.html
}
editorial() {
cp -al integrated pinned-original
python3 integration/apply-editorial.py pinned-original integrated
python3 integration/verify-source-identity.py pinned-original integrated
}
manuscripts() {
python3 integration/inline-manuscripts.py integrated
node --check integrated/nt/app.js
node --check integrated/ot/reader.mjs
}
streaming() {
python3 integration/install-source-pinned-phonemizer.py integrated
cp integration/public-credits.html integrated/credits.html
python3 integration/pin-streaming-model.py integrated
node --check integrated/nt/sw.js
node --check integrated/nt/streaming-lab/assets/worker-CQgztgCF.js
node --check integrated/nt/streaming-lab/assets/index-DLKONtPI.js
}
case "${1:-}" in
  permanent|provenance|shell|editorial|manuscripts|streaming) "$1" ;;
  reconstruct) permanent; provenance; shell; editorial; manuscripts; python3 integration/compress-nt-release.py integrated; node --check integrated/nt/app.js; node --check integrated/nt/sw.js; streaming ;;
  *) echo "Unknown stage command" >&2; exit 2 ;;
esac
