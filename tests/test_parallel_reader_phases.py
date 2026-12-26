import os,shutil,subprocess,tempfile,time,unittest
from pathlib import Path
here=Path(__file__).resolve().parents[1]
class Runners(unittest.TestCase):
 def run_case(self,native,compressed):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);i=root/'integration';i.mkdir();shutil.copy(here/'integration/run-reader-phases-parallel.sh',i);shutil.copy(here/'integration/verify-stage-equivalence.py',i)
   (root/'integrated/nt').mkdir(parents=True)
   for p in ('index.html','nt/app.js','nt/sw.js'):(root/'integrated'/p).write_text('exact')
   (i/'compress-nt-release.py').write_text('from pathlib import Path\nimport sys\n(Path(sys.argv[1])/"index.html").write_text("compressed")\n')
   (i/'phase-shadow.py').write_text('pass\n')
   (i/'ci-http.sh').write_text('export DIRECTBIBLE_URL="$1"\n')
   shim=root/'bin';shim.mkdir()
   node=shim/'node';node.write_text("""#!/usr/bin/env bash
set -e
if [[ "$1" == "--check" ]]; then exit 0; fi
if [[ "$1" == "integration/readers.test.mjs" ]]; then
 if [[ "$DIRECTBIBLE_TEST_LEVEL" == "full" ]]; then
   test "$(cat "$DIRECTBIBLE_URL/index.html")" = exact
   [[ "$DIRECTBIBLE_EPUB_DIR" != *-compressed ]]
   printf '%s\n' native >> "$RUNNER_TEMP/started"
   sleep 0.4
   exit "$TEST_NATIVE_EXIT"
 else
   test "$(cat "$DIRECTBIBLE_URL/index.html")" = compressed
   [[ "$DIRECTBIBLE_EPUB_DIR" == *-compressed ]]
   printf '%s\n' compressed >> "$RUNNER_TEMP/started"
   sleep 0.4
   exit "$TEST_COMPRESSED_EXIT"
 fi
fi
printf '%s\n' "$1" >> "$RUNNER_TEMP/followup"
""")
   node.chmod(0o755)
   env=dict(os.environ,PATH=str(shim)+':'+os.environ['PATH'],RUNNER_TEMP=str(root/'tmp'),DIRECTBIBLE_EPUB_DIR=str(root/'epubs'),GITHUB_RUN_ID='10',GITHUB_RUN_ATTEMPT='1',GITHUB_SHA='a'*40,DB_VISUAL_AUDIT='true',TEST_NATIVE_EXIT=str(native),TEST_COMPRESSED_EXIT=str(compressed))
   (root/'tmp').mkdir()
   start=time.monotonic();p=subprocess.run(['bash','integration/run-reader-phases-parallel.sh'],cwd=root,env=env,capture_output=True,text=True);elapsed=time.monotonic()-start
   self.assertEqual(set((root/'tmp'/'started').read_text().splitlines()),{'native','compressed'})
   self.assertEqual((root/'integrated/index.html').read_text(),'exact')
   marker=root/'tmp/directbible-parallel-reader-pass-10-1'
   if native or compressed:
    self.assertNotEqual(p.returncode,0,p.stdout);self.assertFalse(marker.exists())
   else:
    self.assertEqual(p.returncode,0,p.stdout+p.stderr)
    self.assertEqual(marker.read_text().strip(),'a'*40)
    self.assertEqual(set((root/'tmp'/'followup').read_text().splitlines()),{'integration/visual-audit.mjs','integration/compressed-cache-browser.test.mjs'})
    print('Both isolated mocked 0.4-second reader phases completed in {:.3f}s with marker and both followups'.format(elapsed))
 def test_both_pass(self):self.run_case(0,0)
 def test_native_fails(self):self.run_case(5,0)
 def test_compressed_fails(self):self.run_case(0,9)
 def test_both_fail(self):self.run_case(5,9)
if __name__=='__main__':unittest.main(verbosity=2)
