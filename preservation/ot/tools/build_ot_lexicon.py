"""Pinned STEPBible derivatives. Hebrew: only Tyndale glosses, not restricted meanings."""
import hashlib, html, json, re, sys, unicodedata
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import quote
REV="5de0a47f35f0fc13dfe1430d104e5db8a4285f9c"
SOURCES={
 "H":("TBESH - Translators Brief lexicon of Extended Strongs for Hebrew - STEPBible.org CC BY.txt","df4dabb25973ed2df6fbdae0345b8cb446711e2f"),
 "G":("TBESG - Translators Brief lexicon of Extended Strongs for Greek - STEPBible.org CC BY.txt","d61029c1f7aaaa629d272aa4bc2ba14678ede0de")}
def plain(s):
 s=re.sub(r"<br\s*/?>","\n",s,flags=re.I)
 return "\n".join(x.strip() for x in html.unescape(re.sub(r"<[^>]*>","",s)).splitlines() if x.strip())
def key(s):
 return unicodedata.normalize("NFC",s.strip().lower()).replace("ς","σ")
def stripped(s):
 return "".join(c for c in unicodedata.normalize("NFD",key(s)) if not unicodedata.category(c).startswith("M"))
def build(kind):
 name,blob=SOURCES[kind]
 url="https://raw.githubusercontent.com/STEPBible/STEPBible-Data/"+REV+"/Lexicons/"+quote(name)
 with urlopen(url,timeout=60) as response: raw=response.read()
 if hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()!=blob: raise ValueError("Pinned lexicon blob mismatch")
 entries={}; accentless={}
 for line in raw.decode("utf-8-sig").splitlines():
  c=line.split("\t")
  if len(c)<8 or not re.fullmatch(kind+r"\d{4,5}[a-zA-Z]?",c[0]):continue
  es,ds,us,lemma,roman,morph,gloss,definition=c[:8]
  if not lemma.strip() or not gloss.strip():continue
  sense=ds.split()[0] if ds.split() else es
  if not re.fullmatch(kind+r"\d{4,5}[a-zA-Z]?",sense):sense=es
  row=[es,sense,lemma.strip(),roman.strip(),plain(gloss),plain(definition) if kind=="G" else ""]
  # OSHB's extended IDs correspond to eStrong, not unified/disambiguated IDs.
  # Greek matching uses whole dictionary headwords only (no substring guesses).
  k=es.upper() if kind=="H" else key(lemma)
  bucket=entries.setdefault(k,[])
  if row not in bucket:bucket.append(row)
  if kind=="G":
   alt=accentless.setdefault(stripped(lemma),[])
   if k not in alt:alt.append(k)
 assert len(entries)>4000
 if kind=="H":assert entries["H0430"] and all(not r[5] for rows in entries.values() for r in rows)
 else:assert entries[key("θεός")] and entries[key("ἀρχή")]
 return {"schema":1,"source":"STEP Bible / Tyndale House","revision":REV,"blob":blob,"license":"CC BY 4.0","entries":entries,"accentless":accentless}
if __name__=="__main__":
 out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
 for kind in SOURCES:
  data=build(kind);p=out/("ot-lexicon-"+kind.lower()+".json")
  p.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
  print(f"{p.name}: {len(data['entries'])} keys, {p.stat().st_size:,} bytes")
