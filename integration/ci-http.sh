# Source from a workflow step; retain its EXIT trap for the entire test.
ci_http_dir="$(mktemp -d "${RUNNER_TEMP:?}/directbible-http.XXXXXX")"
python3 integration/ci-http.py "${1:?document root required}" "$ci_http_dir/url" > "$ci_http_dir/http.log" 2>&1 &
ci_http_pid=$!
ci_http_cleanup() {
    local rc=$?
    kill "$ci_http_pid" 2>/dev/null || true
    wait "$ci_http_pid" 2>/dev/null || true
    if (( rc != 0 )); then tail -100 "$ci_http_dir/http.log" || true; fi
    rm -rf -- "$ci_http_dir"
}
trap ci_http_cleanup EXIT
for ((i=0; i<100; i++)); do
    if ! kill -0 "$ci_http_pid" 2>/dev/null; then
        echo "CI HTTP server exited before readiness" >&2
        exit 1
    fi
    if [[ -s "$ci_http_dir/url" ]]; then
        DIRECTBIBLE_URL="$(cat "$ci_http_dir/url")"
        if curl --fail --silent --output /dev/null "$DIRECTBIBLE_URL"; then
            export DIRECTBIBLE_URL
            echo "Verified CI HTTP server ready: $DIRECTBIBLE_URL"
            break
        fi
    fi
    sleep 0.1
done
[[ -n "${DIRECTBIBLE_URL:-}" ]] && curl --fail --silent --output /dev/null "$DIRECTBIBLE_URL" || exit 1
