"""The app must always open: on a stalled connection, when the website answers with an error, and after
an update. Runs its own small web server, so it can misbehave on purpose."""
import functools
import http.server
import os
import threading
import time
import unittest

from playwright.sync_api import Error, expect, sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LIBRARY = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js'


class Site(http.server.SimpleHTTPRequestHandler):
    mode = 'ok'
    version = None      # serve sw.js and index.html as if they had this number

    def do_GET(self):
        if Site.mode == 'stalled':
            for _ in range(300):
                if Site.mode != 'stalled':
                    break
                time.sleep(.1)
            self.close_connection = True
            return
        if Site.mode == 'error':
            self.send_error(503)
            return
        name = self.path.split('?')[0].lstrip('/') or 'index.html'
        if Site.version and name in ('index.html', 'sw.js'):
            with open(os.path.join(ROOT, name), encoding='utf-8') as f:
                text = f.read()
            now = text.split("const V='")[1].split("'")[0] if name == 'sw.js' else text.split('app.js?v=')[1].split('"')[0]
            body = text.replace(f"const V='{now}'", f"const V='{Site.version}'").replace(f'.js?v={now}"', f'.js?v={Site.version}"').encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript' if name == 'sw.js' else 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def log_message(self, *a):
        pass


class Opening(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=ROOT))
        cls.server.daemon_threads = True
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = f'http://127.0.0.1:{cls.server.server_address[1]}/'
        cls.p = sync_playwright().start()
        cls.browser = cls.p.chromium.launch(executable_path=os.environ.get('STUDY_TEST_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        Site.mode = 'ok'
        cls.browser.close()
        cls.p.stop()
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        Site.mode, Site.version = 'ok', None
        self.context = self.browser.new_context(viewport={'width': 390, 'height': 844})
        page = self.context.new_page()
        page.goto(self.url)
        self.installed(page)
        page.close()

    def tearDown(self):
        Site.mode, Site.version = 'ok', None
        self.context.close()

    def installed(self, page):
        page.evaluate('navigator.serviceWorker.ready.then(()=>1)')
        page.wait_for_function('navigator.serviceWorker.controller')

    def opens(self, path=''):
        page = self.context.new_page()
        page.goto(self.url + path, timeout=25000)
        expect(page.locator('#statusText')).to_have_text('Saved on this device', timeout=15000)
        self.assertTrue(page.evaluate('!!window.SLAPP&&!!window.SLG'))
        return page

    def test_opens_on_a_stalled_connection(self):
        Site.mode = 'stalled'
        self.opens()

    def test_an_invite_link_opens_on_a_stalled_connection(self):
        Site.mode = 'stalled'
        self.opens('?join=K7MQ4RXA')

    def test_opens_when_the_website_answers_with_an_error(self):
        Site.mode = 'error'
        self.opens()

    def test_opens_without_internet(self):
        self.context.set_offline(True)
        self.opens()

    def test_an_update_arrives_and_keeps_the_sync_library(self):
        page = self.context.new_page()
        page.goto(self.url)
        page.evaluate("async u=>{const k=(await caches.keys())[0];await (await caches.open(k)).put(u,new Response('library'));}", LIBRARY)
        page.close()
        Site.version = '9999'
        page = self.opens()
        for _ in range(80):
            try:
                if page.evaluate('caches.keys()') == ['study-log-v9999']:
                    break
            except Error:       # the app reloads itself once when the update is in
                pass
            page.wait_for_timeout(100)
        page.wait_for_timeout(1000)
        page.wait_for_load_state()
        self.assertEqual(page.evaluate('caches.keys()'), ['study-log-v9999'])
        self.assertEqual(page.evaluate("async u=>{const r=await caches.match(u);return r?r.text():'';}", LIBRARY), 'library')
        page.close()
        # and the new version opens from the saved copy too, with its own scripts
        Site.mode = 'stalled'
        page = self.opens()
        self.assertEqual(page.evaluate("[...document.scripts].filter(s=>s.src&&!s.src.endsWith('?v=9999')).length"), 0)


if __name__ == '__main__':
    unittest.main()
