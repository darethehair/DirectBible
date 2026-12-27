"""Keep the pinned rights adapter and repository gzip pass composable."""
import gzip
import hashlib
import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / "integration"
BASELINE = ROOT / "preservation/reader-baseline/nt"
sys.path.insert(0, str(INTEGRATION))
from stage_public_rights_fallback import (
    NT_PRECACHE_RAW, NT_PRECACHE_FILTERED_RAW, NT_PRECACHE_FILTERED_GZIP,
    patch_nt_precache,
)

spec = importlib.util.spec_from_file_location("compress_nt_release", INTEGRATION / "compress-nt-release.py")
compress = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compress)


class NtOfflineAssemblyOrderTest(unittest.TestCase):
    def test_pinned_raw_worker_then_rights_then_actual_compressor(self):
        raw = (BASELINE / "sw.js").read_text()
        # The preceding editorial stage adds an AIDBT cache ID and widens
        # cleanup; the preserved reader input itself has neither change.
        self.assertIn("const CACHE='dgtbible-v168';", raw)
        self.assertIn(r"^dgtbible-v\d+$", raw)
        raw = raw.replace("const CACHE='dgtbible-v168';", "const CACHE='dgtbible-v168-aidbt-0123456789abcdef';")
        raw = raw.replace(r"^dgtbible-v\d+$", r"^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?$")
        concordance = hashlib.sha256(b'{"exact":"test concordance"}').hexdigest()
        adapted, fingerprint = patch_nt_precache(raw, concordance)
        self.assertIn(NT_PRECACHE_FILTERED_RAW, adapted)
        self.assertNotIn(NT_PRECACHE_RAW, adapted)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            chapter_dir = root / "nt/data/probe"
            chapter_dir.mkdir(parents=True)
            (root / "index.html").write_text("async function comparisonJSON(path){return null;}")
            (root / "nt/data/books.json").write_text("[]")
            (root / "nt/app.js").write_bytes((BASELINE / "app.js").read_bytes())
            # The actual postcompression streaming adapter requires both
            # preserved native HTML entry points, as a complete staged reader does.
            for name in ("index.html", "reader-lab.html"):
                (root / "nt" / name).write_bytes((BASELINE / name).read_bytes())
            lab_rel = "streaming-lab/assets/index-DLKONtPI.js"
            lab = root / "nt" / lab_rel
            lab.parent.mkdir(parents=True)
            lab_raw = (BASELINE / lab_rel).read_bytes()
            lab.write_bytes(lab_raw)
            (root / "nt/sw.js").write_text(adapted)
            for i in range(1, 261):
                (chapter_dir / f"{i:03}.json").write_text(str(i))
            subprocess.run([sys.executable, str(INTEGRATION / "compress-nt-release.py"), str(root)],
                           check=True)
            old = b'let n=await fetch(`../data/`+e+`.json`);if(!n.ok)throw Error(`Passage unavailable: `+e);let r=await n.json();'
            new = b'let n=await fetch(`../data/`+e+`.json.gz`);if(!n.ok||!n.body)throw Error(`Passage unavailable: `+e);let r=await new Response(n.body.pipeThrough(new DecompressionStream(`gzip`))).json();'
            self.assertEqual(lab_raw.count(old), 1)
            self.assertEqual(lab.read_bytes(), lab_raw.replace(old, new, 1))
            self.assertEqual((BASELINE / lab_rel).read_bytes(), lab_raw)
            self.assertEqual(len(list(chapter_dir.glob("*.json.gz"))), 260)
            self.assertFalse(list(chapter_dir.glob("*.json")))
            self.assertEqual(gzip.decompress((chapter_dir / "001.json.gz").read_bytes()), b"1")
            # Ensure the new audio-only adapter is really staged, not skipped
            # on a fixture. Preserve every other byte of both native HTML inputs.
            anchor = b'<script src="app.js" defer></script>'
            inject = b'<script src="nt-stream-adapter.js" defer></script>\n' + anchor
            for name in ("index.html", "reader-lab.html"):
                original = (BASELINE / name).read_bytes()
                self.assertEqual(original.count(anchor), 1)
                self.assertEqual((root / "nt" / name).read_bytes(), original.replace(anchor, inject, 1))
            for target, source in (("stream-service.mjs", "stream-service.mjs"),
                                  ("nt/nt-stream-adapter.js", "nt-stream-adapter.js")):
                self.assertEqual((root / target).read_bytes(), (INTEGRATION / source).read_bytes())
            final = (root / "nt/sw.js").read_text()
        self.assertIn(NT_PRECACHE_FILTERED_GZIP, final)
        self.assertNotIn(NT_PRECACHE_FILTERED_RAW, final)
        self.assertIn(f"if(hash!=='{concordance}')", final)
        self.assertEqual(final.count("await cache.put(big,new Response("), 1)
        legacy_first, fingerprint2 = patch_nt_precache(compress.compress_nt_precache(raw), concordance)
        self.assertEqual(fingerprint, fingerprint2)
        self.assertIn(NT_PRECACHE_FILTERED_GZIP, legacy_first)

    def test_unknown_or_ambiguous_worker_fails_closed(self):
        for fixture in ("unknown", NT_PRECACHE_RAW + NT_PRECACHE_RAW):
            with self.subTest(fixture=fixture):
                with self.assertRaisesRegex(ValueError, "exactly one"):
                    patch_nt_precache(fixture, "0" * 64)
                with self.assertRaisesRegex(ValueError, "exactly one"):
                    compress.compress_nt_precache(fixture)


if __name__ == "__main__":
    unittest.main()
