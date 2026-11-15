from playwright.sync_api import sync_playwright
import time, json

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=False,
        channel='chrome',
        args=['--disable-blink-features=AutomationControlled']
    )
    context = browser.new_context(viewport={'width': 1366, 'height': 820})
    context.add_init_script("Object.defineProperty(navigator, 'webdriver', {get: () => undefined})")
    page = context.new_page()
    oauth_responses = []
    def handle_resp(r):
        if 'oauth' in r.url.lower() or 'client' in r.url.lower() or 'account' in r.url.lower():
            try:
                oauth_responses.append((r.url, r.status, r.text()[:1500]))
            except Exception:
                pass
    page.on('response', handle_resp)
    page.goto('https://shapps.dataspace.copernicus.eu/dashboard/#/', wait_until='domcontentloaded', timeout=30000)
    time.sleep(3)
    login_btn = page.locator('button:has-text("Login"), a:has-text("Login")').first
    if login_btn.is_visible():
        login_btn.click()
        time.sleep(3)
    user_inp = page.locator('input#username, input[name="username"]').first
    if user_inp.is_visible():
        user_inp.fill('jasdeeprocks25@gmail.com')
        pwd_inp = page.locator('input#password, input[name="password"]').first
        pwd_inp.fill('GurusGrace@2026!')
        page.locator('input#kc-login, button[type="submit"], input[type="submit"]').first.click()
        time.sleep(6)
    page.goto('https://shapps.dataspace.copernicus.eu/dashboard/#/account/settings', wait_until='domcontentloaded', timeout=30000)
    time.sleep(4)
    page.locator('button:has-text("Create")').first.click()
    time.sleep(2)
    inp = page.locator('input[placeholder="Client name"]').first
    inp.click()
    inp.type('GurusGraceGodsEye', delay=30)
    time.sleep(1)
    page.locator('button:has-text("Create")').last.click()
    time.sleep(4)
    page.screenshot(path='D:/Tools/repos/gods-eye-view/cop_modal2.png')
    print('MODAL_TEXT2:', page.inner_text('body')[-1500:])
    for i, el in enumerate(page.locator('input').all()):
        if el.is_visible():
            print('VAL:', i, el.get_attribute('placeholder'), el.input_value())
    for u, s, b in oauth_responses:
        print('RESP:', u, s, b)
    browser.close()
