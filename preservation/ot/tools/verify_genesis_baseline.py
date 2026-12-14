"""Fail if accepted Genesis authoring or existing source locks change."""
import hashlib,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
base=json.loads((root/"baseline/genesis.json").read_text())
for row in base["files"]:
    data=(root/row["path"]).read_bytes()
    actual=hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()
    if actual!=row["git_blob_sha1"]:
        sys.exit("Protected baseline changed: "+row["path"])
lock=json.loads((root/"sources/pilot-lock.json").read_text())["artifacts"]
for key,value in base["source_artifacts"].items():
    if lock.get(key)!=value:
        sys.exit("Protected source lock changed: "+key)
if len(sys.argv)>1:
    data=json.loads(Path(sys.argv[1]).read_text())
    verses=[v for v in data["verses"] if v["id"].split("/")[2]=="Gen"]
    mappings=[m for m in data["correspondence"] if m["mapping_id"].startswith("gen-")]
    if len(verses)!=base["genesis_records"] or len(mappings)!=base["genesis_mappings"]:
        sys.exit("Genesis baseline coverage changed")
print(f"Protected Genesis authoring: {len(base['files'])} exact Git blobs verified")
