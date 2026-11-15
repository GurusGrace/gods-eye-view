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
    api_responses = []
    page.on('response', lambda r: api_responses.append((r.url, r.status)) if 'planet.com' in r.url else None)
    page.goto('https://www.planet.com/account/', wait_until='domcontentloaded', timeout=30000)
    time.sleep(3)
    user_inp = page.locator('input#username, input[name="username"], input[type="email"]').first
    if user_inp.is_visible():
        user_inp.fill('jasdeeprocks25@gmail.com')
        page.locator('button[type="submit"], button:has-text("Continue")').first.click()
        time.sleep(3)
    pwd_inp = page.locator('input#password, input[name="password"], input[type="password"]').first
    if pwd_inp.is_visible():
        pwd_inp.fill('pyhze5-gicjex-xiWhev')
        page.locator('button[type="submit"], button:has-text("Continue"), button:has-text("Log in")').first.click()
        time.sleep(7)
    auth_val = page.evaluate("() => localStorage.getItem('planet-auth-1q4hvnsgj7j') || sessionStorage.getItem('planet-auth-1q4hvnsgj7j')")
    print('AUTH_VAL:', auth_val[:600] if auth_val else None)
    # Click My Settings
    settings_link = page.locator('text=My Settings').first
    if settings_link.is_visible():
        settings_link.click()
        time.sleep(4)
    page.screenshot(path='D:/Tools/repos/gods-eye-view/planet_settings.png')
    print('SETTINGS_TEXT:', page.inner_text('body'))
    # Click eye or copy button if any
    for i, btn in enumerate(page.locator('button, [role="button"], input').all()):
        if btn.is_visible():
            print('BTN:', i, btn.evaluate('e => e.tagName'), btn.get_attribute('type'), btn.get_attribute('value'), btn.inner_text(), btn.get_attribute('aria-label'))
    browser.close()
