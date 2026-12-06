"""Контакты только по телефону. Реальные звонки не выполняются."""
import functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:' + str(server.server_port)
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('ZSKI_BROWSER'))
        for js in [True, False]:
            context = browser.new_context(java_script_enabled=js, service_workers='block')
            page = context.new_page()
            for name in ['index', 'prices', 'service', 'slopes', 'contacts', 'clients', 'intro']:
                page.goto(base + '/' + name + '.html')
                expect(page.locator('form')).to_have_count(0)
                expect(page.locator('[data-messenger], [data-email], a[href^="mailto:"]')).to_have_count(0)
                if name == 'contacts':
                    phone = page.locator('#feedback a[href="tel:+79919377744"]')
                    expect(phone).to_have_text('Позвонить')
                    for width in [320, 390, 1440]:
                        page.set_viewport_size({'width': width, 'height': 844})
                        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
            context.close()
        browser.close()
        print('PASS phone-only contacts, no form, JS/no-JS and narrow layout')
finally:
    server.shutdown()
    server.server_close()
