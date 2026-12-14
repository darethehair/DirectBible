"""Exercise package validation, offline playback and hosted download compatibility."""
import argparse
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import os
from pathlib import Path
from threading import Thread
from zipfile import ZIP_DEFLATED, ZipFile

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
AUDIO = 'https://darethehair.github.io/DGTBible-Audio/dgt-audio-24k/'
HOSTED_PATH = 'slot-02/John/001/001.opus'


def package(clip, numbers, **options):
    audio = BytesIO()
    chapter = json.loads((ROOT/'data/john/01.json').read_text())
    texts = {verse['v']: verse['dgt'] for verse in chapter['verses']}
    records = []
    with ZipFile(audio, 'w', compression=ZIP_DEFLATED) as archive:
        for number in numbers:
            path = f'John/001/{number:03}.opus'
            archive.writestr(path, clip)
            records.append({'path': path, 'bytes': len(clip), 'audioSha256': sha256(clip).hexdigest(),
                            'textSha256': sha256(texts.get(number, '').encode()).hexdigest()})
        archive.writestr('manifest.json', json.dumps({
            'type': 'dgtbible-narrator', 'version': 1,
            'narrator': {'id': 'personal-fixture', 'name': 'Test narrator', 'corpus': 'DGT-NT',
                         'corpusVersion': 'v0.93-reviewed-nt', 'layer': 'dgt', 'format': 'opus', **options},
            'recordings': records,
        }))
    return {'name': 'fixture.zip', 'mimeType': 'application/zip', 'buffer': audio.getvalue()}


def check(browser, url, clip):
    context = browser.new_context(viewport={'width': 390, 'height': 850}, accept_downloads=True)
    context.add_init_script('window.showSaveFilePicker=undefined')
    page = context.new_page()
    requests = []
    page.on('request', lambda request: requests.append(request.url) if request.url.startswith(AUDIO) else None)
    page.goto(url)
    expect(page.locator('#openTodayReading')).to_be_enabled()
    page.evaluate('navigator.serviceWorker.ready')
    page.reload()
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.evaluate('''async ({base, path, data}) => {
      const audio = await caches.open('dgtbible-audio-downloads-v1');
      await audio.put(base+path,new Response(new Uint8Array(data),{headers:{'Content-Type':'audio/ogg'}}));
      const catalog=await caches.open('dgtbible-audio-catalog-v1');
      await catalog.put(base+'availability.json',new Response(JSON.stringify({version:1,files:[path]})));
    }''', {'base': AUDIO, 'path': HOSTED_PATH, 'data': list(clip)})
    context.set_offline(True)
    page.reload()
    page.locator('#offlineAudio > summary').click()
    page.locator('.personal-audio summary').click()
    page.on('dialog', lambda dialog: dialog.accept())
    upload = page.locator('#personalImport')
    status = page.locator('#personalAudioStatus')
    upload.set_input_files(package(clip, [1,99]))
    expect(status).to_contain_text('reference mismatch')
    expect(page.locator('#personalNarrator option')).to_have_count(0)
    upload.set_input_files(package(clip, [1]))
    expect(status).to_contain_text('Imported 1')
    upload.set_input_files(package(clip, [1,2]))
    expect(status).to_contain_text('Imported 1; 1 identical')
    upload.set_input_files(package(clip, [1], corpus='DGT-LXX'))
    expect(status).to_contain_text('Unsupported')
    with page.expect_download() as event:
        page.locator('#personalExport').click()
    with ZipFile(event.value.path()) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {'manifest.json','John/001/001.opus','John/001/002.opus'}
    page.reload()
    page.locator('#openAudio').click()
    expect(page.locator('#audioAvailability')).to_have_text('1 of 1 verses available offline')
    page.locator('#audioPlay').click()
    expect(page.locator('#audioSummary')).to_contain_text('John 1:1')
    page.locator('#audioStop').click()
    page.locator('#audioNarrator').select_option('personal-fixture')
    expect(page.locator('#audioAvailability')).to_have_text('1 of 1 verses saved locally')
    page.locator('#audioPlay').click()
    expect(page.locator('#audioSummary')).to_contain_text('John 1:1')
    page.locator('#audioStop').click()
    assert not requests, requests
    context.close()
    print('Personal package validation, incremental import, export and offline hosted-cache compatibility passed.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('clip', type=Path, help='A valid Ogg Opus recording')
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
            check(browser, f'http://127.0.0.1:{server.server_port}/', args.clip.read_bytes())
