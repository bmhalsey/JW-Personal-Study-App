"""Browser checks for the sunrise path on Week and for the garden.
Start python3 -m http.server 8000 first. All notes here are made up.
"""
import json
import os
import re
import unittest
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('STUDY_TEST_URL', 'http://127.0.0.1:8000')
ROOT = 'dsl.doc:data/users/local/tracker/'
# every box Week had before the path, with something written in it
OLD = {p: f'old {p} words' for p in ('mwGem', 'cbs', 'cbsComment', 'lacNote', 'wtArticle', 'wtComments', 'wtTake', 'famTopic', 'famNext', 'story', 'people',
                                    'connection', 'keyRef', 'keyWhy', 'qResearched', 'reading', 'mwPoint', 'mwPartner', 'mwPlan', 'talkTitle', 'talkSpeaker', 'talkPoints', 'reviewAns')}
OLD_PATH = {'famTake': 'old famTake words', 'jehovah': 'old jehovah words', 'application': 'old application words'}
OLD_TICKS = {p: True for p in ('mwHasPart', 'mwPracticed', 'wtMarked', 'g0', 'g1', 'g2', 'g3', 'mwPrep', 'mwAttend', 'wtPrep', 'weAttend', 'family', 'ministry')}

# A stand-in for the sync service, so the real adapters.js can be checked with slow and broken
# connections. What the "server" holds is in localStorage under fake.srv.
FAKE_SYNC = """(()=>{
 if(!localStorage.getItem('fake.srv')) return;
 const srv=()=>JSON.parse(localStorage.getItem('fake.srv')),put=s=>localStorage.setItem('fake.srv',JSON.stringify(s));
 const isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const deep=(a,b)=>{const o={...a};Object.keys(b).forEach(k=>{o[k]=isO(b[k])&&isO(o[k])?deep(o[k],b[k]):b[k];});return o;};
 const subs=new Set(),local=[],F=window.FAKE={ready:false,srv,put,fire:only=>subs.forEach(s=>{if(!only||s.path.endsWith('/'+only)) s();}),arrive:()=>{F.ready=true;F.fire();}};
 const view=()=>{const v=F.ready?srv():JSON.parse(localStorage.getItem('fake.cache')||'{}');local.forEach(w=>{v[w.p]=w.merge?deep(v[w.p]||{},w.data):w.data;});return v;};
 const query=path=>({limit:()=>query(path),where:()=>query(path),orderBy:()=>query(path),get:async()=>({docs:[],empty:true,forEach(){}}),onSnapshot(a,b){
  const next=typeof a==='function'?a:b,run=()=>{const v=view(),docs=Object.keys(v).filter(k=>k.startsWith(path+'/')&&!k.slice(path.length+1).includes('/')).map(k=>({id:k.slice(path.length+1),data:()=>JSON.parse(JSON.stringify(v[k]))}));
   next({docs,empty:!docs.length,forEach:f=>docs.forEach(f),metadata:{fromCache:!F.ready},docChanges:()=>[]});};
  run.path=path;subs.add(run);if(F.ready||local.length||localStorage.getItem('fake.cache')) setTimeout(run,0);return()=>subs.delete(run);}});
 const coll=path=>({...query(path),doc:id=>doc(path+'/'+(id||Math.random().toString(36).slice(2)))});
 const doc=p=>({id:p.split('/').pop(),collection:n=>coll(p+'/'+n),get:async o=>{if(!o) return {exists:false,data:()=>undefined};if(!F.ready) throw Object.assign(new Error('offline'),{code:'unavailable'});const v=srv()[p];return {exists:!!v,data:()=>v};},onSnapshot(a,b){setTimeout(()=>(typeof a==='function'?a:b)({exists:false,data:()=>undefined,metadata:{}}),0);return()=>{};},
  update:async()=>{},delete:async()=>{},set:(data,o)=>{const w={p,data:JSON.parse(JSON.stringify(data)),merge:!!(o&&o.merge)};local.push(w);setTimeout(()=>F.fire(),0);
   return new Promise(res=>{const t=()=>{if(!F.ready) return setTimeout(t,50);const s=srv();s[p]=w.merge?deep(s[p]||{},w.data):w.data;put(s);local.splice(local.indexOf(w),1);F.fire();res();};setTimeout(t,30);});}});
 const fs={enablePersistence:async()=>{},doc,collection:coll,collectionGroup:()=>query('none'),batch:()=>({set(){},delete(){},update(){},commit:async()=>{}})},firestore=()=>fs;
 firestore.FieldValue={serverTimestamp:()=>0,delete:()=>null,arrayUnion:()=>[],arrayRemove:()=>[],increment:()=>0};
 const user={uid:'u1',email:'sample@example.com',getIdToken:async()=>'x'};
 window.firebase={apps:[1],initializeApp(){},auth:()=>({currentUser:user,onAuthStateChanged:f=>{setTimeout(()=>f(user),0);return()=>{};},signOut:async()=>{}}),firestore,messaging:null};
})();"""
CLOUD = 'users/u1/app/tracker/'

class WeekAndGarden(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p = sync_playwright().start()
        cls.browser = cls.p.chromium.launch(executable_path=os.environ.get('STUDY_TEST_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.p.stop()

    def setUp(self):
        self.context = self.browser.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True, reduced_motion='reduce')
        self.page = self.context.new_page()
        self.page.set_default_timeout(8000)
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

    def week(self):
        self.page.locator('[data-tab="week"]').click()

    def step(self, key):
        """picks one of Today's three: text, bible or study"""
        self.page.locator(f'#habitTabs [data-k="{key}"]').click()

    def stop(self, key):
        self.page.locator('#wkFam' if key == 'fam' else f'[data-stop="{key}"]').click()

    def button(self, name, exact=True):
        return self.page.get_by_role('button', name=name, exact=exact)

    def plan(self, text):
        """types this week's reading in the plan"""
        fold = self.page.locator('#planFold')
        if fold.get_attribute('open') is None:
            fold.locator('> summary').click()
        self.page.locator('#myReading').fill(text)
        self.page.locator('#myReading').blur()

    def unfold(self):
        shut = self.page.locator('#weekForm .wcard-toggle[aria-expanded="false"]:visible')
        while shut.count():
            shut.first.click()

    def saved(self):
        self.page.wait_for_timeout(900)
        expect(self.page.locator('#statusText')).to_have_text('Saved on this device')

    def seed(self, coll, id, data):
        self.page.evaluate('([k,v])=>localStorage.setItem(k,JSON.stringify(v))', [f'{ROOT}{coll}/{id}', data])

    def doc(self, coll, id):
        return json.loads(self.page.evaluate('k=>localStorage.getItem(k)', f'{ROOT}{coll}/{id}') or 'null')

    def monday(self, back=0, plus=0):
        return self.page.evaluate('''([n,i])=>{const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7-7*n+i);return d.toLocaleDateString('en-CA');}''', [back, plus])

    def good_week(self, back, reading, gem=''):
        """a past week with everything a garden week needs"""
        self.seed('weeks', self.monday(back), {'start': self.monday(back), 'myReading': reading, 'mwPrep': True, 'wtPrep': True, 'updatedAt': 1000})
        for i in range(5):
            self.seed('days', self.monday(back, i), {'date': self.monday(back, i), 'text': {'done': True}, 'bible': {'done': True, 'gems': gem if i == 1 else ''}, 'updatedAt': 1000})

    def slow(self, coll, ms=1500):
        # the first answer for one collection arrives late, as it can when syncing
        self.page.add_init_script('''window.addEventListener('DOMContentLoaded',()=>{});
          let dsl;Object.defineProperty(window,'DSL',{configurable:true,get:()=>dsl,set:v=>{dsl=v;const c=v.connect;
          v.connect=async()=>{const r=await c();const root=r.root;return {...r,root:{collection:n=>{const x=root.collection(n);
            if(n!=='%s') return x;
            return {doc:id=>x.doc(id),orderBy:(f,d)=>{const q=x.orderBy(f,d);const late=s=>fn=>s(v=>setTimeout(()=>fn(v),%d));
              return {onSnapshot:late(q.onSnapshot),limit:k=>({onSnapshot:late(q.limit(k).onSnapshot)})};}};}}};};}});''' % (coll, ms))

    def test_steps_save_and_reach_month_progress_and_report(self):
        self.week()
        self.stop('mw')
        for name in ('Studied', 'Comment ready', 'I was there'):
            self.button(name).click()
            expect(self.button(name)).to_have_attribute('aria-pressed', 'true')
        expect(self.page.locator('[data-stop="mw"]')).to_have_class(re.compile('done'))
        self.button('+ Add a note').click()
        self.page.locator('#wkp-mwNote').fill('A point about patience')
        self.stop('fam')
        self.button('We had it').click()
        self.button('+ Something I want to remember').click()
        self.page.locator('#wkp-famTake').fill('We laughed a lot')
        self.stop('min')
        self.button('I shared').click()
        self.saved()
        self.page.reload(wait_until='networkidle')
        w = self.doc('weeks', self.monday())
        self.assertEqual([w[p] for p in ('mwPrep', 'mwReady', 'mwAttend', 'family', 'ministry')], [True] * 5)
        self.assertEqual((w['mwNote'], w['famTake']), ('A point about patience', 'We laughed a lot'))
        month = self.page.evaluate("new Date().toLocaleDateString('en-CA').slice(0,7)")
        self.assertTrue(self.doc('ministry', month)['shared'])
        self.week()
        self.stop('mw')
        expect(self.page.locator('#wkp-mwNote')).to_have_value('A point about patience')
        self.button('Month').click()
        expect(self.page.locator('.mweek.now')).to_contain_text('✓Midweek')
        self.button('Progress').click()
        expect(self.page.get_by_role('button', name=re.compile('Meetings attended'))).to_contain_text('1 of 1')

    def test_every_box_from_the_old_page_is_still_there_and_searchable(self):
        k = self.monday(1)
        self.seed('weeks', k, {'start': k, 'updatedAt': 1000, **OLD, **OLD_PATH, **OLD_TICKS})
        self.page.reload(wait_until='networkidle')
        self.week()
        self.button('Previous week').click()
        self.page.locator('#weekMore > summary').click()
        expect(self.page.locator('#weekMoreSum')).to_contain_text('notes here')
        self.unfold()
        for p, text in OLD.items():
            expect(self.page.locator(f'#df-week-{p}')).to_be_visible()
            expect(self.page.locator(f'#df-week-{p}')).to_have_value(text)
        for p in ('g0', 'g3', 'wtMarked'):
            expect(self.page.locator(f'#df-week-{p}')).to_be_checked()
        self.stop('fam')
        expect(self.page.locator('#wkp-famTake')).to_have_value('old famTake words')
        self.button('Look back').click()
        self.button('Back').or_(self.page.locator('#wkp-lookNext')).first.wait_for()
        # ticking one thing leaves every word alone
        self.stop('we')
        self.button('Comment ready').click()
        self.saved()
        w = self.doc('weeks', k)
        self.assertTrue(w['weReady'])
        self.assertEqual({p: w[p] for p in {**OLD, **OLD_PATH, **OLD_TICKS}}, {**OLD, **OLD_PATH, **OLD_TICKS})
        # search finds an old box and opens the place it is in
        self.button('Search everything').click()
        self.page.get_by_role('searchbox', name='Search everything').fill('old story words')
        self.page.locator('.search-dialog .row').first.click()
        expect(self.page.locator('#weekMore')).to_have_attribute('open', '')
        # a week without old notes does not show the old boxes
        self.button('Next week').click()
        expect(self.page.locator('#df-week-g-old')).to_be_hidden()

    def test_writing_here_keeps_what_another_device_wrote(self):
        self.week()
        self.stop('fam')
        self.button('+ Something I want to remember').click()
        self.page.locator('#wkp-famTake').fill('Written here')
        k = self.monday()
        # the other device's notes land while this one is still typing
        self.page.evaluate('''([k,v])=>{localStorage.setItem(k,v);window.dispatchEvent(new StorageEvent('storage',{key:k}));}''',
                           [f'{ROOT}weeks/{k}', json.dumps({'start': k, 'updatedAt': 1, 'story': 'From the other device', 'mwPrep': True})])
        expect(self.page.locator('#wkp-famTake')).to_have_value('Written here')
        self.page.locator('#wkp-famTake').press_sequentially('!')
        self.saved()
        w = self.doc('weeks', k)
        self.assertEqual((w['famTake'], w['story'], w['mwPrep']), ('Written here!', 'From the other device', True))
        self.stop('mw')
        expect(self.button('Studied')).to_have_attribute('aria-pressed', 'true')

    def test_writing_before_the_saved_week_arrives_keeps_it(self):
        k = self.monday()
        self.seed('weeks', k, {'start': k, 'updatedAt': 1000, 'story': 'Precious', 'famTake': 'Also precious', 'mwHasPart': True})
        self.slow('weeks', 2500)
        self.page.goto(URL)
        self.week()
        self.stop('mw')
        self.button('Studied').click()
        self.button('+ Add a note').click()
        self.page.locator('#wkp-mwNote').fill('Early words')
        self.page.wait_for_timeout(3200)
        expect(self.page.locator('#wkp-mwNote')).to_have_value('Early words')
        w = self.doc('weeks', k)
        self.assertEqual((w['story'], w['famTake'], w['mwHasPart'], w['mwPrep'], w['mwNote']), ('Precious', 'Also precious', True, True, 'Early words'))
        self.stop('fam')
        expect(self.page.locator('#wkp-famTake')).to_have_value('Also precious')

    def test_a_tap_before_the_read_through_arrives_cannot_blank_it(self):
        k = self.monday()
        self.seed('weeks', k, {'start': k, 'myReading': 'Genesis 1-2', 'updatedAt': 1000})
        self.seed('progress', 'bible', {'read': {'0': [1], '39': [5, 6, 7]}, 'path': 'whole', 'updatedAt': 1000})
        self.slow('progress', 2500)
        self.page.goto(URL)
        self.week()
        self.stop('read')
        expect(self.page.locator('#wkPanel')).to_contain_text('Loading your reading…')
        expect(self.page.locator('.wkch')).to_have_count(0)
        self.button('Today').click()
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.week()
        self.page.wait_for_timeout(3000)
        # nothing is lost, and the early tap is counted once the reading is here
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': [1, 2], '39': [5, 6, 7]})
        self.stop('read')
        self.button('Genesis 2').click()
        self.saved()
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': [1], '39': [5, 6, 7]})

    def test_daily_text_dots_keep_that_days_notes(self):
        today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")
        past = self.monday(1, 2)
        for d in (today, past):
            self.seed('days', d, {'date': d, 'updatedAt': 1000, 'text': {'done': False, 'line': 'My own line'}, 'bible': {'done': False, 'note': 'Bible words'}, 'study': {'note': 'Study words'}})
        self.page.reload(wait_until='networkidle')
        self.week()
        self.stop('text')
        self.button("I read today's text").click()
        expect(self.button('Read today')).to_be_visible()
        self.button('Previous week').click()
        self.stop('text')
        self.button('Wednesday').click()
        self.saved()
        for d in (today, past):
            v = self.doc('days', d)
            self.assertEqual((v['text']['done'], v['text']['line'], v['bible']['note'], v['study']['note']), (True, 'My own line', 'Bible words', 'Study words'))

    def test_chapters_tick_from_week_and_count_for_today(self):
        self.week()
        self.stop('read')
        self.plan('Genesis 1-5')
        expect(self.page.locator('.wktitle')).to_have_text('Begin at Genesis 1')
        expect(self.page.locator('.wkopen')).to_have_attribute('href', re.compile(r'^jwlibrary:///finder.*bible=01001001$'))
        self.button('Genesis 1').click()
        self.button('Genesis 2').click()
        expect(self.button('Genesis 2')).to_have_attribute('aria-pressed', 'true')
        expect(self.page.locator('.wktitle')).to_have_text('Pick up at Genesis 3')
        expect(self.page.locator('.wkfrom')).to_have_text('You left off after Genesis 2')
        expect(self.page.locator('.wkopen')).to_contain_text('Genesis 3')
        self.button('Genesis 2').click()
        self.saved()
        today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")
        d = self.doc('days', today)
        self.assertEqual((d['bible']['done'], d['bible']['ref']), (True, 'Genesis 1'))
        self.assertEqual(self.doc('progress', 'bible')['read'], {'0': [1]})

    def test_four_good_weeks_grow_a_tree_that_never_goes_away(self):
        self.seed('progress', 'bible', {'read': {'0': list(range(1, 21)), '1': [1, 2]}, 'path': 'whole', 'updatedAt': 1000})
        for n, (back, reading) in enumerate([(9, 'Genesis 1-5'), (7, 'Genesis 6-10'), (4, 'Genesis 11-20'), (2, 'Exodus 1-2')]):
            self.good_week(back, reading, 'A gem worth keeping' if n == 2 else '')
        # a week that missed one thing simply is not counted
        self.good_week(1, 'Exodus 3-4')
        self.page.reload(wait_until='networkidle')
        self.week()
        self.button('My garden →').click()
        expect(self.page.locator('#gdPanel')).to_contain_text('Your Genesis tree has grown')
        self.button('Visit my tree').click()
        expect(self.page.locator('#gdPanel .wktitle')).to_have_text('Genesis tree')
        self.button('Pick a fruit').click()
        expect(self.page.locator('#gdPanel .wkgemtext')).to_have_text('A gem worth keeping')
        self.saved()
        g = self.doc('progress', 'garden')
        self.assertEqual(sorted(k for k in g if k.startswith('w_')), sorted('w_' + self.monday(b) for b in (9, 7, 4, 2)))
        # starting the Bible again, or changing an old week, takes nothing away
        self.seed('progress', 'bible', {'read': {}, 'rounds': 1, 'path': 'whole', 'updatedAt': 2000})
        self.page.reload(wait_until='networkidle')
        self.button('Progress').click()
        expect(self.page.get_by_role('button', name=re.compile('My garden'))).to_contain_text('4 weeks in flower · 1 tree')

    def test_this_week_comes_into_flower_by_the_users_rule(self):
        sunday = self.page.evaluate('(new Date().getDay()+6)%7') >= 4
        if not sunday:
            self.page.clock.install(time=self.page.evaluate('''()=>{const d=new Date();d.setDate(d.getDate()+(6-(d.getDay()+6)%7));d.setHours(12);return d.getTime();}'''))
            self.open()
        k = self.monday()
        for i in range(4):
            self.seed('days', self.monday(0, i), {'date': self.monday(0, i), 'text': {'done': True}, 'updatedAt': 1000})
        self.seed('progress', 'bible', {'read': {'0': [1, 2]}, 'path': 'whole', 'updatedAt': 1000})
        self.seed('weeks', k, {'start': k, 'myReading': 'Genesis 1-2', 'mwPrep': True, 'wtPrep': True, 'updatedAt': 1000})
        self.page.reload(wait_until='networkidle')
        self.week()
        self.stop('text')
        expect(self.page.locator('.wkbloom')).to_have_count(0)
        self.page.locator('.wkday[aria-pressed="false"]:enabled').first.click()
        expect(self.page.locator('.wkbloom')).to_be_visible()

    def test_days_order_the_path_and_travel_in_a_backup(self):
        self.week()
        self.button('Choose my days').click()
        for stop, day in (('Ministry', 'Tuesday'), ('Midweek meeting', 'Wednesday'), ('Weekend meeting', 'Saturday')):
            self.page.get_by_role('group', name=stop + ' day').get_by_role('button', name=day).click()
        self.button('Done').click()
        order = lambda: self.page.locator('.wkstop').evaluate_all('x=>x.map(b=>b.dataset.stop)')
        self.assertEqual(order(), ['text', 'read', 'min', 'mw', 'we'])
        self.saved()
        self.button('Settings').click()
        self.page.get_by_text('Restore a backup', exact=True).click()
        with self.page.expect_download() as dl:
            self.page.get_by_role('button', name=re.compile('^Download')).first.click()
        docs = {x['coll'] + '/' + x['id']: x['data'] for x in json.load(open(dl.value.path()))['docs']}
        self.assertEqual(docs['progress/garden']['day_mw'], 2)
        self.page.reload(wait_until='networkidle')
        self.week()
        self.assertEqual(order(), ['text', 'read', 'min', 'mw', 'we'])

    def test_look_back_asks_one_question_at_a_time_and_carries_on(self):
        k = self.monday(1)
        self.seed('weeks', k, {'start': k, 'application': 'Listen before answering', 'lookNext': 'Who was Melchizedek?', 'updatedAt': 1000})
        self.page.reload(wait_until='networkidle')
        self.week()
        expect(self.page.locator('.wkgemtext')).to_have_text('Listen before answering')
        self.button('Another (1 of 2)').click()
        self.button('Add to my Questions').click()
        expect(self.page.get_by_text('In your Questions')).to_be_visible()
        self.button('Look back').click()
        for prop, text in (('jehovah', 'He is patient'), ('application', 'Be patient too'), ('lookNext', 'The word for patience')):
            expect(self.page.locator('#wkPanel textarea')).to_have_count(1)
            self.page.locator('#wkp-' + prop).fill(text)
            (self.button('Next question') if prop != 'lookNext' else self.button('Done')).click()
        expect(self.page.locator('#gardenView')).to_be_visible()
        w = self.doc('weeks', self.monday())
        self.assertEqual((w['jehovah'], w['application'], w['lookNext']), ('He is patient', 'Be patient too', 'The word for patience'))

    def cloud(self, docs):
        """signed in, with docs on the server and nothing on this device yet"""
        self.page.evaluate("""d=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));localStorage.setItem('fake.srv',JSON.stringify(d));}""", {CLOUD + k: v for k, v in docs.items()})
        self.page.add_init_script(FAKE_SYNC)
        self.page.goto(URL)
        self.week()

    def server(self, id):
        return self.page.evaluate('k=>FAKE.srv()[k]', CLOUD + id)

    def test_ticks_before_sync_arrives_never_blank_the_server(self):
        today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")
        mon = self.monday(1)
        day = lambda d: {'date': d, 'updatedAt': 5, 'text': {'done': False, 'note': 'Precious', 'vtext': 'My own words'}, 'bible': {'note': 'Bible note', 'ref': 'My own title'}}
        self.cloud({f'days/{today}': day(today), f'days/{mon}': day(mon), 'progress/bible': {'read': {str(i): [1, 2] for i in range(30)}, 'rounds': 2, 'path': 'whole', 'updatedAt': 5}})
        self.stop('text')
        self.button("I read today's text").click()
        # the garden's record shares a collection with the read-through
        self.button('Choose my days').click()
        self.page.get_by_role('group', name='Midweek meeting day').get_by_role('button', name='Thursday').click()
        self.button('Done').click()
        self.stop('read')
        # no place to pick up is guessed, and nothing can be ticked, before the saved reading is here
        expect(self.page.locator('.wkhint').first).to_have_text('Loading your reading…')
        expect(self.page.locator('.wkch')).to_have_count(0)
        self.button('Previous week').click()
        self.stop('text')
        self.button('Monday').click()
        self.page.wait_for_timeout(1000)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(1500)
        b = self.server('progress/bible')
        self.assertEqual((len(b['read']), b['rounds']), (30, 2))
        for d in (today, mon):
            v = self.server(f'days/{d}')
            self.assertEqual((v['text']['done'], v['text']['note'], v['text']['vtext'], v['bible']['note'], v['bible']['ref']), (True, 'Precious', 'My own words', 'Bible note', 'My own title'))
        self.button('Today').click()
        self.step('text')
        expect(self.page.locator('#d-text-note')).to_have_value('Precious')

    def test_a_note_from_another_device_reaches_the_box_being_used(self):
        k = self.monday()
        self.cloud({f'weeks/{k}': {'start': k, 'updatedAt': 5, 'mwNote': 'first'}})
        self.page.evaluate('FAKE.arrive()')
        self.stop('mw')
        box = self.page.locator('#wkp-mwNote')
        box.click()
        self.page.evaluate("""p=>{const s=FAKE.srv();s[p].mwNote='first and from the phone';s[p].updatedAt=9e12;FAKE.put(s);FAKE.fire();}""", f'{CLOUD}weeks/{k}')
        expect(box).to_have_value('first and from the phone')
        box.press('End')
        box.press_sequentially('!')
        self.page.wait_for_timeout(1200)
        self.assertEqual(self.server(f'weeks/{k}')['mwNote'], 'first and from the phone!')

    def test_a_box_never_writes_into_another_week(self):
        now, last = self.monday(), self.monday(1)
        self.seed('weeks', now, {'start': now, 'jehovah': 'This week', 'updatedAt': 5})
        self.seed('weeks', last, {'start': last, 'jehovah': 'Last week reflection', 'updatedAt': 5})
        self.page.reload(wait_until='networkidle')
        self.week()
        self.button('Look back').click()
        self.button('Back').click()
        box = self.page.locator('#wkp-jehovah')
        expect(box).to_have_value('This week')
        box.click()
        self.page.keyboard.press('Control+k')
        self.page.locator('.search-dialog input').fill('reflection')
        self.page.locator('.search-dialog .row').first.click()
        expect(box).to_have_value('Last week reflection')
        box.press('End')
        box.press_sequentially(' more')
        # changing week while the cursor stays in the box
        box.evaluate("b=>{b.focus();document.getElementById('wnext').click();}")
        expect(self.page.locator('#weekRel')).to_have_text('This week')
        self.page.keyboard.type('zzz')
        self.saved()
        self.assertEqual((self.doc('weeks', now)['jehovah'], self.doc('weeks', last)['jehovah']), ('This week', 'Last week reflection more'))

    def test_search_opens_each_note_where_it_is(self):
        k = self.monday(2)
        notes = {'jehovah': 'zebra', 'lookNext': 'hippo', 'minNote': 'giraffe', 'famTake': 'elephant', 'weNote': 'otter'}
        self.seed('weeks', k, {'start': k, 'updatedAt': 5, 'cbs': 'walrus', **notes})
        self.page.evaluate("localStorage.setItem('dsl.settings.v1',JSON.stringify({showFamily:false}))")
        self.page.reload(wait_until='networkidle')
        for prop, word in {**notes, 'cbs': 'walrus'}.items():
            self.button('Search everything').click()
            self.page.locator('.search-dialog input').fill(word)
            self.page.locator('.search-dialog .row').first.click()
            box = self.page.locator(('#df-week-' if prop == 'cbs' else '#wkp-') + prop)
            expect(box).to_have_value(word)
            expect(box).to_be_in_viewport()

    def test_a_finished_reading_stays_finished_and_a_slip_can_be_undone(self):
        k = self.monday()
        self.seed('progress', 'bible', {'read': {'0': [1]}, 'path': 'whole', 'updatedAt': 5})
        self.seed('weeks', k, {'start': k, 'myReading': 'Genesis 1-2', 'updatedAt': 5})
        self.good_week(1, '')
        last = self.monday(1)
        self.seed('weeks', last, {'start': last, 'reading': 'Isaiah 58-59', 'mwPrep': True, 'wtPrep': False, 'updatedAt': 5})
        self.page.reload(wait_until='networkidle')
        self.week()
        self.stop('read')
        self.button('Genesis 2').click()
        expect(self.page.locator('[data-stop="read"]')).to_have_class(re.compile('done'))
        self.page.locator('#planFold > summary').click()
        self.page.get_by_role('button', name='Workbook', exact=True).click()
        expect(self.page.locator('[data-stop="read"]')).to_have_class(re.compile('done'))
        self.page.get_by_role('button', name='Whole Bible', exact=True).click()
        self.button('Genesis 2').click()
        expect(self.page.locator('[data-stop="read"]')).not_to_have_class(re.compile('done'))
        # five days of reading count, whatever the workbook box says
        self.button('Previous week').click()
        self.stop('we')
        self.button('Studied').click()
        expect(self.page.locator('.wkbloom')).to_be_visible()
        self.page.wait_for_timeout(1200)
        self.button('Studied').click()
        self.button('Next week').click()
        self.saved()
        self.assertNotIn('w_' + last, self.doc('progress', 'garden') or {})
        self.button('Previous week').click()
        self.stop('we')
        self.button('Studied').click()
        self.button('Next week').click()
        self.saved()
        self.assertIn('w_' + last, self.doc('progress', 'garden'))

    def offline(self, off=True):
        self.page.evaluate("off=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>!off});if(!off) DSL.retrySync();}", off)

    def notes(self, habit):
        self.step(habit)
        if self.page.locator(f'#add-{habit}').is_visible():
            self.page.locator(f'#add-{habit}').click()
        if self.page.locator(f'#toggle-{habit}').get_attribute('aria-expanded') == 'false':
            self.page.locator(f'#toggle-{habit}').click()

    def backup_text(self):
        self.button('Settings').click()
        self.page.evaluate("document.querySelector('#s-makebackup').click()")
        self.page.wait_for_timeout(200)
        return self.page.evaluate("document.querySelector('#backupSection textarea').value")

    def restore(self, text):
        self.button('Settings').click()
        self.page.evaluate("""t=>{document.querySelectorAll('#backupSection details').forEach(d=>d.open=true);document.querySelector('#backupSection textarea').value=t;document.querySelector('#s-restore').click();}""", text)
        self.page.locator('#s-restoreyes').click()
        self.page.wait_for_timeout(600)

    def test_offline_words_survive_changing_days_and_are_in_the_backup(self):
        today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")
        other = self.monday(1, 1)
        self.cloud({f'days/{d}': {'date': d, 'updatedAt': 5, 'text': {'note': 'Old', 'apply': 'Precious'}, 'bible': {'gems': 'gem'}} for d in (today, other)})
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(500)
        self.offline()
        self.button('Previous week').click()
        self.stop('text')
        self.button('Tuesday').click()
        self.button('Today').click()
        self.notes('text')
        box = self.page.locator('#d-text-note')
        box.fill('A long reflection')
        self.page.wait_for_timeout(900)
        self.page.evaluate("document.querySelector('#stripDays .sday:not([disabled]):not([aria-pressed=true]), #prev').click()")
        self.page.wait_for_timeout(200)
        self.page.evaluate("document.querySelector('#jumpWrap button').click()")
        expect(box).to_have_value('A long reflection')
        box.press('End')
        box.press_sequentially(' more')
        self.page.wait_for_timeout(900)
        text = self.backup_text()
        docs = {x['id']: x['data'] for x in json.loads(text)['docs'] if x['coll'] == 'days'}
        self.assertEqual((docs[today]['text']['note'], docs[today]['text']['apply'], docs[today]['bible']['gems']), ('A long reflection more', 'Precious', 'gem'))
        self.assertEqual((docs[other]['text']['done'], docs[other]['text']['note'], docs[other]['text']['apply']), (True, 'Old', 'Precious'))
        # restoring while offline shows at once, and later edits add to it
        docs[today]['text']['apply'] = 'From the backup'
        self.restore(json.dumps({'app': 'study-log', 'version': 1, 'docs': [{'coll': 'days', 'id': today, 'data': docs[today]}]}))
        self.button('Today').click()
        self.notes('text')
        box.fill('After the restore')
        self.page.wait_for_timeout(900)
        self.offline(False)
        self.page.wait_for_timeout(1500)
        v, w = self.server(f'days/{today}'), self.server(f'days/{other}')
        self.assertEqual((v['text']['note'], v['text']['apply'], v['bible']['gems']), ('After the restore', 'From the backup', 'gem'))
        self.assertEqual((w['text']['done'], w['text']['note'], w['text']['apply']), (True, 'Old', 'Precious'))

    def test_today_and_the_writer_take_late_notes_from_another_device(self):
        today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")
        self.cloud({f'days/{today}': {'date': today, 'updatedAt': 5, 'study': {'note': 'one'}}})
        self.page.evaluate('FAKE.arrive()')
        self.button('Today').click()
        remote = lambda at, part: self.page.evaluate("""([p,at,part])=>{const s=FAKE.srv();s[p]=DSL.mergeParts(s[p],{updatedAt:at,...part});FAKE.put(s);FAKE.fire();}""", [f'{CLOUD}days/{today}', at, part])
        self.notes('text')
        self.page.locator('#d-text-note').fill('Written here')
        self.page.wait_for_timeout(1000)
        # written earlier on the computer, but it only connected now
        remote(6, {'text': {'apply': 'From the computer'}})
        expect(self.page.locator('#d-text-apply')).to_have_value('From the computer')
        expect(self.page.locator('#d-text-note')).to_have_value('Written here')
        self.step('study')
        self.page.locator('#write-study').click()
        remote(9e12, {'study': {'note': 'one and the phone'}})
        body = self.page.locator('#writingBody')
        expect(body).to_have_value('one and the phone')
        body.press('End')
        body.press_sequentially('!')
        self.page.wait_for_timeout(1200)
        v = self.server(f'days/{today}')
        self.assertEqual((v['study']['note'], v['text']['note'], v['text']['apply']), ('one and the phone!', 'Written here', 'From the computer'))

    def test_a_restore_shows_on_today_at_once(self):
        today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")
        self.seed('days', today, {'date': today, 'updatedAt': 1000, 'text': {'note': 'Before'}})
        self.page.reload(wait_until='networkidle')
        self.restore(json.dumps({'app': 'study-log', 'version': 1, 'docs': [{'coll': 'days', 'id': today, 'data': {'date': today, 'updatedAt': 3, 'text': {'note': 'Restored'}}}]}))
        self.button('Today').click()
        self.notes('text')
        expect(self.page.locator('#d-text-note')).to_have_value('Restored')
        self.assertIn('Restored', self.backup_text())

    def test_a_restore_reaches_an_entry_that_is_open(self):
        q = {'id': 'q1', 'text': 'Why?', 'answer': 'Old answer', 'status': 'open', 'createdAt': 1, 'updatedAt': 1000}
        self.seed('questions', 'q1', q)
        self.page.reload(wait_until='networkidle')
        self.button('Library').click()
        self.page.locator('#libTabs button', has_text='Follow-up').click()
        self.page.get_by_role('button', name=re.compile('Why')).first.click()
        box = self.page.locator('#f-questions-answer')
        self.restore(json.dumps({'app': 'study-log', 'version': 1, 'docs': [{'coll': 'questions', 'id': 'q1', 'data': {**q, 'answer': 'Restored answer', 'updatedAt': 3}}]}))
        self.button('Library').click()
        expect(box).to_have_value('Restored answer')
        box.press('End')
        box.press_sequentially('!')
        self.saved()
        self.assertEqual(self.doc('questions', 'q1')['answer'], 'Restored answer!')

    def test_a_morning_without_a_connection_catches_up_later(self):
        today, other = self.page.evaluate("new Date().toLocaleDateString('en-CA')"), self.monday(1, 1)
        k = self.monday()
        # read up to yesterday, so today's share is one chapter on any day of the week
        di = self.page.evaluate('(new Date().getDay()+6)%7')
        self.cloud({f'weeks/{k}': {'start': k, 'myReading': 'Genesis 1-7', 'updatedAt': 5}, 'progress/bible': {'read': {'0': list(range(1, di + 1)), '39': [5]}, 'path': 'whole', 'updatedAt': 5},
                    f'days/{other}': {'date': other, 'updatedAt': 5, 'text': {'note': 'n'}}})
        self.button('Today').click()
        self.step('bible')
        self.page.locator('#check-bible').click()
        self.page.wait_for_timeout(900)
        # closed and opened again before it ever connected
        self.page.reload()
        self.page.wait_for_timeout(500)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(2500)
        self.assertEqual(self.server(f'days/{today}')['bible']['ref'], f'Genesis {di + 1}')
        self.assertEqual(self.server('progress/bible')['read'], {'0': list(range(1, di + 2)), '39': [5]})

    def test_ticking_the_daily_text_early_never_fills_in_bible_reading(self):
        today, k = self.page.evaluate("new Date().toLocaleDateString('en-CA')"), self.monday()
        self.cloud({f'weeks/{k}': {'start': k, 'myReading': 'Genesis 1-7', 'updatedAt': 5}, 'progress/bible': {'read': {'39': [5]}, 'path': 'whole', 'updatedAt': 5},
                    f'days/{today}': {'date': today, 'updatedAt': 5, 'bible': {'done': True, 'ref': '', 'note': 'Read something else'}}})
        self.button('Today').click()
        self.step('text')
        self.page.locator('#check-text').click()
        self.page.wait_for_timeout(900)
        self.page.evaluate('FAKE.arrive()')
        self.page.wait_for_timeout(2000)
        v = self.server(f'days/{today}')
        self.assertTrue(v['text']['done'])
        self.assertEqual((v['bible']['ref'], v['bible']['note']), ('', 'Read something else'))
        self.assertEqual(self.server('progress/bible')['read'], {'39': [5]})

    def test_no_screen_says_null(self):
        self.week()
        self.page.locator('#weekMore > summary').click()
        self.unfold()
        expect(self.button('Ask me 3 questions about my week')).to_be_visible()
        self.assertNotRegex(self.page.locator('#view-week').inner_text(), r'\b(null|undefined|NaN)\b')
        for key in ('text', 'read', 'mw', 'we', 'fam', 'min'):
            self.stop(key)
            self.assertNotRegex(self.page.locator('#view-week').inner_text(), r'\b(null|undefined|NaN)\b')
        self.button('Month').click()
        while self.button('Next month').is_enabled():
            self.button('Next month').click()
        self.assertNotRegex(self.page.locator('#view-week').inner_text(), r'\b(null|undefined|NaN)\b')

if __name__ == '__main__':
    unittest.main()
