"""Inspect the pinned NT line usage and source photographs of failed folios."""
import importlib.util,json,hashlib,io
from pathlib import Path
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("index",ROOT/"scripts/build-sinaiticus-index.py")
idx=importlib.util.module_from_spec(spec);spec.loader.exec_module(idx)
raw=idx.get(idx.XML_URL,90)
assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==idx.BLOB
books,physical,hints=idx.index_source(raw.decode("utf-8-sig"))
names={"Q76-2r":"matt-28-Q76_2r_B461.jpg","Q86-6r":"philemon-1-Q86_6r_B623.jpg","Q89-1r":"acts-28-Q89_1r_B661.jpg"}
out=ROOT/"exception-review";out.mkdir(exist_ok=True)
usage={p:{} for p in names}
for book,verses in books.items():
    for ref,v in verses.items():
        for g in v["groups"]:
            if g["page"] in usage:
                c=usage[g["page"]].setdefault(str(g["column"]),{"lines":set(),"refs":[]})
                c["lines"].update(g["lines"]);c["refs"].append(book+" "+ref)
for pid,name in names.items():
    for c in usage[pid].values():
        c["lines"]=sorted(c["lines"])
        c["first_ref"]=c["refs"][0];c["last_ref"]=c["refs"][-1];del c["refs"]
    print("TEI OCCUPANCY",pid,json.dumps(usage[pid]),flush=True)
    url=idx.IMAGE_ROOT+name
    with Image.open(io.BytesIO(idx.get(url,25))) as source:
        im=source.convert("RGB");im.thumbnail((1200,1300))
        w,h=im.size
        # Temporary annotated review image under the source's noncommercial
        # ShareAlike license. No manuscript photographs committed to Git.
        canvas=Image.new("RGB",(w,h+75),"white");canvas.paste(im,(0,0))
        d=ImageDraw.Draw(canvas)
        d.text((8,h+8),pid+" | Codex Sinaiticus Project / Theosis Library",fill="black")
        d.text((8,h+26),"CC BY-NC-SA 3.0 | resized for scholarly geometry review",fill="black")
        d.text((8,h+44),url,fill="black")
        canvas.save(out/(pid+".jpg"),quality=92)
(out/"occupancy.json").write_text(json.dumps(usage,indent=2))
(out/"NOTICE.txt").write_text("Codex Sinaiticus Project / Theosis Library; source photos identified in each image. CC BY-NC-SA 3.0 https://creativecommons.org/licenses/by-nc-sa/3.0/ . Resized and captioned for noncommercial scholarly review. No photographs are committed to the repository.\n")
