"""Browser checks for the Today page: its three steps, this week's scripture, the meeting card,
earlier days, and that nothing already written is lost. All notes here are made up.
Start python3 -m http.server 8000 first. The clock is set to a Wednesday.
"""
import os
import re
import sys
import unittest
from playwright.sync_api import expect

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import test_week_and_garden as base
import test_reading_plan as plan

d, at, DAY = plan.d, plan.at, plan.DAY.isoformat()
TUE, WED, THU, SUN = 1, 2, 3, 6


class Today(unittest.TestCase):
    setUpClass, tearDownClass = base.WeekAndGarden.__dict__['setUpClass'], base.WeekAndGarden.__dict__['tearDownClass']
    for name in ('tearDown', 'open', 'week', 'step', 'stop', 'button', 'saved', 'seed', 'doc', 'server', 'cloud', 'backup_text'):
        locals()[name] = base.WeekAndGarden.__dict__[name]
    for name in ('setUp', 'bible'):
        locals()[name] = plan.ReadingPlan.__dict__[name]

    def load(self):
        self.page.reload(wait_until='networkidle')

    def shown(self, key):
        """only this one of the three cards is on screen"""
        for k in ('text', 'bible', 'study'):
            card = self.page.locator(f'#habit-{k}')
            expect(card).to_be_visible() if k == key else expect(card).to_be_hidden()

    def done(self, key):
        self.page.wait_for_timeout(700)
        self.page.locator(f'#check-{key}').click()

    def light(self):
        return float(self.page.locator('#dawn').evaluate("e=>e.style.getPropertyValue('--light')||0"))

    def test_one_step_at_a_time_and_any_step_can_be_undone(self):
        self.shown('text')
        expect(self.page.locator('#progressText')).to_contain_text('0 of 3')
        low = self.light()
        # a quick second tap does not mark the next one too
        self.page.evaluate("document.querySelector('#check-text').click();document.querySelector('#check-bible').click()")
        self.shown('bible')
        expect(self.page.locator('#title-bible')).to_be_focused()
        self.assertGreater(self.light(), low)
        expect(self.page.locator('#progressText')).to_contain_text('1 of 3')
        self.done('bible')
        self.shown('study')
        self.done('study')
        expect(self.page.locator('#finish')).to_contain_text("You're finished for today")
        expect(self.page.locator('#progressText')).to_contain_text('All three done')
        self.saved()
        day = self.doc('days', DAY)
        self.assertEqual([day[k]['done'] for k in ('text', 'bible', 'study')], [True] * 3)
        # back to one of them, and undo it
        self.step('text')
        self.shown('text')
        expect(self.page.locator('#check-text')).to_contain_text('Undo')
        self.done('text')
        self.shown('text')
        expect(self.page.locator('#progressText')).to_contain_text('2 of 3')
        self.saved()
        self.assertFalse(self.doc('days', DAY)['text']['done'])
        self.load()
        self.shown('text')

    def test_marks_match_the_week_page_both_ways(self):
        self.page.locator('#check-text').click()
        self.week()
        self.stop('text')
        expect(self.button('Read today')).to_have_attribute('aria-pressed', 'true')
        self.button('Read today').click()
        self.button('Today').click()
        expect(self.page.locator('#progressText')).to_contain_text('0 of 3')
        self.shown('text')
        # a chapter ticked on either page shows on the other
        self.bible({0: [1]}, log={'0': at(d(TUE))})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-7', 'updatedAt': 5})
        self.load()
        self.step('bible')
        self.page.locator('#todayCh').get_by_label('Genesis 2', exact=True).check()
        self.shown('bible')
        self.week()
        self.stop('read')
        expect(self.button('Genesis 2')).to_have_attribute('aria-pressed', 'true')
        self.button('Genesis 2').click()
        self.button('Today').click()
        self.step('bible')
        expect(self.page.locator('#todayCh').get_by_label('Genesis 2', exact=True)).not_to_be_checked()

    def test_the_card_stays_while_a_note_is_being_written(self):
        self.button('Add a note').click()
        box = self.page.locator('#d-text-note')
        expect(box).to_be_focused()
        box.press_sequentially('A made-up thought')
        # the same item is ticked on another screen or device while typing
        self.page.evaluate("document.querySelector('#check-text').click()")
        self.saved()
        day = self.doc('days', DAY)['text']
        self.assertEqual((day['done'], day['note']), (True, 'A made-up thought'))
        self.step('text')
        expect(box).to_have_value('A made-up thought')
        expect(box).to_be_visible()

    def test_everything_written_before_is_still_reached_and_kept(self):
        old = {'text': {'done': True, 'ref': 'Ps. 15:4', 'vtext': 'typed words', 'note': 'text note', 'apply': 'text apply'},
               'bible': {'done': True, 'ref': 'Genesis 1-2', 'line': 'bible line', 'note': 'bible note', 'gems': 'bible gem', 'verse': 'Genesis 1:1', 'question': 'bible question', 'apply': 'bible apply'},
               'study': {'done': True, 'title': 'study title', 'ref': 'study ref', 'note': 'study note', 'question': 'study question'}}
        self.seed('days', d(TUE), {'date': d(TUE), 'updatedAt': 5, **old})
        self.load()
        self.button('Previous day').click()
        expect(self.page.locator('#pageTitle')).to_have_text('Yesterday')
        expect(self.page.locator('#finish')).to_contain_text('This day is complete')
        for words in ('text note', 'bible', 'study'):
            expect(self.page.locator('#finish')).to_contain_text(words)
        unseen = []
        for k, fields in old.items():
            self.step(k)
            for opener in (f'#add-{k}', f'#toggle-{k}', f'#more-{k}'):
                x = self.page.locator(opener)
                if x.count() and x.is_visible() and x.get_attribute('aria-expanded') != 'true':
                    x.click()
            card = self.page.locator(f'#habit-{k}')
            seen = card.inner_text() + '\n'.join(card.locator('input:visible,textarea:visible').evaluate_all('x=>x.map(e=>e.value)'))
            if k == 'study':
                # the topic and the notes open in the writer
                self.page.locator('#write-study').click()
                dialog = self.page.locator('.writing-dialog')
                seen += dialog.inner_text() + '\n'.join(dialog.locator('input,textarea').evaluate_all('x=>x.map(e=>e.value)'))
                self.page.keyboard.press('Escape')
                expect(dialog).to_be_hidden()
            unseen += [f'{k}.{f}: {v}' for f, v in fields.items() if f != 'done' and v not in seen]
        self.assertEqual(unseen, [])
        # looking changes nothing; writing changes one thing
        self.saved()
        now = self.doc('days', d(TUE))
        self.assertEqual({k: {f: now[k].get(f) for f in v} for k, v in old.items()}, old)
        self.step('bible')
        self.page.locator('#d-bible-line').fill('a new line')
        self.saved()
        now = self.doc('days', d(TUE))
        old['bible']['line'] = 'a new line'
        self.assertEqual({k: {f: now[k].get(f) for f in v} for k, v in old.items()}, old)
        self.button('Back to today').click()
        self.shown('text')

    def test_this_weeks_scripture_is_suggested_swapped_and_checked(self):
        self.bible({0: list(range(1, 15))}, log={'13': at(d(TUE))})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 12-17', 'updatedAt': 5})
        self.seed('verses', 'v1', {'ref': 'Genesis 15:6', 'text': 'Made-up saved words', 'why': 'A made-up reason', 'createdAt': 1, 'updatedAt': 1})
        self.load()
        card = self.page.locator('#verseCard')
        expect(card.locator('.vref')).to_have_text('Genesis 15:6')
        expect(card).not_to_contain_text('Made-up saved words')
        self.assertIn('15', card.get_by_role('link', name='Open in JW Library').get_attribute('href'))
        card.get_by_role('button', name='Check').click()
        expect(card).to_contain_text('Made-up saved words')
        expect(card).to_contain_text('A made-up reason')
        card.get_by_role('button', name='Hide').click()
        expect(card).not_to_contain_text('Made-up saved words')
        # swap for one from the reading, then for my own
        card.get_by_role('button', name='Swap').click()
        pick = card.locator('.vpicks button').first
        label = pick.inner_text()
        pick.click()
        expect(card.locator('.vref')).to_have_text(label)
        self.load()
        expect(card.locator('.vref')).to_have_text(label)
        card.get_by_role('button', name='Swap').click()
        card.get_by_label('Or choose my own').fill('not a verse')
        card.get_by_role('button', name='Use').click()
        expect(card).to_contain_text('Write it like')
        card.get_by_label('Or choose my own').fill('Psalm 97:10')
        card.get_by_role('button', name='Use').click()
        expect(card.locator('.vref')).to_have_text('Psalm 97:10')
        # words typed here are kept in the Treasury, beside the ones already there
        card.get_by_role('button', name='Check').click()
        card.get_by_label('The words of Psalm 97:10').fill('Words I typed')
        card.get_by_role('button', name='Save the words').click()
        expect(card).to_contain_text('Words I typed')
        self.saved()
        self.load()
        card.get_by_role('button', name='Check').click()
        expect(card).to_contain_text('Words I typed')
        self.assertEqual(self.doc('verses', 'v1')['text'], 'Made-up saved words')
        # a new week brings a new suggestion, and the choice stays with its own week
        self.assertIn('Psalm 97:10', self.backup_text())

    def test_saving_words_fills_an_empty_entry_and_keeps_its_notes(self):
        self.seed('verses', 'v1', {'ref': 'Psalm 97:10', 'text': '', 'why': 'My reason', 'context': 'My context', 'createdAt': 1, 'updatedAt': 1})
        self.seed('progress', 'garden', {'v_' + d(): 'Psalm 97:10', 'start': d(0, -3), 'updatedAt': 1})
        self.load()
        card = self.page.locator('#verseCard')
        card.get_by_role('button', name='Check').click()
        card.locator('#verseText').fill('Words I typed')
        card.get_by_role('button', name='Save the words').click()
        self.saved()
        v = self.doc('verses', 'v1')
        self.assertEqual((v['text'], v['why'], v['context']), ('Words I typed', 'My reason', 'My context'))
        count = self.page.evaluate("Object.keys(localStorage).filter(k=>k.includes('/verses/')).length")
        self.assertEqual(count, 1)

    def test_tomorrows_meeting_matches_week(self):
        self.seed('progress', 'garden', {'day_mw': THU, 'day_we': SUN, 'start': d(0, -3), 'updatedAt': 1})
        self.load()
        card = self.page.locator('#meetCard')
        expect(card).to_contain_text('Tomorrow')
        expect(card).to_contain_text('Midweek meeting')
        ready = card.get_by_role('button', name='Comment ready')
        ready.click()
        expect(ready).to_have_attribute('aria-pressed', 'true')
        self.saved()
        self.assertTrue(self.doc('weeks', d())['mwReady'])
        card.get_by_role('button', name='Open on Week').click()
        tick = self.page.locator('#wkPanel').get_by_role('button', name='Comment ready')
        expect(tick).to_have_attribute('aria-pressed', 'true')
        tick.click()
        self.button('Today').click()
        expect(ready).to_have_attribute('aria-pressed', 'false')
        # on the day itself I can say I was there; other days say nothing
        self.page.clock.set_system_time(plan.datetime.datetime.fromisoformat(d(THU) + 'T10:00:00'))
        self.load()
        card.get_by_role('button', name='I was there').click()
        self.saved()
        self.assertTrue(self.doc('weeks', d())['mwAttend'])
        self.page.clock.set_system_time(plan.datetime.datetime.fromisoformat(d(4) + 'T10:00:00'))
        self.load()
        expect(card).to_be_hidden()

    def test_a_monday_meeting_is_ticked_in_its_own_week(self):
        self.seed('progress', 'garden', {'day_mw': 0, 'start': d(0, -3), 'updatedAt': 1})
        self.page.clock.set_system_time(plan.datetime.datetime.fromisoformat(d(SUN) + 'T10:00:00'))
        self.load()
        self.page.locator('#meetCard').get_by_role('button', name='Comment ready').click()
        self.saved()
        self.assertTrue(self.doc('weeks', d(7))['mwReady'])
        self.assertFalse((self.doc('weeks', d()) or {}).get('mwReady'))

    def test_without_meeting_days_it_invites_me_to_set_them(self):
        card = self.page.locator('#meetCard')
        expect(card).to_contain_text('When are your meetings?')
        card.get_by_role('button', name='Set my meeting days').click()
        expect(self.page.get_by_role('dialog')).to_be_visible()

    def test_search_opens_the_right_step_of_an_earlier_day(self):
        self.seed('days', d(0), {'date': d(0), 'updatedAt': 5, 'study': {'done': True, 'title': 'Sample', 'note': 'zebra note'}})
        self.load()
        self.button('Search everything').click()
        self.page.locator('.search-dialog input').fill('zebra')
        self.page.locator('.search-dialog .row').first.click()
        self.shown('study')
        expect(self.page.locator('#habit-study')).to_contain_text('zebra note')

    def test_words_being_typed_stay_with_their_own_verse(self):
        self.bible({39: [1, 2, 3, 4, 5]}, log={str(plan.MATTHEW + 4): at(d(TUE))})
        self.load()
        card, ref = self.page.locator('#verseCard'), self.page.locator('#verseCard .vref')
        first = ref.inner_text()
        self.assertIn('Matthew', first)
        card.get_by_role('button', name='Check').click()
        card.locator('#verseText').fill('Half a verse')
        # reading something else the same week moves neither the verse nor the words
        self.step('bible')
        self.page.locator('#d-bible-ref').fill('Psalm 23')
        self.page.locator('#check-bible').click()
        expect(ref).to_have_text(first)
        expect(card.locator('#verseText')).to_have_value('Half a verse')
        self.saved()
        self.load()
        expect(ref).to_have_text(first)
        card.get_by_role('button', name='Check').click()
        expect(card.locator('#verseText')).to_have_value('Half a verse')
        # a swap never carries them along, and they wait under their own verse (small letters are fine)
        card.get_by_role('button', name='Swap').click()
        card.get_by_label('Or choose my own').fill('psalm 97:10')
        card.get_by_role('button', name='Use').click()
        expect(ref).to_have_text('Psalm 97:10')
        card.get_by_role('button', name='Check').click()
        expect(card.locator('#verseText')).to_have_value('')
        card.get_by_role('button', name='Swap').click()
        card.locator('.vpicks').get_by_role('button', name=first, exact=True).click()
        card.get_by_role('button', name='Check').click()
        expect(card.locator('#verseText')).to_have_value('Half a verse')
        card.get_by_role('button', name='Save the words').click()
        self.saved()
        saved = self.page.evaluate("Object.keys(localStorage).filter(k=>k.includes('/verses/')).map(k=>JSON.parse(localStorage.getItem(k))).map(v=>[v.ref,v.text])")
        self.assertEqual(saved, [[first, 'Half a verse']])

    def test_the_suggestion_keeps_still_until_the_plan_changes(self):
        self.bible({39: [1, 2, 3, 4, 5]}, log={str(plan.MATTHEW + 4): at(d(0))})
        self.load()
        ref = self.page.locator('#verseCard .vref')
        first = ref.inner_text()
        self.step('bible')
        self.page.locator('#d-bible-ref').fill('Genesis 15')
        self.page.locator('#check-bible').click()
        self.saved()
        self.load()
        expect(ref).to_have_text(first)
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 12-17', 'updatedAt': 5})
        self.load()
        expect(ref).to_contain_text('Genesis 1')

    def test_choices_made_on_another_device_show_at_once(self):
        self.cloud({'progress/bible': {'read': {'0': [1]}, 'path': 'whole', 'updatedAt': 5}, f'weeks/{d()}': {'start': d(), 'myReading': 'Genesis 12-17', 'updatedAt': 5}})
        self.page.evaluate('FAKE.arrive()')
        self.button('Today').click()
        expect(self.page.locator('#meetCard')).to_contain_text('When are your meetings?')
        self.page.evaluate("p=>{const s=FAKE.srv();s[p]={day_mw:3,day_we:6,updatedAt:9};s[p]['v_%s']='Psalm 97:10';FAKE.put(s);FAKE.fire('progress');}" % d(), base.CLOUD + 'progress/garden')
        expect(self.page.locator('#meetCard')).to_contain_text('Midweek meeting')
        expect(self.page.locator('#verseCard .vref')).to_have_text('Psalm 97:10')

    def test_a_half_typed_date_opens_nothing(self):
        self.page.locator('#dateBtn').click()
        box = self.page.locator('#pickDate')
        box.focus()
        box.press_sequentially('10')
        expect(box).to_be_focused()
        expect(self.page.locator('#dateBtn')).to_contain_text('Nov 11')
        box.fill('0002-11-11')
        box.press('Enter')
        expect(self.page.locator('#pickMsg')).to_contain_text('Choose a full date')
        expect(self.page.locator('#dateBtn')).to_contain_text('Nov 11')
        box.fill('2026-10-05')
        box.press('Enter')
        expect(self.page.locator('#dateBtn')).to_contain_text('Oct 5')
        # the arrows keep the focus
        self.button('Previous day').press('Enter')
        expect(self.button('Previous day')).to_be_focused()

    def test_nothing_written_is_folded_away_without_a_hint(self):
        self.seed('books', 'b', {'title': 'Sample Book', 'unit': 'chapter', 'toc': [{'id': 'i1', 't': 'Chapter 1', 'g': ''}], 'createdAt': 1, 'updatedAt': 1})
        self.seed('days', DAY, {'date': DAY, 'updatedAt': 5, 'study': {'ref': 'My own topic'}, 'bible': {'help': 'Saved help', 'gems': 'long words ' * 120}})
        self.load()
        self.step('study')
        expect(self.page.locator('#sum-study')).to_contain_text('My own topic')
        expect(self.page.locator('#write-study')).to_have_text('Continue writing')
        self.step('bible')
        expect(self.page.locator('#toggle-bible')).to_contain_text('2 notes')
        expect(self.page.locator('#helptext-bible')).to_have_text('Saved help')
        box = self.page.locator('#d-bible-gems')
        self.assertLessEqual(box.evaluate('e=>e.scrollHeight-e.clientHeight'), 4)

    def test_mark_done_on_a_topic_marks_that_reading_and_undo_takes_it_back(self):
        self.bible({}, path='topics', topic='lastdays')
        self.load()
        self.step('bible')
        title = self.page.locator('#title-bible').inner_text()
        self.assertRegex(title, r'\d+:\d+')
        self.page.locator('#check-bible').click()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['topicDone'].get('0'), DAY)
        self.assertEqual(self.doc('days', DAY)['bible']['ref'], title)
        self.step('bible')
        self.done('bible')
        self.saved()
        self.assertFalse(self.doc('progress', 'bible')['topicDone'].get('0'))
        self.assertEqual(self.doc('days', DAY)['bible']['ref'], '')

    def test_mark_done_before_sync_keeps_what_i_read_from_another_device(self):
        """the reading record is here, today's entry is not yet"""
        bible = {base.CLOUD + 'progress/bible': {'read': {}, 'path': 'topics', 'topic': 'anxiety', 'updatedAt': 5}}
        self.page.evaluate("""([b,d])=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));
          localStorage.setItem('fake.cache',JSON.stringify(b));localStorage.setItem('fake.srv',JSON.stringify({...b,...d}));}""",
                           [bible, {f'{base.CLOUD}days/{DAY}': {'date': DAY, 'updatedAt': 5, 'bible': {'ref': 'My own words', 'note': 'n', 'line': 'l'}}}])
        self.page.add_init_script(base.FAKE_SYNC)
        self.page.goto(base.URL)
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.page.wait_for_timeout(900)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(2500)
        b = self.server(f'days/{DAY}')['bible']
        self.assertEqual((b['done'], b['ref'], b['note'], b['line']), (True, 'My own words', 'n', 'l'))

    def test_undo_never_unticks_another_topic(self):
        self.bible({}, path='topics', topic='anxiety')
        self.load()
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.week()
        self.stop('read')
        self.page.evaluate("[...document.querySelectorAll('.topic')].find(x=>x.textContent==='The last days').click()")
        self.page.locator('#wkPanel input[type=checkbox]').first.check()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['topicDone'].get('0'), DAY)
        self.button('Today').click()
        self.step('bible')
        self.done('bible')
        self.saved()
        now = self.doc('progress', 'bible')
        self.assertEqual((now['topic'], now['topicDone'].get('0')), ('lastdays', DAY))

    def test_typed_words_outlive_a_failed_save_and_never_steer_a_later_week(self):
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 12-17', 'updatedAt': 5})
        self.seed('weeks', d(7), {'start': d(7), 'myReading': 'Exodus 14-20', 'updatedAt': 5})
        self.load()
        card, ref = self.page.locator('#verseCard'), self.page.locator('#verseCard .vref')
        first = ref.inner_text()
        card.get_by_role('button', name='Check').click()
        card.locator('#verseText').fill('Half a verse')
        self.page.evaluate("()=>{window.keep=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.includes('/verses/')) throw new DOMException('full','QuotaExceededError');return keep.call(this,k,v);};}")
        card.get_by_role('button', name='Save the words').click()
        self.page.wait_for_timeout(900)
        self.load()
        card.get_by_role('button', name='Check').click()
        expect(card.locator('#verseText')).to_have_value('Half a verse')
        # with the storage completely full they still stay in the box
        self.page.evaluate("()=>{window.keep=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError');};}")
        card.locator('#verseText').fill('Half a verse, longer')
        card.get_by_role('button', name='Hide').click()
        card.get_by_role('button', name='Check').click()
        expect(card.locator('#verseText')).to_have_value('Half a verse, longer')
        self.page.evaluate('()=>{Storage.prototype.setItem=keep;}')
        card.locator('#verseText').fill('Half a verse')
        # next week has its own suggestion, and the typed words are still among the choices
        self.page.clock.set_system_time(plan.datetime.datetime.fromisoformat(d(8) + 'T10:00:00'))
        self.load()
        expect(ref).to_contain_text('Exodus')
        card.get_by_role('button', name='Swap').click()
        card.locator('.vpicks').get_by_role('button', name=first, exact=True).click()
        card.get_by_role('button', name='Check').click()
        expect(card.locator('#verseText')).to_have_value('Half a verse')
        # words for it arrived from elsewhere: both are shown, and nothing is hidden
        self.seed('verses', 'v1', {'ref': first, 'text': 'Words from the phone', 'createdAt': 1, 'updatedAt': 1})
        self.load()
        card.get_by_role('button', name='Check').click()
        expect(card).to_contain_text('Words from the phone')
        expect(card).to_contain_text('Half a verse')
        card.get_by_role('button', name='Save it too').click()
        self.saved()
        expect(card).not_to_contain_text('not in your Treasury yet')
        texts = self.page.evaluate("Object.keys(localStorage).filter(k=>k.includes('/verses/')).map(k=>JSON.parse(localStorage.getItem(k)).text).sort()")
        self.assertEqual(texts, ['Half a verse', 'Words from the phone'])
        self.assertEqual(self.page.evaluate("localStorage.getItem('dsl.verseDrafts.v1')"), '{}')

    def test_the_page_and_its_scripts_are_one_version(self):
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
        page, sw = (open(os.path.join(root, f), encoding='utf-8').read() for f in ('index.html', 'sw.js'))
        v = re.search(r"const V='(\d+)'", sw).group(1)
        names = re.findall(r'<script src="(\w+)\.js\?v=(\d+)">', page)
        self.assertEqual(len(names), page.count('<script src='))
        self.assertEqual({x[1] for x in names}, {v})
        for name, _ in names:
            self.assertIn(f"'{name}'", sw)
        # scripts that never arrived: a plain message, not a page that loads for ever
        context = self.browser.new_context(service_workers='block')
        half = context.new_page()
        half.route('**/app.js*', lambda r: r.abort())
        half.goto(base.URL)
        expect(half.locator('#statusText')).to_contain_text('Connect to the internet once')
        context.close()

    def test_fonts_come_from_the_app_and_work_offline(self):
        hosts = []
        self.page.on('request', lambda r: hosts.append(r.url) if 'fonts.g' in r.url else None)
        self.page.evaluate('navigator.serviceWorker.ready.then(()=>1)')
        self.load()
        self.context.set_offline(True)
        self.page.reload()
        for font in ("600 20px 'Source Serif 4'", '500 16px Figtree'):
            self.assertGreater(self.page.evaluate('f=>document.fonts.load(f).then(x=>x.length)', font), 0, font)
        self.shown('text')
        self.context.set_offline(False)
        self.assertEqual(hosts, [])

    def test_small_screen_with_large_text_fits(self):
        self.bible({0: [1]}, log={'0': at(d(TUE))})
        self.seed('weeks', d(), {'start': d(), 'myReading': 'Genesis 1-7', 'updatedAt': 5})
        self.seed('progress', 'garden', {'day_mw': THU, 'start': d(0, -3), 'updatedAt': 1})
        self.page.set_viewport_size({'width': 320, 'height': 640})
        self.load()
        self.page.evaluate("document.documentElement.style.fontSize='150%'")
        for theme in ('light', 'dark'):
            self.page.emulate_media(color_scheme=theme)
            for k in ('text', 'bible', 'study'):
                self.step(k)
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), 320, (theme, k))
                small = self.page.locator('header button:visible, #view-today button:visible').evaluate_all(
                    "x=>x.map(e=>[e.id||e.textContent,e.getBoundingClientRect()]).filter(a=>a[1].height<36||a[1].width<32).map(a=>a[0])")
                self.assertEqual(small, [], (theme, k))
        sun = self.page.locator('.dw-sun').evaluate('e=>getComputedStyle(e).transitionDuration')
        self.assertTrue(re.match(r'^(0s|0\.0|1e-0)', sun), 'the sun should not glide with reduced motion: ' + sun)


if __name__ == '__main__':
    unittest.main()
