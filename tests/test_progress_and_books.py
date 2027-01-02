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

    def step(self, key):
        """picks one of Today's three: text, bible or study"""
        self.page.locator(f'#habitTabs [data-k="{key}"]').click()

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
        # the days are one tap under the date
        expect(days.first).to_be_hidden()
        self.page.locator('#dateBtn').click()
        self.button('Earlier days').click()
        expect(self.page.locator('#pageTitle')).to_have_text('7 days ago')
        days.nth(0).click()
        expect(days.nth(0)).to_have_attribute('aria-pressed', 'true')
        self.button('Back to today').click()
        expect(self.page.locator('#jumpWrap')).to_be_hidden()
        expect(self.button('Later days')).to_be_disabled()
        expect(self.button('Next day')).to_be_disabled()
        self.button('Previous day').click()
        expect(self.page.locator('#pageTitle')).to_have_text('Yesterday')
        self.page.locator('#pickDate').fill('2024-02-29')
        self.button('Open').click()
        expect(self.page.locator('#dateBtn')).to_contain_text('Feb 29')
        expect(self.page.locator('#jumpWrap')).to_be_visible()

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

    def test_a_slow_press_still_lands_on_the_button(self):
        """leaving a text box hides its formatting bar; the button must not move away while it is held"""
        self.add_by_hand()
        self.button('Chapter 2').click()
        box = self.page.locator('#shelf').get_by_label('Question to look into next', exact=True)
        box.fill('Who needs kindness?')
        expect(self.page.locator('.fmtbar')).to_be_visible()
        save = self.button('Save to Questions')
        save.scroll_into_view_if_needed()
        save.hover()
        self.page.mouse.down()
        self.page.wait_for_timeout(1000)
        self.page.mouse.up()
        expect(self.button('Saved to Questions')).to_be_disabled()
        expect(self.page.locator('.fmtbar')).to_be_hidden()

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
        self.step('study')
        expect(self.page.locator('#habit-study')).to_contain_text('Next time: Chapter 3')
        self.saved()
        self.open()
        self.step('study')
        self.page.get_by_role('button', name='continue Sample Book').click()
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

    def slow(self, coll, ms=1500):
        # the first answer for one collection arrives late, as it can when syncing
        self.page.add_init_script('''window.addEventListener('DOMContentLoaded',()=>{});
          let dsl;Object.defineProperty(window,'DSL',{configurable:true,get:()=>dsl,set:v=>{dsl=v;const c=v.connect;
          v.connect=async()=>{const r=await c();const root=r.root;return {...r,root:{collection:n=>{const x=root.collection(n);
            if(n!=='%s') return x;
            return {doc:id=>x.doc(id),orderBy:(f,d)=>{const q=x.orderBy(f,d);const late=s=>fn=>s(v=>setTimeout(()=>fn(v),%d));
              return {onSnapshot:late(q.onSnapshot),limit:k=>({onSnapshot:late(q.limit(k).onSnapshot)})};}};}}};};}});''' % (coll, ms))

    def seed_book(self):
        self.seed('books', 'b', {'title': 'Sample Book', 'unit': 'chapter', 'toc': [{'id': 'i1', 't': 'Chapter 1', 'g': ''}, {'id': 'i2', 't': 'Chapter 2', 'g': ''}], 'createdAt': 1, 'updatedAt': 1})

    def test_writing_before_notes_arrive_keeps_them(self):
        self.seed_book()
        self.seed('lessons', 'b-i1', {'book': 'b', 'item': 'i1', 'title': 'Chapter 1', 'learned': 'Precious notes', 'createdAt': 1, 'updatedAt': 1})
        self.slow('lessons')
        self.page.goto(URL)
        self.step('study')
        self.page.get_by_role('button', name='continue Sample Book').click()
        expect(self.page.get_by_label('What I learned', exact=True)).to_have_value('')
        self.page.locator('#ls-apply').fill('Something new')
        self.page.wait_for_timeout(3200)
        note = self.docs('lessons')[0]
        self.assertEqual((note['learned'], note['apply']), ('Precious notes', 'Something new'))
        expect(self.page.get_by_label('What I learned', exact=True)).to_have_value('Precious notes')

    def test_ticking_a_chapter_before_today_arrives_keeps_todays_study(self):
        self.seed_book()
        today = self.day(0)
        self.seed('days', today, {'date': today, 'study': {'done': False, 'ref': 'Patience', 'note': 'My study'}, 'createdAt': 1, 'updatedAt': 1})
        self.slow('days')
        self.page.goto(URL)
        self.button('Library').click()
        self.page.locator('#shelf .hero').click()
        self.page.get_by_role('checkbox', name='Chapter 1 done').click()
        self.page.wait_for_timeout(2800)
        study = self.docs('days')[0]['study']
        self.assertEqual((study['done'], study['ref'], study['note']), (True, 'Patience', 'My study'))

    def test_unticking_one_of_two_chapters_keeps_the_day(self):
        self.add_by_hand()
        for name in ('Chapter 1', 'Chapter 2', 'Chapter 1'):
            self.page.get_by_role('checkbox', name=name + ' done').click()
        self.button('Today').click()
        expect(self.page.locator('#progressText')).to_contain_text('1 of 3 done')

    def test_epub_part_that_links_to_its_first_chapter(self):
        li = lambda f, t, kids='': f'<li><a href="{f}">{t}</a>{kids and "<ol>" + kids + "</ol>"}</li>'
        nav = lambda body: {'OEBPS/content.opf': OPF % '<item id="n" href="t.xhtml" properties="nav"/>',
                            'OEBPS/t.xhtml': f'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>{body}</ol></nav></body></html>'}
        names = self.page.locator('.pickrows label')
        self.add_file(nav(li('1.x', 'Part One', li('1.x', '<img src="a.png" alt="Chapter 1"/>') + li('2.x', 'Chapter 2'))))
        expect(names).to_have_text(['Chapter 1', 'Chapter 2'])
        self.button('Back to my books').click()
        self.add_file(nav(li('a.x#p', 'Part One', li('a.x#1', 'Chapter 1') + li('a.x#2', 'Chapter 2'))))
        expect(names).to_have_text(['Chapter 1', 'Chapter 2'])

    def test_right_answers_on_the_same_day_do_not_retire_a_question(self):
        at = self.page.evaluate('Date.now()-4*86400000')
        for i, verdict in enumerate(['incorrect', 'correct', 'correct', 'correct']):
            self.seed('quizzes', f'q{i}', {'date': self.day(4), 'scope': 'week', 'score': 0, 'total': 1, 'createdAt': at + i, 'updatedAt': at + i,
                                          'results': [{'q': 'What is patience?', 'verdict': verdict, 'key': 'Waiting.', 'source': 's'}]})
        self.open()
        expect(self.page.locator('#reviewNudge')).to_contain_text('1 question')

    def test_group_invite_badge_stays_on_its_button(self):
        self.page.goto(URL + '/?join=K7MQ4RXA', wait_until='networkidle')
        expect(self.page.locator('.tabs .badge')).to_have_count(1)
        self.assertIsNone(self.page.locator('body').get_attribute('aria-label'))

    def test_keyboard_keeps_its_place_and_date_fits(self):
        self.add_by_hand()
        box = self.page.get_by_role('checkbox', name='Chapter 2 done')
        box.focus()
        self.page.keyboard.press('Space')
        expect(box).to_have_attribute('aria-checked', 'true')
        expect(box).to_be_focused()
        self.page.set_viewport_size({'width': 320, 'height': 700})
        self.button('Today').click()
        self.page.locator('#dateBtn').click()
        for day in range(7):
            b = self.page.locator('#stripDays button').nth(day)
            if b.is_enabled():
                b.click()
                self.assertFalse(self.page.evaluate("(()=>{const h=document.getElementById('pageTitle');return h.scrollWidth>h.clientWidth;})()"))

    def test_no_sideways_scroll_or_covered_buttons(self):
        self.add_by_hand('A very long book title that keeps going so the layout has to wrap it somewhere sensible')
        for width in (320, 390, 768, 1280):
            self.page.set_viewport_size({'width': width, 'height': 800})
            for tab in ('Today', 'Week', 'Library', 'Groups', 'Progress'):
                self.button(tab).click()
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width, f'{tab} at {width}')

if __name__ == '__main__':
    unittest.main()
