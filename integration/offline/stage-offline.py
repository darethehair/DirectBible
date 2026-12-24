#!/usr/bin/env python3
"""Explicit final-stage non-editorial offline adapter. Never modify canonical source inputs."""
import json,hashlib,subprocess,sys,tempfile,os,shutil
from pathlib import Path
from normalize_published import normalize
BASE=Path(__file__).resolve().parent
paths=('index.html','nt/app.js','ot/offline.js','manifest.webmanifest','root-offline-core.js','offline-inventory.json','sw.js','root-recorded-offline.mjs','nt/streaming-lab/assets/worker-CQgztgCF.js','nt/pronunciation-lab/engine.js','root-model-files.mjs','root-model-ui.mjs','nt/audio-player.js','nt/live-greek.mjs','nt/gui-lab/player.generated.js','nt/nt-stream-adapter.js','nt/sw.js')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
 if len(sys.argv)!=3:raise SystemExit('usage: stage-offline.py INTEGRATED OFFLINE-ARTIFACT')
 stage=Path(sys.argv[1]).resolve();artifact=Path(sys.argv[2]).resolve()
 if artifact.exists() or artifact.is_relative_to(stage):raise SystemExit('Artifact output must be new and outside integrated.')
 if not stage.is_dir():raise SystemExit('Staging directory missing')
 normalization=normalize(stage)
 before={p.relative_to(stage).as_posix():sha(p) for p in stage.rglob('*') if p.is_file()}
 if any(p in before for p in paths if p not in ('index.html','nt/app.js','ot/offline.js','nt/streaming-lab/assets/worker-CQgztgCF.js','nt/pronunciation-lab/engine.js','nt/audio-player.js','nt/live-greek.mjs','nt/gui-lab/player.generated.js','nt/nt-stream-adapter.js','nt/sw.js')):raise SystemExit('Refusing to overwrite an existing root offline package.')
 with tempfile.TemporaryDirectory(prefix='directbible-verified-offline-') as tmp:
  out=Path(tmp)/'preview';subprocess.run([sys.executable,str(BASE/'prepare-core.py'),str(stage),str(out)],check=True)
  receipt={'revision':os.environ.get('GITHUB_SHA','local-preview'),'component':'First-party unified offline and speech-input pronunciation adapters; existing approved source/data, voices, model and photo bytes unchanged','changes':{}}
  artifact.mkdir()
  (artifact/'publication-normalization.json').write_text(json.dumps(normalization,indent=2)+'\n')
  for rel in paths:
   source=out/rel
   if not source.is_file() or source.is_symlink():raise SystemExit('Expected isolated generated file missing or symlink: '+rel)
   b=source.read_bytes();dest=stage/rel;dest.parent.mkdir(parents=True,exist_ok=True);temp=dest.with_name(dest.name+'.offline.tmp');temp.write_bytes(b);temp.replace(dest)
   copy=artifact/rel;copy.parent.mkdir(parents=True,exist_ok=True);copy.write_bytes(b)
   receipt['changes'][rel]={'before':before.get(rel),'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)}
  after={p.relative_to(stage).as_posix():sha(p) for p in stage.rglob('*') if p.is_file()}
  assert before.keys()<=after.keys()
  changed={p for p in before.keys()|after.keys() if before.get(p)!=after.get(p)}
  assert changed==set(paths),changed
  for rel,rec in receipt['changes'].items():assert after[rel]==rec['sha256']
  (artifact/'offline-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
  print('Verified explicit offline adapter changes:',', '.join(sorted(changed)))
if __name__=='__main__':main()
