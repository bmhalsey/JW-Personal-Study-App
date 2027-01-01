"""Browser checks for the Today week strip, Progress, the quiz and the bookshelf.
Start python3 -m http.server 8000 first. The EPUBs used here are made up on the spot.
"""
import io
import json
import os
import re
import unittest
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('STUDY_TEST_URL', 'http://127.0.0.1:8000')
CONTAINER = '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>'
OPF = '<package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Sample Lessons</dc:title></metadata><manifest>%s</manifest></package>'

def epub(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('mimetype', 'application/epub+zip')
        z.writestr('META-INF/container.xml', CONTAINER)
        for name, text in files.items():
            z.writestr(name, text)
    return {'name': 'sample.epub', 'mimeType': 'application/epub+zip', 'buffer': buf.getvalue()}

EPUB3 = {
    'OEBPS/content.opf': OPF % '<item id="n" href="toc%20page.xhtml" properties="nav"/>',
    'OEBPS/toc page.xhtml': '''<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body>
      <nav epub:type="landmarks"><ol><li><a href="x.xhtml">Wrong list</a></li></ol></nav>
      <nav epub:type="toc"><ol><li><a href="t.xhtml">Title Page</a></li>
      <li><span>Section 1</span><ol>
        <li><a href="1.xhtml">LESSON 1 How to Begin</a><ol><li><a href="1.xhtml#a">A heading inside</a></li></ol></li>
        <li><a href="2.xhtml">LESSON 2 What Comes Next</a></li></ol></li>
      <li><span>Section 2</span><ol><li><a href="3.xhtml">LESSON 3 Keep Going</a></li></ol></li></ol></nav></body></html>''',
}
EPUB2 = {
    'OEBPS/content.opf': OPF % '<item id="n" href="toc.ncx"/>',
    'OEBPS/toc.ncx': '''<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><navMap>
      <navPoint><navLabel><text>Chapter One</text></navLabel><content src="1.xhtml"/></navPoint>
      <navPoint><navLabel><text>Chapter Two</text></navLabel><content src="2.xhtml"/></navPoint></navMap></ncx>''',
}

class ProgressAndBooks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p = sync_playwright().start()
        cls.browser = cls.p.chromium.launch(executable_path=os.environ.get('STUDY_TEST_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.p.stop()

    def setUp(self):
        self.context = self.browser.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', lambda d: d.accept())
        self.open()

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def open(self):
        self.page.goto(URL, wait_until='networkidle')
        expect(self.page.locator('#statusText')).to_have_text('Saved on this device')

    def saved(self):
        self.page.wait_for_timeout(1000)
        expect(self.page.locator('#statusText')).to_have_text('Saved on this device')

    def button(self, name, exact=True):
        return self.page.get_by_role('button', name=name, exact=exact)

    def seed(self, coll, id, data):
        self.page.evaluate('([k,v])=>localStorage.setItem(k,JSON.stringify(v))', [f'dsl.doc:data/users/local/tracker/{coll}/{id}', data])

    def docs(self, coll):
        return self.page.evaluate('''p=>Object.keys(localStorage).filter(k=>k.startsWith(p)).map(k=>JSON.parse(localStorage.getItem(k)))''', f'dsl.doc:data/users/local/tracker/{coll}/')

    def day(self, back):
        return self.page.evaluate('''n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}''', back)

    def add_by_hand(self, title='Sample Book', count='3'):
        self.button('Library').click()
        self.button('Add book').click()
        self.page.locator('#nb-title').fill(title)
        self.page.get_by_label('How many?', exact=True).fill(count)
        self.button('Add to my shelf').click()

    def add_file(self, files):
        self.button('Library').click()
        self.button('Add book').click()
        self.page.locator('#nb-file').set_input_files(epub(files))

    def test_week_strip_moves_between_days(self):
        days = self.page.locator('#stripDays button')
        expect(days).to_have_count(7)
        self.button('Earlier days').click()
        expect(self.page.locator('#progressText')).to_contain_text('7 days ago')
        days.nth(0).click()
        expect(days.nth(0)).to_have_attribute('aria-pressed', 'true')
        self.button('Back to today').click()
        expect(self.page.locator('#jumpWrap')).to_be_hidden()
        expect(self.button('Later days')).to_be_disabled()

    def test_epub3_gives_title_chapters_and_sections_only(self):
        self.add_file(EPUB3)
        expect(self.page.locator('#nb-title')).to_have_value('Sample Lessons')
        expect(self.page.get_by_label('What it is divided into')).to_have_value('lesson')
        expect(self.page.locator('.pickrows label')).to_have_text(['Title Page', 'LESSON 1 How to Begin', 'LESSON 2 What Comes Next', 'LESSON 3 Keep Going'])
        expect(self.page.get_by_label('Title Page')).not_to_be_checked()
        self.button('Add to my shelf (3)').click()
        expect(self.page.locator('.lessongroup')).to_have_text(['Section 1', 'Section 2'])
        self.saved()
        book = self.docs('books')[0]
        self.assertEqual(sorted(book), ['createdAt', 'id', 'title', 'toc', 'unit', 'updatedAt'])
        self.assertEqual(sorted(book['toc'][0]), ['g', 'id', 't'])
        self.assertEqual(len(book['toc']), 3)

    def test_epub2_and_a_file_that_is_not_a_book(self):
        self.add_file(EPUB2)
        expect(self.page.locator('.pickrows label')).to_have_text(['Chapter One', 'Chapter Two'])
        self.button('Back to my books').click()
        self.button('Add book').click()
        self.page.locator('#nb-file').set_input_files({'name': 'x.epub', 'mimeType': 'application/epub+zip', 'buffer': b'not a book'})
        expect(self.page.locator('#shelf [role=status]')).to_contain_text('not an EPUB')
        expect(self.button('Choose EPUB file')).to_be_enabled()

    def test_book_notes_progress_search_quiz_and_backup(self):
        self.add_by_hand()
        self.button('Chapter 2').click()
        self.page.get_by_label('What I learned', exact=True).fill('Kindness opens hearts.')
        self.page.locator('#shelf').get_by_label('Question to look into next', exact=True).fill('Who needs kindness?')
        self.button('Save to Questions').click()
        expect(self.button('Saved to Questions')).to_be_disabled()
        self.page.get_by_role('checkbox', name='Chapter 2 done').click()
        expect(self.page.locator('.hero')).to_contain_text('1 of 3 chapters')
        self.button('I already finished the one before this').click()
        expect(self.page.locator('.hero')).to_contain_text('2 of 3 chapters')
        self.button('Today').click()
        expect(self.page.locator('#progressText')).to_contain_text('1 of 3 done')
        expect(self.page.locator('#nextBook')).to_contain_text('Chapter 3')
        self.saved()
        self.open()
        self.button('Continue Sample Book').click()
        self.button('Chapter 2 Notes').click()
        expect(self.page.get_by_label('What I learned', exact=True)).to_have_value('Kindness opens hearts.')
        self.button('Search everything').click()
        self.page.get_by_label('Search everything', exact=True).fill('opens hearts')
        self.page.locator('.search-dialog .row').first.click()
        expect(self.page.locator('#lessonCard')).to_contain_text('Chapter 2')
        self.button('Progress').click()
        expect(self.button('Sample Book 2 of 3 chapters')).to_be_visible()
        self.button('Quiz me', exact=False).click()
        self.button('Sample Book').click()
        self.button('Start quiz').click()
        expect(self.page.locator('#revQuiz')).to_contain_text('What did you learn from “Chapter 2”?')
        self.button('Settings').click()
        with self.page.expect_download() as download:
            self.button('Download backup').click()
        kinds = [x['coll'] for x in json.loads(Path(download.value.path()).read_text())['docs']]
        self.assertEqual(kinds.count('books'), 1)
        self.assertEqual(kinds.count('lessons'), 2)

    def test_untick_undoes_the_personal_study_tick(self):
        self.add_by_hand()
        box = self.page.get_by_role('checkbox', name='Chapter 1 done')
        box.click()
        expect(box).to_have_attribute('aria-checked', 'true')
        box.click()
        expect(box).to_have_attribute('aria-checked', 'false')
        self.button('Today').click()
        expect(self.page.locator('#progressText')).to_contain_text('0 of 3 done')

    def test_removed_book_can_be_restored_with_its_notes(self):
        self.add_by_hand()
        self.button('Chapter 1').click()
        self.page.get_by_label('What I learned', exact=True).fill('Keep this.')
        self.button('Remove this book').click()
        self.button('Remove').click()
        expect(self.page.locator('#shelf')).to_contain_text('Nothing on your shelf yet')
        self.button('Search everything').click()
        self.page.get_by_label('Search everything', exact=True).fill('Keep this')
        expect(self.page.locator('.search-dialog .row')).to_have_count(0)
        self.button('Close').click()
        self.button('Settings').click()
        self.page.get_by_role('button', name=re.compile('^Open Trash')).click()
        self.button('Restore').click()
        self.button('Books').click()
        self.page.locator('#shelf .hero').click()
        expect(self.page.get_by_label('What I learned', exact=True)).to_have_value('Keep this.')

    def test_missed_question_returns_and_then_moves_out(self):
        def quiz(back, verdict):
            at = self.page.evaluate('n=>Date.now()-n*86400000', back)
            return {'date': self.day(back), 'scope': 'week', 'score': 0, 'total': 1, 'createdAt': at, 'updatedAt': at,
                    'results': [{'q': 'What is patience?', 'verdict': verdict, 'key': 'Waiting calmly.', 'source': 'My note'}]}
        self.seed('quizzes', 'a', quiz(2, 'incorrect'))
        self.open()
        expect(self.page.locator('#reviewNudge')).to_be_hidden()
        self.seed('quizzes', 'a', quiz(3, 'incorrect'))
        self.open()
        expect(self.page.locator('#reviewNudge')).to_contain_text('1 question ready to review')
        self.button('Review').click()
        expect(self.button('Try again (1)')).to_have_attribute('aria-pressed', 'true')
        self.button('Start quiz').click()
        expect(self.page.locator('#revQuiz')).to_contain_text('What is patience?')
        self.seed('quizzes', 'b', quiz(0, 'correct'))
        self.open()
        expect(self.page.locator('#reviewNudge')).to_be_hidden()

    def test_old_quizzes_without_answers_still_load(self):
        at = self.page.evaluate('Date.now()-5*86400000')
        self.seed('quizzes', 'old', {'date': self.day(5), 'scope': 'week', 'score': 0, 'total': 1, 'results': [{'q': 'Old one', 'verdict': 'incorrect'}], 'createdAt': at, 'updatedAt': at})
        self.open()
        expect(self.page.locator('#reviewNudge')).to_be_hidden()
        self.button('Progress').click()
        expect(self.page.locator('#revOverview')).to_contain_text('Keeping on track')

    def test_progress_counts_full_days(self):
        done = {'done': True, 'ref': '', 'note': 'x'}
        for n in range(3):
            self.seed('days', self.day(n), {'date': self.day(n), 'text': done, 'bible': done, 'study': done, 'createdAt': 1, 'updatedAt': 1})
        self.open()
        expect(self.page.locator('#progressText')).to_have_text('All three done · 3 days in a row')
        self.button('Progress').click()
        expect(self.page.locator('#mastStats')).to_contain_text('3full days in a row')
        expect(self.page.locator('.year')).to_be_visible()

    def test_no_sideways_scroll_or_covered_buttons(self):
        self.add_by_hand('A very long book title that keeps going so the layout has to wrap it somewhere sensible')
        for width in (320, 390, 768, 1280):
            self.page.set_viewport_size({'width': width, 'height': 800})
            for tab in ('Today', 'Week', 'Library', 'Groups', 'Progress'):
                self.button(tab).click()
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width, f'{tab} at {width}')

if __name__ == '__main__':
    unittest.main()
