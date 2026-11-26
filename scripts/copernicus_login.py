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
    page.goto('https://shapps.dataspace.copernicus.eu/dashboard/#/', wait_until='domcontentloaded', timeout=30000)
    time.sleep(4)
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
        time.sleep(7)
    print('DASHBOARD_URL:', page.url)
    print('DASHBOARD_TEXT:', page.inner_text('body')[:1200])
    # Navigate to User Settings
    page.goto('https://shapps.dataspace.copernicus.eu/dashboard/#/account/settings', wait_until='domcontentloaded', timeout=30000)
    time.sleep(5)
    print('SETTINGS_URL:', page.url)
    print('SETTINGS_TEXT:', page.inner_text('body')[:2000])
    page.screenshot(path='D:/Tools/repos/gods-eye-view/copernicus_settings.png')
    for i, b in enumerate(page.locator('button, input, a').all()):
        if b.is_visible():
            print('EL:', i, b.evaluate('e => e.tagName'), b.get_attribute('type'), b.get_attribute('placeholder'), b.inner_text()[:50])
    browser.close()
