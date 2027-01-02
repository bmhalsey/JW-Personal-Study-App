"""Browser checks for where to start, picking up, the day plan, recaps and the Family Worship butterfly.
Start python3 -m http.server 8000 first. All notes here are made up. The clock is set to a
Wednesday, so the days of the week never depend on when this runs.
"""
import datetime
import json
import os
import re
import sys
import unittest
from playwright.sync_api import expect

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import test_week_and_garden as base

GENESIS, EXODUS, MATTHEW = 0, 50, 929
DAY = datetime.date(2026, 11, 11)
MON = datetime.date(2026, 11, 9)
d = lambda n=0, weeks=0: (MON + datetime.timedelta(days=n, weeks=weeks)).isoformat()
at = lambda k, h=12: int(datetime.datetime.fromisoformat(k + 'T%02d:00:00+00:00' % h).timestamp() * 1000)


class ReadingPlan(unittest.TestCase):
    setUpClass, tearDownClass = base.WeekAndGarden.__dict__['setUpClass'], base.WeekAndGarden.__dict__['tearDownClass']
    for name in ('tearDown', 'open', 'week', 'step', 'stop', 'button', 'plan', 'saved', 'seed', 'doc', 'server', 'backup_text', 'restore'):
        locals()[name] = base.WeekAndGarden.__dict__[name]

    def setUp(self):
        self.context = self.browser.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', timezone_id='UTC')
        self.page = self.context.new_page()
        self.page.set_default_timeout(8000)
        self.errors = []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', lambda x: x.accept())
        self.page.clock.install(time=datetime.datetime(2026, 11, 11, 10))
        self.open()

    def go(self, day):
        """the same device, on another day of the week"""
        self.page.clock.set_system_time(datetime.datetime.fromisoformat(day + 'T10:00:00'))
        self.reading()

    def reading(self):
        self.page.reload(wait_until='networkidle')
        self.week()
        self.stop('read')

    def bible(self, read, **more):
        self.seed('progress', 'bible', {'read': {str(k): v for k, v in read.items()}, 'path': 'whole', 'updatedAt': 5, **more})

    def tiles(self):
        return self.page.locator('.wktile').evaluate_all('x=>x.map(t=>t.children[0].textContent+" "+t.children[1].getAttribute("aria-label"))')

    def title(self, text):
        expect(self.page.locator('.wktitle')).to_have_text(text)

    def test_a_new_start_is_offered_first_and_history_is_never_erased(self):
        self.week()
        self.stop('read')
        self.title('Where would you like to start?')
        expect(self.page.locator('.stopt[aria-pressed="true"]')).to_contain_text('Genesis 1Suggested')
        self.button('Start here').click()
        self.title('Begin at Genesis 1')
        self.button('Genesis 1').click()
        self.button('Genesis 2').click()
        self.button('Change start').click()
        expect(self.page.locator('.stopt[aria-pressed="true"]')).to_contain_text('you stopped after Genesis 2, so next is Genesis 3')
        self.page.locator('.stopt', has_text='Choose my own').click()
        self.page.locator('#st-book').select_option(label='John')
        self.page.locator('#st-ch').select_option('3')
        expect(self.page.locator('.stnew')).to_contain_text('Genesis 1-2; John 3')
        self.button('Start here').click()
        self.title('Pick up at John 3')
        self.saved()
        b = self.doc('progress', 'bible')
        self.assertEqual(b['read'], {'0': [1, 2]})
        self.assertRegex(self.doc('weeks', d())['myReading'], r'^Genesis 1-2; John 3')
        self.page.locator('.wktile').first.wait_for()
        # skipped chapters are not read, and Progress says so
        self.button('Progress').click()
        expect(self.page.locator('#view-review')).to_contain_text('2 of 1,189')

    def test_after_revelation_it_circles_back_to_what_is_unread(self):
        self.bible({65: list(range(1, 21)), 0: [1, 2, 3]}, log={str(1167 + i): at(d(-1)) for i in range(20)})
        self.seed('weeks', d(0, -1), {'start': d(0, -1), 'myReading': 'Revelation 1-20', 'updatedAt': 5})
        self.reading()
        self.title('Pick up at Revelation 21')
        expect(self.page.locator('.sugtext')).to_have_text(re.compile(r'^Revelation 21-22; Genesis 4'))

    def test_reading_again_keeps_the_first_reading(self):
        self.bible({0: list(range(1, 51))}, log={str(g): at(d(0, -8)) for g in range(50)})
        self.reading()
        self.title('Where would you like to start?')
        expect(self.page.locator('.stopt[aria-pressed="true"]')).to_contain_text('next is Exodus 1')
        self.page.locator('.stopt').nth(1).click()
        expect(self.page.locator('#st-skip')).not_to_be_checked()
        self.button('Start here').click()
        self.title('Pick up at Genesis 1')
        self.button('Genesis 1').click()
        self.title('Pick up at Genesis 2')
        self.button('Genesis 1').click()
        self.title('Pick up at Genesis 1')
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': list(range(1, 51))})
        # skipping what was read goes on to the next unread chapter instead
        self.button('Change start').click()
        self.page.locator('.stopt').nth(1).click()
        self.page.locator('#st-skip').check()
        expect(self.page.locator('.stnew')).to_contain_text('Exodus 1')

    def test_missed_days_spread_over_the_rest_of_the_week(self):
        self.bible({0: [1]}, log={'0': at(d())})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-7', 'updatedAt': 5})
        self.reading()
        self.assertEqual(self.tiles(), ['Today Genesis 2-3', 'Thu Genesis 4', 'Fri Genesis 5', 'Sat Genesis 6', 'Sun Genesis 7'])
        self.button('Genesis 2').click()
        # today's share does not grow when part of it is ticked
        self.assertEqual(self.tiles()[:2], ['Today Genesis 2-3', 'Thu Genesis 4'])
        self.go(d(5))
        self.assertEqual(self.tiles(), ['Today Genesis 3-5', 'Sun Genesis 6-7'])
        self.assertNotRegex(self.page.locator('#view-week').inner_text().lower(), r'behind|late\b|overdue|missed')
        self.button('Today').click()
        self.step('bible')
        expect(self.page.locator('#title-bible')).to_have_text('Genesis 3-5')

    def test_unfinished_chapters_move_along_only_when_asked(self):
        self.bible({0: [1, 2, 3]}, log={'0': at(d()), '1': at(d()), '2': at(d(1))})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-5', 'story': 'Keep me', 'updatedAt': 5})
        self.seed('weeks', d(0, 1), {'start': d(0, 1), 'myReading': 'Genesis 6-9', 'jehovah': 'Keep me too', 'updatedAt': 5})
        self.reading()
        expect(self.page.locator('.wkcarry')).to_have_count(0)
        self.go(d(6))
        expect(self.page.locator('.wkcarry')).to_contain_text('Genesis 4-5')
        self.button('Carry over').click()
        expect(self.page.locator('.wkcarry')).to_contain_text('in next week’s reading now')
        self.saved()
        now, later = self.doc('weeks', d()), self.doc('weeks', d(0, 1))
        self.assertEqual((now['myReading'], now['story']), ('Genesis 1-5', 'Keep me'))
        self.assertEqual((later['carryW'], later['myReading'], later['jehovah']), ('Genesis 4-5', 'Genesis 6-9', 'Keep me too'))
        self.button('Open next week').click()
        expect(self.page.locator('.wktitle')).to_have_text('Genesis 4-9')

    def test_a_new_week_offers_last_weeks_chapters(self):
        self.bible({0: [1, 2, 3]}, log={str(i): at(d(i, -1)) for i in range(3)})
        self.seed('weeks', d(0, -1), {'start': d(0, -1), 'myReading': 'Genesis 1-5', 'updatedAt': 5})
        self.reading()
        self.title('Pick up at Genesis 4')
        expect(self.page.locator('.suggest')).to_contain_text('Brings along Genesis 4-5')
        self.button('Use this').click()
        self.saved()
        self.assertRegex(self.doc('weeks', d())['myReading'], r'^Genesis 4')

    def test_workbook_chapters_carry_over_without_changing_the_shared_reading(self):
        self.bible({22: [58]}, path='workbook')
        self.seed('weeks', d(), {'start': d(), 'reading': 'Isaiah 58-59', 'updatedAt': 5})
        self.seed('weeks', d(0, 1), {'start': d(0, 1), 'reading': 'Isaiah 60-61', 'updatedAt': 5})
        self.go(d(6))
        self.title('Pick up at Isaiah 59')
        self.button('Carry over').click()
        self.saved()
        later = self.doc('weeks', d(0, 1))
        self.assertEqual((later['reading'], later['carry']), ('Isaiah 60-61', 'Isaiah 59'))
        self.button('Open next week').click()
        self.assertEqual(self.page.locator('.wkch').evaluate_all('x=>x.map(b=>b.getAttribute("aria-label"))'), ['Isaiah 59', 'Isaiah 60', 'Isaiah 61'])

    def test_a_verse_marks_the_place_until_the_chapter_is_read(self):
        self.bible({0: [1, 2, 3]}, log={'2': at(d())})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-5', 'updatedAt': 5})
        self.reading()
        self.button('+ Stopped mid-chapter?').click()
        self.page.locator('#sm-v').fill('verse')
        self.button('Save my place').click()
        expect(self.page.locator('#sm-v')).to_be_visible()
        self.page.locator('#sm-v').fill('12')
        self.button('Save my place').click()
        self.title('Pick up in Genesis 4 at verse 12')
        expect(self.page.locator('.wkopen')).to_have_attribute('href', re.compile('bible=01004012$'))
        self.saved()
        self.reading()
        self.title('Pick up in Genesis 4 at verse 12')
        self.button('Genesis 4').click()
        self.title('Pick up at Genesis 5')
        self.saved()
        self.reading()
        self.title('Pick up at Genesis 5')

    def test_last_time_shows_a_recap_a_gem_and_a_new_thought(self):
        self.bible({0: [1, 2]}, log={'0': at(d()), '1': at(d(1))})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-5', 'updatedAt': 5})
        self.seed('days', d(1), {'date': d(1), 'bible': {'done': True, 'ref': 'Genesis 2', 'gems': 'A made-up gem', 'note': 'Stay'}, 'updatedAt': 5})
        self.page.reload(wait_until='networkidle')
        self.step('bible')
        card = self.page.locator('#lastTime .ltcard')
        expect(card).to_contain_text('Last time: Genesis 2Yesterday')
        expect(card).to_contain_text('forbids just one tree')
        expect(card).to_contain_text('A made-up gem')
        card.get_by_role('button', name='Read the rest').click()
        card.get_by_role('button', name='+ Add a thought').click()
        self.page.locator('#lt-today').fill('A thought from today')
        # typed, then straight to another screen
        self.week()
        self.stop('read')
        expect(self.page.locator('#lt-week')).to_have_value('A thought from today')
        self.saved()
        b = self.doc('days', d(1))['bible']
        self.assertEqual((b['thought'], b['gems'], b['note'], b['ref']), ('A thought from today', 'A made-up gem', 'Stay', 'Genesis 2'))
        self.button('Search everything').click()
        self.page.locator('.search-dialog input').fill('thought from today')
        expect(self.page.locator('.search-dialog .row')).to_have_count(1)
        self.page.locator('.search-dialog .row').click()
        expect(self.page.locator('#d-bible-thought')).to_have_value('A thought from today')

    def test_without_a_recap_your_own_notes_are_shown(self):
        self.bible({39: [1]}, log={str(MATTHEW): at(d(1))})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Matthew 1-3', 'updatedAt': 5})
        self.seed('days', d(1), {'date': d(1), 'bible': {'done': True, 'ref': 'Matthew 1', 'line': 'A made-up line'}, 'updatedAt': 5})
        self.reading()
        expect(self.page.locator('#wkPanel .ltcard')).to_contain_text('A made-up line')
        expect(self.page.locator('#wkPanel .ltrecap')).to_have_count(0)

    def test_every_recap_is_there_plain_and_short(self):
        r = self.page.evaluate('BIBLE_RECAPS')
        self.assertEqual(len(r['Genesis']['chapters']), 50)
        for text in r['Genesis']['chapters']:
            self.assertTrue(60 < len(text) < 360, text)
            self.assertNotRegex(text, '[“”"]|perhaps|maybe|probably')

    def test_family_worship_is_a_bonus_beside_the_path(self):
        fam = self.page.locator('#wkFam')
        for n, had in ((3, True), (2, False), (1, True)):
            self.seed('weeks', d(0, -n), {'start': d(0, -n), 'family': had, 'famTake': f'Note {n}' if had else '', 'updatedAt': 5})
        self.page.reload(wait_until='networkidle')
        self.week()
        self.assertEqual(self.page.locator('.wkstop').evaluate_all('x=>x.map(b=>b.dataset.stop)'), ['text', 'read', 'mw', 'min', 'we'])
        light = lambda: self.page.locator('#wkScene').get_attribute('style')
        before = light()
        fam.click()
        expect(self.page.locator('.wkkick').first).to_have_text('Bonus')
        self.assertNotIn('Still open', self.page.locator('#view-week').inner_text())
        self.button('We had it').click()
        expect(fam).to_have_class(re.compile('gold'))
        self.assertEqual(light(), before)
        self.button('See it in my garden').click()
        expect(self.page.locator('#gdPanel')).to_contain_text('3 of 3')
        self.button('Older').click()
        expect(self.page.locator('#gdPanel')).to_contain_text('Note 1')
        self.button('Older').click()
        expect(self.page.locator('#gdPanel')).to_contain_text('Note 3')
        # past weeks say nothing about it being open either
        self.button('← Week').click()
        self.button('Previous week').click()
        self.button('Previous week').click()
        fam.click()
        self.assertNotIn('Still open', self.page.locator('#view-week').inner_text())
        # the setting still hides it, and nothing is lost
        self.page.evaluate("localStorage.setItem('dsl.settings.v1',JSON.stringify({showFamily:false}))")
        self.page.reload(wait_until='networkidle')
        self.week()
        self.button('Previous week').click()
        self.button('Previous week').click()
        expect(fam).to_be_hidden()
        self.button('My garden →').click()
        expect(self.page.locator('#gdPanel')).not_to_contain_text('butterfl')
        self.assertEqual(self.doc('weeks', d(0, -3))['famTake'], 'Note 3')

    def test_a_backup_brings_back_the_start_the_verse_and_the_thought(self):
        self.bible({0: [1, 2]}, log={'0': at(d()), '1': at(d(1))}, start=GENESIS, startAt=at(d(), 1), stop={'g': 2, 'v': 9, 'at': 5})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-5', 'family': True, 'updatedAt': 5})
        self.seed('days', d(1), {'date': d(1), 'bible': {'done': True, 'ref': 'Genesis 2', 'thought': 'A kept thought'}, 'updatedAt': 5})
        self.reading()
        text = self.backup_text()
        self.page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('dsl.doc:')).forEach(k=>localStorage.removeItem(k))")
        self.page.reload(wait_until='networkidle')
        self.restore(text)
        self.reading()
        self.title('Pick up in Genesis 3 at verse 9')
        expect(self.page.locator('#lt-week')).to_have_value('A kept thought')
        b = self.doc('progress', 'bible')
        self.assertEqual((b['read'], b['start'], b['log']['1']), ({'0': [1, 2]}, 0, at(d(1))))

    def cloud(self, docs):
        self.page.evaluate("""d=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));localStorage.setItem('fake.srv',JSON.stringify(d));}""", {base.CLOUD + k: v for k, v in docs.items()})
        self.page.add_init_script(base.FAKE_SYNC)
        self.page.goto(base.URL)
        self.page.evaluate('FAKE.arrive()')
        self.week()
        self.stop('read')

    def test_ticks_from_two_devices_are_added_together(self):
        self.cloud({'progress/bible': {'read': {'0': [1, 2, 3]}, 'path': 'whole', 'updatedAt': 5}, f'weeks/{d()}': {'start': d(), 'myReading': 'Genesis 1-7', 'updatedAt': 5}})
        self.button('Genesis 4').click()
        # another device, which had not seen that tick, sends its own at the same moment
        self.page.wait_for_timeout(700)
        self.page.evaluate("""p=>{const s=FAKE.srv(),b=s[p];b.read['0']=[1,2,3,6];b.log=Object.assign({},b.log,{'5':Date.now()});FAKE.put(s);FAKE.fire();}""", base.CLOUD + 'progress/bible')
        self.page.wait_for_timeout(500)
        for ch in (1, 2, 3, 4, 6):
            expect(self.button(f'Genesis {ch}')).to_have_attribute('aria-pressed', 'true')
        # the next tick writes the whole list back, and unticking still works
        self.button('Genesis 5').click()
        self.button('Genesis 1').click()
        self.page.wait_for_timeout(1500)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [2, 3, 4, 5, 6]})

    def test_ticks_made_from_an_old_copy_never_take_chapters_away(self):
        self.cloud({'progress/bible': {'read': {'0': [1, 2, 3]}, 'path': 'whole', 'updatedAt': 5}, f'weeks/{d()}': {'start': d(), 'myReading': 'Genesis 1-7', 'updatedAt': 5}})
        self.page.wait_for_timeout(1500)
        # this device goes offline with Genesis 1-3; the other one, on the old version, reads on
        self.page.evaluate("p=>{FAKE.ready=false;const s=FAKE.srv();s[p]={read:{'0':[1,2,3,4,5,9]},path:'whole',updatedAt:9};FAKE.put(s);}", base.CLOUD + 'progress/bible')
        self.button('Genesis 6').click()
        self.button('Genesis 2').click()
        self.page.wait_for_timeout(1000)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(6500)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [1, 3, 4, 5, 6, 9]})
        for ch, on in ((2, 'false'), (4, 'true'), (6, 'true')):
            expect(self.button(f'Genesis {ch}')).to_have_attribute('aria-pressed', on)

    def test_a_setting_changed_before_sync_arrives_cannot_hide_the_history(self):
        self.page.evaluate("d=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));localStorage.setItem('fake.srv',JSON.stringify(d));}",
                           {base.CLOUD + 'progress/bible': {'read': {'0': list(range(1, 51)), '1': list(range(1, 11))}, 'path': 'whole', 'updatedAt': 5}})
        self.page.add_init_script(base.FAKE_SYNC)
        self.page.goto(base.URL)
        self.button('Settings').click()
        self.page.evaluate("document.getElementById('pref-memorial').click()")
        self.button('Today').click()
        self.step('bible')
        self.page.locator('#d-bible-ref').fill('Exodus 11')
        self.page.locator('#check-bible').click()
        self.page.wait_for_timeout(1000)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(2500)
        read = self.server('progress/bible')['read']
        self.assertEqual((len(read['0']), read['1'][:10]), (50, list(range(1, 11))))

    def test_one_tap_never_marks_a_pile_of_chapters(self):
        self.bible({})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-10', 'updatedAt': 5})
        self.page.clock.set_system_time(datetime.datetime.fromisoformat(d(6) + 'T10:00:00'))
        self.page.reload(wait_until='networkidle')
        self.step('bible')
        self.page.locator('#check-bible').click()
        expect(self.page.locator('#todayCh')).to_contain_text('Tap the chapters you read')
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {})
        # one tap for all of them, and it can be taken back
        self.button('I read Genesis 1-10').click()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': list(range(1, 11))})
        self.page.locator('#check-bible').click()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'].get('0', []), [])
        self.page.locator('#check-bible').click()
        # the chapters that are tapped are marked, and the day names them
        for ch in (1, 2):
            self.page.get_by_label(f'Genesis {ch}', exact=True).check()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': [1, 2]})
        self.assertEqual(self.doc('days', d(6))['bible']['ref'], 'Genesis 1-2')

    def test_a_forgotten_day_is_ticked_without_guessing(self):
        self.bible({0: [1, 2, 3]}, log={str(g): at(d(2)) for g in range(3)})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-14', 'updatedAt': 5})
        self.page.reload(wait_until='networkidle')
        self.button('Previous day').click()
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': [1, 2, 3]})
        self.assertTrue(self.doc('days', d(1))['bible']['done'])

    def test_starting_again_next_week_leaves_this_week_finished(self):
        self.bible({0: [1, 2, 3]}, log={str(g): at(d(1)) for g in range(3)})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-3', 'updatedAt': 5})
        self.reading()
        self.title('Genesis 1-3 is finished')
        self.button('Next week').click()
        self.stop('read')
        self.button('Change start').click()
        self.page.locator('.stopt').nth(1).click()
        self.button('Start here').click()
        self.button('Previous week').click()
        self.stop('read')
        self.title('Genesis 1-3 is finished')
        for ch in (1, 2, 3):
            expect(self.button(f'Genesis {ch}')).to_have_attribute('aria-pressed', 'true')

    def test_changing_the_start_keeps_typed_words_and_verses(self):
        self.bible({0: [1]}, log={'0': at(d())})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1:1-20; ask Ann', 'updatedAt': 5})
        self.reading()
        self.button('Change start').click()
        self.page.locator('.stopt', has_text='Matthew 1').click()
        self.button('Start here').click()
        self.saved()
        self.assertRegex(self.doc('weeks', d())['myReading'], r'^Genesis 1:1-20; Matthew 1-\d+; ask Ann$')

    def test_copying_this_device_into_the_account_adds_chapters(self):
        self.bible({39: [1]})
        self.cloud({'progress/bible': {'read': {'0': [1, 2, 3]}, 'path': 'whole', 'updatedAt': 5}})
        self.button('Settings').click()
        self.page.evaluate("document.querySelector('#s-copylocal').click()")
        self.page.wait_for_timeout(2000)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [1, 2, 3], '39': [1]})

    def offline(self, on):
        self.page.evaluate("on=>{Object.defineProperty(navigator,'onLine',{get:()=>!on,configurable:true});FAKE.ready=!on;if(!on){FAKE.fire();window.dispatchEvent(new Event('online'));}}", on)

    def test_reading_ticked_before_sync_arrives_is_counted_later(self):
        self.page.evaluate("d=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));localStorage.setItem('fake.srv',JSON.stringify(d));}",
                           {base.CLOUD + 'progress/bible': {'read': {'0': [1, 2, 3]}, 'path': 'whole', 'updatedAt': 5}})
        self.page.add_init_script(base.FAKE_SYNC)
        self.page.goto(base.URL)
        self.step('bible')
        self.page.locator('#d-bible-ref').fill('Exodus 1-2')
        self.page.locator('#check-bible').click()
        self.page.wait_for_timeout(1000)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(4000)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [1, 2, 3], '1': [1, 2]})

    def test_an_unsent_tick_does_not_lock_the_reading_when_reopened_offline(self):
        self.cloud({'progress/bible': {'read': {'0': [1, 2, 3]}, 'log': {'0': 1, '1': 1, '2': 1}, 'path': 'whole', 'updatedAt': 5},
                    f'weeks/{d()}': {'start': d(), 'myReading': 'Genesis 1-10', 'updatedAt': 5}})
        self.page.wait_for_timeout(500)
        # from here on the sync library only has the copy it kept on this device
        self.page.evaluate("localStorage.setItem('fake.cache',localStorage.getItem('fake.srv'))")
        self.offline(True)
        self.button('Genesis 4').click()
        self.page.wait_for_timeout(1000)
        self.page.add_init_script("if(localStorage.getItem('fake.cache')) Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})")
        self.page.reload()
        self.week()
        self.stop('read')
        expect(self.button('Genesis 4')).to_have_attribute('aria-pressed', 'true')
        self.button('Genesis 5').click()
        self.page.wait_for_timeout(1000)
        self.offline(False)
        self.page.wait_for_timeout(4000)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [1, 2, 3, 4, 5]})

    def test_an_untick_counts_even_when_another_clock_is_ahead(self):
        self.cloud({'progress/bible': {'read': {'0': [1, 2]}, 'log': {'0': at(d(1)), '1': at(d(2)) + 30 * 60000}, 'path': 'whole', 'updatedAt': 5}, f'weeks/{d()}': {'start': d(), 'myReading': 'Genesis 1-7', 'updatedAt': 5}})
        self.page.wait_for_timeout(500)
        self.button('Genesis 2').click()
        self.page.wait_for_timeout(2000)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [1]})

    def test_old_chapters_stay_out_of_a_new_read_through(self):
        out = self.page.evaluate("""()=>({
            fresh: DSL.rebase({coll:'progress',id:'bible',data:{log:{0:1,1:1}}},{read:{},log:{}}),
            same: DSL.rebase({coll:'progress',id:'bible',data:{log:{0:1,1:1}}},{read:{'0':[1]}})})""")
        self.assertEqual(out, {'fresh': {}, 'same': {'log': {'0': 1}}})

    def test_carrying_over_offline_keeps_a_plan_typed_elsewhere(self):
        k = d(7)
        self.cloud({'progress/bible': {'read': {'0': [1]}, 'path': 'whole', 'updatedAt': 5}, f'weeks/{d()}': {'start': d(), 'myReading': 'Genesis 1-3', 'updatedAt': 5}})
        self.page.wait_for_timeout(500)
        self.page.clock.set_system_time(datetime.datetime.fromisoformat(d(6) + 'T10:00:00'))
        self.offline(True)
        self.stop('read')
        self.button('Carry over').click()
        self.page.wait_for_timeout(1000)
        self.page.evaluate("([p,v])=>{const s=FAKE.srv();s[p]=v;FAKE.put(s);}", [f'{base.CLOUD}weeks/{k}', {'start': k, 'myReading': 'Exodus 1-5; call Sam', 'updatedAt': 9}])
        self.offline(False)
        self.page.wait_for_timeout(4000)
        w = self.server(f'weeks/{k}')
        self.assertEqual((w['carryW'], w['myReading']), ('Genesis 2-3', 'Exodus 1-5; call Sam'))

    def test_copying_this_device_never_replaces_a_note_in_the_account(self):
        self.seed('days', d(), {'date': d(), 'updatedAt': 9, 'bible': {'done': True, 'note': 'Phone note', 'gem': 'Phone gem'}})
        self.seed('days', d(1), {'date': d(1), 'updatedAt': 9, 'bible': {'done': True, 'note': 'Only on the phone'}})
        self.cloud({f'days/{d()}': {'date': d(), 'updatedAt': 5, 'bible': {'note': 'Account note'}}, 'progress/bible': {'read': {}, 'updatedAt': 5}})
        self.page.wait_for_timeout(500)
        self.button('Settings').click()
        self.page.evaluate("document.querySelector('#s-copylocal').click()")
        self.page.wait_for_timeout(3000)
        b = self.server(f'days/{d()}')['bible']
        self.assertEqual((b['note'], b['gem'], b['done']), ('Account note', 'Phone gem', True))
        self.assertEqual(self.server(f'days/{d(1)}')['bible']['note'], 'Only on the phone')

    def copy_local(self):
        self.page.evaluate("document.querySelector('#s-copylocal').click()")
        self.page.wait_for_timeout(2500)

    def test_copying_offline_or_twice_cannot_undo_anything(self):
        w = d(-7)
        self.bible({1: [1, 2, 3]})
        self.seed('weeks', w, {'start': w, 'updatedAt': 9, 'mwOff': True, 'mwNote': 'Phone note', 'weNote': '', 'weAttend': False})
        self.seed('ministry', d()[:7], {'updatedAt': 9, 'shared': True, 'studies': 2})
        self.cloud({'progress/bible': {'read': {'1': [1]}, 'log': {'19': 1, '51': -at(d(1))}, 'path': 'whole', 'updatedAt': 5},
                    f'ministry/{d()[:7]}': {'hours': 5, 'updatedAt': 5}})
        self.page.wait_for_timeout(500)
        self.button('Settings').click()
        self.offline(True)
        self.copy_local()
        expect(self.page.locator('#settings-dialog, body').first).to_contain_text('Connect to the internet first')
        # another device writes the same week in the moment before this one's copy goes out
        self.offline(False)
        self.page.evaluate("([p,v])=>{const s=FAKE.srv();s[p]=v;FAKE.put(s);document.querySelector('#s-copylocal').click();}",
                           [f'{base.CLOUD}weeks/{w}', {'start': w, 'updatedAt': 99, 'weNote': 'Laptop note', 'weAttend': True}])
        self.page.wait_for_timeout(2500)
        got = self.server(f'weeks/{w}')
        self.assertEqual((got['weNote'], got['weAttend'], got['mwNote']), ('Laptop note', True, 'Phone note'))
        got = self.server(f'ministry/{d()[:7]}')
        self.assertTrue(got['shared'])
        # Exodus 2 was unticked in the account later on, so it stays unticked
        self.assertEqual(self.server('progress/bible')['read'], {'1': [1, 3]})
        # a second time asks first
        self.copy_local()
        expect(self.page.locator('body')).to_contain_text('You already did this on')

    def test_a_meeting_in_the_account_is_not_hidden_by_no_meeting(self):
        self.seed('weeks', d(), {'start': d(), 'updatedAt': 9, 'mwOff': True})
        self.cloud({f'weeks/{d()}': {'start': d(), 'updatedAt': 5, 'mwAttend': True, 'mwNote': 'Here'}, 'progress/bible': {'read': {}, 'rounds': 1, 'updatedAt': 5}})
        self.page.wait_for_timeout(500)
        self.button('Settings').click()
        self.copy_local()
        self.assertFalse(self.server(f'weeks/{d()}').get('mwOff'))

    def test_a_tap_before_sync_counts_the_reading_already_written_for_the_day(self):
        self.page.evaluate("d=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));localStorage.setItem('fake.srv',JSON.stringify(d));}",
                           {base.CLOUD + 'progress/bible': {'read': {'0': [1]}, 'path': 'whole', 'updatedAt': 5}, f'{base.CLOUD}days/{d(2)}': {'date': d(2), 'bible': {'ref': 'Leviticus 1'}, 'updatedAt': 5}})
        self.page.add_init_script(base.FAKE_SYNC)
        self.page.goto(base.URL)
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.page.wait_for_timeout(1000)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(4000)
        self.assertEqual(self.server('progress/bible')['read'], {'0': [1], '2': [1]})

    def test_a_slip_on_today_marks_nothing_read(self):
        self.bible({0: [1]}, log={'0': at(d())})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-5', 'updatedAt': 5})
        self.page.reload(wait_until='networkidle')
        self.step('bible')
        self.page.locator('#check-bible').click()
        # it moves on to what is left; going back to Reading undoes it
        self.page.wait_for_timeout(700)
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': [1]})
        self.assertEqual((self.doc('days', DAY.isoformat()) or {}).get('bible', {}).get('ref', ''), '')


if __name__ == '__main__':
    unittest.main()
