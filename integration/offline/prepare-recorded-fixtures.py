"""Temporary, rights-cleared real audio fixtures for the bounded browser gate.
Do not package these files. Read exact public catalog and two small book ZIPs,
verify every byte and safe path, and serve through the existing local test HTTP
fixture. No voice sample or model download.
"""
import hashlib,json,re,urllib.request,zipfile,io,sys
from pathlib import Path
def sha(b):return hashlib.sha256(b).hexdigest()
def fetch(url):return urllib.request.urlopen(url,timeout=25).read()
def main():
 dest=Path(sys.argv[1]);assert not dest.exists()
 catalog=fetch('https://darethehair.github.io/DirectBible-Audio/catalog-v2.json')
 assert sha(catalog)=='1c16ffb2091e0730c5df88ff7b8cc60977b12eb859c280e9f78a9494cbb65582'
 rows=json.loads(catalog)['packs']
 fixtures={}
 for witness,book,count in [('mt','Obad',21),('nt','Jude',25)]:
  row=next(r for r in rows if r['witness']==witness and r['book']==book)
  assert row['recorded']==row['expected']==count
  assert row['url'].startswith('https://github.com/darethehair/DirectBible-Audio/releases/download/recorded-english-v1/')
  archive=fetch(row['url']);assert len(archive)==row['bytes'] and sha(archive)==row['sha256']
  with zipfile.ZipFile(io.BytesIO(archive)) as z:
   raw=z.read('manifest.json');assert sha(raw)==row['manifestSha256']
   manifest=json.loads(raw);assert manifest['book']==book and len(manifest['recordings'])==count
   root=f'recorded-english-v1/{witness}/{book}/';fixtures[root+'manifest.json']=raw
   for entry in manifest['recordings']:
    path=entry['path'];assert re.fullmatch(re.escape(book)+r'/\d{3}/\d{3}[A-Za-z]?(?:-p\d+)?\.opus',path)
    clip=z.read(path);assert len(clip)==entry['bytes'] and sha(clip)==entry['audioSha256']
    fixtures[root+path]=clip
 assert len(fixtures)==48
 dest.mkdir()
 for path,b in {'catalog-v2.json':catalog,**fixtures}.items():
  p=dest/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
 print('Temporary actual recording fixtures: 46 pinned clips, 2 manifests, catalog.')
if __name__=='__main__':main()
