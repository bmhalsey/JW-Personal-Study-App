/* Groups for family and friends, and notifications. Loaded after app.js.
   Everything here talks to Firebase directly and needs you to be signed in.
   What is shared: daily text comments (on unless you turn them off), your progress (streak,
   whether today's daily text is done, your reading path) and, only if you turn it on, the
   one-line summary of your Bible reading. Nothing else ever leaves your own account. */
(function(){
'use strict';
const A=window.SLAPP;
if(!A) return;
const {el,svg,$,todayKey,keyOf,parseKey,addDays,nz,cut}=A;

const G={
  started:false,cloud:null,uid:'',me:{},meLoaded:false,
  groups:{},members:{},posts:{},replies:{},subs:{},
  view:{mode:'list',gid:null,date:todayKey()},
  form:null,msg:'',msgAt:'',msgErr:false,msgBy:0,busy:false,doing:'',invite:null,replyOpen:null,replyDraft:{},personOpen:null,shareOpen:false,
  sent:{},progressSent:{},loaded:false,
  deny:{},loadErr:'',unsubs:[],opening:null,trying:null,gone:{},notes:{},shareErr:{},renameDraft:{},postsIn:{},tidied:{},meSure:false,newName:false,nameDraft:null,rulesText:'',
  wait:{slow:6000,stop:30000}
};
const DAYS_BACK=21;
const COLORS=['#1D6B68','#8F5609','#3D5A80','#6B4E9B','#A23E48','#4C7A34','#7A5C2E','#2E6F95'];
const CODE_CHARS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ICON_HEART='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
const ICON_PEOPLE='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="9" cy="9" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16.5" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M14.5 15c2.6-.6 5 .8 6 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

/* ---------- small helpers ---------- */
const fs=()=>G.cloud.fs;
const FV=()=>G.cloud.firebase.firestore.FieldValue;
function lsGet(k,d){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v;}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function colorFor(uid){let h=0;for(const c of String(uid)) h=(h*31+c.charCodeAt(0))>>>0;return COLORS[h%COLORS.length];}
function initial(name){return (nz(name)[0]||'?').toUpperCase();}
function avatar(uid,name,cls){return el('span',{class:'av'+(cls?' '+cls:''),style:'background:'+colorFor(uid),'aria-hidden':'true',text:initial(name)});}
function myName(){return nz(G.me.name);}
function share(){const s=G.me.share||{};return {comments:s.comments!==false,progress:s.progress!==false,bible:s.bible===true};}
function groupOn(gid){return !((G.me.groupsOff||{})[gid]);}
function dayPrivate(k){return !!((G.me.privateDays||{})[k]);}
function newCode(){
  const a=new Uint8Array(8);crypto.getRandomValues(a);
  return Array.from(a,x=>CODE_CHARS[x%CODE_CHARS.length]).join('');
}
const showCode=c=>String(c||'').slice(0,4)+'-'+String(c||'').slice(4);
const cleanCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
function inviteLink(code){return location.origin+location.pathname.replace(/[^/]*$/,'')+'?join='+code;}
function fmtTime(ms){try{return new Date(ms).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});}catch(e){return '';}}
function fmtLong(k){return parseKey(k).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});}
function sortedGroups(){return Object.values(G.groups).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));}
function recentDays(n){const out=[];for(let i=0;i<n;i++) out.push(keyOf(addDays(new Date(),-i)));return out;}

/* ---------- saving, and saying plainly how it went ---------- */
/* Nothing a button does here may end in silence. Two helpers cover every one of them:
   attempt() waits for the server to say yes, for things that change who is in what (start, join,
   leave, rename...). It never leaves a half-done change waiting on the device.
   queued() shows the change at once and lets it go out later, for small things such as a heart or
   a reply. Both say so when the save is refused, when there is no connection, and when it is slow. */
const offline=()=>navigator.onLine===false;
const codeOf=e=>String((e&&e.code)||'');
const refused=e=>codeOf(e).indexOf('permission')>=0;
/* The app's published rules always let you read your own name and your own groups. Being refused
   those means the database still has older rules, from before there were groups. */
const rulesOff=()=>!!(G.deny.people||G.deny.groups||G.deny.codes);
/* signing out in another tab also gets you refused, but that is not about the rules */
function signedOut(){try{return !G.cloud.firebase.auth().currentUser;}catch(e){return false;}}
const oldRules=e=>refused(e)&&!signedOut();
function explain(e,o){
  const c=codeOf(e),kept=o.kept?' What you typed is still here.':'';
  if(e&&e.say) return e.say;
  if(c==='no-answer'&&o.check) return o.not+' The server is not answering. Try again in a minute.';
  if(c==='no-answer') return "The server hasn't answered yet, so this may still go through. "+(o.maybe||'Wait a minute and check before you try again.')+kept;
  if(o.doing&&!o.check&&/unavailable|deadline|network/.test(c)) return "The app couldn't reach its server, so it isn't sure this was saved. Check your internet connection and try again."+kept;
  const why=refused(e)&&signedOut()?'You need to sign in again, under Settings.'
    :refused(e)?(rulesOff()?"The app's database refused it, because Groups still need one setup step. The top of the Groups page explains it.":"The app's server refused it. "+(o.hint||'If this keeps happening, tell the person who looks after the app.'))
    :c==='offline'?"You're offline. Connect to the internet and try again."
    :/unavailable|deadline|network/.test(c)?"The app couldn't reach its server. Check your internet connection and try again."
    :c.indexOf('unauthenticated')>=0?'You need to sign in again, under Settings.'
    :c.indexOf('exhausted')>=0?'The app has reached its limit for today. Try again tomorrow.'
    :c.indexOf('not-found')>=0?'It may have been deleted by someone else.'
    :'Something went wrong'+(c?' ('+c+')':'')+'. Try again in a moment.';
  return o.not+' '+why+kept;
}
const SLOW='This is taking longer than usual. Your connection may be slow. Still trying...';
/* at: where on the page the message goes, next to the button it is about */
function say(m,at,err,by){
  G.msg=m||'';G.msgAt=at||'';G.msgErr=!!err;G.msgBy=by||0;
  announce(G.msg);
  if(G.msg&&err&&A.tab()!=='groups') A.setStatus(G.msg,'err');
  render();
  const n=G.msg&&A.tab()==='groups'&&document.querySelector('#view-groups .gnow');
  if(n) n.scrollIntoView({block:'nearest'});
}
/* the page is redrawn with each message, so screen readers listen to this line instead */
function announce(m){
  let n=$('slgLive');
  if(!n){n=el('p',{class:'sr',id:'slgLive',role:'status'});document.body.append(n);}
  n.textContent='';
  if(m) setTimeout(()=>{n.textContent=m;},50);
}
/* messages in Settings and on Today, where the line stays on the page */
function note(id,text,err,done){
  G.notes[id]=done?null:{text:text,err:!!err};
  const n=$(id),seen=n&&n.offsetParent!==null;
  if(n){n.textContent=text;n.classList.toggle('err',!!err);}
  if(seen&&err) n.scrollIntoView({block:'nearest'});
  if(!seen&&err) A.setStatus(text,'err');
}
function noteEl(id){const t=G.notes[id];return el('p',{class:'hint gnote'+(t&&t.err?' err':''),id:id,role:'status',text:t?t.text:''});}
/* waits for an answer, but not for ever */
function limit(p,onSlow){
  let a,b;
  const stop=new Promise((_,no)=>{a=setTimeout(()=>{if(onSlow) onSlow();},G.wait.slow);b=setTimeout(()=>no({code:'no-answer'}),G.wait.stop);});
  const end=()=>{clearTimeout(a);clearTimeout(b);};
  p.then(end,end);
  return Promise.race([p,stop]).finally(end);
}
let tries=0,running=0;
/* news about something you have moved on from: shown, but without scrolling you to it */
function sayQuietly(m){G.msg=m;G.msgAt='';G.msgErr=false;G.msgBy=0;announce(m);render();}
/* where you are on the page, to tell whether you have gone on to something else since */
const spot=()=>[A.tab(),G.view.mode,G.view.gid,G.form];
const unmoved=was=>spot().every((x,i)=>x===was[i]);
/* moving around clears an old message, but never the one about a save that is still running */
function clearMsg(){if(!G.busy){G.msg='';G.msgBy=0;}}
/* o: at, doing, not, kept, hint, maybe (the words); run (the save);
   then (always, once it is saved), go (where to go next, if you are still where you were), said;
   landed: asks the server whether it was saved after all. On a weak signal the save can arrive and
   only its answer get lost; it is then tried again and refused, because it has already been done. */
async function attempt(o){
  if(G.busy){stillBusy(o.at);return;}
  if(offline()){say(explain({code:'offline'},o),o.at,true);return;}
  const n=++tries,was=spot();
  let over=false;
  running=n;G.busy=true;G.doing=o.doing;
  if(o.waits) G.trying=o;
  say(o.doing,o.at,false,n);
  const finish=o.finish=v=>{
    if(over) return;
    over=true;
    if(o.waits&&G.trying&&G.trying!==o) return;
    if(G.trying===o) G.trying=null;
    const here=unmoved(was);
    if(o.then) o.then(v);
    if(here&&o.go) o.go(v);
    else if(here) say(o.said,o.at);
    else if(!G.msg||G.msgBy===n) sayQuietly(o.said);
  };
  const landed=async e=>{
    if(!o.landed||(e&&e.say)) return false;
    try{return !!(await limit(o.landed()));}catch(x){return false;}
  };
  const p=(async()=>o.run())();
  let v,err=null;
  try{v=await limit(p,()=>say(SLOW,o.at,false,n));}catch(e){err=e||{};}
  const late=codeOf(err)==='no-answer';
  if(err&&!late&&await landed(err)){err=null;v=o.gid;}
  G.busy=false;
  if(!err){finish(v);return;}
  say(explain(err,o),o.at,true,n);
  if(late) p.then(finish,async e=>{
    if(await landed(e)) finish(o.gid);
    else if(!over&&G.msgBy===n&&!G.busy&&unmoved(was)) say(explain(e,o),o.at,true);
  });
}
/* a button tapped while another save is still running says so, instead of doing nothing */
function stillBusy(at){if(!G.msg||G.msgAt!==at) say(G.doing+' Please wait for that to finish, then try again.',at,false,running);}
function queued(o){
  const n=++tries;
  let told=false;
  const tell=(m,err,done)=>{if(o.tell) o.tell(m,err,done);else if(m||G.msgBy===n) say(m,o.at,err,n);};
  const wait=()=>{
    const off=offline(),m=off?"You're offline. "+o.later+" when you're connected again."+(G.cloud.persist?'':' Keep the app open until then.')
      :"This is taking longer than usual. It keeps trying by itself, so there's no need to tap again.";
    if(told!==m){told=m;tell(m);}
  };
  const slow=setTimeout(wait,G.wait.slow);
  const p=(async()=>o.run())();
  if(offline()) wait();
  return p.then(()=>{clearTimeout(slow);if(o.ok) o.ok();if(told||o.done) tell(o.done||'',false,true);},
    e=>{clearTimeout(slow);if(o.undo) o.undo();tell(explain(e,o),true);});
}

/* ---------- start, and listening for changes ---------- */
function start(){
  if(G.started) return;
  G.started=true;
  G.cloud=(window.DSL&&window.DSL.cloud)?window.DSL.cloud():null;
  pickUpInvite();
  launchLink();
  if(!G.cloud){badge();if(A.tab()==='groups') render();return;}
  G.uid=G.cloud.uid;
  /* groups must never get in the way of the rest of the app */
  try{listenAll();}catch(e){G.loaded=true;G.meLoaded=true;G.loadErr='Groups could not start on this device.';console.warn('Groups could not start',e);}
  if(G.invite&&A.tab()!=='groups') A.setTab('groups');
}
const peopleRef=()=>fs().doc('people/'+G.uid);
/* the database has answered: if it was refusing Groups before, drop those messages and go on */
function allowed(...keys){
  const was=rulesOff();
  keys.forEach(k=>{G.deny[k]=false;});
  if(!was||rulesOff()) return;
  if(G.msgErr) G.msg='';
  if(G.invite&&G.invite.state==='error') G.invite.state='';
}
function listenAll(){
  G.unsubs.forEach(u=>{try{u();}catch(e){}});
  /* hearing about metadata too: otherwise a server answer that matches the saved copy goes unheard */
  G.unsubs=[peopleRef().onSnapshot({includeMetadataChanges:true},s=>{
    G.me=(s.exists&&s.data())||{};
    /* nothing saved here and no answer yet: what you chose to share is not known, so share nothing */
    const first=!G.meLoaded;
    if(s.exists||!s.metadata.fromCache) G.meLoaded=true;
    if(!s.metadata.fromCache) allowed('people');
    if(!s.metadata.hasPendingWrites) meSaved=JSON.parse(JSON.stringify(G.me));
    if(!s.metadata.hasPendingWrites){syncProgress();}
    /* only choices the server has confirmed may take comments out: a saved copy can be out of date */
    G.meSure=!s.metadata.fromCache&&!s.metadata.hasPendingWrites;
    Object.keys(G.groups).forEach(gid=>tidyShares(gid));
    if(!G.notifyReady){G.notifyReady=true;setupNotify();}
    if(G.me.testResult&&testAt&&G.me.testResult.at>testAt&&A.tab()==='settings'){const b=$('notifySection');if(b) b.replaceWith(notifySection());}
    if(first&&G.meLoaded) Object.keys(G.groups).forEach(gid=>shareToday(gid));
    refreshToday();render();
  },e=>{G.meLoaded=true;G.deny.people=oldRules(e);render();}),
  fs().collection('groups').where('members','array-contains',G.uid).onSnapshot({includeMetadataChanges:true},snap=>{
    const next={};
    /* a group you have just left is off the list at once, even if this answer is a moment behind */
    if(!snap.metadata.fromCache) Object.keys(G.gone).forEach(id=>{if(!snap.docs.some(d=>d.id===id)) delete G.gone[id];});
    snap.docs.forEach(d=>{if(!G.gone[d.id]) next[d.id]=Object.assign({id:d.id},d.data());});
    Object.keys(G.subs).forEach(gid=>{if(!next[gid]) stopGroup(gid);});
    /* wait until a group you just started has reached the server before listening inside it */
    Object.keys(next).forEach(gid=>{if(!G.subs[gid]&&!snap.docs.find(d=>d.id===gid).metadata.hasPendingWrites) watchGroup(gid);});
    const weeklyBefore=JSON.stringify(Object.values(G.groups).map(g=>g.weekly||null));
    G.groups=next;G.loaded=true;G.loadErr='';G.fromCache=!!snap.metadata.fromCache;
    if(!G.fromCache) allowed('groups','codes');
    if(G.view.gid&&!G.groups[G.view.gid]) G.view={mode:'list',gid:null,date:todayKey()};
    if(JSON.stringify(Object.values(G.groups).map(g=>g.weekly||null))!==weeklyBefore) A.refreshPlan();
    syncProgress();refreshToday();
    if(G.trying&&!G.busy&&G.groups[G.trying.gid]) G.trying.finish(G.trying.gid);
    else if(G.opening&&G.groups[G.opening.gid]){
      if(G.view.mode==='list'&&!G.form) goTo(G.opening.gid,G.opening.mode);
      else{const name=G.groups[G.opening.gid].name;G.opening=null;sayQuietly(name+' is ready. You will find it on the Groups page.');}
    }else render();
    badge();tryPendingOpen();
  },e=>{G.loaded=true;G.deny.groups=oldRules(e);G.loadErr=G.deny.groups?'':explain(e,{not:'Your groups could not be loaded.'});render();})];
}
function watchGroup(gid){
  const since=keyOf(addDays(new Date(),-DAYS_BACK));
  const base=fs().collection('groups').doc(gid);
  G.members[gid]={};G.posts[gid]={};G.replies[gid]={};
  G.subs[gid]=[];
  /* a listener can be refused for a moment while a group you just started or joined is still
     saving; try again shortly while you are still in the group */
  const listen=(key,q,i,tries)=>{
    G.subs[gid][i]=q.onSnapshot({includeMetadataChanges:key==='posts'},snap=>{
      const m={};snap.docs.forEach(d=>{m[d.id]=Object.assign({id:d.id},d.data());});
      G[key][gid]=m;
      if(key==='posts'&&!snap.metadata.fromCache&&!G.postsIn[gid]){G.postsIn[gid]=true;shareToday(gid);if(G.newName) renameShares(gid);tidyShares(gid);}
      render();badge();
    },()=>{setTimeout(()=>{if(G.subs[gid]&&G.groups[gid]&&tries<20) listen(key,q,i,tries+1);},1500*Math.min(1+tries,6));});
  };
  const on=(key,q)=>listen(key,q,G.subs[gid].length,0);
  on('members',base.collection('members'));
  on('posts',base.collection('posts').where('date','>=',since));
  on('replies',base.collection('replies').where('date','>=',since));
}
function stopGroup(gid){
  (G.subs[gid]||[]).forEach(u=>{try{u();}catch(e){}});
  delete G.subs[gid];delete G.members[gid];delete G.posts[gid];delete G.replies[gid];delete G.postsIn[gid];delete G.tidied[gid];
}
function refreshToday(){const b=$('dtShare');if(b) paintShare(b,b.dataset.date||todayKey());}

/* ---------- invites: links look like …/?join=K7MQ4RXA ---------- */
function pickUpInvite(){
  try{
    const u=new URL(location.href),c=cleanCode(u.searchParams.get('join'));
    if(c.length===8){lsSet('sl.invite',c);u.searchParams.delete('join');history.replaceState(null,'',u.pathname+(u.search||'')+u.hash);}
  }catch(e){}
  const c=lsGet('sl.invite','');
  G.invite=c?{code:c,name:'',gid:'',typed:'',state:''}:null;
  if(G.invite&&!G.cloud) A.setTab('groups');
}
/* inv.state: '' not looked up yet, looking, ok, bad (no such code), error (could not find out) */
async function lookUpInvite(){
  const inv=G.invite;
  if(!inv||inv.state||!G.cloud) return;
  inv.state='looking';inv.say='Checking your invite...';
  try{
    if(offline()) throw {code:'offline'};
    const s=await limit(readCode(inv.code),()=>{inv.say=SLOW;announce(SLOW);render();});
    if(!s.exists) inv.state='bad';
    else{
      inv.gid=s.data().gid;inv.name=s.data().name||'a group';inv.state='ok';
      if(G.groups[inv.gid]){if(G.invite===inv) clearInvite();openFeed(inv.gid);return;}
    }
  }catch(e){inv.state='error';inv.say=explain(e,{not:'Your invite could not be checked.',check:true});}
  if(inv.state==='error') announce(inv.say);
  render();
}
/* anyone signed in may look up a code they were given, so a refusal means older rules */
async function readCode(code){
  try{return await fs().collection('codes').doc(code).get({source:'server'});}
  catch(e){if(oldRules(e)) G.deny.codes=true;throw e;}
}
window.addEventListener('online',()=>{const i=G.invite;if(i&&i.state==='error'){i.state='';render();lookUpInvite();}});
function clearInvite(){G.invite=null;lsSet('sl.invite','');}

/* ---------- create, join, leave ---------- */
const nameLine='Add your name first, so people know who you are.';
/* your name goes out together with the group, so either both are saved or neither is */
function putName(t,name){if(name!==myName()) t.set(peopleRef(),{name:name},{merge:true});}
const groupRef=gid=>fs().collection('groups').doc(gid),codeRef=c=>fs().collection('codes').doc(c);
/* is this account in the group, as far as the server knows right now? Throws if it cannot tell.
   You can always read your own name, so if only the group is refused, you are not in it. */
async function inGroup(gid){
  try{const s=await groupRef(gid).get({source:'server'});return s.exists&&(s.data().members||[]).indexOf(G.uid)>=0;}
  catch(e){if(!refused(e)) throw e;await peopleRef().get({source:'server'});return false;}
}
/* opens a group, or waits a moment for a group you just started or joined to arrive */
function goTo(gid,mode){
  if(!G.groups[gid]){G.opening={gid:gid,mode:mode};say('Done. Opening the group...');if(G.loadErr||rulesOff()) listenAll();
    const wait=G.opening;
    setTimeout(()=>{if(G.opening===wait&&!G.groups[gid]) say('The group is ready, but the app is having trouble loading it. It will show here as soon as it connects again.');},G.wait.slow);
    return;}
  if(mode==='feed'&&A.tab()==='groups'){openFeed(gid);return;}
  G.opening=null;G.view={mode:mode,gid:gid,date:todayKey()};say('');badge();
  if(A.tab()==='groups') window.scrollTo(0,0);
}
function createGroup(f){
  const gname=cut(f.gname,60),name=cut(f.name||myName(),40);
  if(!gname){say('Give the group a name first.','create',true);return;}
  if(!name){say(nameLine,'create',true);return;}
  /* the same ids on every try, so trying again after a slow answer can never make two groups */
  if(!f.gid){f.gid=fs().collection('groups').doc().id;f.gcode=newCode();f.at=Date.now();}
  const then=()=>{G.me.name=name;if(G.form===f) G.form=null;writeMember(f.gid,true);},go=()=>goTo(f.gid,'manage');
  if(G.groups[f.gid]){then();go();return;}
  attempt({at:'create',doing:'Starting the group...',not:'The group was not started.',kept:true,maybe:'If the group does not appear here in a minute, tap Start the group again.',
    waits:true,gid:f.gid,then:then,go:go,said:gname+' is ready. You will find it on the Groups page.',landed:()=>inGroup(f.gid),
    run:()=>fs().runTransaction(async t=>{
      putName(t,name);
      t.set(groupRef(f.gid),{name:gname,owner:G.uid,members:[G.uid],code:f.gcode,createdAt:f.at});
      t.set(codeRef(f.gcode),{gid:f.gid,name:gname});
    })});
}
/* joining with a typed code, or from an invite link */
function joinGroup(code,typed,at,title){
  code=cleanCode(code);
  const name=cut(typed||myName(),40);
  if(code.length!==8){say('A group code has 8 letters and numbers, like K7MQ-4RXA.',at,true);return;}
  if(!name){say(nameLine,at,true);return;}
  const form=G.form,o={at:at,doing:'Joining '+(title||'the group')+'...',not:'You have not joined the group.',kept:true,
    waits:true,said:'You have joined '+(title||'the group')+'. You will find it on the Groups page.',
    landed:()=>o.gid?inGroup(o.gid):false,
    then:gid=>{
      G.me.name=name;
      if(G.invite&&G.invite.code===code) clearInvite();
      if(at==='join'&&G.form===form) G.form=null;
      writeMember(gid,true);
    },
    go:gid=>goTo(gid,'feed'),
    hint:'The code may have been changed, or the group may be full. Ask for a new link or code.',
    maybe:'If the group does not appear here in a minute, try again.',
    run:async()=>{
      const s=await readCode(code);
      if(!s.exists) throw {say:"That code didn't work. Check it, or ask for a new one."};
      const gid=s.data().gid;
      delete G.gone[gid];
      o.gid=gid;
      if(!G.groups[gid]) await fs().runTransaction(async t=>{putName(t,name);t.update(groupRef(gid),{members:FV().arrayUnion(G.uid),lastJoin:code});});
      return gid;
    }};
  attempt(o);
}
/* the group as the server has it right now, for changes that depend on who is in it */
async function groupNow(t,gid){
  const s=await t.get(groupRef(gid));
  if(!s.exists) throw {code:'not-found'};
  return s.data();
}
function leaveGroup(gid){
  const g=G.groups[gid];
  if(!g) return;
  const alone=g.owner===G.uid&&!(g.members||[]).some(u=>u!==G.uid);
  if(!confirm(alone?'You are the only one in '+g.name+'. Leaving deletes the group. Continue?'
    :'Leave '+g.name+'? Your comments are removed from it.')) return;
  const base=groupRef(gid);
  let more=[],clean=false;
  attempt({at:'leave:'+gid,doing:'Leaving '+g.name+'...',not:'You have not left '+g.name+'.',landed:async()=>!(await inGroup(gid)),
    run:async()=>{
      /* everything you wrote there, not only the last weeks shown here */
      const mine=(await base.collection('posts').where('uid','==',G.uid).get({source:'server'})).docs.map(d=>base.collection('posts').doc(d.id));
      more=mine.slice(400);
      await fs().runTransaction(async t=>{
        const now=await groupNow(t,gid),others=(now.members||[]).filter(u=>u!==G.uid),owner=now.owner===G.uid;
        /* all in one: a refusal never costs you your comments, and leaving never leaves them behind */
        mine.slice(0,400).forEach(r=>t.delete(r));
        t.delete(base.collection('members').doc(G.uid));
        if(owner&&!others.length){t.delete(codeRef(now.code));t.delete(base);}
        else if(owner) t.update(base,{owner:others[0],members:others});
        else t.update(base,{members:FV().arrayRemove(G.uid)});
      });
      clean=true;
    },
    said:'You have left '+g.name+'.',
    then:()=>{
      /* already out (removed by someone else, say): your own comments can still be taken back */
      if(!clean) more=more.concat(Object.values(G.posts[gid]||{}).filter(p=>p.uid===G.uid).map(p=>base.collection('posts').doc(p.id)));
      more.forEach(r=>r.delete().catch(()=>{}));
      G.gone[gid]=true;stopGroup(gid);delete G.groups[gid];
      /* so joining again shares afresh */
      delete G.progressSent[gid];Object.keys(G.sent).forEach(k=>{if(k.indexOf(gid+'/')===0) delete G.sent[k];});
      if(G.view.gid===gid) G.view={mode:'list',gid:null,date:todayKey()};
      refreshToday();badge();
    }});
}
function removePerson(gid,uid){
  const g=G.groups[gid],m=(G.members[gid]||{})[uid],who=(m&&m.name)||'this person',Who=who.charAt(0).toUpperCase()+who.slice(1);
  if(!g||!confirm('Remove '+who+' from '+g.name+'?')) return;
  attempt({at:'people:'+gid,doing:'Removing '+who+'...',not:Who+' was not removed from '+g.name+'.',said:Who+' was removed from '+g.name+'.',
    run:()=>fs().runTransaction(async t=>{
      t.delete(groupRef(gid).collection('members').doc(uid));
      t.update(groupRef(gid),{members:FV().arrayRemove(uid)});
    })});
}
function makeNewCode(gid){
  const g=G.groups[gid];
  if(!g||!confirm('Make a new code? The old code and invite link stop working.')) return;
  const code=newCode();
  attempt({at:'code:'+gid,doing:'Making a new code...',not:'The code for '+g.name+' was not changed. The old one still works.',said:g.name+' has a new code. The old one no longer works.',maybe:'Check the code here in a minute before you share it.',
    run:()=>fs().runTransaction(async t=>{
      const now=await groupNow(t,gid);
      if(now.code===code) return;   /* saved the first time, only the answer was lost */
      t.delete(codeRef(now.code));
      t.update(groupRef(gid),{code:code});
      t.set(codeRef(code),{gid:gid,name:now.name});
    })});
}
function renameGroup(gid,typed){
  const g=G.groups[gid],name=cut(typed,60);
  if(!g) return;
  if(!name){say('Type a name for the group first.','rename:'+gid,true);return;}
  if(name===g.name){delete G.renameDraft[gid];say('That is already the name.','rename:'+gid);return;}
  attempt({at:'rename:'+gid,doing:'Saving the name...',not:'The name of '+g.name+' was not changed.',kept:true,said:'Saved.',
    run:()=>fs().runTransaction(async t=>{
      const now=await groupNow(t,gid);
      t.update(groupRef(gid),{name:name});
      t.update(codeRef(now.code),{name:name});
    }),
    then:()=>{if(G.groups[gid]) G.groups[gid].name=name;if(cut(G.renameDraft[gid],60)===name) delete G.renameDraft[gid];}});
}

/* ---------- what you share ---------- */
let dayTimer=null,progTimer=null;
const dirtyDays=new Set();
function dayChanged(day){
  if(!G.cloud||!day) return;
  dirtyDays.add(day.date);
  clearTimeout(dayTimer);
  dayTimer=setTimeout(()=>{dirtyDays.forEach(k=>syncShares(k));dirtyDays.clear();},1500);
  progressChanged();
}
function progressChanged(){
  if(!G.cloud) return;
  clearTimeout(progTimer);
  progTimer=setTimeout(syncProgress,2000);
}
/* daily text comment (and, if chosen, the Bible reading line) for one day, in each group */
/* only: {add: group id} adds what that group does not have yet, and changes nothing else;
   {gid} one group; {kind} only 'dt' or 'bible'; {have: true} only what is already in the group */
function syncShares(k,only){
  if(!G.cloud||!G.meLoaded||!myName()) return;
  if(recentDays(8).indexOf(k)<0) return;
  const day=A.day(k),sh=share();
  const t=day&&day.text,b=day&&day.bible;
  const o=only||{},add=o.add||'',one=add||o.gid;
  sortedGroups().forEach(g=>{
    if(one&&g.id!==one) return;
    const on=groupOn(g.id)&&!dayPrivate(k);
    const want=[
      {id:k+'_'+G.uid,kind:'dt',text:on&&sh.comments?nz(t&&t.note):'',ref:t?nz(t.ref):''},
      {id:k+'_'+G.uid+'_b',kind:'bible',text:on&&sh.bible?nz(b&&b.line):'',ref:b?nz(b.ref):''}];
    want.forEach(w=>{
      const have=(G.posts[g.id]||{})[w.id],key=g.id+'/'+w.id;
      if(o.kind&&w.kind!==o.kind) return;
      if(add&&(have||!w.text)) return;
      if(o.have&&!have&&!G.sent[key]) return;
      const sig=w.text?w.text+'|'+w.ref+'|'+myName():'';
      if(G.sent[key]===sig) return;
      if(!w.text&&!have&&G.sent[key]===undefined) return;
      if(have&&w.text&&have.text===w.text&&(have.ref||'')===w.ref&&have.name===myName()){G.sent[key]=sig;return;}
      G.sent[key]=sig;delete G.shareErr[key];
      const ref=fs().collection('groups').doc(g.id).collection('posts').doc(w.id);
      (w.text?ref.set({uid:G.uid,name:myName(),date:k,kind:w.kind,text:w.text,ref:w.ref,updatedAt:Date.now()},{merge:true}):ref.delete())
        .catch(e=>{
          delete G.sent[key];
          G.shareErr[key]={day:k,gone:!w.text,say:w.text.length>4000?'Your comment was not shared. It is over 4,000 letters, which is too long for a group.'
            :explain(e,{not:w.text?'Your comment was not shared.':'Your comment could not be taken out of the group.'})};
          refreshToday();render();
        });
    });
  });
}
/* when a group opens: today's comment, if it is not there yet (you wrote it before you joined, say).
   Only ever adds, and never while you are typing (that is shared when you finish). Comments from
   earlier days wait for you to tap Share it. */
function shareToday(gid){
  const ae=document.activeElement,t=$('view-today');
  if(G.postsIn[gid]&&!dirtyDays.size&&!(t&&ae&&t.contains(ae)&&/^(TEXTAREA|INPUT)$/.test(ae.tagName))) syncShares(todayKey(),{add:gid});
}
/* what went wrong sharing one day's comments with a group, if anything did */
function shareProblem(gid,k,goneOnly){
  for(const id of [k+'_'+G.uid,k+'_'+G.uid+'_b']){
    const x=G.shareErr[gid+'/'+id];
    if(x&&(x.gone?(G.posts[gid]||{})[id]:!goneOnly)) return x.say;
  }
  return '';
}
/* one sharing choice changed: the last days follow it, and nothing else is shared along with it */
function resync(only){recentDays(8).forEach(k=>syncShares(k,only));}
/* your new name on what is already in the groups; comments that are not there stay yours */
function renameShares(gid){resync({have:true,gid:gid});}
function newName(){G.newName=true;renameShares();syncProgress();}
/* takes out everything of yours that your choices no longer allow in this group, however old, and
   also what was left because a choice changed while the group was still loading or you were offline */
async function tidyShares(gid){
  if(!G.cloud||!G.meSure||!G.postsIn[gid]||!G.groups[gid]) return;
  const off=p=>{const sh=share();return !groupOn(gid)||!(p.kind==='bible'?sh.bible:sh.comments)||dayPrivate(p.date);};
  const kinds=['dt','bible'].filter(kind=>off({kind:kind})),sig=JSON.stringify([kinds,G.me.privateDays||{}]);
  if(G.tidied[gid]===sig) return;
  G.tidied[gid]=sig;
  const posts=groupRef(gid).collection('posts');
  const left=async()=>{
    const found={};
    Object.values(G.posts[gid]||{}).forEach(p=>{if(p.uid===G.uid) found[p.id]=p;});
    for(const kind of kinds) (await posts.where('uid','==',G.uid).where('kind','==',kind).get({source:'server'})).docs.forEach(d=>{found[d.id]=Object.assign({id:d.id},d.data());});
    /* asked again now: you may have turned it back on while the answer was on its way */
    return Object.values(found).filter(off);
  };
  try{
    const out=await left();
    let bad=null;
    await Promise.all(out.map(p=>{
      G.sent[gid+'/'+p.id]='';
      return posts.doc(p.id).delete().catch(e=>{delete G.sent[gid+'/'+p.id];bad=e;});
    }));
    /* refused also means "already gone" (taken out on another device), so look before saying anything */
    if(bad&&(await left()).length) throw bad;
  }catch(e){
    if(G.tidied[gid]===sig) delete G.tidied[gid];   /* tried again when the server next answers */
    console.warn('Could not take out older comments',codeOf(e));
    if(refused(e)&&G.groups[gid]) note('shareNote',explain(e,{not:'Some of your comments could not be taken out of '+G.groups[gid].name+'.'}),true);
  }
}
function progressDoc(){
  const sh=share(),t=todayKey(),y=keyOf(addDays(new Date(),-1));
  const doneOn=(key)=>{const a=A.day(t),b=A.day(y);return a&&a[key]&&a[key].done?t:(b&&b[key]&&b[key].done?y:'');};
  const o={name:myName(),color:colorFor(G.uid),shares:sh.progress};
  if(sh.progress){
    const r=A.readInfo();
    Object.assign(o,{streak:A.streak('text'),dtDate:doneOn('text'),bibleDate:doneOn('bible'),path:r.label,read:r.read,total:r.total});
  }
  return o;
}
async function writeMember(gid,force){
  if(!G.meLoaded) return;   /* not known yet whether you share your progress; sent once it is */
  const o=progressDoc(),sig=JSON.stringify(o);
  if(!force&&G.progressSent[gid]===sig) return;
  G.progressSent[gid]=sig;
  try{await fs().collection('groups').doc(gid).collection('members').doc(G.uid).set(Object.assign(o,{updatedAt:Date.now()}));}
  catch(e){delete G.progressSent[gid];console.warn('Could not share progress',e&&e.code);}
}
function syncProgress(){
  if(!G.cloud||!G.meLoaded||!myName()) return;
  sortedGroups().forEach(g=>writeMember(g.id));
}
/* Your name, switches and notification choices. They take effect here at once and go out by
   themselves; if one is refused it goes back to what the server has, and says so.
   o: note (where the message goes), not, redraw, kept, done */
let meSaved={},meNo=0;
const meLast={};
function setIn(o,path,v){
  const last=path.length-1;
  for(let i=0;i<last;i++) o=(o[path[i]]=Object.assign({},o[path[i]]||{}));
  if(v===undefined) delete o[path[last]];else o[path[last]]=v;
}
const getIn=(o,path)=>path.reduce((a,k)=>a==null?undefined:a[k],o);
function savePeople(patch,o){
  const no=++meNo,parts=[];
  Object.keys(patch).forEach(k=>{
    const v=patch[k];
    if(v&&typeof v==='object'&&!Array.isArray(v)) Object.keys(v).forEach(j=>parts.push([[k,j],v[j]]));
    else parts.push([[k],v]);
  });
  parts.forEach(([path,v])=>{setIn(G.me,path,v);meLast[path.join('/')]=no;});
  const last=()=>parts.filter(([path])=>meLast[path.join('/')]===no);
  return queued({not:o.not||'That choice was not saved.',later:o.kept?'Your name will be saved':'This choice will be saved',kept:o.kept,done:o.done,
    tell:(m,err,done)=>{if(last().length) note(o.note,m,err,done);},
    run:()=>{note(o.note,'',false,true);return peopleRef().set(patch,{merge:true});},
    ok:()=>{parts.forEach(([path,v])=>setIn(meSaved,path,v));if(o.saved) o.saved();},
    /* a later change to the same thing has its own answer coming */
    undo:()=>{last().forEach(([path])=>setIn(G.me,path,getIn(meSaved,path)));if(o.redraw) o.redraw();}});
}
/* the week's Meeting Workbook reading, shared so one person enters it for everyone */
function weekly(wk){
  let best=null;
  sortedGroups().forEach(g=>{const w=g.weekly;if(w&&w.week===wk&&nz(w.text)&&(!best||(w.at||0)>(best.at||0))) best=w;});
  return best?{text:best.text,name:best.by===G.uid?'you':best.name,at:best.at}:null;
}
let weeklyTimer=null;
function shareWeekly(wk,text){
  if(!G.cloud||!text) return;
  clearTimeout(weeklyTimer);
  weeklyTimer=setTimeout(()=>{
    sortedGroups().forEach(g=>{
      if(g.weekly&&g.weekly.week===wk&&g.weekly.text===text) return;
      fs().collection('groups').doc(g.id).update({weekly:{week:wk,text:cut(text,80),by:G.uid,name:myName()||'Someone',at:Date.now()}}).catch(()=>{});
    });
  },1500);
}

/* ---------- hearts and replies ---------- */
const postRef=(gid,p)=>groupRef(gid).collection('posts').doc(p.id);
const notInGroup='You may no longer be in this group, or the comment may be gone.';
function toggleHeart(gid,p){
  const on=(p.hearts||[]).indexOf(G.uid)>=0;
  queued({at:'post:'+p.id,not:on?'Your heart was not removed.':'Your heart was not sent.',later:on?'Your heart will be removed':'Your heart will be sent',hint:notInGroup,
    run:()=>postRef(gid,p).update({hearts:on?FV().arrayRemove(G.uid):FV().arrayUnion(G.uid)})});
}
function sendReply(gid,p,text){
  text=nz(text);
  if(!text){say('Write something first.','post:'+p.id);return;}
  if(!myName()){say('Add your name first, under Settings, Groups and sharing. What you typed is still here.','post:'+p.id,true);return;}
  /* close the box straight away; the reply shows as soon as it is saved on this device */
  G.replyDraft[p.id]='';G.replyOpen=null;say('');
  queued({at:'post:'+p.id,not:'Your reply was not sent.',later:'Your reply will be sent',kept:true,hint:notInGroup,
    run:()=>groupRef(gid).collection('replies').add({uid:G.uid,name:myName(),text:text.slice(0,2000),at:Date.now(),date:p.date,postId:p.id,postUid:p.uid}),
    undo:()=>{const d=G.replyDraft[p.id];G.replyDraft[p.id]=d?text+'\n'+d:text;if(!G.replyOpen) G.replyOpen=p.id;}});
}
function deleteReply(gid,r){
  if(!confirm('Delete this reply?')) return;
  queued({at:'post:'+r.postId,not:'The reply was not deleted.',later:'The reply will be deleted',run:()=>groupRef(gid).collection('replies').doc(r.id).delete()});
}
function setHidden(gid,p,hidden){
  queued({at:'post:'+p.id,not:hidden?'The comment was not hidden.':'The comment is still hidden.',later:hidden?'The comment will be hidden':'The comment will show again',
    run:()=>postRef(gid,p).update({hidden:hidden})});
}

/* ---------- the "new" badge on the Groups tab ---------- */
/* replies to your comments (or under ones you replied to) and new hearts, since you last looked */
function unseen(gid){
  const seen=lsGet('sl.seen',{})[gid]||0,hs=lsGet('sl.hearts',{});
  const reps=Object.values(G.replies[gid]||{});
  const mineThreads=new Set(reps.filter(r=>r.uid===G.uid).map(r=>r.postId));
  let n=reps.filter(r=>r.uid!==G.uid&&(r.at||0)>seen&&(r.postUid===G.uid||mineThreads.has(r.postId))).length;
  Object.values(G.posts[gid]||{}).forEach(p=>{
    if(p.uid!==G.uid) return;
    const others=(p.hearts||[]).filter(u=>u!==G.uid).length;
    n+=Math.max(0,others-(hs[gid+'/'+p.id]||0));
  });
  return n;
}
function markSeen(gid){
  const s=lsGet('sl.seen',{});s[gid]=Date.now();lsSet('sl.seen',s);
  const hs=lsGet('sl.hearts',{});
  Object.values(G.posts[gid]||{}).forEach(p=>{if(p.uid===G.uid) hs[gid+'/'+p.id]=(p.hearts||[]).filter(u=>u!==G.uid).length;});
  lsSet('sl.hearts',hs);
}
function badge(){
  const tab=document.querySelector('.tabs [data-tab="groups"]');
  if(!tab) return;
  let n=0;
  sortedGroups().forEach(g=>{if(!(A.tab()==='groups'&&G.view.mode==='feed'&&G.view.gid===g.id)) n+=unseen(g.id);});
  if(G.invite) n=Math.max(n,1);
  let b=tab.querySelector('.badge');
  if(!n){if(b) b.remove();tab.setAttribute('aria-label','Groups');return;}
  if(!b){b=el('span',{class:'badge','aria-hidden':'true'});tab.append(b);}
  b.textContent=n>9?'9+':String(n);
  tab.setAttribute('aria-label','Groups, '+n+' new');
}

/* ---------- drawing the Groups tab ---------- */
function render(){
  if(A.tab()!=='groups') return;
  const box=$('view-groups');
  if(!box) return;
  /* keep the cursor and anything typed when the page redraws */
  const ae=document.activeElement,focusId=ae&&box.contains(ae)&&ae.id;
  const sel=focusId&&typeof ae.selectionStart==='number'?[ae.selectionStart,ae.selectionEnd]:null;
  let kids;
  if(!G.cloud) kids=signedOutView();
  else if(G.view.mode==='feed'&&G.groups[G.view.gid]) kids=feedView(G.view.gid);
  else if(G.view.mode==='manage'&&G.groups[G.view.gid]) kids=manageView(G.view.gid);
  else kids=listView();
  box.replaceChildren(...kids.filter(Boolean));
  /* whatever the message was about is not on the page any more: show it at the top */
  if(G.msg&&G.cloud&&!box.querySelector('.gnow')) box.prepend(el('p',{class:'gmsg gnow'+(G.msgErr?' err':''),text:G.msg}));
  if(focusId){const n=document.getElementById(focusId);if(n){n.focus({preventScroll:true});if(sel&&n.setSelectionRange) try{n.setSelectionRange(sel[0],sel[1]);}catch(e){}}}
}
function show(){
  if(G.view.mode==='feed'&&G.view.gid) markSeen(G.view.gid);
  /* the rules may have been published since: look again each time the tab opens */
  if(G.cloud&&(rulesOff()||G.loadErr)&&!G.busy) listenAll();
  render();badge();lookUpInvite();
}
function msgEl(at){return G.msg&&G.msgAt===(at||'')?el('p',{class:'gmsg gnow'+(G.msgErr?' err':''),text:G.msg}):null;}
/* a button that saves: it stays put, and keeps the cursor, while a save is on its way */
function saveBtn(id,cls,text,fn,at){return el('button',{type:'button',class:cls,id:id,'aria-disabled':G.busy?'true':null,onclick:()=>{if(G.busy) stillBusy(at);else fn();}},text);}
function signedOutView(){
  return [
    el('section',{class:'gcard'},
      G.invite?el('p',{},el('b',{text:"You've been invited to join a group."}),' Sign in, or create an account, to join it.'):null,
      el('p',{text:"Study alongside family and friends. Each group sees the daily text comments you share, and how everyone's doing. Your personal study, prayer list and other notes are never shared."}),
      el('p',{class:'hint',text:'Groups need you to be signed in, so the app can keep everyone in step.'}),
      el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>A.goSettings('syncSection')},'Sign in or create an account')))];
}
function nameField(id,val,keep){
  if(myName()) return null;
  const i=el('input',{type:'text',id:id,autocomplete:'given-name',maxlength:'40',placeholder:'For example, Brandon'});
  i.value=val||'';
  i.addEventListener('input',()=>keep(i.value));
  return A.labeled('Your name, as others in the group will see it',i);
}
/* shown when the database still has rules from before there were groups */
function setupCard(){
  if(!G.rulesText&&!G.rulesAsked){
    G.rulesAsked=true;
    fetch('firestore.rules').then(r=>r.ok?r.text():'').then(t=>{if(t.indexOf('rules_version')===0) G.rulesText=t;else G.rulesAsked=false;}).catch(()=>{G.rulesAsked=false;});
  }
  const link='https://github.com/bmhalsey/JW-Personal-Study-App/blob/main/firestore.rules';
  const copy=async()=>{
    try{if(!G.rulesText) throw 0;await navigator.clipboard.writeText(G.rulesText);say('The rules are copied. Now open Firebase.','setup');}
    catch(e){say('The rules could not be copied here. Open the file with the link below and copy it there.','setup',true);}
  };
  return el('section',{class:'gcard gsetup'},
    el('h3',{text:'Groups need one setup step'}),
    el('p',{text:"The app's database is turning Groups away, because its newest rules have not been published yet. Until then nobody can start or join a group. Your own notes still save as usual."}),
    el('details',{open:G.setupOpen===true,ontoggle:e=>{G.setupOpen=e.target.open;}},el('summary',{id:'g-setuphow',text:'How to publish the rules'}),
      el('p',{class:'hint',text:'This is for the person who set up the app. It takes about five minutes and is easiest on a computer.'}),
      el('ol',{},
        el('li',{text:'Tap Copy the rules.'}),
        el('li',{text:'Tap Open Firebase, and sign in with the Google account that set up the app.'}),
        el('li',{text:'On the Rules page, select everything in the box, delete it, and paste.'}),
        el('li',{text:'Tap Publish.'}),
        el('li',{text:'Come back here and tap Check again. It can take a minute or two to work.'})),
      el('div',{class:'gbtns'},
        el('button',{type:'button',class:'btn ghost',id:'g-copyrules',onclick:copy},'Copy the rules'),
        el('a',{class:'btn ghost',target:'_blank',rel:'noopener',href:'https://console.firebase.google.com/project/'+encodeURIComponent(G.cloud.projectId||'_')+'/firestore/databases/-default-/rules'},'Open Firebase')),
      el('p',{class:'hint'},el('a',{target:'_blank',rel:'noopener',href:link},'See the rules file'))),
    msgEl('setup'),
    el('div',{class:'actions'},saveBtn('g-check','btn','Check again',checkAgain,'setup')));
}
function checkAgain(){
  attempt({at:'setup',doing:'Checking...',not:'Your groups could not be checked.',check:true,
    run:async()=>{
      try{
        await peopleRef().get({source:'server'});
        await fs().collection('groups').where('members','array-contains',G.uid).get({source:'server'});
        await readCode('AAAAAAAA');
      }catch(e){throw oldRules(e)?{say:'Not yet. The database is still refusing Groups. If you have just published the rules, wait a minute or two and check again.'}:e;}
    },
    said:'Groups are ready.',
    then:()=>{
      G.deny={};G.loadErr='';listenAll();
      if(G.invite&&G.invite.state==='error') G.invite.state='';
    }});
}
function listView(){
  const kids=[
    el('p',{class:'hint gintro',text:"Study alongside family and friends. Each group sees the daily text comments you share, and how everyone's doing."}),msgEl()];
  if(rulesOff()) kids.push(setupCard());
  else if(G.loadErr) kids.push(el('section',{class:'gcard'},el('p',{text:G.loadErr}),msgEl('setup'),el('div',{class:'actions'},saveBtn('g-check','btn ghost','Check again',checkAgain,'setup'))));
  const inv=G.invite;
  if(inv){
    if(!inv.state) lookUpInvite();
    const notNow=saveBtn('g-inv-no','btn ghost','Not now',()=>{clearInvite();render();badge();},'invite');
    if(!inv.state||inv.state==='looking') kids.push(el('section',{class:'gcard'},el('p',{text:inv.say||'Checking your invite...'})));
    else if(inv.state==='error') kids.push(el('section',{class:'gcard'},el('p',{class:'gmsg err',text:inv.say}),el('p',{class:'hint',text:'Your invite is kept here, so you can try again later.'}),
      el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>{inv.state='';render();}},'Try again'),notNow)));
    else if(inv.state==='bad') kids.push(el('section',{class:'gcard'},el('p',{text:"That invite link doesn't work anymore. Ask for a new one."}),
      el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>{clearInvite();render();badge();}},'OK'))));
    else{
      kids.push(el('section',{class:'gcard invite'},
        el('h3',{text:"You've been invited to join "+inv.name}),
        nameField('g-inv-name',inv.typed,v=>{inv.typed=v;}),msgEl('invite'),
        el('div',{class:'actions'},
          saveBtn('g-inv-join','btn','Join '+inv.name,()=>joinGroup(inv.code,inv.typed,'invite',inv.name),'invite'),notNow)));
    }
  }
  if(!G.loaded) kids.push(el('p',{class:'hint',text:'Loading your groups...'}));
  sortedGroups().forEach(g=>kids.push(groupCard(g)));
  if(G.loaded&&G.fromCache&&!sortedGroups().length&&!rulesOff()) kids.push(el('p',{class:'hint',text:"The app isn't connected right now, so your groups may be missing here. They show once it connects."}));
  else if(G.loaded&&!sortedGroups().length&&!inv&&!rulesOff()&&!G.loadErr) kids.push(el('p',{class:'hint',text:'You are not in a group yet. Start one and invite your family, or join one with a code someone sent you.'}));
  const f=G.form;
  if(f&&f.kind==='create'){
    const gn=el('input',{type:'text',id:'g-new-name',maxlength:'60',placeholder:'For example, Family'});
    gn.value=f.gname||'';gn.addEventListener('input',()=>{f.gname=gn.value;});
    kids.push(el('section',{class:'gcard'},el('h3',{text:'Start a group'}),A.labeled('Group name',gn),nameField('g-my-name',f.name,v=>{f.name=v;}),msgEl('create'),
      el('div',{class:'actions'},
        saveBtn('g-start','btn','Start the group',()=>createGroup(f),'create'),
        saveBtn('g-cancel','btn ghost','Cancel',()=>{G.form=null;G.trying=null;clearMsg();render();},'create'))));
  }else if(f&&f.kind==='join'){
    const ci=el('input',{type:'text',id:'g-code',maxlength:'9',autocomplete:'off',autocapitalize:'characters',spellcheck:'false',placeholder:'K7MQ-4RXA',class:'codein'});
    ci.value=f.code||'';ci.addEventListener('input',()=>{f.code=ci.value;});
    kids.push(el('section',{class:'gcard'},el('h3',{text:'Join with a code'}),A.labeled('Group code',ci),nameField('g-my-name',f.name,v=>{f.name=v;}),msgEl('join'),
      el('div',{class:'actions'},
        saveBtn('g-join','btn','Join',()=>joinGroup(f.code,f.name,'join'),'join'),
        saveBtn('g-cancel','btn ghost','Cancel',()=>{G.form=null;G.trying=null;clearMsg();render();},'join'))));
  }else{
    kids.push(el('div',{class:'gbtns'},
      el('button',{type:'button',class:'btn',onclick:()=>{G.form={kind:'create',name:'',gname:''};clearMsg();render();const i=$('g-new-name');if(i) i.focus();}},'Create a group'),
      el('button',{type:'button',class:'btn ghost',onclick:()=>{G.form={kind:'join',name:'',code:''};clearMsg();render();const i=$('g-code');if(i) i.focus();}},'Join with a code')));
  }
  kids.push(el('p',{class:'hint',text:'Only people in a group can see it. Your personal study, prayer list, questions and other notes are never shared.'}));
  return kids;
}
function groupCard(g){
  const t=todayKey(),mem=Object.values(G.members[g.id]||{}),n=(g.members||[]).length;
  const did=mem.filter(m=>m.shares!==false&&m.dtDate===t).length;
  const comments=Object.values(G.posts[g.id]||{}).filter(p=>p.date===t&&p.kind==='dt'&&!p.hidden).length;
  const u=unseen(g.id);
  const shown=(g.members||[]).slice(0,4);
  return el('button',{type:'button',class:'grp-card',onclick:()=>openFeed(g.id)},
    el('span',{class:'grp-top'},el('b',{text:g.name}),u?el('span',{class:'gnew',text:u+' new'}):null),
    el('span',{class:'grp-mid'},el('span',{class:'avs','aria-hidden':'true'},shown.map(uid=>{const m=(G.members[g.id]||{})[uid];return avatar(uid,uid===G.uid?myName():(m&&m.name));}),
      n>4?el('span',{class:'av more',text:'+'+(n-4)}):null),el('span',{class:'hint',text:n+(n===1?' person':' people')})),
    el('span',{class:'grp-sum'},'Today: ',el('b',{text:did+' of '+n}),' did the daily text · '+comments+' comment'+(comments===1?'':'s')));
}
function openFeed(gid){
  G.opening=null;G.view={mode:'feed',gid:gid,date:todayKey()};clearMsg();G.replyOpen=null;G.personOpen=null;
  if(A.tab()!=='groups') A.setTab('groups');
  markSeen(gid);render();badge();window.scrollTo(0,0);
}

function feedView(gid){
  const g=G.groups[gid],k=G.view.date,t=todayKey();
  const mem=G.members[gid]||{},n=(g.members||[]).length;
  const minK=keyOf(addDays(new Date(),-DAYS_BACK+1));
  const dt=A.dtFor(k);
  const kids=[
    el('div',{class:'bar'},el('button',{type:'button',class:'link',onclick:()=>{G.opening=null;G.view={mode:'list',gid:null,date:t};clearMsg();render();badge();}},'← Groups')),
    el('div',{class:'ghead'},el('h2',{class:'sect',text:g.name}),
      el('button',{type:'button',class:'link',onclick:()=>{G.view.mode='manage';clearMsg();render();window.scrollTo(0,0);}},'Invite · '+n+(n===1?' person':' people'))),
    msgEl(),
    el('div',{class:'datenav'},
      el('button',{type:'button',class:'icon','aria-label':'Earlier day',disabled:k<=minK,onclick:()=>{G.view.date=keyOf(addDays(parseKey(k),-1));G.replyOpen=null;render();}},svg(A.ICON_LEFT)),
      el('p',{class:'gday',text:k===t?'Today · '+fmtLong(k):fmtLong(k)}),
      el('button',{type:'button',class:'icon','aria-label':'Next day',disabled:k>=t,onclick:()=>{G.view.date=keyOf(addDays(parseKey(k),1));G.replyOpen=null;render();}},svg(A.ICON_RIGHT))),
    el('section',{class:'gcard gdt'},
      el('p',{class:'cap',text:'Daily text'}),
      dt?el('a',{class:'gdtline',href:A.libraryHref(k)},el('i',{text:dt.quote}),'—'+dt.ref):el('p',{class:'gdtline muted',text:"Add your daily text book under Settings to see the day's scripture here."}),
      el('p',{class:'hint',text:"Each person's app shows the day's text from their own daily text book."})),
    peopleRow(gid,k)];
  const posts=Object.values(G.posts[gid]||{}).filter(p=>p.date===k&&(!p.hidden||p.uid===G.uid||g.owner===G.uid))
    .sort((a,b)=>(a.kind===b.kind?0:a.kind==='dt'?-1:1)||(a.updatedAt||0)-(b.updatedAt||0));
  kids.push(el('h3',{class:'gsub',text:k===t?"Today's comments":'Comments'}));
  if(!posts.length) kids.push(el('p',{class:'hint',text:'No comments for this day yet.'}));
  posts.forEach(p=>kids.push(postEl(gid,p)));
  const mine=A.day(k),bad=shareProblem(gid,k);
  if(bad) kids.push(el('div',{class:'gcard'},el('p',{class:'gmsg err',text:bad}),
    el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>{say('');syncShares(k,{gid:gid});render();}},'Try again'))));
  else if(k>=keyOf(addDays(new Date(),-7))&&!posts.some(p=>p.uid===G.uid&&p.kind==='dt')){
    const why=!share().comments?'Your daily text comments are private.':dayPrivate(k)?'You kept this day private.':!groupOn(gid)?'You are not sharing with this group.':(mine&&nz(mine.text.note))?(G.sent[gid+'/'+k+'_'+G.uid]?'Sharing your comment...':G.postsIn[gid]?'Your comment for this day has not been shared with this group.':'Loading...'):'';
    const offer=why.indexOf('Your comment for')===0&&myName();
    kids.push(el('div',{class:'gcard gyours'},el('p',{text:why||'Add your comment on Today and it shows here.'}),
      el('div',{class:'actions'},offer?el('button',{type:'button',class:'btn',onclick:()=>{syncShares(k,{add:gid});render();}},'Share it'):null,el('button',{type:'button',class:'btn ghost',onclick:()=>A.openDay(k,'text')},why&&why!=='Sharing your comment...'?'Open Today':'Write your comment'))));
  }
  return kids;
}
function peopleRow(gid,k){
  const g=G.groups[gid],mem=G.members[gid]||{};
  const uids=(g.members||[]).slice().sort((a,b)=>a===G.uid?-1:b===G.uid?1:String((mem[a]||{}).name||'').localeCompare(String((mem[b]||{}).name||'')));
  const open=G.personOpen&&mem[G.personOpen];
  return el('section',{class:'gpeople'},
    el('p',{class:'cap',text:"How everyone's doing"}),
    el('div',{class:'whorow'},uids.map(uid=>{
      const m=mem[uid]||{},name=uid===G.uid?'You':(m.name||'Joining...'),hid=m.shares===false;
      const on=!hid&&m.dtDate===k;
      const sub=hid?'Private':(m.dtDate===k?(m.streak?m.streak+(m.streak===1?' day':' days'):'Done'):'Not yet');
      return el('button',{type:'button',class:'who','aria-pressed':String(G.personOpen===uid),'aria-label':name+', '+(on?'did the daily text':'has not done the daily text yet')+(m.streak&&!hid?', '+m.streak+' day streak':''),
        onclick:()=>{G.personOpen=G.personOpen===uid?null:uid;render();}},
        el('span',{class:'ring'+(on?' on':'')},avatar(uid,uid===G.uid?myName():m.name)),el('b',{text:name}),el('span',{text:sub}));
    })),
    open?personDetail(open):el('p',{class:'hint',text:"A green ring means they've done the daily text that day. The number is their streak. Tap someone to see their reading."}));
}
function personDetail(m){
  if(m.shares===false) return el('p',{class:'gperson',text:(m.name||'They')+' keeps their progress private.'});
  const pct=m.total?Math.round(100*(m.read||0)/m.total):0;
  return el('div',{class:'gperson'},
    el('p',{},el('b',{text:m.id===G.uid?'You':m.name}),' · '+(m.path||'Reading')),
    el('p',{class:'hint',text:(m.read||0)+' of '+(m.total||1189)+' chapters of the Bible read ('+pct+'%) · Bible reading '+(m.bibleDate===todayKey()?'done today':'not done today')}));
}
function textWithRefs(text){
  const refs=A.findRefs(text),seen=new Set();
  return [el('p',{class:'gtext',text:text}),
    refs.length?el('div',{class:'refchips'},refs.filter(r=>!seen.has(r.label)&&seen.add(r.label)).slice(0,6).map(r=>el('a',{class:'refchip',href:A.refHref(r)},r.label))):null];
}
function postEl(gid,p){
  const g=G.groups[gid],mine=p.uid===G.uid,owner=g.owner===G.uid;
  const name=mine?'You':(p.name||'Someone');
  const hearts=p.hearts||[],iHeart=hearts.indexOf(G.uid)>=0;
  const reps=Object.values(G.replies[gid]||{}).filter(r=>r.postId===p.id).sort((a,b)=>(a.at||0)-(b.at||0));
  const kids=[
    el('div',{class:'gph'},avatar(p.uid,mine?myName():p.name),
      el('div',{class:'phw'},el('b',{text:name}),el('span',{class:'hint',text:(p.kind==='bible'?'Bible reading'+(p.ref?' · '+p.ref:'')+' · ':'')+fmtTime(p.updatedAt)})),
      mine?el('button',{type:'button',class:'link',onclick:()=>A.openDay(p.date,p.kind==='bible'?'bible':'text')},'Edit'):null,
      owner&&!mine?el('button',{type:'button',class:'link',onclick:()=>setHidden(gid,p,!p.hidden)},p.hidden?'Show':'Hide'):null),
    p.hidden?el('p',{class:'hint',text:mine?'Hidden from the group by the person who started it.':'Hidden. Only you can see it.'}):null,
    ...textWithRefs(p.text||''),
    el('div',{class:'acts'},
      el('button',{type:'button',class:'react'+(iHeart?' mine':''),'aria-pressed':String(iHeart),'aria-label':(iHeart?'Remove your heart':'Heart')+', '+hearts.length,onclick:()=>toggleHeart(gid,p)},svg(ICON_HEART),String(hearts.length||'')),
      el('button',{type:'button',class:'react',onclick:()=>{G.replyOpen=G.replyOpen===p.id?null:p.id;render();const i=$('rp-'+p.id);if(i) i.focus();}},'Reply'+(reps.length?' · '+reps.length:''))),
    msgEl('post:'+p.id)];
  reps.forEach(r=>{
    const rm=r.uid===G.uid;
    kids.push(el('div',{class:'reply'},avatar(r.uid,rm?myName():r.name),
      el('div',{class:'rw'},el('b',{text:rm?'You':(r.name||'Someone')}),el('p',{class:'gtext',text:r.text})),
      rm||owner?el('button',{type:'button',class:'link',onclick:()=>deleteReply(gid,r),'aria-label':'Delete reply'},'Delete'):null));
  });
  if(G.replyOpen===p.id){
    const inp=el('textarea',{id:'rp-'+p.id,rows:'1',maxlength:'2000',placeholder:'Write a reply…','aria-label':'Reply to '+name});
    inp.value=G.replyDraft[p.id]||'';
    inp.addEventListener('input',()=>{G.replyDraft[p.id]=inp.value;});
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendReply(gid,p,inp.value);}});
    kids.push(el('div',{class:'replyin'},inp,el('button',{type:'button',class:'btn',onclick:()=>sendReply(gid,p,inp.value)},'Send')));
  }
  return el('article',{class:'post'+(p.hidden?' hidden-post':'')},kids);
}
function manageView(gid){
  const g=G.groups[gid],mem=G.members[gid]||{},owner=g.owner===G.uid,link=inviteLink(g.code);
  const copy=async()=>{try{await navigator.clipboard.writeText(link);say('Link copied.','share');}catch(e){say('Copy this link: '+link,'share');}};
  const kids=[
    el('div',{class:'bar'},el('button',{type:'button',class:'link',onclick:()=>openFeed(gid)},'← '+g.name)),
    el('h2',{class:'sect',text:'Invite people'}),msgEl(),
    el('section',{class:'gcard'},
      el('p',{},'Send this link by text or email. When they open it and sign in (or create an account), they join ',el('b',{text:g.name}),'.'),
      el('div',{class:'gbtns'},
        el('button',{type:'button',class:'btn',onclick:async()=>{
          if(navigator.share){try{await navigator.share({title:'Join '+g.name+' on the Study Log',text:'Join my group "'+g.name+'" on the Study Log:',url:link});return;}catch(e){if(e&&e.name==='AbortError') return;}}
          copy();}},'Share invite link'),
        el('button',{type:'button',class:'btn ghost',onclick:copy},'Copy link')),
      msgEl('share'),
      el('p',{class:'hint',text:'Or they can tap "Join with a code" and type:'}),
      el('div',{class:'gcode','aria-label':'Group code '+g.code.split('').join(' ')},showCode(g.code)),
      el('p',{class:'hint',text:'Anyone with the link or code can join, so share it only with people you mean to invite.'+(owner?' You can make a new code anytime, which stops the old one working.':'')}),
      msgEl('code:'+gid),owner?saveBtn('g-newcode','btn ghost','Make a new code',()=>makeNewCode(gid),'code:'+gid):null),
    el('section',{class:'gcard'},el('h3',{text:'People in '+g.name}),
      el('div',{class:'mems'},(g.members||[]).map(uid=>{
        const m=mem[uid]||{},me=uid===G.uid;
        return el('div',{class:'mem'},avatar(uid,me?myName():m.name),
          el('span',{class:'mn'},me?'You':(m.name||'Joining...'),uid===g.owner?el('small',{text:'Started the group'}):null),
          owner&&!me?saveBtn('g-rm-'+uid,'rm','Remove',()=>removePerson(gid,uid),'people:'+gid):null);
      })),
      msgEl('people:'+gid),
      el('p',{class:'hint',text:'Whoever starts a group can remove people and hide comments. Anyone can delete their own comments or leave a group.'}))];
  const sec=el('section',{class:'gcard'});
  if(owner){
    const ni=el('input',{type:'text',id:'g-rename',maxlength:'60'});
    ni.value=G.renameDraft[gid]===undefined?g.name:G.renameDraft[gid];
    ni.addEventListener('input',()=>{G.renameDraft[gid]=ni.value;});
    sec.append(A.labeled('Group name',ni),msgEl('rename:'+gid)||'',el('div',{class:'actions'},saveBtn('g-saverename','btn ghost','Save name',()=>renameGroup(gid,ni.value),'rename:'+gid)));
  }
  sec.append(msgEl('leave:'+gid)||'',saveBtn('g-leave','btn danger','Leave this group',()=>leaveGroup(gid),'leave:'+gid));
  kids.push(sec);
  return kids;
}

/* ---------- "Shared with …" under the daily text comment on Today ---------- */
function paintShare(box,k){
  if(!box) return;
  box.dataset.date=k;
  const groups=sortedGroups();
  if(!G.cloud||!groups.length||recentDays(8).indexOf(k)<0){box.replaceChildren();box.hidden=true;return;}
  box.hidden=false;
  const sh=share(),on=groups.filter(g=>groupOn(g.id));
  const line=!sh.comments?'Your daily text comments are private'
    :dayPrivate(k)?"This day's comment is private"
    :!on.length?'Not shared with any group'
    :null;
  const bad=groups.map(g=>shareProblem(g.id,k,line!==null||!groupOn(g.id))).find(Boolean);
  const names=[];
  on.forEach((g,i)=>{if(i) names.push(i===on.length-1?' and ':', ');names.push(el('b',{text:g.name}));});
  const kids=[el('div',{class:'shareline'},svg(ICON_PEOPLE),
    el('span',{},bad||line||['Shared with ',names]),
    el('button',{type:'button',class:'link','aria-expanded':String(G.shareOpen),onclick:()=>{G.shareOpen=!G.shareOpen;paintShare(box,k);}},'Change'))];
  if(G.shareOpen){
    const priv=el('input',{type:'checkbox',id:'sh-private'});
    priv.checked=dayPrivate(k);
    const redraw=()=>{syncShares(k);refreshToday();};
    priv.onchange=()=>{savePeople({privateDays:{[k]:priv.checked}},{note:'dtShareNote',redraw:redraw});redraw();};
    const rows=[el('div',{class:'checkrow'},priv,el('label',{for:'sh-private',text:"Keep this day's comment private"}))];
    groups.forEach(g=>{
      const c=el('input',{type:'checkbox',id:'sh-g-'+g.id});
      c.checked=groupOn(g.id);c.disabled=dayPrivate(k)||!sh.comments;
      c.onchange=()=>{const all=()=>{resync({gid:g.id});refreshToday();};savePeople({groupsOff:{[g.id]:!c.checked}},{note:'dtShareNote',redraw:all});all();};
      rows.push(el('div',{class:'checkrow'},c,el('label',{for:c.id,text:'Share with '+g.name})));
    });
    kids.push(el('div',{class:'sharepanel'},rows,el('p',{class:'hint',text:'Turning a group off is for every day. It takes all your comments out of that group.'}),noteEl('dtShareNote'),
      el('button',{type:'button',class:'link',onclick:()=>A.goSettings('shareSection')},'More sharing settings')));
  }else if(line===null&&!bad) kids.push(el('p',{class:'hint shared-note',text:'Shared when you finish typing.'}));
  const ae=document.activeElement,focusId=ae&&box.contains(ae)&&ae.id;
  box.replaceChildren(...kids);
  if(focusId&&$(focusId)) $(focusId).focus({preventScroll:true});
}

/* ---------- Settings: what you share ---------- */
function shareSection(){
  const sec=el('section',{class:'setsec',id:'shareSection'},el('h3',{text:'Groups and sharing'}));
  if(!G.cloud){
    sec.append(el('p',{class:'hint',text:'Sign in to study alongside family and friends in groups.'}));
    return sec;
  }
  const name=el('input',{type:'text',id:'s-myname',maxlength:'40',autocomplete:'given-name',placeholder:'Your first name'});
  /* a name that could not be saved stays in the box, with a button to try again */
  name.value=G.nameDraft===null?myName():G.nameDraft;
  const again=el('button',{type:'button',class:'btn ghost',id:'s-myname-again',hidden:G.nameDraft===null,onclick:()=>saveIt()},'Save name');
  const showAgain=()=>{const b=$('s-myname-again');if(b) b.hidden=G.nameDraft===null;};
  const saveIt=()=>{
    const v=cut(name.value,40);
    if(!v){note('nameNote','Your name cannot be empty. It has not been changed.',true);return;}
    G.nameDraft=null;showAgain();
    if(v===myName()){note('nameNote','',false,true);return;}
    savePeople({name:v},{note:'nameNote',not:'Your name was not saved.',kept:true,done:'Saved.',
      redraw:()=>{G.nameDraft=v;showAgain();newName();}});
    newName();
  };
  name.addEventListener('change',saveIt);
  sec.append(A.labeled('Your name in groups',name),noteEl('nameNote'),el('div',{class:'actions'},again));
  /* now: reads the saved value again, to put the switch back if the change was refused */
  const sw=(id,label,sub,now,patch,follow)=>{
    const c=el('input',{type:'checkbox',id:id,role:'switch'});c.checked=now();
    c.onchange=()=>{savePeople(patch(c.checked),{note:'shareNote',redraw:()=>{const x=$(id);if(x) x.checked=now();follow();}});follow();};
    return el('div',{class:'checkrow'},c,el('label',{for:id},label,el('small',{class:'chsub',text:sub})));
  };
  sec.append(el('p',{class:'boxlabel',text:'What you share'}),
    sw('s-sh-comments','Daily text comments','Shared by default',()=>share().comments,v=>({share:{comments:v}}),()=>resync({kind:'dt'})),
    sw('s-sh-progress','My progress','Streak, done today, reading path',()=>share().progress,v=>({share:{progress:v}}),syncProgress),
    sw('s-sh-bible','Bible reading notes','The one-line summary of what you read. Off unless you turn it on.',()=>share().bible,v=>({share:{bible:v}}),()=>resync({kind:'bible'})));
  const groups=sortedGroups();
  if(groups.length){
    sec.append(el('p',{class:'boxlabel',text:'Share with'}));
    groups.forEach(g=>sec.append(sw('s-sh-g-'+g.id,g.name,(g.members||[]).length+' people',()=>groupOn(g.id),v=>({groupsOff:{[g.id]:!v}}),()=>resync({gid:g.id}))));
  }
  sec.append(noteEl('shareNote'),el('p',{class:'hint',text:'Turning a choice off also takes out what you already shared. Turning it on again shares the last 8 days.'}),el('p',{class:'hint',text:'Never shared: personal study, prayer list, questions, ministry and meeting notes, and the Notebook.'}),
    el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>A.setTab('groups')},groups.length?'Open Groups':'Start or join a group')));
  return sec;
}

/* ---------- notifications ---------- */
/* The app's web push key, from Firebase: Project settings, Cloud Messaging, Web Push
   certificates. It is a public key, meant to be shared. */
const BUILT_IN_VAPID='';
function vapidKey(){return nz(window.DSL.settings.vapidKey)||(G.cloud&&G.cloud.builtIn?BUILT_IN_VAPID:'');}
function isIOS(){return /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function pushSupport(){
  const standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)) return isIOS()&&!standalone?'ios-install':'none';
  return 'ok';
}
function deviceLabel(){
  const u=navigator.userAgent;
  return /iPhone/.test(u)?'iPhone':/iPad/.test(u)||isIOS()?'iPad':/Android/.test(u)?'Android':'Computer';
}
async function tokenId(t){
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));
  return Array.from(new Uint8Array(h)).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
}
const pushOn=()=>!!lsGet('sl.push','')&&'Notification' in window&&Notification.permission==='granted';
const timeZone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch(e){return 'UTC';}};
async function enablePush(ask,onSlow){
  const key=vapidKey();
  if(!key) throw {say:'Notifications need one more setup step in Firebase first (see below).'};
  if(offline()) throw {code:'offline'};
  if(ask){
    const perm=await Notification.requestPermission();
    if(perm!=='granted') throw {say:perm==='denied'?'Notifications are blocked for this app. Allow them in your phone or browser settings, then try again.':'Notifications were not turned on.'};
  }
  const token=await limit((async()=>{
    await G.cloud.loadMessaging();
    const reg=await navigator.serviceWorker.ready;
    return G.cloud.firebase.messaging().getToken({vapidKey:key,serviceWorkerRegistration:reg});
  })(),onSlow);
  if(!token) throw {say:'Could not set up this device for notifications.'};
  const id=await tokenId(token),old=lsGet('sl.push','');
  await limit(peopleRef().set({tokens:{[id]:{token:token,at:Date.now(),device:deviceLabel()}},tz:timeZone()},{merge:true}),onSlow);
  if(old&&old!==id) peopleRef().update({['tokens.'+old]:FV().delete()}).catch(()=>{});
  lsSet('sl.push',id);
}
async function disablePush(){
  const id=lsGet('sl.push','');
  lsSet('sl.push','');
  /* goes out by itself, now or when there is a connection again */
  if(id) peopleRef().update({['tokens.'+id]:FV().delete()}).catch(()=>{});
  try{await limit((async()=>{await G.cloud.loadMessaging();await G.cloud.firebase.messaging().deleteToken();})());}catch(e){}
}
let setupNotify=function(){
  /* keep this device's registration fresh and the time zone current, quietly */
  if(pushOn()&&pushSupport()==='ok'&&vapidKey()) enablePush(false).catch(()=>{});
  else if(G.me&&G.me.tz!==timeZone()&&G.me.tokens) fs().doc('people/'+G.uid).set({tz:timeZone()},{merge:true}).catch(()=>{});
};
/* links from notifications: ?group=…&date=…, or ?open=text|bible|week|settings */
function openLink(href){
  let u;
  try{u=new URL(href,location.href);}catch(e){return;}
  const q=u.searchParams,date=/^\d{4}-\d\d-\d\d$/.test(q.get('date')||'')?q.get('date'):todayKey();
  if(q.get('group')){G.pendingOpen={gid:q.get('group'),date:date};tryPendingOpen();}
  else if(q.get('open')==='text'||q.get('open')==='bible') A.openDay(date,q.get('open'));
  else if(q.get('open')==='week') A.openStop('read');
  else if(q.get('open')==='settings') A.setTab('settings');
}
function tryPendingOpen(){
  const p=G.pendingOpen;
  if(!p) return;
  if(!G.loaded&&G.cloud) return;
  G.pendingOpen=null;
  if(!G.groups[p.gid]){A.setTab('groups');return;}
  openFeed(p.gid);G.view.date=p.date;render();
}
function launchLink(){
  try{
    const u=new URL(location.href);
    if(!u.searchParams.get('group')&&!u.searchParams.get('open')) return;
    const href=u.href;
    ['group','date','open'].forEach(k=>u.searchParams.delete(k));
    history.replaceState(null,'',u.pathname+(u.search||'')+u.hash);
    openLink(href);
  }catch(e){}
}
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.open) openLink(e.data.open);});
function timeOptions(){
  const o=[['','Off']];
  for(let m=5*60;m<=22*60+30;m+=30){
    const h=Math.floor(m/60),mm=m%60,v=String(h).padStart(2,'0')+':'+String(mm).padStart(2,'0');
    o.push([v,((h+11)%12+1)+':'+String(mm).padStart(2,'0')+(h<12?' AM':' PM')]);
  }
  return o;
}
let testAt=0;
let notifySection=function(){
  const sec=el('section',{class:'setsec',id:'notifySection'},el('h3',{text:'Notifications'}));
  if(!G.cloud){
    sec.append(el('p',{class:'hint',text:'Sign in to get reminders for the daily text and Bible reading, and to hear when someone in your group replies to you.'}));
    return sec;
  }
  const msg=noteEl('notifyNote');
  const tell=(m,err,done)=>note('notifyNote',m,err,done);
  const slow=()=>tell(SLOW);
  const redraw=()=>{const b=$('notifySection');if(b) b.replaceWith(notifySection());};
  const sup=pushSupport();
  if(sup==='ios-install') sec.append(el('p',{text:'On iPhone and iPad, notifications work once the app is on your Home Screen (iOS 16.4 or later). In Safari, tap Share, then Add to Home Screen, and open the app from there.'}));
  else if(sup==='none') sec.append(el('p',{class:'hint',text:'This browser cannot show notifications. Try the app on your phone\'s Home Screen, or in Chrome, Edge or Safari.'}));
  else{
    const on=pushOn();
    const blocked=Notification.permission==='denied';
    sec.append(el('p',{class:'nstate'+(on?' on':''),text:on?'On for this device.':blocked?'Blocked on this device. Allow notifications for this app in your phone or browser settings.':'Off on this device.'}));
    const acts=el('div',{class:'actions'});
    if(on){
      acts.append(
        el('button',{type:'button',class:'btn ghost',onclick:async()=>{
          const o={not:'The test was not sent.'},at=Date.now();
          if(offline()){tell(explain({code:'offline'},o),true);return;}
          testAt=at;tell('Sending...',false,true);
          try{await limit(peopleRef().set({testAt:at},{merge:true}),slow);}catch(e){if(testAt===at) testAt=0;tell(explain(e,o),true);return;}
          tell('Sending...',false,true);
          setTimeout(()=>{if(testAt===at&&!(G.me.testResult&&G.me.testResult.at>at)) tell('No answer from the notification server yet. If nothing arrives, its setup may not be finished (see the README).',false,true);},20000);
        }},'Send a test notification'),
        el('button',{type:'button',class:'btn ghost',onclick:async()=>{tell('Turning off...',false,true);await disablePush();redraw();}},'Turn off on this device'));
    }else if(!blocked){
      acts.append(el('button',{type:'button',class:'btn',id:'n-enable',onclick:async()=>{
        tell('Turning on...',false,true);
        try{await enablePush(true,slow);redraw();}catch(e){tell(explain(e,{not:'Notifications were not turned on.'}),true);}
      }},'Turn on notifications'));
    }
    sec.append(acts,msg);
    if(testAt&&G.me.testResult&&G.me.testResult.at>testAt) msg.textContent=G.me.testResult.sent?'Sent. It should arrive in a few seconds.':'The server could not reach this device. Turn notifications off and on again.';
    if(!vapidKey()){
      const k=el('input',{type:'text',id:'s-vapid',autocomplete:'off',spellcheck:'false',placeholder:'Paste the key pair'});
      k.value=window.DSL.settings.vapidKey||'';
      sec.append(el('details',{class:'note'},el('summary',{text:'One more setup step is needed'}),
        el('p',{class:'hint',text:'In the Firebase console, open Project settings, then Cloud Messaging. Under Web Push certificates, click Generate key pair and copy the key. Paste it here to try notifications on this device, and send it to whoever looks after the app so it works for everyone.'}),
        A.labeled('Web push key',k),
        el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>{window.DSL.saveSettings({vapidKey:nz(k.value)});redraw();}},'Save key'))));
    }
  }
  const n=G.me.notify||{};
  const sel=(id,label,key,def)=>{
    const s=el('select',{id:id},timeOptions().map(o=>el('option',{value:o[0],text:o[1]})));
    s.value=n[key]===undefined?def:n[key];
    s.onchange=()=>savePeople({notify:{[key]:s.value},tz:timeZone()},{note:'remindNote',redraw:()=>{const x=$(id),v=(G.me.notify||{})[key];if(x) x.value=v===undefined?def:v;}});
    return A.labeled(label,s);
  };
  const chk=(id,label,key,def)=>{
    const c=el('input',{type:'checkbox',id:id});
    c.checked=n[key]===undefined?def:n[key]===true;
    c.onchange=()=>savePeople({notify:{[key]:c.checked},tz:timeZone()},{note:'remindNote',redraw:()=>{const x=$(id),v=(G.me.notify||{})[key];if(x) x.checked=v===undefined?def:v===true;}});
    return el('div',{class:'checkrow'},c,el('label',{for:id,text:label}));
  };
  sec.append(el('p',{class:'boxlabel',text:'Reminders'}),
    el('div',{class:'nrow'},sel('n-dt','Daily text','dailyText','07:00'),sel('n-read','Bible reading','reading','20:00')),
    chk('n-plan',"Saturday morning: plan next week's reading",'planWeek',true),
    chk('n-backup','First of the month: save a backup','backup',false),
    el('p',{class:'hint',text:"A reminder is skipped on days you've already done it."}),
    el('p',{class:'boxlabel',text:'Groups'}),
    chk('n-hearts','When someone hearts my comment','hearts',true),
    chk('n-replies','When someone replies to me','replies',true),
    chk('n-posts','Every new comment in my groups','groupPosts',false),
    noteEl('remindNote'),
    el('p',{class:'hint',text:'These choices apply on every device where notifications are on.'}));
  return sec;
};

window.SLG={
  start:start,show:show,paintShare:paintShare,dayChanged:dayChanged,progressChanged:progressChanged,
  weekly:weekly,shareWeekly:shareWeekly,shareSection:()=>shareSection(),notifySection:()=>notifySection(),
  _G:G
};
if(A.conn) start();
})();
