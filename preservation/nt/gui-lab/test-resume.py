"""Browser regression with predictable clip durations, no model or voice download."""
import io
import os
import sys
import wave
from playwright.sync_api import sync_playwright


def clip(seconds):
    data = io.BytesIO()
    with wave.open(data, 'wb') as wav:
        wav.setparams((1, 2, 8000, 0, 'NONE', 'NONE'))
        wav.writeframes(bytes(int(16000*seconds)))
    return data.getvalue()


files = [f'slot-{slot}/John/001/{verse:03}.opus'
         for slot, verses in [('01',[1,2,3]), ('02',[2,3]), ('03',[1]), ('04',[1,3])]
         for verse in verses]


def serve(route):
    url = route.request.url
    headers = {'Access-Control-Allow-Origin':'*'}
    if 'availability.json' in url:
        route.fulfill(json={'version':1,'files':files}, headers=headers)
    else:
        seconds = 0.5 if '001.opus' in url else 12 if 'slot-02/' in url else 6
        route.fulfill(body=clip(seconds),content_type='audio/wav',headers=headers)


with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    p=browser.new_page(service_workers='block')
    errors=[]
    p.on('pageerror',lambda exc: errors.append(str(exc)))
    p.route('**/DGTBible-Audio/**',serve)
    p.goto(sys.argv[1]+'#john.1.1',wait_until='domcontentloaded')
    p.wait_for_selector('#greek .align-token')
    p.click('.lab-tools button:text("Listen")')
    p.click('#openAudio')
    p.fill('#audioPassage','John 1:1-3')
    def voice(slot):
        p.select_option('#audioNarrator',slot)
    def play():
        p.click('#audioPlay')
    def wait(verse):
        p.wait_for_function("""v=>document.querySelector('#audioSummary').textContent.includes('John 1:'+v+' ·')
            && !document.querySelector('audio').paused && document.querySelector('audio').currentTime>0""",arg=verse)
    def position():
        return p.evaluate("()=>{const a=document.querySelector('audio');return a.currentTime/a.duration}")
    voice('01')
    play()
    wait(2)
    p.wait_for_function("document.querySelector('audio').currentTime>1.5")
    play()
    before=position()
    voice('03')
    assert p.inner_text('#audioPlay')=='Resume'
    play()
    p.wait_for_function("document.querySelector('#audioStatus').textContent.includes('No remaining')")
    voice('02')
    play()
    wait(2)
    after=position()
    assert abs(before-after)<0.06,(before,after)
    print('Paused and resumed fractions',before,after)
    play()
    voice('01')
    voice('04')
    play()
    wait(3)
    assert position()<0.1
    play()
    voice('02')
    p.click('#audioStop')
    assert p.inner_text('#audioPlay')=='Play'
    play()
    wait(2)
    play()
    voice('01')
    p.fill('#audioPassage','John 1:3')
    assert p.inner_text('#audioPlay')=='Play'
    play()
    wait(3)
    assert not errors,errors
    print('Missing recordings, repeated switches, stop and passage edit passed')
