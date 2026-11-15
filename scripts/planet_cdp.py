from playwright.sync_api import sync_playwright
import time, math

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=False,
        channel='chrome',
        args=['--disable-blink-features=AutomationControlled']
    )
    context = browser.new_context(viewport={'width': 1366, 'height': 768})
    context.add_init_script("Object.defineProperty(navigator, 'webdriver', {get: () => undefined})")
    page = context.new_page()
    page.goto('https://insights.planet.com/sign-up/', wait_until='domcontentloaded', timeout=30000)
    time.sleep(3)
    page.evaluate("document.getElementById('onetrust-consent-sdk')?.remove()")
    # Move mouse in natural curve
    for t in range(40):
        x = 300 + int(200 * math.sin(t / 6.0))
        y = 300 + int(120 * math.cos(t / 5.0))
        page.mouse.move(x, y)
        time.sleep(0.04)
    email_inp = page.locator('input#email').first
    box = email_inp.bounding_box()
    page.mouse.move(box['x'] + 40, box['y'] + 15, steps=15)
    page.mouse.click(box['x'] + 40, box['y'] + 15)
    for ch in 'jasdeeprocks25@gmail.com':
        page.keyboard.type(ch)
        time.sleep(0.05)
    for t in range(20):
        page.mouse.move(box['x'] + 40 + t*3, box['y'] + 15 + t*2)
        time.sleep(0.03)
    next_btn = page.locator('button:has-text("Next")').first
    bbox = next_btn.bounding_box()
    page.mouse.move(bbox['x'] + 60, bbox['y'] + 20, steps=15)
    page.mouse.click(bbox['x'] + 60, bbox['y'] + 20)
    time.sleep(5)
    print('URL_AFTER_NEXT:', page.url)
    for i, el in enumerate(page.locator('input, select, button').all()):
        if el.is_visible():
            print('FORM:', i, el.evaluate('e => e.tagName'), el.get_attribute('type'), el.get_attribute('name'), el.get_attribute('id'), el.get_attribute('placeholder'))
    page.screenshot(path='D:/Tools/repos/gods-eye-view/planet_step2.png')
    browser.close()
