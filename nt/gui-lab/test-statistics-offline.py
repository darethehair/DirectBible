"""Verify indexed statistics against live calculations and offline restart."""
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser=w.chromium.launch()
    context=browser.new_context()
    page=context.new_page()
    page.set_default_timeout(60000)
    url=sys.argv[1]
    page.goto(url+'#john.1.1',wait_until='domcontentloaded')
    page.wait_for_selector('#greek .align-token')
    page.get_by_role('button',name='Explore',exact=True).click()
    stats=page.locator('.stats-panel')
    stats.locator('summary').click()
    def calculate(scope, passage=None):
        stats.locator('select').select_option(scope)
        if passage is not None:
            stats.locator('input').fill(passage)
        stats.get_by_role('button',name='Calculate').click()
        page.wait_for_function("!document.querySelector('.stats-panel button').disabled")
        assert stats.locator('table').count()==1, stats.locator('[role=status]').inner_text()
        return stats.locator('tr').evaluate_all("(rows)=>Object.fromEntries(rows.slice(1).map(r=>[r.cells[0].textContent,r.cells[1].textContent]))")
    chapter=calculate('chapter')
    live=calculate('selected','John 1')
    assert chapter==live,(chapter,live)
    assert calculate('selected','John 1:1, John 1:1')['Verses']=='1'
    assert calculate('nt')['Chapters represented']=='260'
    page.keyboard.press('Escape')
    page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=60000)
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    context.set_offline(True)
    page.goto(url+'?offline-test=1#john.1.1',wait_until='domcontentloaded')
    page.wait_for_selector('#greek .align-token')
    page.get_by_role('button',name='Explore',exact=True).click()
    stats.locator('summary').click()
    assert calculate('chapter')==chapter
    assert calculate('nt')['Chapters represented']=='260'
    print('Statistics parity, deduplication, NT coverage and offline restart passed')
    browser.close()
