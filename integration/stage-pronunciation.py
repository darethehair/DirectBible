"""Stage opt-in speech-input-only changes without modifying immutable native baselines."""
from pathlib import Path
from hashlib import sha1,sha256
import re,subprocess,tempfile
def blob(b):
    return sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def replace(p,b):
    t=p.with_name(p.name+'.pronunciation-tmp')
    t.write_bytes(b)
    t.replace(p)
def stage(root,src):
    root=Path(root);src=Path(src)/'pronunciation'
    pins={
      'nt/audio-player.js':('540e6146dd4282bcf2f8bde61dee7d1cb989f788','audio-player.js'),
      'nt/live-greek.mjs':('13a69eb408a2fe8e8d15187f4fbaf20b0ec16b94','live-greek.mjs'),
      'nt/gui-lab/player.generated.js':('a0117c62d323a3fdadf8b959133140a7347d6934','player.generated.js'),
      'nt/nt-stream-adapter.js':('6ff53ebb471b48c4ebbc8c3468eb803298e24066','nt-stream-adapter.js')
    }
    # Verify all input identities before any mutation. These are presentation
    # runtime replacements only; the source/display data and model files stay pinned.
    for rel,(expected,name) in pins.items():
        if blob((root/rel).read_bytes()) != expected:
            raise ValueError('Unexpected pronunciation baseline: '+rel)
    patch=src/'root-shell.patch'
    subprocess.run(['git','apply','--check',str(patch)],cwd=root,check=True)
    digest=sha256()
    for rel,(expected,name) in pins.items():
        b=(src/name).read_bytes()
        digest.update(sha256(b).digest())
        replace(root/rel,b)
    # Existing native NT cache name includes an adapter suffix. Rotate that
    # suffix once more for standalone readers; the unified root uses its own
    # versioned inventory including these script bytes.
    p=root/'nt/sw.js';s=p.read_text(encoding='utf-8')
    def rotate(m):
        return m[1]+sha256(m[2].encode()+digest.digest()).hexdigest()[:16]
    s,n=re.subn(r"(const CACHE='dgtbible-v\d+-aidbt-)([0-9a-f]{16})",rotate,s)
    if n!=1:raise ValueError('Unexpected standalone NT worker cache identity')
    replace(p,s.encode())
    subprocess.run(['git','apply',str(patch)],cwd=root,check=True)
    # The speech-only overlay is additive, with final syntax checks on the
    # actual staged paths. The existing native-editorial audit is unchanged.
    for rel in [*pins,'nt/sw.js']:subprocess.run(['node','--check',str(root/rel)],check=True)
    scripts=re.findall(r'<script>(.*?)</script>',(root/'index.html').read_text(),re.S)
    if not scripts:raise ValueError('Missing shell scripts')
    with tempfile.NamedTemporaryFile(suffix='.js') as f:
        f.write('\n'.join(scripts).encode());f.flush()
        subprocess.run(['node','--check',f.name],check=True)
    print('Staged and syntax-checked opt-in pronunciation overlays for native and unified NT playback.')
