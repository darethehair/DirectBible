#!/usr/bin/env bash
# Both required phases run on independent byte copies. Neither can be skipped.
set -euo pipefail
: "${RUNNER_TEMP:?}" "${DIRECTBIBLE_EPUB_DIR:?}"
tested="${RUNNER_TEMP}/directbible-compressed-stage-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
compressed_epubs="${DIRECTBIBLE_EPUB_DIR}-compressed"
test ! -e "$tested"
test ! -e "$compressed_epubs"
marker="$RUNNER_TEMP/directbible-parallel-reader-pass-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
test ! -e "$marker"
printf 'Parallel reader experiment on %s logical CPUs\n' "$(nproc)"
free -b || true
cp -a --reflink=auto integrated "$tested"
python3 integration/verify-stage-equivalence.py integrated "$tested"
capture() {
    local phase=$1 boundary=$2 stage=$3
    timeout --kill-after=1s 8s python3 integration/phase-shadow.py --phase "$phase" --boundary "$boundary" --stage "$stage" --output "$RUNNER_TEMP/phase-shadow/${phase%-browser}-$boundary.json" || echo "Advisory phase capture unavailable; required verification continues."
}
native() (
    set -euo pipefail
    export DIRECTBIBLE_TEST_LEVEL=full
    source integration/ci-http.sh integrated
    capture native-browser before integrated
    node integration/readers.test.mjs
    if [[ "${DB_VISUAL_AUDIT:?}" == true ]]; then node integration/visual-audit.mjs; fi
    capture native-browser after integrated
)
compressed() (
    set -euo pipefail
    export DIRECTBIBLE_TEST_LEVEL=integration
    export DIRECTBIBLE_EPUB_DIR="$compressed_epubs"
    # This copy never modifies integrated or pinned-original.
    python3 integration/compress-nt-release.py "$tested"
    node --check "$tested/nt/app.js"
    node --check "$tested/nt/sw.js"
    source integration/ci-http.sh "$tested"
    capture compressed-browser before "$tested"
    node integration/readers.test.mjs
    node integration/compressed-cache-browser.test.mjs
    capture compressed-browser after "$tested"
)
# Start independently, wait for BOTH statuses even when one fails, and fail closed.
# Preserve each child shell's ci-http cleanup trap; CI cancellation terminates its process group.
start=$SECONDS
(TIMEFORMAT='Native phase wall seconds=%3R'; time native) > >(sed -u 's/^/[native] /') 2>&1 & n=$!
(TIMEFORMAT='Compressed phase wall seconds=%3R'; time compressed) > >(sed -u 's/^/[compressed] /') 2>&1 & c=$!
status_n=0; status_c=0
wait "$n" || status_n=$?
wait "$c" || status_c=$?
printf 'Parallel reader phase exit codes: native=%s compressed=%s; combined wall seconds=%s\n' "$status_n" "$status_c" "$((SECONDS-start))"
(( status_n == 0 && status_c == 0 )) || exit 1
# No other step may treat a partial tested stage as successful.
printf '%s\n' "${GITHUB_SHA:?}" > "$marker"
