"""Browser checks for Groups: every button says so when a save is refused, offline or slow.
Start python3 -m http.server 8000 first. All names and notes here are made up.
"""
import json
import os
import re
import unittest
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('STUDY_TEST_URL', 'http://127.0.0.1:8000')

# A stand-in for the sync service with the parts Groups uses. FAKE.mode decides what happens to a
# save: ok, refused, hang (no answer yet; FAKE.answer() lets it through), unreachable, or lost:
# the save arrives, its answer does not, and the second try is refused because it is done already.
# Like the real one, a single save shows on the device at once and is taken back if refused;
# a transaction waits for the server. FAKE.oldRules refuses everything outside your own notes.
FAKE = """(()=>{
 const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const F=window.FAKE={docs:JSON.parse(localStorage.getItem('fake.docs')||'{}'),mode:'ok',oldRules:localStorage.getItem('fake.old')==='1',log:[],waiting:[],subs:new Set()};
 // F.stale: your choices as an out-of-date saved copy, until F.stale is cleared; F.keep: a comment the server will not delete
 F.stale=JSON.parse(localStorage.getItem('fake.stale')||'null');F.keep='';
 F.cached=localStorage.getItem('fake.cached')==='1';
 const pend=[];
 const err=c=>Object.assign(new Error('Missing or insufficient permissions.'),{code:c});
 const blocked=p=>F.oldRules&&!p.startsWith('users/');
 const val=(v,old)=>{if(!isO(v)||!v.__op) return v;
  const o=Array.isArray(old)?old:[];return v.__op==='union'?[...new Set([...o,...v.v])]:v.__op==='remove'?o.filter(x=>!v.v.includes(x)):undefined;};
 const deep=(a,b)=>{const o={...a};Object.keys(b).forEach(k=>{const v=b[k];const n=isO(v)&&!v.__op?deep(isO(o[k])?o[k]:{},v):val(v,o[k]);if(n===undefined) delete o[k];else o[k]=n;});return o;};
 const put=(all,w)=>{
  if(w.k==='delete') delete all[w.p];
  else if(w.k==='set') all[w.p]=deep(w.merge?all[w.p]||{}:{},w.data);
  else{const o={...(all[w.p]||{})};Object.keys(w.data).forEach(k=>{const ks=k.split('.');if(ks.length>1){const t={...(o[ks[0]]||{})};const v=val(w.data[k],t[ks[1]]);if(v===undefined) delete t[ks[1]];else t[ks[1]]=v;o[ks[0]]=t;}else o[k]=val(w.data[k],o[k]);});all[w.p]=o;}};
 const view=()=>{const v=copy(F.docs);pend.forEach(l=>l.forEach(w=>put(v,copy(w))));return v;};
 const fire=F.fire=()=>F.subs.forEach(s=>setTimeout(s,0));
 const send=ws=>new Promise((res,rej)=>{
  const go=m=>{
   if(m==='hang'){F.waiting.push(()=>go(F.mode));return;}
   if(m==='unreachable') return rej(err('unavailable'));
   if(m==='refused'||ws.some(w=>blocked(w.p)||(F.keep&&w.k==='delete'&&w.p===F.keep))) return rej(err('permission-denied'));
   if(ws.some(w=>w.k==='update'&&!F.docs[w.p])) return rej(err('not-found'));
   ws.forEach(w=>{put(F.docs,copy(w));F.log.push(w.k+' '+w.p);});
   if(m.startsWith('lost')){F.mode='ok';fire();return setTimeout(()=>rej(err(m==='lost'?'permission-denied':'unavailable')),F.lostFor||0);}res();};
  setTimeout(()=>go(F.mode),20);});
 F.answer=m=>{F.mode=m||'ok';F.waiting.splice(0).forEach(f=>f());};
 const own=p=>p.startsWith('users/');
 const save=ws=>{
  if(ws.every(w=>own(w.p))){ws.forEach(w=>put(F.docs,copy(w)));fire();return Promise.resolve();}
  pend.push(ws);fire();
  const end=()=>{pend.splice(pend.indexOf(ws),1);fire();};
  return send(ws).then(end,e=>{end();throw e;});};
 const snap=(id,v)=>({id,exists:v!==undefined,data:()=>copy(v),metadata:{fromCache:false,hasPendingWrites:false}});
 const unsent=p=>pend.some(l=>l.some(w=>w.p===p));
 const read=async p=>{const m=F.mode;if(m==='hang') await new Promise(r=>F.waiting.push(r));
  if(F.mode==='unreachable') throw err('unavailable');if(F.mode==='refused'||blocked(p)) throw err('permission-denied');
  if(/^groups\\/[^/]+$/.test(p)&&!((F.docs[p]||{}).members||[]).includes('u1')) throw err('permission-denied');return snap(p.split('/').pop(),F.docs[p]);};
 const listen=(p,run,bad)=>{const one=()=>{if(!F.subs.has(one)) return;if(blocked(p)){F.subs.delete(one);if(bad) bad(err('permission-denied'));}else run();};F.subs.add(one);setTimeout(one,0);return()=>F.subs.delete(one);};
 const args=a=>typeof a[0]==='function'?a:a.slice(1);
 const query=(path,test)=>({orderBy:()=>query(path,test),limit:()=>query(path,test),
  where:(f,op,v)=>query(path,d=>test(d)&&(op==='array-contains'?(d[f]||[]).includes(v):op==='>='?d[f]>=v:d[f]===v)),
  list(){const v=view();return Object.keys(v).filter(k=>k.startsWith(path+'/')&&!k.slice(path.length+1).includes('/')&&test(v[k])).map(k=>snap(k.slice(path.length+1),v[k]));},
  async get(){await read(path+'/x/y');const docs=this.list();return {docs,empty:!docs.length,forEach:f=>docs.forEach(f),metadata:{fromCache:false}};},
  // FAKE.cached: the device already has everything, so like the real one the server's identical answer
  // is only passed on to those who asked to hear about metadata
  onSnapshot(...a){const [next,bad]=args(a),meta=typeof a[0]==='object'&&a[0].includeMetadataChanges;let n=0,was='';
   const tell=fromCache=>{const docs=this.list();next({docs,empty:!docs.length,forEach:f=>docs.forEach(f),metadata:{fromCache},docChanges:()=>[]});};
   return listen(path,()=>{const c=F.cached&&!n++,now=JSON.stringify(this.list().map(d=>[d.id,d.data()]));if(F.cached&&!c&&!meta&&now===was) return;was=now;tell(c);if(c&&meta) setTimeout(()=>tell(false),20);},bad);}});
 const id=()=>'id'+Math.random().toString(36).slice(2,10);
 const coll=path=>({...query(path,()=>true),doc:i=>doc(path+'/'+(i||id())),add:async data=>{const d=doc(path+'/'+id());await d.set(data);return d;}});
 const doc=p=>({path:p,id:p.split('/').pop(),collection:n=>coll(p+'/'+n),get:()=>read(p),
  set:(data,o)=>save([{k:'set',p,data,merge:!!(o&&o.merge)}]),update:data=>save([{k:'update',p,data}]),delete:()=>save([{k:'delete',p}]),
  onSnapshot(...a){const [next,bad]=args(a);return listen(p,()=>{const old=F.stale&&p.startsWith('people/'),s=snap(p.split('/').pop(),old?F.stale:view()[p]);s.metadata.fromCache=!!old;s.metadata.hasPendingWrites=unsent(p);next(s);},bad);}});
 const ops=ws=>({set(d,data,o){ws.push({k:'set',p:d.path,data,merge:!!(o&&o.merge)});return this;},update(d,data){ws.push({k:'update',p:d.path,data});return this;},delete(d){ws.push({k:'delete',p:d.path});return this;}});
 const fs={enablePersistence:async()=>{},doc,collection:coll,
  batch:()=>{const ws=[];return {...ops(ws),commit:()=>save(ws)};},
  runTransaction:async f=>{const ws=[];const r=await f({...ops(ws),get:d=>read(d.path)});await send(ws);fire();return r;}};
 const firestore=()=>fs;
 firestore.FieldValue={serverTimestamp:()=>0,delete:()=>({__op:'gone'}),arrayUnion:(...v)=>({__op:'union',v}),arrayRemove:(...v)=>({__op:'remove',v}),increment:()=>0};
 const user={uid:'u1',email:'sample@example.com',getIdToken:async()=>'x'};
 window.firebase={apps:[1],initializeApp(){},auth:()=>({currentUser:F.out?null:user,onAuthStateChanged:f=>{setTimeout(()=>f(user),0);return()=>{};},signOut:async()=>{}}),firestore,messaging:null};
})();"""

CODE = 'K7MQ4RXA'
ME = {'people/u1': {'name': 'Ann'}}


def family(today, owner='u1'):
    """a group with Ann (this device) and Bob, and a comment from each"""
    return {
        **ME,
        'groups/g1': {'name': 'Sample family', 'owner': owner, 'members': ['u1', 'u2'], 'code': CODE, 'createdAt': 1},
        'codes/' + CODE: {'gid': 'g1', 'name': 'Sample family'},
        'groups/g1/members/u1': {'name': 'Ann', 'shares': True},
        'groups/g1/members/u2': {'name': 'Bob', 'shares': True},
        f'groups/g1/posts/{today}_u2': {'uid': 'u2', 'name': 'Bob', 'date': today, 'kind': 'dt', 'text': 'A made-up comment', 'updatedAt': 1},
        'groups/g1/replies/r1': {'uid': 'u1', 'name': 'Ann', 'text': 'My old reply', 'at': 1, 'date': today, 'postId': today + '_u2', 'postUid': 'u2'},
    }


class Groups(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p = sync_playwright().start()
        cls.browser = cls.p.chromium.launch(executable_path=os.environ.get('STUDY_TEST_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.p.stop()

    def setUp(self):
        self.context = self.browser.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', service_workers='block')
        # never the real Firebase scripts on top of the stand-in (they load where the internet is open)
        self.context.route('**/firebasejs/**', lambda route: route.abort())
        self.page = self.context.new_page()
        self.page.set_default_timeout(8000)
        self.errors = []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', lambda d: d.accept())
        self.page.goto(URL)
        self.today = self.page.evaluate("new Date().toLocaleDateString('en-CA')")

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    # ---- helpers
    def sign_in(self, docs=None, old=False, path='', tab=True):
        self.page.evaluate("""([d,old])=>{localStorage.setItem('dsl.settings.v1',JSON.stringify({signedIn:true}));
            localStorage.setItem('fake.docs',JSON.stringify(d));localStorage.setItem('fake.old',old?'1':'0');}""", [docs or {}, old])
        self.page.add_init_script(FAKE)
        self.page.goto(URL + path)
        self.page.wait_for_function('SLG._G.cloud&&SLG._G.loaded&&SLG._G.meLoaded')
        if tab:
            self.page.locator('.tabs [data-tab="groups"]').click()

    def mode(self, m):
        """slow: no answer yet, the app says so; silent: no answer, and the app stops waiting"""
        # only one of the two waits is short at a time, so a busy computer cannot mix them up
        self.page.evaluate('''m=>{SLG._G.wait=m==='slow'?{slow:50,stop:1e8}:m==='silent'?{slow:1e8,stop:50}:{slow:1e8,stop:1e8};
            FAKE.mode=m==='slow'||m==='silent'?'hang':m;}''', m)

    def answer(self, m='ok'):
        self.page.evaluate('m=>FAKE.answer(m)', m)

    def doc(self, path):
        return self.page.evaluate('p=>FAKE.docs[p]', path)

    def button(self, name):
        return self.page.get_by_role('button', name=name, exact=True)

    def msg(self, text):
        """the message, on the screen and not under the tab bar"""
        expect(self.page.locator('#view-groups .gnow')).to_contain_text(text)
        self.page.wait_for_function("""()=>{const m=document.querySelector('#view-groups .gnow');if(!m) return false;
            const r=m.getBoundingClientRect(),b=document.querySelector('.tabs').getBoundingClientRect();return r.top>=0&&r.bottom<=b.top+1;}""")

    def fill_start(self):
        self.button('Create a group').click()
        self.page.locator('#g-new-name').fill('Sample family')
        self.page.locator('#g-my-name').fill('Ann')

    def fill_join(self, code='k7mq-4rxa'):
        self.button('Join with a code').click()
        self.page.locator('#g-code').fill(code)
        self.page.locator('#g-my-name').fill('Ann')

    def fill_join_again(self):
        self.button('Join with a code').click()
        self.page.locator('#g-code').fill(CODE)
        self.button('Join').click()

    def kept_start(self):
        expect(self.page.locator('#g-new-name')).to_have_value('Sample family')
        expect(self.page.locator('#g-my-name')).to_have_value('Ann')

    def others(self):
        d = family(self.today, 'u2')
        d['groups/g1']['members'] = ['u2']
        del d['people/u1'], d['groups/g1/members/u1']
        return d

    def manage(self, docs=None):
        self.sign_in(docs or family(self.today))
        self.page.locator('.grp-card').click()
        self.page.locator('.ghead .link').click()

    def feed(self, docs=None):
        self.sign_in(docs or family(self.today))
        self.page.locator('.grp-card').click()
        expect(self.page.locator('.post')).to_have_count(1)

    # ---- start a group
    def test_start_refused_keeps_everything_and_can_be_tried_again(self):
        self.sign_in()
        self.fill_start()
        self.mode('refused')
        self.button('Start the group').click()
        self.msg('The group was not started.')
        self.msg('What you typed is still here.')
        self.kept_start()
        self.assertIsNone(self.doc('people/u1'))
        # the same answer the second time, not silence
        self.button('Start the group').click()
        self.msg('The group was not started.')
        self.kept_start()
        self.mode('ok')
        self.button('Start the group').click()
        expect(self.page.locator('.gcode')).to_be_visible()
        self.assertEqual(self.doc('people/u1')['name'], 'Ann')

    def test_start_offline_and_unreachable(self):
        self.sign_in()
        self.fill_start()
        self.context.set_offline(True)
        self.button('Start the group').click()
        self.msg("You're offline.")
        self.kept_start()
        self.context.set_offline(False)
        self.mode('unreachable')
        self.button('Start the group').click()
        self.msg("couldn't reach its server")
        self.kept_start()
        self.assertEqual(self.page.evaluate("FAKE.log"), [])

    def test_start_slow_then_late_never_makes_two_groups(self):
        self.sign_in()
        self.fill_start()
        self.mode('hang')
        self.button('Start the group').click()
        self.msg('Starting the group...')
        self.button('Start the group').click(force=True)      # does nothing while the first is on its way
        self.page.wait_for_function('FAKE.waiting.length')
        self.assertEqual(self.page.evaluate('FAKE.waiting.length'), 1)
        self.answer('refused')
        self.msg('The group was not started.')
        self.mode('slow')
        self.button('Start the group').click()
        self.msg('taking longer than usual')
        self.answer('refused')
        self.msg('The group was not started.')
        self.mode('silent')
        self.button('Start the group').click()
        self.msg("hasn't answered yet")
        self.kept_start()
        self.mode('hang')
        self.button('Start the group').click()      # trying again is allowed now
        self.msg('Starting the group...')
        self.page.wait_for_function('FAKE.waiting.length===2')
        self.answer()
        expect(self.page.locator('.gcode')).to_be_visible()
        self.page.wait_for_timeout(200)
        groups = self.page.evaluate("Object.keys(FAKE.docs).filter(k=>/^groups\\/[^/]+$/.test(k)).length")
        self.assertEqual(groups, 1)

    def test_start_answered_late_opens_the_group(self):
        self.sign_in()
        self.fill_start()
        self.mode('silent')
        self.button('Start the group').click()
        self.msg("hasn't answered yet")
        self.answer()
        expect(self.page.locator('.gcode')).to_be_visible()

    # ---- join
    def test_join_refused_offline_and_slow(self):
        self.sign_in(self.others())
        self.fill_join()
        self.mode('refused')
        self.button('Join').click()
        self.msg('You have not joined the group.')
        expect(self.page.locator('#g-code')).to_have_value('k7mq-4rxa')
        expect(self.page.locator('#g-my-name')).to_have_value('Ann')
        self.context.set_offline(True)
        self.button('Join').click()
        self.msg("You're offline.")
        self.context.set_offline(False)
        self.mode('slow')
        self.button('Join').click()
        self.msg('taking longer than usual')
        self.answer('refused')
        self.msg('You have not joined the group.')
        self.mode('silent')
        self.button('Join').click()
        self.msg("hasn't answered yet")
        expect(self.page.locator('#g-code')).to_have_value('k7mq-4rxa')
        self.answer()
        expect(self.page.locator('.ghead')).to_contain_text('Sample family')
        self.assertIn('u1', self.doc('groups/g1')['members'])
        self.assertEqual(self.doc('people/u1')['name'], 'Ann')

    def test_join_with_a_wrong_code(self):
        self.sign_in(self.others())
        self.fill_join('AAAA-AAAA')
        self.button('Join').click()
        self.msg("That code didn't work.")
        expect(self.page.locator('#g-code')).to_have_value('AAAA-AAAA')
        self.assertIsNone(self.doc('people/u1'))

    def test_invite_link(self):
        self.sign_in(self.others(), path='/?join=' + CODE)
        expect(self.page.locator('.gcard.invite')).to_contain_text('Sample family')
        # the other buttons still work while an invite is showing
        self.fill_start()
        self.kept_start()
        self.button('Cancel').click()
        self.page.locator('#g-inv-name').fill('Ann')
        self.mode('refused')
        self.button('Join Sample family').click()
        self.msg('You have not joined the group.')
        expect(self.page.locator('#g-inv-name')).to_have_value('Ann')
        self.mode('ok')
        self.button('Join Sample family').click()
        expect(self.page.locator('.ghead')).to_contain_text('Sample family')

    def test_invite_that_cannot_be_checked_is_not_called_bad(self):
        self.sign_in(self.others())
        self.mode('unreachable')
        self.page.evaluate("()=>{SLG._G.invite={code:'%s',name:'',gid:'',typed:'',state:''};SLG.show();}" % CODE)
        view = self.page.locator('#view-groups')
        expect(view).to_contain_text('Your invite could not be checked.')
        expect(view).not_to_contain_text("doesn't work anymore")
        self.mode('ok')
        self.button('Try again').click()
        expect(self.page.locator('.gcard.invite')).to_contain_text('Sample family')

    # ---- the save arrives but its answer does not
    def test_joined_although_the_answer_was_lost(self):
        for lost in ('lost', 'lost-net'):
            with self.subTest(lost):
                self.sign_in(self.others())
                self.fill_join()
                self.mode(lost)
                self.button('Join').click()
                expect(self.page.locator('.ghead')).to_contain_text('Sample family')
                expect(self.page.locator('.gnow')).to_have_count(0)

    def test_left_although_the_answer_was_lost(self):
        mine, old = f'groups/g1/posts/{self.today}_u1', 'groups/g1/posts/2020-01-01_u1'
        for lost in ('lost', 'lost-net'):
            with self.subTest(lost):
                docs = family(self.today, 'u2')
                docs[mine] = {'uid': 'u1', 'name': 'Ann', 'date': self.today, 'kind': 'dt', 'text': 'Mine', 'updatedAt': 2}
                docs[old] = {**docs[mine], 'date': '2020-01-01'}
                self.manage(docs)
                self.mode(lost)
                self.button('Leave this group').click()
                self.msg('You have left Sample family.')
                self.assertIsNone(self.doc(mine))
                self.assertIsNone(self.doc(old))
                self.assertEqual(self.doc('groups/g1')['members'], ['u2'])

    def test_started_although_the_answer_was_lost(self):
        self.sign_in()
        self.fill_start()
        self.mode('lost')
        self.button('Start the group').click()
        expect(self.page.locator('.gcode')).to_be_visible()

    # ---- doing something else while a save is running
    def test_other_buttons_say_a_save_is_still_running(self):
        self.manage()
        self.mode('hang')
        self.page.locator('#g-rename').fill('A new name')
        self.button('Save name').click()
        self.msg('Saving the name...')
        self.button('Leave this group').click(force=True)
        self.msg('Saving the name... Please wait for that to finish, then try again.')
        # moving around does not hide that it is still running, and the outcome names the group
        self.page.locator('#view-groups .bar .link').click()
        self.msg('Saving the name...')
        self.answer('refused')
        self.msg('The name of Sample family was not changed.')

    def test_cancel_waits_for_a_running_save(self):
        self.sign_in()
        self.fill_start()
        self.mode('hang')
        self.button('Start the group').click()
        self.msg('Starting the group...')
        self.button('Cancel').click(force=True)
        self.kept_start()
        self.answer('refused')
        self.msg('The group was not started.')
        self.kept_start()
        self.button('Cancel').click()
        expect(self.page.locator('#g-new-name')).to_have_count(0)

    def test_late_answer_does_not_pull_you_away(self):
        self.sign_in(family(self.today))
        self.button('Create a group').click()
        self.page.locator('#g-new-name').fill('Second group')
        self.mode('silent')
        self.button('Start the group').click()
        self.msg("hasn't answered yet")
        self.page.locator('.grp-card').click()
        self.button('Reply · 1').click()
        box = self.page.locator('.replyin textarea')
        box.fill('Half a rep')
        self.answer()
        expect(self.page.locator('.gnow')).to_contain_text('Second group is ready.')      # no scrolling away
        expect(box).to_have_value('Half a rep')
        expect(box).to_be_focused()

    def test_half_typed_name_stays_with_its_own_group(self):
        self.manage()
        self.page.locator('#g-rename').fill('Half typed')
        self.page.locator('#view-groups .bar .link').click()
        self.page.locator('#view-groups .bar .link').click()
        self.button('Create a group').click()
        self.page.locator('#g-new-name').fill('Brand new')
        self.button('Start the group').click()
        expect(self.page.locator('#g-rename')).to_have_value('Brand new')

    # ---- what is shared, and when
    def comment(self, text, day=None):
        self.page.evaluate("d=>SLAPP.openDay(d||SLAPP.todayKey(),'text')", day)
        box = self.page.locator('#view-today textarea:visible').first
        box.fill(text)
        box.blur()

    def shared(self, day, text):
        """waits until the group's copy of that day's comment is text (None: taken out)"""
        self.page.wait_for_function("([p,t])=>((FAKE.docs[p]||{}).text||null)===t", arg=[f'groups/g1/posts/{day}_u1', text])

    def test_the_group_follows_every_change_to_a_comment(self):
        self.sign_in(family(self.today), tab=False)
        y = self.page.evaluate("SLAPP.keyOf(SLAPP.addDays(new Date(),-1))")
        self.comment('Yesterday', y)
        self.shared(y, 'Yesterday')
        self.comment('First version')
        self.shared(self.today, 'First version')
        self.comment('Second version')
        self.shared(self.today, 'Second version')
        self.comment('')
        self.shared(self.today, None)
        self.comment('Third version')
        self.shared(self.today, 'Third version')
        for switch in ('#s-sh-comments', '#s-sh-g-g1'):
            with self.subTest(switch):
                self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
                self.page.locator(switch).click()
                self.shared(self.today, None)
                self.shared(y, None)
                self.page.locator(switch).click()
                self.shared(self.today, 'Third version')
                self.shared(y, 'Yesterday')

    def ago(self, n):
        return self.page.evaluate("n=>SLAPP.keyOf(SLAPP.addDays(new Date(),-n))", n)

    def mine(self, *days, kind='dt', gid='g1'):
        """comments of Ann's that are in the group already"""
        return {f"groups/{gid}/posts/{d}_u1{'_b' if kind == 'bible' else ''}": {'uid': 'u1', 'name': 'Ann', 'date': d, 'kind': kind, 'text': 'Shared on ' + d, 'ref': '', 'updatedAt': 2} for d in days}

    def left(self, gid='g1'):
        """what Ann still has in the group"""
        return self.page.evaluate("g=>Object.keys(FAKE.docs).filter(p=>p.startsWith('groups/'+g+'/posts/')&&FAKE.docs[p].uid==='u1').map(p=>p.split('/').pop()).sort()", gid)

    def until_left(self, *ids, gid='g1'):
        for _ in range(60):
            if self.left(gid) == sorted(ids):
                break
            self.page.wait_for_timeout(50)
        self.assertEqual(self.left(gid), sorted(ids))

    def two_groups(self):
        """yesterday's comment is only in the journal; the one from the day before is in the first group"""
        y, b = self.ago(1), self.ago(2)
        docs = family(self.today)
        for d, text in ((y, 'Not shared yet'), (b, 'Shared on ' + b)):
            docs['users/u1/app/tracker/days/' + d] = {'date': d, 'updatedAt': 5, 'text': {'note': text}, 'bible': {'line': 'My line'}}
        docs.update(self.mine(b))
        docs['groups/g2'] = {'name': 'Second group', 'owner': 'u1', 'members': ['u1'], 'code': 'AAAABBBB', 'createdAt': 2}
        return docs, y, b

    def test_name_and_progress_share_nothing_new(self):
        docs, y, b = self.two_groups()
        self.sign_in(docs, tab=False)
        self.page.wait_for_function('SLG._G.postsIn.g1&&SLG._G.postsIn.g2')
        self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
        for _ in range(2):
            self.page.locator('#s-sh-progress').click()
        self.page.locator('#s-myname').fill('Anna')
        self.page.locator('#s-myname').press('Enter')
        # the new name is on what was there already, and nothing else went out
        self.page.wait_for_function("p=>FAKE.docs[p].name==='Anna'", arg=f'groups/g1/posts/{b}_u1')
        self.page.wait_for_function("FAKE.docs['groups/g1/members/u1'].name==='Anna'")
        self.page.wait_for_timeout(300)
        self.assertEqual((self.left(), self.left('g2')), ([b + '_u1'], []))
        # the other switches share only what they are about
        self.page.locator('#s-sh-bible').click()
        self.until_left(b + '_u1', b + '_u1_b', y + '_u1_b')
        self.until_left(b + '_u1_b', y + '_u1_b', gid='g2')

    def test_turning_sharing_off_takes_out_old_comments_too(self):
        days = [self.ago(n) for n in (3, 15, 60, 400)]
        docs = {**family(self.today), **self.mine(*days), **self.mine(days[1], days[3], kind='bible'), 'people/u1': {'name': 'Ann', 'share': {'bible': True}}}
        self.sign_in(docs, tab=False)
        self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
        self.page.wait_for_function('SLG._G.postsIn.g1')
        bible = [days[1] + '_u1_b', days[3] + '_u1_b']
        self.page.wait_for_timeout(300)
        self.assertEqual(len(self.left()), 6)
        self.page.locator('#s-sh-comments').click()
        self.until_left(*bible)
        self.page.locator('#s-sh-g-g1').click()
        self.until_left()
        self.assertTrue(self.doc(f'groups/g1/posts/{self.today}_u2'))       # never anyone else's

    def test_sharing_turned_off_before_the_group_has_loaded(self):
        days = [self.ago(n) for n in (1, 15, 60)]
        self.sign_in({**family(self.today), **self.mine(*days), 'people/u1': {'name': 'Ann', 'share': {'comments': False}}}, tab=False)
        self.until_left()

    def test_an_out_of_date_copy_of_your_choices_removes_nothing(self):
        days = [self.ago(n) for n in (1, 15, 60)]
        self.page.evaluate("()=>localStorage.setItem('fake.stale',JSON.stringify({name:'Ann',share:{comments:false},groupsOff:{g1:true}}))")
        self.sign_in({**family(self.today), **self.mine(*days)}, tab=False)
        self.page.wait_for_function('SLG._G.postsIn.g1')
        self.page.wait_for_timeout(400)
        self.assertEqual(len(self.left()), 3)
        self.page.evaluate('()=>{FAKE.stale=null;FAKE.fire();}')
        self.page.wait_for_timeout(400)
        self.assertEqual(len(self.left()), 3)

    def test_old_comment_that_cannot_be_taken_out_is_said_and_tried_again(self):
        d = self.ago(15)
        self.sign_in({**family(self.today), **self.mine(d, self.ago(16))}, tab=False)
        self.page.wait_for_function('SLG._G.postsIn.g1')
        self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
        self.page.evaluate('p=>{FAKE.keep=p;}', f'groups/g1/posts/{d}_u1')
        self.page.locator('#s-sh-comments').click()
        expect(self.page.locator('#shareNote')).to_contain_text('Some of your comments could not be taken out of Sample family.')
        self.until_left(d + '_u1')
        self.page.evaluate("()=>{FAKE.keep='';FAKE.fire();}")
        self.until_left()

    def test_earlier_comment_can_be_shared_after_reopening(self):
        docs = family(self.today)
        y = self.page.evaluate("SLAPP.keyOf(SLAPP.addDays(new Date(),-1))")
        docs['users/u1/app/tracker/days/' + y] = {'date': y, 'updatedAt': 5, 'text': {'note': 'From yesterday'}}
        docs['groups/g2'] = {'name': 'Second group', 'owner': 'u1', 'members': ['u1'], 'code': 'AAAABBBB', 'createdAt': 2}
        self.page.evaluate("()=>localStorage.setItem('fake.cached','1')")
        self.sign_in(docs)
        self.page.locator('.grp-card').filter(has_text='Sample family').click()
        self.button('Earlier day').click()
        expect(self.page.locator('.gyours')).to_contain_text('has not been shared with this group')
        self.button('Share it').click()
        self.shared(y, 'From yesterday')
        self.assertIsNone(self.doc(f'groups/g2/posts/{y}_u1'))      # only the group you are looking at

    def test_half_typed_comment_is_not_shared_early(self):
        docs = self.others()
        docs['people/u1'] = {'name': 'Ann'}
        self.sign_in(docs, tab=False)
        self.page.evaluate("()=>SLAPP.openDay(SLAPP.todayKey(),'text')")
        self.page.locator('#view-today textarea:visible').first.type('Half a th')
        # joining on another device brings the group in while the box still has the cursor
        self.page.evaluate("()=>{FAKE.docs['groups/g1'].members.push('u1');FAKE.fire();}")
        self.page.wait_for_function("SLG._G.postsIn.g1")
        self.page.evaluate("()=>FAKE.fire()")
        self.page.wait_for_timeout(300)
        self.assertIsNone(self.doc(f'groups/g1/posts/{self.today}_u1'))

    def test_joining_with_another_form_open(self):
        self.sign_in(self.others(), path='/?join=' + CODE)
        self.page.evaluate('()=>{SLG._G.wait={slow:50,stop:1e8}}')
        self.button('Create a group').click()
        self.page.locator('#g-new-name').fill('Half typed')
        self.page.locator('#g-inv-name').fill('Ann')
        self.button('Join Sample family').click()
        expect(self.page.locator('.gnow')).to_contain_text('Sample family is ready.')
        self.page.wait_for_timeout(200)
        expect(self.page.locator('.gnow')).to_contain_text('Sample family is ready.')
        expect(self.page.locator('#g-new-name')).to_have_value('Half typed')

    def test_leaving_after_being_removed_still_takes_comments_out(self):
        mine = f'groups/g1/posts/{self.today}_u1'
        docs = family(self.today, 'u2')
        docs[mine] = {'uid': 'u1', 'name': 'Ann', 'date': self.today, 'kind': 'dt', 'text': 'Mine', 'updatedAt': 2}
        self.manage(docs)
        # removed on the server, but this page has not heard yet
        self.page.evaluate("""()=>{FAKE.docs['groups/g1'].members=['u2'];const fs=SLG._G.cloud.fs,c=fs.collection;
            fs.runTransaction=()=>Promise.reject({code:'permission-denied'});}""")
        self.button('Leave this group').click()
        self.msg('You have left Sample family.')
        self.page.wait_for_function('p=>!FAKE.docs[p]', arg=mine)

    def test_progress_stays_private_until_your_choices_are_known(self):
        docs = self.others()
        docs['people/u1'] = {'name': 'Ann', 'share': {'progress': False}}
        self.sign_in(docs)
        self.page.evaluate('()=>{SLG._G.meLoaded=false;}')
        self.fill_join_again()
        expect(self.page.locator('.ghead')).to_contain_text('Sample family')
        self.page.wait_for_function("FAKE.docs['groups/g1/members/u1']")
        self.assertEqual(self.doc('groups/g1/members/u1')['shares'], False)

    def test_todays_comment_is_shared_after_joining(self):
        docs = self.others()
        docs['people/u1'] = {'name': 'Ann'}
        self.sign_in(docs, tab=False)
        self.page.evaluate("()=>SLAPP.openDay(SLAPP.todayKey(),'text')")
        box = self.page.locator('#view-today textarea:visible').first
        box.fill('Written before joining')
        box.blur()
        self.page.wait_for_function("SLAPP.day(SLAPP.todayKey()).text.note")
        self.page.locator('.tabs [data-tab="groups"]').click()
        self.fill_join_again()
        expect(self.page.locator('.post').filter(has_text='Written before joining')).to_have_count(1)

    def test_signed_out_elsewhere_is_not_called_a_setup_step(self):
        self.sign_in()
        self.fill_start()
        self.page.evaluate('()=>{FAKE.out=true;FAKE.oldRules=true;FAKE.fire();}')
        self.button('Start the group').click()
        self.msg('You need to sign in again, under Settings.')
        expect(self.page.locator('.gsetup')).to_have_count(0)
        self.kept_start()

    # ---- rules not published yet
    def test_older_rules_are_explained_and_cleared(self):
        self.sign_in(old=True)
        card = self.page.locator('.gsetup')
        expect(card).to_contain_text('Groups need one setup step')
        self.fill_start()
        self.button('Start the group').click()
        self.msg('Groups still need one setup step')
        self.kept_start()
        self.button('Check again').click()
        self.msg('Not yet.')
        card.locator('summary').click()
        expect(card.get_by_role('link', name='Open Firebase')).to_have_attribute('href', re.compile(r'^https://console\.firebase\.google\.com/project/jw-personal-study-app/'))
        self.context.grant_permissions(['clipboard-read', 'clipboard-write'])
        self.page.wait_for_function('SLG._G.rulesText')
        self.button('Copy the rules').click()
        self.msg('The rules are copied.')
        expect(card.locator('ol')).to_be_visible()      # the steps stay open
        copied = self.page.evaluate('()=>navigator.clipboard.readText()').replace('\r\n', '\n')
        with open(os.path.join(os.path.dirname(__file__), '..', 'firestore.rules')) as f:
            self.assertEqual(copied, f.read())
        self.page.evaluate('()=>{FAKE.oldRules=false}')
        self.button('Check again').click()
        self.msg('Groups are ready.')
        expect(card).to_have_count(0)
        self.kept_start()
        self.button('Start the group').click()
        expect(self.page.locator('.gcode')).to_be_visible()

    # ---- inside a group
    def test_manage_buttons(self):
        cases = [
            ('Save name', 'The name of Sample family was not changed.'),
            ('Make a new code', 'The code for Sample family was not changed.'),
            ('Remove', 'Bob was not removed from Sample family.'),
            ('Leave this group', 'You have not left Sample family.'),
        ]
        self.manage()
        before = self.page.evaluate('()=>JSON.stringify(FAKE.docs)')
        for name, text in cases:
            with self.subTest(name):
                self.page.locator('#g-rename').fill('A new name')
                self.mode('refused')
                self.button(name).click()
                self.msg(text)
                self.context.set_offline(True)
                self.button(name).click()
                self.msg(text)
                self.msg("You're offline.")
                self.context.set_offline(False)
                self.mode('slow')
                self.button(name).click()
                self.msg('taking longer than usual')
                self.answer('refused')
                self.msg(text)
                self.mode('silent')
                self.button(name).click()
                self.msg("hasn't answered yet")
                expect(self.page.locator('#g-rename')).to_have_value('A new name')
                self.answer('refused')
                self.msg(text)
        self.assertEqual(self.page.evaluate('()=>JSON.stringify(FAKE.docs)'), before)

    def test_manage_buttons_when_they_work(self):
        self.manage()
        self.page.locator('#g-rename').fill('A new name')
        self.button('Save name').click()
        self.msg('Saved.')
        self.assertEqual(self.doc('groups/g1')['name'], 'A new name')
        self.button('Make a new code').click()
        self.msg('A new name has a new code.')
        self.assertIsNone(self.doc('codes/' + CODE))
        self.button('Remove').click()
        self.msg('Bob was removed from A new name.')
        self.button('Leave this group').click()
        self.msg('You have left A new name.')
        self.assertIsNone(self.doc('groups/g1'))

    def test_typing_a_new_name_survives_a_redraw(self):
        self.manage()
        self.page.locator('#g-rename').fill('Half typ')
        self.page.evaluate("()=>{FAKE.docs['groups/g1/members/u2'].streak=3;FAKE.fire();}")
        self.page.wait_for_timeout(100)
        expect(self.page.locator('#g-rename')).to_have_value('Half typ')

    def test_leaving_refused_keeps_your_comments(self):
        docs = family(self.today, 'u2')
        mine = f'groups/g1/posts/{self.today}_u1'
        docs[mine] = {'uid': 'u1', 'name': 'Ann', 'date': self.today, 'kind': 'dt', 'text': 'Mine', 'updatedAt': 2}
        self.manage(docs)
        # only the group itself refuses
        self.page.evaluate("()=>{const t=SLG._G.cloud.fs.runTransaction;window.undo=()=>{SLG._G.cloud.fs.runTransaction=t;};SLG._G.cloud.fs.runTransaction=()=>Promise.reject({code:'permission-denied'});}")
        self.button('Leave this group').click()
        self.msg('You have not left Sample family.')
        self.assertIsNotNone(self.doc(mine))
        self.page.evaluate('()=>undo()')
        self.button('Leave this group').click()
        self.msg('You have left Sample family.')
        self.page.wait_for_function('p=>!FAKE.docs[p]', arg=mine)
        expect(self.page.locator('.grp-card')).to_have_count(0)
        # and joining the same group again brings it back
        self.fill_join_again()
        expect(self.page.locator('.ghead')).to_contain_text('Sample family')

    def test_heart_reply_delete_and_hide(self):
        self.feed()
        post = self.page.locator('.post')

        def reply():
            box = self.page.locator('.replyin textarea')
            if not box.count():
                post.get_by_role('button', name=re.compile('^Reply')).click()
            box.fill('A new reply')
            self.button('Send').click()
        cases = [
            (lambda: post.locator('.react').first.click(), 'Your heart was not sent.', 'Your heart will be sent when'),
            (reply, 'Your reply was not sent.', 'Your reply will be sent when'),
            (lambda: self.button('Delete reply').first.click(), 'The reply was not deleted.', 'The reply will be deleted when'),
            (lambda: self.button('Hide').click(), 'The comment was not hidden.', 'The comment will be hidden when'),
        ]
        for act, no, later in cases:
            with self.subTest(no):
                self.mode('refused')
                act()
                self.msg(no)
                # offline: it says it is waiting, and a refusal later still comes through
                self.mode('hang')
                self.context.set_offline(True)
                act()
                self.msg(later)
                self.context.set_offline(False)
                self.answer('refused')
                self.msg(no)
                # slow, and then it works after all
                self.mode('slow')
                if no.startswith('Your reply'):
                    expect(self.page.locator('.replyin textarea')).to_have_value('A new reply')
                act()
                self.msg('taking longer than usual')
                self.answer('refused')
                self.msg(no)
        self.assertEqual(self.page.evaluate('FAKE.log.filter(x=>/posts|replies/.test(x))'), [])
        # the offline ones go out and the message goes away
        self.mode('hang')
        self.context.set_offline(True)
        post.locator('.react').first.click()
        self.msg('Your heart will be sent when')
        self.context.set_offline(False)
        self.answer()
        expect(self.page.locator('.gnow')).to_have_count(0)
        self.assertEqual(self.doc(f'groups/g1/posts/{self.today}_u2')['hearts'], ['u1'])

    def test_refused_reply_does_not_overwrite_a_new_one(self):
        self.feed()
        self.button('Reply · 1').click()
        self.page.locator('.replyin textarea').fill('First')
        self.mode('hang')
        self.button('Send').click()
        self.button('Reply · 2').click()
        self.page.locator('.replyin textarea').fill('Second')
        self.answer('refused')
        self.msg('Your reply was not sent.')
        expect(self.page.locator('.replyin textarea')).to_have_value('First\nSecond')

    def test_comment_that_could_not_be_shared(self):
        self.sign_in(family(self.today))
        self.mode('refused')
        self.page.evaluate("()=>SLAPP.openDay(SLAPP.todayKey(),'text')")
        box = self.page.locator('#view-today textarea:visible').first
        box.fill('My own made-up comment')
        box.blur()
        expect(self.page.locator('#dtShare')).to_contain_text('Your comment was not shared.')
        self.page.locator('.tabs [data-tab="groups"]').click()
        self.page.locator('.grp-card').click()
        expect(self.page.locator('#view-groups')).to_contain_text('Your comment was not shared.')
        self.mode('ok')
        self.button('Try again').click()
        expect(self.page.locator('.post')).to_have_count(2)
        expect(self.page.locator('#view-groups')).not_to_contain_text('was not shared')

    # ---- Settings and Today
    def test_sharing_choices(self):
        self.sign_in(family(self.today), tab=False)
        self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
        for id, was in (('#s-sh-comments', True), ('#s-sh-progress', True), ('#s-sh-bible', False), ('#s-sh-g-g1', True)):
            with self.subTest(id):
                box = self.page.locator(id)
                self.mode('refused')
                box.click()
                expect(self.page.locator('#shareNote')).to_contain_text('That choice was not saved.')
                expect(box).to_be_checked(checked=was)
                self.mode('hang')
                self.context.set_offline(True)
                box.click()
                expect(self.page.locator('#shareNote')).to_contain_text("You're offline. This choice will be saved when")
                expect(box).to_be_checked(checked=not was)
                self.context.set_offline(False)
                self.answer()
                expect(self.page.locator('#shareNote')).to_have_text('')
                expect(box).to_be_checked(checked=not was)
                self.mode('slow')
                box.click()
                expect(self.page.locator('#shareNote')).to_contain_text('taking longer than usual')
                self.answer()
                expect(self.page.locator('#shareNote')).to_have_text('')

    def test_two_quick_changes_and_a_refusal(self):
        self.sign_in(family(self.today), tab=False)
        self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
        self.mode('hang')
        box = self.page.locator('#s-sh-bible')
        box.click()
        box.click()
        box.click()
        self.answer('refused')
        expect(self.page.locator('#shareNote')).to_contain_text('That choice was not saved.')
        expect(box).not_to_be_checked()

    def test_name_in_settings(self):
        self.sign_in(family(self.today), tab=False)
        self.page.evaluate("()=>SLAPP.goSettings('shareSection')")
        name, note = self.page.locator('#s-myname'), self.page.locator('#nameNote')
        self.mode('refused')
        name.fill('Anna')
        name.press('Enter')
        expect(note).to_contain_text('Your name was not saved.')
        expect(name).to_have_value('Anna')
        self.mode('ok')
        self.button('Save name').click()
        expect(note).to_have_text('Saved.')
        self.assertEqual(self.doc('people/u1')['name'], 'Anna')
        self.mode('hang')
        self.context.set_offline(True)
        name.fill('Annie')
        name.press('Enter')
        expect(note).to_contain_text("You're offline. Your name will be saved when")
        self.context.set_offline(False)
        self.answer()
        expect(note).to_have_text('Saved.')
        name.fill(' ')
        name.press('Enter')
        expect(note).to_contain_text('cannot be empty')

    def test_private_day_and_group_choice_on_today(self):
        self.sign_in(family(self.today), tab=False)
        self.page.evaluate("()=>SLAPP.openDay(SLAPP.todayKey(),'text')")
        self.page.locator('#dtShare').get_by_role('button', name='Change').click()
        for id, was in (('#sh-g-g1', True), ('#sh-private', False)):
            with self.subTest(id):
                self.mode('refused')
                self.page.locator(id).click()
                expect(self.page.locator('#dtShareNote')).to_contain_text('That choice was not saved.')
                expect(self.page.locator(id)).to_be_checked(checked=was)
        self.mode('ok')
        self.page.locator('#sh-private').click()
        expect(self.page.locator('#dtShareNote')).to_have_text('')
        self.page.wait_for_function("d=>(FAKE.docs['people/u1'].privateDays||{})[d]===true", arg=self.today)

    def test_notification_choices(self):
        self.sign_in(family(self.today), tab=False)
        self.page.evaluate("()=>SLAPP.goSettings('notifySection')")
        note = self.page.locator('#remindNote')
        self.mode('refused')
        self.page.locator('#n-dt').select_option('08:00')
        expect(note).to_contain_text('That choice was not saved.')
        expect(self.page.locator('#n-dt')).to_have_value('07:00')
        self.page.locator('#n-hearts').click()
        expect(note).to_contain_text('That choice was not saved.')
        expect(self.page.locator('#n-hearts')).to_be_checked()
        self.mode('ok')
        self.page.locator('#n-dt').select_option('08:00')
        expect(note).to_have_text('')
        self.page.wait_for_function("FAKE.docs['people/u1'].notify&&FAKE.docs['people/u1'].notify.dailyText==='08:00'")

    def test_notification_buttons(self):
        self.context.grant_permissions(['notifications'])
        self.sign_in(family(self.today), tab=False)
        self.page.evaluate("()=>{Object.defineProperty(Notification,'permission',{get:()=>'granted'});localStorage.setItem('sl.push','\"abc\"');SLAPP.goSettings('notifySection');}")
        self.page.evaluate("()=>document.getElementById('notifySection').replaceWith(SLG.notifySection())")
        note = self.page.locator('#notifyNote')
        send = self.button('Send a test notification')
        self.mode('refused')
        send.click()
        expect(note).to_contain_text('The test was not sent.')
        self.context.set_offline(True)
        send.click()
        expect(note).to_contain_text("You're offline.")
        self.context.set_offline(False)
        self.mode('slow')
        send.click()
        expect(note).to_contain_text('taking longer than usual')
        self.answer('refused')
        expect(note).to_contain_text('The test was not sent.')
        self.mode('silent')
        send.click()
        expect(note).to_contain_text("hasn't answered yet")
        # turning off must not wait for the server
        self.button('Turn off on this device').click()
        expect(self.page.locator('.nstate')).to_contain_text('Off on this device.')

    def test_messages_are_read_aloud_and_focus_stays(self):
        self.sign_in()
        self.fill_start()
        self.mode('refused')
        b = self.button('Start the group')
        b.focus()
        self.page.keyboard.press('Enter')
        self.msg('The group was not started.')
        expect(self.page.locator('#slgLive')).to_contain_text('The group was not started.')
        expect(b).to_be_focused()


if __name__ == '__main__':
    unittest.main()
