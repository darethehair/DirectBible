"""Playwright smoke test. Pass a deployed reader-lab.html URL with derived indexes."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = getattr(w, os.getenv("BROWSER", "chromium")).launch(executable_path=os.getenv("CHROMIUM"))
    for width in (320, 390, 800, 1280):
        page = browser.new_page(
            viewport={"width": width, "height": 850}, has_touch=width < 900,
            color_scheme="dark" if width in (390, 1280) else "light",
            service_workers="block")
        errors = []
        downloads = []
        page.on("request",lambda r: downloads.append(r.url) if "huggingface.co" in r.url else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(60000)
        page.goto(sys.argv[1]+"#john.1.1",wait_until="domcontentloaded")
        page.wait_for_selector("#greek .align-token")
        assert "Lab v0.3.12" in page.inner_text("header")
        assert "In the beginning" in page.inner_text("#english")
        assert page.locator(".mode-switch button").count()==4
        assert page.evaluate("document.body.scrollWidth")<=width, page.evaluate("""()=>({width:innerWidth,scroll:document.body.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&e.getBoundingClientRect().width>0).slice(0,20).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className),right:e.getBoundingClientRect().right}))})""")
        top = page.locator("#verseCard").bounding_box()["y"]

        def launch(name):
            btn = page.locator(".lab-tools").get_by_role("button", name=name, exact=True)
            if width < 900:
                btn.tap()
            else:
                btn.press("Enter")
            page.wait_for_selector("#labPanel[open]")
            assert page.locator("#verseCard").bounding_box()["y"]==top
            assert page.eval_on_selector("#labPanel","p=>p.scrollWidth<=p.clientWidth+1")

        for name, control in [
            ("Appearance","#widthSelect"), ("Grammar","#grammarOverlay"),
            ("Word study","#wordQuery"), ("Explore","#openPlaces"),
            ("Listen","#openAudio"), ("Plans","#planOrder")]:
            launch(name)
            assert page.is_visible(control), name
            if name=="Listen":
                page.click("#offlineAudio > summary")
                page.wait_for_selector("#offlineSelection",state="attached")
                assert page.is_visible("#offlineDownload")
            if name=="Grammar":
                page.click("#grammarHelp > summary")
                assert page.is_visible("#grammarHelpTerms")
            assert page.eval_on_selector("#labPanel","p=>p.scrollWidth<=p.clientWidth+1"), name
            page.keyboard.press("Escape")
            assert not page.is_visible("#labPanel")
        launch("Listen")
        page.click("#openAudio")
        page.wait_for_selector("#audioRate")
        assert not page.is_visible("#labPanel")
        page.click("#audioHide")
        if width in (390,1280):
            launch("Word study")
            page.click("#wordPick")
            page.wait_for_selector("#labPick")
            page.locator("#greek .align-token").first.click()
            page.wait_for_selector("#labPanel[open] #wordQuery")
            assert page.input_value("#wordQuery")
            page.fill("#wordQuery","beginning")
            page.select_option("#wordKind","english")
            page.press("#wordQuery","Enter")
            page.wait_for_selector("#wordResults a")
            page.locator("#wordResults a").first.click()
            page.wait_for_selector("#labPanel",state="hidden")
        page.evaluate("window.scrollTo(0,0)")
        page.click('.lab-tools button:text("Listen")')
        page.click('#openAudio')
        assert page.locator('#audioNarrator optgroup').count()==2
        assert page.locator('#audioNarrator optgroup[label="Live narration"] option').count()==2
        assert page.locator('#audioNarrator optgroup[label="Prerecorded narration"] option').count()>=3
        page.select_option('#audioNarrator','live-english')
        assert page.input_value('#audioNarrator')=='live-english'
        page.select_option('#audioRate','0.8')
        page.select_option('#audioNarrator','live-greek')
        assert page.input_value('#audioRate')=='1'
        page.select_option('#audioNarrator','live-english')
        assert page.input_value('#audioRate')=='0.8'
        assert page.evaluate("document.querySelector('audio').preservesPitch")
        assert not page.evaluate("!!window.pocketEngine")
        page.click('#pocketSettings')
        page.wait_for_function("!!window.pocketEngine")
        page.locator('#voiceDialog summary:text("Personal voice")').click()
        assert page.locator('#voiceDialog #record').is_disabled()
        assert page.eval_on_selector('#voiceDialog','d=>d.scrollWidth<=d.clientWidth+1')
        page.click('#voiceClose')
        assert not downloads,downloads
        page.click('#audioHide')
        page.click('[data-mode="chapter"]')
        assert not page.is_visible('#chapterTimelineLink')
        page.click('.lab-tools button:text("Explore")')
        page.get_by_label('Show historical timeline',exact=False).check()
        page.keyboard.press('Escape')
        page.wait_for_selector('#chapterTimelineLink')
        title=page.locator('#chapterHeading').bounding_box()
        link=page.locator('#chapterTimelineLink').bounding_box()
        layers=page.locator('#chapterView .layer-toggles').bounding_box()
        assert link['x']>=title['x']+title['width']
        assert abs(link['y']+link['height']/2-title['y']-title['height']/2)<2
        assert link['y']+link['height']<=layers['y']
        assert 'timeline/index.html?ref=' in page.get_attribute('#chapterTimelineLink','href')
        assert not errors,errors
        print(width,top,"passed")
        page.close()
