"""Corrected native readers: both directions, desktop and mobile."""
from playwright.sync_api import sync_playwright,expect
import os
import re
from urllib.parse import urlencode,quote
BASE=os.getenv('DIRECTBIBLE_URL','http://127.0.0.1:8785')
CASES=[
 ('Joshua 24:31','mt/wlc/Josh/24/31','06sh6/1','21','Joshua'),
 ('Nehemiah 7:69','mt/wlc/Neh/7/69','16fPE/1','27','thirty','literal'),
 ('Nehemiah 20:33','lxx/swete/Neh/20/33','36/1','55','God'),
 ('Exodus 23:13','lxx/swete/Exod/23/13','9/1','19','gods'),
 ('2 Chronicles 28:25','lxx/swete/2Chr/28/25','12/1','16','gods'),
 ('Job 6:10','lxx/swete/Job/6/10','20/1','31','God'),
 ('Malachi 2:14','lxx/swete/Mal/2/14','25/1','35','covenant'),
 ('Isaiah 40:10','lxx/swete/Isa/40/10','2/1','3','Lord'),
 ('Isaiah 40:10','lxx/swete/Isa/40/10','3/1','4','Lord'),
 ('1 Samuel 20:25','mt/wlc/1Sam/20/25','09Rir/1','13','the'),
 ('Genesis 2:4','mt/wlc/Gen/2/4','01gcK/1','20','Yahweh'),
 ('Genesis 35:11','mt/wlc/Gen/35/11','01HGx/1','11','Almighty'),
 ('1 Samuel 1:11','mt/wlc/1Sam/1/11','09J9J/1','7','hosts','literal'),
 ('Isaiah 12:2','mt/wlc/Isa/12/2','234wq/1','18','Yah'),
 ('Isaiah 47:1','mt/wlc/Isa/47/1','23q4X/1','33','called'),
 ('Isaiah 47:5','mt/wlc/Isa/47/5','23tt5/1','19','called'),
 ('Ezekiel 11:20','mt/wlc/Ezek/11/20','26QuN/2','25','people'),
 ('Ezekiel 11:20','lxx/swete/Ezek/11/20','19/1','25','people'),
 ('Daniel 4:14','mt/wlc/Dan/4/14','276Bi/1','20','holy'),
 ('Daniel 4:31','mt/wlc/Dan/4/31','27pMk/2','41','whose'),
 ('2 Chronicles 32:26','mt/wlc/2Chr/32/26','14eAq/2','7','his'),
 ('1 Chronicles 12:40','lxx/swete/1Chr/12/40','4/1','3','their'),
]
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 for width in (1280,390):
  p=b.new_page(viewport={'width':width,'height':850},has_touch=width<500,service_workers='block')
  p.set_default_timeout(30000)
  for slug,v,sid,eng in [('1corinthians',1,'s16','testimony'),('hebrews',9,'s20','apart from')]:
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.2.{v}',wait_until='domcontentloaded')
   orig=p.locator(f'#greek [data-ids="{sid}"]')
   tgt=p.locator(f'#english [data-ids="{sid}"]')
   expect(tgt).to_have_text(eng)
   event='click' if width==390 else 'mouseover'
   orig.dispatch_event(event); expect(tgt).to_have_class(re.compile(r'\bactive\b'))
   if width==390: p.locator('header').dispatch_event('click')
   tgt.dispatch_event(event); expect(orig).to_have_class(re.compile(r'\bactive\b'))
   if slug=='hebrews':
    expect(p.locator('#english')).to_contain_text('apart from God')
    expect(p.locator('#notes')).to_contain_text('The pinned SBLGNT reads χωρὶς θεοῦ',use_inner_text=False)
   print(width,slug,v,flush=True)
  for slug,ch,v,sid,eng in [('romans',3,26,'s5','God,'),('2timothy',2,14,'s6','Lord,')]:
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.{ch}.{v}',wait_until='domcontentloaded')
   orig=p.locator(f'#greek [data-ids="{sid}"]')
   dst=p.locator(f'#literal [data-ids="{sid}"]')
   expect(dst).to_have_text(eng,timeout=25000,use_inner_text=False)
   # Hidden-by-choice literal layout still participates in the same exact hover graph.
   event='click' if width==390 else 'mouseover'
   orig.dispatch_event(event)
   expect(dst).to_have_class(re.compile(r'\bactive\b'))
   if width==390:p.locator('header').dispatch_event('click')
   dst.dispatch_event(event)
   expect(orig).to_have_class(re.compile(r'\bactive\b'))
   print(width,slug,ch,v,flush=True)
  for ref,r,source,target,eng,*layers in CASES:
   layer=layers[0] if layers else 'direct'
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':ref,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   src=card.locator(f'.layer-original button[data-token="{r}/src/{source}"]')
   dst=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{target}"]')
   expect(dst).to_have_text(eng,timeout=25000)
   event='click' if width==390 else 'pointerenter'
   src.dispatch_event(event,{'pointerType':'touch' if width==390 else 'mouse'})
   expect(dst).to_have_class(re.compile(r'\bactive\b'))
   if width==390: p.locator('header').first.dispatch_event('click')
   dst.dispatch_event(event,{'pointerType':'touch' if width==390 else 'mouse'})
   expect(src).to_have_class(re.compile(r'\bactive\b'))
   if r=='lxx/swete/Isa/40/10':
    expect(card.locator('.layer-original button.active')).to_have_count(1)
    expect(card.locator('.layer-direct button.active')).to_have_count(1)
   if r=='mt/wlc/1Sam/20/25':
    expect(card.locator('.layer-direct')).to_contain_text('beside the wall seat')
   if r=='mt/wlc/Gen/2/4':
    expect(card.locator('.layer-direct')).to_contain_text('Yahweh God')
    expect(card.locator('.layer-direct')).not_to_contain_text('the Yahweh')
   if r=='mt/wlc/1Sam/1/11':
    expect(card.locator('.layer-literal')).to_contain_text('Yahweh of hosts')
   if r=='mt/wlc/Isa/12/2':
    expect(card.locator('.layer-direct')).to_contain_text('Yah Yahweh')
   if r in ('mt/wlc/Isa/47/1','mt/wlc/Isa/47/5'):
    pronoun='28' if r.endswith('/1') else '14'
    expect(card.locator(f'.layer-direct button[data-token="{r}/direct/{pronoun}"]')).not_to_have_class(re.compile(r'\bactive\b'))
   if '/Ezek/11/20' in r:
    expect(card.locator('.layer-direct')).to_contain_text('they will be my people')
   print(width,r,source,target,flush=True)
  p.close()
 b.close()
