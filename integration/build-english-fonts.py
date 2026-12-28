"""Build the three OFL reading faces from exact upstream regular font pins.

Usage: python build-english-fonts.py INPUT_DIR OUTPUT_DIR
The input names and SHA256 are fixed; obtain them from the pinned Google Fonts
revision in source inventory. Static Latin-focused faces are intentionally
renamed DirectBible derivatives, retaining copyright and OFL data.
"""
import sys,hashlib,json,shutil
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
import fontTools
src,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
pin='d50d12f162efc7bde4ce60f64b03949c56c9f317'
items=[
 ('literata','Literata','ofl/literata/Literata[opsz,wght].ttf','b41138c9373112f32abb589cc22e8674b06ed4048b0c513be922bdd26f274440','8742963604cd89dc81437811a850018fc03b2bfad686d7422c8235967c87614e',{'opsz':18,'wght':400}),
 ('garamond','EB Garamond','ofl/ebgaramond/EBGaramond[wght].ttf','ef9512f92f6d579e5dc75af59a5a4b1b8b47d2eda89e00b954d44520e5369027','0985066662eb755ed3683ae5482a81a9195b49ce3f7e165cc2388b3dbece7dd7',{'wght':400}),
 ('atkinson','Atkinson Hyperlegible','ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Regular.ttf','7fb917c89019896d0b52ee84b7cbb3304c18cb90b19a62f5e32712bd23e97669','f32d22b3908fcad2c86a74000614ec22e6a7f66ea7e867e616026a27aebdc143',{})
]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
records=[]
for key,label,path,raw_hash,license_hash,axes in items:
 raw=src/(key+'.ttf');lic=src/(key+'-OFL.txt')
 assert sha(raw)==raw_hash and sha(lic)==license_hash and 'SIL OPEN FONT LICENSE' in lic.read_text()
 family='DirectBible '+label;stem='DirectBible-'+label.replace(' ','')
 font=TTFont(raw,recalcTimestamp=False)
 if axes:font=instantiateVariableFont(font,axes,inplace=True)
 options=subset.Options();options.name_IDs=['*'];options.name_languages=['*'];options.name_legacy=True;options.layout_features=['*']
 sub=subset.Subsetter(options=options)
 # Latin incl. transliteration/combining marks and normal publishing punctuation.
 intervals=[(0x20,0x24f),(0x300,0x36f),(0x1e00,0x1eff),(0x2000,0x206f),(0x20a0,0x20cf),(0x2100,0x214f),(0x2190,0x21ff),(0x2e00,0x2e7f)]
 sub.populate(unicodes=set(c for a,b in intervals for c in range(a,b+1)))
 sub.subset(font)
 names={1:family,2:'Regular',3:stem+'-Regular-20261228',4:family+' Regular',6:stem+'-Regular',16:family,17:'Regular',21:family,22:'Regular',25:stem}
 for n in font['name'].names:
  if n.nameID in names:n.string=names[n.nameID]
 # Guarantee required characters and installable embedding (no restriction).
 assert font['OS/2'].fsType==0
 assert set(map(ord,'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789')).issubset(font.getBestCmap())
 font.recalcTimestamp=False
 ttf=out/(stem+'.ttf');woff2=out/(stem+'.woff2');font.flavor=None;font.save(ttf);font.flavor='woff2';font.save(woff2)
 licout=out/(stem+'-OFL.txt');shutil.copyfile(lic,licout)
 records.append({'key':key,'family':family,'pin':pin,'sourcePath':path,'sourceSha256':raw_hash,'sourceLicenseSha256':license_hash,'axes':axes,'outputs':{p.name:{'bytes':p.stat().st_size,'sha256':sha(p)} for p in [ttf,woff2,licout]},'glyphs':len(font.getBestCmap())})
print(json.dumps({'fonttools':fontTools.__version__,'records':records},indent=2))
