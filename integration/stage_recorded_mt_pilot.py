"""Stage the exact consented Genesis 1 MT clips, never any model or voice file."""
from pathlib import Path
from hashlib import sha256
import json

INDEX_SHA256 = "2391e2a6844d74720b3c155923709adc99eb11a025189c981057be3f740679ba"

def stage(root: Path, integrated_sources: Path):
    source = integrated_sources / 'ot-recorded-pilot'
    target = root / 'ot-recorded-pilot'
    regular = {f'{n:03}.opus' for n in range(1,32)} | {'index.json'}
    inputs = {p.name:p for p in source.iterdir()}
    if set(inputs) != regular or any(p.is_symlink() or not p.is_file() for p in inputs.values()):
        raise ValueError("Unexpected files in the recorded MT pilot.")
    data = inputs['index.json'].read_bytes()
    if sha256(data).hexdigest() != INDEX_SHA256:
        raise ValueError("Recorded MT index changed.")
    manifest = json.loads(data)
    ids = {f'mt/wlc/Gen/1/{n}': f'{n:03}.opus' for n in range(1,32)}
    clips = manifest['clips']
    if manifest['schema'] != 1 or manifest['layer'] != 'direct' or set(clips) != set(ids):
        raise ValueError("Unexpected recorded MT contents.")
    output = {'index.json': data}
    for ident, filename in ids.items():
        record = clips[ident]
        clip = inputs[filename].read_bytes()
        if (record['file'] != filename or record['size'] != len(clip)
                or not clip.startswith(b'OggS') or record['sha256'] != sha256(clip).hexdigest()):
            raise ValueError(f"Recorded MT clip changed: {ident}")
        output[filename] = clip
    target.mkdir()
    for filename, payload in output.items():
        (target / filename).write_bytes(payload)
    print(f"Verified {len(clips)} prerecorded Genesis MT clips and their release manifest.")
