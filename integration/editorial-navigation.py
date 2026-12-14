"""Experimental reuse of real OT reader navigation; no checks are skipped."""

from urllib.parse import parse_qs, urlsplit


class EditorialNavigator:
    """Use cold navigation first, then the reader's own share-link hash handler.

    Stay conservative: reuse only within a short consecutive run of passes
    in the same book and navigation mode. NT stays on the original path.
    """

    def __init__(self, *, reuse=False, cold_refs=()):
        self.reuse = reuse
        self.cold_refs = frozenset(cold_refs)
        self.last_group = None
        self.last_cold_query = None
        self.warm = 0
        self.cold_count = 0
        self.same_document_count = 0

    def goto(self, page, url, *, wait_until="domcontentloaded", force_cold=False):
        uri = urlsplit(url)
        q = parse_qs(uri.query)
        hash_params = parse_qs(uri.fragment)
        sample = q.get("sample", [""])[0].split("/")
        supported = (
            uri.path == "/ot/" and len(sample) == 5 and sample[0] in {"mt", "lxx"}
            and set(q) == {"sample"} and len(q["sample"]) == 1
            and set(hash_params) <= {"ref", "view", "reading", "rangeTradition"}
            and all(len(v) == 1 for v in hash_params.values())
            and {"ref", "view", "reading"} <= set(hash_params)
        )
        group = (
            uri.scheme, uri.netloc, *sample[:3],
            *(tuple(hash_params.get(k, ())) for k in ("view", "reading", "rangeTradition")),
        ) if supported else None
        current = urlsplit(page.url)
        if (
            self.reuse and not force_cold and "/".join(sample) not in self.cold_refs
            and group is not None and group == self.last_group and self.warm < 7
            and current.query == self.last_cold_query
            and (uri.scheme, uri.netloc, uri.path) == (current.scheme, current.netloc, current.path)
            and current.fragment != uri.fragment
        ):
            # Only the fragment drives the real reader. Preserve all other
            # URL components so Playwright performs a same-document navigation.
            page.goto(current._replace(fragment=uri.fragment).geturl(), wait_until=wait_until)
            self.warm += 1
            self.same_document_count += 1
        else:
            page.goto(url, wait_until=wait_until)
            self.last_group, self.warm = group, 0
            self.last_cold_query = uri.query
            self.cold_count += 1
