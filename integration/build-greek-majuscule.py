#!/usr/bin/env python3
"""Derive the optional Greek reading font from the pinned OFL welcome font.

Developer-only reproducibility tool (fonttools 4.69.1, brotli 1.2.1).
The committed TTF is used directly; no runtime dependency or data rewriting.
"""
from pathlib import Path
import hashlib
import unicodedata as ud
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen

root = Path(__file__).resolve().parent / 'fonts'
source = root / 'POxy2162-Theoroi.woff2'
assert hashlib.sha256(source.read_bytes()).hexdigest() == 'c34f0e537ced5f7c655d80476811411d035d42da14d6e272379d63943b8776c6'
font = TTFont(source, recalcTimestamp=False)
font.flavor = None
original = font.getBestCmap()
cmap = dict(original)
greek = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩϹ'
# Retain the iota represented by a subscript as an adscript, rather than
# erasing a consonantal/vocalic letter. Accents/breathings are visual only.
glyphs = list(font.getGlyphOrder())
glyf, hmtx = font['glyf'], font['hmtx']
iotaglyph = original[ord('Ι')]
for ch in 'ΑΗΩ':
    base = original[ord(ch)]
    name = base + '_adscript'
    pen = TTGlyphPen(font.getGlyphSet())
    pen.addComponent(base, (1, 0, 0, 1, 0, 0))
    width = hmtx[base][0]
    pen.addComponent(iotaglyph, (1, 0, 0, 1, width, 0))
    glyf[name] = pen.glyph()
    hmtx[name] = (width + hmtx[iotaglyph][0], hmtx[base][1])
    glyphs.append(name)
blank = 'greek_visual_mark'
glyf[blank] = TTGlyphPen(None).glyph()
hmtx[blank] = (0, 0)
glyphs.append(blank)
font.setGlyphOrder(glyphs)
for cp in list(range(0x370, 0x400)) + list(range(0x1f00, 0x2000)):
    ch = chr(cp)
    if not ud.category(ch).startswith('L'):
        continue
    decomp = ud.normalize('NFD', ch)
    base = decomp[0].upper()
    if base not in greek:
        continue
    # Both standard/final sigma are the same lunate outline.
    glyph = original[ord(base)]
    if '\u0345' in decomp:
        assert base in 'ΑΗΩ'
        glyph += '_adscript'
    cmap[cp] = glyph
# Greek combining accents and breathings have no visible shape in this mode.
for cp in (0x300,0x301,0x304,0x306,0x308,0x313,0x314,0x340,0x341,0x342,0x343,0x344):
    cmap[cp] = blank
cmap[0x345] = iotaglyph
# The independent subscript character, if present, represents iota.
for table in font['cmap'].tables:
    if table.isUnicode():
        table.cmap = dict(cmap)
names = {1:'DirectBible Manuscript Greek',2:'Regular',3:'DirectBibleManuscriptGreek-Regular-1.0',4:'DirectBible Manuscript Greek Regular',6:'DirectBibleManuscriptGreek-Regular',16:'DirectBible Manuscript Greek',17:'Regular'}
for record in list(font['name'].names):
    if record.nameID in names:
        font['name'].setName(names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
font['name'].setName('Derived from POxy2162 Theoroi; Greek Majuscule Fonts authors © 2026. SIL Open Font License 1.1.',0,3,1,0x409)
font['name'].setName('SIL Open Font License 1.1',13,3,1,0x409)
font['name'].setName('https://openfontlicense.org/',14,3,1,0x409)
font['OS/2'].fsType = 0
out = root/'DirectBible-ManuscriptGreek.ttf'
font.save(out)
print(out.name, out.stat().st_size, hashlib.sha256(out.read_bytes()).hexdigest())
