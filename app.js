(function(){
'use strict';

/* ---------- configuration ---------- */
const HABITS=[
  {key:'text',label:'Daily text',link:true,fields:[
    {type:'group',style:'box',label:'Scripture',fields:[
      {prop:'ref',label:'Scripture reference',bare:true,hint:'For example, Psalm 37:4',link:true,showIf:()=>!dtFor(draft.date)},
      {prop:'vtext',label:'Scripture',bare:true,multi:true,noChips:true,hint:'The scripture, typed or pasted'},
      {type:'slot',id:'dtExtra'}]},
    /* quick fields sit in the card itself, behind "Add a note"; front fields always show there */
    {prop:'note',label:'Comment',multi:true,rows:3,quick:true,hint:'What stood out to you?'},
    {type:'slot',id:'dtShare',quick:true},
    /* older entries may have this; it only shows when it has something in it */
    {prop:'apply',label:'How I can use it',multi:true,showIf:s=>!!String(s.apply||'').trim()}]},
  /* Bible reading: the three main questions change with the kind of book (see KINDS);
     paintBibleLayout puts them in order and labels them. */
  {key:'bible',label:'Bible reading',saveVerse:true,saveQuestion:true,markRead:true,help:true,fields:[
    {type:'slot',id:'todayCh'},
    {type:'slot',id:'bibleIntro'},
    {prop:'ref',label:'What I read',hint:'For example, Genesis 1-2',front:true,showIf:s=>showReadBox(s)},
    {type:'slot',id:'kindPick'},
    {prop:'line',label:'In one sentence, what was this about?',multi:true,quick:true,hint:'Busy day? This line is enough.'},
    /* written later, from the "Last time" card */
    {prop:'thought',label:'A thought I added later',multi:true,showIf:s=>!!nz(s.thought)},
    {type:'slot',id:'deeperBtn'},
    {type:'group',style:'plain',gid:'deep',showIf:s=>deepVisible(s),fields:[
      {prop:'summary',label:'What happened?',multi:true},
      {prop:'principle',label:'What principle is behind it?',multi:true},
      {prop:'reasons',label:'What reasons are given for it?',multi:true},
      {prop:'note',label:'What does it show about Jehovah?',multi:true},
      {prop:'people',label:'Who made a choice I can learn from?',multi:true},
      {prop:'keepLine',label:'A line I want to remember',multi:true},
      {prop:'fulfil',label:'How was it fulfilled, or how will it be?',multi:true},
      {prop:'apply',label:'How can I apply it?',multi:true},
      {prop:'gems',label:'A spiritual gem',multi:true,hint:'For the midweek meeting'}]},
    {type:'group',style:'grp',label:'A verse to remember',more:true,fields:[
      {prop:'verse',label:'Verse',bare:true,hint:'For example, Genesis 14:22, 23',link:true},
      {prop:'verseWhy',label:'Why it stood out',bare:true,multi:true,hint:'Why it stood out'},
      {type:'slot',id:'saveVerseSlot'}]},
    {type:'group',style:'grp',label:'A question to research',more:true,fields:[
      {prop:'question',label:'A question to research',bare:true,multi:true,hint:'Something you want to look into'},
      {type:'slot',id:'saveQSlot'}]}]},
  {key:'study',label:'Personal study',saveQuestion:true,help:true,writer:true,fields:[
    {prop:'ref',label:'Topic',hint:'What are you studying?',inWriter:true},
    {prop:'note',label:'What I learned',multi:true,inWriter:true},
    {prop:'apply',label:'How I can apply it',multi:true},
    {prop:'question',label:'Question to look into next',multi:true}]}
];
const HPROPS=['title','ref','vtext','line','gems','summary','principle','reasons','note','apply','people','keepLine','fulfil','verse','verseWhy','question','help','verseSaved','qSaved','kind','thought'];
const TEXTPROPS=['ref','vtext','line','gems','summary','principle','reasons','note','apply','people','keepLine','fulfil','verse','verseWhy','question','help','thought'];

const WEEK_GOALS=['Complete the assigned reading','Identify what the passage teaches about Jehovah','Study one character, event, or question','Choose one personal application'];
const WEEK_SUMMARY=[
  {prop:'story',label:'The story in my own words',multi:true,rows:5},
  {prop:'people',label:'Important people and their decisions',multi:true,rows:5},
  {prop:'connection',label:"How this connects to the Bible's overall message",multi:true},
  {prop:'keyRef',label:'Key scripture',hint:'For example, Genesis 3:15',link:true},
  {prop:'keyWhy',label:'Why it matters',multi:true},
  {prop:'qResearched',label:'A question I researched',multi:true}
];
const FAM_ON=()=>window.DSL.settings.showFamily!==false;
const PART_TYPES=['Bible reading','Starting a conversation','Following up','Making disciples','Explaining your beliefs','Talk','Other'];
const nz=v=>String(v||'').trim();
const lines=v=>nz(v).split('\n').filter(x=>x.trim()).length;
const joinSum=(parts,empty)=>parts.filter(Boolean).join(' · ')||empty;
const has=(...ps)=>d=>ps.some(p=>d[p]===true||(typeof d[p]==='string'&&nz(d[p])));
/* What the path on Week writes. These names have been in use since the first version where they
   existed before (mwPrep is "Studied", famTake is the Family Worship note), so old weeks light up too. */
const PATH_FIELDS=[
  {prop:'myReading'},{prop:'carry'},{prop:'carryW'},
  {prop:'mwPrep',type:'check'},{prop:'mwReady',type:'check'},{prop:'mwAttend',type:'check'},{prop:'mwOff',type:'check'},
  {prop:'wtPrep',type:'check'},{prop:'weReady',type:'check'},{prop:'weAttend',type:'check'},{prop:'weOff',type:'check'},
  {prop:'family',type:'check'},
  {prop:'mwNote',label:'Something I want to remember',multi:true},
  {prop:'weNote',label:'Something I want to remember',multi:true},
  {prop:'famTake',label:'Something I want to remember',multi:true},
  {prop:'minNote',label:'A note (no names or addresses)',multi:true},
  {prop:'jehovah',label:'What did you learn about Jehovah?',multi:true},
  {prop:'application',label:'How will you apply it?',multi:true},
  {prop:'lookNext',label:'What do you want to look into next?',multi:true}];
/* "More for this week", folded up under the path. Fields marked old come from earlier versions of
   this page: they stay hidden on weeks where they are empty and show, still editable, wherever
   something was written in them. Nothing here may be removed without moving what it holds. */
const WEEK_FIELDS=[
  {type:'group',style:'card',collapse:true,gid:'mw',label:'Workbook reading and assignment',note:'Our Christian Life and Ministry. Follow along in the Meeting Workbook.',
    summary:d=>joinSum([nz(d.reading),d.mwHasPart&&('assignment'+(d.mwPartType?': '+d.mwPartType.toLowerCase():'')),has('mwGem','cbs','cbsComment','lacNote')(d)&&'notes'],'Nothing written yet'),
    fields:[
    {prop:'reading',label:'Meeting Workbook Bible reading',hint:'For example, Jeremiah 45-46'},
    {prop:'mwHasPart',type:'check',label:'I have an assignment this week'},
    {type:'group',style:'plain',gid:'part',showIf:d=>!!d.mwHasPart,fields:[
      {prop:'mwPartType',type:'select',label:'Assignment',options:[['','Choose one']].concat(PART_TYPES.map(x=>[x,x]))},
      {type:'group',style:'row2',fields:[
        {prop:'mwPoint',label:'Study point',hint:'Lesson number'},
        {prop:'mwPartner',label:'Partner',hint:'First name'}]},
      {prop:'mwPlan',label:'My plan',multi:true,hint:'Setting, opening question, scripture to use'},
      {prop:'mwPracticed',type:'check',label:'Practiced with my partner'}]},
    {prop:'mwGem',label:'The spiritual gem I could share',multi:true,old:true},
    {prop:'cbs',label:'Congregation Bible Study',old:true},
    {prop:'cbsComment',label:'A comment I could give',multi:true,old:true},
    {prop:'lacNote',label:'Something I want to remember',multi:true,old:true}]},
  {type:'group',style:'card',collapse:true,gid:'we',label:'Public talk',
    summary:d=>joinSum([d.talkTitle&&cut(d.talkTitle,50),has('wtArticle','wtMarked','wtComments','wtTake')(d)&&'Watchtower notes'],'Nothing written yet'),
    fields:[
    {prop:'talkTitle',label:'Title'},
    {prop:'talkSpeaker',label:'Speaker and congregation',hint:'Optional'},
    {prop:'talkPoints',label:'Main points and scriptures',multi:true},
    {prop:'wtArticle',label:'Watchtower Study article',old:true},
    {prop:'wtMarked',type:'check',label:'Read it and marked the answers',old:true},
    {prop:'wtComments',label:'Comments I could give',multi:true,old:true},
    {prop:'wtTake',label:"What I'll take from it",multi:true,old:true}]},
  {type:'slot',id:'ministryForm'},
  {type:'group',style:'card',collapse:true,gid:'rev',label:'Questions about my week',
    summary:d=>joinSum([nz(d.reviewQs)&&'questions ready',nz(d.reviewAns)&&'answered'],'Three questions from your own notes'),
    fields:[{type:'slot',id:'weekReview'},{prop:'reviewAns',label:'My answers',multi:true,rows:4}]},
  {type:'group',style:'card',collapse:true,gid:'old',label:'Earlier weekly notes',note:'From the boxes this page used to have. They show only on weeks where you wrote in them.',
    showIf:has('famTopic','famNext','g0','g1','g2','g3','story','people','connection','keyRef','keyWhy','qResearched'),
    summary:d=>joinSum([has('famTopic','famNext')(d)&&'Family Worship',WEEK_SUMMARY.some(f=>nz(d[f.prop]))&&'weekly summary',[0,1,2,3].some(i=>d['g'+i])&&'goals'],''),
    fields:[{prop:'famTopic',label:'Family Worship: what we studied',old:true},{prop:'famNext',label:'Family Worship: idea for next week',old:true}]
      .concat(WEEK_GOALS.map((g,i)=>({prop:'g'+i,type:'check',label:g,old:true})))
      .concat(WEEK_SUMMARY.map(f=>Object.assign({old:true},f)))},
  {type:'slot',id:'meetLink'}
];
/* the boxes that live under "More for this week", to open it when something is in there */
const weekHasMore=d=>!!d&&WEEK_FLAT.some(f=>!PATH_FIELDS.some(x=>x.prop===f.prop)&&(d[f.prop]===true||nz(d[f.prop])));
const MIN_FIELDS=[{type:'group',style:'card',collapse:true,gid:'min',label:'Ministry this month',titleId:'minTitle',note:'What you need for your monthly report.',
  summary:d=>joinSum([d.shared&&'shared',nz(d.studies)&&nz(d.studies)+' Bible stud'+(nz(d.studies)==='1'?'y':'ies'),nz(d.hours)&&nz(d.hours)+' hours',lines(d.followups)&&lines(d.followups)+' follow-up'+(lines(d.followups)===1?'':'s'),d.reported&&'report in'],'Nothing yet'),
  fields:[
  {prop:'shared',type:'check',head:true,label:'Shared this month'},
  {prop:'reported',type:'check',head:true,label:'Report turned in'},
  {type:'group',style:'row2',fields:[
    {prop:'studies',label:'Bible studies',inputmode:'numeric'},
    {prop:'hours',label:'Hours',hint:'If you pioneer',inputmode:'decimal'}]},
  {prop:'followups',label:'Follow-ups to make',multi:true,hint:'What you talked about and what to bring next time. No names or addresses.'}]}];
/* Reading paths. The whole Bible in order is the default; the Meeting Workbook path uses the
   week's assigned reading; topics are a few days of short readings each. The Memorial season
   readings from the daily text book can be added on top of any of them. */
const PATHS=[['whole','Whole Bible'],['workbook','Workbook'],['topics','By topic']];
/* Topics like the ones on jw.org's Bible Teachings pages. The readings are chosen here and the
   descriptions are in our own words; "Read more" searches jw.org for the topic. */
const TOPICS=[
  {id:'anxiety',label:'Worry and anxiety',q:'anxiety',about:'When worries pile up, these readings show how to give them to Jehovah and where real calm comes from.',days:[
    ['Philippians 4:6, 7','Pray about everything'],['Matthew 6:25-34','One day at a time'],['1 Peter 5:6, 7','He cares for you'],['Psalm 55:22','Throw your burden on Jehovah'],['Isaiah 41:10','Do not be afraid']]},
  {id:'lastdays',label:'The last days',q:'last days',about:'When world news is troubling, these readings show what the Bible said our times would be like, and the hope beyond them.',days:[
    ['2 Timothy 3:1-5','What people would be like'],['Matthew 24:3-14','The sign Jesus gave'],['Luke 21:25-28','How to react'],['Daniel 2:44','The Kingdom that will last'],['Revelation 21:3-5','What comes next']]},
  {id:'hope',label:'Hope for the future',q:'hope for the future',about:"What Jehovah has promised for the earth and for the people on it.",days:[
    ['Psalm 37:9-11','The meek will possess the earth'],['Isaiah 65:21-25','Homes and work that last'],['Isaiah 35:5, 6','Health restored'],['John 5:28, 29','Those in the memorial tombs'],['Revelation 21:3, 4','No more death or pain']]},
  {id:'family',label:'Family life',q:'family',about:"Jehovah started the family. These readings show what makes a home happy.",days:[
    ['Genesis 2:18-24','How the family began'],['Ephesians 5:28-33','Love and respect'],['Colossians 3:12-14','Clothe yourselves with love'],['Ephesians 6:1-4','Parents and children'],['Deuteronomy 6:5-7','Teaching at home']]},
  {id:'grief',label:'Grief and loss',q:'grief',about:'When someone we love dies, the Bible gives comfort that is real, and a hope that is sure.',days:[
    ['John 11:32-44','Jesus wept'],['Ecclesiastes 9:5, 10','The condition of the dead'],['Psalm 34:18','Near to the brokenhearted'],['2 Corinthians 1:3, 4','The God of all comfort'],['Acts 24:15','A resurrection']]},
  {id:'unfair',label:'When life feels unfair',q:'why does God allow suffering',about:'Why bad things happen, and why we can still trust that Jehovah is just.',days:[
    ['Ecclesiastes 9:11','Time and unforeseen occurrence'],['James 1:13','God does not test us with evil'],['Psalm 73:1-17','When the wicked seem to do well'],['Deuteronomy 32:4','All his ways are justice'],['Romans 12:17-21','Leave it to Jehovah']]},
  {id:'faith',label:'Staying strong in faith',q:'faith',about:'What faith is, and how to keep it strong when life gets hard.',days:[
    ['Hebrews 11:1-6','What faith is'],['Hebrews 12:1-3','Run with endurance'],['James 1:2-5','Trials can help us grow'],['1 Corinthians 10:13','A way out'],['Psalm 1:1-3','Like a tree by the water']]},
  {id:'others',label:'Getting along with others',q:'forgiveness',about:'Making peace, forgiving, and being patient with the people around us.',days:[
    ['Matthew 5:23, 24','Make peace first'],['Matthew 18:21, 22','How many times to forgive'],['Proverbs 19:11','Overlook an offense'],['Romans 12:17, 18','Be peaceable with all'],['Ephesians 4:31, 32','Kind and compassionate']]}
];
function flatFields(fs){
  const o=[];
  fs.forEach(f=>{if(f.type==='group') o.push(...flatFields(f.fields)); else if(f.prop) o.push(f);});
  return o;
}
const WEEK_FLAT=flatFields(WEEK_FIELDS).concat(PATH_FIELDS);
const MIN_FLAT=flatFields(MIN_FIELDS);
const MONTH_FIELDS=[
  {prop:'wentWell',label:'What went well',multi:true},
  {prop:'improve',label:'What I want to improve',multi:true},
  {prop:'nextGoal',label:'My goal for next month',multi:true}
];

const CATS=["Jehovah's qualities","Faith and trust","Prayer","Family","Relationships","Temptation and conduct","Trials and endurance","Ministry","Answers for the ministry","Kingdom and future hope","Other"];
const CAT_RENAMED={'Future promises':'Kingdom and future hope'};
const TPL_CHARACTER="NAME AND MEANING\n\nFAMILY AND BACKGROUND\n\nTIME PERIOD AND CONDITIONS\nWhat was the world like? What pressures did this person face?\n\nPLACE IN THE BIBLE'S OVERALL STORY\n\nIMPORTANT EVENTS\n-\n-\n-\n\nIMPORTANT DECISIONS\nWhat choices did this person make? Why were those choices difficult?\n\nSTRENGTHS AND GOOD QUALITIES\n\nWEAKNESSES OR LIMITATIONS\n\nRELATIONSHIP WITH JEHOVAH\nHow did Jehovah treat, guide, correct, or bless this person?\n\nKEY SCRIPTURES\n\nWHAT OTHER BIBLE WRITERS SAID\n\nWHAT I SHOULD IMITATE\n\nWHAT I SHOULD AVOID\n\nMAIN LESSON\nOne-sentence summary:\n\nSOURCES\n";
const TPL_BOOK="NAME AND MEANING\n\nWRITER\n\nTIME PERIOD COVERED\n\nLOCATION AND HISTORICAL SETTING\n\nPURPOSE OF THE BOOK\n\nBASIC OUTLINE\n1.\n2.\n3.\n4.\n\nMAIN PEOPLE\n\nMAJOR EVENTS\n\nWHAT THE BOOK TEACHES ABOUT JEHOVAH\n\nIMPORTANT COVENANTS OR PROMISES\n\nCONNECTION TO JESUS AND THE KINGDOM\n\nKEY SCRIPTURES\n\nMY SUMMARY OF THE BOOK\nWrite this after completing the book.\n\nQUESTIONS I STILL HAVE\n\nSOURCES\n";
const TPL_THEME="WHAT THIS THEME MEANS\n\nKEY SCRIPTURES\n\nHOW JEHOVAH SHOWS IT\n\nEXAMPLES OF PEOPLE WHO SHOWED IT OR LACKED IT\n\nHOW I CAN SHOW IT\n\nQUESTIONS I STILL HAVE\n\nSOURCES\n";

/* ---------- Bible reading: questions that fit the kind of book ---------- */
const KINDS={
  accounts:{name:'Accounts',q:[['summary','What happened?','The account in a sentence or two'],['note','What does it show about Jehovah?',''],['people','Who made a choice I can learn from, good or bad?','']]},
  law:{name:'Law',q:[['summary','What arrangement or law is this?','What was Israel asked to do, and when?'],['principle','What principle is behind it?','Why it mattered, then and now'],['note','What does it show about Jehovah?','His holiness, his mercy, his care for details…']]},
  poetry:{name:'Poetry and wisdom',q:[['summary','What truth or feeling is expressed?','Comfort, trust, praise, grief, wisdom…'],['note','What does it say about Jehovah?','How the writer saw him'],['keepLine','A line I want to remember','Copy the line, then add the reference']]},
  prophecy:{name:'Prophecy',q:[['summary',"What's the message, to whom, and why?",'Who was it for, and what was happening then?'],['note',"What does it show about Jehovah's purpose?",'What he will do, and why he can be trusted to do it'],['fulfil','How was it fulfilled, or how will it be?','A good one to look up. Save it as a question if you are not sure.']]},
  letters:{name:'Letters',q:[['summary','What counsel is given?','The main things the writer asks them to do'],['reasons','What reasons are given for it?','The "because" or "so that" behind the counsel'],['apply','How can I apply it?','One specific way this week']]}
};
const QPROPS=['summary','principle','reasons','note','people','keepLine','fulfil','apply'];
/* which set fits a chapter: book index (0 = Genesis) and chapter */
function kindOf(bi,ch){
  const name=BOOKS[bi][0],r=(a,b)=>ch>=a&&ch<=b;
  if(name==='Exodus') return r(20,31)||r(35,40)?'law':'accounts';
  if(name==='Leviticus') return 'law';
  if(name==='Numbers') return r(11,25)||r(31,32)?'accounts':'law';
  if(name==='Deuteronomy') return r(5,30)?'law':'accounts';
  if(['Job','Psalms','Proverbs','Ecclesiastes','Song of Solomon','Lamentations'].indexOf(name)>=0) return 'poetry';
  if(name==='Daniel') return ch<=6?'accounts':'prophecy';
  if(name==='Jonah') return 'accounts';
  if(bi>=BOOKS.findIndex(b=>b[0]==='Isaiah')&&bi<NT_START) return 'prophecy';
  if(name==='Revelation') return 'prophecy';
  if(bi>=BOOKS.findIndex(b=>b[0]==='Romans')) return 'letters';
  return 'accounts';
}
function bibleKind(s){
  if(s&&KINDS[s.kind]) return s.kind;
  const chs=typeof todayChapters==='function'?todayChapters(draft.date):[];
  if(chs.length){const p=gPos(chs[0]);return kindOf(p.bi,p.ch);}
  const r=parseRef(s&&s.ref||'').out[0];
  return r?kindOf(r.bi,r.chapters[0]):'accounts';
}
const deepOpen=new Set(),offPlan=new Set();
/* the questions fold away on a day you only wrote the one line */
function deepVisible(s){
  if(!s) return true;
  return !nz(s.line)||deepOpen.has(draft.date)||QPROPS.some(p=>nz(s[p]))||!!nz(s.gems);
}
/* "What I read" is only needed when you read something other than today's plan */
function showReadBox(s){
  if(readPath()==='topics'&&!offPlan.has(draft.date)){const ti=topicInfo();return !!nz(s.ref)&&!(ti&&ti.t.days.some(d=>d[0]===nz(s.ref)));}
  const chs=todayChapters(draft.date);
  if(!chs.length||offPlan.has(draft.date)) return true;
  return !!nz(s.ref)&&nz(s.ref)!==seqLabel(chs);
}
function setFieldLabel(wrap,num,text,hint){
  const lab=wrap.querySelector('label'),inp=wrap.querySelector('textarea,input');
  if(lab) lab.replaceChildren(...(num?[el('span',{class:'qn','aria-hidden':'true',text:String(num)})]:[]),text);
  if(inp&&hint!=null) inp.placeholder=hint;
}
function paintBibleLayout(s){
  const deep=$('d-bible-g-deep'),more=$('morewrap-bible');
  if(!deep||!more) return;
  const kind=bibleKind(s),K=KINDS[kind];
  const w=p=>$('d-bible-w-'+p);
  QPROPS.forEach(p=>{const e=w(p);if(e) e.hidden=true;});
  K.q.forEach((x,i)=>{const e=w(x[0]);e.hidden=false;setFieldLabel(e,i+1,x[1],x[2]);deep.append(e);});
  deep.append(w('gems'));
  const extra=kind==='letters'?['note','What does it show about Jehovah? (optional)','']:['apply',"Something I'll do (optional)",'One specific thing'];
  const ee=w(extra[0]);ee.hidden=false;setFieldLabel(ee,0,extra[1],extra[2]);more.append(ee);
  const pick=$('kindPick');
  if(pick){
    const sel=el('select',{id:'kindSel','aria-label':'Questions for'},
      [['','Automatic ('+KINDS[bibleKind(Object.assign({},s,{kind:''}))].name+')']].concat(Object.keys(KINDS).map(k=>[k,KINDS[k].name])).map(o=>el('option',{value:o[0],text:o[1]})));
    sel.value=KINDS[s.kind]?s.kind:'';
    sel.addEventListener('change',()=>{draft.bible.kind=sel.value;draft.bible.updatedAt=Date.now();touchDay();paintHabits();});
    pick.replaceChildren(el('div',{class:'kindrow'},el('label',{for:'kindSel',text:'Questions for'}),sel));
  }
  const dv=deepVisible(s);
  const db=$('deeperBtn');
  if(db) db.replaceChildren(...(dv?[]:[el('button',{type:'button',class:'morebtn dashed',onclick:()=>{deepOpen.add(draft.date);paintHabits();}},
    el('span',{},'Go deeper ',el('span',{class:'hint',text:'· 3 questions, a gem, and more'})),svg(ICON_DOWN))]));
  const mb=$('more-bible');
  if(!dv){mb.hidden=true;more.hidden=true;}
}

/* ---------- helpers ---------- */
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseKey=k=>{const p=k.split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);};
const addDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const todayKey=()=>keyOf(new Date());
const clone=o=>JSON.parse(JSON.stringify(o));
const fmtShort=d=>d.toLocaleDateString(undefined,{month:'short',day:'numeric'});
const fmtDay=d=>d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const monthOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1);
function mondayOf(k){const d=parseKey(k);return keyOf(addDays(d,-((d.getDay()+6)%7)));}
function cut(s,n){return String(s||'').replace(/\s+/g,' ').trim().slice(0,n);}

function el(tag,props,...kids){
  const n=document.createElement(tag);
  if(props){
    for(const k of Object.keys(props)){
      const v=props[k];
      if(k==='class') n.className=v;
      else if(k==='text') n.textContent=v;
      else if(k.indexOf('on')===0) n.addEventListener(k.slice(2),v);
      else if(v===true) n.setAttribute(k,'');
      else if(v!==false&&v!=null) n.setAttribute(k,v);
    }
  }
  for(const kid of kids.flat(Infinity)){
    if(kid==null||kid===false) continue;
    n.append(kid.nodeType?kid:document.createTextNode(String(kid)));
  }
  return n;
}
/* fills a box, leaving out anything that is not there (the browser would print the word "null") */
function fill(box,...kids){box.replaceChildren(...kids.flat().filter(x=>x!=null&&x!==false&&x!==''));return box;}
function svg(html){const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstChild;}
const ICON_CHECK='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_LEFT='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_RIGHT='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_OUT='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_SEARCH='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/></svg>';
const ICON_PLUS='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const ICON_DOWN='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* form controls shared by every editor */
/* Field types: text (default), multi (textarea), select, check, head, note, slot, and group.
   A group holds other fields; style is box, card, sub, plain, row2 or fold.
   showIf(data) hides a field or group; link adds a "Read it on jw.org" link for scripture references. */
function mkControl(f,idPrefix,onChange){
  if(f.type==='group') return mkGroup(f,idPrefix,onChange);
  if(f.type==='head') return el('h3',{class:'subhead',text:f.label});
  if(f.type==='note') return el('p',{class:'hint',text:f.label});
  if(f.type==='slot') return el('div',{id:f.id});
  const id=idPrefix+'-'+f.prop,wid=idPrefix+'-w-'+f.prop;
  if(f.type==='check'){
    const cb=el('input',{type:'checkbox',id:id});
    cb.addEventListener('change',()=>onChange(f.prop,cb.checked,f));
    return el('div',{class:'checkrow',id:wid},cb,el('label',{for:id,text:f.label}));
  }
  let inp;
  if(f.type==='select') inp=el('select',{id:id},f.options.map(o=>el('option',{value:o[0],text:o[1]})));
  else if(f.multi) inp=el('textarea',{id:id,class:'fmt',rows:f.rows||2,autocomplete:'off',placeholder:f.hint||''});
  else inp=el('input',{type:'text',id:id,autocomplete:'off',placeholder:f.hint||''});
  if(f.multi&&(f.rows||2)>=10) inp.classList.add('tall');
  if(f.inputmode) inp.setAttribute('inputmode',f.inputmode);
  const link=f.link?el('div',{class:'reflinks',id:id+'-link',hidden:true}):null;
  const chips=f.multi&&!f.noChips?el('div',{class:'refchips',id:id+'-refs',hidden:true}):null;
  inp.addEventListener(f.type==='select'?'change':'input',()=>{
    onChange(f.prop,inp.value,f);
    if(link) refLink(link,inp.value);
    if(chips) refChips(chips,inp.value);
  });
  const lab=f.bare?el('label',{for:id,class:'sr',text:f.label}):el('label',{for:id,text:f.label});
  return el('div',{class:'field',id:wid},lab,inp,link,chips);
}
/* scriptures typed in a note show underneath it as links into JW Library */
function refChips(box,value){
  const seen=new Set(),refs=findRefs(value).filter(r=>!seen.has(r.label)&&seen.add(r.label)).slice(0,8);
  box.hidden=!refs.length;
  box.replaceChildren(...refs.map(r=>el('a',{class:'refchip',href:refHref(r)},r.label)));
}
function mkGroup(f,idPrefix,onChange){
  const kids=f.fields.map(x=>mkControl(x,idPrefix,onChange));
  const gid=f.gid?idPrefix+'-g-'+f.gid:(f.id||null);
  if(f.style==='fold') return el('details',{class:'fold',id:gid},el('summary',{text:f.label}),el('div',{class:'foldbody'},kids));
  if(f.style==='card'&&f.collapse){
    const key=idPrefix+'-c-'+f.gid,open=CARD_OPEN.has(key);
    const headKids=f.fields.filter(x=>x.head).map(x=>mkControl(x,idPrefix,onChange));
    const body=el('div',{class:'wcard-body',id:key+'-body',hidden:!open},
      f.note?el('p',{class:'hint',text:f.note}):null,f.fields.filter(x=>!x.head).map(x=>mkControl(x,idPrefix,onChange)));
    return el('section',{class:'wcard collapsible'+(open?' open':''),id:gid},
      el('button',{type:'button',class:'wcard-toggle','aria-expanded':String(open),'aria-controls':key+'-body',onclick:()=>toggleCard(key)},
        el('span',{class:'wcard-titles'},el('span',{class:'wcard-h',id:f.titleId||null,text:f.label}),el('span',{class:'wcard-sum',id:idPrefix+'-gs-'+f.gid})),
        svg(ICON_DOWN)),
      headKids.length?el('div',{class:'wcard-checks'},headKids):null,
      body);
  }
  if(f.style==='card') return el('section',{class:'wcard',id:gid},
    el('h3',{class:'wcard-h',id:f.titleId||null,text:f.label}),f.note?el('p',{class:'hint',text:f.note}):null,kids);
  if(f.style==='row2') return el('div',{class:'row2',id:gid},kids);
  if(f.style==='plain') return el('div',{class:'plainbox',id:gid},kids);
  if(f.style==='grp') return el('div',{class:'grp',id:gid,role:'group','aria-label':f.label},el('p',{class:'boxlabel','aria-hidden':'true',text:f.label}),kids);
  return el('div',{class:'scripbox',role:'group','aria-label':f.label,id:gid},el('p',{class:'boxlabel','aria-hidden':'true',text:f.label}),kids);
}
/* folding cards remember whether they are open for this visit */
const CARD_OPEN=new Set();
function toggleCard(key,force){
  const b=document.getElementById(key+'-body');
  if(!b) return;
  const open=force!=null?!!force:b.hidden;
  b.hidden=!open;
  if(open) CARD_OPEN.add(key); else CARD_OPEN.delete(key);
  const sec=b.parentNode;
  sec.classList.toggle('open',open);
  sec.querySelector('.wcard-toggle').setAttribute('aria-expanded',String(open));
  if(open) b.querySelectorAll('textarea').forEach(t=>autoGrow(t,true));
}
function paintSummaries(fields,idPrefix,d){
  fields.forEach(f=>{
    if(f.type!=='group') return;
    if(f.summary&&f.gid){const n=document.getElementById(idPrefix+'-gs-'+f.gid);if(n) n.textContent=f.summary(d||{});}
    paintSummaries(f.fields,idPrefix,d);
  });
}
/* text boxes start small and grow with what you write */
/* While you type, a box only ever grows (never shrinks and regrows), so the page does not
   bounce on phones. It is resized to fit exactly when you leave the box, keeping the page
   where it was. */
function autoGrow(t,exact){
  if(!t||t.offsetParent===null) return;
  if(!exact){
    if(t.scrollHeight>t.clientHeight+1) t.style.height=Math.min(t.scrollHeight+2,1200)+'px';
    return;
  }
  const y=window.scrollY;
  t.style.height='auto';
  t.style.height=Math.min(t.scrollHeight+2,1200)+'px';
  if(window.scrollY!==y) window.scrollTo(0,y);
}
/* What is typed is in the draft at once, so a box that differs is out of date, even the one with
   the cursor in it. Leaving it would put old words back over another device's at the next key. */
function setBox(i,v){
  if(i.value===v) return;
  const at=i===document.activeElement&&/^(text|search|textarea)$/.test(i.type)?[i.selectionStart,i.selectionEnd,i.value.length]:null;
  i.value=v;
  if(at) try{at[0]===at[2]?i.setSelectionRange(v.length,v.length):i.setSelectionRange(at[0],at[1]);}catch(e){}
}
function paintControl(f,idPrefix,value,force,data){
  const d=data||{};
  if(f.type==='group'){
    if(f.showIf&&f.gid){const g=document.getElementById(idPrefix+'-g-'+f.gid);if(g) g.hidden=!f.showIf(d);}
    if(f.summary&&f.gid){const n=document.getElementById(idPrefix+'-gs-'+f.gid);if(n) n.textContent=f.summary(d);}
    f.fields.forEach(x=>paintControl(x,idPrefix,d[x.prop],force,d));
    return;
  }
  if(!f.prop) return;
  if(f.showIf){const w=document.getElementById(idPrefix+'-w-'+f.prop);if(w) w.hidden=!f.showIf(d);}
  const i=document.getElementById(idPrefix+'-'+f.prop);
  if(!i) return;
  if(f.old){const w=document.getElementById(idPrefix+'-w-'+f.prop);if(w&&i!==document.activeElement) w.hidden=!(f.type==='check'?value:nz(value));}
  if(f.type==='check'){i.checked=!!value;return;}
  const v=String(value==null?'':value);
  setBox(i,v);
  if(i.tagName==='TEXTAREA') autoGrow(i,i!==document.activeElement);
  if(f.link){const a=document.getElementById(idPrefix+'-'+f.prop+'-link');if(a) refLink(a,i.value);}
  if(f.multi&&!f.noChips){const c=document.getElementById(idPrefix+'-'+f.prop+'-refs');if(c) refChips(c,i.value);}
}

/* scripture links to the Watchtower Online Library (a link only; nothing is copied from the site) */
function looksLikeRef(t){
  const segs=String(t||'').split(';').map(s=>s.trim()).filter(Boolean);
  return segs.length>0&&segs.every(seg=>{
    const m=seg.match(/^((?:[1-3]\s*)?[A-Za-z][A-Za-z.\s]*?)\s*(\d[\d\s,:\-–—]*)$/);
    return !!m&&findBook(m[1])>=0;
  });
}
/* JW Library verse code: book (2 digits), chapter (3), verse (3). Psalm 37:4 is 19037004.
   Uses the first reference when there are several. Returns null without a chapter and verse. */
function bibleCode(t){
  const seg=String(t||'').split(';')[0].trim();
  const m=seg.match(/^((?:[1-3]\s*)?[A-Za-z][A-Za-z.\s]*?)\s*(\d[\d\s,:\-–—]*)$/);
  if(!m) return null;
  const bi=findBook(m[1]);
  if(bi<0) return null;
  const r=m[2].replace(/\s+/g,'').match(/^(\d+):(\d+)(?:[,\-–—](\d+)(?::(\d+))?)?/);
  if(!r) return null;
  const c1=+r[1],v1=+r[2];
  let c2=c1,v2=v1;
  if(r[4]){c2=+r[3];v2=+r[4];}else if(r[3]){v2=+r[3];}
  if(c1<1||c1>BOOKS[bi][1]||c2<c1||c2>BOOKS[bi][1]||v1<1||(c2===c1&&v2<v1)) return null;
  const code=(c,v)=>String(bi+1).padStart(2,'0')+String(c).padStart(3,'0')+String(v).padStart(3,'0');
  const a=code(c1,v1),b=code(c2,v2);
  return a===b?a:a+'-'+b;
}
function refLink(box,value){
  const t=String(value||'').trim();
  const ok=looksLikeRef(t);
  box.hidden=!ok;
  if(!ok) return;
  const code=bibleCode(t);
  const kids=[];
  if(code){
    kids.push(el('a',{class:'reflink',href:'jwlibrary:///finder?wtlocale=E&prefer=lang&pub=nwtsty&bible='+code},
      'Open '+t.split(';')[0].trim()+' in JW Library'));
  }
  const web=el('a',{class:code?'reflink alt':'reflink',target:'_blank',rel:'noopener noreferrer',
    href:'https://wol.jw.org/en/wol/l/r1/lp-e?q='+encodeURIComponent(t)},code?'jw.org':'Read '+t+' on jw.org');
  web.append(svg(ICON_OUT));
  kids.push(web);
  box.replaceChildren(...kids);
}

/* Shows notes with bullets, numbers, to-dos and CAPITAL headings as formatted text.
   onToggle(lineIndex) makes to-do boxes tickable. */
const LIST_RE=/^(\s*)([•◦☐☑]|\d+[.)]|[-*])\s+(.*)$/;
function richText(text,onToggle){
  const box=el('div',{class:'rt'});
  String(text||'').split('\n').forEach((line,i)=>{
    if(!line.trim()) return;
    if(/^#{1,6} /.test(line)){const n=line.match(/^(#{1,6}) (.*)$/);box.append(appendInline(el('h'+n[1].length),n[2]));return;}
    if(line.startsWith('> ')){box.append(appendInline(el('blockquote'),line.slice(2)));return;}
    const m=line.match(LIST_RE);
    if(m){
      const lvl=Math.min(4,Math.floor(m[1].replace(/\t/g,'    ').length/4));
      const pad='margin-left:'+(lvl*20)+'px';
      if(m[2]==='☐'||m[2]==='☑'){
        const cb=el('input',{type:'checkbox'});
        cb.checked=m[2]==='☑';
        if(onToggle) cb.addEventListener('change',()=>onToggle(i)); else cb.disabled=true;
        box.append(el('label',{class:'rt-todo',style:pad},cb,appendInline(el('span'),m[3])));
      }else{
        const mk=/^\d/.test(m[2])?m[2]:(lvl?'◦':'•');
        box.append(el('div',{class:'rt-li',style:pad},el('span',{class:'mk','aria-hidden':'true',text:mk}),appendInline(el('span'),m[3])));
      }
      return;
    }
    const t=line.trim();
    if(t.length>=3&&/[A-Z]/.test(t)&&!/[a-z]/.test(t)) box.append(el('h4',{class:'rt-h',text:t}));
    else box.append(appendInline(el('p'),line));
  });
  return box;
}

/* ---------- normalizers ---------- */
function normHabit(s){
  s=s||{};
  const o={done:!!s.done};
  HPROPS.forEach(p=>{o[p]=String(s[p]||'');});
  o.links=validLinks(s.links);
  o.updatedAt=Number(s.updatedAt)||0;
  return o;
}
function normDay(v,date){
  const out={date:date,updatedAt:(v&&Number(v.updatedAt))||0};
  HABITS.forEach(hb=>{out[hb.key]=normHabit(v&&v[hb.key]);});
  return out;
}
function hasContent(s){return !!(s.done||HPROPS.some(p=>s[p]));}
function doneCount(day){return HABITS.filter(hb=>day[hb.key].done).length;}
function normWeek(v,start){
  const o={start:start,updatedAt:(v&&Number(v.updatedAt))||0};
  WEEK_FLAT.forEach(f=>{o[f.prop]=f.type==='check'?!!(v&&v[f.prop]):String((v&&v[f.prop])||'');});
  o.ministry=!!(v&&v.ministry);
  o.reviewQs=String((v&&v.reviewQs)||'');
  return o;
}
function normMin(v,id){
  const o={month:id,updatedAt:(v&&Number(v.updatedAt))||0};
  MIN_FLAT.forEach(f=>{o[f.prop]=f.type==='check'?!!(v&&v[f.prop]):String((v&&v[f.prop])||'');});
  return o;
}
function normMonth(v,id){
  const o={month:id,updatedAt:(v&&Number(v.updatedAt))||0};
  MONTH_FIELDS.forEach(f=>{o[f.prop]=String((v&&v[f.prop])||'');});
  return o;
}
function normGeneric(v,id,props,extra){
  const o={id:id,createdAt:Number(v&&v.createdAt)||0,updatedAt:Number(v&&v.updatedAt)||0};
  props.forEach(p=>{o[p]=String((v&&v[p])||'');});
  o.deletedAt=Number(v&&v.deletedAt)||0;
  o.links=validLinks(v&&v.links);
  if(extra) extra(o,v||{});
  return o;
}
function normQuiz(v,id){
  return {id:id,date:String((v&&v.date)||''),scope:String((v&&v.scope)||''),total:Number(v&&v.total)||0,score:Number(v&&v.score)||0,results:Array.isArray(v&&v.results)?v.results:[],createdAt:Number(v&&v.createdAt)||0,updatedAt:Number(v&&v.updatedAt)||0};
}

/* ---------- state and saving ---------- */
const S={root:null,connecting:true,days:{},quizzes:{},sel:todayKey(),weekSel:mondayOf(todayKey()),monthSel:monthOf(new Date()),
  tab:'today',lib:'shelf',rev:'overview',fresh:false,daysLoaded:false,histLimit:30,hq:'',bible:{read:{},log:{},again:{},start:null,startAt:0,stop:null,rounds:0,updatedAt:0},garden:{updatedAt:0},mode:'local'};
let draft=normDay(null,S.sel);
let expanded=new Set();
const moreOpen=new Set();
let lastToday=todayKey();

const pending=new Map();
let writing=false;
let dayTimer=null;

function setStatus(text,mode){
  if(text==='Saved'||text==='Up to date') text=savedStatus();
  $('statusText').textContent=text;
  if($('writingStatus')) $('writingStatus').textContent=text;
  $('status').classList.toggle('err',mode==='err'||mode==='retry');
  $('status').classList.toggle('calm',/^(Saved|Synced|Saving|Loading)/.test(text));
  $('retry').hidden=mode!=='retry';
}
/* payload is the whole record (used on this device); write, when given, is just the parts
   that changed, merged into the saved copy so another device's changes are kept */
function enqueue(coll,id,payload,write){
  const key=coll+'/'+id,prev=pending.get(key);
  if(write&&prev) write=prev.write?window.DSL.mergeParts(prev.write,write):null;
  pending.set(key,{coll:coll,id:id,payload:payload,write:write||null});
  pump();
}
async function pump(){
  if(writing) return;
  if(!S.root){
    if(pending.size&&!S.connecting) setStatus('Not saved. Saving is not available in this view.','err');
    return;
  }
  writing=true;
  try{
    while(pending.size){
      const key=pending.keys().next().value;
      const item=pending.get(key);
      pending.delete(key);
      try{
        const ref=S.root.collection(item.coll).doc(item.id);
        if(item.payload===null) await ref.delete();
        else if(item.write) await ref.set(item.write,{merge:true});
        else await ref.set(item.payload);
      }catch(e){
        if(!pending.has(key)) pending.set(key,item);
        setStatus('Not saved yet.','retry');
        return;
      }
    }
  }finally{
    writing=false;
    if(!pending.size){updateSyncStatus();settleDrafts();[WK,MO,MIN].forEach(st=>st.sync());if(syncDraft()) renderToday();fillLater();}
  }
}
function newId(coll){
  return S.root?S.root.collection(coll).doc().id:'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
}

/* ---------- asking Claude ---------- */
function aiReady(){return !!window.DSL.sample();}
function helpError(e){
  const c=e&&e.code;
  if(c==='no_ai') return 'AI help is not set up yet. Add an API key under Settings.';
  if(c==='bad_key') return 'The API key was not accepted. Check it under Settings.';
  if(c==='bad_model') return 'The model name was not accepted. Check it under Settings.';
  if(c==='rate_limited') return 'Too many requests, or the API account is out of credits. Check your API account.';
  if(c==='network') return 'Could not reach the AI service. Check your connection.';
  if(c==='invalid_json') return 'The AI sent back something this page could not read. Try again.';
  if(c==='cancelled') return '';
  if(c==='upstream_error'&&e.message) return 'The AI service said: '+String(e.message).slice(0,160);
  return 'Could not get an answer right now. Try again.';
}
async function claudeText(prompt){
  const s=window.DSL.sample();
  if(!s) throw {code:'no_ai'};
  const r=await s(prompt);
  return String((r&&r.text)||'').trim();
}
async function claudeJson(prompt){
  const s=window.DSL.sample();
  if(!s) throw {code:'no_ai'};
  return s.json(prompt);
}
function helpRules(){
  return [
    'The user studies the Bible every day with the New World Translation and publications from jw.org, and writes their own notes. They want help noticing things they may have missed.',
    'Rules:',
    '- Do not quote the Bible or any publication. Do not give page numbers, paragraph numbers, or article titles you are not sure exist.',
    '- Stick to points that are well established. If you are unsure about something, say so plainly.',
    '- Write about Jehovah the way the user does in their notes.',
    '- Do not repeat what the user already wrote.',
    '- Plain text only. No markdown symbols and no asterisks.'
  ].join('\n');
}
function studyHelpPrompt(hb,s){
  return helpRules()+'\n\nKeep the whole answer under 220 words. Use these short headings in capitals, each followed by 2 to 4 lines that start with "- ":\nBACKGROUND\nTHINGS YOU MAY HAVE MISSED\nVERSES TO LOOK UP\nQUESTIONS TO THINK ABOUT\nWHERE TO CHECK (search words to use on jw.org or in JW Library)\n\n'
    +'Subject: '+hb.label+'\nReading or topic: '+(s.ref||'(not given)')
    +'\nWhat happened, in the user\'s words: '+(s.summary||'(none)')
    +'\nIn one sentence: '+(s.line||'(none)')
    +'\nSpiritual gems the user found: '+(s.gems||'(none)')
    +'\nWhat the user learned: '+(s.note||'(none)')
    +'\nPeople and their choices, in the user\'s words: '+(s.people||'(none)')
    +'\nVerse that stood out: '+(s.verse||'(none)')
    +'\nThe user\'s question: '+(s.question||'(none)');
}
function questionHelpPrompt(q){
  return helpRules()+'\n\nHelp the user research this question. Keep the whole answer under 220 words. Use these short headings in capitals, each followed by 2 to 4 lines that start with "- ":\nWHAT THE PASSAGE IS ABOUT\nVERSES TO LOOK UP\nSEARCH WORDS FOR JW.ORG OR JW LIBRARY\nA STARTING POINT TO CHECK (label it as something to verify, not a final answer)\n\n'
    +'Question: '+q.text+'\nWhere it came up: '+(q.ref||'(not given)')+'\nWhat the user has found so far: '+(q.answer||'(nothing yet)');
}

/* ---------- generic collections: questions, treasury, notebook ---------- */
const COLL={};
const MEET_LABEL={midweek:'Midweek meeting',public:'Public talk',wt:'Watchtower Study',circuit:'Circuit assembly',convention:'Convention',memorial:'Memorial',talk:'Talk or part',ministry:'Ministry',meeting:'Other meeting'};
const MEET_KINDS=Object.keys(MEET_LABEL);
const TALK_KINDS=['public','talk','circuit','convention','memorial'];
const meetIn=list=>i=>list.indexOf(i.kind)>=0;
const UNITS={chapter:['chapter','chapters'],lesson:['lesson','lessons'],article:['article','articles'],section:['section','sections']};
const LESSON_FIELDS=[
  {prop:'learned',label:'What I learned',multi:true,rows:3},
  {prop:'scriptures',label:'Key scriptures',multi:true,hint:'For example, James 2:23; Psalm 25:14'},
  {prop:'apply',label:'How I can apply it',multi:true,hint:'One thing to do this week'},
  {prop:'question',label:'Question to look into next',multi:true}];
const COLL_CFG=[
  {key:'questions',coll:'questions',plural:'Questions',singular:'question',defaultFilter:'open',
    empty:'No questions yet. When something in your reading puzzles you, add it here and come back with the answer.',
    fields:[
      {prop:'text',label:'Question',multi:true,hint:'What do you want to understand?'},
      {prop:'ref',label:'Where it came up',hint:'For example, Genesis 4:23-24'},
      {prop:'status',label:'Status',type:'select',options:[['open','Open'],['answered','Answered']]},
      {prop:'answer',label:'What I found',multi:true,rows:5},
      {prop:'sources',label:'Where I found it',hint:'For example, Insight, a study note, jw.org'}],
    help:{label:'Research help',build:questionHelpPrompt,ok:q=>q.text.trim()},
    norm:(v,id)=>normGeneric(v,id,['text','ref','status','answer','sources','help','fromDate'],(o,raw)=>{if(o.status!=='answered') o.status='open';o.answeredAt=Number(raw.answeredAt)||0;}),
    make:()=>({text:'',ref:'',status:'open',answer:'',sources:'',help:'',fromDate:'',answeredAt:0}),
    onChange:(d,prop,val)=>{if(prop==='status'&&val==='answered'&&!d.answeredAt) d.answeredAt=Date.now();},
    filters:()=>[{id:'open',label:'Open',test:i=>i.status!=='answered'},{id:'answered',label:'Answered',test:i=>i.status==='answered'},{id:'all',label:'All',test:()=>true}],
    search:i=>[i.text,i.ref,i.answer,i.sources].join(' '),
    row:i=>({title:i.text||'Untitled question',chips:[i.ref,i.status==='answered'?'Answered':''].filter(Boolean),snippet:i.status==='answered'?i.answer:''})},
  {key:'prayers',coll:'prayers',plural:'Prayer list',singular:'prayer item',defaultFilter:'open',
    empty:'Nothing here yet. Add things you want to pray about, and come back later to note how they were answered.',
    fields:[
      {prop:'text',label:'What I want to pray about',multi:true,hint:'Keep it short'},
      {prop:'status',label:'Status',type:'select',options:[['open','Still praying about it'],['answered','Answered']]},
      {prop:'answer',label:'How it was answered',multi:true,showIf:d=>d.status==='answered'}],
    norm:(v,id)=>normGeneric(v,id,['text','status','answer'],(o,raw)=>{if(o.status!=='answered') o.status='open';o.answeredAt=Number(raw.answeredAt)||0;}),
    make:()=>({text:'',status:'open',answer:'',answeredAt:0}),
    onChange:(d,prop,val)=>{if(prop==='status'&&val==='answered'&&!d.answeredAt) d.answeredAt=Date.now();},
    filters:()=>[{id:'open',label:'Praying about',test:i=>i.status!=='answered'},{id:'answered',label:'Answered',test:i=>i.status==='answered'},{id:'all',label:'All',test:()=>true}],
    search:i=>[i.text,i.answer].join(' '),
    row:i=>({title:i.text||'Untitled',chips:[i.status==='answered'?'Answered':''].filter(Boolean),snippet:i.answer})},
  {key:'verses',coll:'verses',plural:'Scripture Treasury',singular:'scripture',defaultFilter:'all',
    empty:'Nothing saved yet. Save a verse that stood out from your daily reading, or add one here.',
    fields:[
      {prop:'ref',label:'Scripture',hint:'For example, Genesis 6:9',link:true},
      {prop:'text',label:'Scripture text (optional)',multi:true,hint:'Type or paste it if you want it here'},
      {prop:'category',label:'Category',type:'select',options:[['','Choose one']].concat(CATS.map(c=>[c,c]))},
      {prop:'context',label:'Context',multi:true},
      {prop:'why',label:'Why it matters to me',multi:true},
      {prop:'when',label:'When I could use it',multi:true}],
    norm:(v,id)=>normGeneric(v,id,['ref','text','category','context','why','when','nextReview','lastReviewed'],(o,raw)=>{o.level=Number(raw.level)||0;if(CAT_RENAMED[o.category]) o.category=CAT_RENAMED[o.category];}),
    make:()=>({ref:'',text:'',category:'',context:'',why:'',when:'',level:0,nextReview:'',lastReviewed:''}),
    filters:items=>[{id:'all',label:'All',test:()=>true}].concat(CATS.filter(c=>items.some(i=>i.category===c)).map(c=>({id:c,label:c,test:i=>i.category===c}))),
    search:i=>[i.ref,i.text,i.category,i.context,i.why,i.when].join(' '),
    row:i=>({title:i.ref||'Untitled scripture',chips:[i.category].filter(Boolean),snippet:i.why})},
  {key:'notes',coll:'notes',plural:'Notebook',singular:'note',defaultFilter:'all',readField:'body',
    empty:'No notes yet. Start a Bible character, a Bible book, a theme, or a blank note.',
    fields:[
      {prop:'title',label:'Title',hint:'What is this about?'},
      {prop:'topic',label:'Topic',hint:'For example, a Bible book or a subject'},
      {prop:'body',label:'Notes',multi:true,rows:14}],
    templates:[
      {id:'blank',label:'Blank note',title:'',body:''},
      {id:'character',label:'Bible character',title:'Bible character: ',body:TPL_CHARACTER},
      {id:'book',label:'Bible book',title:'Bible book: ',body:TPL_BOOK},
      {id:'theme',label:'Theme',title:'Theme: ',body:TPL_THEME}],
    norm:(v,id)=>normGeneric(v,id,['title','topic','body','kind'],(o)=>{if(!o.kind) o.kind='blank';}),
    make:tpl=>({title:tpl?tpl.title:'',topic:'',body:tpl?tpl.body:'',kind:tpl?tpl.id:'blank'}),
    filters:items=>{
      const kinds=[{id:'character',label:'Characters',test:i=>i.kind==='character'},{id:'book',label:'Books',test:i=>i.kind==='book'},{id:'theme',label:'Themes',test:i=>i.kind==='theme'},{id:'blank',label:'Other',test:i=>['character','book','theme'].indexOf(i.kind)<0}];
      return [{id:'all',label:'All',test:()=>true}].concat(kinds.filter(k=>items.some(k.test)));
    },
    search:i=>[i.title,i.topic,i.body].join(' '),
    row:i=>({title:i.title||'Untitled note',chips:[i.topic].filter(Boolean),snippet:i.body})},
  {key:'meetings',coll:'meetings',plural:'Meetings and ministry',singular:'entry',defaultFilter:'all',
    empty:'Nothing here yet. Add notes from a meeting or talk, or questions to look into from the ministry.',
    fields:[
      {prop:'kind',label:'Type',type:'select',options:MEET_KINDS.map(k=>[k,MEET_LABEL[k]])},
      {prop:'title',label:'Title or theme',hint:'What was it about?'},
      {prop:'speaker',label:'Speaker',hint:'Optional',showIf:d=>TALK_KINDS.indexOf(d.kind)>=0},
      {prop:'date',label:'Date',hint:'For example, Nov 8'},
      {type:'note',label:'Leave out names and addresses of people you meet in the ministry. Write only what you need to remember.'},
      {prop:'points',label:'Main points',multi:true,rows:5},
      {prop:'scriptures',label:'Scriptures',multi:true,hint:'For example, Psalm 83:18; Matthew 6:9'},
      {prop:'followup',label:'Questions to look into or follow up on',multi:true,rows:4},
      {prop:'apply',label:'What I will do',multi:true}],
    norm:(v,id)=>normGeneric(v,id,['kind','title','speaker','date','points','scriptures','followup','apply'],o=>{if(MEET_KINDS.indexOf(o.kind)<0) o.kind='meeting';}),
    make:()=>({kind:'midweek',title:'',speaker:'',date:'',points:'',scriptures:'',followup:'',apply:''}),
    filters:items=>[{id:'all',label:'All',test:()=>true},
      {id:'meetings',label:'Meetings',test:meetIn(['midweek','wt','meeting'])},
      {id:'talks',label:'Talks',test:meetIn(['public','talk'])},
      {id:'assemblies',label:'Assemblies',test:meetIn(['circuit','convention','memorial'])},
      {id:'ministry',label:'Ministry',test:meetIn(['ministry'])}].filter(f=>f.id==='all'||items.some(f.test)),
    search:i=>[i.title,i.speaker,i.date,i.points,i.scriptures,i.followup,i.apply].join(' '),
    row:i=>({title:i.title||MEET_LABEL[i.kind],chips:[MEET_LABEL[i.kind],i.date].filter(Boolean),snippet:i.followup||i.points})},
  /* The bookshelf. A book is its title and list of chapters; what you write about a chapter is
     its own entry in "lessons", so two devices can work on different chapters of one book.
     custom: these have their own screens (renderShelf) in place of the list and editor above. */
  {key:'books',coll:'books',custom:true,plural:'Books',singular:'book',fields:[],
    norm:(v,id)=>normGeneric(v,id,['title','unit'],(o,raw)=>{
      if(!UNITS[o.unit]) o.unit='chapter';
      const seen=new Set();
      o.toc=(Array.isArray(raw.toc)?raw.toc:[]).filter(x=>x&&x.id&&!seen.has(String(x.id))&&seen.add(String(x.id))).map(x=>({id:String(x.id),t:String(x.t||''),g:String(x.g||'')}));}),
    make:()=>({title:'',unit:'chapter',toc:[]}),
    search:i=>i.title,
    row:i=>({title:i.title||'Untitled book',chips:[],snippet:''})},
  {key:'lessons',coll:'lessons',custom:true,plural:'Book notes',singular:'book note',fields:[],
    live:i=>{const b=COLL.books.items[i.book];return !!b&&!b.deletedAt;},
    norm:(v,id)=>normGeneric(v,id,['book','item','title','learned','scriptures','apply','question','done','qSaved']),
    make:()=>({book:'',item:'',title:'',learned:'',scriptures:'',apply:'',question:'',done:'',qSaved:''}),
    search:i=>LESSON_FIELDS.map(f=>i[f.prop]).join('\n'),
    row:i=>({title:[(COLL.books.items[i.book]||{}).title,i.title].filter(Boolean).join(': ')||'Book note',chips:[],snippet:i.learned})}
];

function setupColl(cfg){
  const st={cfg:cfg,items:{},open:null,draft:null,timer:null,q:'',filter:cfg.defaultFilter||'all',ui:{}};
  COLL[cfg.key]=st;
  if(cfg.custom) return;
  const search=el('input',{type:'search',placeholder:'Search '+cfg.plural.toLowerCase(),'aria-label':'Search '+cfg.plural.toLowerCase(),autocomplete:'off'});
  search.addEventListener('input',()=>{st.q=search.value;renderColl(st);});
  const tpl=el('div',{class:'subtabs',hidden:true});
  const newBtn=el('button',{type:'button',class:'btn'},'New '+cfg.singular);
  newBtn.addEventListener('click',()=>{if(cfg.templates) tpl.hidden=!tpl.hidden; else openItem(st,null);});
  if(cfg.templates){
    cfg.templates.forEach(t=>tpl.append(el('button',{type:'button',class:'pill',onclick:()=>{tpl.hidden=true;openItem(st,null,t);}},t.label)));
  }
  const chips=el('div',{class:'chips'});
  const rows=el('div',{class:'rows'});
  const listView=el('div',{class:'view listview'},el('div',{class:'bar'},search,newBtn),tpl,chips,rows);

  const back=el('button',{type:'button',class:'link'},'Back to '+cfg.plural.toLowerCase());
  back.addEventListener('click',()=>closeItem(st));
  const fieldEls=cfg.fields.map(f=>mkControl(f,'f-'+cfg.key,(prop,val,ff)=>{
    if(!st.draft) return;
    st.draft[prop]=val;
    if(cfg.onChange) cfg.onChange(st.draft,prop,val);
    touchColl(st);
    if(ff&&(ff.type==='select'||ff.type==='check')) paintEditor(st,false);
  }));
  const topBar=el('div',{class:'bar'},back);
  const editorKids=[topBar,fieldEls];
  if(cfg.readField){
    const rb=el('button',{type:'button',class:'btn ghost',style:'margin-left:auto'},'Read view');
    rb.addEventListener('click',()=>{commitColl(st);st.reading=!st.reading;paintEditor(st,true);});
    st.ui.readBtn=rb;
    st.ui.readBox=el('div',{class:'readbox',hidden:true});
    topBar.append(rb);
    editorKids.push(st.ui.readBox);
  }
  if(cfg.help){
    const hBtn=el('button',{type:'button',class:'btn ghost'},cfg.help.label);
    const hText=el('div',{class:'helptext'});
    const hClear=el('button',{type:'button',class:'link'},'Clear');
    const hBox=el('div',{class:'helpbox',hidden:true},el('p',{class:'helpcap',text:'Study help from AI. Check it against your Bible and the publications.'}),hText,hClear);
    hBtn.addEventListener('click',()=>itemHelp(st));
    hClear.addEventListener('click',()=>{if(!st.draft) return;st.draft.help='';touchColl(st);paintEditor(st,false);});
    st.ui.helpBtn=hBtn;st.ui.helpBox=hBox;st.ui.helpText=hText;
    editorKids.push(el('div',{class:'actions'},hBtn),hBox);
  }
  const delBtn=el('button',{type:'button',class:'btn danger'},'Delete '+cfg.singular);
  const confirm=el('div',{class:'confirm',hidden:true},
    el('p',{text:"Delete this "+cfg.singular+"? You can restore it from Trash."}),
    el('div',{class:'bar'},
      el('button',{type:'button',class:'btn danger',onclick:()=>deleteItem(st)},'Delete'),
      el('button',{type:'button',class:'btn ghost',onclick:()=>{confirm.hidden=true;}},'Keep it')));
  delBtn.addEventListener('click',()=>{confirm.hidden=false;});
  editorKids.push(el('div',{class:'bar wrapbar'},delBtn),confirm);
  const editor=el('div',{class:'editor',hidden:true},editorKids);

  st.ui.listView=listView;st.ui.editor=editor;st.ui.chips=chips;st.ui.rows=rows;st.ui.confirm=confirm;
  st.ui.root=el('div',{class:'view collroot',hidden:true},listView,editor);
  $('libBody').append(st.ui.root);
}
function touchColl(st){
  st.draft.updatedAt=Date.now();
  setStatus('Saving...');
  clearTimeout(st.timer);
  st.timer=setTimeout(()=>commitColl(st),700);
}
function commitColl(st){
  if(st.timer===null) return;
  clearTimeout(st.timer);st.timer=null;
  if(!st.draft) return;
  const p=clone(st.draft);
  if(st.cfg.key==='lessons'){saveLesson(st.base,p);return;}
  st.items[p.id]=p;
  enqueue(st.cfg.coll,p.id,p);
}
/* A chapter's notes always have the same id, so a device that has not caught up yet must not
   write blanks over them: only the boxes that changed are sent. */
function saveLesson(before,p){
  const st=COLL.lessons,keys=LESSON_FIELDS.map(f=>f.prop).concat('done','qSaved').filter(k=>p[k]!==((before||{})[k]||''));
  st.base=clone(p);
  if(!keys.length) return;
  const write={id:p.id,book:p.book,item:p.item,title:p.title,updatedAt:p.updatedAt};
  if(!st.items[p.id]) write.createdAt=p.createdAt;
  keys.forEach(k=>{write[k]=p[k];});
  st.items[p.id]=p;
  enqueue('lessons',p.id,p,write);
}
function openItem(st,id,tpl){
  const cfg=st.cfg;
  commitColl(st);
  if(id){st.draft=clone(st.items[id]);}
  else{
    const now=Date.now();
    st.draft=Object.assign(cfg.make(tpl),{id:newId(cfg.coll),createdAt:now,updatedAt:now});
  }
  st.open=st.draft.id;
  st.reading=!!(id&&cfg.readField&&String(st.draft[cfg.readField]||'').trim());
  st.ui.confirm.hidden=true;
  renderColl(st);
  paintEditor(st,true);
  if(cfg.key==='notes'){openWriting({kind:'note',st});return;}
  if(!id){const f=document.getElementById('f-'+cfg.key+'-'+cfg.fields[0].prop);if(f) f.focus();}
}
function closeItem(st){
  commitColl(st);
  st.open=null;st.draft=null;
  renderColl(st);
  renderLibTabs();
}
function deleteItem(st){
  if(!st.draft) return;
  const id=st.draft.id;
  clearTimeout(st.timer);st.timer=null;
  const item=clone(st.draft);item.deletedAt=Date.now();item.updatedAt=Date.now();
  st.items[id]=item;
  enqueue(st.cfg.coll,id,item);
  st.open=null;st.draft=null;
  renderColl(st);
  renderLibTabs();
}
function paintEditor(st,force){
  const d=st.draft;
  if(!d) return;
  const cfg=st.cfg;
  if(cfg.custom){paintLesson(force);return;}
  if(st.ui.connections)renderConnections(st.ui.connections,d,{coll:cfg.coll,id:d.id},()=>touchColl(st));
  cfg.fields.forEach(f=>paintControl(f,'f-'+cfg.key,d[f.prop],force,d));
  if(st.ui.helpBox){st.ui.helpBox.hidden=!d.help;st.ui.helpText.textContent=d.help||'';}
  if(st.ui.readBox){
    const rf=cfg.readField,on=!!st.reading;
    const w=document.getElementById('f-'+cfg.key+'-w-'+rf);
    if(w) w.hidden=on;
    st.ui.readBox.hidden=!on;
    st.ui.readBtn.textContent=on?'Edit':'Read view';
    if(on){
      const txt=String(d[rf]||'');
      st.ui.readBox.replaceChildren(txt.trim()?richText(txt,i=>{
        if(!st.draft) return;
        const lines=String(st.draft[rf]).split('\n');
        lines[i]=lines[i].replace(/[☐☑]/,c=>c==='☐'?'☑':'☐');
        st.draft[rf]=lines.join('\n');
        touchColl(st);
        paintEditor(st,true);
      }):el('p',{class:'hint',text:'Nothing written yet. Tap Edit to start.'}));
    }
  }
}
async function itemHelp(st){
  const d=st.draft;
  if(!d) return;
  if(!st.cfg.help.ok(d)){setStatus('Write the question first, then ask for research help.');return;}
  const id=d.id;
  st.ui.helpBtn.disabled=true;st.ui.helpBtn.textContent='Thinking...';
  try{
    const text=await claudeText(st.cfg.help.build(d));
    if(st.draft&&st.draft.id===id){st.draft.help=text;touchColl(st);}
  }catch(e){
    const m=helpError(e);if(m) setStatus(m,'err');
  }finally{
    st.ui.helpBtn.disabled=false;st.ui.helpBtn.textContent=st.cfg.help.label;
    paintEditor(st,false);
  }
}
function renderColl(st){
  const cfg=st.cfg,ui=st.ui;
  if(cfg.custom){refreshShelf();return;}
  /* phones show the list or the open item; wide screens show both side by side */
  ui.root.classList.toggle('editing',!!st.open);
  ui.editor.hidden=!st.open;
  if(st.open) paintEditor(st,false);
  const all=Object.values(st.items).filter(i=>!i.deletedAt);
  const fl=cfg.filters?cfg.filters(all):[{id:'all',label:'All',test:()=>true}];
  let active=fl.find(f=>f.id===st.filter);
  if(!active) active=fl.find(f=>f.id==='all')||fl[0];
  ui.chips.hidden=fl.length<2;
  ui.chips.replaceChildren(...fl.map(f=>el('button',{type:'button',class:'pill','aria-pressed':String(f.id===active.id),onclick:()=>{st.filter=f.id;renderColl(st);}},f.label)));
  const q=st.q.trim().toLowerCase();
  const items=all.filter(i=>active.test(i)&&(!q||cfg.search(i).toLowerCase().includes(q))).sort((a,b)=>b.updatedAt-a.updatedAt);
  if(!items.length){
    const msg=!all.length?(S.fresh?cfg.empty:'Loading...'):'Nothing here. Try a different filter or search.';
    ui.rows.replaceChildren(el('p',{class:'empty-note',text:msg}));
    return;
  }
  ui.rows.replaceChildren(...items.map(i=>{
    const r=cfg.row(i);
    const d=new Date(i.updatedAt||Date.now());
    return el('button',{type:'button',class:'row','aria-current':i.id===st.open?'true':null,onclick:()=>openItem(st,i.id)},
      el('h3',{text:r.title}),
      el('div',{class:'meta'},r.chips.map(c=>el('span',{class:'chip',text:c})),el('span',{text:fmtShort(d)})),
      r.snippet?el('p',{class:'snip',text:readableSnippet(r.snippet)}):null);
  }));
}
function syncColl(st){
  if(!st.draft||st.timer!==null||writing||pending.has(st.cfg.coll+'/'+st.draft.id)) return;
  const r=st.items[st.draft.id];
  if(st.cfg.key==='lessons'){
    if(r&&r.updatedAt>=st.draft.updatedAt){st.draft=clone(r);st.base=clone(r);paintLesson(false);}
    return;
  }
  if(r&&r.updatedAt>st.draft.updatedAt){st.draft=clone(r);paintEditor(st,false);}
}
function createItem(key,fields){
  const st=COLL[key];
  const now=Date.now();
  const doc=Object.assign(st.cfg.make(),fields,{id:newId(st.cfg.coll),createdAt:now,updatedAt:now});
  st.items[doc.id]=doc;
  enqueue(st.cfg.coll,doc.id,clone(doc));
  renderLibTabs();
  return doc.id;
}
/* Library: Books is the bookshelf. Scriptures holds the index and the Treasury; Follow-up holds Questions
   and Prayer. Meeting notes open from the Week tab and Trash from Settings. */
const LIB_GROUPS=[
  {id:'books',label:'Books',parts:[['shelf','Books']]},
  {id:'notes',label:'Notebook',parts:[['notes','Notebook']]},
  {id:'scriptures',label:'Scriptures',parts:[['scripidx','In my notes'],['verses','Treasury']]},
  {id:'followup',label:'Follow-up',parts:[['questions','Questions'],['prayers','Prayer']]},
  {id:'bible',label:'Read-through',parts:[['bible','Read-through']]}
];
const LIB_EXTRA={meetings:['Meeting and talk notes','Back to Week',()=>setTab('week')],trash:['Trash','Back to Settings',()=>setTab('settings')]};
function renderLibTabs(){
  const openQ=activeItems(COLL.questions).filter(i=>i.status!=='answered').length;
  const openP=activeItems(COLL.prayers).filter(i=>i.status!=='answered').length;
  const grp=LIB_GROUPS.find(g=>g.parts.some(p=>p[0]===S.lib));
  $('libTabs').replaceChildren(...LIB_GROUPS.map(g=>el('button',{type:'button',class:'pill','aria-pressed':String(grp===g),
    onclick:()=>{S.lib=(g.last&&g.parts.some(p=>p[0]===g.last))?g.last:g.parts[0][0];showLib();}},
    g.label+(g.id==='followup'&&openQ+openP?' ('+(openQ+openP)+')':''))));
  let sub=$('libSub');
  if(!sub){sub=el('div',{id:'libSub',class:'subtabs'});$('libTabs').after(sub);}
  if(LIB_EXTRA[S.lib]){
    const x=LIB_EXTRA[S.lib];
    sub.hidden=false;
    sub.replaceChildren(el('button',{type:'button',class:'link',onclick:x[2]},'← '+x[1]),el('span',{class:'libsubtitle',text:x[0]}));
    return;
  }
  sub.hidden=!grp||grp.parts.length<2;
  if(grp&&grp.parts.length>1){
    grp.last=S.lib;
    sub.replaceChildren(...grp.parts.map(p=>el('button',{type:'button',class:'seg-btn','aria-pressed':String(S.lib===p[0]),onclick:()=>{S.lib=p[0];showLib();}},
      p[1]+(p[0]==='questions'&&openQ?' ('+openQ+')':p[0]==='prayers'&&openP?' ('+openP+')':''))));
  }
}
function showLib(){
  Object.values(COLL).forEach(commitColl);
  renderLibTabs();
  Object.keys(COLL).forEach(k=>{if(COLL[k].ui.root) COLL[k].ui.root.hidden=k!==S.lib;});
  if($('shelf')) $('shelf').hidden=S.lib!=='shelf';
  B.ui.hidden=S.lib!=='bible';
  if($('trashList'))$('trashList').hidden=S.lib!=='trash';
  if($('scripIndex'))$('scripIndex').hidden=S.lib!=='scripidx';
  if(S.lib==='trash') renderTrash();
  else if(S.lib==='shelf') renderShelf();
  else if(S.lib==='scripidx') renderScripIndex();
  else if(S.lib==='bible') renderBible(); else renderColl(COLL[S.lib]);
}
function openLib(key){S.lib=key;setTab('library');}

/* ---------- scriptures in your notes ---------- */
/* Finds references like "Gen. 3:15", "Psalm 23", "1 Cor. 13:4-7" in any text */
const BOOK_ABBR={gen:'Genesis',ex:'Exodus',exod:'Exodus',lev:'Leviticus',num:'Numbers',deut:'Deuteronomy',josh:'Joshua',judg:'Judges',
  sam:'Samuel',ki:'Kings',kgs:'Kings',chron:'Chronicles',neh:'Nehemiah',esth:'Esther',ps:'Psalms',psa:'Psalms',prov:'Proverbs',eccl:'Ecclesiastes',
  song:'Song of Solomon',isa:'Isaiah',jer:'Jeremiah',lam:'Lamentations',ezek:'Ezekiel',dan:'Daniel',hos:'Hosea',obad:'Obadiah',mic:'Micah',
  nah:'Nahum',hab:'Habakkuk',zeph:'Zephaniah',hag:'Haggai',zech:'Zechariah',mal:'Malachi',matt:'Matthew',mt:'Matthew',mk:'Mark',lk:'Luke',jn:'John',
  rom:'Romans',cor:'Corinthians',gal:'Galatians',eph:'Ephesians',phil:'Philippians',col:'Colossians',thess:'Thessalonians',tim:'Timothy',
  tit:'Titus',philem:'Philemon',heb:'Hebrews',jas:'James',pet:'Peter',jud:'Jude',rev:'Revelation'};
const REF_RE=/(^|[^A-Za-z0-9])((?:[1-3]\s?)?[A-Z][a-z]+\.?(?:\s(?:of\s)?Solomon|\sof\sSongs)?)\s(\d{1,3})(?::(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?(?:,\s?(\d{1,3}))?)?/g;
function bookFromName(name){
  const m=String(name).match(/^([1-3])?\s?([A-Za-z][A-Za-z\s]*?)\.?$/);
  if(!m) return -1;
  const word=m[2].trim(),key=word.toLowerCase().replace(/\s+/g,'');
  const full=BOOK_ABBR[key]||BOOK_ABBR[key.replace(/s$/,'')];
  const tryName=(m[1]?m[1]+' ':'')+(full||word);
  const i=findBook(tryName);
  return i;
}
function findRefs(text){
  const out=[],t=String(text||'');
  REF_RE.lastIndex=0;
  let m;
  while((m=REF_RE.exec(t))){
    const bi=bookFromName(m[2]);
    if(bi<0) continue;
    const ch=+m[3];
    if(ch<1||ch>BOOKS[bi][1]) continue;
    const v=m[4]?+m[4]:0,v2=m[5]?+m[5]:(m[6]?+m[6]:0);
    out.push({bi:bi,ch:ch,v:v,v2:v2,label:BOOKS[bi][0]+' '+ch+(v?':'+v+(v2?(m[5]?'-':', ')+v2:''):''),at:m.index+m[1].length});
  }
  return out;
}
function refHref(r){
  const c=(ch,v)=>String(r.bi+1).padStart(2,'0')+String(ch).padStart(3,'0')+String(v).padStart(3,'0');
  return 'jwlibrary:///finder?wtlocale=E&prefer=lang&pub=nwtsty&bible='+c(r.ch,r.v||1)+(r.v&&r.v2&&r.v2>r.v?'-'+c(r.ch,r.v2):'');
}
/* every reference in every note, with where it came from */
function scriptureEntries(){
  const out=[];
  const add=(text,src,where,title,when,star)=>findRefs(text).forEach(r=>{
    const s=String(text),a=Math.max(0,r.at-60);
    out.push(Object.assign(r,{src:src,where:where,title:title,when:when||0,star:!!star,snip:(a?'…':'')+readableSnippet(s.slice(a,r.at+140)).replace(/\s+/g,' ')+(r.at+140<s.length?'…':'')}));
  });
  const m=eff();
  Object.keys(m).forEach(k=>HABITS.forEach(hb=>{
    const d=m[k][hb.key];
    TEXTPROPS.forEach(p=>{if(d[p]) add(d[p],{coll:'days',id:k,habit:hb.key},hb.label,fmtDay(parseKey(k)),parseKey(k).getTime());});
  }));
  Object.values(COLL).forEach(st=>activeItems(st).forEach(it=>{
    const title=st.cfg.row(it).title;
    add(st.cfg.search(it),{coll:st.cfg.coll,id:it.id},st.cfg.key==='verses'?'Treasury':st.cfg.plural,title,it.updatedAt,st.cfg.key==='verses');
  }));
  Object.entries(WK.map).forEach(([k,w])=>WEEK_FLAT.filter(f=>f.type!=='check'&&w[f.prop]).forEach(f=>add(w[f.prop],{coll:'weeks',id:k,prop:f.prop},'Week',fmtShort(parseKey(k))+' – '+fmtShort(addDays(parseKey(k),6)),parseKey(k).getTime())));
  return out;
}
const SX={book:null,chapter:null,sec:'ot',q:''};
function renderScripIndex(){
  let box=$('scripIndex');
  if(!box){box=el('section',{id:'scripIndex',class:'view'});$('libBody').append(box);}
  box.hidden=S.lib!=='scripidx';
  const all=scriptureEntries();
  if(SX.chapter){renderScripChapter(box,all);return;}
  const byBook={};
  all.forEach(e=>{(byBook[e.bi]=byBook[e.bi]||[]).push(e);});
  const search=el('input',{type:'search',placeholder:'Find a book or verse, like Romans 12','aria-label':'Find a scripture',autocomplete:'off'});
  search.value=SX.q;
  search.addEventListener('keydown',e=>{
    if(e.key!=='Enter') return;
    const r=findRefs(search.value.replace(/^(\w)/,c=>c.toUpperCase()))[0];
    if(r){SX.book=r.bi;SX.chapter=r.ch;renderScripIndex();}
  });
  search.addEventListener('input',()=>{SX.q=search.value;paintBooks();});
  const list=el('div',{class:'rows'});
  const paintBooks=()=>{
    const q=SX.q.trim().toLowerCase();
    const from=SX.sec==='ot'?0:NT_START,to=SX.sec==='ot'?NT_START:BOOKS.length;
    const rows=[];
    for(let bi=from;bi<to;bi++){
      const es=byBook[bi]||[];
      if(!es.length) continue;
      if(q&&BOOKS[bi][0].toLowerCase().indexOf(q.replace(/\s*\d.*$/,''))<0) continue;
      const open=SX.book===bi;
      rows.push(el('button',{type:'button',class:'row','aria-expanded':String(open),onclick:()=>{SX.book=open?null:bi;paintBooks();}},
        el('div',{class:'meta'},el('span',{class:'when',text:BOOKS[bi][0]}),el('span',{text:es.length+(es.length===1?' note':' notes')}))));
      if(open){
        const counts={};es.forEach(e=>{counts[e.ch]=(counts[e.ch]||0)+1;});
        rows.push(el('div',{class:'chgrid scrgrid'},Array.from({length:BOOKS[bi][1]},(_,i)=>i+1).map(ch=>
          el('button',{type:'button',class:'chbtn'+(counts[ch]?' has':''),'aria-label':BOOKS[bi][0]+' '+ch+(counts[ch]?', '+counts[ch]+' notes':''),
            disabled:!counts[ch],onclick:()=>{SX.chapter=ch;renderScripIndex();window.scrollTo(0,0);}},String(ch),counts[ch]?el('i',{text:String(counts[ch])}):null))));
      }
    }
    list.replaceChildren(...(rows.length?rows:[el('p',{class:'empty-note',text:all.length?'No scriptures from that book yet.':'Scriptures you write anywhere in the app (like Gen. 3:15 or Psalm 23) will be collected here, in Bible order.'})]));
  };
  paintBooks();
  box.replaceChildren(
    el('h2',{class:'sect',text:'Scriptures in my notes'}),
    el('p',{class:'hint',text:'Every scripture you have written about, anywhere in the app, in Bible order. '+all.length+(all.length===1?' reference':' references')+' so far.'}),
    search,
    el('div',{class:'subtabs'},[['ot','Hebrew-Aramaic'],['nt','Christian Greek']].map(x=>el('button',{type:'button',class:'pill','aria-pressed':String(SX.sec===x[0]),onclick:()=>{SX.sec=x[0];SX.book=null;renderScripIndex();}},x[1]))),
    list,
    el('p',{class:'hint',text:'Darker squares are chapters you have written about. Tap one to see your notes on it.'}));
}
function renderScripChapter(box,all){
  const bi=SX.book,ch=SX.chapter,book=BOOKS[bi][0];
  const es=all.filter(e=>e.bi===bi&&e.ch===ch).sort((a,b)=>(a.v||999)-(b.v||999)||a.when-b.when);
  const groups=[];
  es.forEach(e=>{
    const key=e.v?(e.v2&&e.v2>e.v?'Verses '+e.v+'-'+e.v2:'Verse '+e.v):'Whole chapter';
    let g=groups.find(x=>x.key===key);
    if(!g){g={key:key,first:e,items:[]};groups.push(g);}
    g.items.push(e);
  });
  const places=new Set(es.map(e=>e.where)).size;
  box.replaceChildren(
    el('button',{type:'button',class:'link',style:'align-self:flex-start',onclick:()=>{SX.chapter=null;renderScripIndex();}},'← All scriptures'),
    el('h2',{class:'sect',text:book+' '+ch}),
    el('p',{class:'hint',text:es.length+(es.length===1?' note':' notes')+' from '+places+(places===1?' place':' places')}),
    el('a',{class:'btn',href:refHref({bi:bi,ch:ch,v:1}),style:'justify-content:center'},'Read '+book+' '+ch+' in JW Library'),
    ...groups.map(g=>el('div',{class:'scrgroup'},
      el('div',{class:'scrhead'},el('h3',{text:g.key}),g.first.v?el('a',{href:refHref(g.first),class:'reflink'},'Open'):null),
      g.items.map(e=>el('button',{type:'button',class:'screntry',onclick:()=>openTarget(e.src)},
        el('span',{class:'scrsrc'},el('i',{text:e.star?'★ '+e.where:e.where}),e.title||''),
        el('span',{class:'scrsnip',text:e.snip}))))));
}

/* ---------- one-document forms: week and month ---------- */
function makeDocForm(key,coll,fields,norm){
  const st={key:key,coll:coll,fields:fields,norm:norm,id:null,draft:null,timer:null,map:{}};
  st.build=function(container){
    container.replaceChildren(...fields.map(f=>mkControl(f,'df-'+key,(prop,val,ff)=>{
      if(!st.draft) return;
      st.draft[prop]=val;
      st.touch();
      if(ff&&(ff.type==='select'||ff.type==='check')) st.paint(false);
      else paintSummaries(fields,'df-'+key,st.draft);
      if(st.onField) st.onField(prop);
    })));
  };
  st.touch=function(){
    st.draft.updatedAt=Date.now();
    setStatus('Saving...');
    clearTimeout(st.timer);
    st.timer=setTimeout(st.commit,700);
  };
  /* Only the boxes that changed are sent, so writing on the phone never blanks what was written
     on the computer, or what had not finished loading yet. */
  st.changed=function(){
    const o={};
    Object.keys(st.draft).forEach(p=>{if(JSON.stringify(st.draft[p])!==JSON.stringify(st.base[p])) o[p]=st.draft[p];});
    return o;
  };
  st.commit=function(){
    if(st.timer===null) return;
    clearTimeout(st.timer);st.timer=null;
    if(!st.draft) return;
    const write=st.changed(),p=clone(st.draft);
    delete write.updatedAt;
    st.base=clone(p);
    if(!Object.keys(write).length){updateSyncStatus();return;}
    write[coll==='weeks'?'start':'month']=st.id;write.updatedAt=p.updatedAt;
    st.map[st.id]=p;
    enqueue(coll,st.id,p,write);
  };
  st.paint=function(force){
    if(!st.draft) return;
    fields.forEach(f=>paintControl(f,'df-'+key,st.draft[f.prop],force,st.draft));
    if(st.onPaint) st.onPaint();
  };
  st.load=function(id){
    st.commit();
    const pend=pending.get(coll+'/'+id);
    const r=pend?pend.payload:st.map[id];
    st.id=id;
    st.draft=r?norm(clone(r),id):norm(null,id);
    st.base=clone(st.draft);
    st.paint(true);
  };
  /* newer notes arrived (another device, or still loading): keep what is being typed here and
     take everything else */
  st.sync=function(){
    if(!st.draft||writing||pending.has(coll+'/'+st.id)) return;
    const r=st.map[st.id];
    if(!r) return;
    const mine=st.timer!==null?st.changed():{},base=norm(clone(r),st.id),next=Object.assign(clone(base),mine);
    const same=JSON.stringify(Object.assign({},next,{updatedAt:0}))===JSON.stringify(Object.assign({},st.draft,{updatedAt:0}));
    st.base=base;
    if(same) return;
    st.draft=next;
    st.paint(false);
  };
  return st;
}
const WK=makeDocForm('week','weeks',WEEK_FIELDS,normWeek);
WK.onPaint=()=>{renderWeekReview();renderPath();};
WK.onField=p=>{
  renderPath();
  if(p==='reading') shareReading();
};
function shareReading(){try{if(window.SLG) window.SLG.shareWeekly(WK.draft.start,nz(WK.draft.reading));}catch(e){}}
const MO=makeDocForm('month','months',MONTH_FIELDS,normMonth);
const MIN=makeDocForm('min','ministry',MIN_FIELDS,normMin);
const minMonth=()=>monthOf(parseKey(S.weekSel));

/* ---------- streaks ---------- */
function eff(){const m=Object.assign({},S.days);m[draft.date]=draft;return m;}
function streakFor(key,m){
  const t=new Date();
  let cur=new Date(t.getFullYear(),t.getMonth(),t.getDate());
  const e0=m[keyOf(cur)];
  if(!(e0&&e0[key].done)) cur=addDays(cur,-1);
  let n=0;
  for(;;){
    const e=m[keyOf(cur)];
    if(e&&e[key].done){n++;cur=addDays(cur,-1);}else break;
  }
  return n;
}
/* days in a row with all three done; today counts once it is finished */
function fullStreak(m){
  let cur=parseKey(todayKey()),n=0;
  if(!(m[keyOf(cur)]&&doneCount(m[keyOf(cur)])===3)) cur=addDays(cur,-1);
  while(m[keyOf(cur)]&&doneCount(m[keyOf(cur)])===3){n++;cur=addDays(cur,-1);}
  return n;
}
function renderStreaks(){
  const m=eff();
  $('streakGrid').replaceChildren(...HABITS.map(hb=>{
    const n=streakFor(hb.key,m);
    return el('div',{class:'streak'+(n>0?' on':'')},el('b',{text:String(n)}),el('span',{text:hb.label}));
  }));
}

/* ---------- today ---------- */
function touchDay(){
  placeMemo={};
  draft.updatedAt=Date.now();
  setStatus('Saving...');
  clearTimeout(dayTimer);
  dayTimer=setTimeout(commitDay,700);
}
/* Each day is saved box by box: only the boxes you changed are sent, so writing on the phone and
   on the computer on the same day both survive, and so does anything that had not loaded yet. */
let dayBase=null;
function commitDay(){
  if(dayTimer===null) return;
  clearTimeout(dayTimer);dayTimer=null;
  const full=clone(draft),base=dayBase&&dayBase.date===draft.date?dayBase:normDay(null,draft.date);
  const write={date:full.date,updatedAt:full.updatedAt};
  let changed=0;
  HABITS.forEach(hb=>{const was=base[hb.key]||{},now=full[hb.key];
    Object.keys(now).forEach(p=>{if(JSON.stringify(was[p])!==JSON.stringify(now[p])){(write[hb.key]=write[hb.key]||{})[p]=now[p];changed++;}});});
  dayBase=clone(full);
  if(!changed){updateSyncStatus();return;}
  /* kept here too: with no connection nothing else would show it again after switching days */
  if(!dayKnown(full.date)) dayGuess.add(full.date);
  S.days[full.date]=clone(full);
  enqueue('days',draft.date,full,write);
  try{if(window.SLG) window.SLG.dayChanged(full);}catch(e){}
}
/* Today shows one thing at a time. The step is worked out (the first one not done) unless one was
   tapped; it is never stored, and nothing here changes a note. 'end' means all three are done. */
const STEP_NAME={text:'Daily text',bible:'Reading',study:'Study'};
const nextOpen=()=>{const h=HABITS.find(x=>!draft[x.key].done);return h?h.key:'end';};
const quickOpen=new Set();
function curStep(){
  let k=S.step&&S.step.day===draft.date?S.step.key:nextOpen();
  /* never take a box away from under someone's typing */
  const a=document.activeElement,was=S.shown&&S.shown.day===draft.date&&S.shown.key;
  if(was&&was!==k&&a&&/^(TEXTAREA|INPUT)$/.test(a.tagName)&&a.type!=='checkbox'&&$('habit-'+was)&&$('habit-'+was).contains(a)) k=was;
  S.shown={day:draft.date,key:k};
  return k;
}
function pickStep(k,focus){
  /* this is the person's own tap, so a box they were in lets go (curStep holds on for anything else) */
  const a=document.activeElement;
  if(a&&$('habits').contains(a)) a.blur();
  S.step=k?{day:draft.date,key:k}:null;
  paintHabits();
  if(!focus) return;
  const now=curStep(),h=now==='end'?$('finishTitle'):$('title-'+now);
  if(h) h.focus({preventScroll:true});
}
/* keeps the card where it is while its own boxes are being ticked */
const holdStep=k=>{S.step={day:draft.date,key:k};};
let movedOn=-1e4;
/* Mark done moves on to what is left; Undo stays. A quick second tap never marks the next one too. */
function flipDone(k){
  if(performance.now()-movedOn<600) return;
  const s=draft[k],on=!s.done;
  s.done=on;
  if(k==='text'&&on) fillDtScripture();
  if(k==='bible') tickBible();
  touchDay();
  /* which chapters were read still has to be asked, so the card waits */
  const ask=k==='bible'&&on&&!nz(s.ref)&&todayChapters(draft.date).length>0;
  if(on&&!ask){movedOn=performance.now();pickStep(null,true);}
  else{holdStep(k);paintHabits();}
  renderProgress();renderStreaks();
}
function renderSteps(now){
  const bar=$('habitTabs');
  keepFocus(bar,()=>fill(bar,HABITS.map(hb=>{const on=draft[hb.key].done;
    return el('button',{type:'button','data-k':hb.key,'aria-pressed':String(now===hb.key),'aria-label':STEP_NAME[hb.key]+(on?', done':''),onclick:()=>pickStep(hb.key)},
      on?svg(ICON_CHECK):null,el('span',{text:STEP_NAME[hb.key]}));})));
  HABITS.forEach(hb=>{const sec=$('habit-'+hb.key);if(sec) sec.hidden=now!==hb.key;});
  renderDayEnd(now==='end');
}
/* all three done: a quiet close for today, and on earlier days a short look at what was written */
function renderDayEnd(show){
  const box=$('finish');
  box.hidden=!show;
  if(!show){box.replaceChildren();return;}
  const today=draft.date===todayKey(),say={text:draft.text.ref,bible:draft.bible.ref,study:draft.study.title||draft.study.ref};
  keepFocus(box,()=>fill(box,el('p',{class:'kick',text:'All done'}),
    el('h2',{class:'cardtitle',id:'finishTitle',tabindex:'-1',text:today?"You're finished for today":'This day is complete'}),
    today?el('p',{class:'cardhint',text:'Your garden is up to date.'}):el('div',{class:'dayrows'},HABITS.map(hb=>{const s=draft[hb.key],note=readableSnippet(s.note||s.line||s.gems||s.summary||s.thought);
      return el('button',{type:'button','data-k':'row-'+hb.key,onclick:()=>pickStep(hb.key,true)},el('span',{class:'hint',text:hb.label}),el('b',{text:nz(say[hb.key])||'Done'}),nz(note)?el('span',{class:'rowsnip',text:cut(note,160)}):null);})),
    today?el('div',{class:'acts'},el('button',{type:'button',class:'btn',onclick:openGarden},'View garden')):null));
}
function buildHabits(){
  const box=$('habits');
  box.replaceChildren();
  HABITS.forEach(hb=>{
    const k=hb.key;
    const check=el('button',{type:'button',class:'btn ghost',id:'check-'+k,onclick:()=>flipDone(k)});
    const sum=el('p',{class:'habit-sum',id:'sum-'+k,hidden:true});
    const write=hb.writer?el('button',{type:'button',class:'notelink',id:'write-'+k,onclick:()=>openWriting({kind:'day',habit:k})},'Write'):null;
    const tg=el('button',{type:'button',class:'toggle',id:'toggle-'+k,'aria-expanded':'false','aria-controls':'body-'+k,
      onclick:()=>{if(expanded.has(k)) expanded.delete(k); else expanded.add(k); paintHabits();}},el('span',{id:'togtext-'+k}),svg(ICON_DOWN));
    const mk=f=>mkControl(f,'d-'+k,(prop,val)=>{
      draft[k][prop]=val;draft[k].updatedAt=Date.now();
      const filled=k==='text'&&prop!=='ref'&&prop!=='vtext'&&fillDtScripture();
      touchDay();paintActions(k);
      if(filled) paintHabits();
    });
    const fields=hb.fields.filter(f=>!f.more&&!f.inWriter&&!f.quick&&!f.front).map(mk);
    const quick=hb.fields.filter(f=>f.quick).map(mk),front=hb.fields.filter(f=>f.front).map(mk);
    const moreF=hb.fields.filter(f=>f.more);
    if(moreF.length){
      fields.push(el('button',{type:'button',class:'morebtn',id:'more-'+k,'aria-expanded':'false','aria-controls':'morewrap-'+k,
        onclick:()=>{if(moreOpen.has(k)) moreOpen.delete(k); else moreOpen.add(k); paintHabits();}},
        el('span',{id:'moretext-'+k}),svg(ICON_DOWN)),
        el('div',{class:'morewrap',id:'morewrap-'+k,hidden:true},moreF.map(mk)));
    }
    const actions=el('div',{class:'actions'});
    if(hb.link) actions.append(el('a',{class:'btn ghost',id:'link-'+k,href:libraryHref(S.sel),text:'Open the daily text in JW Library'}),el('a',{class:'btn ghost',id:'web-'+k,href:webDailyHref(S.sel),target:'_blank',rel:'noopener noreferrer',text:'Read it on jw.org'}));
    if(hb.saveVerse) actions.append(el('button',{type:'button',class:'btn ghost',id:'saveverse',onclick:saveVerse},'Save verse to Treasury'));
    if(hb.saveQuestion) actions.append(el('button',{type:'button',class:'btn ghost',id:'saveq-'+k,onclick:()=>saveQuestion(k)},'Save to Questions'));
    if(hb.markRead) actions.append(el('button',{type:'button',class:'btn ghost',id:'markread',onclick:markChapters},'Mark chapters read'));
    if(hb.help) actions.append(el('button',{type:'button',class:'btn ghost',id:'help-btn-'+k,onclick:()=>dayHelp(k)},'Study help'));
    const kids=[fields];
    if(actions.childNodes.length) kids.push(actions);
    if(hb.markRead) kids.push(el('p',{class:'hint',id:'markmsg',hidden:true}));
    if(hb.help){
      kids.push(el('div',{class:'helpbox',id:'helpbox-'+k,hidden:true},
        el('p',{class:'helpcap',text:'Study help from AI. Check it against your Bible and the publications.'}),
        el('div',{class:'helptext',id:'helptext-'+k}),
        el('button',{type:'button',class:'link',onclick:()=>{draft[k].help='';touchDay();paintHabits();}},'Clear')));
    }
    kids.push(el('small',{class:'hint',id:'edited-'+k}));
    const body=el('div',{class:'habit-body',id:'body-'+k,hidden:true},kids);
    if(k==='bible'){
      const vs=body.querySelector('#saveVerseSlot'),qs=body.querySelector('#saveQSlot');
      if(vs) vs.append(body.querySelector('#saveverse'));
      if(qs) qs.append(body.querySelector('#saveq-bible'));
    }
    box.append(el('section',{class:'habit',id:'habit-'+k,hidden:true,'aria-labelledby':'title-'+k},
      el('p',{class:'kick',id:'kick-'+k}),
      el('h2',{class:'cardtitle',id:'title-'+k,tabindex:'-1',text:hb.label}),
      k==='bible'?el('p',{class:'cardhint',id:'weekHint',hidden:true}):el('p',{class:'cardhint',id:'hint-'+k,hidden:true}),
      el('div',{class:'habit-extra',id:'extra-'+k},k==='text'?el('div',{id:'dtCard'}):k==='bible'?[body.querySelector('#todayCh'),front]:null),
      el('div',{class:'acts',id:'acts-'+k},el('span',{class:'mainact',id:'main-'+k}),check),
      el('div',{class:'cardlinks'},el('div',{class:'cardlinks',id:'links-'+k}),
        quick.length?el('button',{type:'button',class:'notelink',id:'add-'+k,onclick:()=>{quickOpen.add(k);paintHabits();const t=$('quick-'+k).querySelector('textarea');autoGrow(t,true);t.focus();}},'Add a note'):write),
      quick.length?el('div',{class:'quick',id:'quick-'+k,hidden:true},quick):null,sum,
      k==='bible'?el('div',{id:'lastTime'}):null,
      el('div',{class:'habit-details'},tg,body)));
  });
}
/* Ticking Bible reading fills in the day's chapters and marks them read. Unticking it again right
   away takes back exactly that, so a slip never leaves a chapter marked that was not read. */
function tickBible(){
  const b=draft.bible,was=S.autoRead;
  S.autoRead=null;
  if(b.done){
    const empty=!nz(b.ref),ti=empty&&S.bibleSeen&&dayKnown(draft.date)&&draft.date===todayKey()&&readPath()==='topics'&&!offPlan.has(draft.date)?topicInfo():null,i=ti?topicAt(ti):-1;
    if(i>=0){
      /* on the topic path the card shows one reading, and that is the one marked. Only once the
         saved day is here, so it can never write over what was typed on another device. */
      b.ref=ti.t.days[i][0];
      if(!ti.done.has(i)){tickTopic(i,draft.date);S.autoRead={date:draft.date,ref:b.ref,chs:[],topic:{id:ti.t.id,i:i}};}
      return;
    }
    fillPlanRef();
    const chs=refList(b.ref).filter(g=>!chRead(g));
    if(chs.length&&S.bibleSeen) S.autoRead={date:draft.date,ref:empty?b.ref:null,chs:chs};
    markReadQuiet(b.ref);
  }else if(was&&was.date===draft.date&&bibleReady()){
    if(was.topic){const ti=topicInfo();if(ti&&ti.t.id===was.topic.id&&ti.on[was.topic.i]===was.date) tickTopic(was.topic.i,'');}
    else{markRead(was.chs,false);noteReading(was.chs);}
    if(was.ref&&b.ref===was.ref) b.ref='';
  }
}
document.addEventListener('focusout',e=>{
  const b=e.target&&e.target.closest&&e.target.closest('.habit-body');
  if(b) HABITS.forEach(hb=>{if(b.id==='body-'+hb.key) paintSummary(hb.key);});
});
function paintSummary(k){
  const s=draft[k],n=$('sum-'+k);
  /* the card already shows a daily text or reading note in full; study notes live in the writer */
  const t=k==='study'?[s.title,s.ref].filter(x=>nz(x)&&nz(x)!==$('title-study').textContent).concat(cut(readableSnippet(s.note),160)).filter(nz).join(' · '):'';
  n.textContent=t;n.hidden=!t;
  const w=$('write-'+k);
  if(w) w.textContent=[s.note,s.title,s.ref].some(nz)?'Continue writing':'Write';
  const hb=HABITS.find(h=>h.key===k),c=moreNotes(hb).length,names={text:'Scripture and links',bible:'Questions, a verse and a gem',study:'Application and questions'};
  fill($('togtext-'+k),names[k],c?el('span',{class:'hint',text:' · '+c+(c===1?' note':' notes')}):null);
  const edited=$('edited-'+k);edited.textContent=s.updatedAt?'Edited '+new Date(s.updatedAt).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
}
/* what is written in the folded boxes, leaving out what the app fills in by itself */
const moreNotes=hb=>{
  const s=draft[hb.key],d=hb.key==='text'?dtFor(draft.date):null;
  return flatFields(hb.fields).filter(f=>f.prop&&!f.inWriter&&!f.quick&&!f.front&&f.prop!=='ref'&&(f.prop!=='vtext'||(d&&nz(s.vtext)!==dtLine(d)))&&nz(s[f.prop])).concat(hb.help&&nz(s.help)?[{prop:'help'}]:[]);
};
/* the words on one card: what it is, where you are in it, and the one thing to tap */
function paintCard(k){
  const s=draft[k],today=draft.date===todayKey(),hb=HABITS.find(h=>h.key===k),left=nextOpen();
  $('kick-'+k).textContent=(s.done?'Done':!today?'Still open':left===k?'Next up':'Later today')+' · '+hb.label;
  $('kick-'+k).classList.toggle('ok',s.done);
  fill($('check-'+k),s.done?'Undo':'Mark done',el('span',{class:'sr',text:' '+hb.label}));
  let title=hb.label,hint='',main=null;const links=[];
  if(k==='text'){
    const d=dtFor(draft.date);
    /* with the file loaded the words come from it; without it, from what was typed that day */
    title=d?d.quote:nz(s.vtext)||(today?"Today's text":'Daily text');
    hint=d?d.ref:nz(s.ref)||(nz(s.vtext)?'':'Read it in JW Library, then come back and mark it done.');
    $('title-text').classList.toggle('quote',!!(d||nz(s.vtext)));
    $('hint-text').classList.toggle('ref',!!(d||nz(s.ref)));
    const lib=c=>el('a',{class:c,href:libraryHref(draft.date)},'Open in JW Library');
    if(d&&d.body.length){
      main=el('button',{type:'button',class:'btn','data-k':'read','aria-expanded':String(DT.open),'aria-controls':'dtCard',onclick:()=>{DT.open=!DT.open;renderDailyCard();paintCard('text');}},DT.open?'Hide the comments':'Read the comments');
      links.push(lib('notelink'));
    }else main=lib('btn');
  }
  if(k==='bible'){
    const wk=mondayOf(draft.date),chs=todayChapters(draft.date),off=offPlan.has(draft.date),ti=readPath()==='topics'&&!off?topicInfo():null;
    const stop=S.bible.stop&&chs.includes(S.bible.stop.g)&&!chRead(S.bible.stop.g,wk)?S.bible.stop:null;
    const open=href=>el('a',{class:'btn',href:href},'Open in JW Library');
    if(s.done&&nz(s.ref)) title=nz(s.ref);
    else if(ti){const i=topicAt(ti);title=i<0?'You finished this topic':ti.t.days[i][0];}
    else if(chs.length&&!off) title=seqLabel(chs);
    const at=stop?stop.g:chs.find(g=>!chRead(g,wk)),r=s.done&&nz(s.ref)?findRefs(s.ref)[0]:null;
    if(at!=null&&!off&&!ti) main=open(chapterHref(at,stop?stop.v:1));
    else if(r) main=open(refHref(r));
    else if(ti&&topicAt(ti)>=0){const x=findRefs(ti.t.days[topicAt(ti)][0])[0];if(x) main=open(refHref(x));}
    else if(chs.length&&!off) main=open(chapterHref(chs[0]));
    else if(today&&(readPath()==='topics'||!pathText(wk))) main=el('button',{type:'button',class:'btn',onclick:()=>openStop('read')},readPath()==='topics'?'Pick a topic':"Plan this week's reading");
  }
  if(k==='study'){
    const b=shelfBooks().find(bookNext),it=b&&bookNext(b);
    title=s.done&&(nz(s.title)||nz(s.ref))?nz(s.title)||nz(s.ref):today&&it?it.t:nz(s.title)||nz(s.ref)||hb.label;
    hint=today&&it?(s.done?'Next time: '+it.t+', ':'')+b.title:s.done||!today?'':'A book, an article or a question of your own.';
    main=!today?null:it?el('button',{type:'button',class:'btn',onclick:()=>openBook(b.id,it.id)},'Open '+bookUnit(b,1),el('span',{class:'sr',text:': continue '+b.title})):el('button',{type:'button',class:'btn',onclick:()=>openLib('shelf')},'Choose a book');
  }
  $('title-'+k).textContent=title;
  if(k!=='bible'){$('hint-'+k).textContent=hint;$('hint-'+k).hidden=!hint;}
  /* done already: one quiet way on to whatever is left */
  if(s.done) links.push(el('button',{type:'button',class:'notelink',onclick:()=>pickStep(left,true)},left==='end'?'Finish the day':'Go on to '+STEP_NAME[left].replace(/^[RS]/,c=>c.toLowerCase())));
  const ma=$('main-'+k);
  keepFocus(ma,()=>fill(ma,main));
  ma.hidden=!main;
  fill($('links-'+k),links);
}
function paintActions(k){
  const s=draft[k];
  if(k==='bible'){
    const b=$('saveverse');
    b.hidden=!s.verseSaved&&!s.verse.trim();
    b.disabled=!!s.verseSaved;
    b.textContent=s.verseSaved?'Saved to Treasury':'Save to Treasury';
    const mr=$('markread');
    if(mr) mr.hidden=todayChapters(draft.date).length>0;
  }
  const q=$('saveq-'+k);
  if(q){
    q.hidden=!s.qSaved&&!s.question.trim();
    q.disabled=!!s.qSaved;
    q.textContent=s.qSaved?'Saved to Questions':'Save to Questions';
  }
}
function paintHabits(force){
  const now=curStep();
  renderSteps(now);
  HABITS.forEach(hb=>{
    const k=hb.key,s=draft[k];
    const q=$('quick-'+k);
    if(q){const f=hb.fields.find(x=>x.quick&&x.prop),on=quickOpen.has(k)||!!nz(s[f.prop]);q.hidden=!on;$('add-'+k).hidden=on;}
    /* the folded part opens first, so a long note gets a box of its own size */
    const open=expanded.has(k);
    $('body-'+k).hidden=!open;
    const moreF=hb.fields.filter(f=>f.more);
    if(moreF.length){
      const extraP=k==='bible'?(bibleKind(s)==='letters'?'note':'apply'):null;
      const forced=flatFields(moreF).some(f=>String(s[f.prop]||'').trim())||(!!extraP&&!!nz(s[extraP]));
      const mo=forced||moreOpen.has(k);
      $('morewrap-'+k).hidden=!mo;
      const mb=$('more-'+k);
      mb.hidden=forced;
      mb.setAttribute('aria-expanded',String(mo));
      mb.classList.toggle('open',mo);
      $('moretext-'+k).textContent=mo?'Fewer boxes':(k==='bible'?'More: a verse, a question, '+(bibleKind(s)==='letters'?'about Jehovah':'something to do'):'More');
    }
    hb.fields.forEach(f=>paintControl(f,'d-'+k,s[f.prop],force,s));
    const tg=$('toggle-'+k);
    tg.setAttribute('aria-expanded',String(open));
    tg.classList.toggle('open',open);
    if(hb.help){$('helpbox-'+k).hidden=!s.help;$('helptext-'+k).textContent=s.help;}
    if(k==='bible') paintBibleLayout(s);
    paintCard(k);
    paintSummary(k);
    paintActions(k);
  });
}
function saveVerse(){
  const b=draft.bible;
  if(!b.verse.trim()||b.verseSaved) return;
  b.verseSaved=createItem('verses',{ref:b.verse.trim(),context:b.ref?'From my reading of '+b.ref:'',why:b.verseWhy,links:[{coll:'days',id:draft.date,habit:'bible'}]});
  touchDay();
  paintActions('bible');
}
function saveQuestion(k){
  const s=draft[k];
  if(!s.question.trim()||s.qSaved) return;
  s.qSaved=createItem('questions',{text:s.question.trim(),ref:s.ref||'',fromDate:draft.date,links:[{coll:'days',id:draft.date,habit:k}]});
  touchDay();
  paintActions(k);
}
async function dayHelp(k){
  const hb=HABITS.find(h=>h.key===k);
  const s=draft[k];
  if(!(s.ref||s.line||s.summary||s.gems||s.note||s.verse||s.question)){setStatus('Add what you read or a note first, then ask for study help.');return;}
  const date0=draft.date;
  const btn=$('help-btn-'+k);
  btn.disabled=true;btn.textContent='Thinking...';
  try{
    const text=await claudeText(studyHelpPrompt(hb,s));
    if(draft.date!==date0){setStatus('That study help was for a different day. Ask again here.');return;}
    draft[k].help=text;
    touchDay();
  }catch(e){
    const m=helpError(e);if(m) setStatus(m,'err');
  }finally{
    btn.disabled=false;btn.textContent='Study help';
    paintHabits();
  }
}
function renderProgress(){
  const m=eff(),n=doneCount(draft),t=todayKey();
  const diff=Math.round((parseKey(t)-parseKey(S.sel))/86400000),hour=new Date().getHours();
  if(S.tab==='today') $('pageTitle').textContent=diff===1?'Yesterday':diff?(diff<7?parseKey(S.sel).toLocaleDateString(undefined,{weekday:'long'}):diff+' days ago')
    :n===3?'Today is complete':n===2?'Almost there':n===1?'Well begun':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  $('dawn').style.setProperty('--light',(n/3).toFixed(3));
  const run=S.sel===t&&window.DSL.settings.showStreaks!==false?fullStreak(m):0;
  $('progressText').textContent=[window.DSL.settings.showProgress===false?'':n===3?'All three done':n+' of 3 done',run>1?run+' days in a row':''].filter(Boolean).join(' · ');
  const mon=parseKey(mondayOf(S.sel)),track=window.DSL.settings.showProgress!==false;
  const days=[0,1,2,3,4,5,6].map(i=>addDays(mon,i)),focus=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.day:null;
  $('stripDays').replaceChildren(...days.map(d=>{
    const k=keyOf(d),c=m[k]?doneCount(m[k]):0;
    return el('button',{type:'button',class:'sday'+(track&&c===3?' full':track&&c?' some':''),'data-day':k,disabled:k>t,'aria-pressed':String(k===S.sel),
      'aria-label':d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})+(track&&k<=t?', '+c+' of 3 done':''),onclick:()=>goTo(k)},
      d.toLocaleDateString(undefined,{weekday:'short'}),el('b',{text:String(d.getDate())}));
  }));
  if(focus){const f=$('stripDays').querySelector('[data-day="'+focus+'"]');if(f) f.focus();}
  $('next').disabled=$('dnext').disabled=S.sel>=t;
  const d=parseKey(S.sel),full=d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
  $('dateBtn').textContent=d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  $('dateBtn').setAttribute('aria-label',full+'. Choose another day');
  $('pickDate').max=t;if($('pickDate')!==document.activeElement) $('pickDate').value=S.sel;
}
/* the band's title: a greeting on Today (renderProgress), the section's name everywhere else */
function paintTitle(){
  if(S.tab==='today'){renderProgress();return;}
  $('pageTitle').textContent={week:S.weekMode==='garden'?'My garden':'Week',groups:'Groups',library:'Library',review:'Progress',settings:'Settings'}[S.tab];
}
/* the days of this week, and any other date, one tap under the date */
function openDayPick(on){
  const box=$('dayPick');
  box.hidden=!on;
  $('dateBtn').setAttribute('aria-expanded',String(on));
}
function renderToday(){
  const t=todayKey();
  paintTitle();
  $('jumpWrap').hidden=S.sel===t;
  $('firstRun').hidden=!(S.fresh&&Object.keys(S.days).length===0&&!HABITS.some(hb=>hasContent(draft[hb.key])));
  let plan=todayPlan(S.sel);
  if(readPath()==='topics'){const ti=topicInfo(),i=topicNext(ti);plan=ti&&i>=0?{week:ti.t.label,today:ti.t.days[i][0]}:null;}
  /* where the last reading ended, then the week it belongs to */
  const last=S.bibleSeen&&S.sel===t?lastReading():null,stop=S.bible.stop&&todayChapters(S.sel).includes(S.bible.stop.g)&&!chRead(S.bible.stop.g,mondayOf(S.sel))?S.bible.stop:null;
  const where=draft.bible.done?'':stop?'You stopped partway through '+say(stop.g)+', at verse '+stop.v+'.':last?'You left off after '+(last.chs.length?say(last.chs[last.chs.length-1]):last.label.split('; ').pop())+'.':'';
  const hint=[where,plan&&readPath()==='topics'?'Topic: '+plan.week+'.':plan?'This week: '+plan.week+'.'+(plan.today||draft.bible.done?'':' Nothing new planned for today: catch up or review.'):S.bibleSeen&&S.sel===t&&readPath()!=='topics'&&!draft.bible.done?'Nothing is planned for this week yet.':''].filter(Boolean).join(' ');
  $('weekHint').hidden=!hint;
  $('weekHint').textContent=hint;
  const ph=$('d-bible-ref');
  if(ph) ph.placeholder=(plan&&plan.today)||'For example, Genesis 1-2';
  renderProgress();
  renderStreaks();
  renderSunBanner();
  renderDailyCard();
  paintDtHints();
  paintHabits();
  renderVerse();
  renderMeet();
  renderNudge();
  renderHome();
}
function openExpanded(){
  quickOpen.clear();
  expanded=new Set(HABITS.filter(hb=>moreNotes(hb).length).map(hb=>hb.key));
}
function goTo(k){
  commitDay();
  if(document.activeElement&&document.activeElement.blur) document.activeElement.blur();
  S.sel=k;S.step=null;S.shown=null;DT.open=false;
  const pend=pending.get('days/'+k);
  const r=pend?pend.payload:S.days[k];
  draft=r?normDay(clone(r),k):normDay(null,k);
  dayBase=clone(draft);
  openExpanded();
  paintHabits(true);
  renderToday();
}
/* Newer notes for the open day arrived: take them all, then put back only the boxes still being
   typed in here. Each section stays the same object, so an open editor keeps pointing at it. */
function syncDraft(){
  if(writing||pending.has('days/'+draft.date)) return false;
  const r=S.days[draft.date];
  if(!r) return false;
  const base=normDay(clone(r),draft.date),was=dayBase&&dayBase.date===draft.date?dayBase:normDay(null,draft.date);
  let moved=false;
  HABITS.forEach(hb=>{const k=hb.key,d=draft[k];
    Object.keys(base[k]).forEach(p=>{
      const mine=dayTimer!==null&&JSON.stringify(d[p])!==JSON.stringify(was[k][p]);
      if(!mine&&JSON.stringify(d[p])!==JSON.stringify(base[k][p])){d[p]=clone(base[k][p]);moved=true;}
    });});
  draft.updatedAt=Math.max(draft.updatedAt,base.updatedAt);
  dayBase=base;
  if(moved){
    paintHabits(false);
    if(writingSession&&writingSession.refresh) writingSession.refresh();
  }
  return moved;
}
function openDay(k){setTab('today');goTo(k);window.scrollTo(0,0);}

/* ---------- week ---------- */
function dotsEl(day){
  return el('span',{class:'dots'},HABITS.map(hb=>el('span',{class:'dot'+(day[hb.key].done?' on':'')},el('span',{class:'sr',text:hb.label+(day[hb.key].done?' done':' not done')}))));
}
/* ---------- week: a path toward sunrise (Proverbs 4:18) ----------
   The picture (scenes.js) is drawn once and then only its light changes, so ticks feel smooth.
   The panel under it shows one stop at a time and is redrawn only when something in it changed,
   never while a box in it is being typed in. */
const FLOWER_ICON='<svg viewBox="-12 -12 24 24" width="18" height="18" aria-hidden="true"><g fill="currentColor"><circle cy="-5.500" r="4.300"/><circle cx="5.200" cy="-1.700" r="4.300"/><circle cx="3.200" cy="4.400" r="4.300"/><circle cx="-3.200" cy="4.400" r="4.300"/><circle cx="-5.200" cy="-1.700" r="4.300"/></g><circle r="3.400" fill="#855006"/></svg>';
const FLY_ICON='<svg viewBox="0 0 50 44" width="22" height="20" aria-hidden="true"><g fill="#F2A93B"><path d="M24 22 C18 2 2 0 3 11 C4 21 14 24 24 22Z M26 22 C32 2 48 0 47 11 C46 21 36 24 26 22Z M24 23 C12 24 6 30 10 37 C15 44 23 34 24 23Z M26 23 C38 24 44 30 40 37 C35 44 27 34 26 23Z"/></g><path d="M25 13 V34" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
const WEEKDAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const STOP_NAME={text:'Daily text',read:'Bible reading',mw:'Midweek',we:'Weekend',fam:'Family Worship',min:'Ministry'};
const STOP_TITLE=Object.assign({},STOP_NAME,{mw:'Midweek meeting',we:'Weekend meeting',look:'Look back on your week'});
/* Family Worship is a bonus, not a step: it has no day, and the light and the trees never wait for it */
const DAY_STOPS=['mw','min','we'];
const NOTE_OF={mw:'mwNote',we:'weNote',fam:'famTake',min:'minNote'};
const LOOK=['jehovah','application','lookNext'];
const nextWeekKey=(k,n)=>keyOf(addDays(parseKey(k),7*(n==null?1:n)));
/* the garden's own small record: chosen days, readings finished and weeks that are in flower */
function normGarden(v){
  const o={updatedAt:Number(v&&v.updatedAt)||0};
  Object.keys(v||{}).forEach(k=>{
    if(/^[rw]_\d{4}-\d\d-\d\d$/.test(k)) o[k]=String(v[k]||'').slice(0,300);
    /* the verse chosen for a week on Today: only its reference, for example "Genesis 15:6" */
    else if(/^v_\d{4}-\d\d-\d\d$/.test(k)) o[k]=String(v[k]||'').slice(0,60);
    else if(/^day_(mw|we|fam|min)$/.test(k)) o[k]=/^[0-6]$/.test(String(v[k]))?Number(v[k]):'';
    else if(k==='seen') o.seen=Number(v[k])||0;
  });
  return o;
}
/* only the changed parts are sent, so two devices add to the same garden */
function saveGarden(patch){
  const at=Date.now();
  S.garden=normGarden(Object.assign({},S.garden,patch,{updatedAt:at}));
  enqueue('progress','garden',clone(S.garden),Object.assign({},patch,{updatedAt:at}));
}
function onGarden(snap){
  const d=snap.docs.find(x=>x.id==='garden');
  let v=Object.assign({},d?d.data():{});
  window.DSL.outbox().filter(x=>x.coll==='progress'&&x.id==='garden'&&x.data).forEach(x=>{v=x.merge?Object.assign(v,x.data):Object.assign({},x.data);});
  const p=pending.get('progress/garden');
  if(p&&p.payload) v=Object.assign(v,p.write||p.payload);
  S.garden=normGarden(v);
  S.gardenReady=S.gardenReady||S.mode==='local'||!snap.metadata.fromCache||!!d;
  S.gardenFresh=S.mode==='local'||!snap.metadata.fromCache;
}
const dayFor=key=>{const d=S.garden['day_'+key];return typeof d==='number'?d:null;};
function stopKeys(){
  const guess={mw:2.5,min:5.5,we:6.5},at=k=>{const d=dayFor(k);return d==null?guess[k]:d;};
  return ['text','read'].concat(DAY_STOPS.slice().sort((a,b)=>at(a)-at(b)||DAY_STOPS.indexOf(a)-DAY_STOPS.indexOf(b)));
}
/* hidden by the setting, unless something was written or ticked that week */
const famShown=k=>{const w=weekDoc(k)||{};return FAM_ON()||!!w.family||!!nz(w.famTake);};
/* "Genesis 1-3; Exodus 2" from a list of chapters in any order */
function listLabel(gs){
  const a=Array.from(new Set(gs)).sort((x,y)=>x-y),out=[];
  for(let i=0;i<a.length;){let j=i;while(j+1<a.length&&a[j+1]===a[j]+1) j++;out.push(rangeLabel(a[i],a[j]));i=j+1;}
  return out.join('; ');
}
/* the reading for a week and how far along it is. Finishing is remembered (r_ in the garden's
   record), so starting a new read-through or topic does not undo a week already finished. */
function weekReading(k,m){
  const cur=mondayOf(todayKey()),w=weekDoc(k)||{},rec=nz(S.garden['r_'+k]);
  if(readPath()==='topics'&&k>=cur){
    const ti=topicInfo();
    if(!ti||k>cur) return {kind:'topic',rows:[],n:0,of:0,text:'',done:!!rec};
    const rows=ti.t.days.map((d,i)=>i).filter(i=>!ti.done.has(i)||ti.on[i]>=k),n=rows.filter(i=>ti.done.has(i)).length;
    return {kind:'topic',ti:ti,rows:rows,n:n,of:rows.length,text:ti.t.days.map(d=>d[0]).join('; '),done:(!!n&&n===rows.length)||!!rec,rec:rec};
  }
  const all=t=>{const c=refChapters(t);return c.length>0&&c.every(isRead);};
  const text=pathText(k)||(k<cur?myPlan(w):''),chs=refList(text);
  if(chs.length){
    const n=chs.filter(g=>chRead(g,k)).length;
    return {kind:'ch',chs:chs,n:n,of:chs.length,text:text,done:n===chs.length||!!rec||(k<cur&&(all(myPlan(w))||all(w.reading))),rec:rec};
  }
  /* nothing planned: reading on five days is a week of reading too */
  const days=weekDays(k).filter(d=>m[d]&&m[d].bible.done),refs=days.map(d=>nz(m[d].bible.ref)).filter(Boolean);
  return {kind:'days',n:days.length,of:5,text:rec||listLabel(refs.flatMap(refChapters)),typed:text,done:days.length>=5||!!rec||(k<cur&&all(w.reading)),rec:rec};
}
const weekDays=k=>[0,1,2,3,4,5,6].map(i=>keyOf(addDays(parseKey(k),i)));
function weekState(k,m){
  m=m||eff();
  const w=weekDoc(k)||{},r=weekReading(k,m),tx=weekDays(k).filter(d=>m[d]&&m[d].text.done).length;
  const meet=(a,b,off)=>off?1:(a?.5:0)+(b?.5:0);
  const p={text:Math.min(1,tx/5),read:r.done?1:r.of?Math.min(1,r.n/r.of):0,mw:meet(w.mwPrep,w.mwReady,w.mwOff),we:meet(w.wtPrep,w.weReady,w.weOff),fam:w.family?1:0,min:w.ministry?1:0};
  return {k:k,w:w,read:r,tx:tx,p:p,good:r.done&&tx>=5&&!!(w.mwPrep||w.mwOff)&&!!(w.wtPrep||w.weOff)};
}
/* Every week in flower, oldest first. Once a past week is in the garden it stays there. */
function goodWeeks(){
  const cur=mondayOf(todayKey()),m=eff(),set=new Set();
  Object.keys(S.garden).forEach(k=>{if(k.indexOf('w_')===0&&S.garden[k]) set.add(k.slice(2));});
  Object.keys(WK.map).concat(WK.draft?[WK.draft.start]:[],cur).forEach(k=>{if(k<=cur&&!set.has(k)&&weekState(k,m).good) set.add(k);});
  return Array.from(set).sort();
}
let gardenTimer=null;
function gardenSoon(){
  clearTimeout(gardenTimer);
  gardenTimer=setTimeout(()=>{
    if(!allLoaded()) return;
    const cur=mondayOf(todayKey()),m=eff(),patch={};
    /* a week you are still looking at waits until you leave it, so a slip of the finger can be undone */
    const open=S.tab==='week'&&(S.weekMode||'week')==='week'?S.weekSel:'';
    goodWeeks().forEach(k=>{if(k<cur&&k!==open&&!S.garden['w_'+k]) patch['w_'+k]=weekState(k,m).read.text||'-';});
    if(Object.keys(patch).length) saveGarden(patch);
  },600);
}
/* Called after a chapter is ticked anywhere: remembers this week's finished reading, whatever is
   planned next. gone is what was just unticked; only unticking part of that reading undoes it. */
function noteReading(gone){
  const k=mondayOf(todayKey()),r=weekReading(k,eff()),rec=nz(S.garden['r_'+k]);
  if(gone){
    const had=refChapters(rec);
    if(rec&&(typeof gone==='string'?rec.split('; ').includes(gone):gone.some(g=>had.includes(g)))) saveGarden({['r_'+k]:''});
  }else if(!rec&&r.kind!=='days'&&r.of&&r.n===r.of) saveGarden({['r_'+k]:r.text});
}
/* Tick something on any day without opening it. Only the boxes in patch are sent, so it can never
   cover up notes. Before the saved day has arrived only the tick itself is sent. */
const dayGuess=new Set();
const dayKnown=k=>S.fresh||(!!S.days[k]&&!dayGuess.has(k));
function setDay(k,habit,patch){
  const known=dayKnown(k);
  if(!known){if(!('done' in patch)) return false;patch={done:!!patch.done};}
  placeMemo={};
  if(k===draft.date){
    Object.assign(draft[habit],patch);
    if(habit==='text'&&patch.done) fillDtScripture();
    touchDay();paintHabits();renderProgress();renderStreaks();
    return true;
  }
  const pend=pending.get('days/'+k),full=normDay(clone((pend&&pend.payload)||S.days[k]||{}),k);
  Object.assign(full[habit],patch);full.updatedAt=Date.now();
  S.days[k]=full;if(!known) dayGuess.add(k);
  enqueue('days',k,clone(full),{date:k,updatedAt:full.updatedAt,[habit]:clone(patch)});
  try{if(known&&window.SLG) window.SLG.dayChanged(clone(full));}catch(e){}
  renderStreaks();
  return true;
}
/* ticking a chapter on Week also counts as today's Bible reading, and names what was read */
function tickChapter(g,on){
  if(!bibleReady()) return;
  markRead([g],on);noteReading(on?null:[g]);
  const t=todayKey(),day=eff()[t],b=day?day.bible:null;
  /* a plain list of chapters that were all ticked is one this made, or could have */
  let chs=b?refChapters(b.ref):[];
  const mine=!!chs.length&&b.ref===listLabel(chs)&&chs.every(x=>x===g||isRead(x));
  if(!mine) chs=[];
  if(S.weekSel===mondayOf(t)){
    if(on&&(!b||!nz(b.ref)||mine)) setDay(t,'bible',{done:true,ref:listLabel(chs.concat(g))});
    else if(on&&!b.done) setDay(t,'bible',{done:true});
    else if(!on&&mine&&chs.includes(g)){chs=chs.filter(x=>x!==g);setDay(t,'bible',{done:chs.length>0||HPROPS.some(p=>p!=='ref'&&!!b[p]),ref:listLabel(chs)});}
  }
  renderTodayChapters();renderToday();
  weekChanged();
}
function weekChanged(){renderPath();gardenSoon();}

/* ---------- drawing the path ---------- */
function setupWeek(){
  const view=$('view-week');
  const seg=el('div',{class:'seg2',id:'weekSeg',role:'group','aria-label':'Show',hidden:true},
    el('button',{type:'button',id:'wm-week','aria-pressed':'true',onclick:()=>setWeekMode('week')},'Week'),
    el('button',{type:'button',id:'wm-month','aria-pressed':'false',onclick:()=>setWeekMode('month')},'Month'));
  view.prepend(seg);
  view.append(el('div',{id:'gardenView',class:'wkpath',hidden:true}),el('div',{class:'view',id:'monthGlance',hidden:true}));
  $('wkPanel').addEventListener('focusout',()=>{if(S.panelStale) setTimeout(renderPath,250);});
  $('weekMore').addEventListener('toggle',()=>{S.moreOpen=$('weekMore').open;if(S.moreOpen) $('weekForm').querySelectorAll('textarea').forEach(t=>autoGrow(t,true));});
}
function setWeekMode(m){
  S.weekMode=m;
  document.body.dataset.week=m;
  if(m==='month'&&!S.glanceMonth) S.glanceMonth=monthOf(parseKey(S.weekSel));
  paintTitle();
  renderWeek();
  gardenSoon();
  window.scrollTo(0,0);
}
function openGarden(){S.weekMode='garden';setTab('week');window.scrollTo(0,0);}
/* opens Week at one stop; k is another week's Monday */
function openStop(stop,k){
  S.weekMode='week';S.weekSel=k||mondayOf(todayKey());
  setTab('week');
  S.stop=stop;if(stop==='read') S.planOpen=true;
  renderPath();
  $('wkPanel').scrollIntoView({block:'nearest'});
}
function openMinistry(month){
  S.weekMode='week';S.weekSel=mondayOf(month+'-07');S.moreOpen=true;
  setTab('week');
  openCard('df-min-c-min');
}
function openCard(key){
  S.moreOpen=true;$('weekMore').open=true;
  toggleCard(key,true);
  const b=document.getElementById(key+'-body');
  if(b) b.parentNode.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
}
/* the one gold label: what is due today, else the next thing still open */
function nowStop(st){
  const t=todayKey(),cur=mondayOf(t);
  if(st.k!==cur) return null;
  const di=(new Date().getDay()+6)%7,keys=stopKeys(),due=keys.find(k=>dayFor(k)===di&&st.p[k]<1);
  if(due) return due;
  const day=eff()[t];
  if(!(day&&day.text.done)) return 'text';
  return keys.find(k=>k!=='text'&&st.p[k]<1&&(dayFor(k)==null||dayFor(k)<=di))||null;
}
function buildScene(keys){
  const sc=$('wkScene');
  sc.querySelector('.wkart').replaceChildren(svg(SCENES.sunrise()));
  const spots=[0,1,2,3,5];
  sc.querySelectorAll('.sp-plant').forEach((p,i)=>p.classList.toggle('off',!spots.includes(i)));
  sc.querySelector('.wkstops').replaceChildren(...keys.map((k,i)=>{
    const at=SCENES.STOPS[spots[i]];
    return el('button',{type:'button',class:'wkstop side-'+at.side,'data-stop':k,'data-spot':spots[i],style:(at.side==='l'?'right:'+(100-at.x)+'%':'left:'+at.x+'%')+';top:'+at.y+'%',
      onclick:()=>{S.stop=k;S.panelStale=true;renderPath(true);$('wkPanel').scrollIntoView({block:'nearest'});}},
      el('span',{class:'wkring'},svg('<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="25"/><circle class="arc" cx="28" cy="28" r="25" pathLength="100"/></svg>'),el('b',{text:String(i+1)})),
      el('span',{class:'wkname',text:STOP_NAME[k]+(dayFor(k)!=null?' · '+WEEKDAYS[dayFor(k)].slice(0,3):'')}),el('span',{class:'sr'}));
  }));
}
function paintScene(st,keys){
  const sc=$('wkScene'),sig=keys.map(k=>k+dayFor(k)).join();
  if(sc.dataset.sig!==sig){sc.dataset.sig=sig;buildScene(keys);}
  const light=keys.reduce((a,k)=>a+st.p[k],0)/keys.length,now=nowStop(st);
  sc.style.setProperty('--light',light.toFixed(3));
  sc.classList.toggle('full',light>=.999);
  sc.querySelector('.wkhead b').textContent=light>=.999?'Full daylight!':light>=.34?'Getting brighter':'First light';
  sc.querySelectorAll('.wkstop').forEach(b=>{
    const k=b.dataset.stop,p=st.p[k],done=p>=.999;
    b.style.setProperty('--p',Math.round(p*100));
    b.classList.toggle('done',done);b.classList.toggle('now',now===k);
    b.setAttribute('aria-pressed',String(S.stop===k));
    const n=b.querySelector('b');
    if(done!==!!n.querySelector('svg')) done?n.replaceChildren(svg(ICON_CHECK)):n.textContent=String(keys.indexOf(k)+1);
    b.querySelector('.sr').textContent=(now===k?', today':'')+(done?', done':p?', '+Math.round(p*100)+' percent':', still open');
    const pl=sc.querySelector('.sp-plant[data-plant="'+b.dataset.spot+'"]');
    if(pl) pl.dataset.stage=done?2:p>0?1:0;
  });
  const fly=sc.querySelector('#wkFam'),had=!!st.w.family;
  fly.hidden=!famShown(st.k);
  if(!fly.firstChild) fly.append(el('span',{class:'wkfly'},svg(SCENES.butterfly())),el('span',{class:'wkname'}));
  fly.classList.toggle('gold',had);
  fly.setAttribute('aria-pressed',String(S.stop==='fam'));fly.setAttribute('aria-label','Bonus: Family Worship'+(had?', we had it':''));
  fly.querySelector('.wkname').textContent=had?'✓ Bonus':'Bonus';
  sc.querySelector('#wkLook').setAttribute('aria-pressed',String(S.stop==='look'));
}
function renderWeek(){
  const mode=S.weekMode||'week';
  document.body.dataset.week=S.tab==='week'?mode:'';
  $('wm-week').setAttribute('aria-pressed',String(mode!=='month'));$('wm-month').setAttribute('aria-pressed',String(mode==='month'));
  $('weekSeg').hidden=mode!=='month';
  $('monthGlance').hidden=mode!=='month';
  $('weekPath').hidden=mode!=='week';
  $('gardenView').hidden=mode!=='garden';
  if(mode==='month'){renderMonthGlance();return;}
  if(mode==='garden'){renderGarden();return;}
  const ml=$('meetLink');
  if(ml&&!ml.firstChild) ml.append(el('button',{type:'button',class:'btn ghost wide',onclick:()=>openLib('meetings')},'Meeting, talk and assembly notes'));
  const s=parseKey(S.weekSel),cur=mondayOf(todayKey()),diff=Math.round((parseKey(cur)-s)/604800000);
  $('weekTitle').textContent=fmtShort(s)+' – '+fmtShort(addDays(s,6));
  $('weekRel').textContent=diff===0?'This week':diff===1?'Last week':diff===-1?'Next week':diff+' weeks ago';
  $('wnext').disabled=S.weekSel>=nextWeekKey(cur);
  const mt=$('minTitle'),p=minMonth().split('-').map(Number);
  if(mt) mt.textContent='Ministry in '+new Date(p[0],p[1]-1,1).toLocaleDateString(undefined,{month:'long'});
  if(S.moreOpen!=null) $('weekMore').open=!!S.moreOpen;
  renderWeekReview();
  renderPath();
}
function renderPath(force){
  if(S.tab!=='week'||(S.weekMode||'week')!=='week'||!WK.draft){
    if(S.tab==='week'&&S.weekMode==='garden') renderGarden();
    return;
  }
  if(WK.id!==S.weekSel) return;
  const st=weekState(S.weekSel),keys=stopKeys(),cur=mondayOf(todayKey());
  if(S.stop&&S.stop!=='look'&&!keys.includes(S.stop)&&!(S.stop==='fam'&&famShown(st.k))) S.stop=null;
  if(!S.stop) S.stop=nowStop(st)||(st.k<=cur&&keys.every(k=>st.p[k]>=1)?'look':keys.find(k=>st.p[k]<1))||'look';
  paintScene(st,keys);
  const n=WEEK_FLAT.filter(f=>!PATH_FIELDS.some(x=>x.prop===f.prop)&&f.type!=='check'&&f.type!=='select'&&nz(st.w[f.prop])).length;
  $('weekMoreSum').textContent=n?n+(n===1?' note':' notes')+' here':'Assignment, talk notes, monthly report';
  const panel=$('wkPanel'),gems=weekGems(st.k);
  const sig=JSON.stringify([S.stop,st.k,todayKey(),st.p,st.tx,st.good,st.read.n,st.read.text,st.read.rows,st.read.typed,(st.read.chs||[]).map(isRead),S.bible.path,S.bible.topic,
    ['mwPrep','mwReady','mwAttend','mwOff','wtPrep','weReady','weAttend','weOff','mwHasPart','mwPartType','talkTitle'].map(p=>st.w[p]),
    weekDays(st.k).map(d=>{const x=eff()[d];return !!(x&&x.text.done)+'/'+!!(x&&x.bible.done);}),!!dtFor(todayKey()),DT.ready,S.lookQ,S.noteOpen,Object.values(NOTE_OF).map(p=>!!nz(st.w[p])),S.gemAt,gems.map(g=>g.text),S.garden.day_mw,S.garden.day_we,S.garden.day_min,FAM_ON(),sharedReading(st.k),S.stop==='read'?readSig(st):0]);
  const refresh=()=>{
    panel.querySelectorAll('[data-note]').forEach(w=>{const f=PATH_FIELDS.find(x=>x.prop===w.dataset.note);paintControl(f,'wkp',st.w[f.prop],false,st.w);});
    const plan=panel.querySelector('#planFold');
    const th=panel.querySelector('[data-thought]');
    if(th&&!S.thought) setBox(th,String(((eff()[th.dataset.thought]||{}).bible||{}).thought||''));
    if(plan) ['myReading','wbReading'].forEach(id=>{const i=$(id),v=String(st.w[id==='wbReading'?'reading':id]||'');if(i) setBox(i,v);});
  };
  const a=document.activeElement,typing=!!a&&panel.contains(a)&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)&&a.type!=='checkbox';
  if(panel.dataset.sig!==sig){
    /* never pull a box out from under someone's typing; catch up when they leave it */
    if(typing&&!force&&panel.dataset.week===st.k){S.panelStale=true;refresh();return;}
    panel.dataset.sig=sig;panel.dataset.week=st.k;S.panelStale=false;
    keepFocus(panel,()=>drawPanel(panel,st));
  }else S.panelStale=false;
  refresh();
}
const AFTER=(st,key)=>{
  /* where a chosen day falls: -1 passed, 0 today, 1 still to come, null when no day is chosen */
  const d=dayFor(key),cur=mondayOf(todayKey());
  if(st.k!==cur) return st.k>cur?1:-1;
  return d==null?null:Math.sign(d-(new Date().getDay()+6)%7);
};
function kicker(st){
  const k=S.stop,cur=mondayOf(todayKey());
  if(k==='look') return 'Look back';
  if(k==='fam') return st.w.family?'Bonus · done':'Bonus';
  if(st.p[k]>=.999) return 'Done';
  if(st.k>cur) return 'Coming up';
  if(st.k<cur) return 'Still open';
  if(k==='text') return 'Today';
  const a=AFTER(st,k);
  return a===0?'Today':a<0&&a!==null?'Still open':a>0?'Coming up '+WEEKDAYS[dayFor(k)]:'This week';
}
const flipWeek=prop=>()=>{
  if(!WK.draft) return;
  WK.draft[prop]=!WK.draft[prop];WK.touch();
  if(prop==='ministry'&&WK.draft.ministry) markMonthShared();
  WK.paint(false);gardenSoon();
};
/* "I shared" also answers the first line of the monthly report; unticking a week leaves it */
function markMonthShared(){
  const t=todayKey(),d=dayFor('min'),inWeek=mondayOf(t)===S.weekSel;
  const mk=monthOf(parseKey(inWeek?t:keyOf(addDays(parseKey(S.weekSel),d==null?0:d))));
  const have=MIN.id===mk?MIN.draft:MIN.map[mk];
  if(have&&have.shared) return;
  if(MIN.id===mk){MIN.draft.shared=true;MIN.touch();MIN.paint(false);return;}
  const full=normMin(clone(MIN.map[mk]||{}),mk);
  full.shared=true;full.updatedAt=Date.now();MIN.map[mk]=full;
  enqueue('ministry',mk,clone(full),{month:mk,shared:true,updatedAt:full.updatedAt});
}
const tick=(label,prop,cls)=>el('button',{type:'button',class:'wktick '+(cls||''),'aria-pressed':String(!!WK.draft[prop]),onclick:flipWeek(prop)},
  el('span',{class:'wkbox','aria-hidden':'true'},WK.draft[prop]?svg(ICON_CHECK):null),el('span',{text:label}));
/* an optional note: one quiet link until it is wanted or already has something in it */
function noteBox(prop,link){
  const f=PATH_FIELDS.find(x=>x.prop===prop),id=S.weekSel+prop;
  if(!nz(WK.draft[prop])&&S.noteOpen!==id)
    return el('button',{type:'button',class:'link wknote',onclick:()=>{S.noteOpen=id;renderPath();const t=$('wkp-'+prop);if(t) t.focus();}},'+ '+link);
  return pathField(f);
}
function pathField(f,rows){
  const k=WK.id;  /* a box only ever writes to the week it was drawn for */
  const c=mkControl(Object.assign({rows:rows||3},f),'wkp',(prop,val)=>{if(!WK.draft||WK.id!==k){renderPath(true);return;}S.noteOpen=S.weekSel+prop;WK.draft[prop]=val;WK.touch();});
  c.dataset.note=f.prop;
  return c;
}
function drawPanel(panel,st){
  const k=S.stop,w=st.w,cur=mondayOf(todayKey()),kids=[];
  const head=(title,hint)=>kids.push(el('p',{class:'wkkick'+(st.p[k]>=.999?' ok':''),text:kicker(st)}),el('h2',{class:'wktitle',text:title}),hint?el('p',{class:'wkhint',text:hint}):null);
  const more=(key,label)=>el('button',{type:'button',class:'link wknote',onclick:()=>openCard('df-week-c-'+key)},label);
  if(k==='text') textStop(st,kids,head);
  if(k==='read') readStop(st,kids,head);
  if(k==='mw'||k==='we'){
    const off=w[k+'Off'],a=AFTER(st,k),been=w[k+'Attend']||a===null||a<=0;
    head(STOP_TITLE[k],off?'No meeting this week. Enjoy the assembly or convention.':'Tick these even if you used JW Library.');
    if(!off) kids.push(el('div',{class:'wkticks'},tick('Studied',k==='mw'?'mwPrep':'wtPrep'),tick('Comment ready',k+'Ready'),been&&st.k<=cur?tick('I was there',k+'Attend','wide'):null));
    kids.push(noteBox(NOTE_OF[k],'Add a note'),
      el('div',{class:'wklinks'},
        k==='mw'?more('mw',w.mwHasPart?'My assignment'+(w.mwPartType?': '+w.mwPartType:''):'Add an assignment'):more('we',nz(w.talkTitle)?'Talk: '+cut(w.talkTitle,40):'Public talk notes'),
        el('button',{type:'button',class:'link wknote',onclick:flipWeek(k+'Off')},off?'There is a meeting after all':'No meeting this week')));
  }
  if(k==='fam'){
    head('Family Worship',w.family?'Your butterfly has turned gold and joined your garden.':'A bonus, whatever day you have it.');
    kids.push(tick('We had it','family','big'),noteBox('famTake','Something I want to remember'));
    if(w.family) kids.push(el('button',{type:'button',class:'link wknote',onclick:()=>{S.gsel={type:'fly',i:famWeeks().indexOf(st.k)};openGarden();}},'See it in my garden'));
  }
  if(k==='min'){
    head('Ministry');
    kids.push(tick('I shared','ministry','big'),noteBox('minNote','Add a note'),
      el('div',{class:'wklinks'},el('button',{type:'button',class:'link wknote',onclick:()=>openCard('df-min-c-min')},'Numbers for my monthly report')));
  }
  if(k==='look') lookStop(st,kids,head);
  if(st.good&&k!=='look') kids.push(el('button',{type:'button',class:'wkbloom',onclick:openGarden},svg(FLOWER_ICON),
    el('span',{},el('b',{text:'This week is in flower'}),'See it in your garden')));
  const card=weekCard(st);
  if(!DAY_STOPS.some(x=>dayFor(x)!=null)&&st.k===cur) kids.push(el('div',{class:'wkdays1'},el('p',{text:'Tell the path which days you have your meetings, and it will follow your week.'}),
    el('button',{type:'button',class:'btn ghost',onclick:openDays},'Choose my days')));
  fill(panel,...kids,card);
  panel.querySelectorAll('[data-note]').forEach(c=>{const f=PATH_FIELDS.find(x=>x.prop===c.dataset.note);paintControl(f,'wkp',WK.draft[f.prop],true,WK.draft);});
}
function textStop(st,kids,head){
  const t=todayKey(),cur=mondayOf(t),m=eff(),on=d=>!!(m[d]&&m[d].text.done),now=st.k===cur;
  head('Daily text',st.tx?st.tx+(st.tx===1?' day':' days')+' so far'+(st.tx<5?'. Five or more makes a full week.':'.'):'A dot for each day. Five or more makes a full week.');
  const toggle=d=>()=>{if(setDay(d,'text',{done:!on(d)})) weekChanged();};
  kids.push(el('div',{class:'wkweek',role:'group','aria-label':'Days read'},weekDays(st.k).map((d,i)=>
    el('button',{type:'button',class:'wkday'+(d===t?' now':''),'aria-pressed':String(on(d)),'aria-label':WEEKDAYS[i]+(d===t?', today':''),disabled:d>t,onclick:toggle(d)},
      el('span',{text:WEEKDAYS[i].slice(0,3)}),el('b',{},on(d)?svg(ICON_CHECK):String(parseKey(d).getDate()))))));
  if(!now) return;
  const d=dtFor(t);
  if(d) kids.push(el('div',{class:'wktext'},el('p',{class:'wkquote',text:d.quote}),el('p',{class:'wkref',text:d.ref}),
    el('a',{class:'reflink',href:libraryHref(t)},'Open in JW Library')));
  else if(DT.ready) kids.push(el('p',{class:'wkhint'},'Load the daily text EPUB and the day’s text shows here. ',
    el('button',{type:'button',class:'link',onclick:()=>{setTab('settings');const b=$('dailyTextSection');if(b) b.scrollIntoView({block:'start'});}},'Load the file')));
  kids.push(el('button',{type:'button',class:'wktick big','aria-pressed':String(on(t)),onclick:toggle(t)},el('span',{class:'wkbox','aria-hidden':'true'},on(t)?svg(ICON_CHECK):null),el('span',{text:on(t)?'Read today':"I read today's text"})),
    el('button',{type:'button',class:'link wknote',onclick:()=>openTarget({coll:'days',id:t,habit:'text'})},"Write about today's text"));
}
/* how the reading is going, in one friendly line */
function paceTip(st){
  const r=st.read,left=r.of-r.n,cur=mondayOf(todayKey());
  if(r.done&&r.n>=r.of) return 'All read. Well done.';
  if(r.rec&&st.k===cur) return 'You already finished '+(r.kind==='topic'?'a topic':cut(r.rec,40))+' this week. '+left+' left of this one, no rush.';
  if(r.done) return 'This week is finished.';
  if(st.k>cur) return 'Ready for next week.';
  if(st.k<cur) return left+' left. You can still finish '+(left===1?'it':'them')+' here.';
  return left+' left.';
}
const say=g=>rangeLabel(g,g);
const agoLabel=k=>{const n=Math.round((parseKey(todayKey())-parseKey(k))/86400000);return n<=0?'Today':n===1?'Yesterday':n<7?WEEKDAYS[(parseKey(k).getDay()+6)%7]:fmtShort(parseKey(k));};
/* everything the reading stop shows that is not already in the panel's signature */
function readSig(st){
  const p=myPlace();
  return [p.last,p.day,S.bible.stop,S.bible.start,S.bible.startAt,S.bible.reread,(st.read.chs||[]).map(g=>chRead(g,st.k)+dayRead(g)),S.startOpen,S.startPick,S.stopOpen,S.thoughtOpen,S.carried,
    window.DSL.settings.carryNo,leftovers(nextWeekKey(st.k,-1)),pathText(nextWeekKey(st.k)),S.bibleSeen,S.weeksSeen,dayKnown(p.day),notesFrom(lastReading()).map(x=>x.text),!!nz(((eff()[p.day]||{}).bible||{}).thought)];
}
const weeksReady=()=>{if(S.weeksSeen) return true;setStatus('Still loading your entries. Try again in a moment.');return false;};
/* changes a few boxes of any week without opening it; everything else in it is left alone */
function setWeek(k,patch){
  placeMemo={};
  if(WK.id===k&&WK.draft){Object.assign(WK.draft,patch);WK.touch();WK.commit();WK.paint(false);return;}
  const pend=pending.get('weeks/'+k),full=normWeek(clone((pend&&pend.payload)||WK.map[k]||null),k);
  Object.assign(full,patch);full.updatedAt=Date.now();WK.map[k]=full;
  enqueue('weeks',k,clone(full),Object.assign({start:k,updatedAt:full.updatedAt},patch));
}
/* planned for that week and not read yet; nothing once you have chosen a new place to start */
function leftovers(k){
  if(readPath()==='topics') return [];
  if(readPath()==='whole'&&S.bible.startAt&&startWeek()>k) return [];
  return refList(pathText(k)).filter(g=>!chRead(g,k));
}
/* Takes a week's unread chapters along to the next one. Words in the plan that are not chapters stay. */
function carryOver(from,to){
  if(!weeksReady()||!bibleReady()) return;
  const left=leftovers(from),w=weekDoc(to)||{};
  if(!left.length) return;
  if(readPath()==='workbook') setWeek(to,{carry:listLabel(refList(w.carry).concat(left))});
  else{
    /* kept in a box of their own, so a plan typed for that week, here or on another device, is never rewritten */
    const was=refList(w.carryW),patch={carryW:seqLabel(was.concat(left.filter(g=>!was.includes(g))))};
    /* without a connection a plan typed elsewhere may not have arrived yet, so only the box is filled */
    if(!nz(w.myReading)&&(S.mode==='local'||(navigator.onLine&&loadedCollections.has('weeks')))){
      const sug=suggestReading(to,{lead:left}),rest=sug?sug.chs.filter(g=>!left.includes(g)):[];
      if(rest.length) patch.myReading=seqLabel(rest);
    }
    setWeek(to,patch);
  }
  S.carried=from;
  renderToday();renderPath();
}
/* A week's own plan, with anything carried over in front. Typed words and verses stay as they are. */
const plainList=t=>{const gs=refList(t);return gs.length>0&&nz(t)===seqLabel(gs);};
function joinPlan(a,b){
  a=nz(a);b=nz(b);
  if(!a||!b) return a||b;
  const x=refList(a),y=refList(b);
  return plainList(a)&&plainList(b)?seqLabel(x.concat(y.filter(g=>!x.includes(g)))):a+'; '+b;
}
const myPlan=w=>joinPlan(w&&w.carryW,w&&w.myReading);
/* the plan for a week once it starts somewhere else: what was read in it, typed words, then the new chapters */
function restarted(wk,g,again,sug){
  const keep=x=>chRead(x,wk)&&!(again&&x>=g),out=[],words=[];
  myPlan(weekDoc(wk)).split(';').map(nz).filter(Boolean).forEach(t=>{const all=refList(t),mine=all.filter(keep);
    if(!all.length) words.push(t);else if(mine.length) out.push(mine.length===all.length?t:seqLabel(mine));});
  const have=new Set(refList(out.join('; '))),next=sug?seqLabel(sug.chs.filter(x=>!have.has(x))):'';
  return [joinPlan(out.every(plainList)?seqLabel(refList(out.join('; '))):out.join('; '),next)].concat(words).filter(Boolean).join('; ');
}
/* Starting somewhere else plans this week from there. What you already read this week stays in it. */
function startHere(pick,wk){
  if(!weeksReady()||!bibleReady()) return;
  const now=Date.now(),text=restarted(wk,pick.g,pick.again,suggestReading(wk,{from:pick.g,again:!!pick.again}));
  const patch={start:pick.g,startAt:now,startWeek:wk,reread:!!pick.again,path:'whole'};
  if(S.bible.stop&&S.bible.stop.g!==pick.g){S.bible.stop=null;patch.stop={g:-1,v:0,at:now};}
  Object.assign(S.bible,{start:pick.g,startAt:now,startWeek:wk,reread:!!pick.again,path:'whole'});
  saveBible(patch);
  setWeek(wk,{myReading:text,carryW:''});
  S.startOpen=false;S.startPick=null;
  renderToday();renderPath(true);
}
function startOptions(){
  const here=myPlace(),from=S.bible.start!=null&&S.bible.startAt>here.ts?S.bible.start:here.last+1,next=ahead(from>=TOTAL_CH?0:from)[0],mt=CH_START[NT_START],o=[];
  const old=here.day&&Date.now()-here.ts>12*86400000?', on '+fmtShort(parseKey(here.day)):'';
  if(S.bible.stop) o.push({id:'on',g:S.bible.stop.g,name:'Continue where I left off',why:'Suggested: you stopped at '+say(S.bible.stop.g)+':'+S.bible.stop.v+'.'});
  else if(here.last>=0&&next!=null) o.push({id:'on',g:next,name:'Continue where I left off',why:'Suggested: you stopped after '+say(here.last)+old+', so next is '+say(next)+'.'});
  o.push({id:'gen',g:0,name:'Genesis 1',why:(o.length?'':'Suggested: ')+(isRead(0)?(o.length?'Read':'read')+' it again from the very beginning.':(o.length?'Read':'read')+' from the very beginning.')},
    {id:'mat',g:mt,name:'Matthew 1',why:isRead(mt)?'Read again about Jesus’ life and ministry.':'Begin with Jesus’ life and ministry.'},{id:'own',name:'Choose my own',why:'Pick any book and chapter.'});
  return o;
}
function startView(wk,kids,first){
  const opts=startOptions(),pick=S.startPick||(S.startPick={id:opts[0].id,bi:0,ch:1,again:null}),o=opts.find(x=>x.id===pick.id)||opts[0];
  const own=o.id==='own',g=own?gIndex(pick.bi,pick.ch):o.g,redraw=()=>renderPath(true);
  /* a place already read is there to be read again; read chapters further on are skipped */
  const readAhead=o.id!=='on'&&ahead(g,true).slice(0,TOTAL_CH-g).some(isRead),again=o.id==='on'?!!S.bible.reread:readAhead&&(pick.again==null?isRead(g):pick.again);
  kids.push(el('p',{class:'wkkick',text:'Bible reading'}),el('h2',{class:'wktitle',text:'Where would you like to start?'}),
    el('div',{class:'stlist',role:'group','aria-label':'Where to start'},opts.map(x=>el('button',{type:'button',class:'stopt','aria-pressed':String(x===o),onclick:()=>{pick.id=x.id;pick.again=null;redraw();}},el('b',{text:x.name}),el('span',{text:x.why})))));
  if(own){
    const sel=(id,label,list,val,set)=>{const i=el('select',{id:id},list.map(x=>el('option',{value:String(x[0]),text:x[1]})));i.value=String(val);i.addEventListener('change',()=>{set(Number(i.value));pick.again=null;redraw();const n=$(id);if(n) n.focus();});return labeled(label,i);};
    kids.push(el('div',{class:'strow'},sel('st-book','Book',BOOKS.map((b,i)=>[i,b[0]]),pick.bi,v=>{pick.bi=v;pick.ch=1;}),sel('st-ch','Chapter',Array.from({length:BOOKS[pick.bi][1]},(_,i)=>[i+1,String(i+1)]),pick.ch,v=>{pick.ch=v;})));
  }
  if(readAhead){
    const cb=el('input',{type:'checkbox',id:'st-skip'});cb.checked=!again;cb.addEventListener('change',()=>{pick.again=!cb.checked;redraw();const n=$('st-skip');if(n) n.focus();});
    kids.push(el('div',{class:'checkrow'},cb,el('label',{for:'st-skip',text:'Skip chapters I have already read'})));
  }
  const sug=suggestReading(wk,{from:g,again:again});
  if(sug) kids.push(el('p',{class:'wkhint stnew'},wk>mondayOf(todayKey())?'That week becomes ':'This week becomes ',el('b',{text:restarted(wk,g,again,sug)}),'.'));
  kids.push(el('button',{type:'button',class:'btn wkopen',onclick:()=>startHere({g:g,again:again},wk)},'Start here'),
    first?null:el('button',{type:'button',class:'link wknote',onclick:()=>{S.startOpen=false;S.startPick=null;redraw();}},'Keep things as they are'),
    el('p',{class:'hint',text:'Changing this never erases what you have already read.'}));
}
const SHORT={Judges:'Judg',Jude:'Jude',Ruth:'Ruth',Ezra:'Ezra',Joel:'Joel','Song of Solomon':'Song',Mark:'Mark',Luke:'Luke',John:'John',Acts:'Acts',Philippians:'Phil',Philemon:'Phlm','1 Thessalonians':'1 Th','2 Thessalonians':'2 Th'};
/* keeps 4-6 on one line in a narrow tile */
const noSplit=t=>t.split(' ').flatMap((x,n)=>[n?' ':'',/-/.test(x)?el('span',{class:'nobr',text:x}):x]);
const shortBook=b=>SHORT[b]||b.replace(/^(\d )?(\w{3}).*/,'$1$2');
const seqShort=gs=>seqLabel(gs).split('; ').map(t=>{const m=t.match(/^(.*) ([\d-]+)$/);return m?shortBook(m[1])+' '+m[2]:t;}).join('; ');
/* The rest of the week, one small tile a day. Nothing is ever late; what is left is simply shared out. */
function dayTiles(chs,wk,text){
  const t=todayKey(),books=new Set(chs.map(g=>gPos(g).bi)).size>1,days=planDays(wk,text).filter(d=>d.k>=t&&d.chs.length);
  if(!days.length) return null;
  return el('div',{class:'wktiles',role:'list','aria-label':'Day by day'},days.map(d=>el('div',{class:'wktile'+(d.k===t?' now':''),role:'listitem'},
    el('span',{text:d.k===t?'Today':WEEKDAYS[(parseKey(d.k).getDay()+6)%7].slice(0,3)}),
    el('b',{'aria-label':d.label},noSplit(books?seqShort(d.chs):d.label.replace(/^.*? (?=\d+(-\d+)?(;|$))/,'').replace(/; .*? (?=\d+(-\d+)?(;|$))/g,', '))))));
}
function readStop(st,kids,head){
  const r=st.read,cur=mondayOf(todayKey()),path=readPath(),here=myPlace();
  /* nothing is suggested, or changed, until the saved reading is here */
  if(!S.bibleSeen||!S.weeksSeen){head('Bible reading',navigator.onLine===false?'Your reading will show here once you are connected.':'Loading your reading…');planFold(kids);return;}
  /* the whole Bible: choose a place first, or when asked to */
  const never=path==='whole'&&!S.bible.startAt&&r.kind==='days'&&!r.typed&&st.k===cur&&!hadPlans();
  if(path==='whole'&&st.k>=cur&&(S.startOpen||never)){startView(st.k,kids,never);if(never){kids.push(lastCard('week'));planFold(kids);}return;}
  const from=t=>t?el('p',{class:'wkfrom',text:t}):null;
  if(r.kind==='topic'){
    if(r.ti){
      const i=topicNext(r.ti),on=Object.keys(r.ti.on).sort((a,b)=>r.ti.on[a]<r.ti.on[b]?-1:r.ti.on[a]>r.ti.on[b]?1:a-b),lastOn=on[on.length-1];
      head(i<0?'You finished this topic':(on.length?'Pick up at ':'Begin with ')+r.ti.t.days[i][0],i<0?'Pick another one when you are ready.':null);
      kids.splice(1,0,from(r.ti.t.label+(lastOn!=null&&i>=0?' · you left off after '+r.ti.t.days[lastOn][0]:'')));
      /* the readings left, one line each, shared out over the rest of the week */
      const left=r.ti.t.days.map((d,n)=>n).filter(n=>!r.ti.done.has(n)),when={},di=dayIndex(),did=Object.values(r.ti.on).includes(todayKey())?1:0,D=7-di-did;
      let rest=left.slice();
      for(let d=0;d<D&&rest.length;d++){const n=Math.ceil(rest.length/(D-d));rest.slice(0,n).forEach(x=>{when[x]=d+did===0?'Today':WEEKDAYS[di+did+d];});rest=rest.slice(n);}
      kids.push(el('div',{class:'todaych topiccard'},r.ti.t.days.map((d,n)=>topicRow(r.ti,n,'tp-',todayKey(),when[n]))));
      kids.push(lastCard('week'));
      kids.push(el('a',{class:'link wknote',href:'https://www.jw.org/en/search/?q='+encodeURIComponent(r.ti.t.q),target:'_blank',rel:'noopener'},'Read more on this topic at jw.org'));
    }else{
      head('Bible reading',st.k>cur?'You are reading by topic. Next week carries on from where you are.':"What's on your mind? Pick a topic. Each one is five days of short readings.");
      if(st.k<=cur) kids.push(topicGrid());
    }
  }else if(r.kind==='ch'){
    const open=r.chs.filter(g=>!chRead(g,st.k)),now=st.k===cur,stop=S.bible.stop&&open.includes(S.bible.stop.g)?S.bible.stop:null,next=stop?stop.g:open[0];
    const books=new Set(r.chs.map(g=>gPos(g).bi)).size>1;
    if(now&&open.length){
      head(stop?'Pick up in '+say(next)+' at verse '+stop.v:(here.last<0&&open.length===r.chs.length?'Begin at ':'Pick up at ')+say(next),r.rec?paceTip(st):null);
      kids.splice(1,0,from(stop?'You stopped partway through '+say(stop.g):here.last>=0?'You left off after '+say(here.last):path==='workbook'?'This week: '+r.text:'A fresh start'));
    }else head(now?r.text+' is finished':r.text,now?'Well done. Enjoy thinking it over.':paceTip(st));
    kids.push(el('div',{class:'wkchs',role:'group','aria-label':'Chapters. Tap one when you have read it.'},r.chs.map(g=>{const p=gPos(g),on=chRead(g,st.k);
      return el('button',{type:'button',class:'wkch'+(books?' named':''),'aria-pressed':String(on),'aria-label':BOOKS[p.bi][0]+' '+p.ch,onclick:()=>tickChapter(g,!chRead(g,st.k))},
        books?el('small',{text:shortBook(BOOKS[p.bi][0])}):null,String(p.ch));})));
    if(now&&open.length) kids.push(dayTiles(r.chs,st.k,r.text));
    const at=next==null?r.chs[0]:next;
    kids.push(el('a',{class:'btn wkopen',href:chapterHref(at,stop?stop.v:1)},'Open '+say(at)+' in JW Library'));
    if(now) kids.push(lastCard('week'));
    kids.push(carryCard(st,open));
    const change=path==='whole'&&st.k>=cur?el('button',{type:'button',class:'link',onclick:openStart},'Change start'):null,mid=now&&open.length?stopForm(open,stop):null;
    if(S.stopOpen&&mid) kids.push(mid,change?el('div',{class:'wklinks'},change):null);
    else if(mid||change) kids.push(el('div',{class:'wklinks'},mid,change));
  }else{
    const lead=st.k===cur&&!r.typed?leftovers(nextWeekKey(cur,-1)):[],sug=path==='whole'&&st.k>=cur?suggestReading(st.k,{lead:lead}):null,other=lead.length&&sug?suggestReading(st.k,{from:freshAfter(lead)}):null;
    const use=x=>()=>{if(!WK.draft||!weeksReady()) return;WK.draft.myReading=x.text;WK.touch();WK.paint(false);renderToday();};
    head(sug&&!r.typed?'Pick up at '+say(sug.chs[0]):'Bible reading',r.typed?'Write it like "Genesis 12-17" and each chapter gets its own button.':st.k<cur?'You read on '+r.n+(r.n===1?' day':' days')+' this week.':path==='workbook'?"Type this week's Meeting Workbook reading below."
      :path==='whole'&&!sug?'You have read every chapter of the Bible. Start again whenever you like.':null);
    if(sug&&!r.typed){
      if(here.last>=0) kids.splice(1,0,from('You left off after '+say(here.last)));
      kids.push(el('div',{class:'suggest'},el('p',{class:'cap',text:st.k===cur?'For this week':'For that week'}),el('p',{class:'sugtext',text:sug.text}),
        el('p',{class:'hint',text:(lead.length?'Brings along '+seqLabel(lead)+' from last week. ':'')+(sug.clean&&sug.next?'Stops at a natural break, so the week after starts fresh with '+sug.next+'.':'About '+Math.round(sug.pace)+' chapters a week, your usual pace.')}),
        el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:use(sug)},'Use this'),other&&other.text!==sug.text?el('button',{type:'button',class:'btn ghost',onclick:use(other)},'Go on to '+other.text):null)));
      if(st.k===cur) kids.push(lastCard('week'));
      kids.push(el('button',{type:'button',class:'link wknote',onclick:openStart},'Change start'));
    }else if(path==='whole'&&st.k>=cur) kids.push(r.typed?el('button',{type:'button',class:'link wknote',onclick:openStart},'Change start'):el('button',{type:'button',class:'btn ghost',onclick:openStart},'Choose where to start'));
    if(r.n&&st.k===cur) kids.push(el('p',{class:'wkhint',text:'You have read on '+r.n+(r.n===1?' day':' days')+' so far. Five days counts as a full week too.'}));
    if(st.k>=cur&&path==='workbook') S.planOpen=true;
  }
  planFold(kids);
}
const freshAfter=lead=>{const g=Math.max(...lead)+1;return g>=TOTAL_CH?0:g;};
function openStart(){S.startOpen=true;S.startPick=null;renderPath(true);const t=$('wkPanel').querySelector('.wktitle');if(t){t.tabIndex=-1;t.focus({preventScroll:true});}$('wkPanel').scrollIntoView({block:'nearest'});}
function planFold(kids){
  const fold=el('details',{class:'wkplan',id:'planFold',open:!!S.planOpen},el('summary',{text:'My reading plan'}),el('div',{class:'foldbody'},planTools()));
  fold.addEventListener('toggle',()=>{S.planOpen=fold.open;});
  kids.push(fold);
}
/* At the end of a week, or after it, unread chapters can move along. Nothing moves by itself. */
function carryCard(st,open){
  const cur=mondayOf(todayKey()),next=nextWeekKey(st.k),prev=nextWeekKey(st.k,-1),quiet=window.DSL.settings.carryNo;
  const card=(text,btns)=>el('div',{class:'wkcarry'},el('p',{text:text}),el('div',{class:'wklinks'},btns)),link=(t,f)=>el('button',{type:'button',class:'link',onclick:f},t);
  const went=(k,to)=>refList(pathText(to)).length>0&&leftovers(k).every(g=>refList(pathText(to)).includes(g));
  if(open.length&&((st.k===cur&&dayIndex()===6)||(st.k===nextWeekKey(cur,-1)))){
    const to=next,name=st.k===cur?'next week':'this week';
    if(went(st.k,to)) return card(seqLabel(open)+(open.length===1?' is':' are')+' in '+name+'’s reading now.',[link('Open '+name,()=>openStop('read',to))]);
    return card('Want to take '+seqLabel(open)+' with you to '+name+'?',[link('Carry over',()=>carryOver(st.k,to))]);
  }
  /* this week was planned ahead, and something from last week is still unread */
  if(st.k===cur&&quiet!==cur){
    const left=leftovers(prev).filter(g=>!refList(pathText(cur)).includes(g));
    if(left.length) return card('Want to add '+seqLabel(left)+' from last week?',[link('Add to this week',()=>carryOver(prev,cur)),link('No thanks',()=>{window.DSL.saveSettings({carryNo:cur});renderPath(true);})]);
  }
  return null;
}
/* "Stopped mid-chapter?": an optional verse, cleared when that chapter is marked read */
function stopForm(open,stop){
  const close=()=>{S.stopOpen=false;renderPath(true);};
  if(!S.stopOpen) return el('button',{type:'button',class:'link',onclick:()=>{S.stopOpen=true;renderPath(true);const v=$('sm-v');if(v) v.focus();}},stop?'Change or clear the verse':'+ Stopped mid-chapter?');
  const sel=el('select',{id:'sm-ch'},open.map(g=>el('option',{value:String(g),text:say(g)}))),v=el('input',{type:'text',id:'sm-v',inputmode:'numeric',autocomplete:'off',placeholder:'12'}),msg=el('p',{class:'hint',role:'status'});
  sel.value=String(stop?stop.g:open[0]);v.value=stop?String(stop.v):'';
  const save=()=>{
    const n=Number(v.value.trim());
    if(!Number.isInteger(n)||n<1||n>176){msg.textContent='Type just the verse number, like 12.';v.focus();return;}
    if(!bibleReady()) return;
    S.bible.stop={g:Number(sel.value),v:n,at:Date.now()};saveBible({stop:clone(S.bible.stop)});close();
  };
  v.addEventListener('keydown',e=>{if(e.key==='Enter') save();});
  return el('div',{class:'wkcarry'},el('div',{class:'strow'},labeled('Chapter',sel),labeled('Verse',v)),msg,el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:save},'Save my place'),
    stop?el('button',{type:'button',class:'btn ghost',onclick:()=>{if(!bibleReady()) return;S.bible.stop=null;saveBible({stop:{g:-1,v:0,at:Date.now()}});close();}},'Clear'):el('button',{type:'button',class:'btn ghost',onclick:close},'Cancel')));
}

/* ---------- last time ---------- */
/* the reading done most recently on this path: {day, label, chs} */
function lastReading(){
  if(readPath()==='topics'){
    const ti=topicInfo(),on=ti?Object.keys(ti.on):[];
    if(!on.length) return null;
    const day=on.map(i=>ti.on[i]).sort().pop();
    return {day:day,label:on.filter(i=>ti.on[i]===day).map(i=>ti.t.days[i][0]).join('; '),chs:[]};
  }
  const p=myPlace();
  return p.last<0?null:{day:p.day,label:seqLabel(p.chs),chs:p.chs};
}
/* what you wrote about it: that day's notes, else the newest day that names the last chapter */
function notesFrom(r){
  if(!r) return [];
  const m=eff(),last=r.chs[r.chs.length-1],out=[];
  const from=k=>{const b=m[k]&&m[k].bible;if(!b) return;
    [['gems','My gem'],['keepLine','A line I kept'],['line','In one sentence'],['note','My note'],['summary','What happened'],['principle','The principle'],['people','Who I can learn from'],['apply','Something I’ll do'],['reasons','The reasons'],['fulfil','How it is fulfilled'],['verseWhy','A verse to remember']]
      .forEach(x=>{if(nz(b[x[0]])) out.push({cap:x[1],text:nz(b[x[0]]),src:{coll:'days',id:k,habit:'bible'}});});};
  if(r.day) from(r.day);
  if(!out.length&&last!=null){const k=Object.keys(m).filter(k=>k!==r.day&&m[k].bible&&refList(m[k].bible.ref).includes(last)).sort().reverse().find(k=>{from(k);return out.length;});}
  return out;
}
const recapOf=g=>{const p=gPos(g),R=(window.BIBLE_RECAPS||{})[BOOKS[p.bi][0]];return (R&&R.chapters[p.ch-1])||'';};
/* A short recap, ready to read without a tap, with what you wrote and room for another thought.
   where is 'week' or 'today', so the two places can keep their own box. */
function lastCard(where){
  const r=lastReading();
  if(!r) return null;
  const notes=notesFrom(r),shown=r.chs.slice(-3),recaps=shown.map(g=>[g,recapOf(g)]).filter(x=>x[1]),day=r.day&&eff()[r.day],thought=day?nz(day.bible.thought):'';
  const kids=[el('p',{class:'wkkick'},'Last time: '+r.label,r.day?el('span',{class:'ltday',text:agoLabel(r.day)}):null)];
  recaps.forEach(x=>kids.push(el('p',{class:'ltrecap'},shown.length>1?el('b',{text:say(x[0])+'. '}):null,x[1])));
  /* with a recap, one gem is enough; without one, your own notes are the recap */
  notes.slice(0,recaps.length?1:3).forEach(n=>kids.push(el('p',{class:'ltnote'},el('button',{type:'button',class:'link',onclick:()=>openTarget(n.src)},n.cap),el('span',{text:gemText(n.text)}))));
  if(!recaps.length&&!notes.length&&!thought) kids.push(el('p',{class:'hint',text:'No notes from that reading yet. What do you remember about it?'}));
  const id='lt-'+where,open=S.thoughtOpen===r.day&&!!r.day;
  if(r.day&&dayKnown(r.day)){
    if(open||thought){
      const t=el('textarea',{id:id,rows:2,placeholder:'My thoughts on this reading','data-thought':r.day});
      t.value=S.thought&&S.thought.k===r.day?S.thought.text:thought;
      t.addEventListener('input',()=>{clearTimeout(S.thought&&S.thought.timer);S.thought={k:r.day,text:t.value,timer:setTimeout(commitThought,700)};setStatus('Saving...');autoGrow(t);});
      t.addEventListener('blur',commitThought);
      kids.push(el('div',{class:'field'},el('label',{for:id,text:'My thoughts'}),t));
    }else kids.push(el('button',{type:'button',class:'link wknote',onclick:()=>{S.thoughtOpen=r.day;if(where==='week') renderPath(true);else renderLastTime(true);const t=$(id);if(t) t.focus();}},'+ Add a thought'));
  }
  const g=r.chs[r.chs.length-1];
  if(g!=null){
    const p=gPos(g),whole=(S.bible.read[String(p.bi)]||[]).length===BOOKS[p.bi][1];
    if(whole&&p.ch===BOOKS[p.bi][1]) kids.push(el('p',{class:'ltdone',text:'That was the end of '+BOOKS[p.bi][0]+'. You have read the whole book.'}));
    /* the thread of the story, for when it has been a while */
    const s0=sectionStartCh(p.bi,p.ch),story=[];
    for(let c=s0;c<=p.ch;c++){const x=gIndex(p.bi,c);if(isRead(x)&&recapOf(x)) story.push(x);}
    if(story.length>recaps.length) kids.push(el('details',{class:'dtfull ltstory'},el('summary',{text:'The story so far, from '+BOOKS[p.bi][0]+' '+s0}),
      story.map(x=>el('p',{class:'ltrecap'},el('b',{text:say(x)+'. '}),recapOf(x))),
      el('p',{class:'hint'},'Written for this app, checked against: ',window.BIBLE_RECAPS[BOOKS[p.bi][0]].sources.map((x,i)=>[i?' · ':'',el('a',{href:x[1],target:'_blank',rel:'noopener noreferrer',text:x[0]})]).flat())));
  }
  return el('section',{class:'wkgem ltcard','aria-label':'Last time'},kids);
}
function commitThought(){
  const t=S.thought;
  if(!t) return;
  clearTimeout(t.timer);S.thought=null;
  if(((eff()[t.k]||{}).bible||{}).thought===t.text){updateSyncStatus();return;}
  if(!setDay(t.k,'bible',{thought:t.text})) S.thought=t;
}
/* on Today the card shows until today's reading is done */
function renderLastTime(force){
  const box=$('lastTime');
  if(!box) return;
  const t=todayKey(),r=lastReading(),show=!!r&&draft.date===t&&(r.day<t||S.thought&&S.thought.k===r.day)&&!(draft.bible.done&&r.day===t);
  const sig=show?JSON.stringify([r,notesFrom(r).map(x=>x.text),!!nz(((eff()[r.day]||{}).bible||{}).thought),S.thoughtOpen,dayKnown(r.day),t]):'';
  const i=box.querySelector('textarea');
  if(box.dataset.sig===sig&&!force){if(i&&!S.thought) setBox(i,String(((eff()[r.day]||{}).bible||{}).thought||''));return;}
  if(i&&i===document.activeElement&&!force) return;
  box.dataset.sig=sig;
  const card=show?lastCard('today'):null;
  fill(box,card);
  if(!card) return;
  /* a few lines are enough here; the rest opens in place, and stays open while a thought is written */
  const long=Array.from(card.children).filter(x=>!x.classList.contains('wkkick')),keep=long.filter(x=>x.classList.contains('ltrecap')).pop()||long[0];
  if(!keep||S.lastOpen||i||nz(((eff()[r.day]||{}).bible||{}).thought)||S.thoughtOpen===r.day) return;
  keep.classList.add('keep');card.classList.add('short');
  card.append(el('button',{type:'button',class:'notelink ltmore',onclick:()=>{S.lastOpen=true;card.classList.remove('short');card.querySelector('.ltmore').remove();const h=card.querySelector('.wkkick');h.tabIndex=-1;h.focus({preventScroll:true});}},'Read the rest'));
}
function lookStop(st,kids,head){
  const open=LOOK.findIndex(p=>!nz(WK.draft[p]));
  if(S.lookQ==null||S.lookWeek!==st.k){S.lookQ=open<0?0:open;S.lookWeek=st.k;}
  const i=S.lookQ,f=PATH_FIELDS.find(x=>x.prop===LOOK[i]);
  const go=n=>()=>{S.lookQ=n;renderPath(true);const t=$('wkp-'+LOOK[n]);if(t) t.focus({preventScroll:true});};
  head(f.label);
  const box=pathField(Object.assign({},f,{bare:true}),5);
  kids.push(box,el('div',{class:'wkstep'},el('span',{class:'wkhint',text:'Question '+(i+1)+' of 3'}),
    i?el('button',{type:'button',class:'btn ghost',onclick:go(i-1)},'Back'):null,
    i<2?el('button',{type:'button',class:'btn',onclick:go(i+1)},'Next question'):el('button',{type:'button',class:'btn',onclick:()=>{S.stop=null;S.lookQ=null;WK.commit();openGarden();}},'Done')));
}

/* ---------- gems: short things you wrote, brought back ---------- */
function weekGems(k,m){
  m=m||eff();
  const out=[],w=weekDoc(k)||{},add=(text,where,src)=>{if(nz(text)) out.push({text:nz(text),where:where,src:src});};
  weekDays(k).forEach((d,i)=>{const x=m[d];if(!x) return;
    add(x.bible.gems,WEEKDAYS[i]+(nz(x.bible.ref)?', '+nz(x.bible.ref):', Bible reading'),{coll:'days',id:d,habit:'bible'});
    add(x.text.line||x.text.principle||x.text.note,WEEKDAYS[i]+', daily text',{coll:'days',id:d,habit:'text'});
    add(x.bible.line||x.bible.note,WEEKDAYS[i]+(nz(x.bible.ref)?', '+nz(x.bible.ref):', Bible reading'),{coll:'days',id:d,habit:'bible'});
    add(x.bible.thought,WEEKDAYS[i]+(nz(x.bible.ref)?', '+nz(x.bible.ref):', Bible reading'),{coll:'days',id:d,habit:'bible'});
    add(x.study.note,WEEKDAYS[i]+', personal study',{coll:'days',id:d,habit:'study'});});
  [['mwGem','Midweek meeting'],['mwNote','Midweek meeting'],['lacNote','Midweek meeting'],['weNote','Weekend meeting'],['wtTake','Weekend meeting'],['famTake','Family Worship'],['jehovah','About Jehovah']].forEach(x=>add(w[x[0]],x[1],{coll:'weeks',id:k,prop:x[0]}));
  return out;
}
const gemText=t=>{const s=readableSnippet(t).trim();return s.length>260?s.slice(0,257).replace(/\s+\S*$/,'')+'…':s;};
/* one cream card: a gem from the week, then what last week's look back asked you to carry on with */
function weekCard(st){
  const cur=mondayOf(todayKey()),list=weekGems(st.k).filter(g=>S.stop!=='read'||g.src.habit!=='bible').map(g=>({cap:'A gem from your week',text:g.text,where:g.where,src:g.src}));
  if(st.k===cur){
    const pk=nextWeekKey(st.k,-1),prev=weekDoc(pk)||{},src={coll:'weeks',id:pk};
    if(nz(prev.application)) list.push({cap:'Working on, from last week',text:prev.application,where:'Your look back',src:src,look:1});
    if(nz(prev.lookNext)) list.push({cap:'To look into, from last week',text:prev.lookNext,where:'Your look back',src:src,look:2,ask:true});
    /* before anything is written this week, bring one back from a while ago */
    if(!list.length) for(let n=1;n<=26&&!list.length;n++){const k=nextWeekKey(st.k,-n),g=weekGems(k);if(g.length){const x=g[dayNumber()%g.length];list.push({cap:'A gem from '+(n===1?'last week':n+' weeks ago'),text:x.text,where:x.where,src:x.src});}}
  }
  if(!list.length) return null;
  const at=(S.gemAt||0)%list.length,g=list[at];
  const open=()=>{if(g.look){openStop('look',g.src.id);S.lookQ=g.look;S.lookWeek=g.src.id;renderPath(true);}else openTarget(g.src);};
  const asked=g.ask&&activeItems(COLL.questions).some(q=>q.text===nz(g.text));
  return el('section',{class:'wkgem','aria-label':g.cap},el('p',{class:'wkkick',text:g.cap}),el('p',{class:'wkgemtext',text:gemText(g.text)}),
    el('div',{class:'wklinks'},el('button',{type:'button',class:'link',onclick:open},'From '+g.where),
      g.ask?(asked?el('span',{class:'hint',text:'In your Questions'}):el('button',{type:'button',class:'link',onclick:()=>{createItem('questions',{text:nz(g.text),fromDate:todayKey(),links:[g.src]});$('wkPanel').dataset.sig='';renderPath(true);}},'Add to my Questions')):null,
      list.length>1?el('button',{type:'button',class:'link',onclick:()=>{S.gemAt=at+1;renderPath(true);}},'Another ('+(at+1)+' of '+list.length+')'):null));
}
const dayNumber=()=>Math.floor(parseKey(todayKey()).getTime()/86400000);

/* ---------- choosing days ---------- */
function daysPicker(){
  const box=el('div',{class:'wkpick'});
  const draw=()=>fill(box,DAY_STOPS.map(k=>el('div',{class:'field'},el('p',{class:'boxlabel',text:STOP_TITLE[k]}),
    el('div',{class:'daypills',role:'group','aria-label':STOP_TITLE[k]+' day'},[['','Any']].concat(WEEKDAYS.map((d,i)=>[i,d.slice(0,2)])).map(o=>
      el('button',{type:'button','aria-label':o[0]===''?'Any day':WEEKDAYS[o[0]],'aria-pressed':String((dayFor(k)==null?'':dayFor(k))===o[0]),
        onclick:()=>{saveGarden({['day_'+k]:o[0]});keepFocus(box,draw);renderPath();}},o[1]))))));
  draw();
  return box;
}
function openDays(){
  const dialog=el('dialog',{class:'search-dialog days-dialog','aria-label':'My days'});
  dialog.append(el('div',{class:'bar'},el('h2',{text:'My days'}),el('button',{type:'button',class:'btn',onclick:()=>dialog.close()},'Done')),
    el('p',{class:'hint',text:'The path follows these days. You can change them any time in Settings.'}),daysPicker());
  dialog.addEventListener('close',()=>{dialog.remove();renderPath();renderMeet();});
  document.body.append(dialog);dialog.showModal();
}

/* ---------- my garden ----------
   Weeks in flower come from goodWeeks(); four of them, in a row or not, grow a tree named for the
   reading of those weeks. Nothing is ever taken away. What joins the garden over time points to
   scriptures about the Paradise Jehovah promises. */
const FOUND=[
  [1,'bees','Bees','The first guests, for your first week in flower.',''],
  [2,'lilies','Lilies of the field','Jesus used them to teach trust in Jehovah.','Matthew 6:28, 29'],
  [4,'birds','Birds','They came for your first tree.','Psalm 104:12'],
  [7,'vines','A vineyard','The prophet Isaiah wrote about planting vineyards and enjoying them.','Isaiah 65:21'],
  [10,'home','A home','Houses built, and lived in by those who built them.','Isaiah 65:21'],
  [14,'lamb','A lamb','Peace among the animals begins here.','Isaiah 65:25'],
  [18,'wolf','A wolf, resting by the lamb','Look how close they are.','Isaiah 65:25'],
  [22,'lion','A lion, eating straw','Nothing to be afraid of.','Isaiah 65:25'],
  [28,'deer','A deer','Isaiah wrote of the lame leaping like one.','Isaiah 35:6'],
  [36,'rainbow','A rainbow','The sign of a promise.','Genesis 9:13'],
  [48,'falls','A waterfall','Water where there used to be none.','Isaiah 35:6, 7']];
function weekRead(k,m){const v=S.garden['w_'+k];return v&&v!=='-'?v:v==='-'?'':weekState(k,m).read.text;}
function gardenTrees(good,m){
  const out=[];
  for(let i=0;i+4<=good.length;i+=4){
    const weeks=good.slice(i,i+4),n={};
    let top=-1;
    weeks.forEach(k=>{const t=weekRead(k,m);findRefs(t).map(r=>r.bi).concat(refChapters(t).map(g=>gPos(g).bi)).forEach(b=>{n[b]=(n[b]||0)+1;if(top<0||n[b]>n[top]) top=b;});});
    const last=parseKey(weeks[3]),when=last.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    /* Family Worship notes stay with their own butterflies */
    const gems=weeks.flatMap(k=>weekGems(k,m)).filter(g=>g.src.prop!=='famTake');
    out.push({n:i/4+1,weeks:weeks,book:top,name:(top<0?last.toLocaleDateString(undefined,{month:'long'}):BOOKS[top][0])+' tree',when:when,gems:gems,kind:SCENES.treeKind(top),fruit:Math.min(7,gems.length)});
  }
  return out;
}
/* every week you had Family Worship, oldest first; each one is a butterfly that stays */
function famWeeks(){
  if(!FAM_ON()) return [];
  const cur=mondayOf(todayKey());
  return Object.keys(WK.map).concat(WK.draft&&!WK.map[WK.draft.start]?[WK.draft.start]:[]).filter(k=>k<=cur&&(weekDoc(k)||{}).family).sort();
}
function renderGarden(){
  const box=$('gardenView');
  if(!box||S.tab!=='week'||S.weekMode!=='garden') return;
  const m=eff(),good=goodWeeks(),trees=gardenTrees(good,m),cur=mondayOf(todayKey()),now=weekState(cur,m);
  const inFlower=good.includes(cur),part=good.length%4;
  const beds=good.slice(good.length-part).map(k=>({k:k,grow:1,hue:good.indexOf(k)}));
  /* this week's own bed fills in as the week goes */
  const bits=[Math.min(1,now.tx/5),now.p.read,(now.w.mwPrep||now.w.mwOff?.5:0)+(now.w.wtPrep||now.w.weOff?.5:0)];
  const grow=bits.reduce((a,b)=>a+b,0)/3;
  if(!inFlower) beds.push({k:cur,grow:Math.min(.95,grow),hue:good.length,now:true});
  while(beds.length<4) beds.push({grow:0});
  beds.length=4;
  const extras=FOUND.filter(f=>f[0]<=good.length);
  /* what is new since the last visit stays marked as new for this visit */
  if(S.gardenSeen==null||good.length<S.gardenSeen) S.gardenSeen=S.garden.seen||0;
  const news=extras.filter(f=>f[0]>S.gardenSeen).pop(),newTree=trees.length>Math.floor(S.gardenSeen/4);
  if(allLoaded()&&good.length>(S.garden.seen||0)) saveGarden({seen:good.length});
  const G=S.gsel||(S.gsel={type:'grow'});
  const flies=famWeeks();
  if(G.type==='tree'&&!trees[G.i]||G.type==='bed'&&!beds[G.i]||G.type==='fly'&&!flies[G.i]) S.gsel={type:'grow'};
  const sel=S.gsel,shown=trees.slice(-12).reverse();
  const model={trees:shown.map(t=>({n:t.n,kind:t.kind,fruit:t.fruit,on:sel.type==='tree'&&trees[sel.i]===t,fresh:newTree&&t===trees[trees.length-1]})),
    beds:beds.map((b,i)=>({grow:b.grow,hue:b.hue,on:sel.type==='bed'&&sel.i===i})),extras:extras.map(f=>f[1]),news:news?news[1]:'',woods:trees.length>12?8+(trees.length-12)*3:0,sapling:part+(inFlower?0:grow)*.9,
    flies:flies.map((k,i)=>({n:i,on:sel.type==='fly'&&sel.i===i,fresh:k===cur})).slice(-SCENES.FLIGHTS.length)};
  if(sel.type==='fly'&&!model.flies.some(f=>f.on)) model.flies[0]={n:sel.i,on:true};
  const sig=JSON.stringify([model,sel,S.fruit,good.length,bits,trees.map(t=>[t.name,t.gems.map(g=>g.text)]),sel.type==='fly'?[flies[sel.i],(weekDoc(flies[sel.i])||{}).famTake,(weekDoc(flies[sel.i])||{}).famTopic]:0]);
  if(box.dataset.sig===sig) return;
  box.dataset.sig=sig;
  const pick=x=>()=>{S.gsel=x;S.fruit=null;renderGarden();};
  const pos=(x,y)=>'left:'+(x/3.9).toFixed(1)+'%;top:'+(y/4.8).toFixed(1)+'%';
  keepFocus(box,()=>fill(box,
    el('div',{class:'wkscene gdscene'},
      el('div',{class:'wkstage'},el('div',{class:'wkart'},svg(SCENES.garden(model))),el('div',{class:'gdhot'},
        /* small trees at the back first, so a near tree wins where they overlap */
        shown.map((t,i)=>({t:t,i:i})).reverse().map(x=>{const s=SCENES.SPOTS[x.i];return el('button',{type:'button',class:'gdspot','data-k':'tree'+x.t.n,style:pos(s[0],s[1]-44*s[2])+';width:'+Math.max(44,96*s[2])+'px;height:'+Math.max(44,104*s[2])+'px',
          'aria-label':x.t.name+', '+x.t.when,'aria-pressed':String(sel.type==='tree'&&trees[sel.i]===x.t),onclick:pick({type:'tree',i:trees.indexOf(x.t)})});}),
        beds.map((b,i)=>{const at=SCENES.BEDS[i];return el('button',{type:'button',class:'gdspot bed','data-k':'bed'+i,style:pos(at[0],at[1]),'aria-pressed':String(sel.type==='bed'&&sel.i===i),
          'aria-label':'Flower bed '+(i+1)+(b.grow>=1?', in flower':b.now?', this week':', ready to plant'),onclick:pick({type:'bed',i:i})},el('span',{text:b.now?'This week':b.k?fmtShort(parseKey(b.k)):'Week '+(i+1)}));}))),
      el('div',{class:'wktop'},el('button',{type:'button',class:'wkpill',onclick:()=>{S.gsel=null;S.gardenSeen=null;setWeekMode('week');}},'← Week'),el('span',{class:'wkpill gdname','aria-hidden':'true',text:'My garden'}))),
    el('div',{class:'wkside'},el('section',{class:'wkpanel',id:'gdPanel'},gardenPanel({flies:flies,sel:sel,good:good,trees:trees,beds:beds,part:part,now:now,inFlower:inFlower,news:news,newTree:newTree,extras:extras,pick:pick,m:m})))));
}
function gardenPanel(g){
  const k=[],sel=g.sel,weeks=n=>n+(n===1?' week':' weeks');
  const ref=r=>{const x=findRefs(r)[0];return x?el('a',{class:'reflink',href:refHref(x)},r):null;};
  if(sel.type==='tree'){
    const t=g.trees[sel.i];
    k.push(el('p',{class:'wkkick',text:'Your trees'}),el('h2',{class:'wktitle',text:t.name}),
      el('p',{class:'wkhint',text:t.when+'. Four good weeks grew this.'}));
    if(S.fruit!=null&&t.gems.length){
      const x=t.gems[S.fruit%t.gems.length];
      k.push(el('section',{class:'wkgem'},el('p',{class:'wkkick',text:'A gem you wrote'}),el('p',{class:'wkgemtext',text:gemText(x.text)}),
        el('div',{class:'wklinks'},el('button',{type:'button',class:'link',onclick:()=>openTarget(x.src)},'From '+x.where),
          t.gems.length>1?el('button',{type:'button',class:'link',onclick:()=>{S.fruit++;renderGarden();}},'Pick another'):null)),
        el('button',{type:'button',class:'btn ghost',onclick:()=>{S.fruit=null;renderGarden();}},'Close'));
    }else if(t.gems.length) k.push(el('button',{type:'button',class:'btn sunny wide',onclick:()=>{S.fruit=Math.floor(Math.random()*t.gems.length);renderGarden();}},'Pick a fruit'));
    else k.push(el('p',{class:'wkhint',text:'No notes from those weeks. When you write a gem, it grows here as fruit.'}));
    if(g.trees.length>1) k.push(el('div',{class:'wkstep'},el('button',{type:'button',class:'btn ghost',disabled:sel.i===0,onclick:g.pick({type:'tree',i:sel.i-1})},'Older'),
      el('span',{class:'wkhint',text:'Tree '+(sel.i+1)+' of '+g.trees.length}),el('button',{type:'button',class:'btn ghost',disabled:sel.i===g.trees.length-1,onclick:g.pick({type:'tree',i:sel.i+1})},'Newer')));
    k.push(el('button',{type:'button',class:'link wknote',onclick:g.pick({type:'grow'})},'Back to what is growing'));
    return k;
  }
  if(sel.type==='fly'){
    const wk=g.flies[sel.i],w=weekDoc(wk)||{},note=nz(w.famTake)||nz(w.famTopic);
    k.push(el('p',{class:'wkkick',text:'Your butterflies'}),el('h2',{class:'wktitle',text:fmtShort(parseKey(wk))+' – '+fmtShort(addDays(parseKey(wk),6))}),
      el('p',{class:'wkhint',text:'You had Family Worship this week.'}));
    if(note) k.push(el('section',{class:'wkgem'},el('p',{class:'wkkick',text:nz(w.famTake)?'You wanted to remember':'What you studied'}),el('p',{class:'wkgemtext',text:gemText(note)}),
      el('div',{class:'wklinks'},el('button',{type:'button',class:'link',onclick:()=>openTarget({coll:'weeks',id:wk,prop:nz(w.famTake)?'famTake':'famTopic'})},'Open that week'))));
    if(g.flies.length>1) k.push(el('div',{class:'wkstep'},el('button',{type:'button',class:'btn ghost',disabled:sel.i===0,onclick:g.pick({type:'fly',i:sel.i-1})},'Older'),
      el('span',{class:'wkhint',text:(sel.i+1)+' of '+g.flies.length}),el('button',{type:'button',class:'btn ghost',disabled:sel.i===g.flies.length-1,onclick:g.pick({type:'fly',i:sel.i+1})},'Newer')));
    k.push(el('button',{type:'button',class:'link wknote',onclick:g.pick({type:'grow'})},'Back to what is growing'));
    return k;
  }
  const bed=sel.type==='bed'?g.beds[sel.i]:null;
  if(bed&&bed.k&&!bed.now){
    k.push(el('p',{class:'wkkick ok',text:'In flower'}),el('h2',{class:'wktitle',text:fmtShort(parseKey(bed.k))+' – '+fmtShort(addDays(parseKey(bed.k),6))}),
      el('p',{class:'wkhint',text:weekRead(bed.k,g.m)||'A good week of study.'}),
      el('button',{type:'button',class:'btn ghost',onclick:()=>{S.weekMode='week';S.stop=null;S.weekSel=bed.k;setTab('week');}},'Open that week'),
      el('button',{type:'button',class:'link wknote',onclick:g.pick({type:'grow'})},'Back to what is growing'));
    return k;
  }
  const r=g.now.read,need=4-g.part,bi=findRefs(r.text).map(x=>x.bi)[0],w=g.now.w;
  const name=bi==null?'next':BOOKS[bi][0];
  if(g.news||g.newTree) k.push(el('div',{class:'wkgem gdnew'},el('p',{class:'wkkick',text:'New in your garden'}),
    el('p',{class:'wkgemtext',text:g.newTree?'Your '+g.trees[g.trees.length-1].name+' has grown'+(g.news?', and there is something else to find: '+g.news[2].toLowerCase()+'.':'.'):g.news[2]+'. '+g.news[3]}),g.news?ref(g.news[4]):null));
  k.push(el('p',{class:'wkkick',text:'Growing now'}),el('h2',{class:'wktitle',text:g.good.length||g.now.tx||r.n?'Growing your '+name+' tree':'Your garden starts here'}),
    el('p',{class:'wkhint',text:g.inFlower?'This week is in flower. '+(need===4?'It completed a tree!':need+(need===1?' more good week':' more good weeks')+' and it becomes a tree.'):(need===4?'Four good weeks grow a tree':need+(need===1?' more good week':' more good weeks')+' and it becomes a tree')+'. They do not have to be in a row.'}));
  if(!g.inFlower){
    const both=(w.mwPrep||w.mwOff?1:0)+(w.wtPrep||w.weOff?1:0),row=(ok,label,val,stop)=>el('button',{type:'button',class:'gdrow'+(ok?' ok':''),onclick:()=>openStop(stop)},el('span',{class:'wkbox','aria-hidden':'true'},ok?svg(ICON_CHECK):null),el('span',{text:label}),el('b',{text:val}));
    k.push(el('div',{class:'gdrows'},row(r.done,'Finish my reading',r.done?'Done':r.of?r.n+' of '+r.of+(r.kind==='days'?' days':''):'Pick one','read'),
      row(both===2,'Study for both meetings',both+' of 2',w.mwPrep||w.mwOff?'we':'mw'),row(g.now.tx>=5,'Daily text on 5 days',g.now.tx+' of 5','text')));
  }
  if(g.trees.length) k.push(el('button',{type:'button',class:'btn ghost',onclick:g.pick({type:'tree',i:g.trees.length-1})},'Visit my '+(g.trees.length===1?'tree':g.trees.length+' trees')));
  if(g.flies.length) k.push(el('button',{type:'button',class:'btn ghost',onclick:g.pick({type:'fly',i:g.flies.length-1})},svg(FLY_ICON),'Visit my '+(g.flies.length===1?'butterfly':g.flies.length+' butterflies')));
  const nextF=FOUND[g.extras.length];
  k.push(el('details',{class:'wkplan'},el('summary',{text:'In my garden so far'}),el('div',{class:'foldbody'},
    el('p',{class:'hint',text:g.good.length?weeks(g.good.length)+' in flower'+(g.trees.length?' and '+g.trees.length+(g.trees.length===1?' tree':' trees'):'')+'. Nothing here ever withers.':'Seeds, good soil and a river. Finish a week and see what grows.'}),
    g.flies.length?el('div',{class:'gdfound'},el('b',{text:g.flies.length+(g.flies.length===1?' golden butterfly':' golden butterflies')}),el('span',{text:'One for each week you had Family Worship.'})):null,
    g.extras.map(f=>el('div',{class:'gdfound'},el('b',{text:f[2]}),el('span',{text:f[3]}),f[4]?ref(f[4]):null)),
    nextF?el('p',{class:'hint',text:'Something new joins after '+weeks(nextF[0]-g.good.length)+' more.'}):null)));
  k.push(el('p',{class:'gdfoot'},'This pictures your study growing, not earning everlasting life, which is God’s gift. ',
    ['1 Corinthians 3:6, 7','Psalm 1:2, 3','Isaiah 65:21-25','Romans 6:23'].map((r,i)=>[i?' · ':'',el('a',{href:refHref(findRefs(r)[0])},r)])));
  return k;
}

/* ---------- week: month at a glance ---------- */
function renderMonthGlance(){
  const box=$('monthGlance');
  if(!box) return;
  const mk=S.glanceMonth||monthOf(new Date()),p=mk.split('-').map(Number);
  const first=new Date(p[0],p[1]-1,1),last=new Date(p[0],p[1],0),t=todayKey(),cur=mondayOf(t);
  const m=eff(),good=new Set(goodWeeks());
  const shift=d=>{S.glanceMonth=monthOf(new Date(p[0],p[1]-1+d,1));renderMonthGlance();};
  const nav=el('div',{class:'datenav'},
    el('button',{type:'button',class:'icon','aria-label':'Previous month',onclick:()=>shift(-1)},svg(ICON_LEFT)),
    el('div',{class:'datetext'},el('h2',{text:first.toLocaleDateString(undefined,{month:'long',year:'numeric'})}),el('p',{text:'Each week at a glance. Tap a week to open it.'})),
    el('button',{type:'button',class:'icon','aria-label':'Next month',disabled:mk>=monthOf(addDays(parseKey(cur),7)),onclick:()=>shift(1)},svg(ICON_RIGHT)));
  const rows=[];
  for(let wk=mondayOf(keyOf(first));parseKey(wk)<=last;wk=keyOf(addDays(parseKey(wk),7))){
    const w=weekDoc(wk)||{},later=wk>cur;
    let read=0;
    for(let i=0;i<7;i++){const day=m[keyOf(addDays(parseKey(wk),i))];if(day&&day.bible.done) read++;}
    const chip=(on,val,label)=>el('span',{class:'mchip'+(on?' on':'')},el('b',{text:val}),label);
    const meet=(att,prep,ready,off)=>off?'None':att?'✓':prep?(ready?'Ready':'Studied'):'–';
    const k=wk;
    rows.push(el('button',{type:'button',class:'mweek'+(wk===cur?' now':'')+(later?' later':''),onclick:()=>{S.weekMode='week';setTab('week');goWeek(k);}},
      el('span',{class:'mtop'},el('b',{},good.has(wk)?el('span',{class:'mflower'},svg(FLOWER_ICON),el('span',{class:'sr',text:'In flower: '})):null,w.family&&FAM_ON()?el('span',{class:'mflower'},svg(FLY_ICON),el('span',{class:'sr',text:'Family Worship: '})):null,fmtShort(parseKey(wk))+' – '+fmtShort(addDays(parseKey(wk),6))+(wk===cur?' · this week':'')),
        el('span',{text:myPlan(w)?myPlan(w)+(later?' planned':''):(later?'Not planned yet':'')})),
      el('span',{class:'mchips'},
        chip(read>0,later?'–':read+'/7','Reading'),
        chip(!!(w.mwAttend||w.mwPrep),meet(w.mwAttend,w.mwPrep,w.mwReady,w.mwOff),'Midweek'),
        chip(!!(w.weAttend||w.wtPrep),meet(w.weAttend,w.wtPrep,w.weReady,w.weOff),'Weekend'),
        chip(!!w.ministry,w.ministry?'✓':'–','Ministry'))));
  }
  const mn=(MIN.draft&&MIN.id===mk)?MIN.draft:(MIN.map[mk]||{});
  const days=Object.keys(m).filter(k=>k.slice(0,7)===mk&&k<=t);
  const dtDays=days.filter(k=>m[k].text.done).length;
  const soFar=Math.min(last.getDate(),t.slice(0,7)===mk?Number(t.slice(8,10)):last.getDate());
  const chapters=days.filter(k=>m[k].bible.done).reduce((a,k)=>a+refChapters(m[k].bible.ref).length,0);
  const row=(l,v,warn)=>el('div',{class:'stat'},el('span',{text:l}),el('b',{text:v,style:warn?'color:var(--gold)':null}));
  const future=mk>monthOf(new Date());
  fill(box,nav,...rows,
    future?null:el('section',{class:'rtcard'},
      el('p',{style:'margin:0;font:700 18px/1.2 var(--font-display)',text:'For your '+first.toLocaleDateString(undefined,{month:'long'})+' report'}),
      row('Shared in the ministry',mn.shared?'Yes':'Not yet',!mn.shared),
      row('Bible studies',nz(mn.studies)||'0'),
      nz(mn.hours)?row('Hours',nz(mn.hours)):null,
      row('Report turned in',mn.reported?'Yes':'Not yet',!mn.reported),
      row('Daily text days',dtDays+' of '+(mk<monthOf(new Date())?last.getDate():soFar)),
      row('Bible chapters read',String(chapters))));
}
function goWeek(k){S.weekSel=k;S.stop=null;S.gemAt=0;S.moreOpen=false;WK.load(k);MIN.load(minMonth());renderWeek();renderToday();gardenSoon();}

/* ---------- history ---------- */
function renderHistory(){
  const m=eff();
  const today=parseKey(todayKey());
  const end=addDays(today,6-today.getDay());
  const start=addDays(end,-41);
  $('heatCap').textContent=fmtShort(start)+' to '+fmtShort(today);
  const cells=[];
  for(let i=0;i<42;i++){
    const d=addDays(start,i),k=keyOf(d);
    if(d>today){cells.push(el('span',{class:'cell empty','aria-hidden':'true'}));continue;}
    const day=m[k];
    const c=day?doneCount(day):0;
    cells.push(el('button',{type:'button',class:'cell c'+c+(k===S.sel?' sel':'')+(k===todayKey()?' today':''),
      'aria-label':fmtShort(d)+': '+c+' of 3 done',onclick:()=>openDay(k)},String(d.getDate())));
  }
  $('heat').replaceChildren(...cells);
  const q=S.hq.trim().toLowerCase();
  const keys=Object.keys(m).filter(k=>HABITS.some(hb=>hasContent(m[k][hb.key]))).sort().reverse();
  const hay=k=>HABITS.map(hb=>TEXTPROPS.map(p=>m[k][hb.key][p]).join(' ')).join(' ').toLowerCase();
  const filtered=q?keys.filter(k=>hay(k).includes(q)):keys;
  const shown=filtered.slice(0,S.histLimit);
  const box=$('histRows');
  if(!shown.length){
    const msg=keys.length?'No entries match "'+S.hq.trim()+'".':(S.fresh?'Your past days will show up here after your first entry.':'Loading your entries...');
    box.replaceChildren(el('p',{class:'empty-note',text:msg}));
  }else{
    box.replaceChildren(...shown.map(k=>dayRow(k,m)));
  }
  $('moreWrap').hidden=filtered.length<=shown.length;
}
function dayRow(k,m){
  const d=parseKey(k),day=m[k];
  const lines=HABITS.filter(hb=>day[hb.key].ref||day[hb.key].note||day[hb.key].verse).map(hb=>{
    const s=day[hb.key];
    return el('p',{class:'snip'},el('b',{text:hb.label+': '}),[s.ref,s.verse,s.note].filter(Boolean).join(' - '));
  });
  return el('button',{type:'button',class:'row',onclick:()=>openDay(k)},
    el('div',{class:'meta'},el('span',{class:'when',text:fmtDay(d)}),dotsEl(day)),
    lines);
}

/* ---------- month ---------- */
function renderMonth(){
  const mk=S.monthSel;
  const p=mk.split('-').map(Number);
  $('monthTitle').textContent=new Date(p[0],p[1]-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});
  $('mnext').disabled=mk>=monthOf(new Date());
  const m=eff();
  const keys=Object.keys(m).filter(k=>k.slice(0,7)===mk);
  const entry=keys.filter(k=>HABITS.some(hb=>hasContent(m[k][hb.key]))).length;
  const cnt=key=>keys.filter(k=>m[k][key].done).length;
  const all3=keys.filter(k=>doneCount(m[k])===3).length;
  const inM=ts=>!!ts&&monthOf(new Date(ts))===mk;
  const vs=activeItems(COLL.verses).filter(i=>inM(i.createdAt)).length;
  const qa=activeItems(COLL.questions).filter(i=>inM(i.createdAt)).length;
  const qd=activeItems(COLL.questions).filter(i=>i.status==='answered'&&inM(i.answeredAt||i.updatedAt)).length;
  const nt=activeItems(COLL.notes).filter(i=>inM(i.createdAt)).length;
  const qz=Object.values(S.quizzes).filter(q=>String(q.date).slice(0,7)===mk);
  const tot=qz.reduce((a,q)=>a+q.total,0);
  const avg=tot?Math.round(100*qz.reduce((a,q)=>a+q.score,0)/tot)+'%':'None yet';
  const rows=[['Days with an entry',entry],['Daily text days',cnt('text')],['Bible reading days',cnt('bible')],['Personal study days',cnt('study')],['All three in one day',all3],['Scriptures saved',vs],['Questions asked',qa],['Questions answered',qd],['Notes written',nt],['Quizzes taken',qz.length],['Average quiz score',avg]];
  $('monthStats').replaceChildren(...rows.map(r=>el('div',{class:'stat'},el('span',{text:r[0]}),el('b',{text:String(r[1])}))));
}
function goMonth(delta){
  const p=S.monthSel.split('-').map(Number);
  S.monthSel=monthOf(new Date(p[0],p[1]-1+delta,1));
  MO.load(S.monthSel);
  renderMonth();
}

/* ---------- quiz ---------- */
/* Questions you missed come back: 3 days later, then 7, then 14 as you get them right. This is
   worked out from your saved quizzes, so it follows you between devices. */
const RETRY_DAYS=[3,7,14];
/* getting it right again before it is due does not count towards putting it away */
const retryDue=(c,day)=>c.level<RETRY_DAYS.length&&keyOf(addDays(parseKey(c.last),RETRY_DAYS[c.level]))<=day;
function retryQuestions(){
  const seen=new Map(),t=todayKey();
  Object.values(S.quizzes).sort((a,b)=>a.createdAt-b.createdAt).forEach(z=>z.results.forEach(x=>{
    if(!x||!x.q||!/^\d{4}-\d\d-\d\d$/.test(z.date)) return;
    const id=x.q+'|'+(x.source||''),c=seen.get(id)||{q:String(x.q),source:String(x.source||''),key:'',book:'',level:0,missed:false,last:''};
    if(x.key) c.key=String(x.key);
    if(x.book) c.book=String(x.book);
    if(x.verdict!=='correct'){c.missed=true;c.level=0;c.last=z.date;}
    else if(c.missed&&retryDue(c,z.date)){c.level++;c.last=z.date;}
    seen.set(id,c);
  }));
  return Array.from(seen.values()).filter(c=>{const b=COLL.books.items[c.book];return c.missed&&c.key&&retryDue(c,t)&&!(b&&b.deletedAt);})
    .sort((a,b)=>a.last.localeCompare(b.last));
}
/* the sets you can be quizzed on; books join once you have written notes on a chapter */
function quizScopes(){
  const n=retryQuestions().length;
  return (n?[['retry','Try again ('+n+')']]:[]).concat(SCOPES,shelfBooks().filter(b=>bookNotes(b).length).slice(0,8).map(b=>['book:'+b.id,b.title]));
}
function scopeLabel(id){
  if(id==='retry') return 'Questions to try again';
  const s=SCOPES.find(x=>x[0]===id);
  if(s) return s[1];
  const b=COLL.books.items[String(id).replace(/^book:/,'')];
  return b?b.title:'A book';
}
const SCOPES=[['week','This week'],['month','Last 30 days'],['treasury','Scripture Treasury'],['answered','Answered questions']];
const Q={phase:'setup',scope:'week',n:5,items:[],i:0,results:[],answer:'',busy:false,msg:'',feedback:null,score:0,token:0,mode:'cards',reveal:false};

function dayNotes(k,day){
  const t=day.text,b=day.bible,s=day.study,p=[];
  if(t.ref||t.vtext||t.note||t.apply) p.push('Daily text '+cut(t.ref,100)+'. Verse: '+cut(t.vtext,400)+' Comment: '+cut(t.note,500)+(t.apply?' Use: '+cut(t.apply,300):''));
  if(b.ref||b.line||b.summary||b.gems||b.note||b.people||b.verse||b.question||b.principle||b.reasons||b.keepLine||b.fulfil){
    const K=KINDS[bibleKind(b)]||KINDS.accounts;
    p.push('Bible reading '+cut(b.ref,80)+'. In one sentence: '+cut(b.line,300)+' '+K.q.map(x=>x[1]+' '+cut(b[x[0]],600)).join(' ')+' Spiritual gem: '+cut(b.gems,500)+' Verse that stood out: '+cut(b.verse,80)+' '+cut(b.verseWhy,300)+' Question: '+cut(b.question,300));
  }
  if(s.ref||s.note||s.apply||s.question) p.push('Personal study '+cut(s.ref,100)+'. Learned: '+cut(s.note,600)+' Apply: '+cut(s.apply,300)+' Question: '+cut(s.question,300));
  return p.length?'['+fmtDay(parseKey(k))+']\n'+p.join('\n'):'';
}
function quizMaterial(scope){
  const m=eff();
  let blocks=[];
  if(scope==='week'||scope==='month'){
    const t=parseKey(todayKey());
    const from=scope==='week'?parseKey(mondayOf(todayKey())):addDays(t,-29);
    for(let d=t;d>=from;d=addDays(d,-1)){
      const k=keyOf(d);
      if(m[k]){const b=dayNotes(k,m[k]);if(b) blocks.push(b);}
    }
  }else if(scope.indexOf('book:')===0){
    const b=COLL.books.items[scope.slice(5)];
    blocks=b?bookNotes(b).map(l=>'['+b.title+': '+l.title+'] Learned: '+cut(l.learned,800)+' Key scriptures: '+cut(l.scriptures,200)+' Apply: '+cut(l.apply,300)):[];
  }else if(scope==='treasury'){
    blocks=activeItems(COLL.verses).sort((a,b)=>b.updatedAt-a.updatedAt).map(v=>'['+cut(v.ref,80)+'] '+cut(v.text,400)+' Category: '+cut(v.category,60)+'. Context: '+cut(v.context,300)+' Why it matters: '+cut(v.why,300)+' When to use it: '+cut(v.when,300));
  }else{
    blocks=activeItems(COLL.questions).filter(i=>i.status==='answered'&&i.answer.trim()).sort((a,b)=>b.updatedAt-a.updatedAt).map(i=>'Question: '+cut(i.text,300)+'\nWhat the user found: '+cut(i.answer,800));
  }
  let out='';
  for(const b of blocks){
    if(out.length+b.length>14000) break;
    out+=(out?'\n\n':'')+b;
  }
  return out.length>=40?out:null;
}
function shuffle(a){
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}
  return a;
}
function quizCards(scope){
  const m=eff(),cards=[];
  if(scope==='week'||scope==='month'){
    const t=parseKey(todayKey());
    const from=scope==='week'?parseKey(mondayOf(todayKey())):addDays(t,-29);
    for(let d=t;d>=from;d=addDays(d,-1)){
      const k=keyOf(d),day=m[k];
      if(!day) continue;
      const src=fmtDay(d),b=day.bible,tx=day.text,st=day.study;
      const rd=b.ref||'your Bible reading';
      if(b.line.trim()) cards.push({q:'In one sentence, what was '+rd+' about?',key:b.line,source:src});
      if(b.gems.trim()) cards.push({q:'What spiritual gems did you find in '+rd+'?',key:b.gems,source:src});
      (KINDS[bibleKind(b)]||KINDS.accounts).q.forEach(x=>{if(String(b[x[0]]||'').trim()) cards.push({q:rd+': '+x[1],key:b[x[0]],source:src});});
      if(b.verse.trim()&&b.verseWhy.trim()) cards.push({q:'Why did '+b.verse+' stand out to you?',key:b.verseWhy,source:src});
      if(tx.ref.trim()&&tx.vtext.trim()) cards.push({q:'Daily text: what does '+tx.ref.trim()+' say?',key:tx.vtext,source:src});
      if(tx.note.trim()) cards.push({q:'Daily text'+(tx.ref?' ('+tx.ref+')':'')+': what was the main point?',key:tx.note,source:src});
      if(tx.apply.trim()) cards.push({q:'How could you use the daily text'+(tx.ref?' ('+tx.ref+')':'')+'?',key:tx.apply,source:src});
      if(st.note.trim()) cards.push({q:'What did you learn about '+(st.ref||'your personal study topic')+'?',key:st.note,source:src});
    }
  }else if(scope.indexOf('book:')===0){
    const b=COLL.books.items[scope.slice(5)];
    if(b) bookNotes(b).forEach(l=>{
      const src=b.title+': '+l.title;
      if(l.learned.trim()) cards.push({q:'What did you learn from “'+l.title+'”?',key:l.learned,source:src});
      if(l.apply.trim()) cards.push({q:'How did you want to apply “'+l.title+'”?',key:l.apply,source:src});
      if(l.scriptures.trim()) cards.push({q:'Which scriptures stood out in “'+l.title+'”?',key:l.scriptures,source:src});
    });
  }else if(scope==='treasury'){
    activeItems(COLL.verses).forEach(v=>{
      const key=v.why||v.context;
      if(v.ref&&key.trim()) cards.push({q:v.ref+': why does it matter to you?',key:key,source:v.category||''});
    });
  }else{
    activeItems(COLL.questions).forEach(i=>{
      if(i.status==='answered'&&i.answer.trim()) cards.push({q:i.text,key:i.answer,source:i.sources||i.ref||''});
    });
  }
  return cards;
}
function quizPrompt(material,n){
  return [
    'You write quiz questions for someone checking how well they remember their own Bible study notes.',
    'Use ONLY the notes below as the source. Do not add facts, doctrine, or interpretation that are not in the notes.',
    'Write '+n+' questions. Mix recall questions (what happened, who, which verse, what did I learn) with a few application questions (how could I use this).',
    'Each question must be answerable from the notes, stay under 30 words, and differ from the others.',
    'Reply with JSON only, in this shape: {"questions":[{"q":"the question","key":"the answer as it appears in the notes","source":"short label such as the date or the reading"}]}',
    '',
    'NOTES:',
    material
  ].join('\n');
}
function gradePrompt(item,answer){
  return [
    "You are checking a learner's answer to a question about their own Bible study notes.",
    'Judge the answer only against the reference answer taken from their notes. Be encouraging and brief: at most 2 sentences.',
    'For application questions, accept any sensible answer that connects to the notes.',
    'If the answer is partly right, say what is missing. If it adds something that is not in the notes, do not call it wrong; tell the learner to check it in their Bible or the publications.',
    'Reply with JSON only: {"verdict":"correct" or "partial" or "missed","feedback":"your short feedback"}',
    '',
    'Question: '+item.q,
    'Reference answer from the notes: '+(item.key||'(none given)'),
    'Learner answer: '+(answer||'(no answer)')
  ].join('\n');
}
function renderQuiz(){
  const box=$('revQuiz');
  box.replaceChildren();
  if(Q.phase==='setup') renderQuizSetup(box);
  else if(Q.phase==='run') renderQuizRun(box);
  else renderQuizDone(box);
}
function renderQuizSetup(box){
  const ai=aiReady();
  if(!ai&&Q.mode==='ai') Q.mode='cards';
  const scopes=quizScopes();
  if(!scopes.some(s=>s[0]===Q.scope)) Q.scope='week';
  box.append(el('h2',{class:'sect',text:'Quiz'}),
    el('p',{class:'hint',text:Q.mode==='ai'?'AI writes questions from your own notes only, then checks your answers.':'Flashcards made from your own notes. Think of the answer first, then check what you wrote.'}));
  if(ai) box.append(el('div',{class:'subtabs'},[['cards','Flashcards'],['ai','AI questions']].map(m=>el('button',{type:'button',class:'pill','aria-pressed':String(Q.mode===m[0]),onclick:()=>{Q.mode=m[0];renderQuiz();}},m[1]))));
  else box.append(el('p',{class:'hint',text:'To get AI-written questions and grading, add an API key under Settings.'}));
  box.append(el('div',{class:'subtabs'},scopes.map(s=>el('button',{type:'button',class:'pill','aria-pressed':String(Q.scope===s[0]),onclick:()=>{Q.scope=s[0];renderQuiz();}},s[1]))));
  box.append(el('div',{class:'subtabs'},[5,10].map(n=>el('button',{type:'button',class:'pill','aria-pressed':String(Q.n===n),onclick:()=>{Q.n=n;renderQuiz();}},n+' questions'))));
  const go=el('button',{type:'button',class:'btn',onclick:startQuiz},Q.busy?'Writing questions...':'Start quiz');
  go.disabled=Q.busy;
  box.append(el('div',{class:'actions'},go));
  if(Q.msg) box.append(el('p',{class:'hint',text:Q.msg}));
  const recent=Object.values(S.quizzes).sort((a,b)=>b.createdAt-a.createdAt).slice(0,5);
  if(recent.length){
    box.append(el('h3',{class:'subhead',text:'Recent quizzes'}));
    box.append(el('div',{class:'rows'},recent.map(q=>{
      const label=scopeLabel(q.scope);
      return el('div',{class:'stat'},el('span',{text:(q.date?fmtDay(parseKey(q.date)):'')+' - '+label}),el('b',{text:q.score+' of '+q.total}));
    })));
  }
}
function renderQuizRun(box){
  const it=Q.items[Q.i];
  box.append(el('p',{class:'cap',text:'Question '+(Q.i+1)+' of '+Q.items.length}));
  if(Q.mode==='cards'){
    const card=el('div',{class:'qcard'},el('p',{class:'qtext',text:it.q}));
    if(!Q.reveal){
      card.append(el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>{Q.reveal=true;renderQuiz();}},'Show my notes')));
    }else{
      card.append(richText(it.key));
      if(it.source) card.append(el('p',{class:'hint',text:'From: '+it.source}));
      card.append(el('p',{class:'hint',text:'How did you do?'}),
        el('div',{class:'actions'},[['correct','I knew it'],['partial','Partly'],['missed','Missed']].map(g=>el('button',{type:'button',class:g[0]==='correct'?'btn':'btn ghost',onclick:()=>{Q.feedback={verdict:g[0],feedback:''};nextQ();}},g[1]))));
    }
    box.append(card,el('div',{class:'actions'},el('button',{type:'button',class:'link',onclick:stopQuiz},'Stop quiz')));
    return;
  }
  const ans=el('textarea',{id:'quizAns',rows:4,placeholder:'Type your answer',autocomplete:'off'});
  ans.value=Q.answer;
  ans.disabled=!!Q.feedback;
  ans.addEventListener('input',()=>{Q.answer=ans.value;});
  const card=el('div',{class:'qcard'},el('p',{class:'qtext',text:it.q}),el('div',{class:'field'},el('label',{for:'quizAns',text:'Your answer'}),ans));
  if(Q.feedback){
    const v=Q.feedback.verdict;
    card.append(el('span',{class:'verdict '+v,text:v==='correct'?'Correct':v==='partial'?'Partly right':'Missed'}));
    if(Q.feedback.feedback) card.append(el('p',{text:Q.feedback.feedback}));
    if(it.key) card.append(el('p',{class:'hint',text:'Your notes say: '+it.key}));
    if(it.source) card.append(el('p',{class:'hint',text:'From: '+it.source}));
    card.append(el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:nextQ},Q.i+1>=Q.items.length?'See results':'Next question')));
  }else{
    const chk=el('button',{type:'button',class:'btn',onclick:checkAnswer},Q.busy?'Checking...':'Check answer');
    chk.disabled=Q.busy;
    card.append(el('div',{class:'actions'},chk,el('button',{type:'button',class:'btn ghost',onclick:skipQ},"I don't know")));
  }
  box.append(card,el('div',{class:'actions'},el('button',{type:'button',class:'link',onclick:stopQuiz},'Stop quiz')));
  if(Q.msg) box.append(el('p',{class:'hint',text:Q.msg}));
}
function renderQuizDone(box){
  box.append(el('h2',{class:'sect',text:'You scored '+Q.score+' of '+Q.results.length}),
    el('p',{class:'hint',text:'This quiz is saved. Anything you missed comes back in about 3 days.'}));
  box.append(el('div',{class:'rows'},Q.results.map(r=>el('div',{class:'row'},
    el('p',{class:'snip',text:r.q}),
    el('span',{class:'verdict '+r.verdict,text:r.verdict==='correct'?'Correct':r.verdict==='partial'?'Partly right':'Missed'})))));
  box.append(el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>{Q.phase='setup';Q.items=[];Q.results=[];Q.msg='';renderQuiz();}},'Take another quiz')));
}
async function startQuiz(){
  if(Q.busy) return;
  if(Q.mode==='cards'||Q.scope==='retry'){
    const cards=Q.scope==='retry'?retryQuestions().slice(0,Q.n):quizCards(Q.scope);
    if(!cards.length){Q.msg='There is not enough in your notes for that set yet. Add a few entries first, or choose a different set.';renderQuiz();return;}
    shuffle(cards);
    Q.items=cards.slice(0,Q.n);Q.i=0;Q.results=[];Q.answer='';Q.feedback=null;Q.reveal=false;Q.msg='';Q.phase='run';
    renderQuiz();
    return;
  }
  const mat=quizMaterial(Q.scope);
  if(!mat){Q.msg='There is not enough in your notes for that set yet. Add a few entries first, or choose a different set.';renderQuiz();return;}
  const token=++Q.token;
  Q.busy=true;Q.msg='';renderQuiz();
  try{
    const data=await claudeJson(quizPrompt(mat,Q.n));
    if(token!==Q.token) return;
    const raw=data&&Array.isArray(data.questions)?data.questions:(Array.isArray(data)?data:[]);
    const list=raw.filter(x=>x&&typeof x.q==='string'&&x.q.trim()).slice(0,Q.n).map(x=>({q:String(x.q).trim(),key:String(x.key||'').trim(),source:String(x.source||'').trim()}));
    if(!list.length) throw {code:'invalid_json'};
    Q.items=list;Q.i=0;Q.results=[];Q.answer='';Q.feedback=null;Q.reveal=false;Q.phase='run';
  }catch(e){
    if(token===Q.token) Q.msg=helpError(e);
  }finally{
    if(token===Q.token){Q.busy=false;renderQuiz();}
  }
}
async function checkAnswer(){
  if(Q.busy) return;
  const it=Q.items[Q.i];
  if(!Q.answer.trim()){Q.msg='Type an answer first, or tap "I don\'t know".';renderQuiz();return;}
  const token=Q.token;
  Q.busy=true;Q.msg='';renderQuiz();
  try{
    const r=await claudeJson(gradePrompt(it,Q.answer));
    if(token!==Q.token) return;
    const v=r&&['correct','partial','missed'].indexOf(r.verdict)>=0?r.verdict:null;
    if(!v) throw {code:'invalid_json'};
    Q.feedback={verdict:v,feedback:String(r.feedback||'').trim()};
  }catch(e){
    if(token===Q.token) Q.msg=helpError(e);
  }finally{
    if(token===Q.token){Q.busy=false;renderQuiz();}
  }
}
function skipQ(){
  Q.feedback={verdict:'missed',feedback:'No problem. Here is what your notes say.'};
  renderQuiz();
}
function nextQ(){
  const it=Q.items[Q.i];
  Q.results.push({q:it.q,key:it.key,source:it.source,book:it.book||(Q.scope.indexOf('book:')===0?Q.scope.slice(5):''),verdict:Q.feedback?Q.feedback.verdict:'missed'});
  Q.feedback=null;Q.answer='';Q.msg='';Q.reveal=false;
  if(Q.i+1>=Q.items.length) finishQuiz(); else {Q.i++;renderQuiz();}
}
function stopQuiz(){
  Q.token++;
  Q.phase='setup';Q.items=[];Q.results=[];Q.feedback=null;Q.answer='';Q.msg='';Q.busy=false;
  renderQuiz();
}
function finishQuiz(){
  const score=Q.results.reduce((a,r)=>a+(r.verdict==='correct'?1:r.verdict==='partial'?0.5:0),0);
  const now=Date.now();
  const id=newId('quizzes');
  const doc={id:id,date:todayKey(),scope:Q.scope,total:Q.results.length,score:score,results:Q.results.map(r=>({q:cut(r.q,300),verdict:r.verdict,source:cut(r.source,160),book:r.book||'',key:String(r.key||'').slice(0,1500)})),createdAt:now,updatedAt:now};
  S.quizzes[id]=normQuiz(doc,id);
  enqueue('quizzes',id,clone(doc));
  Q.score=score;
  Q.phase='done';
  renderNudge();
  renderQuiz();
}

/* ---------- progress: the overview ---------- */
/* leaves a quiz you are in the middle of alone; a finished one makes way for the next */
function openQuiz(retry){
  if(Q.phase==='done') Object.assign(Q,{phase:'setup',items:[],results:[],msg:''});
  if(Q.phase==='setup'&&!Q.busy&&retry) Q.scope='retry';
  goReview('quiz');
}
function goReview(rev){S.rev=rev;setTab('review');window.scrollTo(0,0);}
/* one quiet line on Today, only when something is ready to go over again */
function renderNudge(){
  const box=$('reviewNudge');
  if(!box) return;
  const v=dueVerses().length,q=retryQuestions().length;
  box.hidden=S.sel!==todayKey()||!(v||q);
  if(box.hidden) return;
  const parts=[v?v+(v===1?' verse':' verses'):'',q?q+(q===1?' question':' questions'):''].filter(Boolean);
  box.replaceChildren(el('p',{text:parts.join(' and ')+' ready to review'}),
    el('button',{type:'button',class:'notelink',onclick:()=>{if(v&&!q) goReview('verses');else if(q&&!v) openQuiz(true);else goReview('overview');}},'Review'));
}
/* boxes you write in, leaving out references and scriptures the app can fill in by itself */
const WRITTEN=TEXTPROPS.filter(p=>!['ref','vtext','verse','help'].includes(p));
const yearDays=(m,y)=>Object.keys(m).filter(k=>k.slice(0,4)===String(y)&&k<=todayKey());
function renderMastStats(){
  const m=eff(),y=new Date().getFullYear(),days=yearDays(m,y);
  const inY=i=>i.createdAt&&new Date(i.createdAt).getFullYear()===y;
  const notes=days.reduce((a,k)=>a+HABITS.filter(hb=>WRITTEN.some(p=>m[k][hb.key][p].trim())).length,0)
    +['notes','meetings'].reduce((a,c)=>a+activeItems(COLL[c]).filter(inY).length,0)+activeItems(COLL.lessons).filter(l=>inY(l)&&lessonHasNotes(l)).length;
  const full=days.filter(k=>doneCount(m[k])===3).length,run=fullStreak(m);
  const set=window.DSL.settings;
  $('mastStats').replaceChildren(...[set.showProgress===false?null:[full,full===1?'full day this year':'full days this year'],
    set.showStreaks===false?null:[run,run===1?'full day in a row':'full days in a row'],[notes,notes===1?'note this year':'notes this year']].filter(Boolean)
    .map(x=>el('div',{},el('b',{text:String(x[0])}),x[1])));
}
/* Meetings and Family Worship for a year, counted from the first week you marked one. The
   current week only counts what is already marked, so an unfinished week never looks missed. */
function yearWeeks(y){
  const t=mondayOf(todayKey()),out=[];
  for(let d=parseKey(mondayOf(y+'-01-01'));d.getFullYear()<=y;d=addDays(d,7)){
    const k=keyOf(d);
    if(k>t) break;
    if(addDays(d,6).getFullYear()!==y) continue;
    out.push({now:k===t,w:weekDoc(k)||{}});
  }
  return out;
}
function tally(weeks,props){
  const first=weeks.findIndex(x=>props.some(p=>x.w[p]));
  if(first<0) return null;
  let got=0,of=0;
  const off={mwAttend:'mwOff',weAttend:'weOff'};
  weeks.slice(first).forEach(x=>{const due=props.filter(p=>!x.w[off[p]]||x.w[p]),n=due.filter(p=>x.w[p]).length;got+=n;of+=x.now?n:due.length;});
  return {got:got,of:of};
}
function trackRow(label,value,pct,go){
  return el('button',{type:'button',class:'track',onclick:go},el('span',{},el('b',{text:label}),el('small',{text:value})),
    el('div',{class:'pbar'},el('i',{style:'width:'+Math.max(0,Math.min(100,pct))+'%'})));
}
function yearCalendar(){
  const now=new Date().getFullYear(),y=S.calYear||now,m=eff(),t=todayKey();
  const first=Math.min(now,...Object.keys(m).filter(k=>HABITS.some(hb=>hasContent(m[k][hb.key]))).map(k=>Number(k.slice(0,4))).filter(Boolean));
  const go=d=>{S.calYear=y+d;renderOverview();};
  const rows=Array.from({length:12},(_,mi)=>{
    const n=new Date(y,mi+1,0).getDate();
    return el('div',{class:'yrow'},el('span',{text:new Date(y,mi,1).toLocaleDateString(undefined,{month:'short'}).slice(0,3)}),
      Array.from({length:n},(_,i)=>{const k=y+'-'+pad(mi+1)+'-'+pad(i+1),c=k<=t&&m[k]?doneCount(m[k]):0;
        return el('i',{class:(c?'l'+c:'')+(k>t?' ahead':'')+(k===t?' now':'')});}));
  });
  const days=yearDays(m,y),any=days.filter(k=>doneCount(m[k])>0).length,full=days.filter(k=>doneCount(m[k])===3).length;
  return el('section',{class:'block'},
    el('div',{class:'yhead'},el('button',{type:'button',class:'icon','aria-label':'Previous year',disabled:y<=first,onclick:()=>go(-1)},svg(ICON_LEFT)),
      el('h2',{class:'h2',text:String(y)}),el('button',{type:'button',class:'icon','aria-label':'Next year',disabled:y>=now,onclick:()=>go(1)},svg(ICON_RIGHT)),
      el('span',{class:'ykey','aria-hidden':'true'},'None',el('i'),el('i',{class:'l1'}),el('i',{class:'l2'}),el('i',{class:'l3'}),'All three')),
    el('div',{class:'year',role:'img','aria-label':y+': '+any+' days with something done, '+full+' with all three'},rows),
    el('button',{type:'button',class:'link',style:'align-self:flex-start',onclick:()=>goReview('history')},'Open a past day'));
}
function renderOverview(){
  const box=$('ovBody');
  if(!box) return;
  renderMastStats();
  const v=dueVerses().length,q=retryQuestions().length,y=new Date().getFullYear(),weeks=yearWeeks(y);
  const rows=[trackRow('Whole Bible',countRead().toLocaleString()+' of '+TOTAL_CH.toLocaleString()+' chapters',100*countRead()/TOTAL_CH,()=>{B.open=null;openLib('bible');})];
  shelfBooks().filter(b=>b.toc.length&&bookDone(b)<b.toc.length).slice(0,4).forEach(b=>rows.push(trackRow(b.title,bookCount(b),100*bookDone(b)/b.toc.length,()=>openBook(b.id))));
  const week=()=>{S.weekMode='week';S.weekSel=mondayOf(todayKey());setTab('week');};
  const grown=goodWeeks().length,trees=Math.floor(grown/4);
  const add=(label,c,unit)=>rows.push(trackRow(label,c?c.got+' of '+c.of+unit:'None marked yet',c&&c.of?100*c.got/c.of:0,week));
  add('Meetings attended',tally(weeks,['mwAttend','weAttend']),'');
  if(FAM_ON()) add('Family Worship',tally(weeks,['family']),' weeks');
  rows.push(trackRow('My garden',grown?grown+(grown===1?' week':' weeks')+' in flower'+(trees?' · '+trees+(trees===1?' tree':' trees'):''):'Ready to plant',25*(grown%4||(grown?4:0)),openGarden));
  const months=[];
  for(let i=0;i<=new Date().getMonth();i++){const k=y+'-'+pad(i+1);months.push({now:i===new Date().getMonth(),w:(MIN.draft&&MIN.id===k?MIN.draft:MIN.map[k])||{}});}
  add('Shared in the ministry',tally(months,['shared']),' months');
  keepFocus(box,()=>box.replaceChildren(...[
    el('section',{class:'sun'},el('h2',{class:'h2',text:'Review'}),
      el('div',{class:'pick2'},
        el('button',{type:'button',class:'pick',onclick:()=>openQuiz(q>0)},el('b',{text:'Quiz me'}),q?q+' to try again':'From your own notes'),
        el('button',{type:'button',class:'pick',onclick:()=>goReview('verses')},el('b',{text:'Review verses'}),v?v+' ready today':'None due today'))),
    window.DSL.settings.showProgress===false?null:yearCalendar(),
    el('section',{class:'block'},el('h2',{class:'h2',text:'Keeping on track'}),rows)].filter(Boolean)));
}

/* ---------- the bookshelf ----------
   Books are added from an EPUB file (only its title and list of chapters are read; the book
   itself is never saved or sent anywhere) or by typing a title and how many chapters it has. */
const SH={book:null,item:null,add:null};
const COVERS=['#8C3B4A','#2F5D8C','#5B4A86','#3E6B3A','#7A4E2A','#4A4F57'];
const lessonHasNotes=l=>LESSON_FIELDS.some(f=>String(l[f.prop]||'').trim());
const lessonId=(b,it)=>b.id+'-'+it.id;
function lessonOf(b,it){
  const st=COLL.lessons,id=lessonId(b,it);
  return st.draft&&st.draft.id===id?st.draft:st.items[id]||null;
}
const isDone=(b,it)=>{const l=lessonOf(b,it);return !!(l&&l.done);};
const bookDone=b=>b.toc.filter(it=>isDone(b,it)).length;
const bookNext=b=>b.toc.find(it=>!isDone(b,it))||null;
const bookNotes=b=>b.toc.map(it=>lessonOf(b,it)).filter(l=>l&&lessonHasNotes(l));
const bookUnit=(b,n)=>(UNITS[b.unit]||UNITS.chapter)[n===1?0:1];
const bookCount=b=>bookDone(b)+' of '+b.toc.length+' '+bookUnit(b,b.toc.length);
/* most recently used first */
function shelfBooks(){
  const last=new Map();
  Object.values(COLL.lessons.items).forEach(l=>last.set(l.book,Math.max(last.get(l.book)||0,l.updatedAt)));
  const at=b=>Math.max(b.createdAt,last.get(b.id)||0);
  return activeItems(COLL.books).sort((a,b)=>at(b)-at(a));
}
function bookCover(b,cls){
  let h=0;
  for(const c of b.title) h=(h*31+c.charCodeAt(0))>>>0;
  return el('span',{class:'cover '+(cls||''),'aria-hidden':'true',style:'background:'+COVERS[h%COVERS.length]},cut(b.title,60));
}
const pbar=(a,b)=>el('span',{class:'pbar',style:'display:block'},el('i',{style:'width:'+(b?100*a/b:0)+'%'}));
function openBook(id,item){
  commitColl(COLL.lessons);
  COLL.lessons.draft=null;COLL.lessons.open=null;
  SH.book=id;SH.item=item||null;SH.add=null;
  openLib('shelf');
  const card=SH.item&&$('lessonCard');
  if(card) card.scrollIntoView({block:'start'}); else window.scrollTo(0,0);
}
/* Redraw when saved entries change, but only if something on the page would look different, and
   never while someone is typing in one of its boxes: a redraw in the middle of a tap loses it. */
const shelfLook=()=>JSON.stringify([SH.book,SH.item,S.fresh,shelfBooks().map(b=>[b.id,b.title,b.unit,b.toc,b.toc.map(it=>{
  const l=lessonOf(b,it);
  return [!!(l&&l.done),!!l&&!(SH.book===b.id&&SH.item===it.id)&&lessonHasNotes(l)];
})])]);
function refreshShelf(){
  const box=$('shelf');
  if(!box||S.tab!=='library'||S.lib!=='shelf'||SH.add) return;
  const a=document.activeElement;
  if(a&&box.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if(SH.look!==shelfLook()) renderShelf();
}
function paintLesson(force){
  const d=COLL.lessons.draft;
  if(d&&$('ls-learned')) LESSON_FIELDS.forEach(f=>paintControl(f,'ls',d[f.prop],force,d));
}
/* keeps the keyboard or screen reader's place when part of the page is drawn again */
function keepFocus(box,draw){
  const a=document.activeElement,was=a&&box.contains(a)?(a.dataset.k||a.getAttribute('aria-label')||a.textContent):null;
  draw();
  if(was===null||box.contains(document.activeElement)) return;
  let to=Array.from(box.querySelectorAll('button')).find(x=>!x.disabled&&(x.dataset.k||x.getAttribute('aria-label')||x.textContent)===was);
  if(!to){to=box.querySelector('h2,[role=heading]');if(to) to.tabIndex=-1;}
  if(to) to.focus({preventScroll:true});
}
function renderShelf(){
  let box=$('shelf');
  if(!box){box=el('div',{id:'shelf',class:'view'});$('libBody').append(box);}
  box.hidden=S.lib!=='shelf';
  const b=SH.book&&COLL.books.items[SH.book];
  const kids=SH.add?addBookView():b&&!b.deletedAt?bookView(b):shelfView();
  keepFocus(box,()=>box.replaceChildren(...kids.flat().filter(Boolean)));
  SH.look=shelfLook();
  paintLesson(true);
}
function shelfView(){
  const all=shelfBooks(),next=all.find(b=>bookNext(b)),rest=all.filter(b=>b!==next);
  return [
    el('div',{class:'shelfhead'},el('h2',{class:'h2',text:next?'Up next':'My books'}),
      el('button',{type:'button',class:'btn sunny',onclick:()=>{SH.add={title:'',unit:'chapter',count:'',items:null,msg:''};renderShelf();window.scrollTo(0,0);}},'Add book')),
    next?el('button',{type:'button',class:'hero',onclick:()=>openBook(next.id,bookNext(next).id)},bookCover(next,'big lit'),
      el('span',{},el('small',{text:next.title}),el('b',{text:bookNext(next).t}),pbar(bookDone(next),next.toc.length),el('small',{text:bookCount(next)}))):null,
    !all.length?el('p',{class:'empty-note',text:S.fresh?'Nothing on your shelf yet. Add a book you are studying to check off each chapter and keep your notes with it.':'Loading...'}):null,
    next&&rest.length?el('h2',{class:'h2',text:'On your shelf'}):null,
    rest.map(b=>{
      const done=bookDone(b),n=bookNotes(b).length;
      return el('button',{type:'button',class:'bookrow',onclick:()=>openBook(b.id)},bookCover(b),
        el('span',{},el('b',{text:b.title}),el('small',{text:(b.toc.length&&done===b.toc.length?'Finished':bookCount(b))+(n?' · '+n+(n===1?' note':' notes'):'')}),pbar(done,b.toc.length)));
    }),
    el('a',{class:'linkcard',href:'https://www.jw.org/en/whats-new/',target:'_blank',rel:'noopener noreferrer'},
      el('span',{},el('b',{text:'See what’s new on jw.org'}),el('small',{text:'Download a new release as an EPUB, then add it here'})),svg(ICON_OUT))];
}
function addBookView(){
  const A=SH.add;
  const close=()=>{SH.add=null;renderShelf();window.scrollTo(0,0);};
  const head=[el('div',{class:'bar'},el('button',{type:'button',class:'link',onclick:close},'Back to my books')),el('h2',{class:'h2',text:'Add a book'})];
  const title=el('input',{type:'text',id:'nb-title',autocomplete:'off',maxlength:'200'});
  title.value=A.title;title.addEventListener('input',()=>{A.title=title.value;});
  const unit=el('select',{id:'nb-unit'},Object.keys(UNITS).map(u=>el('option',{value:u,text:UNITS[u][1][0].toUpperCase()+UNITS[u][1].slice(1)})));
  unit.value=A.unit;unit.addEventListener('change',()=>{A.unit=unit.value;});
  const msg=el('p',{class:'hint',role:'status',text:A.msg});
  const save=items=>{
    if(!A.title.trim()){A.msg='Give the book a title first.';msg.textContent=A.msg;title.focus();return;}
    if(!items.length){A.msg='Choose at least one chapter.';msg.textContent=A.msg;return;}
    const id=createItem('books',{title:A.title.trim(),unit:A.unit,toc:items.map((x,i)=>({id:'i'+(i+1),t:x.t,g:x.g||''}))});
    openBook(id);
  };
  if(A.items){
    const btn=el('button',{type:'button',class:'btn',onclick:()=>save(A.items.filter(x=>x.on))});
    const paint=()=>{const n=A.items.filter(x=>x.on).length;btn.textContent='Add to my shelf ('+n+')';};
    paint();
    return [head,labeled('Title',title),labeled('What it is divided into',unit),
      el('p',{class:'hint',text:'These came from the file. Untick anything you don’t want to check off, such as the title page.'}),
      el('div',{class:'pickrows'},A.items.map((x,i)=>{
        const cb=el('input',{type:'checkbox',id:'nb-'+i});cb.checked=x.on;cb.addEventListener('change',()=>{x.on=cb.checked;paint();});
        return el('div',{class:'checkrow'},cb,el('label',{for:'nb-'+i,text:x.t}));
      })),msg,el('div',{class:'actions'},btn)];
  }
  const file=el('input',{type:'file',id:'nb-file',accept:'.epub,application/epub+zip',class:'sr',tabindex:'-1','aria-hidden':'true'});
  const pick=el('button',{type:'button',class:'btn',onclick:()=>file.click()},'Choose EPUB file');
  file.addEventListener('change',async()=>{
    const f=file.files&&file.files[0];
    if(!f) return;
    pick.disabled=true;msg.textContent='Reading '+f.name+'...';
    try{
      const r=await readBookFile(f);
      if(SH.add!==A) return;
      Object.assign(A,r,{msg:''});
      renderShelf();
    }catch(e){
      msg.textContent=(e&&e.msg)||'Could not read that file. Make sure it is the EPUB version, or add the book by typing its title below.';
      pick.disabled=false;file.value='';
    }
  });
  const count=el('input',{type:'number',id:'nb-count',min:'1',max:'400',inputmode:'numeric'});
  count.value=A.count;count.addEventListener('input',()=>{A.count=count.value;});
  return [head,
    el('section',{class:'setsec'},el('h3',{text:'From a file'}),
      el('p',{text:'Download the publication from jw.org as an EPUB, then choose it here.'}),
      el('p',{class:'hint',text:'Only the title and the list of chapters are kept with your notes. The book itself is not saved or uploaded.'}),
      el('div',{class:'actions'},pick),file,msg),
    el('section',{class:'setsec'},el('h3',{text:'Without a file'}),labeled('Title',title),
      el('div',{class:'row2'},labeled('Divided into',unit),labeled('How many?',count)),
      el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>{
        const n=Math.floor(Number(A.count));
        if(!(n>=1&&n<=400)){msg.textContent='Enter how many, from 1 to 400.';count.focus();return;}
        const u=UNITS[A.unit][0];
        save(Array.from({length:n},(_,i)=>({t:u[0].toUpperCase()+u.slice(1)+' '+(i+1)})));
      }},'Add to my shelf')))];
}
function bookView(b){
  const done=bookDone(b),out=[],confirm=el('div',{class:'confirm',hidden:true},
    el('p',{text:'Take this book off your shelf? It goes to Trash with its notes, and you can restore it.'}),
    el('div',{class:'bar'},el('button',{type:'button',class:'btn danger',onclick:()=>{
      commitColl(COLL.lessons);COLL.lessons.draft=null;
      const gone=Object.assign(clone(b),{deletedAt:Date.now(),updatedAt:Date.now()});
      COLL.books.items[b.id]=gone;enqueue('books',b.id,clone(gone));
      SH.book=null;SH.item=null;renderShelf();window.scrollTo(0,0);
    }},'Remove'),el('button',{type:'button',class:'btn ghost',onclick:()=>{confirm.hidden=true;}},'Keep it')));
  out.push(el('div',{class:'bar'},el('button',{type:'button',class:'link',onclick:()=>{openBook(null);}},'Back to my books')),
    el('div',{class:'hero still'},bookCover(b,'lit'),el('span',{},el('b',{role:'heading','aria-level':'2',text:b.title}),el('small',{text:bookCount(b)}),pbar(done,b.toc.length))));
  const list=el('div',{class:'lessons'});
  let g='';
  b.toc.forEach(it=>{
    if(it.g!==g){g=it.g;if(g) list.append(el('h3',{class:'lessongroup',text:g}));}
    list.append(SH.item===it.id?lessonCard(b,it):lessonRow(b,it));
  });
  out.push(list,el('div',{class:'actions'},
    el('button',{type:'button',class:'btn ghost',onclick:()=>{
      const u=bookUnit(b,1);
      const more=Object.assign(clone(b),{updatedAt:Date.now()});
      more.toc.push({id:'x'+Date.now().toString(36),t:u[0].toUpperCase()+u.slice(1)+' '+(b.toc.length+1),g:''});
      COLL.books.items[b.id]=more;enqueue('books',b.id,clone(more));renderShelf();
    }},(b.unit==='article'?'Add an ':'Add a ')+bookUnit(b,1)),
    el('button',{type:'button',class:'btn danger',onclick:()=>{confirm.hidden=false;}},'Remove this book')),confirm);
  return out;
}
function doneBtn(b,it){
  const on=isDone(b,it);
  return el('button',{type:'button',class:'check',role:'checkbox','aria-checked':String(on),'aria-label':it.t+' done',onclick:()=>toggleLesson(b,it)},svg(ICON_CHECK));
}
function lessonRow(b,it){
  const l=lessonOf(b,it);
  return el('div',{class:'lesson'},doneBtn(b,it),
    el('button',{type:'button',class:'open','data-k':'open-'+it.id,'aria-expanded':'false',onclick:()=>openBook(b.id,it.id)},it.t,l&&lessonHasNotes(l)?el('small',{text:'Notes'}):null));
}
function lessonCard(b,it){
  const st=COLL.lessons,id=lessonId(b,it);
  if(!st.draft||st.draft.id!==id){
    commitColl(st);
    const now=Date.now();
    st.draft=st.items[id]?clone(st.items[id]):Object.assign(st.cfg.make(),{id:id,book:b.id,item:it.id,title:it.t,createdAt:now,updatedAt:0});
    st.base=clone(st.draft);st.open=id;
  }
  const q=el('button',{type:'button',class:'btn ghost'}),paintQ=()=>{
    const d=st.draft;q.hidden=!d.qSaved&&!d.question.trim();q.disabled=!!d.qSaved;q.textContent=d.qSaved?'Saved to Questions':'Save to Questions';};
  q.addEventListener('click',()=>{
    const d=st.draft;
    if(d.qSaved||!d.question.trim()) return;
    d.qSaved=createItem('questions',{text:d.question.trim(),ref:b.title+': '+it.t,fromDate:todayKey(),links:[{coll:'lessons',id:d.id}]});
    touchColl(st);paintQ();
  });
  paintQ();
  const before=b.toc.slice(0,b.toc.indexOf(it)).filter(x=>!isDone(b,x));
  return el('section',{class:'sun lessoncard',id:'lessonCard'},
    el('div',{class:'lesson'},doneBtn(b,it),el('button',{type:'button',class:'open','data-k':'open-'+it.id,'aria-expanded':'true',onclick:()=>{commitColl(st);st.draft=null;st.open=null;SH.item=null;renderShelf();}},it.t)),
    LESSON_FIELDS.map(f=>mkControl(f,'ls',(prop,val)=>{st.draft[prop]=val;touchColl(st);if(prop==='question') paintQ();})),
    el('div',{class:'actions'},q,
      before.length?el('button',{type:'button',class:'btn ghost',onclick:()=>{before.forEach(x=>setLesson(b,x,l=>{l.done='earlier';}));renderShelf();}},'I already finished the '+(before.length===1?'one':before.length)+' before this'):null));
}
function setLesson(b,it,change){
  const st=COLL.lessons,id=lessonId(b,it),now=Date.now(),open=st.draft&&st.draft.id===id;
  const l=open?st.draft:st.items[id]?clone(st.items[id]):Object.assign(st.cfg.make(),{id:id,book:b.id,item:it.id,title:it.t,createdAt:now});
  change(l);
  l.updatedAt=now;
  if(open){touchColl(st);commitColl(st);}
  else{const base=st.base;saveLesson(st.items[id],l);st.base=base;}
}
/* Finishing a chapter also checks off Personal study for today, unless it was done already;
   taking the tick back undoes that, as long as nothing else was written there. */
function toggleLesson(b,it){
  const on=!isDone(b,it),label=b.title+': '+it.t;
  setLesson(b,it,l=>{l.done=on?todayKey():'';});
  creditStudy(on?label:null,label);
  renderShelf();
}
/* If today's own entry has not arrived yet, the tick waits for it (see onDays) instead of
   being saved over what is already there. */
function creditStudy(done,undone){
  if(!S.daysLoaded||(!S.fresh&&navigator.onLine)){S.studyCredit=done;return;}
  S.studyCredit=null;
  const t=todayKey();
  if(draft.date!==t) goTo(t);
  const s=draft.study;
  if(done){
    if(s.done) return;
    s.done=true;if(!s.ref.trim()) s.ref=done;
  }else{
    if(!s.done||s.ref!==undone||['note','apply','question'].some(p=>s[p].trim())) return;
    const other=activeItems(COLL.lessons).find(l=>l.done===t);
    if(other) s.ref=COLL.books.items[other.book].title+': '+other.title; else{s.done=false;s.ref='';}
  }
  s.updatedAt=Date.now();touchDay();commitDay();
  paintHabits();renderToday();
}
/* Today, under Study: pick up the book you are in */
function renderNextBook(){if($('title-study')) paintCard('study');}
/* Reads an EPUB's title and table of contents: the navigation page (EPUB 3) or toc.ncx (EPUB 2) */
const FRONT_MATTER=/^(cover( page)?|title page.*|(table of )?contents|.*publishers[’'] page.*|copyright.*|page navigation|landmarks|(list of )?illustrations|(subject |scripture )?index)$/i;
async function readBookFile(file){
  const buf=await file.arrayBuffer();
  const meta=await readZipText(buf,/(\.opf|\.ncx|META-INF\/container\.xml)$/i);
  const xml=t=>new DOMParser().parseFromString(t,'application/xml');
  const byTag=(n,t)=>Array.from(n.getElementsByTagNameNS('*',t));
  const resolve=(base,href)=>{
    const parts=base.split('/').slice(0,-1);
    let h=String(href||'').split('#')[0];
    try{h=decodeURIComponent(h);}catch(e){}
    h.split('/').forEach(x=>{if(x==='..') parts.pop();else if(x&&x!=='.') parts.push(x);});
    return parts.join('/');
  };
  const root=meta.get('META-INF/container.xml'),named=root&&byTag(xml(root),'rootfile').map(x=>x.getAttribute('full-path'))[0];
  const opfPath=meta.has(named)?named:Array.from(meta.keys()).find(k=>/\.opf$/i.test(k));
  if(!opfPath) throw {msg:'That file is not an EPUB book.'};
  const opf=xml(meta.get(opfPath)),title=dtClean((byTag(opf,'title')[0]||{}).textContent);
  const items=byTag(opf,'item'),nav=items.find(x=>/(^|\s)nav(\s|$)/.test(x.getAttribute('properties')||''));
  let tree=[];
  if(nav){
    const path=resolve(opfPath,nav.getAttribute('href')),txt=(await readZipText(buf,{test:n=>n===path})).get(path);
    if(txt){
      let doc=new DOMParser().parseFromString(txt,'application/xhtml+xml');
      if(doc.getElementsByTagName('parsererror').length) doc=new DOMParser().parseFromString(txt,'text/html');
      const navs=byTag(doc,'nav'),toc=navs.find(n=>/(^|\s)toc(\s|$)/.test(n.getAttribute('epub:type')||''))||navs[0];
      const walk=ol=>Array.from(ol.children).filter(x=>x.localName==='li').map(li=>{
        const sub=Array.from(li.children).find(x=>x.localName==='ol'),lab=Array.from(li.children).find(x=>x!==sub);
        const a=lab&&(lab.localName==='a'?lab:lab.querySelector('a'));
        const img=lab&&lab.querySelector('img[alt]');
        return {t:dtClean(lab&&lab.textContent)||dtClean(img&&img.getAttribute('alt')),file:a?resolve(path,a.getAttribute('href')):'',kids:sub?walk(sub):[]};
      });
      const ol=toc&&byTag(toc,'ol')[0];
      if(ol) tree=walk(ol);
    }
  }
  const ncxPath=Array.from(meta.keys()).find(k=>/\.ncx$/i.test(k));
  if(!tree.length&&ncxPath){
    const map=byTag(xml(meta.get(ncxPath)),'navMap')[0];
    const walk=n=>Array.from(n.children).filter(x=>x.localName==='navPoint').map(p=>{
      const own=t=>Array.from(p.children).find(x=>x.localName===t),c=own('content');
      return {t:dtClean((own('navLabel')||{}).textContent),file:c?resolve(ncxPath,c.getAttribute('src')):'',kids:walk(p)};
    });
    if(map) tree=walk(map);
  }
  /* headings inside a chapter's own page are not chapters; a part with chapters becomes a heading */
  const out=[];
  const files=new Set(),seeFiles=n=>{if(n.file) files.add(n.file);n.kids.forEach(seeFiles);};
  tree.forEach(seeFiles);
  const outside=(n,f)=>n.kids.some(k=>k.file!==f||outside(k,f));
  const flat=(n,g)=>{
    const kids=!n.file||files.size<2||outside(n,n.file)?n.kids:[];
    if(kids.length) kids.forEach(k=>flat(k,n.t||g));
    else if(n.t) out.push({t:n.t.slice(0,200),g:g.slice(0,120),on:!FRONT_MATTER.test(n.t)});
  };
  tree.forEach(n=>flat(n,''));
  if(!out.length) throw {msg:'Could not find a list of chapters in that file. You can add the book by typing its title below.'};
  if(out.length>400) out.length=400;
  const most=re=>out.filter(x=>re.test(x.t)).length>out.length/3;
  const unit=most(/^lesson\b/i)?'lesson':most(/^(study )?article\b/i)||/watchtower|awake/i.test(title)?'article':most(/^section\b/i)?'section':'chapter';
  return {title:title||file.name.replace(/\.epub$/i,''),unit:unit,items:out};
}

/* ---------- Bible read-through ---------- */
const BOOKS=[['Genesis',50],['Exodus',40],['Leviticus',27],['Numbers',36],['Deuteronomy',34],['Joshua',24],['Judges',21],['Ruth',4],['1 Samuel',31],['2 Samuel',24],['1 Kings',22],['2 Kings',25],['1 Chronicles',29],['2 Chronicles',36],['Ezra',10],['Nehemiah',13],['Esther',10],['Job',42],['Psalms',150],['Proverbs',31],['Ecclesiastes',12],['Song of Solomon',8],['Isaiah',66],['Jeremiah',52],['Lamentations',5],['Ezekiel',48],['Daniel',12],['Hosea',14],['Joel',3],['Amos',9],['Obadiah',1],['Jonah',4],['Micah',7],['Nahum',3],['Habakkuk',3],['Zephaniah',3],['Haggai',2],['Zechariah',14],['Malachi',4],
  ['Matthew',28],['Mark',16],['Luke',24],['John',21],['Acts',28],['Romans',16],['1 Corinthians',16],['2 Corinthians',13],['Galatians',6],['Ephesians',6],['Philippians',4],['Colossians',4],['1 Thessalonians',5],['2 Thessalonians',3],['1 Timothy',6],['2 Timothy',4],['Titus',3],['Philemon',1],['Hebrews',13],['James',5],['1 Peter',5],['2 Peter',3],['1 John',5],['2 John',1],['3 John',1],['Jude',1],['Revelation',22]];
const NT_START=39;
const TOTAL_CH=BOOKS.reduce((a,b)=>a+b[1],0);
const B={ui:null,sec:'ot',open:null};

/* ---------- weekly reading plan ----------
   Chapters are numbered 0..1188 across the whole Bible. A suggested week stops just before
   a new book or a new section of the story, close to your usual pace. */
const CH_START=[];
BOOKS.reduce((a,b)=>{CH_START.push(a);return a+b[1];},0);
const SECTION_STARTS={
  'Genesis':[3,6,12,18,21,25,29,32,37,42,46],'Exodus':[5,12,16,19,25,32,35],'Leviticus':[8,11,16,18,23,26],
  'Numbers':[5,9,13,16,20,26,31],'Deuteronomy':[5,12,19,27,31],'Joshua':[6,13,22],'Judges':[3,6,10,13,17],
  '1 Samuel':[4,8,13,16,21,28],'2 Samuel':[6,11,13,19,22],'1 Kings':[5,9,12,17,20],'2 Kings':[5,9,14,18,21,24],
  '1 Chronicles':[10,17,22],'2 Chronicles':[10,21,29,33],'Ezra':[7],'Nehemiah':[8],'Esther':[5],
  'Job':[4,15,22,32,38],'Proverbs':[10,22,25,30],'Isaiah':[7,13,24,28,36,40,49,58],
  'Jeremiah':[7,11,21,26,30,34,40,46],'Ezekiel':[4,12,25,33,40],'Daniel':[7],
  'Matthew':[5,8,11,14,19,24,26],'Mark':[5,9,11,14],'Luke':[5,9,13,18,22],'John':[5,9,13,18],
  'Acts':[6,10,13,16,21,27],'Romans':[6,9,12],'1 Corinthians':[7,12],'2 Corinthians':[8,10],'Hebrews':[7,11],'Revelation':[4,12,17]
};
const gIndex=(bi,ch)=>CH_START[bi]+ch-1;
function gPos(g){let bi=BOOKS.length-1;while(CH_START[bi]>g) bi--;return {bi:bi,ch:g-CH_START[bi]+1};}
function goodStart(g){
  if(g>=TOTAL_CH) return true;
  const p=gPos(g),name=BOOKS[p.bi][0];
  if(p.ch===1||name==='Psalms') return true;
  const s=SECTION_STARTS[name];
  return !!(s&&s.indexOf(p.ch)>=0);
}
function rangeLabel(a,b){
  const parts=[];
  for(let g=a;g<=b;){
    const p=gPos(g),last=Math.min(b,CH_START[p.bi]+BOOKS[p.bi][1]-1),c2=gPos(last).ch;
    parts.push(BOOKS[p.bi][0]+' '+(p.ch===c2?p.ch:p.ch+'-'+c2));
    g=last+1;
  }
  return parts.join('; ');
}
function refChapters(text){
  const out=[];
  parseRef(text).out.forEach(o=>o.chapters.forEach(c=>out.push(gIndex(o.bi,c))));
  return out;
}
function weekDoc(k){return (WK.draft&&WK.draft.start===k)?WK.draft:WK.map[k];}
function planPace(weekStart){
  const ns=[];
  for(let i=1;i<=6&&ns.length<4;i++){
    const w=weekDoc(keyOf(addDays(parseKey(weekStart),-7*i)));
    const n=w&&w.myReading?refChapters(w.myReading).length:0;
    if(n) ns.push(n);
  }
  return ns.length?ns.reduce((a,b)=>a+b,0)/ns.length:6;
}
/* ---------- where you are, from what you marked as read ----------
   read says which chapters are read; log says when each one was marked, one entry per chapter, so
   ticks made on two devices are added together instead of replacing each other. */
const refMemo=new Map();
function refList(text){
  const t=String(text||'');
  if(!refMemo.has(t)){if(refMemo.size>4000) refMemo.clear();refMemo.set(t,Array.from(new Set(refChapters(t))));}
  return refMemo.get(t);
}
/* small answers that are asked for many times while one screen is drawn */
let placeMemo={};
function memo(key,make){
  if(!(key in placeMemo)){placeMemo[key]=make();Promise.resolve().then(()=>{placeMemo={};});}
  return placeMemo[key];
}
const noon=k=>parseKey(k).getTime()+43200000;
/* older ticks have no date of their own; the day that names the chapter tells when */
const refDates=()=>memo('dates',()=>{
  const o={},m=eff();
  Object.keys(m).forEach(k=>{const b=m[k].bible;if(b&&b.done&&nz(b.ref)) refList(b.ref).forEach(g=>{if(!o[g]||o[g]<k) o[g]=k;});});
  return o;
});
/* when a chapter was last read, or 0 when nobody knows */
function whenRead(g){
  if(!isRead(g)) return 0;
  const t=Math.max(S.bible.again[g]||0,S.bible.log[g]||0);
  if(t>2) return t;
  const k=refDates()[g];
  return k?noon(k):0;
}
const dayRead=g=>{const t=whenRead(g);return t?keyOf(new Date(t)):'';};
/* Starting again at a place already read: those chapters wait to be read again, and stay read. */
const rereading=g=>S.bible.reread&&S.bible.start!=null&&g>=S.bible.start&&Math.max(S.bible.again[g]||0,S.bible.log[g]||0)<S.bible.startAt;
/* weeks before the one you started again in keep their ticks */
const startWeek=()=>S.bible.startWeek||mondayOf(keyOf(new Date(S.bible.startAt||0)));
function chRead(g,wk){return isRead(g)&&!(rereading(g)&&(!wk||wk>=startWeek()));}
/* a day from before the reading was started again */
const beforeStart=k=>!!S.bible.reread&&S.bible.startAt>0&&k<keyOf(new Date(S.bible.startAt));
const readOn=(g,k)=>isRead(g)&&([S.bible.log[g],S.bible.again[g]].some(t=>t>2&&keyOf(new Date(t))===k)||(!(S.bible.log[g]>2)&&refDates()[g]===k));
/* an untick always counts as later than the tick it takes back, even when another device's clock is ahead */
const untickAt=(g,now)=>-Math.max(now,(S.bible.log[g]||0)+1);
/* Marks chapters read or unread and saves only those. k is the day they were read, today if left
   out. Undoing a second reading brings back the first one; it never makes a chapter unread. */
function markRead(gs,on,k){
  const now=Date.now(),at=k&&k!==todayKey()?noon(k):now,patch={read:{},log:{},again:{}};
  gs.forEach(g=>{
    const p=gPos(g),i=String(p.bi),set=new Set(S.bible.read[i]||[]);
    if(on){
      if(!set.has(p.ch)){set.add(p.ch);patch.log[g]=at;}
      else if(rereading(g)) patch.again[g]=Math.max(at,S.bible.startAt);
      else if(!whenRead(g)) patch.log[g]=at;
      else return;
    }else if(S.bible.reread&&S.bible.again[g]&&S.bible.again[g]>=S.bible.startAt) patch.again[g]=0;
    else if(set.has(p.ch)){set.delete(p.ch);patch.log[g]=untickAt(g,now);}
    else return;
    Object.assign(S.bible.log,patch.log);Object.assign(S.bible.again,patch.again);
    if(set.has(p.ch)!==isRead(g)){
      patch.read[i]=Array.from(set).sort((a,b)=>a-b);
      if(set.size) S.bible.read[i]=patch.read[i].slice(); else delete S.bible.read[i];
    }
  });
  if(on&&S.bible.stop&&gs.includes(S.bible.stop.g)){S.bible.stop=null;patch.stop={g:-1,v:0,at:now};}
  /* an empty part would wipe the saved one */
  ['read','log','again'].forEach(x=>{if(!Object.keys(patch[x]).length) delete patch[x];});
  if(Object.keys(patch).length) saveBible(patch);
}
/* every chapter that was ever in one of your own weekly plans */
const plannedSet=()=>memo('planned',()=>{
  const set=new Set();
  Object.keys(WK.map).concat(WK.draft?[WK.draft.start]:[]).forEach(k=>{const w=weekDoc(k);if(w) refList(myPlan(w)).forEach(g=>set.add(g));});
  return set;
});
/* Where you left off: the chapter read most recently on this path. A chapter read for something
   else, such as the Workbook, does not move your place in the whole Bible. */
const myPlace=()=>memo('place',()=>{
  const path=readPath(),cur=mondayOf(todayKey());
  let mine=[];
  for(let g=0;g<TOTAL_CH;g++) if(isRead(g)) mine.push(g);
  if(path==='whole'){
    const from=new Set(plannedSet());if(S.bible.start!=null) from.add(S.bible.start);
    const run=new Set();
    mine.forEach(g=>{if(from.has(g)||run.has(g-1)) run.add(g);});
    if(run.size) mine=mine.filter(g=>run.has(g));
  }else if(path==='workbook'){
    const near=new Set([cur,nextWeekKey(cur,-1)].flatMap(k=>refList(pathText(k))));
    mine=mine.filter(g=>near.has(g));
  }
  let last=-1,ts=0;
  mine.forEach(g=>{const t=whenRead(g);if(last<0||t>=ts){last=g;ts=t;}});
  const day=ts?keyOf(new Date(ts)):'',same=new Set(mine.filter(g=>day&&dayRead(g)===day));
  while(same.has(last+1)) last++;
  let first=last;
  while(same.has(first-1)) first--;
  return {last:last,ts:ts,day:day,chs:last<0?[]:Array.from({length:last-first+1},(_,i)=>first+i)};
});
/* what is still to read from a place, in order, then round again after Revelation */
function ahead(from,again){
  const out=[];
  /* again: true reads everything from here again, false skips whatever was ever read */
  for(let g=from;g<TOTAL_CH;g++) if(again||!(again===false?isRead(g):chRead(g))) out.push(g);
  for(let g=0;g<from;g++) if(!isRead(g)) out.push(g);
  return out;
}
/* "Genesis 48-50; Exodus 1" keeping the order it is given */
function seqLabel(gs){
  const out=[];
  for(let i=0;i<gs.length;){let j=i;while(j+1<gs.length&&gs[j+1]===gs[j]+1) j++;out.push(rangeLabel(gs[i],gs[j]));i=j+1;}
  return out.join('; ');
}
/* Chapters for one week: on from where you left off (or o.from, a place you are choosing), stopping
   at a natural break near your usual pace. o.lead are chapters carried over, which come first. */
function suggestReading(wk,o){
  o=o||{};
  const cur=mondayOf(todayKey()),skip=new Set(),lead=o.lead||[],here=myPlace();
  let from=S.bible.start!=null&&S.bible.startAt>here.ts?S.bible.start:here.last+1;
  if(o.from!=null) from=o.from;
  else for(let k=cur;k<wk;k=nextWeekKey(k)){
    const chs=refList(myPlan(weekDoc(k)));
    chs.forEach(g=>skip.add(g));
    if(chs.length) from=chs[chs.length-1]+1;
  }
  if(from>=TOTAL_CH) from=0;
  const list=lead.concat(ahead(from,o.again).filter(g=>!skip.has(g)&&!lead.includes(g)));
  if(!list.length) return null;
  /* a plan made late in the week is only for the days that are left */
  const pace=goalPace(wk)||planPace(wk),n=Math.max(1,wk===cur?pace*(7-dayIndex())/7:pace);
  const lo=Math.max(1,lead.length,n<3?1:2,Math.round(n*.6)),hi=Math.max(lo,Math.round(n*1.5));
  const gap=L=>L===list.length||list[L]!==list[L-1]+1||goodStart(list[L]);
  let best=null;
  for(let L=lo;L<=hi&&L<=list.length;L++){
    if(!gap(L)) continue;
    const score=Math.abs(L-n)+(gPos(list[L-1]).bi!==gPos(list[0]).bi?2:0);
    if(!best||score<best.score) best={L:L,score:score};
  }
  const L=best?best.L:Math.min(Math.max(lo,Math.round(n)),list.length);
  return {chs:list.slice(0,L),text:seqLabel(list.slice(0,L)),next:L<list.length?rangeLabel(list[L],list[L]):'',clean:!!best,pace:pace};
}
const dayIndex=()=>(new Date().getDay()+6)%7;
/* The week's chapters day by day, as things stand on the day "as of". Days before it show what was
   read then. What is left is spread evenly from that day on, so a missed day just thins out over
   the rest of the week. The day itself keeps its share as its chapters are ticked. */
function planDays(wk,text,asOf){
  const t=todayKey(),end=keyOf(addDays(parseKey(wk),6)),chs=refList(text),days=weekDays(wk);
  asOf=asOf||t;
  if(asOf<wk) asOf=wk;
  const share=days.map(()=>[]),ai=asOf>end?7:days.indexOf(asOf);
  for(let i=0;i<Math.min(ai,7);i++) share[i]=chs.filter(g=>chRead(g,wk)&&dayRead(g)===days[i]);
  if(ai<7&&beforeStart(asOf)) share[ai]=chs.filter(g=>readOn(g,asOf));
  else if(ai<7){
    const mine=chs.filter(g=>chRead(g,wk)&&dayRead(g)===asOf),open=chs.filter(g=>!chRead(g,wk)),later=asOf<t?chs.filter(g=>chRead(g,wk)&&dayRead(g)>asOf):[];
    const quota=Math.ceil((mine.length+open.length+later.length)/(7-ai));
    const now=new Set(mine.concat(open.slice(0,Math.max(0,quota-mine.length))));
    share[ai]=chs.filter(g=>now.has(g));
    let rest=open.filter(g=>!now.has(g));
    for(let i=ai+1;i<7;i++){const n=Math.ceil(rest.length/(7-i));share[i]=rest.slice(0,n);rest=rest.slice(n);}
  }
  return days.map((k,i)=>({k:k,chs:share[i],label:seqLabel(share[i])}));
}
function todayPlan(k){
  const wk=mondayOf(k),txt=pathText(wk);
  if(!txt) return null;
  const day=planDays(wk,txt,k<todayKey()?k:null).find(d=>d.k===k);
  return {week:txt,today:day?day.label:''};
}
function isRead(g){const p=gPos(g);return (S.bible.read[String(p.bi)]||[]).indexOf(p.ch)>=0;}
/* the reading plan's choices, folded up inside the Bible reading stop */
function planTools(){
  const wk=S.weekSel,path=readPath(),kids=[pathPicker()],t=todayKey();
  if(path==='topics'){kids.push(topicGrid());return kids;}
  if(path==='workbook'){
    const own=nz(WK.draft.reading),shared=!own&&sharedReading(wk,true);
    const inp=el('input',{type:'text',id:'wbReading',autocomplete:'off',placeholder:shared?shared.text:'For example, Isaiah 58-59'});
    inp.value=WK.draft.reading||'';
    inp.addEventListener('input',()=>{if(WK.id!==wk){renderPath(true);return;}WK.draft.reading=inp.value;WK.touch();renderPath();paintControl(WEEK_FLAT.find(f=>f.prop==='reading'),'df-week',WK.draft.reading,true,WK.draft);});
    inp.addEventListener('change',shareReading);
    kids.push(labeled("This week's Meeting Workbook reading",inp),
      el('p',{class:'hint'},shared?['Using ',el('b',{text:shared.text}),' from ',el('b',{text:shared.name||'your group'}),'. Type your own to change it.']
        :'Shared with your groups, so only one person needs to enter it each week.'));
  }else{
    const inp=el('input',{type:'text',id:'myReading',autocomplete:'off',placeholder:'For example, Genesis 12-17'});
    inp.value=WK.draft.myReading||'';
    inp.addEventListener('input',()=>{if(WK.id!==wk){renderPath(true);return;}WK.draft.myReading=inp.value;WK.touch();renderPath();});
    kids.push(labeled('Reading for this week',inp));
  }
  const box=path==='workbook'?'carry':'carryW';
  if(nz(WK.draft[box])) kids.push(el('p',{class:'hint'},'Carried over: ',el('b',{text:nz(WK.draft[box])}),'. ',el('button',{type:'button',class:'link',onclick:()=>{setWeek(wk,{[box]:''});renderToday();renderPath(true);}},'Take it out')));
  const txt=pathText(wk);
  /* what comes after this week */
  const nk=keyOf(addDays(parseKey(wk),7)),nw=weekDoc(nk),planned=myPlan(nw);
  const up=planned?{text:planned}:suggestReading(nk);
  if(path==='whole'&&txt&&up&&up.text) kids.push(el('p',{class:'upnext'},
    el('span',{text:planned?'Next week: ':'Up next: '}),el('b',{text:up.text}),' ',
    nk<=keyOf(addDays(parseKey(mondayOf(t)),7))?el('button',{type:'button',class:'link',onclick:()=>openStop('read',nk)},planned?'Open':'Plan next week'):null));
  return kids;
}

/* which topic readings are done, and the day each was ticked: {"0":"2026-11-10"} */
function normTopicDone(v){
  const o={};
  if(v&&typeof v==='object'&&!Array.isArray(v)) Object.keys(v).forEach(i=>{if(/^\d$/.test(i)&&/^\d{4}-\d\d-\d\d$/.test(String(v[i]))) o[i]=v[i];});
  return o;
}
function normBible(v){
  const o={read:{},rounds:Number(v&&v.rounds)||0,updatedAt:Number(v&&v.updatedAt)||0,goal:/^\d{4}-12-31$/.test(String(v&&v.goal||''))?v.goal:'',
    path:PATHS.some(x=>x[0]===(v&&v.path))?v.path:'whole',
    topic:TOPICS.some(t=>t.id===(v&&v.topic))?v.topic:'',
    topicStart:/^\d{4}-\d\d-\d\d$/.test(String(v&&v.topicStart||''))?v.topicStart:'',
    topicDone:normTopicDone(v&&v.topicDone),
    memorial:!(v&&v.memorial===false),
    start:null,startAt:0,startWeek:'',reread:!!(v&&v.reread),log:{},again:{},stop:null};
  const place=g=>Number.isInteger(g)&&g>=0&&g<TOTAL_CH;
  if(v&&place(v.start)&&Number(v.startAt)>0){o.start=v.start;o.startAt=Number(v.startAt);if(/^\d{4}-\d\d-\d\d$/.test(String(v.startWeek||''))) o.startWeek=v.startWeek;}
  if(v&&v.stop&&place(v.stop.g)&&v.stop.v>=1&&v.stop.v<=176) o.stop={g:v.stop.g,v:Math.round(v.stop.v),at:Number(v.stop.at)||0};
  ['log','again'].forEach(x=>{const m=(v&&v[x])||{};Object.keys(m).forEach(g=>{if(/^\d+$/.test(g)&&place(Number(g))&&isFinite(m[g])&&m[g]!==null&&m[g]!=='') o[x][g]=Number(m[g]);});});
  const r=(v&&v.read)||{};
  BOOKS.forEach((b,i)=>{
    const a=Array.isArray(r[String(i)])?r[String(i)]:[];
    const set=new Set(a.map(Number).filter(n=>n>=1&&n<=b[1]));
    /* the dated entries have the last word, so a tick from another device is never lost */
    for(let c=1;c<=b[1];c++){const t=o.log[CH_START[i]+c-1];if(t>0) set.add(c);else if(t<0) set.delete(c);}
    if(set.size) o.read[String(i)]=Array.from(set).sort((x,y)=>x-y);
  });
  return o;
}
function countRead(){return Object.values(S.bible.read).reduce((a,x)=>a+x.length,0);}
/* A change made here may reach the account after another device's. Before it is sent, and while it
   waits, it is fitted onto what the account holds now: only the chapters ticked or unticked here
   change, so an out-of-date copy never takes chapters away. In the log 1 is a chapter from before
   dates were kept and 2 a whole book marked at once. */
function rebaseBible(data,server){
  if(!data||!server) return data;
  const out=clone(data),log=out.log||{},has=normBible(server);
  Object.keys(log).forEach(g=>{const s=has.log[g]||0,t=log[g];if(t===1?s!==0||!(has.read[String(gPos(Number(g)).bi)]||[]).includes(gPos(Number(g)).ch):t===2?s>0:t<0&&s>-t) delete log[g];});
  Object.keys(out.read||{}).forEach(i=>{
    const set=new Set(has.read[i]||[]);
    for(let c=1;c<=BOOKS[i][1];c++){const t=log[CH_START[i]+c-1];if(t>0) set.add(c);else if(t<0) set.delete(c);}
    out.read[i]=Array.from(set).sort((a,b)=>a-b);
  });
  if(out.log&&!Object.keys(log).length) delete out.log;
  return out;
}
window.DSL.rebase=(x,server)=>x.coll==='progress'&&x.id==='bible'?rebaseBible(x.data,server):x.data;
/* patch is what changed; without it the whole record is replaced */
function saveBible(patch){
  const at=S.bible.updatedAt=Date.now();
  placeMemo={};
  setStatus('Saving...');
  enqueue('progress','bible',clone(S.bible),patch?Object.assign({},patch,{updatedAt:at}):null);
  try{if(window.SLG) window.SLG.progressChanged();}catch(e){}
}
function setBookRead(i,set){
  if(!bibleReady()) return;
  const had=S.bible.read[String(i)]||[],all=Array.from({length:BOOKS[i][1]},(_,c)=>c+1);
  const gone=had.filter(c=>!set.has(c)).map(c=>gIndex(i,c)),add=all.filter(c=>set.has(c)&&!had.includes(c)).map(c=>gIndex(i,c));
  if(add.length>1){
    /* a whole book marked at once was read some other time, so it has no date */
    const patch={read:{[i]:Array.from(set).sort((a,b)=>a-b)},log:{}};
    add.forEach(g=>{patch.log[g]=2;});
    S.bible.read[String(i)]=patch.read[i].slice();Object.assign(S.bible.log,patch.log);
    if(S.bible.stop&&add.includes(S.bible.stop.g)){S.bible.stop=null;patch.stop={g:-1,v:0,at:Date.now()};}
    saveBible(patch);
  }else if(add.length) markRead(add,true);
  if(gone.length) unread(gone);
  noteReading(gone.length?gone:null);
  renderBible();
}
/* taking a chapter off the read-through itself, whatever pass it was read in */
function unread(gs){
  const now=Date.now(),patch={read:{},log:{},again:{}};
  gs.forEach(g=>{const p=gPos(g),i=String(p.bi),left=(S.bible.read[i]||[]).filter(c=>c!==p.ch);
    patch.read[i]=left;patch.log[g]=S.bible.log[g]=untickAt(g,now);patch.again[g]=S.bible.again[g]=0;
    if(left.length) S.bible.read[i]=left.slice(); else delete S.bible.read[i];});
  saveBible(patch);
}
/* false until the saved read-through has arrived, so an early tap can never replace it with a blank one */
function bibleReady(){
  if(S.bibleSeen) return true;
  setStatus('Still loading your entries. Try again in a moment.');
  return false;
}
function toggleCh(i,ch){
  const cur=new Set(S.bible.read[String(i)]||[]);
  if(cur.has(ch)) cur.delete(ch); else cur.add(ch);
  setBookRead(i,cur);
}
function newRound(){
  if(!bibleReady()) return;
  S.bible.rounds=(S.bible.rounds||0)+1;
  Object.assign(S.bible,{read:{},log:{},again:{},start:null,startAt:0,startWeek:'',reread:false,stop:null});
  saveBible();
  renderBible();
}
/* ---------- read-through: where you are and when you'll finish ---------- */
const WEEK_MS=7*86400000;
/* the next chapter on from where you left off */
function firstUnread(){const s=S.bible.start!=null&&S.bible.startAt>myPlace().ts?S.bible.start:myPlace().last+1,a=ahead(s>=TOTAL_CH?0:s);return a.length?a[0]:TOTAL_CH;}
/* chapters a week needed to finish by the goal date, or 0 when there is no goal */
function goalPace(fromWeek){
  const goal=S.bible.goal;
  if(!goal) return 0;
  const left=TOTAL_CH-countRead();
  const weeks=Math.max(1,(new Date(goal+'T23:59:59')-parseKey(fromWeek||mondayOf(todayKey())))/WEEK_MS);
  return left>0?Math.ceil(left/weeks):0;
}
function finishDate(pace){
  const left=TOTAL_CH-countRead();
  if(left<=0||!pace) return null;
  return new Date(Date.now()+Math.ceil(left/pace)*WEEK_MS);
}
function hadPlans(){
  for(let i=1;i<=6;i++){const w=weekDoc(keyOf(addDays(parseKey(mondayOf(todayKey())),-7*i)));if(w&&refChapters(w.myReading||'').length) return true;}
  return false;
}
function renderFinish(box){
  const total=countRead(),pct=total/TOTAL_CH*100;
  const nxt=firstUnread();
  const pace=planPace(mondayOf(todayKey())),guess=!hadPlans();
  const when=finishDate(pace);
  const monthYear=d=>d.toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const where=total===0?'Start with Genesis 1.':nxt>=TOTAL_CH?'You have read every chapter.':(myPlace().last>=0?'You left off after '+rangeLabel(myPlace().last,myPlace().last)+'. ':'')+'Next up: '+rangeLabel(nxt,nxt)+'.';
  box.append(el('section',{class:'rtcard'},
    el('p',{class:'cap',text:'Reading the whole Bible'}),
    el('p',{class:'rtbig'},String(total)+' ',el('small',{text:'of '+TOTAL_CH.toLocaleString()+' chapters'})),
    el('div',{class:'pbar big',role:'img','aria-label':Math.round(pct)+' percent read'},el('i',{style:'width:'+Math.max(pct,total?0.8:0)+'%'})),
    el('p',{style:'margin:0',text:where+(S.bible.rounds?' Read-throughs finished: '+S.bible.rounds+'.':'')})));
  if(total<TOTAL_CH){
    const y=new Date().getFullYear();
    const sel=el('select',{id:'rtgoal'},[['','No goal']].concat([0,1,2,3,4].map(i=>[(y+i)+'-12-31','End of '+(y+i)])).map(o=>el('option',{value:o[0],text:o[1]})));
    sel.value=S.bible.goal||'';
    sel.addEventListener('change',()=>{if(!bibleReady()){sel.value=S.bible.goal||'';return;}S.bible.goal=sel.value;saveBible({goal:sel.value});renderBible();});
    const need=goalPace();
    box.append(el('section',{class:'rtcard key'},
      el('p',{class:'cap',text:'When you\'ll finish'}),
      el('p',{class:'rtwhen',text:when?'Around '+monthYear(when):'Keep reading to see a date'}),
      el('p',{class:'hint',text:guess?'Based on about 6 chapters a week, a starting guess. Plan a few weeks under Week, My Bible reading, and this will use your real pace.'
        :'At your pace of about '+Math.round(pace)+' chapters a week, from your last few planned weeks.'}),
      el('div',{class:'field'},el('label',{for:'rtgoal',text:'Want to finish by a certain date?'}),sel),
      S.bible.goal?el('div',{class:'rtnote'},'To finish by the ',el('b',{text:'end of '+S.bible.goal.slice(0,4)}),', read about ',el('b',{text:need+' chapters a week'}),
        ', roughly '+(need/7<1?'1 a day on most days':Math.floor(need/7)+(need%7?' to '+Math.ceil(need/7):'')+' a day')+'. Next week\'s suggested reading grows to match.'):null));
  }
  const otRead=BOOKS.slice(0,NT_START).reduce((a,b,i)=>a+(S.bible.read[String(i)]||[]).length,0);
  const otTotal=CH_START[NT_START];
  box.append(el('section',{class:'rtcard'},el('p',{class:'cap',text:'By section'}),
    el('div',{class:'stat'},el('span',{text:'Hebrew-Aramaic Scriptures'}),el('b',{text:otRead+' / '+otTotal})),
    el('div',{class:'pbar'},el('i',{style:'width:'+(100*otRead/otTotal)+'%'})),
    el('div',{class:'stat'},el('span',{text:'Christian Greek Scriptures'}),el('b',{text:(total-otRead)+' / '+(TOTAL_CH-otTotal)})),
    el('div',{class:'pbar'},el('i',{style:'width:'+(100*(total-otRead)/(TOTAL_CH-otTotal))+'%'}))));
  const recent=[];
  for(let i=0;i<8&&recent.length<3;i++){
    const k=keyOf(addDays(parseKey(mondayOf(todayKey())),-7*i)),w=weekDoc(k),chs=refList(myPlan(w));
    if(chs.length) recent.push(el('div',{class:'stat'},el('span',{text:fmtShort(parseKey(k))+' – '+fmtShort(addDays(parseKey(k),6))}),
      el('span',{text:myPlan(w)+' · '+chs.filter(isRead).length+' of '+chs.length})));
  }
  if(recent.length) box.append(el('section',{class:'rtcard'},el('p',{class:'cap',text:'Recent weeks'}),recent));
}
function renderBible(){
  const box=B.ui;
  if(!box) return;
  box.replaceChildren();
  if(B.open!==null){renderBook(box);return;}
  const total=countRead();
  box.append(el('h2',{class:'sect',text:'Bible read-through'}));
  renderFinish(box);
  if(total===TOTAL_CH) box.append(el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:newRound},'Start a new read-through')));
  box.append(el('div',{class:'subtabs'},[['ot','Hebrew-Aramaic Scriptures'],['nt','Christian Greek Scriptures']].map(s=>el('button',{type:'button',class:'pill','aria-pressed':String(B.sec===s[0]),onclick:()=>{B.sec=s[0];renderBible();}},s[1]))));
  const from=B.sec==='ot'?0:NT_START,to=B.sec==='ot'?NT_START:BOOKS.length;
  const rows=[];
  for(let i=from;i<to;i++){
    const n=(S.bible.read[String(i)]||[]).length,t=BOOKS[i][1];
    rows.push(el('button',{type:'button',class:'row',onclick:()=>{B.open=i;renderBible();window.scrollTo(0,0);}},
      el('div',{class:'meta'},el('span',{class:'when',text:BOOKS[i][0]}),el('span',{text:n+' of '+t})),
      el('div',{class:'pbar',style:'margin-top:8px'},el('i',{style:'width:'+Math.round(100*n/t)+'%'}))));
  }
  box.append(el('div',{class:'rows'},rows));
}
function renderBook(box){
  const i=B.open,b=BOOKS[i],set=new Set(S.bible.read[String(i)]||[]);
  box.append(el('div',{class:'bar'},el('button',{type:'button',class:'link',onclick:()=>{B.open=null;renderBible();}},'Back to all books')),
    el('h2',{class:'sect',text:b[0]}),
    el('p',{class:'hint',text:set.size+' of '+b[1]+' chapters read. Tap a chapter to mark it.'}));
  const grid=el('div',{class:'chgrid'});
  for(let c=1;c<=b[1];c++){
    grid.append(el('button',{type:'button',class:'chbtn','aria-pressed':String(set.has(c)),'aria-label':b[0]+' chapter '+c,onclick:()=>toggleCh(i,c)},String(c)));
  }
  box.append(grid,el('div',{class:'actions'},
    el('button',{type:'button',class:'btn ghost',onclick:()=>setBookRead(i,new Set(Array.from({length:b[1]},(_,k)=>k+1)))},'Mark all read'),
    el('button',{type:'button',class:'btn ghost',onclick:()=>setBookRead(i,new Set())},'Clear this book')));
}
function onProgress(snap){
  onGarden(snap);
  const first=!S.bibleSeen;
  S.bibleSeen=S.mode==='local'||!snap.metadata.fromCache||snap.docs.some(x=>x.id==='bible')||S.bibleSeen;
  const d=snap.docs.find(x=>x.id==='bible');
  /* what is saved, plus what this device has not sent yet */
  let v=d?d.data():null;
  window.DSL.outbox().filter(x=>x.coll==='progress'&&x.id==='bible'&&x.data).forEach(x=>{v=x.merge&&v?window.DSL.mergeParts(v,rebaseBible(x.data,v)):x.data;});
  const p=pending.get('progress/bible');
  if(p&&p.payload) v=p.write&&v?window.DSL.mergeParts(v,rebaseBible(p.write,v)):p.payload;
  if(v){S.bible=normBible(v);placeMemo={};}
  /* chapters marked before dates were kept get an entry of their own, once, from the account's own copy */
  if(d&&S.mode==='cloud'&&!snap.metadata.fromCache&&!p&&!window.DSL.outbox().some(x=>x.coll==='progress'&&x.id==='bible')){
    const log={};
    Object.keys(S.bible.read).forEach(i=>S.bible.read[i].forEach(c=>{const g=gIndex(Number(i),c);if(!S.bible.log[g]) log[g]=1;}));
    if(Object.keys(log).length){Object.assign(S.bible.log,log);saveBible({log:log});}
  }
  const pathKey=[S.bible.path,S.bible.topic,JSON.stringify(S.bible.topicDone||{}),S.bible.memorial,JSON.stringify([S.bible.start,S.bible.startAt,S.bible.stop])].join('|');
  if(pathKey!==S.pathKey||(first&&S.bibleSeen)){S.pathKey=pathKey;if(WK.draft) WK.paint(false);paintHabits();renderToday();}
  /* the verse and the meeting days live in the garden's record, which may be the only thing that came */
  renderVerse();renderMeet();
  if(S.tab==='library'&&S.lib==='bible') renderBible();
  if(S.tab==='review'&&S.rev==='overview') renderOverview();
  renderPath();
}

const BOOK_KEYS=BOOKS.map(b=>normBook(b[0]));
function normBook(s){return String(s).toLowerCase().replace(/[^a-z0-9]/g,'');}
function findBook(text){
  let k=normBook(text);
  if(!k) return -1;
  if(k==='psalm') k='psalms';
  if(k==='song'||k==='songofsongs') k='songofsolomon';
  const i=BOOK_KEYS.indexOf(k);
  if(i>=0) return i;
  const hits=[];
  BOOK_KEYS.forEach((x,j)=>{if(x.indexOf(k)===0) hits.push(j);});
  return hits.length===1?hits[0]:-1;
}
function parseRef(text){
  const out=[],errs=[];
  String(text||'').split(';').map(s=>s.trim()).filter(Boolean).forEach(seg=>{
    const m=seg.match(/^((?:[1-3]\s*)?[A-Za-z][A-Za-z.\s]*?)\s*(\d[\d\s,:\-–—]*)$/);
    if(!m){errs.push(seg);return;}
    const bi=findBook(m[1]);
    if(bi<0){errs.push(seg);return;}
    const max=BOOKS[bi][1],spec=m[2].replace(/\s+/g,'');
    const chs=new Set();
    if(spec.indexOf(':')>=0){
      const r=spec.match(/^(\d+):(\d+)(?:[-–—](\d+)(?::(\d+))?)?$/);
      if(!r){errs.push(seg);return;}
      const c1=+r[1];
      let c2=c1;
      if(r[3]&&r[4]) c2=+r[3];
      for(let c=c1;c<=c2&&c<=c1+200;c++) chs.add(c);
    }else{
      spec.split(',').forEach(part=>{
        const r=part.match(/^(\d+)(?:[-–—](\d+))?$/);
        if(!r) return;
        const a=+r[1],b=r[2]?+r[2]:a;
        for(let c=a;c<=b&&c<=a+200;c++) chs.add(c);
      });
    }
    const ok=Array.from(chs).filter(c=>c>=1&&c<=max).sort((x,y)=>x-y);
    if(!ok.length){errs.push(seg);return;}
    out.push({bi:bi,chapters:ok});
  });
  return {out:out,errs:errs};
}
function rangeText(chs){
  const parts=[];
  let s=chs[0],p=chs[0];
  for(let i=1;i<=chs.length;i++){
    if(chs[i]===p+1){p=chs[i];continue;}
    parts.push(s===p?String(s):s+'-'+p);
    s=chs[i];p=chs[i];
  }
  return parts.join(', ');
}
/* checking off Bible reading also counts those chapters in the read-through and the week's plan */
function markReadQuiet(text,k){
  const chs=refList(text);
  if(!chs.length) return;
  /* ticked before the saved reading was here: it is counted once it is */
  if(!S.bibleSeen){waitFill('mark',k);bibleReady();return;}
  markRead(chs,true,k||draft.date);
  noteReading();
}
function markChapters(){
  const msg=$('markmsg');
  const r=parseRef(draft.bible.ref);
  msg.hidden=false;
  if(!r.out.length){msg.textContent='Could not read that reading. Try a format like Genesis 1-5.';return;}
  if(!bibleReady()) return;
  markRead(refList(draft.bible.ref),true,draft.date);
  noteReading();
  msg.textContent='Marked read: '+r.out.map(o=>BOOKS[o.bi][0]+' '+rangeText(o.chapters)).join('; ')+(r.errs.length?'. Could not read: '+r.errs.join('; '):'');
  if(S.tab==='library'&&S.lib==='bible') renderBible();
}

/* ---------- weekly review ---------- */
function weekReviewPrompt(material,d){
  return [
    'You help someone reflect on a week of personal Bible study.',
    'Ask exactly 3 reflection questions based ONLY on the notes below. Each question should point to something specific they wrote (a reading, a verse, a question they had, or something they learned) and help them think deeper or connect it to their life.',
    'Do not answer the questions. Do not add facts that are not in the notes. Keep each question under 30 words.',
    'Reply with JSON only: {"questions":["...","...","..."]}',
    '',
    'Assigned reading this week: '+(d.reading||'(not given)'),
    '',
    'NOTES:',
    material
  ].join('\n');
}
function localWeekQuestions(days){
  const c=[];
  days.forEach(x=>{
    const b=x.day.bible;
    if(b.gems.trim()) c.push('You found a spiritual gem in '+(b.ref||'your reading')+'. How could you put it into words at the midweek meeting?');
    if(b.verse.trim()) c.push('Why did '+b.verse.trim()+' stand out to you, and how does it connect to what you read in '+(b.ref||'your reading')+'?');
    if(b.question.trim()) c.push('You asked: "'+cut(b.question,120)+'" Have you found an answer yet? Where will you look?');
    if(b.note.trim()) c.push('You noted something from '+(b.ref||'your reading')+'. How can you copy a good quality or avoid a mistake you saw?');
  });
  shuffle(c);
  const generic=['Which reading this week taught you the most about Jehovah, and why?','What is one change you will make because of what you studied this week?','What question do you still want to research next week?'];
  return c.slice(0,3).concat(generic).slice(0,3);
}
function renderWeekReview(){
  const box=$('weekReview');
  if(!box||!WK.draft) return;
  const qs=String(WK.draft.reviewQs||'').split('\n').map(x=>x.trim()).filter(Boolean);
  const ai=aiReady();
  fill(box,
    el('p',{class:'hint',text:ai?'Questions are written from your notes for this week.':'These questions come from your notes. For questions written by AI, add an API key under Settings.'}),
    qs.length?el('ol',{class:'qlist'},qs.map(q=>el('li',{text:q}))):null,
    el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',id:'askWeek',onclick:askWeek},qs.length?'Ask 3 new questions':'Ask me 3 questions about my week')));
}
async function askWeek(){
  const d=WK.draft;
  if(!d) return;
  const id=WK.id;
  const start=parseKey(S.weekSel),m=eff(),days=[],blocks=[];
  for(let i=0;i<7;i++){
    const k=keyOf(addDays(start,i));
    if(m[k]){
      const b=dayNotes(k,m[k]);
      if(b){blocks.push(b);days.push({k:k,day:m[k]});}
    }
  }
  const btn=$('askWeek');
  if(!blocks.length){setStatus('Add some notes this week first, then ask for questions.');return;}
  let qs;
  if(aiReady()){
    btn.disabled=true;btn.textContent='Thinking...';
    try{
      const data=await claudeJson(weekReviewPrompt(blocks.join('\n\n').slice(0,14000),d));
      const raw=data&&Array.isArray(data.questions)?data.questions:[];
      qs=raw.map(x=>String(x||'').trim()).filter(Boolean).slice(0,3);
      if(!qs.length) throw {code:'invalid_json'};
    }catch(e){
      const msg=helpError(e);
      if(msg) setStatus(msg,'err');
      renderWeekReview();
      return;
    }
  }else{
    qs=localWeekQuestions(days);
  }
  if(WK.id!==id||!WK.draft) return;
  WK.draft.reviewQs=qs.join('\n');
  WK.touch();
  renderWeekReview();
}
/* ---------- This week's scripture ----------
   One verse to keep in mind, suggested from the week's reading. Only the reference is chosen and
   saved (v_ in the garden's record). The words shown are ones the person saved: in the Treasury,
   or in a daily text entry. */
const VS={open:false,swap:false,week:''};
/* Words being typed are kept on this device, each under its own verse, until the Treasury has them.
   They have a place of their own, read again before each change, so two open tabs never drop them. */
const DRAFT_KEY='dsl.verseDrafts.v1';
/* set only while the device's storage is full: then this copy is the newest */
let draftMem=null;
function verseDrafts(){
  if(draftMem) return draftMem;
  try{const m=JSON.parse(localStorage.getItem(DRAFT_KEY)||'{}');return m&&typeof m==='object'?m:{};}catch(e){return {};}
}
function draftWords(label,week,text){
  const m=Object.assign({},verseDrafts());
  if(nz(text)) m[label]={w:week,t:text};else delete m[label];
  try{localStorage.setItem(DRAFT_KEY,JSON.stringify(m));draftMem=null;}catch(e){draftMem=m;}
}
/* a draft is let go only when the same words are in the Treasury and written, not just on the way */
function settleDrafts(){
  if(writing) return;
  const d=verseDrafts();
  Object.keys(d).forEach(l=>{const r=findRefs(l)[0];
    if(r&&activeItems(COLL.verses).some(v=>{const x=findRefs(v.ref)[0];return x&&sameVerse(x,r)&&nz(v.text)===nz(d[l].t)&&!pending.has('verses/'+v.id);})) draftWords(l);});
}
const verseLabel=r=>r.label.replace(/^Psalms /,'Psalm ');
const sameVerse=(a,b)=>a.bi===b.bi&&a.ch===b.ch&&a.v===b.v&&(a.v2||0)===(b.v2||0);
function verseIdeas(k){
  const out=[],add=r=>{if(r&&r.v&&!out.some(x=>sameVerse(x,r))) out.push(r);},m=eff();
  const r=weekReading(k,m),topic=r.ti?r.ti.t.days.flatMap(d=>findRefs(d[0])):[],last=lastReading();
  let chs=r.chs&&r.chs.length?r.chs:topic.length?topic.map(x=>gIndex(x.bi,x.ch)):refChapters(r.text);
  if(!chs.length&&last) chs=last.chs;
  const mine=activeItems(COLL.verses).sort((a,b)=>a.createdAt-b.createdAt).map(v=>({r:findRefs(v.ref)[0],t:nz(v.text)})).filter(x=>x.r&&x.r.v);
  const key=bi=>(window.KEY_VERSES&&window.KEY_VERSES[BOOKS[bi][0]]||'').split(' ').filter(Boolean).map(x=>findRefs(BOOKS[bi][0]+' '+x)[0]);
  const inWeek=x=>chs.includes(gIndex(x.bi,x.ch));
  /* saved words first, then what was noted this week, then a well-known verse from these chapters */
  mine.filter(x=>x.t&&inWeek(x.r)).forEach(x=>add(x.r));
  topic.forEach(add);
  weekDays(k).forEach(d=>{const b=m[d]&&m[d].bible;if(b) add(findRefs(b.verse)[0]);});
  const books=Array.from(new Set(chs.map(g=>gPos(g).bi))),near=books.flatMap(key);
  near.filter(inWeek).forEach(add);
  mine.filter(x=>inWeek(x.r)).forEach(x=>add(x.r));
  /* then the closest ones in the same book, for a swap or when these chapters have none */
  near.filter(x=>!inWeek(x)&&chs.length).sort((a,b)=>Math.abs(gIndex(a.bi,a.ch)-chs[0])-Math.abs(gIndex(b.bi,b.ch)-chs[0])).slice(0,4).forEach(add);
  if(out.length<3){const o=mine.filter(x=>x.t);o.forEach(x=>add(x.r));}
  if(!out.length){const a=key(findBook('Proverbs')),n=Math.floor(parseKey(k)/6048e5)%(a.length||1);a.slice(n).concat(a.slice(0,n)).forEach(add);}
  return out.slice(0,7);
}
/* One verse for the week: one with words still being typed, then the one chosen, then the suggestion.
   The suggestion stays the same until the plan changes; it is remembered on this device only. */
function weekVerse(k){
  const ref=t=>findRefs(nz(t)).find(r=>r.v),d=verseDrafts(),held=Object.keys(d).filter(l=>d[l].w===k).map(ref).find(r=>r&&!nz(savedWords(r).text))||ref(S.garden['v_'+k]);
  if(held) return held;
  const plan=[readPath(),readPath()==='topics'?S.bible.topic:pathText(k),!!lastReading()].join('|'),was=window.DSL.settings.verseNow;
  if(was&&was.w===k&&was.plan===plan&&ref(was.v)) return ref(was.v);
  const r=verseIdeas(k)[0];
  if(r&&S.daysLoaded&&['verses','weeks','days','progress'].every(c=>loadedCollections.has(c))) window.DSL.saveSettings({verseNow:{w:k,plan:plan,v:verseLabel(r)}});
  return r;
}
/* the words saved for a verse, and the Treasury entry for it, if there is one */
function savedWords(r){
  const hits=activeItems(COLL.verses).filter(v=>{const x=findRefs(v.ref);return x.length&&sameVerse(x[0],r);}).sort((a,b)=>b.updatedAt-a.updatedAt);
  const item=hits.find(v=>nz(v.text))||hits[0]||null;
  if(item&&nz(item.text)) return {text:item.text,item:item};
  const m=eff(),day=Object.keys(m).sort().reverse().find(k=>{const t=m[k].text;if(!nz(t.vtext)) return false;const x=findRefs(t.ref);return x.length===1&&sameVerse(x[0],r);});
  return {text:day?m[day].text.vtext:'',item:item,day:day};
}
function chooseVerse(r){
  const k=mondayOf(todayKey()),d=verseDrafts();
  /* words typed for the verse being put aside wait under it, and it stays among the choices */
  Object.keys(d).forEach(l=>{if(d[l].w===k) draftWords(l,'',d[l].t);});
  saveGarden({['v_'+k]:verseLabel(r)});
  VS.open=false;VS.swap=false;
  renderVerse(true);
}
/* Words typed here go into the Treasury. An entry that already has words is never written over. */
function saveWords(r,text){
  const w=savedWords(r),sure=S.mode==='local'||(navigator.onLine&&loadedCollections.has('verses'));
  if(w.item&&!nz(w.item.text)&&sure){
    const st=COLL.verses,at=Date.now(),item=Object.assign(clone(w.item),{text:text,updatedAt:at});
    if(st.draft&&st.draft.id===item.id){commitColl(st);st.draft.text=text;}
    st.items[item.id]=item;
    enqueue('verses',item.id,clone(item),{id:item.id,text:text,updatedAt:at});
  }else createItem('verses',{ref:verseLabel(r),text:text});
  VS.open=true;
  renderVerse(true);
}
function renderVerse(force){
  const box=$('verseCard');
  if(!box) return;
  const k=mondayOf(todayKey());
  if(VS.week!==k) Object.assign(VS,{week:k,open:false,swap:false});
  const r=S.sel===todayKey()&&S.gardenReady&&S.bibleSeen&&S.weeksSeen?weekVerse(k):null;
  box.hidden=!r;
  if(!r){box.dataset.sig='';box.replaceChildren();return;}
  settleDrafts();
  const w=savedWords(r),label=verseLabel(r),d=verseDrafts(),mine=(d[label]||{}).t||'',ideas=VS.swap?verseIdeas(k).filter(x=>!sameVerse(x,r)).slice(0,6):[];
  /* verses with words still to be saved stay within reach */
  if(VS.swap) Object.keys(d).map(l=>findRefs(l)[0]).forEach(x=>{if(x&&!sameVerse(x,r)&&!ideas.some(y=>sameVerse(x,y))) ideas.push(x);});
  const sig=JSON.stringify([label,VS.open,VS.swap,w.text,!!w.item,nz(w.text)?mine:'',ideas.map(x=>x.label)]);
  if(box.dataset.sig===sig&&!force) return;
  const a=document.activeElement;
  if(!force&&a&&box.contains(a)&&/^(TEXTAREA|INPUT)$/.test(a.tagName)) return;
  box.dataset.sig=sig;
  const kids=[el('p',{class:'kick',text:"This week's scripture"}),
    el('div',{class:'vrow'},el('h2',{class:'vref',tabindex:'-1',text:label}),
      el('button',{type:'button',class:'btn ghost','data-k':'check','aria-expanded':String(VS.open),'aria-controls':'verseBack',onclick:()=>{
        VS.open=!VS.open;VS.swap=false;
        /* once it is being learned, it is the week's verse on every device */
        if(VS.open&&S.gardenFresh&&!nz(S.garden['v_'+k])) saveGarden({['v_'+k]:label});
        renderVerse(true);}},VS.open?'Hide':'Check',el('span',{class:'sr',text:' the words of '+label}))),
    VS.open?null:el('p',{class:'cardhint',text:'Recall it, then check.'})];
  const back=el('div',{id:'verseBack',hidden:!VS.open});
  if(VS.open){
    if(nz(w.text)){
      const why=w.item&&nz(w.item.why);
      fill(back,el('div',{class:'vwords'},richText(w.text)),why?el('p',{class:'hint',text:'Why it matters to me: '+gemText(why)}):null,
        w.item?el('button',{type:'button',class:'notelink',onclick:()=>openTarget({coll:'verses',id:w.item.id})},'Open my notes on it'):el('p',{class:'hint',text:'From your daily text, '+fmtDay(parseKey(w.day))}),
        /* words typed here before these ones came from another device */
        nz(mine)&&nz(mine)!==nz(w.text)?el('div',{class:'vmine'},el('p',{class:'hint',text:'You also typed this here. It is not in your Treasury yet.'}),richText(mine),
          el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>saveWords(r,mine.trim())},'Save it too'),
            el('button',{type:'button',class:'notelink',onclick:()=>{draftWords(label);renderVerse(true);}},'Discard it'))):null);
    }else{
      const t=el('textarea',{id:'verseText',rows:3,placeholder:'Type or paste the verse'});
      t.value=mine;
      t.addEventListener('input',()=>{draftWords(label,k,t.value);autoGrow(t);});
      fill(back,el('p',{class:'cardhint',text:'No words saved for this one yet. Open it in JW Library, then keep the words here for next time.'}),
        el('div',{class:'field'},el('label',{for:'verseText',text:'The words of '+label}),t),
        el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>{if(nz(t.value)) saveWords(r,t.value.trim());else t.focus();}},'Save the words')));
    }
  }
  kids.push(back);
  if(VS.swap){
    const own=el('input',{type:'text',id:'verseOwn',autocomplete:'off',placeholder:'For example, Genesis 15:6'}),msg=el('p',{class:'hint',role:'status'});
    const use=()=>{const x=findRefs(own.value.trim().replace(/^((?:[1-3]\s*)?)([a-z])/,(m,a,b)=>a+b.toUpperCase())).find(y=>y.v);if(!x){msg.textContent='Write it like "Genesis 15:6", with a verse.';own.focus();return;}chooseVerse(x);};
    own.addEventListener('keydown',e=>{if(e.key==='Enter') use();});
    kids.push(el('div',{class:'vswap'},ideas.length?el('div',{class:'vpicks',role:'group','aria-label':'Other scriptures from my reading'},ideas.map(x=>el('button',{type:'button',onclick:()=>chooseVerse(x)},verseLabel(x)))):null,
      el('div',{class:'field'},el('label',{for:'verseOwn',text:'Or choose my own'}),el('div',{class:'bar'},own,el('button',{type:'button',class:'btn ghost',onclick:use},'Use'))),msg));
  }
  kids.push(el('div',{class:'cardlinks'},el('a',{class:'notelink',href:refHref(r)},'Open in JW Library'),
    el('button',{type:'button',class:'notelink','data-k':'swap','aria-expanded':String(VS.swap),onclick:()=>{VS.swap=!VS.swap;VS.open=false;renderVerse(true);}},VS.swap?'Keep this one':'Swap')));
  keepFocus(box,()=>fill(box,kids));
}

/* ---------- the day before a meeting ----------
   The same tick as on Week, in the same record, for the week the meeting is in. */
function renderMeet(){
  const box=$('meetCard');
  if(!box) return;
  const t=todayKey(),kids=[];
  if(S.sel===t&&S.gardenReady&&S.weeksSeen){
    if(dayFor('mw')==null&&dayFor('we')==null) kids.push(el('div',{class:'meet'},el('div',{class:'grow'},el('h2',{class:'meetname',text:'When are your meetings?'}),
      el('p',{class:'cardhint',text:'Choose the days and a reminder shows here the day before.'})),el('button',{type:'button',class:'btn ghost',onclick:openDays},'Set my meeting days')));
    else [[1,'Tomorrow'],[0,'Today']].forEach(x=>{
      const k=keyOf(addDays(parseKey(t),x[0])),wk=mondayOf(k),di=(parseKey(k).getDay()+6)%7,w=weekDoc(wk)||{};
      ['mw','we'].filter(m=>dayFor(m)===di&&!w[m+'Off']).forEach(m=>{
        const box=(label,prop)=>el('button',{type:'button',class:'meettick','data-k':wk+prop,'aria-pressed':String(!!w[prop]),onclick:()=>{
          if(!weeksReady()) return;
          const now=!!(weekDoc(wk)||{})[prop];
          setWeek(wk,{[prop]:!now});gardenSoon();renderMeet();}},el('span',{class:'box','aria-hidden':'true'},w[prop]?svg(ICON_CHECK):null),label);
        kids.push(el('div',{class:'meet'},el('div',{class:'grow'},el('p',{class:'kick',text:x[1]}),el('h2',{class:'meetname',text:STOP_TITLE[m]}),
          el('button',{type:'button',class:'notelink','data-k':'open'+wk+m,onclick:()=>openStop(m,wk)},'Open on Week')),
          el('div',{class:'meetticks'},box('Comment ready',m+'Ready'),x[0]?null:box('I was there',m+'Attend'))));
      });
    });
  }
  box.hidden=!kids.length;
  keepFocus(box,()=>fill(box,kids));
}
function renderSunBanner(){
  const b=$('sunBanner');
  if(!b) return;
  const wk=mondayOf(todayKey());
  const w=(WK.draft&&WK.draft.start===wk)?WK.draft:WK.map[wk];
  const done=!!w&&has('reviewAns','jehovah','application','lookNext')(w);
  const nk=keyOf(addDays(parseKey(wk),7)),nw=weekDoc(nk);
  const planned=!!myPlan(nw);
  const dow=new Date().getDay();
  const showReview=dow===0&&!done,showPlan=(dow===0||dow===6)&&!planned;
  if(S.sel!==todayKey()||!(showReview||showPlan)){b.hidden=true;return;}
  b.hidden=false;
  b.replaceChildren(el('p',{text:showReview?"It's Sunday. Look back on your week"+(showPlan?", and plan next week's reading.":'.'):"Next week's reading isn't planned yet."}),
    el('div',{class:'actions'},
      showReview?el('button',{type:'button',class:'notelink',onclick:()=>{
        openStop('look');
      }},'Open this week'):null,
      showPlan?el('button',{type:'button',class:'notelink',onclick:()=>openStop('read',nk)},'Plan next week'):null));
}

/* ---------- verse review ---------- */
const V={phase:'idle',queue:[],i:0,reveal:false,done:0,got:0};
const INTERVALS=[3,7,14,30,60,120];
function dueVerses(){
  const t=todayKey();
  return activeItems(COLL.verses).filter(v=>!v.deletedAt&&v.ref&&(!v.nextReview||v.nextReview<=t))
    .sort((a,b)=>(a.nextReview||'').localeCompare(b.nextReview||'')||a.createdAt-b.createdAt);
}
function gradeVerse(ok){
  const v=V.queue[V.i];
  const item=clone(COLL.verses.items[v.id]||v);
  const t=parseKey(todayKey());
  if(ok){
    item.level=Math.min((item.level||0)+1,INTERVALS.length);
    item.nextReview=keyOf(addDays(t,INTERVALS[item.level-1]));
    V.got++;
  }else{
    item.level=0;
    item.nextReview=keyOf(addDays(t,1));
  }
  item.lastReviewed=todayKey();
  item.updatedAt=Date.now();
  COLL.verses.items[item.id]=item;
  enqueue('verses',item.id,clone(item));
  V.done++;V.reveal=false;
  if(V.i+1>=V.queue.length) V.phase='done'; else V.i++;
  renderVerses();
}
function renderVerses(){
  const box=$('revVerses');
  box.replaceChildren();
  const all=activeItems(COLL.verses).filter(v=>!v.deletedAt&&v.ref);
  if(V.phase==='run'){
    const v=V.queue[V.i];
    box.append(el('p',{class:'cap',text:'Verse '+(V.i+1)+' of '+V.queue.length}));
    const card=el('div',{class:'qcard'},el('p',{class:'vref',text:v.ref}),v.category?el('span',{class:'chip',text:v.category}):null);
    if(!V.reveal){
      card.append(el('p',{class:'hint',text:'Say what this verse says and why it matters to you. Then check your notes.'}),
        el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>{V.reveal=true;renderVerses();}},'Show my notes')));
    }else{
      [['Scripture text',v.text],['Context',v.context],['Why it matters to me',v.why],['When I could use it',v.when]].forEach(p=>{
        if(p[1]) card.append(el('p',{class:'cap',text:p[0]}),richText(p[1]));
      });
      if(!(v.text||v.context||v.why||v.when)) card.append(el('p',{class:'hint',text:'You have not added notes for this verse yet. Open it in the Treasury to add some.'}));
      card.append(el('div',{class:'actions'},
        el('button',{type:'button',class:'btn',onclick:()=>gradeVerse(true)},'Got it'),
        el('button',{type:'button',class:'btn ghost',onclick:()=>gradeVerse(false)},'Needs more time')));
    }
    box.append(card,el('div',{class:'actions'},el('button',{type:'button',class:'link',onclick:()=>{V.phase='idle';renderVerses();}},'Stop review')));
    return;
  }
  if(V.phase==='done'){
    box.append(el('h2',{class:'sect',text:'Review done'}),
      el('p',{text:'You went through '+V.done+(V.done===1?' verse. ':' verses. ')+V.got+' marked "Got it". The others come back tomorrow.'}),
      el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:()=>{V.phase='idle';renderVerses();}},'Back')));
    return;
  }
  const due=dueVerses();
  const go=el('button',{type:'button',class:'btn',id:'startVerses',onclick:()=>{
    V.queue=dueVerses().slice(0,10);V.i=0;V.reveal=false;V.done=0;V.got=0;V.phase='run';renderVerses();
  }},'Start review');
  go.disabled=!due.length;
  box.append(el('h2',{class:'sect',text:'Verse review'}),
    el('p',{class:'hint',text:'Verses from your Scripture Treasury come back on a schedule. The ones you remember come back less often.'}),
    el('p',{text:all.length?due.length+' of '+all.length+(all.length===1?' verse is':' verses are')+' due today.':'Your Scripture Treasury is empty. Save verses from your daily reading first.'}),
    el('div',{class:'actions'},go));
}

/* ---------- backup and restore ---------- */
function flushAll(){
  commitThought();
  commitDay();
  WK.commit();
  MO.commit();
  MIN.commit();
  Object.keys(COLL).forEach(k=>commitColl(COLL[k]));
}
function collectBackup(){
  if(!allLoaded())throw new Error('Your collection is still loading. Please wait before backing up or restoring.');
  flushAll();
  const docs=new Map();
  const add=(coll,id,data)=>docs.set(coll+'/'+id,{coll,id,data:clone(data)});
  Object.entries(S.days).forEach(([id,d])=>add('days',id,d));
  if(draft.updatedAt)add('days',draft.date,draft);
  [WK,MO,MIN].forEach(st=>{Object.entries(st.map).forEach(([id,d])=>add(st.coll,id,d));if(st.draft&&st.draft.updatedAt)add(st.coll,st.id,st.draft);});
  Object.values(S.quizzes).forEach(d=>add('quizzes',d.id,d));
  Object.values(COLL).forEach(st=>{Object.values(st.items).forEach(d=>add(st.cfg.coll,d.id,d));if(st.draft&&st.draft.updatedAt)add(st.cfg.coll,st.draft.id,st.draft);});
  add('progress','bible',S.bible);
  if(S.garden.updatedAt)add('progress','garden',S.garden);
  window.DSL.outbox().forEach(x=>{
    if(x.data===null){docs.delete(x.coll+'/'+x.id);return;}
    const had=docs.get(x.coll+'/'+x.id);
    add(x.coll,x.id,x.merge&&had?window.DSL.mergeParts(had.data,x.data):x.data);
  });
  pending.forEach(x=>{if(x.payload!==null)add(x.coll,x.id,x.payload);else docs.delete(x.coll+'/'+x.id);});
  return {app:'study-log',version:1,exportedAt:new Date().toISOString(),docs:[...docs.values()]};
}
/* what the other copy has where this one is blank */
function gaps(mine,other,ticks){
  const o={};
  Object.keys(other||{}).forEach(k=>{
    const a=mine[k],b=other[k],map=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
    if(k==='updatedAt'||b==null||b===''||b===false||(Array.isArray(b)&&!b.length)) return;
    /* "No meeting" never covers a meeting the account already has something for */
    if(/^(mw|we)Off$/.test(k)&&Object.keys(mine).some(x=>x.startsWith(k.slice(0,2))&&x!==k&&!!mine[x]&&mine[x].length!==0)) return;
    if(map(b)&&(a==null||map(a))){const g=gaps(a||{},b,ticks);if(Object.keys(g).length) o[k]=g;}
    else if(a==null||a===''||(Array.isArray(a)&&!a.length&&Array.isArray(b)&&b.length)||(ticks&&a===false&&b===true)) o[k]=b;
  });
  return o;
}
/* join: entries from before signing in are added to the account's, and never replace anything in it */
function importDocs(list,join){
  const have=new Map(join?collectBackup().docs.map(x=>[x.coll+'/'+x.id,x.data]):[]);
  const allowed=new Set(['days','weeks','months','ministry','quizzes','progress'].concat(Object.keys(COLL).map(k=>COLL[k].cfg.coll)));
  let n=0;
  list.forEach(x=>{
    let part=null;
    const mine=x&&have.get(x.coll+'/'+x.id);
    if(mine&&!(x.coll==='progress'&&x.id==='bible')&&x.data&&typeof x.data==='object'){
      part=gaps(mine,x.data,['days','weeks','months','ministry'].includes(x.coll));
      if(!Object.keys(part).length) return;
      part.updatedAt=Date.now();
      x={coll:x.coll,id:x.id,data:window.DSL.mergeParts(mine,part)};
    }else if(join&&x&&x.data&&typeof x.data==='object'&&!(x.coll==='progress'&&x.id==='bible'))
      /* new to the account as far as this device knows: sent as additions, in case it is not */
      part=Object.assign(gaps({},x.data,true),{updatedAt:Number(x.data.updatedAt)||Date.now()});
    if(x&&typeof x.coll==='string'&&typeof x.id==='string'&&x.id&&allowed.has(x.coll)&&x.data&&typeof x.data==='object'){
      /* flowers and trees already in the garden stay when an older backup is restored */
      if(join&&x.coll==='progress'&&x.id==='bible'){
        const v=normBible(x.data),patch={read:{},log:{}};
        /* reading from before a new read-through, or unticked since, stays out */
        if((S.bible.rounds||0)>(v.rounds||0)) return;
        Object.keys(v.read).forEach(i=>{v.read[i].forEach(c=>{const g=gIndex(Number(i),c);if(!isRead(g)&&!(S.bible.log[g]<0)){patch.log[g]=v.log[g]>0?v.log[g]:2;(patch.read[i]=patch.read[i]||(S.bible.read[i]||[]).slice()).push(c);}});if(patch.read[i]) patch.read[i].sort((a,b)=>a-b);});
        if(!Object.keys(patch.log).length) return;
        {Object.assign(S.bible.read,clone(patch.read));Object.assign(S.bible.log,patch.log);saveBible(patch);}
      }
      else if(x.coll==='progress'&&x.id==='garden'){S.garden=normGarden(Object.assign({},S.garden,x.data));enqueue('progress','garden',clone(S.garden),part||x.data);}
      else{
        /* shown at once as well: with no connection nothing else would, and the next edit to the
           old copy would undo the restore */
        const form=[WK,MO,MIN].find(st=>st.coll===x.coll),list=Object.values(COLL).find(st=>st.cfg.coll===x.coll);
        if(x.coll==='days'){S.days[x.id]=normDay(clone(x.data),x.id);dayGuess.delete(x.id);}
        else if(form) form.map[x.id]=form.norm(clone(x.data),x.id);
        else if(x.coll==='quizzes') S.quizzes[x.id]=normQuiz(clone(x.data),x.id);
        else if(list){
          const it=list.items[x.id]=list.cfg.norm(clone(x.data),x.id);
          if(list.draft&&list.draft.id===x.id){
            clearTimeout(list.timer);list.timer=null;list.draft=clone(it);list.base=clone(it);
            if(list.cfg.key==='lessons') paintLesson(false);else paintEditor(list,false);
          }
        }
        else if(x.coll==='progress'&&x.id==='bible'){S.bible=normBible(clone(x.data));placeMemo={};}
        enqueue(x.coll,x.id,x.data,part);
      }
      n++;
    }
  });
  return n;
}

/* ---------- settings ---------- */
const FB_RULES="rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /users/{uid}/{document=**} {\n      allow read, write: if request.auth != null && request.auth.uid == uid;\n    }\n  }\n}";
function labeled(label,input){return el('div',{class:'field'},el('label',{for:input.id,text:label}),input);}
function aiSection(D,set){
  const prov=el('select',{id:'s-provider'},[['none','Off'],['anthropic','Claude (Anthropic)'],['openai','ChatGPT (OpenAI)']].map(o=>el('option',{value:o[0],text:o[1]})));
  prov.value=set.provider;
  const key=el('input',{type:'password',id:'s-key',autocomplete:'off',placeholder:'Paste your API key'});
  key.value=set.key;
  const model=el('input',{type:'text',id:'s-model',autocomplete:'off'});
  model.value=set.model;
  const msg=el('p',{class:'hint',id:'s-aimsg'});
  const upd=()=>{model.placeholder=prov.value==='anthropic'?'Leave blank to use claude-haiku-5-5':prov.value==='openai'?'Required: a model name from OpenAI':'';};
  prov.addEventListener('change',upd);
  upd();
  const save=()=>D.saveSettings({provider:prov.value,key:key.value.trim(),model:model.value.trim()});
  const saveBtn=el('button',{type:'button',class:'btn',id:'s-aisave',onclick:()=>{
    msg.textContent=save()?'Saved.':'Could not save in this browser.';
    renderWeekReview();
  }},'Save');
  const testBtn=el('button',{type:'button',class:'btn ghost',id:'s-aitest',onclick:async()=>{
    save();
    msg.textContent='Testing...';
    try{
      const t=await claudeText('Reply with the single word OK.');
      msg.textContent='It works. The AI answered: '+t.slice(0,40);
    }catch(e){
      msg.textContent=helpError(e)||'Test stopped.';
    }
  }},'Test');
  return el('section',{class:'setsec'},
    el('h3',{text:'AI help'}),
    el('p',{class:'note'},el('b',{text:'Optional. The app works fully without this.'}),' Skip this unless you want extra study help.'),
    el('p',{text:'It adds Study help and Research help buttons, and AI-written quiz and weekly review questions.'}),
    el('ul',{class:'qlist hint'},
      el('li',{text:'You need your own key from an AI company, and they charge a small amount each time you use it.'}),
      el('li',{text:'Your key stays on this device and is sent only to that company.'}),
      el('li',{text:'Always check what it says against your Bible and the publications.'})),
    labeled('Provider',prov),labeled('API key',key),labeled('Model (optional for Claude)',model),
    el('div',{class:'actions'},saveBtn,testBtn),msg);
}
function syncSection(D,set){
  const info=D.syncInfo();
  const msg=el('p',{class:'hint',id:'s-syncmsg',role:'status'});
  const status=info.mode==='cloud'?'Signed in as '+info.email+'. Your notes stay in sync on every device where you sign in.'
    :info.configured?'Not connected right now. '+(info.note||'')
    :'Sign in to keep your notes in sync between your phone and computer. Until then, notes stay on this device only.';
  const cfg=el('textarea',{id:'s-fb',rows:5,placeholder:'Leave empty to use this app\'s own sync. Only paste a firebaseConfig block to use a different Firebase project.',autocomplete:'off',spellcheck:'false'});
  cfg.value=set.firebase;
  const email=el('input',{type:'text',id:'s-email',autocomplete:'username',inputmode:'email',placeholder:'Email'});
  const pw=el('input',{type:'password',id:'s-pw',autocomplete:'current-password',placeholder:'Password, 6 or more characters'});
  const saveCfg=()=>{
    const t=cfg.value.trim();
    if(t&&!D.parseFbConfig(t)){msg.textContent='That does not look like the Firebase config. It should include apiKey and projectId.';return false;}
    D.saveSettings({firebase:t});
    return true;
  };
  const go=async create=>{
    if(!saveCfg()) return;
    if(!email.value.trim()||!pw.value){msg.textContent='Enter your email and password first.';return;}
    msg.textContent=create?'Creating your account...':'Signing in...';
    try{
      await D.cloudAuth(email.value.trim(),pw.value,create);
      msg.textContent='Signed in. Reloading...';
      setTimeout(()=>location.reload(),600);
    }catch(e){
      msg.textContent=D.friendlyAuthError(e);
    }
  };
  const advanced=el('details',{},el('summary',{text:'Advanced: use a different Firebase project'}),
    el('p',{class:'hint',text:'Not needed. This app already has its own sync. Only change this if you want your notes stored in a Firebase project of your own.'}),
    labeled('Firebase config',cfg),
    el('pre',{class:'code',text:FB_RULES}),
    el('p',{class:'hint',text:'Use these Firestore rules, and add this site under Authentication, Settings, Authorized domains. For groups and notifications, use the full rules in firestore.rules and the functions folder from the app\'s GitHub repository.'}));
  const kids=[el('h3',{text:'Sign in and sync'}),el('p',{class:'hint',id:'s-syncstatus',text:status})];
  if(info.mode==='cloud'){
    const local=D.localDump();
    const me=(D.cloud()||{}).uid||'',copied=(D.settings.copied||{})[me];let again=false;
    if(local.length&&!copied) kids.push(el('div',{class:'note'},
      el('p',{text:'This device has '+local.length+' entries from before you signed in. Copy them into your account so they show on your other devices too.'})));
    kids.push(el('div',{class:'actions'},
      el('button',{type:'button',class:local.length&&!copied?'btn':'btn ghost',id:'s-copylocal',onclick:()=>{
        const list=D.localDump();
        if(!list.length){msg.textContent='Nothing on this device to copy.';return;}
        if(!bibleReady()||!allLoaded()){msg.textContent='Your account\'s entries are still loading. Try again in a moment.';return;}
        if(!navigator.onLine){msg.textContent='Connect to the internet first, so nothing you wrote on another device is missed.';return;}
        const last=(D.settings.copied||{})[me];
        if(last&&!again){again=true;msg.textContent='You already did this on '+fmtShort(new Date(last))+'. Doing it again can bring back things you have cleared since. Press the button once more if you want to.';return;}
        again=false;
        const n=importDocs(list,true);
        D.saveSettings({copied:Object.assign({},D.settings.copied,{[me]:Date.now()})});
        msg.textContent=n?'Adding '+n+' entries to your account. Nothing already in your account is replaced. Where both have something written in the same place, your account\'s version stays there, and this device\'s copy is kept on this device.':'Everything on this device that could be added is already in your account.';
      }},'Copy this device\'s entries to my account'),
      el('button',{type:'button',class:'btn ghost',id:'s-signout',onclick:async()=>{
        try{await D.cloudSignOut();}catch(e){}
        location.reload();
      }},'Sign out')));
  }else{
    pw.addEventListener('keydown',e=>{if(e.key==='Enter') go(false);});
    kids.push(labeled('Email',email),labeled('Password',pw),
      el('div',{class:'actions'},
        el('button',{type:'button',class:'btn',id:'s-signin',onclick:()=>go(false)},'Sign in'),
        el('button',{type:'button',class:'btn ghost',id:'s-signup',onclick:()=>go(true)},'Create account')),
      el('p',{class:'hint',text:'First time? Tap Create account on one device, then use Sign in with the same email and password on your others.'}));
  }
  kids.push(msg);
  if(info.mode!=='cloud'||!info.builtIn) kids.push(advanced);
  return el('section',{class:'setsec',id:'syncSection'},kids);
}
function backupSection(){
  const area=el('textarea',{id:'s-backup',rows:5,placeholder:'Paste a Study Log backup here to restore it.',autocomplete:'off',spellcheck:'false','aria-label':'Backup JSON'});
  const msg=el('p',{class:'hint',id:'s-backupmsg',role:'status'});
  const stamp=el('p',{class:'hint',id:'backupStamp'});
  const paintStamp=()=>{const last=window.DSL.settings.lastBackup;stamp.textContent=last?'Last backup created: '+new Date(last).toLocaleString():'No backup created on this device yet.';};
  paintStamp();
  const run=fn=>{try{fn();}catch(e){msg.textContent=e.message||'Could not complete this action. Your entries have not been replaced.';}};
  let candidate=null;
  const confirmBox=el('div',{class:'confirm',hidden:true}),summary=el('p');
  const validate=text=>{
    const obj=JSON.parse(text);
    const allowed=new Set(['days','weeks','months','ministry','quizzes','progress',...Object.values(COLL).map(st=>st.cfg.coll)]);
    if(!obj||obj.app!=='study-log'||obj.version!==1||!Array.isArray(obj.docs)||!obj.docs.length)throw new Error('Choose a nonempty Study Log backup (version 1).');
    const ids=new Set();
    obj.docs.forEach(x=>{
      if(!x||!allowed.has(x.coll)||typeof x.id!=='string'||!x.id||x.id.includes('/')||['__proto__','constructor','prototype'].includes(x.id)||!x.data||typeof x.data!=='object'||Array.isArray(x.data))throw new Error('This backup contains an invalid entry. Nothing was restored.');
      const key=x.coll+'/'+x.id;if(ids.has(key))throw new Error('This backup contains duplicate entries.');ids.add(key);
      if((x.coll==='days'||x.coll==='weeks')&&!/^\d{4}-\d{2}-\d{2}$/.test(x.id))throw new Error('A study date in this backup is invalid.');
      if((x.coll==='months'||x.coll==='ministry')&&!/^\d{4}-\d{2}$/.test(x.id))throw new Error('A month in this backup is invalid.');
    });
    return obj;
  };
  const prepare=text=>run(()=>{
    candidate=null;confirmBox.hidden=true;
    const obj=validate(text),existing=new Set(collectBackup().docs.map(x=>x.coll+'/'+x.id));
    candidate=obj;const overwritten=obj.docs.filter(x=>existing.has(x.coll+'/'+x.id)).length;
    summary.textContent='Restore '+obj.docs.length+' entries? '+overwritten+' existing entries with matching dates or IDs will be replaced. A recovery copy of your current notes will be kept on this device first.';
    confirmBox.hidden=false;
  });
  const finishRestore=obj=>{
    // Never overwrite entries unless a complete pre-restore recovery copy can be retained.
    const before=collectBackup();
    localStorage.setItem('dsl.recovery.v1',JSON.stringify(before));
    const timestamps=new Map(before.docs.map(x=>[x.coll+'/'+x.id,Number(x.data.updatedAt)||0]));
    const docs=obj.docs.map(x=>({...x,data:{...x.data,updatedAt:Math.max(Date.now(),(timestamps.get(x.coll+'/'+x.id)||0)+1)}}));
    const n=importDocs(docs);candidate=null;confirmBox.hidden=true;
    msg.textContent=n+' entries queued for restore. '+savedStatus();
  };
  confirmBox.append(summary,el('div',{class:'actions'},
    el('button',{type:'button',class:'btn',id:'s-restoreyes',onclick:()=>run(()=>{if(candidate)finishRestore(candidate);})},'Restore entries'),
    el('button',{type:'button',class:'btn ghost',onclick:()=>{candidate=null;confirmBox.hidden=true;}},'Cancel')));
  const file=el('input',{type:'file',accept:'.json,application/json',id:'backupFile','aria-label':'Choose backup file'});
  file.onchange=async()=>{try{if(file.files[0])prepare(await file.files[0].text());}catch(e){msg.textContent='Could not read that backup file.';}};
  const backup=(copy)=>run(()=>{
    const text=JSON.stringify(collectBackup());
    if(copy){area.value=text;msg.textContent='Backup created in the box. Copy it and keep it somewhere safe.';}
    else{downloadText(text,'study-log-backup-'+todayKey()+'.json','application/json');msg.textContent='Backup download started. Keep the file somewhere safe.';}
    recordBackup();paintStamp();
  });
  return el('section',{class:'setsec',id:'backupSection'},el('h3',{text:'Keep your notes safe'}),stamp,
    el('p',{class:'hint',text:'Download a backup weekly and keep a copy outside this browser. Sync is helpful, but it does not replace a backup. Daily text EPUB files and device settings are separate.'}),
    el('div',{class:'actions'},el('button',{type:'button',class:'btn',id:'s-download',onclick:()=>backup(false)},'Download backup'),
      el('button',{type:'button',class:'btn ghost',id:'s-makebackup',onclick:()=>backup(true)},'Create backup text')),
    el('h4',{text:'Read your notes anywhere'}),
    el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>run(()=>downloadText(exportMarkdown(),'study-log-'+todayKey()+'.md','text/markdown'))},'Export Markdown'),
      el('button',{type:'button',class:'btn ghost',onclick:()=>run(printNotes)},'Print / Save PDF')),
    el('details',{},el('summary',{text:'Restore a backup'}),el('p',{class:'hint',text:'Choose a backup file or paste backup text. You can review the number of replacements before restoring.'}),
      file,area,el('button',{type:'button',class:'btn ghost',id:'s-restore',onclick:()=>prepare(area.value)},'Review restore'),confirmBox,
      el('button',{type:'button',class:'link',onclick:()=>run(()=>{
        const saved=localStorage.getItem('dsl.recovery.v1');if(!saved)throw new Error('No pre-restore recovery copy exists on this device.');
        prepare(saved);
      })},'Recover notes from before the last restore')),msg);
}
function dailyTextSection(){
  const msg=el('p',{class:'hint',id:'s-dtmsg',role:'status'});
  const list=el('div',{class:'stats'});
  const paintList=()=>{
    const ys=Object.keys(DT.years).sort();
    list.hidden=!ys.length;
    list.replaceChildren(...ys.map(y=>el('div',{class:'stat'},
      el('span',{text:y+': '+DT.years[y].count+' days loaded'}),
      el('button',{type:'button',class:'link',onclick:async()=>{
        try{await dtStore(y,true);}catch(e){}
        if(S.mode==='cloud'&&S.root){try{await S.root.collection('dailytext').doc(y).delete();}catch(e){}}
        delete DT.years[y];paintList();renderDailyCard();paintDtHints();
        msg.textContent='Removed '+y+'.';
      }},'Remove'))));
  };
  const file=el('input',{type:'file',id:'s-dtfile',accept:'.epub,application/epub+zip',multiple:true,class:'sr',tabindex:'-1','aria-hidden':'true'});
  const pick=el('button',{type:'button',class:'btn',id:'s-dtpick',onclick:()=>file.click()},'Load daily text file');
  file.addEventListener('change',async()=>{
    const fs=Array.from(file.files||[]);
    if(!fs.length) return;
    pick.disabled=true;
    const done=[];
    try{
      for(const f of fs){
        msg.textContent='Reading '+f.name+'...';
        const y=await importDailyText(f);
        done.push(y.count+' days for '+y.year);
      }
      msg.textContent='Loaded '+done.join(' and ')+'. It now shows at the top of Today.';
    }catch(e){
      msg.textContent=(done.length?'Loaded '+done.join(' and ')+'. ':'')+((e&&e.msg)||'Could not read that file. Make sure it is the EPUB version.');
    }finally{
      pick.disabled=false;file.value='';paintList();
    }
  });
  paintList();
  const yNow=new Date().getFullYear();
  const getLinks=el('div',{class:'actions'},[yNow,yNow+1].map(y=>
    el('a',{class:'btn ghost',href:'https://www.jw.org/finder?wtlocale=E&pub=es'+String(y).slice(2),target:'_blank',rel:'noopener noreferrer'},'Get '+y+' from jw.org')));
  return el('section',{class:'setsec',id:'dailyTextSection'},
    el('h3',{text:'Daily text'}),
    el('p',{text:"Load Examining the Scriptures Daily as an EPUB file from jw.org. Each day's scripture then shows in large letters at the top of Today, with the comments."}),
    el('p',{class:'hint',text:window.DSL.syncInfo().mode==='cloud'
      ?'Saved privately in your account, so it shows on every device where you sign in. Nobody else can see it. It is not put in backups. Load next year\'s book the same way when it comes out.'
      :'The file stays on this device and is not put in backups. Sign in under "Sign in and sync" and it will be saved privately in your account for your other devices. Load next year\'s book the same way when it comes out.'}),
    list,el('div',{class:'actions'},pick),file,msg,
    el('p',{class:'hint',text:'Need the file? Open the book on jw.org, tap the download button, and choose EPUB. Then come back and load it here.'}),
    getLinks);
}
/* ---------- display: appearance, text size, home screen name and icon ---------- */
const APP_NAMES=['Study Log','My Study','Daily Study','Bible Study'];
const APP_ICONS={
  book:{label:'Open Bible',src:'apple-touch-icon.png'},
  lamp:{label:'Lamp',bg:'#8F5609',path:'M12 3c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7zM8 16h8l-1 5H9z'},
  notebook:{label:'Notebook',bg:'#14262B',path:'M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2zM6 18a2 2 0 0 1 2-2h10M9.5 8h5M9.5 11h5'}
};
const iconCache={};
/* draws an icon as a PNG (iPhone home screens need PNG, not SVG) */
function iconPNG(key,size){
  const ic=APP_ICONS[key];
  if(!ic||ic.src) return ic?new URL(ic.src,location.href).href:'';
  const ck=key+size;
  if(iconCache[ck]) return iconCache[ck];
  const c=document.createElement('canvas');c.width=c.height=size;
  const x=c.getContext('2d');
  x.fillStyle=ic.bg;x.fillRect(0,0,size,size);
  const k=size/24*0.62;
  x.translate(size/2-12*k,size/2-12*k);x.scale(k,k);
  x.strokeStyle='#FFFFFF';x.lineWidth=1.6;x.lineCap='round';x.lineJoin='round';
  x.stroke(new Path2D(ic.path));
  return (iconCache[ck]=c.toDataURL('image/png'));
}
let manifestURL='';
function applyDisplay(){
  const st=window.DSL.settings,root=document.documentElement;
  if(st.theme==='light'||st.theme==='dark') root.dataset.theme=st.theme; else delete root.dataset.theme;
  const dark=st.theme==='dark'||(st.theme!=='light'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);
  S.dark=dark;applyBar();
  document.body.style.zoom=st.textSize==='s'?'0.92':st.textSize==='l'?'1.12':'';
  const name=APP_NAMES.indexOf(st.appName)>=0?st.appName:'Study Log';
  const icon=APP_ICONS[st.appIcon]?st.appIcon:'book';
  document.title=name;
  const tm=document.querySelector('meta[name="apple-mobile-web-app-title"]');if(tm) tm.content=name;
  const touch=document.querySelector('link[rel="apple-touch-icon"]');if(touch) touch.href=icon==='book'?'apple-touch-icon.png':iconPNG(icon,180);
  if(name!=='Study Log'||icon!=='book'){
    const base=new URL('./',location.href).href;
    const icons=icon==='book'?[{src:base+'icon-192.png',sizes:'192x192',type:'image/png'},{src:base+'icon-512.png',sizes:'512x512',type:'image/png'}]
      :[{src:iconPNG(icon,192),sizes:'192x192',type:'image/png'},{src:iconPNG(icon,512),sizes:'512x512',type:'image/png'}];
    const blob=new Blob([JSON.stringify({name:name,short_name:name,start_url:base,scope:base,display:'standalone',background_color:'#FFFFFF',theme_color:'#125450',icons:icons})],{type:'application/manifest+json'});
    if(manifestURL) URL.revokeObjectURL(manifestURL);
    manifestURL=URL.createObjectURL(blob);
    const ml=document.querySelector('link[rel="manifest"]');if(ml) ml.href=manifestURL;
  }
}
/* the phone's own bar at the top takes the color of the page under it */
function applyBar(){
  const c=S.tab==='today'?(S.dark?'#0F2530':'#16303F'):S.dark?'#123F3C':'#125450';
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{m.content=c;m.removeAttribute('media');});
}
function displaySection(D){
  const msg=el('p',{class:'hint',role:'status'});
  const save=patch=>{if(!D.saveSettings(patch)) msg.textContent='Could not save this setting on this device.';applyDisplay();renderSettings();};
  const seg=(label,key,opts,cur)=>el('div',{class:'field'},el('p',{class:'boxlabel',text:label}),
    el('div',{class:'seg3',role:'group','aria-label':label},opts.map(o=>el('button',{type:'button','aria-pressed':String(cur===o[0]),style:o[2]||null,onclick:()=>save({[key]:o[0]})},o[1]))));
  const st=D.settings;
  const name=el('select',{id:'s-appname'},APP_NAMES.map(n=>el('option',{value:n,text:n})));
  name.value=APP_NAMES.indexOf(st.appName)>=0?st.appName:'Study Log';
  name.addEventListener('change',()=>save({appName:name.value}));
  const icon=APP_ICONS[st.appIcon]?st.appIcon:'book';
  return el('section',{class:'setsec'},
    el('h3',{text:'Look and feel'}),
    seg('Appearance','theme',[['auto','Match phone'],['light','Light'],['dark','Dark']],st.theme==='light'||st.theme==='dark'?st.theme:'auto'),
    seg('Text size','textSize',[['s','Small','font-size:14px'],['m','Medium','font-size:16px'],['l','Large','font-size:19px']],st.textSize==='s'||st.textSize==='l'?st.textSize:'m'),
    el('div',{class:'field'},el('label',{for:'s-appname',text:'Name under the home screen icon'}),name),
    el('div',{class:'field'},el('p',{class:'boxlabel',text:'Home screen icon'}),
      el('div',{class:'iconpick',role:'group','aria-label':'Home screen icon'},Object.keys(APP_ICONS).map(k=>
        el('button',{type:'button','aria-pressed':String(icon===k),onclick:()=>save({appIcon:k})},el('img',{src:iconPNG(k,112),alt:''}),APP_ICONS[k].label)))),
    el('p',{class:'hint',text:'On iPhone, a new name or icon shows after you remove the app from your home screen and add it again. Your notes stay safe.'}),msg);
}
function weekSection(D){
  const cb=el('input',{type:'checkbox',id:'s-family'});
  cb.checked=D.settings.showFamily!==false;
  cb.addEventListener('change',()=>{D.saveSettings({showFamily:cb.checked});WK.paint(false);});
  return el('section',{class:'setsec'},
    el('h3',{text:'Week page'}),
    daysPicker(),
    el('div',{class:'checkrow'},cb,el('label',{for:'s-family',text:'Show Family Worship'})),
    el('p',{class:'hint',text:'Turn this off if Family Worship does not apply to you. This one is saved on this device only.'}));
}
/* ---------- privacy lock ----------
   A PIN screen over the app when it opens or comes back after a while. It keeps notes private
   from someone picking up the phone; it is not encryption. It can only be turned on while
   signed in, so a forgotten PIN can be reset by signing in again. */
const LOCK={hiddenAt:0,entry:''};
async function pinHash(pin){
  const data=new TextEncoder().encode('study-log-pin:'+pin);
  const buf=await crypto.subtle.digest('SHA-256',data);
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
function lockOn(){return !!window.DSL.settings.lockHash;}
function showLock(){
  if(!lockOn()||$('lockScreen')) return;
  LOCK.entry='';
  try{flushAll();}catch(e){}
  const dots=el('div',{class:'lockdots',role:'img','aria-label':'0 of 4 digits entered'},[0,1,2,3].map(()=>el('span')));
  const msg=el('p',{class:'lockmsg',role:'status'});
  const paint=()=>{dots.querySelectorAll('span').forEach((d,i)=>d.classList.toggle('on',i<LOCK.entry.length));dots.setAttribute('aria-label',LOCK.entry.length+' of 4 digits entered');};
  const press=async d=>{
    if(LOCK.entry.length>=4) return;
    LOCK.entry+=d;paint();
    if(LOCK.entry.length===4){
      const ok=(await pinHash(LOCK.entry))===window.DSL.settings.lockHash;
      if(ok){unlock();return;}
      msg.textContent='That PIN is not right. Try again.';LOCK.entry='';setTimeout(paint,250);
    }
  };
  const key=d=>el('button',{type:'button',class:'lockkey',onclick:()=>press(d)},d);
  const scr=el('div',{id:'lockScreen',role:'dialog','aria-modal':'true','aria-label':'Enter your PIN'},
    el('p',{class:'brand',text:document.title}),
    el('h2',{text:'Enter your PIN'}),dots,msg,
    el('div',{class:'lockpad'},['1','2','3','4','5','6','7','8','9'].map(key),el('span'),key('0'),
      el('button',{type:'button',class:'lockkey del','aria-label':'Delete',onclick:()=>{LOCK.entry=LOCK.entry.slice(0,-1);paint();}},'⌫')),
    el('button',{type:'button',class:'link',onclick:forgotPin},'Forgot PIN? Sign in with your email instead'));
  document.body.append(scr);
  document.body.classList.add('locked');
  scr.addEventListener('keydown',e=>{if(/^[0-9]$/.test(e.key)) press(e.key);else if(e.key==='Backspace'){LOCK.entry=LOCK.entry.slice(0,-1);paint();}});
  scr.tabIndex=-1;scr.focus();
}
function unlock(){const s=$('lockScreen');if(s) s.remove();document.body.classList.remove('locked');}
async function forgotPin(){
  if(!confirm('To reset your PIN, you will be signed out. Your notes stay safe in your account. Sign in again under Settings, then set a new PIN. Continue?')) return;
  window.DSL.saveSettings({lockHash:''});
  try{await window.DSL.cloudSignOut();}catch(e){}
  location.reload();
}
function setupLock(){
  if(lockOn()) showLock();
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden'){LOCK.hiddenAt=Date.now();return;}
    const after=Number(window.DSL.settings.lockAfter);
    const wait=(isNaN(after)?5:after)*60000;
    if(lockOn()&&LOCK.hiddenAt&&Date.now()-LOCK.hiddenAt>=wait) showLock();
  });
}
function lockSection(D){
  const st=D.settings,msg=el('p',{class:'hint',role:'status'});
  const signedIn=D.syncInfo().mode==='cloud';
  const kids=[el('h3',{text:'Privacy lock'}),
    el('p',{class:'hint',text:'Ask for a 4-digit PIN when the app opens, so your notes stay private if someone else picks up your phone.'})];
  if(!st.lockHash){
    if(!signedIn){
      kids.push(el('p',{class:'note',text:'Sign in under "Sign in and sync" first. That way, if you ever forget your PIN, you can reset it by signing in again.'}));
    }else{
      const a=el('input',{type:'password',inputmode:'numeric',maxlength:'4',id:'s-pin1',autocomplete:'new-password',placeholder:'4 digits'});
      const b=el('input',{type:'password',inputmode:'numeric',maxlength:'4',id:'s-pin2',autocomplete:'new-password',placeholder:'Same 4 digits again'});
      kids.push(labeled('New PIN',a),labeled('Repeat the PIN',b),el('div',{class:'actions'},el('button',{type:'button',class:'btn',onclick:async()=>{
        if(!/^\d{4}$/.test(a.value)){msg.textContent='Use exactly 4 digits.';return;}
        if(a.value!==b.value){msg.textContent='The two PINs do not match.';return;}
        if(!D.saveSettings({lockHash:await pinHash(a.value),lockAfter:st.lockAfter==null?5:st.lockAfter})){msg.textContent='Could not save the PIN on this device.';return;}
        renderSettings();
      }},'Turn on the lock')));
    }
  }else{
    const after=el('select',{id:'s-lockafter'},[[0,'Every time it opens'],[1,'After 1 minute away'],[5,'After 5 minutes away'],[15,'After 15 minutes away']].map(o=>el('option',{value:o[0],text:o[1]})));
    after.value=String(st.lockAfter==null?5:st.lockAfter);
    after.addEventListener('change',()=>D.saveSettings({lockAfter:Number(after.value)}));
    const cur=el('input',{type:'password',inputmode:'numeric',maxlength:'4',id:'s-pincur',autocomplete:'current-password',placeholder:'Current PIN'});
    kids.push(el('p',{class:'note',text:'The lock is on.'}),labeled('Lock',after),labeled('To turn it off, enter your current PIN',cur),
      el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:async()=>{
        if((await pinHash(cur.value))!==st.lockHash){msg.textContent='That PIN is not right.';return;}
        D.saveSettings({lockHash:''});renderSettings();
      }},'Turn off the lock')));
  }
  kids.push(msg);
  return el('section',{class:'setsec',id:'lockSection'},kids);
}

/* ---------- reminders: an iPhone Shortcut opens the app at a set time ---------- */
function remindersSection(){
  const msg=el('p',{class:'hint',role:'status'});
  const link=new URL('./',location.href).href;
  return el('section',{class:'setsec'},
    el('h3',{text:'Reminders'}),
    el('p',{class:'hint',text:'Notifications (above) can remind you once you are signed in. Without an account, use the free Shortcuts app on your iPhone to open the Study Log at the same time every day.'}),
    el('ol',{class:'qlist'},
      el('li',{text:'Open the Shortcuts app, tap Automation, then New Automation (or +).'}),
      el('li',{text:'Choose Time of Day, pick a time such as 7:00 AM, and choose Daily.'}),
      el('li',{text:'Set it to Run Immediately, then tap Next.'}),
      el('li',{text:'Add the action Open URLs, and paste the link copied below.'}),
      el('li',{text:'Tap Done. Make a second one for Saturday evening to plan next week\'s reading.'})),
    el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:async()=>{
      try{await navigator.clipboard.writeText(link);msg.textContent='Copied: '+link;}catch(e){msg.textContent='Copy this link: '+link;}
    }},'Copy the app\'s link')),
    el('p',{class:'hint',text:'On Android, the Clock app\'s alarm or a routine in your phone\'s settings can do the same.'}),msg);
}
function installSection(){
  return el('section',{class:'setsec'},
    el('h3',{text:'Put it on your phone'}),
    el('p',{text:'iPhone: open this page in Safari, tap the Share button, then Add to Home Screen.'}),
    el('p',{text:'Android: open this page in Chrome, open the menu, then Install app or Add to Home screen.'}),
    el('p',{class:'hint',text:'Once it is on your home screen it opens like an app and works without a connection.'}));
}
function renderSettings(){
  const D=window.DSL,box=$('view-settings');
  const nTrash=Object.values(COLL).reduce((a,st)=>a+Object.values(st.items).filter(x=>x.deletedAt).length,0);
  const trashSec=el('section',{class:'setsec'},el('h3',{text:'Trash'}),
    el('p',{class:'hint',text:'Deleted entries stay here until you restore them.'}),
    el('div',{class:'actions'},el('button',{type:'button',class:'btn ghost',onclick:()=>openLib('trash')},'Open Trash'+(nTrash?' ('+nTrash+')':''))));
  box.replaceChildren(
    el('div',{class:'bar'},el('button',{type:'button',class:'link',onclick:()=>setTab('today')},'Back to Today')),
    displaySection(D),preferencesSection(),pathSection(),dailyTextSection(),weekSection(D),
    window.SLG?window.SLG.shareSection():null,window.SLG?window.SLG.notifySection():null,remindersSection(),syncSection(D,D.settings),lockSection(D),aiSection(D,D.settings),backupSection(),trashSec,installSection());
}
function showSyncNote(note){
  const n=$('syncNote');
  n.hidden=!note;
  n.textContent=note||'';
}
/* ---------- tabs ---------- */
function setTab(t){
  S.tab=t;
  document.body.dataset.view=t;
  document.body.dataset.week=t==='week'?(S.weekMode||'week'):'';
  paintTitle();
  document.querySelectorAll('.tabs [data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===t)));
  ['today','week','groups','library','review','settings'].forEach(x=>{$('view-'+x).hidden=x!==t;});
  flushAll();
  if(t==='today'){S.step=null;renderToday();}
  applyBar();
  if(t==='week'){S.stop=null;WK.load(S.weekSel);MIN.load(minMonth());renderWeek();}
  gardenSoon();
  if(t==='library') showLib();
  if(t==='review') showRev();
  if(t==='settings') renderSettings();
  if(t==='groups'&&window.SLG) window.SLG.show();
}
function showRev(){
  const defs=[['overview','Overview'],['quiz','Quiz'],['verses','Verses'],['month','Month'],['history','History']];
  $('revTabs').replaceChildren(...defs.map(d=>el('button',{type:'button',class:'pill','aria-pressed':String(S.rev===d[0]),onclick:()=>{S.rev=d[0];showRev();}},d[1])));
  $('revOverview').hidden=S.rev!=='overview';
  renderMastStats();
  $('revQuiz').hidden=S.rev!=='quiz';
  $('revMonth').hidden=S.rev!=='month';
  $('revHistory').hidden=S.rev!=='history';
  $('revVerses').hidden=S.rev!=='verses';
  if(S.rev==='overview') renderOverview();
  if(S.rev==='verses') renderVerses();
  if(S.rev==='quiz') renderQuiz();
  if(S.rev==='month'){MO.load(S.monthSel);renderMonth();}
  if(S.rev==='history') renderHistory();
}

/* ---------- incoming data ---------- */
function onDays(snap){
  const m={};
  snap.docs.forEach(d=>{const v=d.data();if(v) m[d.id]=normDay(v,d.id);});
  placeMemo={};
  S.days=overlayOutbox('days',m,normDay);
  S.daysLoaded=true;
  if(!snap.metadata.fromCache){
    S.fresh=true;
    if(!writing&&dayTimer===null&&pending.size===0) updateSyncStatus();
  }
  syncDraft();
  if(S.studyCredit) creditStudy(S.studyCredit);
  renderToday();
  if(S.tab==='review'){renderMastStats();if(S.rev==='overview') renderOverview();}
  renderPath();
  if(S.tab==='week'&&S.weekMode==='month') renderMonthGlance();
  gardenSoon();
  if(S.tab==='review'&&S.rev==='history') renderHistory();
  if(S.tab==='review'&&S.rev==='month') renderMonth();
  if(S.tab==='library'&&COLL[S.lib]) renderColl(COLL[S.lib]);
}
function onWeeks(snap){
  const m={};
  snap.docs.forEach(d=>{const v=d.data();if(v) m[d.id]=normWeek(v,d.id);});
  /* saved weeks have been seen once the server answers, or when this device kept a copy of them */
  const mine=new Set(window.DSL.outbox().filter(x=>x.coll==='weeks').map(x=>x.id));
  S.weeksSeen=S.weeksSeen||S.mode==='local'||!snap.metadata.fromCache||snap.docs.some(d=>!mine.has(d.id)&&!pending.has('weeks/'+d.id));
  placeMemo={};
  WK.map=overlayOutbox('weeks',m,normWeek);
  WK.sync();
  renderToday();
  if(S.tab==='review'&&S.rev==='overview') renderOverview();
  if(S.tab==='week') renderWeek();
  gardenSoon();
}
function onMonths(snap){
  const m={};
  snap.docs.forEach(d=>{const v=d.data();if(v) m[d.id]=normMonth(v,d.id);});
  MO.map=overlayOutbox('months',m,normMonth);
  MO.sync();
}
function onMinistry(snap){
  const m={};
  snap.docs.forEach(d=>{const v=d.data();if(v) m[d.id]=normMin(v,d.id);});
  MIN.map=overlayOutbox('ministry',m,normMin);
  MIN.sync();
  if(S.tab==='review'&&S.rev==='overview') renderOverview();
}
function onQuizzes(snap){
  const m={};
  snap.docs.forEach(d=>{const v=d.data();if(v) m[d.id]=normQuiz(v,d.id);});
  S.quizzes=overlayOutbox('quizzes',m,normQuiz);
  renderNudge();
  if(S.tab==='review'&&S.rev==='overview') renderOverview();
  if(S.tab==='review'&&S.rev==='quiz'&&Q.phase==='setup'&&!Q.busy) renderQuiz();
  if(S.tab==='review'&&S.rev==='month') renderMonth();
}
function onColl(st,snap){
  const m={};
  snap.docs.forEach(d=>{const v=d.data();if(v) m[d.id]=st.cfg.norm(v,d.id);});
  window.DSL.outbox().filter(it=>it.coll===st.cfg.coll&&it.data).forEach(it=>{m[it.id]=st.cfg.norm(it.merge&&m[it.id]?Object.assign({},m[it.id],it.data):it.data,it.id);});
  if(st.draft&&(st.timer!==null||pending.has(st.cfg.coll+'/'+st.draft.id))) m[st.draft.id]=clone(st.draft);
  pending.forEach(it=>{
    if(it.coll!==st.cfg.coll) return;
    if(it.payload===null) delete m[it.id];
    else if(!m[it.id]) m[it.id]=st.cfg.norm(it.payload,it.id);
  });
  st.items=m;
  syncColl(st);
  if(st.cfg.custom){refreshShelf();renderNextBook();}
  if(st.cfg.key==='verses') renderVerse();
  if(S.tab==='review'&&S.rev==='overview') renderOverview();
  renderNudge();
  if(S.tab==='library'&&S.lib===st.cfg.key) renderColl(st);
  renderLibTabs();
  if(S.tab==='review'&&S.rev==='month') renderMonth();
  if(S.tab==='library'&&S.lib==='trash') renderTrash();
}
function onErr(e){
  setStatus(e&&e.code==='revoked'?'Access to your entries ended. Reopen the page to continue.':'Could not load your saved entries.','err');
}

/* ---------- daily text from the person's own EPUB file ----------
   The file is read on this device and kept in this browser's IndexedDB only.
   It is never part of the app's code, sync or backups. */
const DT={years:{},ready:false,open:false,uploaded:{}};
const MONTH_NAMES=['january','february','march','april','may','june','july','august','september','october','november','december'];
const dtClean=s=>String(s||'').replace(/[​­]/g,'').replace(/\s+/g,' ').trim();
function idbReq(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
let dtDbP=null;
function dtDb(){
  if(!dtDbP) dtDbP=new Promise((res,rej)=>{
    if(!window.indexedDB){rej(new Error('no idb'));return;}
    const r=indexedDB.open('dsl-dailytext',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('years');
    r.onsuccess=()=>res(r.result);
    r.onerror=()=>rej(r.error);
  });
  return dtDbP;
}
async function dtLoadAll(){
  try{
    const db=await dtDb();
    const all=await idbReq(db.transaction('years').objectStore('years').getAll());
    all.forEach(y=>{if(y&&y.year&&y.days) DT.years[y.year]=y;});
  }catch(e){}
  DT.ready=true;
  fillLater();
  renderDailyCard();
  paintHabits();
  paintDtHints();
  renderHome();
}
async function dtStore(y,remove){
  const db=await dtDb();
  const tx=db.transaction('years','readwrite');
  if(remove) tx.objectStore('years').delete(y); else tx.objectStore('years').put(y,y.year);
  await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error);});
}
function dtFor(k){const y=DT.years[k.slice(0,4)];return (y&&y.days[k])||null;}

/* small ZIP reader (an EPUB is a ZIP); needs DecompressionStream, which current phones have */
async function inflateRaw(data){
  const s=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function readZipText(buf,want){
  const dv=new DataView(buf),dec=new TextDecoder();
  let e=buf.byteLength-22;
  while(e>=0&&dv.getUint32(e,true)!==0x06054b50) e--;
  if(e<0) throw {msg:'That file is not an EPUB.'};
  const n=dv.getUint16(e+10,true);
  let p=dv.getUint32(e+16,true);
  const out=new Map();
  for(let i=0;i<n;i++){
    if(dv.getUint32(p,true)!==0x02014b50) throw {msg:'That EPUB file looks damaged. Try downloading it again.'};
    const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true);
    const nlen=dv.getUint16(p+28,true),xlen=dv.getUint16(p+30,true),clen=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=dec.decode(new Uint8Array(buf,p+46,nlen));
    p+=46+nlen+xlen+clen;
    if(!want.test(name)) continue;
    const start=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true);
    const data=new Uint8Array(buf,start,csize);
    if(method===0) out.set(name,dec.decode(data));
    else if(method===8){
      if(typeof DecompressionStream==='undefined') throw {msg:'This browser is too old to read the file. Update your phone, then try again.'};
      out.set(name,dec.decode(await inflateRaw(data)));
    }
  }
  return out;
}
function parseDailyText(files){
  let title='';
  files.forEach((t,name)=>{if(/\.opf$/i.test(name)){const m=t.match(/<dc:title[^>]*>([^<]*)/);if(m) title=m[1];}});
  const ym=title.match(/(20\d\d)/);
  if(!/Examining the Scriptures/i.test(title)||!ym) throw {msg:'That file is not Examining the Scriptures Daily. Download the EPUB of it from jw.org.'};
  const year=ym[1],days={},parser=new DOMParser();
  files.forEach((txt,name)=>{
    if(!/\.x?html$/i.test(name)||txt.indexOf('themeScrp')<0) return;
    let doc=parser.parseFromString(txt,'application/xhtml+xml');
    if(doc.querySelector('parsererror')) doc=parser.parseFromString(txt,'text/html');
    const th=doc.querySelector('.themeScrp');
    if(!th) return;
    /* the Memorial day has extra headings before the date */
    let dm=null,isMemorial=false;
    Array.from(doc.querySelectorAll('h1,h2,h3')).some(h=>{
      const ht=dtClean(h.textContent);
      dm=ht.match(/(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+([A-Za-z]+)\s+(\d{1,2})$/);
      if(dm) isMemorial=/memorial date/i.test(ht);
      return !!dm;
    });
    if(!dm) return;
    const mi=MONTH_NAMES.indexOf(dm[1].toLowerCase());
    if(mi<0) return;
    const key=year+'-'+pad(mi+1)+'-'+pad(+dm[2]);
    const a=th.querySelector('a');
    let quote=dtClean(th.textContent);
    const dash=quote.lastIndexOf('—');
    if(dash>0) quote=quote.slice(0,dash).trim();
    let full='';
    const href=a&&a.getAttribute('href');
    if(href&&href[0]==='#'){
      const c=doc.getElementById(href.slice(1));
      const pp=c&&c.querySelector('.extScrpCiteTxt');
      if(pp) full=dtClean(pp.textContent).replace(/^\^\s*\([^)]*\)\s*/,'').replace(/\*/g,'');
    }
    const memo=doc.querySelector('.closingContent');
    days[key]={ref:a?dtClean(a.textContent):'',quote:quote,full:full,
      body:Array.from(doc.querySelectorAll('.bodyTxt p')).map(p=>dtClean(p.textContent)).filter(Boolean),
      memorial:memo?dtClean(memo.textContent):'',isMemorial:isMemorial};
  });
  const count=Object.keys(days).length;
  if(count<300) throw {msg:'Could only find '+count+' days in that file. Try downloading the EPUB again.'};
  return {year:year,title:dtClean(title),count:count,days:days,loadedAt:Date.now()};
}
async function importDailyText(file){
  const buf=await file.arrayBuffer();
  const y=parseDailyText(await readZipText(buf,/\.(x?html|opf)$/i));
  try{await dtStore(y);}catch(e){throw {msg:'This browser would not save the daily text. If you are in a private window, open the app normally and try again.'};}
  if(S.mode==='cloud'&&S.root){try{await S.root.collection('dailytext').doc(y.year).set(y);}catch(e){}}
  DT.years[y.year]=y;
  renderDailyCard();
  paintDtHints();
  renderHome();
  return y;
}
/* The same link JW Library makes when you share a daily text, opened straight in the app.
   webDailyHref is the jw.org version, for devices without JW Library. */
const dtQuery=k=>'finder?srcid=jwlshare&wtlocale=E&prefer=lang&alias=daily-text&date='+k.replace(/-/g,'');
const libraryHref=k=>'jwlibrary:///'+dtQuery(k);
const webDailyHref=k=>'https://www.jw.org/'+dtQuery(k);
function renderDailyCard(){
  const box=$('dtCard');
  if(!box) return;
  const d=dtFor(S.sel),kids=[];
  paintCard('text');
  if(!d){
    /* one line, only until a daily text book has been loaded */
    fill(box,DT.ready&&!Object.keys(DT.years).length&&S.sel===todayKey()?el('p',{class:'hint'},'Load your Examining the Scriptures Daily file and the text and comments show here. ',
      el('button',{type:'button',class:'link',onclick:()=>{setTab('settings');const b=$('dailyTextSection');if(b) b.scrollIntoView({block:'start'});}},'Load the file')):null);
    return;
  }
  if(d.isMemorial) kids.push(el('p',{class:'dtmemo'},el('b',{text:'Memorial'}),' · after sundown'));
  if(d.memorial) kids.push(el('p',{class:'dtmemo',text:d.memorial}));
  if(DT.open){
    const body=el('div',{class:'dtbody'});
    if(d.full) body.append(el('p',{class:'dtverse'},el('b',{text:d.ref+' '}),d.full));
    d.body.forEach(t=>{
      const m=t.match(/^(.*?)\s+(w\d\d\.\d\d\s+[\d\-–,\s]+¶[\d\-–,\s]+)$/);
      if(m) body.append(el('p',{text:m[1]}),el('p',{class:'dtsrc',text:m[2]}));
      else body.append(el('p',{text:t}));
    });
    const code=bibleCode(d.ref);
    if(code) body.append(el('a',{class:'reflink',href:'jwlibrary:///finder?wtlocale=E&prefer=lang&pub=nwtsty&bible='+code},'Open '+d.ref+' in JW Library'));
    kids.push(body);
  }else if(d.body.length) kids.push(el('p',{class:'dtpeek',text:d.body[0]}));
  fill(box,kids);
}
/* show the day's scripture in the empty boxes, and save it once the person starts writing */
function paintDtHints(){
  const lk=$('link-text');
  if(lk){lk.href=libraryHref(draft.date);$('web-text').href=webDailyHref(draft.date);}
  try{if(window.SLG) window.SLG.paintShare($('dtShare'),draft.date);}catch(e){}
  const d=dtFor(draft.date);
  const r=$('d-text-ref'),v=$('d-text-vtext');
  if(r) r.placeholder='For example, Psalm 37:4';
  if(v) v.placeholder=d?dtLine(d):'The scripture, typed or pasted';
  const x=$('dtExtra');
  if(x){
    const kids=[];
    if(d){
      const code=bibleCode(d.ref);
      if(code) kids.push(el('div',{class:'reflinks'},el('a',{class:'reflink',href:'jwlibrary:///finder?wtlocale=E&prefer=lang&pub=nwtsty&bible='+code},'Open '+d.ref+' in JW Library')));
      if(d.full) kids.push(el('details',{class:'dtfull'},el('summary',{text:'Show the full verse'}),el('p',{},el('b',{text:d.ref+' '}),d.full)));
    }
    x.replaceChildren(...kids);
  }
  renderTodayChapters();
}
/* ---------- book and section introductions (intros.js) ---------- */
function sectionStartCh(bi,ch){
  const s=SECTION_STARTS[BOOKS[bi][0]]||[];
  return [1].concat(s).filter(c=>c<=ch).pop();
}
const isSectionStart=(bi,ch)=>ch===1||(SECTION_STARTS[BOOKS[bi][0]]||[]).indexOf(ch)>=0;
function introLinks(bi,ch){
  const book=BOOKS[bi][0];
  return el('div',{class:'reflinks'},
    el('a',{class:'reflink',href:'jwlibrary:///finder?wtlocale=E&prefer=lang&pub=nwtsty&bible='+String(bi+1).padStart(2,'0')+String(ch).padStart(3,'0')+'001'},(ch===1?book+' in the Study Bible':'Study notes for '+book+' '+ch)),
    el('a',{class:'reflink alt',href:'https://www.jw.org/en/search/?q='+encodeURIComponent('Introduction to '+book),target:'_blank',rel:'noopener noreferrer'},'“Introduction to '+book+'” video',svg(ICON_OUT)));
}
function bookIntroEl(bi){
  const I=(window.BIBLE_INTROS||{})[BOOKS[bi][0]];
  if(!I) return null;
  const fact=(l,v)=>el('div',{class:'stat'},el('span',{text:l}),el('b',{text:v}));
  return el('div',{class:'introbook'},
    el('div',{class:'introfacts'},fact('Name means',I.meaning),fact('Writer',I.writer),fact('Written',I.written),fact('Time covered',I.covers)),
    el('p',{text:I.setting}),
    el('p',{},el('b',{text:'Why it matters: '}),I.why),
    el('p',{class:'boxlabel',text:'Watch for'}),
    el('ul',{class:'qlist'},I.watch.map(w=>el('li',{text:w}))),
    el('p',{class:'hint'},'Written for this app, based on: ',...I.sources.map((x,i)=>[i?' · ':'',el('a',{href:x[1],target:'_blank',rel:'noopener noreferrer',text:x[0]})]).flat()));
}
/* Shown in Bible reading: a book's introduction on the day you start it, a short section
   introduction on the day a new section starts, and a folded "About" panel on other days */
function renderBibleIntro(){
  const box=$('bibleIntro');
  if(!box) return;
  let chs=todayChapters(draft.date);
  if(!chs.length){const r=parseRef(draft.bible.ref).out[0];if(r) chs=r.chapters.map(c=>gIndex(r.bi,c));}
  if(!chs.length){box.replaceChildren();return;}
  const start=chs.map(gPos).find(p=>isSectionStart(p.bi,p.ch));
  const p0=start||gPos(chs[0]);
  const book=BOOKS[p0.bi][0],I=(window.BIBLE_INTROS||{})[book];
  const secCh=sectionStartCh(p0.bi,p0.ch);
  const secText=I&&I.sections&&I.sections[secCh];
  if(start){
    const newBook=start.ch===1;
    const kids=[el('p',{class:'introcap',text:newBook?'New book: '+book:'New section: '+book+' '+start.ch})];
    if(newBook&&I){
      kids.push(bookIntroEl(p0.bi));
      if(secText) kids.push(el('p',{class:'introcap',text:'First section'}),el('p',{class:'introsec',text:secText}));
    }else{
      if(secText) kids.push(el('p',{class:'introsec',text:secText}));
      if(I) kids.push(el('details',{class:'dtfull'},el('summary',{text:'About '+book}),bookIntroEl(p0.bi)));
    }
    if(!I) kids.push(el('p',{class:'hint',text:'My introduction for '+book+' is still being written. The Study Bible and video below are the best place to start.'}));
    kids.push(introLinks(p0.bi,start.ch));
    box.replaceChildren(el('section',{class:'introcard'},kids));
    return;
  }
  if(!I){box.replaceChildren();return;}
  box.replaceChildren(el('details',{class:'dtfull'},el('summary',{text:'About '+book+(secText?' and this section':'')}),
    secText?el('p',{class:'introsec',text:secText}):null,bookIntroEl(p0.bi),introLinks(p0.bi,secCh)));
}

/* ---------- reading paths ---------- */
function readPath(){return (S.bible&&S.bible.path)||'whole';}
/* the reading for a week on the chosen path, as text like "Isaiah 58-59" */
function pathText(wk){
  const p=readPath(),w=weekDoc(wk);
  /* chapters carried over from last week come first; the shared workbook reading stays as it is */
  if(p==='workbook') return joinPlan(w&&w.carry,nz(w&&w.reading)||sharedReading(wk));
  if(p==='topics') return '';
  return myPlan(w);
}

/* the week's Meeting Workbook reading as someone in one of your groups entered it */
function sharedReading(wk,full){
  const r=window.SLG&&window.SLG.weekly(wk);
  if(!r||!nz(r.text)) return full?null:'';
  return full?r:nz(r.text);
}
const PATH_NOTE={
  whole:'The whole Bible at your own pace, starting wherever you like.',
  workbook:"The weekly Bible reading from the Meeting Workbook, spread over the week.",
  topics:'A few days of short readings on one topic at a time.'};
function setPath(v){
  if(readPath()===v||!bibleReady()) return;
  S.bible.path=v;
  saveBible({path:v});
  S.startOpen=v==='whole'&&!refList(pathText(mondayOf(todayKey()))).length;
  afterPathChange();
}
function afterPathChange(){
  S.planOpen=true;
  if(WK.draft) WK.paint(true);
  paintHabits();
  renderToday();
  if(S.tab==='settings'){const b=$('pathSection');if(b) b.replaceWith(pathSection());}
}
function pathPicker(){
  const cur=readPath();
  return el('div',{class:'pathpick'},
    el('div',{class:'seg3',role:'group','aria-label':'Reading path'},PATHS.map(o=>el('button',{type:'button','aria-pressed':String(cur===o[0]),onclick:()=>setPath(o[0])},o[1]))),
    el('p',{class:'hint',text:PATH_NOTE[cur]}));
}
function topicInfo(){
  const t=TOPICS.find(x=>x.id===S.bible.topic);
  const on=S.bible.topicDone||{};
  return t?{t:t,on:on,done:new Set(Object.keys(on).map(Number))}:null;
}
function topicNext(ti){
  ti=ti||topicInfo();
  if(!ti) return -1;
  for(let i=0;i<ti.t.days.length;i++) if(!ti.done.has(i)) return i;
  return -1;
}
function pickTopic(id){
  if(!bibleReady()) return;
  S.bible.topic=id;S.bible.topicStart=todayKey();S.bible.topicDone={};
  const none={};for(let i=0;i<10;i++) none[i]='';
  saveBible({topic:id,topicStart:S.bible.topicStart,topicDone:none});
  afterPathChange();
}
function tickTopic(i,k){
  const m=Object.assign({},S.bible.topicDone||{});
  if(k) m[String(i)]=k; else delete m[String(i)];
  S.bible.topicDone=m;
  saveBible({topicDone:{[i]:k}});
  const ti=topicInfo();
  noteReading(k||!ti?null:ti.t.days[i][0]);
}
/* k is the day that gets the credit: the open day on Today, the real today on Week */
function markTopic(i,on,k){
  const ti=topicInfo();
  if(!ti||!bibleReady()) return;
  k=k||draft.date;
  tickTopic(i,on?k:'');
  const day=eff()[k];
  if(on&&!(day&&day.bible.done)) setDay(k,'bible',Object.assign({done:true},day&&nz(day.bible.ref)?{}:{ref:ti.t.days[i][0]}));
  renderPath();renderTodayChapters();
}
function topicRow(ti,i,idp,k,when){
  const d=ti.t.days[i],id=idp+i,cb=el('input',{type:'checkbox',id:id}),r=findRefs(d[0])[0];
  cb.checked=ti.done.has(i);
  cb.addEventListener('change',()=>{markTopic(i,cb.checked,k);cb.checked=topicInfo().done.has(i);});
  return el('div',{class:'chrow'},cb,el('label',{for:id},el('span',{text:d[0]}),el('small',{class:'chsub',text:(when||'Day '+(i+1))+' · '+d[1]})),
    r?el('a',{class:'reflink',href:refHref(r)},'Open'):null);
}
function topicGrid(){
  const ti=topicInfo();
  return el('div',{class:'topics',role:'group','aria-label':'Topics'},TOPICS.map(t=>el('button',{type:'button',class:'topic','aria-pressed':String(!!ti&&ti.t.id===t.id),
    onclick:()=>{if(!ti||ti.t.id!==t.id) pickTopic(t.id);}},t.label)));
}
/* the reading ticked on this day stays put; otherwise the next one not read yet */
function topicAt(ti){const ticked=Object.keys(ti.on).find(x=>ti.on[x]===draft.date);return ticked!=null?Number(ticked):topicNext(ti);}
/* Today's box on the topic path: the next reading, or a nudge to pick a topic */
function topicToday(){
  const ti=topicInfo();
  if(!ti) return [el('p',{class:'boxlabel',text:"Today's reading"}),
    el('p',{class:'hint',text:'You are reading by topic. Pick a topic to start.'}),
    el('button',{type:'button',class:'btn ghost',style:'align-self:flex-start',onclick:()=>openStop('read')},'Pick a topic')];
  const i=topicAt(ti);
  if(i<0) return [el('p',{class:'boxlabel',text:ti.t.label}),
    el('p',{class:'hint',text:'You finished this topic.'}),
    el('button',{type:'button',class:'btn ghost',style:'align-self:flex-start',onclick:()=>openStop('read')},'Pick the next topic')];
  return [el('p',{class:'boxlabel',text:"Today's reading · "+ti.t.label}),el('div',{class:'todaych'},topicRow(ti,i,'tt-'))];
}
/* In the weeks before the Memorial, the daily text book lists a Bible reading for each day */
function memorialEl(k){
  if(S.bible.memorial===false) return null;
  const d=dtFor(k);
  if(!d||!d.memorial) return null;
  const seen=new Set(),refs=findRefs(d.memorial).filter(r=>!seen.has(r.label)&&seen.add(r.label));
  if(!refs.length) return null;
  return el('div',{class:'memread'},el('p',{class:'boxlabel',text:'Memorial Bible reading'}),
    el('div',{class:'refchips'},refs.map(r=>el('a',{class:'refchip',href:refHref(r)},r.label))));
}
function pathSection(){
  const mem=el('input',{type:'checkbox',id:'pref-memorial'});
  mem.checked=S.bible.memorial!==false;
  mem.onchange=()=>{if(!bibleReady()){mem.checked=!mem.checked;return;}S.bible.memorial=mem.checked;saveBible({memorial:mem.checked});renderTodayChapters();};
  return el('section',{class:'setsec',id:'pathSection'},el('h3',{text:'Bible reading path'}),
    pathPicker(),
    el('div',{class:'checkrow'},mem,el('label',{for:mem.id,text:'Add the Memorial Bible reading in the days before the Memorial'})),
    el('p',{class:'hint',text:'The Memorial reading comes from your daily text book, so it shows once you have added the book under Daily text.'}));
}

/* Bible reading: today's planned chapters, each with a box to tick and a link into JW Library.
   Ticking them all checks off Bible reading for the day. */
function chapterHref(g,v){const p=gPos(g);return 'jwlibrary:///finder?wtlocale=E&prefer=lang&pub=nwtsty&bible='+String(p.bi+1).padStart(2,'0')+String(p.ch).padStart(3,'0')+String(v||1).padStart(3,'0');}
function todayChapters(k){
  const wk=mondayOf(k),txt=pathText(wk);
  if(!txt) return [];
  const day=planDays(wk,txt,k<todayKey()?k:null).find(x=>x.k===k);
  return day?day.chs:[];
}
function renderTodayChapters(){
  renderBibleIntro();
  renderLastTime();
  const box=$('todayCh');
  if(!box) return;
  const memo=memorialEl(draft.date);
  if(readPath()==='topics'&&!offPlan.has(draft.date)){box.replaceChildren(...topicToday().concat(memo?[memo]:[]));return;}
  const chs=todayChapters(draft.date);
  if(!chs.length){
    /* nothing planned for this week yet: the card's own button goes to the plan */
    fill(box,memo);return;
  }
  box.replaceChildren(el('p',{class:'boxlabel',text:"Today's chapters"}),
    el('div',{class:'todaych'},chs.map(g=>{
      const id='tch-'+g,cb=el('input',{type:'checkbox',id:id});
      const wk=mondayOf(draft.date);
      cb.checked=beforeStart(draft.date)?isRead(g):chRead(g,wk);
      cb.addEventListener('change',()=>{
        if(!bibleReady()){cb.checked=!cb.checked;return;}
        holdStep('bible');
        markRead([g],cb.checked,draft.date);
        noteReading(cb.checked?null:[g]);
        if(chs.every(x=>chRead(x,wk))&&!draft.bible.done){
          draft.bible.done=true;
          if(!draft.bible.ref.trim()) draft.bible.ref=seqLabel(chs);
          touchDay();paintHabits();renderProgress();renderStreaks();
        }else if(draft.bible.done){
          /* the day names what was ticked, unless something else was typed there */
          const had=refList(draft.bible.ref);
          if(!nz(draft.bible.ref)||draft.bible.ref===seqLabel(had)){
            draft.bible.ref=seqLabel(cb.checked?had.filter(x=>x!==g).concat(g).sort((a,b)=>a-b):had.filter(x=>x!==g));
            touchDay();paintHabits();
          }
        }
      });
      return el('div',{class:'chrow'},cb,el('label',{for:id,text:rangeLabel(g,g)}),el('a',{class:'reflink',href:chapterHref(g)},'Open'));
    })),
    draft.bible.done&&!nz(draft.bible.ref)?el('div',{},el('p',{class:'hint',role:'status',text:'Tap the chapters you read, and they will be marked.'}),
      chs.length>1?el('button',{type:'button',class:'link',id:'readAll',onclick:()=>{
        if(!bibleReady()) return;
        holdStep('bible');
        const wk=mondayOf(draft.date),now=chs.filter(g=>!chRead(g,wk));
        markRead(now,true,draft.date);noteReading();
        draft.bible.ref=seqLabel(chs);S.autoRead={date:draft.date,ref:draft.bible.ref,chs:now};
        touchDay();paintHabits();renderProgress();renderStreaks();$('check-bible').focus({preventScroll:true});
      }},'I read '+seqLabel(chs)):''):'',
    offPlan.has(draft.date)?null:el('button',{type:'button',class:'link',style:'align-self:flex-start',onclick:()=>{offPlan.add(draft.date);renderToday();const r=$('d-bible-ref');if(r) r.focus();}},'Read something different?')||'',memo||'');
}
const dtLine=d=>d.quote+'—'+d.ref+(/[.!?]$/.test(d.ref)?'':'.');
/* Filling a box in for someone waits until the saved day is here, so it can never replace what
   they wrote in it on another device. What is waiting is remembered on this device, so a morning
   without a connection catches up later, even after the app was closed. */
function waitFill(habit,k){
  const w=clone(window.DSL.settings.fillWait||{});
  k=k||draft.date;
  w[k]=Object.assign({},w[k],{[habit]:1});
  window.DSL.saveSettings({fillWait:w});
}
/* What one tap on "Bible reading" may mark as read for a day: what was already ticked that day, else
   a usual day's share. When days were missed the share is bigger, and guessing would mark chapters
   nobody read, so then, and on a past day with later chapters read, it marks nothing. */
function dayShare(k){
  const wk=mondayOf(k),all=refList(pathText(wk)),share=todayChapters(k);
  const on=all.filter(g=>chRead(g,wk)&&dayRead(g)===k);
  if(on.length) return on;
  if(share.length>Math.ceil(all.length/7)||all.some(g=>chRead(g,wk)&&dayRead(g)>k)) return [];
  return share;
}
function fillPlanRef(){
  if(draft.bible.ref.trim()) return;
  if(!dayKnown(draft.date)||!S.bibleSeen){waitFill('bible');return;}
  draft.bible.ref=seqLabel(dayShare(draft.date));
}
function fillLater(){
  const w=window.DSL.settings.fillWait;
  if(!w||!Object.keys(w).length||!S.fresh||!allLoaded()||!S.bibleSeen||!DT.ready||writing||pending.size||dayTimer!==null) return;
  window.DSL.saveSettings({fillWait:{}});
  Object.keys(w).sort().forEach(k=>{
    const day=eff()[k];
    if(!day) return;
    if(w[k].text&&hasContent(day.text)&&!day.text.vtext.trim()){
      const d=dtFor(k);
      if(d) setDay(k,'text',Object.assign({vtext:dtLine(d)},day.text.ref.trim()?{}:{ref:d.ref}));
    }
    if(day.bible.done&&day.bible.ref.trim()&&(w[k].mark||w[k].bible)) markReadQuiet(day.bible.ref,k);
    else if((w[k].bible||w[k].mark)&&day.bible.done){
      const ref=seqLabel(dayShare(k));
      if(ref){setDay(k,'bible',{ref:ref});markReadQuiet(ref,k);}
    }
  });
}
function fillDtScripture(){
  const d=dtFor(draft.date),t=draft.text;
  if(!d||t.vtext.trim()) return false;
  if(!dayKnown(draft.date)){waitFill('text');return false;}
  if(!t.ref.trim()) t.ref=d.ref;
  t.vtext=dtLine(d);
  return true;
}

/* ---------- bullet points and lists in text boxes ----------
   Text stays plain (• ◦ 1. ☐ ☑ and CAPITAL headings), so backups, sync and AI help keep working. */
const MARK_RE=/^(\s*)([•◦☐☑]|\d+[.)])\s+/;
function splitLine(line){
  const m=line.match(MARK_RE);
  if(m) return {indent:m[1],mark:m[2],rest:line.slice(m[0].length)};
  const ind=line.match(/^\s*/)[0];
  return {indent:ind,mark:'',rest:line.slice(ind.length)};
}
function setText(ta,a,b,text,caret,native){
  let ok=false;
  if(native){
    ta.focus();
    ta.setSelectionRange(a,b);
    try{ok=document.execCommand('insertText',false,text)&&ta.value.slice(a,a+text.length)===text;}catch(e){ok=false;}
  }
  if(!ok){
    ta.setRangeText(text,a,b,'end');
    ta.dispatchEvent(new Event('input',{bubbles:true}));
  }
  ta.setSelectionRange(caret,caret);
}
function editLines(ta,fn){
  const v=ta.value,s=ta.selectionStart,e=ta.selectionEnd;
  const a=v.lastIndexOf('\n',s-1)+1;
  let b=v.indexOf('\n',Math.max(e-(e>s&&v[e-1]==='\n'?1:0),s));
  if(b<0) b=v.length;
  const lines=v.slice(a,b).split('\n');
  const text=fn(lines).join('\n');
  setText(ta,a,b,text,a+text.length,true);
}
const FMT_OPS={
  bullets:lines=>{
    const full=lines.filter(l=>l.trim());
    const all=full.length>0&&full.every(l=>/^[•◦]$/.test(splitLine(l).mark));
    return lines.map(l=>{
      const p=splitLine(l);
      if(all) return p.indent+p.rest;
      if(!l.trim()&&lines.length>1) return l;
      return p.indent+(p.indent.length?'◦ ':'• ')+p.rest;
    });
  },
  numbers:lines=>{
    const full=lines.filter(l=>l.trim());
    const all=full.length>0&&full.every(l=>/^\d/.test(splitLine(l).mark));
    let n=0;
    return lines.map(l=>{
      const p=splitLine(l);
      if(all) return p.indent+p.rest;
      if(!l.trim()&&lines.length>1) return l;
      n++;
      return p.indent+n+'. '+p.rest;
    });
  },
  todo:lines=>lines.map(l=>{
    if(!l.trim()&&lines.length>1) return l;
    const p=splitLine(l);
    const mk=p.mark==='☐'?'☑':p.mark==='☑'?'☐':'☐';
    return p.indent+mk+' '+p.rest;
  }),
  indent:lines=>lines.map(l=>{
    if(!l.trim()) return l;
    const p=splitLine(l);
    return '    '+p.indent+(p.mark?(p.mark==='•'?'◦':p.mark)+' ':'')+p.rest;
  }),
  outdent:lines=>lines.map(l=>{
    const p=splitLine(l);
    const ind=p.indent.replace(/^( {1,4}|\t)/,'');
    return ind+(p.mark?(p.mark==='◦'&&!ind?'•':p.mark)+' ':'')+p.rest;
  }),
  heading:lines=>{
    const full=lines.filter(l=>l.trim()),all=full.length>0&&full.every(l=>/^#{1,6} /.test(l));
    return lines.map(l=>!l.trim()?l:all?l.replace(/^#{1,6} /,''):'## '+l.replace(/^#{1,6} /,''));
  },
  quote:lines=>{
    const full=lines.filter(l=>l.trim()),all=full.length>0&&full.every(l=>l.startsWith('> '));
    return lines.map(l=>!l.trim()?l:all?l.slice(2):'> '+l);
  }
};
/* one formatting bar for every text box, the full-screen writer included:
   [id, label, icon, accessible name, action] */
const FMT_ICON={
  bullets:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="7" r="1.6" fill="currentColor"/><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="5" cy="17" r="1.6" fill="currentColor"/><path d="M10 7h10M10 12h10M10 17h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  numbers:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5h2v4M4 9h3M4 14h3l-3 4h3M10 7h10M10 12h10M10 17h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  todo:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="4" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4.5 16l1.5 1.5L9 14.5M12 7h8M12 16h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  indent:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 6h16M10 10h10M10 14h10M4 18h16M4 9.5l3 2.5-3 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  outdent:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 6h16M10 10h10M10 14h10M4 18h16M7 9.5L4 12l3 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const FMT_BTNS=[
  ['bold','Bold','',null,ta=>wrapSelection(ta,'**','**','important thought')],
  ['heading','Heading','',null,ta=>editLines(ta,FMT_OPS.heading)],
  ['bullets','Bullets',FMT_ICON.bullets,null,ta=>editLines(ta,FMT_OPS.bullets)],
  ['numbers','Numbers',FMT_ICON.numbers,null,ta=>editLines(ta,FMT_OPS.numbers)],
  ['todo','Checklist',FMT_ICON.todo,null,ta=>editLines(ta,FMT_OPS.todo)],
  ['quote','Quote','',null,ta=>editLines(ta,FMT_OPS.quote)],
  ['indent','',FMT_ICON.indent,'Indent',ta=>editLines(ta,FMT_OPS.indent)],
  ['outdent','',FMT_ICON.outdent,'Outdent',ta=>editLines(ta,FMT_OPS.outdent)],
  ['link','Link','',null,ta=>{
    const url=prompt('Paste a web link (https://…)');
    if(!url) return;
    if(!safeURL(url)){setStatus('Use a web address that starts with http or https.','err');return;}
    wrapSelection(ta,'[',']('+url+')','link text');
  }]
];
function fmtButtons(getTa,before){
  return FMT_BTNS.map(b=>el('button',{type:'button',class:'fmtb','aria-label':b[3]||null,
    onmousedown:e=>e.preventDefault(),
    onclick:()=>{const ta=getTa();if(!ta||!document.body.contains(ta)) return;if(before) before();ta.focus();b[4](ta);}},
    b[2]?svg(b[2]):null,b[1]||null));
}
/* Runs fn a moment after you leave a box, but never while a finger or the mouse is still down:
   what fn hides or shrinks would pull the button you are pressing out from under it. */
let pressed=false;
const afterPress=[];
function setupPress(){
  const up=()=>{pressed=false;setTimeout(()=>{if(!pressed) afterPress.splice(0).forEach(f=>f());},50);};
  document.addEventListener('pointerdown',()=>{pressed=true;},true);
  ['pointerup','pointercancel','contextmenu','dragend'].forEach(n=>document.addEventListener(n,up,true));
  window.addEventListener('blur',up);
}
function whenReleased(fn,ms){setTimeout(()=>{if(pressed) afterPress.push(fn);else fn();},ms);}
function setupFormatting(){
  setupPress();
  let target=null;
  const bar=el('div',{class:'fmtbar',role:'toolbar','aria-label':'Formatting',hidden:true});
  bar.append(...fmtButtons(()=>target));
  document.addEventListener('focusin',e=>{
    const t=e.target;
    if(t&&t.tagName==='TEXTAREA'&&t.classList.contains('fmt')&&!t.dataset.ownbar){
      target=t;
      if(bar.nextSibling!==t) t.parentNode.insertBefore(bar,t);
      bar.hidden=false;
    }
  });
  /* wait until the tap that moved focus has landed, so buttons below don't jump out from under it */
  document.addEventListener('focusout',()=>{
    whenReleased(()=>{
      const a=document.activeElement;
      if(a!==target&&!bar.contains(a)) bar.hidden=true;
    },350);
  });
  document.addEventListener('input',e=>{const t=e.target;if(t&&t.tagName==='TEXTAREA'&&t.classList.contains('fmt')) autoGrow(t);});
  document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.tagName==='TEXTAREA'&&t.classList.contains('fmt')) whenReleased(()=>{if(t!==document.activeElement) autoGrow(t,true);},400);});
  let rw=window.innerWidth;
  window.addEventListener('resize',()=>{if(window.innerWidth===rw) return;rw=window.innerWidth;document.querySelectorAll('textarea.fmt').forEach(t=>autoGrow(t,t!==document.activeElement));});
  /* Enter continues a list; Enter on an empty item ends it */
  document.addEventListener('beforeinput',e=>{
    const ta=e.target;
    if(!ta||ta.tagName!=='TEXTAREA'||!ta.classList.contains('fmt')) return;
    if((e.inputType!=='insertLineBreak'&&e.inputType!=='insertParagraph')||e.isComposing) return;
    const v=ta.value,s=ta.selectionStart;
    if(s!==ta.selectionEnd) return;
    const a=v.lastIndexOf('\n',s-1)+1;
    const m=v.slice(a,s).match(/^(\s*)([•◦☐☑]|\d+[.)])(\s+)(.*)$/);
    if(!m) return;
    let lineEnd=v.indexOf('\n',s);
    if(lineEnd<0) lineEnd=v.length;
    e.preventDefault();
    if(!m[4].trim()&&!v.slice(s,lineEnd).trim()){
      setText(ta,a,lineEnd,'',a,false);
      return;
    }
    let mk=m[2];
    if(/^\d/.test(mk)) mk=(parseInt(mk,10)+1)+mk.slice(-1);
    if(mk==='☑') mk='☐';
    const ins='\n'+m[1]+mk+' ';
    setText(ta,s,s,ins,s+ins.length,false);
  });
}

/* ---------- writing, connections, recovery and discovery ---------- */
const loadedCollections=new Set();
const activeItems=st=>Object.values(st.items).filter(i=>!i.deletedAt&&(!st.cfg.live||st.cfg.live(i)));
function validLinks(v){
  return Array.isArray(v)?v.filter(x=>x&&typeof x.coll==='string'&&typeof x.id==='string'&&
    ['days','notes','questions','verses','prayers','meetings','weeks','months','ministry','quizzes','books','lessons'].includes(x.coll))
    .map(x=>({coll:x.coll,id:x.id,...(['text','bible','study'].includes(x.habit)?{habit:x.habit}:{})})):[];
}
function sameLink(a,b){return a.coll===b.coll&&a.id===b.id&&(a.habit||'')===(b.habit||'');}
function savedStatus(){
  const state=window.DSL.syncStatus();
  if(S.mode!=='cloud') return 'Saved on this device';
  if(state.error) return state.error;
  return state.pending?'Saved on this device · Waiting to sync':'Synced';
}
function updateSyncStatus(){
  if(!writing&&!pending.size&&dayTimer===null&&[WK,MO,MIN].every(x=>x.timer===null)&&!Object.values(COLL).some(x=>x.timer!==null)) setStatus(savedStatus(),window.DSL.syncStatus().error?'retry':undefined);
}
function overlayOutbox(coll,map,norm){
  window.DSL.outbox().filter(x=>x.coll===coll).forEach(x=>{
    if(x.data===null){delete map[x.id];return;}
    const data=x.merge&&map[x.id]?window.DSL.mergeParts(map[x.id],x.data):x.data;
    map[x.id]=norm?norm(data,x.id):data;
  });
  return map;
}
function downloadText(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type:type||'text/plain;charset=utf-8'}));
  const a=el('a',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function recordBackup(){
  if(!window.DSL.saveSettings({lastBackup:Date.now()})) throw new Error('Could not save the backup date. Check device storage.');
  renderHome();
}
function allLoaded(){return loadedCollections.size===6+Object.keys(COLL).length;}
function preferencesSection(){
  const section=el('section',{class:'setsec'},el('h3',{text:'Your study space'}));
  [['showStreaks','Show streak counters'],['showProgress','Show daily completion tracking'],['backupReminders','Remind me to back up weekly']].forEach(([key,label])=>{
    const input=el('input',{type:'checkbox',id:'pref-'+key});input.checked=window.DSL.settings[key]!==false;
    input.onchange=()=>{if(!window.DSL.saveSettings({[key]:input.checked})) setStatus('Could not save this preference.','err');applyPreferences();};
    section.append(el('div',{class:'checkrow'},input,el('label',{for:input.id,text:label})));
  });

  return section;
}
function applyPreferences(){
  document.querySelector('[aria-label="Current streaks"]').hidden=window.DSL.settings.showStreaks===false;
  renderProgress();
  renderHome();
}
/* Today keeps one quiet line here: a reminder only when a backup is overdue */
function renderHome(){
  const box=$('studyHome');if(!box)return;
  const last=Number(window.DSL.settings.lastBackup)||0;
  const overdue=window.DSL.settings.backupReminders!==false&&(!last||Date.now()-last>7*86400000);
  box.hidden=!overdue;
  if(!overdue){box.replaceChildren();return;}
  box.replaceChildren(el('span',{text:last?'It has been over a week since your last backup.':'You have not backed up your notes on this device yet.'}),
    el('button',{type:'button',class:'notelink',onclick:()=>{setTab('settings');const b=$('backupSection');if(b) b.scrollIntoView({block:'center'});}},'Back up now'));
}
function quickNote(){
  flushAll();setTab('library');S.lib='notes';showLib();openItem(COLL.notes,null,{id:'blank',title:'',body:''});
}
function sourceLabel(src){
  if(src.coll==='days') return (HABITS.find(h=>h.key===src.habit)||{label:'Study'}).label+' · '+fmtDay(parseKey(src.id));
  const st=Object.values(COLL).find(st=>st.cfg.coll===src.coll);
  const item=st&&st.items[src.id];
  return item?(st.cfg.row(item).title||st.cfg.singular):src.coll+' · '+src.id;
}
function openTarget(src){
  if(writingDialog&&writingDialog.open) writingDialog.close();
  if(src.coll==='days'){
    openDay(src.id);
    const hb=HABITS.find(h=>h.key===src.habit);
    if(hb) holdStep(hb.key);
    if(hb&&hb.writer){paintHabits();openWriting({kind:'day',habit:hb.key});}
    else if(hb){expanded.add(hb.key);quickOpen.add(hb.key);paintHabits();$('habit-'+hb.key).scrollIntoView({block:'start'});}
    return;
  }
  const st=Object.values(COLL).find(x=>x.cfg.coll===src.coll);
  if(st){if(!st.items[src.id]||st.items[src.id].deletedAt){setStatus('This entry is in Trash or is no longer available.');return;}
    if(src.coll==='books'){openBook(src.id);return;}
    if(src.coll==='lessons'){openBook(st.items[src.id].book,st.items[src.id].item);return;}
    S.lib=st.cfg.key;setTab('library');openItem(st,src.id);return;}
  if(src.coll==='weeks'){openWeekNote(src);return;}
  if(src.coll==='months'){S.monthSel=src.id;S.rev='month';setTab('review');return;}
  if(src.coll==='ministry'){openMinistry(src.id);return;}
  if(src.coll==='quizzes'){const q=S.quizzes[src.id];if(q){S.rev='month';S.monthSel=q.date.slice(0,7);setTab('review');}}
}
/* opens a week where its note is: on the stop that holds it, or in the fold below */
function openWeekNote(src){
  const w=(WK.id===src.id&&WK.draft)||WK.map[src.id]||{},q=String(src.q||'').toLocaleLowerCase();
  const texts=WEEK_FLAT.filter(f=>f.type!=='check'&&f.type!=='select'&&nz(w[f.prop])),inPath=f=>PATH_FIELDS.some(x=>x.prop===f.prop);
  const hit=texts.find(f=>f.prop===src.prop)||(q&&texts.find(f=>String(w[f.prop]).toLocaleLowerCase().includes(q)))||texts.find(inPath);
  S.weekMode='week';S.weekSel=src.id;S.moreOpen=!hit||!inPath(hit)?weekHasMore(w):false;
  setTab('week');
  if(!hit) return;
  if(!inPath(hit)){
    const card=WEEK_FIELDS.find(g=>g.gid&&flatFields([g]).some(f=>f.prop===hit.prop));
    if(card) openCard('df-week-c-'+card.gid);
    const i=$('df-week-'+hit.prop);if(i) i.scrollIntoView({block:'center'});
    return;
  }
  const look=LOOK.indexOf(hit.prop);
  if(look>=0){S.stop='look';S.lookQ=look;S.lookWeek=src.id;}
  else{S.stop=Object.keys(NOTE_OF).find(k=>NOTE_OF[k]===hit.prop)||'read';if(S.stop==='read') S.planOpen=true;}
  renderPath(true);
  const i=$('wkp-'+hit.prop);if(i) i.scrollIntoView({block:'center'});
}
function searchRecords(){
  const records=[];
  Object.values(eff()).forEach(day=>HABITS.forEach(h=>{
    const item=day[h.key];if(!hasContent(item))return;
    records.push({src:{coll:'days',id:day.date,habit:h.key},title:item.title||item.ref||h.label,
      label:h.label+' · '+fmtDay(parseKey(day.date)),text:TEXTPROPS.map(p=>item[p]).join('\n'),updatedAt:day.updatedAt});
  }));
  Object.values(COLL).forEach(st=>activeItems(st).filter(item=>st.cfg.key!=='lessons'||lessonHasNotes(item)).forEach(item=>records.push({src:{coll:st.cfg.coll,id:item.id},title:st.cfg.row(item).title,
    label:st.cfg.plural,text:st.cfg.search(item),updatedAt:item.updatedAt})));
  [[WK,'Week'],[MO,'Month'],[MIN,'Ministry']].forEach(([st,label])=>{
    const map={...st.map};if(st.draft&&st.draft.updatedAt)map[st.id]=st.draft;
    Object.entries(map).forEach(([id,item])=>records.push({src:{coll:st.coll,id},title:label+' · '+(st===WK?fmtShort(parseKey(id))+' – '+fmtShort(addDays(parseKey(id),6)):id),label,text:Object.values(item).filter(x=>typeof x==='string').join('\n'),updatedAt:item.updatedAt}));
  });
  Object.values(S.quizzes).forEach(q=>records.push({src:{coll:'quizzes',id:q.id},title:'Quiz · '+q.date,label:'Quiz',text:q.results.map(x=>String((x&&x.q)||'')).join('\n'),updatedAt:q.updatedAt}));
  return records.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
}
let activeSearchRender=null;
function openSearch(){
  flushAll();
  const dialog=el('dialog',{class:'search-dialog','aria-label':'Search all your study notes'});
  const input=el('input',{type:'search',placeholder:'Search scriptures, thoughts, questions…','aria-label':'Search everything'});
  const rows=el('div',{class:'rows'}),count=el('p',{class:'hint',role:'status'});
  const render=()=>{
    const q=input.value.trim().toLocaleLowerCase();
    const found=searchRecords().filter(r=>!q||(r.title+' '+r.label+' '+r.text).toLocaleLowerCase().includes(q));
    count.textContent=!allLoaded()?'Loading your collection…':found.length+' matching entries';
    rows.replaceChildren(...found.map(r=>el('button',{type:'button',class:'row',onclick:()=>{dialog.close();openTarget(Object.assign({q:q},r.src));}},
      el('p',{class:'cap',text:r.label}),el('h3',{text:r.title||'Untitled'}),el('p',{class:'snip',text:searchSnippet(r.text,q)}))));
    if(!found.length) rows.append(el('p',{class:'empty-note',text:q?'No matching notes. Try another word or scripture.':'Your notes will appear here as you study.'}));
  };
  input.oninput=render;activeSearchRender=render;
  dialog.append(el('div',{class:'bar'},el('h2',{text:'Find a thought'}),el('button',{type:'button',class:'btn ghost',onclick:()=>dialog.close()},'Close')),input,count,rows);
  dialog.addEventListener('close',()=>{if(activeSearchRender===render)activeSearchRender=null;dialog.remove();});document.body.append(dialog);dialog.showModal();render();input.focus();
}
function readableSnippet(text){return String(text||'').replace(/^#{1,6}\s+/gm,'').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/^> /gm,'');}
function searchSnippet(text,q){
  const clean=readableSnippet(text).replace(/\s+/g,' '),i=q?clean.toLocaleLowerCase().indexOf(q):0;
  return (i>45?'…':'')+clean.slice(Math.max(0,i-45),Math.max(0,i-45)+200);
}
function renderTrash(){
  let box=$('trashList');if(!box){box=el('section',{id:'trashList',class:'view'});$('libBody').append(box);}
  box.hidden=S.lib!=='trash';
  const deleted=Object.values(COLL).flatMap(st=>Object.values(st.items).filter(x=>x.deletedAt).map(item=>({st,item}))).sort((a,b)=>b.item.deletedAt-a.item.deletedAt);
  box.replaceChildren(...[el('h2',{text:'Trash'}),el('p',{class:'hint',text:'Deleted entries stay here until you restore them. They are included in backups.'}),
    ...deleted.map(({st,item})=>el('div',{class:'trash-row'},
      el('div',{},el('strong',{text:st.cfg.row(item).title||'Untitled'}),el('p',{class:'hint',text:st.cfg.plural+' · Deleted '+new Date(item.deletedAt).toLocaleDateString()})),
      el('button',{type:'button',class:'btn ghost',onclick:()=>{
        const restored={...item,deletedAt:0,updatedAt:Date.now()};st.items[item.id]=restored;enqueue(st.cfg.coll,item.id,restored);renderTrash();renderLibTabs();
      }},'Restore'))),!deleted.length?el('p',{class:'empty-note',text:'Nothing in Trash.'}):null].filter(Boolean));
}
let writingDialog=null,writingSession=null;
function openWriting(session){
  if(writingDialog&&writingDialog.open)writingDialog.close();
  writingSession=session;
  const isDay=session.kind==='day',st=session.st;
  const item=()=>isDay?draft[session.habit]:st.draft;
  const bodyKey=isDay?'note':'body';
  const src=isDay?{coll:'days',id:draft.date,habit:session.habit}:{coll:st.cfg.coll,id:st.draft.id};
  const touch=()=>{if(isDay){item().updatedAt=Date.now();touchDay();paintSummary(session.habit);}else touchColl(st);};
  const dialog=el('dialog',{class:'writing-dialog','aria-label':'Study note editor'});writingDialog=dialog;
  const title=el('input',{class:'writing-title',type:'text','aria-label':isDay?'Topic':'Note title',placeholder:isDay?'What are you studying?':'Give this note a title',value:(isDay?item().ref:item().title)||''});
  const reference=isDay?null:el('input',{type:'text','aria-label':'Topic',placeholder:'Topic, Bible book, or character',value:item().topic||''});
  const reflinks=el('div',{class:'reflinks'});
  refLink(reflinks,isDay?title.value:reference.value);
  const ta=el('textarea',{id:'writingBody',class:'writing-body fmt','data-ownbar':'1',rows:16,'aria-label':'Study notes',placeholder:'Start writing. A thought, a question, a connection…'});ta.value=item()[bodyKey]||'';
  const preview=el('article',{class:'writing-preview',hidden:true});
  const status=el('p',{id:'writingStatus',class:'hint',role:'status',text:$('statusText').textContent});
  const meta=el('p',{class:'hint',text:isDay?HABITS.find(x=>x.key===session.habit).label+' · '+fmtDay(parseKey(draft.date)):'Notebook · '+new Date(item().updatedAt||Date.now()).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})});
  const edit=(key,val)=>{item()[key]=val;touch();};
  if(isDay) title.oninput=()=>{edit('ref',title.value);refLink(reflinks,title.value);};
  else{title.oninput=()=>edit('title',title.value);reference.oninput=()=>{edit('topic',reference.value);refLink(reflinks,reference.value);};}
  ta.oninput=()=>{edit(bodyKey,ta.value);wordCount.textContent=ta.value.trim()?ta.value.trim().split(/\s+/).length+' words':'Your space to think';};
  const wordCount=el('span',{class:'hint',text:ta.value.trim()?ta.value.trim().split(/\s+/).length+' words':'Your space to think'});
  const toolbar=el('div',{class:'writing-toolbar',role:'toolbar','aria-label':'Format study notes'});
  toolbar.append(...fmtButtons(()=>ta,()=>{if(!preview.hidden) readBtn.click();}));
  const readBtn=el('button',{type:'button',class:'btn ghost',onclick:()=>{
    const read=preview.hidden;preview.hidden=!read;ta.hidden=read;toolbar.hidden=read;
    readBtn.textContent=read?'Edit note':'Read note';
    preview.replaceChildren(...[el('h1',{text:title.value||(reference&&reference.value)||'Study note'}),el('p',{class:'hint',text:meta.textContent}),reference&&reference.value?el('p',{text:reference.value}):null,richText(ta.value)].filter(Boolean));
  }},'Read note');
  const message=el('p',{class:'hint',role:'status'});
  const links=el('div',{class:'note-connections'});
  const paintLinks=()=>renderConnections(links,item(),src,()=>touch());
  /* Personal study: the smaller boxes that go with the main notes */
  const extras=[];
  if(isDay&&session.habit==='study'){
    const box=(prop,label,hint)=>{
      const t=el('textarea',{class:'fmt','data-ownbar':'1',rows:2,id:'w-'+prop,'aria-label':label,placeholder:hint});
      t.value=item()[prop]||'';
      t.oninput=()=>{edit(prop,t.value);if(prop==='question') qBtn.disabled=!!item().qSaved||!t.value.trim();};
      return el('div',{class:'field'},el('label',{for:'w-'+prop,text:label}),t);
    };
    const qBtn=el('button',{type:'button',class:'btn ghost',onclick:()=>{saveQuestion('study');if(item().qSaved){addConnection(item(),{coll:'questions',id:item().qSaved});touch();}qBtn.disabled=true;qBtn.textContent='Saved to Questions';paintLinks();}},
      item().qSaved?'Saved to Questions':'Save to Questions');
    qBtn.disabled=!!item().qSaved||!String(item().question||'').trim();
    extras.push(box('apply','How I can apply it','Something specific I will do'),box('question','Question to look into next',''),el('div',{class:'actions'},qBtn));
  }
  const close=el('button',{type:'button',class:'btn',onclick:()=>dialog.close()},'Done');
  dialog.append(el('div',{class:'writing-top'},el('button',{type:'button',class:'link',onclick:()=>dialog.close()},'← Back'),status,
    el('button',{type:'button',class:'link',onclick:()=>{dialog.classList.toggle('expanded');}},'Expand'),readBtn),
    meta,title,...(reference?[reference]:[]),reflinks,toolbar,ta,preview,el('div',{class:'bar'},wordCount),...extras,
    links,message,el('div',{class:'writing-footer'},
      el('button',{type:'button',class:'link',onclick:()=>downloadText('# '+(title.value||'Study note')+'\n\n'+meta.textContent+'\n\n'+(reference?reference.value+'\n\n':'')+ta.value,'study-note.md','text/markdown')},'Export note'),
      !isDay?el('button',{type:'button',class:'link danger',onclick:()=>{if(confirm('Move this note to Trash? You can restore it later.')){deleteItem(st);dialog.close();}}},'Move to Trash'):null,close));
  /* notes from another device reach the open page too */
  if(isDay) session.refresh=()=>{
    if(draft.date!==src.id) return;
    setBox(title,String(item().ref||''));setBox(ta,String(item()[bodyKey]||''));
    ['apply','question'].forEach(p=>{const t=$('w-'+p);if(t) setBox(t,String(item()[p]||''));});
    paintLinks();
  };
  document.body.append(dialog);dialog.showModal();paintLinks();
  dialog.addEventListener('close',()=>{
    flushAll();if(isDay){paintHabits(true);renderToday();}else{
      if(writingDialog===dialog&&st.draft&&st.draft.id===src.id){st.open=null;st.draft=null;}
      renderColl(st);renderHome();
    }
    dialog.remove();if(writingDialog===dialog){writingDialog=null;writingSession=null;}
    newDay();
  });
  ta.focus();
}
function wrapSelection(ta,before,after,fallback){
  const a=ta.selectionStart,b=ta.selectionEnd,text=ta.value.slice(a,b)||fallback;
  setText(ta,a,b,before+text+after,a+before.length+text.length,false);
}
function safeURL(url){try{return ['http:','https:'].includes(new URL(url).protocol);}catch(e){return false;}}
function appendInline(parent,text){
  const re=/\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;let pos=0,m;
  while((m=re.exec(text))){
    parent.append(document.createTextNode(text.slice(pos,m.index)));
    if(m[1])parent.append(el('strong',{text:m[1]}));
    else if(safeURL(m[3]))parent.append(el('a',{href:m[3],target:'_blank',rel:'noopener noreferrer',text:m[2]}));
    else parent.append(document.createTextNode(m[0]));pos=re.lastIndex;
  }
  parent.append(document.createTextNode(text.slice(pos)));return parent;
}
function addConnection(item,src){item.links=validLinks(item.links);if(!item.links.some(x=>sameLink(x,src)))item.links.push(src);}
function renderConnections(box,item,src,touch){
  const links=validLinks(item.links);
  const backlinks=searchRecords().filter(r=>{
    if(sameLink(r.src,src))return false;
    const st=Object.values(COLL).find(st=>st.cfg.coll===r.src.coll);
    const d=st?st.items[r.src.id]:r.src.coll==='days'&&eff()[r.src.id]&&eff()[r.src.id][r.src.habit];
    return d&&validLinks(d.links).some(x=>sameLink(x,src))&&!links.some(x=>sameLink(x,r.src));
  });
  box.replaceChildren(el('h3',{text:'Connected thoughts'}),
    ...links.map(link=>el('div',{class:'connection-row'},el('button',{type:'button',class:'link',onclick:()=>openTarget(link)},sourceLabel(link)),
      el('button',{type:'button',class:'link',onclick:()=>{item.links=validLinks(item.links).filter(x=>!sameLink(x,link));touch();renderConnections(box,item,src,touch);},'aria-label':'Remove connection to '+sourceLabel(link)},'Remove'))),
    ...backlinks.map(r=>el('button',{type:'button',class:'link',onclick:()=>openTarget(r.src)},'Linked from '+r.title)),
    el('button',{type:'button',class:'btn ghost',onclick:()=>pickConnection(src,link=>{addConnection(item,link);touch();renderConnections(box,item,src,touch);})},'Connect another note'));
}
function pickConnection(src,onPick){
  const dialog=el('dialog',{class:'search-dialog','aria-label':'Connect a note'}),rows=el('div',{class:'rows'});
  const input=el('input',{type:'search','aria-label':'Find a note to connect',placeholder:'Find a topic, character, question…'});
  const paint=()=>{
    const q=input.value.toLowerCase();rows.replaceChildren(...searchRecords().filter(r=>!sameLink(r.src,src)&&(r.title+' '+r.text).toLowerCase().includes(q)).map(r=>
      el('button',{type:'button',class:'row',onclick:()=>{onPick(r.src);dialog.close();}},el('p',{class:'cap',text:r.label}),el('strong',{text:r.title}))));
    if(!rows.childElementCount)rows.append(el('p',{class:'hint',text:'No other matching notes yet.'}));
  };
  dialog.append(el('div',{class:'bar'},el('h2',{text:'Connect a thought'}),el('button',{type:'button',class:'btn ghost',onclick:()=>dialog.close()},'Cancel')),input,rows);
  dialog.onclose=()=>dialog.remove();input.oninput=paint;document.body.append(dialog);dialog.showModal();paint();input.focus();
}
function exportMarkdown(){
  const backup=collectBackup();
  return '# My Study Log\n\nExported '+new Date().toLocaleString()+'\n\n'+backup.docs.map(({coll,id,data})=>{
    const lines=['## '+coll+' · '+id+(data.deletedAt?' (Trash)':'')];
    const write=(obj,level)=>Object.entries(obj).forEach(([k,v])=>{
      if(['id','createdAt','updatedAt','deletedAt','links'].includes(k)||v===''||v===null||v===false)return;
      if(typeof v==='object'&&!Array.isArray(v)){lines.push('\n'+'#'.repeat(Math.min(level,6))+' '+k);write(v,level+1);}
      else lines.push('\n**'+k+'**\n\n'+(Array.isArray(v)?JSON.stringify(v,null,2):String(v)));
    });
    write(data,3);
    if(validLinks(data.links).length)lines.push('\nConnected to: '+data.links.map(sourceLabel).join('; '));
    return lines.join('\n');
  }).join('\n\n---\n\n');
}
function printNotes(){
  const markdown=exportMarkdown();
  const win=window.open('','_blank');if(!win){setStatus('Allow popups to open the printable document.','err');return;}
  win.document.title='My Study Log';
  const style=win.document.createElement('style');style.textContent='body{font:17px/1.65 Georgia,serif;max-width:760px;margin:40px auto;padding:20px;color:#172c2b}h1,h2,h3{font-family:system-ui;break-after:avoid}p{white-space:pre-wrap}a{color:inherit}.rt-li{padding-left:24px}.mk{margin-right:12px}blockquote{border-left:3px solid #aaa;padding-left:18px}button{font:inherit;padding:10px 18px}@media print{button{display:none}body{margin:0;max-width:none}}';
  win.document.head.append(style);
  const button=win.document.createElement('button');button.textContent='Print / Save as PDF';button.onclick=()=>win.print();
  win.document.body.append(button,win.document.importNode(richText(markdown),true));
}
function initStudySpace(){
  $('mastBtns').prepend(
    el('button',{type:'button',class:'round',onclick:openSearch},svg(ICON_SEARCH),el('span',{class:'sr',text:'Search everything'})),
    el('button',{type:'button',class:'round gold','aria-label':'Quick note',onclick:quickNote},svg(ICON_PLUS)));
  document.querySelectorAll('.editor').forEach(editor=>{
    const st=Object.values(COLL).find(st=>st.ui.editor===editor);
    const connections=el('div',{class:'note-connections'});editor.append(connections);st.ui.connections=connections;
  });
  applyPreferences();
  window.addEventListener('dsl-sync',updateSyncStatus);
  window.addEventListener('pagehide',flushAll);
  document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();if(!document.body.classList.contains('locked')&&!document.querySelector('dialog[open]'))openSearch();}});
}

/* the phone's keyboard is open when a box has the focus and the visible page got much shorter */
function watchKeyboard(){
  const vv=window.visualViewport;
  if(!vv||!window.matchMedia('(pointer:coarse)').matches) return;
  let tall=0,wide=0;
  const check=()=>{
    const now=vv.height*vv.scale,a=document.activeElement;
    if(window.innerWidth!==wide){wide=window.innerWidth;tall=0;}
    tall=Math.max(tall,now);
    document.body.classList.toggle('typing',tall-now>150&&!!a&&/^(INPUT|TEXTAREA)$/.test(a.tagName));
  };
  vv.addEventListener('resize',check);
  document.addEventListener('focusin',check);
  check();
}
watchKeyboard();

/* ---------- wiring ---------- */
$('prev').appendChild(svg(ICON_LEFT));
$('next').appendChild(svg(ICON_RIGHT));
$('wprev').appendChild(svg(ICON_LEFT));
$('wnext').appendChild(svg(ICON_RIGHT));
$('mprev').appendChild(svg(ICON_LEFT));
$('mnext').appendChild(svg(ICON_RIGHT));
$('dprev').appendChild(svg(ICON_LEFT));
$('dnext').appendChild(svg(ICON_RIGHT));
/* the arrow keeps the focus, for going on by keyboard */
const stepDay=(b,n)=>()=>{const k=keyOf(addDays(parseKey(S.sel),n));if(k>todayKey()) return;goTo(k);(b.disabled?$('dateBtn'):b).focus({preventScroll:true});};
$('dprev').addEventListener('click',stepDay($('dprev'),-1));
$('dnext').addEventListener('click',stepDay($('dnext'),1));
$('dateBtn').addEventListener('click',()=>openDayPick($('dayPick').hidden));
/* a date box reports every half-typed date, so the day opens on Enter or the button */
const openPicked=()=>{const k=$('pickDate').value,ok=/^\d{4}-\d\d-\d\d$/.test(k)&&k>=$('pickDate').min&&k<=todayKey();
  $('pickMsg').textContent=ok?'':'Choose a full date, up to today.';
  if(ok){goTo(k);$('dateBtn').focus({preventScroll:true});}else $('pickDate').focus();};
$('pickDate').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();openPicked();}});
$('pickGo').addEventListener('click',openPicked);
$('prev').addEventListener('click',()=>goTo(keyOf(addDays(parseKey(S.sel),-7))));
$('next').addEventListener('click',()=>{const t=todayKey();if(S.sel<t){const k=keyOf(addDays(parseKey(S.sel),7));goTo(k<t?k:t);}});
$('jumpToday').addEventListener('click',()=>goTo(todayKey()));
$('wkVerse').href=refHref(findRefs('Proverbs 4:18')[0]);
$('wkMonth').addEventListener('click',()=>{S.glanceMonth=null;setWeekMode('month');});
$('wkGarden').addEventListener('click',openGarden);
$('wkFam').addEventListener('click',()=>{S.stop='fam';renderPath(true);$('wkPanel').scrollIntoView({block:'nearest'});});
$('wkLook').addEventListener('click',()=>{S.stop='look';S.lookQ=null;renderPath(true);$('wkPanel').scrollIntoView({block:'nearest'});});
$('wprev').addEventListener('click',()=>goWeek(keyOf(addDays(parseKey(S.weekSel),-7))));
$('wnext').addEventListener('click',()=>{if(S.weekSel<keyOf(addDays(parseKey(mondayOf(todayKey())),7))) goWeek(keyOf(addDays(parseKey(S.weekSel),7)));});
$('mprev').addEventListener('click',()=>goMonth(-1));
$('mnext').addEventListener('click',()=>{if(S.monthSel<monthOf(new Date())) goMonth(1);});
$('retry').addEventListener('click',()=>{setStatus('Saving...');window.DSL.retrySync();pump();});
$('openSettings').addEventListener('click',()=>setTab('settings'));
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  /* when an update arrives, save what is open and reload once so the new version runs */
  const hadSW=!!navigator.serviceWorker.controller;
  let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadSW||reloading) return;
    reloading=true;
    try{flushAll();}catch(e){}
    setTimeout(()=>location.reload(),400);
  });
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') r.update().catch(()=>{});});
  }).catch(()=>{});
}
document.querySelectorAll('.tabs [data-tab]').forEach(b=>b.addEventListener('click',()=>{if(S.weekMode==='garden') S.weekMode='week';setTab(b.dataset.tab);}));
$('histSearch').addEventListener('input',e=>{S.hq=e.target.value;S.histLimit=30;renderHistory();});
$('more').addEventListener('click',()=>{S.histLimit+=30;renderHistory();});
/* a new day began while the app was open; an open writer finishes the day it was opened on first */
function newDay(){
  const t=todayKey();
  if(t===lastToday||(writingDialog&&writingDialog.open)) return;
  const wasToday=draft.date===lastToday&&dayTimer===null;
  lastToday=t;
  if(wasToday) goTo(t); else renderToday();
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible'){flushAll();return;}
  newDay();
});

/* ---------- start ---------- */
COLL_CFG.forEach(setupColl);
B.ui=el('div',{class:'view',hidden:true});
$('libBody').append(B.ui);
/* built once the path's own boxes exist */
WK.build($('weekForm'));
MIN.build($('ministryForm'));
MO.build($('monthForm'));
WK.load(S.weekSel);
MIN.load(minMonth());
MO.load(S.monthSel);
applyDisplay();
setupLock();
if(window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyDisplay);
setupFormatting();
setupWeek();
dtLoadAll();
buildHabits();
initStudySpace();
openExpanded();
paintHabits(true);
renderToday();
renderLibTabs();
setTab('today');
setStatus('Loading your entries...');
/* what together.js (groups and notifications) uses from here */
window.SLAPP={el:el,svg:svg,ICON_LEFT:ICON_LEFT,ICON_RIGHT:ICON_RIGHT,$:$,todayKey:todayKey,keyOf:keyOf,parseKey:parseKey,addDays:addDays,mondayOf:mondayOf,fmtDay:fmtDay,nz:nz,cut:cut,
  dtFor:dtFor,dtLine:dtLine,findRefs:findRefs,refHref:refHref,libraryHref:libraryHref,setTab:setTab,setStatus:setStatus,labeled:labeled,
  tab:()=>S.tab,
  day:k=>eff()[k]||null,
  streak:key=>streakFor(key,eff()),
  readInfo:()=>{
    const p=readPath(),ti=topicInfo();
    return {path:p,label:p==='topics'?(ti?'Topic: '+ti.t.label:'Reading by topic'):p==='workbook'?'Meeting Workbook reading':'Reading the whole Bible',read:countRead(),total:TOTAL_CH};
  },
  openStop:openStop,
  openDay:(k,habit)=>{setTab('today');openTarget({coll:'days',id:k,habit:habit||'text'});},
  refreshPlan:()=>{renderPath();renderToday();renderTodayChapters();},
  goSettings:id=>{setTab('settings');const b=$(id);if(b) b.scrollIntoView({block:'start'});}
};

(async function connect(){
  const slow=setTimeout(()=>{if(!S.fresh) setStatus('Still loading your entries... If this does not change, close the app fully and open it again.');},10000);
  let conn=null;
  try{conn=await window.DSL.connect();}catch(e){}
  S.connecting=false;
  if(!conn||!conn.root){
    clearTimeout(slow);
    window.SLAPP.conn={mode:'none'};
    S.fresh=true;
    setStatus('Saving is not available in this browser.','err');
    renderToday();
    return;
  }
  S.root=conn.root;
  S.mode=conn.mode;
  showSyncNote(conn.note);
  pump();
  const sub=(coll,field,ok)=>{
    const query=S.root.collection(coll).orderBy(field,'desc');
    const receive=s=>{
      if(S.mode==='local'||!s.metadata.fromCache)loadedCollections.add(coll);
      ok(s);renderHome();fillLater();
      if(activeSearchRender)activeSearchRender();
    };
    if(S.mode==='cloud')query.onSnapshot({includeMetadataChanges:true},receive,onErr);
    else query.onSnapshot(receive,onErr);
  };
  sub('days','date',s=>{clearTimeout(slow);onDays(s);});
  sub('weeks','start',onWeeks);
  sub('months','month',onMonths);
  sub('ministry','month',onMinistry);
  sub('quizzes','updatedAt',onQuizzes);
  sub('progress','updatedAt',onProgress);
  Object.keys(COLL).forEach(k=>sub(COLL[k].cfg.coll,'updatedAt',s=>onColl(COLL[k],s)));
  /* signed in: daily text books loaded on any device are kept privately in your account */
  if(S.mode==='cloud') S.root.collection('dailytext').orderBy('year','desc').onSnapshot(snap=>{
    let added=false;
    snap.docs.forEach(d=>{
      const y=d.data();
      if(y&&y.year&&y.days&&(!DT.years[y.year]||(DT.years[y.year].loadedAt||0)<(y.loadedAt||0))){DT.years[y.year]=y;dtStore(y).catch(()=>{});added=true;}
    });
    if(added){renderDailyCard();paintDtHints();paintHabits();}
    /* books loaded on this device before signing in go up to the account once */
    const inCloud=new Set(snap.docs.map(d=>d.id));
    Object.keys(DT.years).filter(y=>!inCloud.has(y)&&!DT.uploaded[y]).forEach(y=>{DT.uploaded[y]=true;S.root.collection('dailytext').doc(y).set(DT.years[y]).catch(()=>{});});
  },()=>{});
  /* groups and notifications (together.js) start once the connection is known */
  window.SLAPP.conn={mode:S.mode};
  try{if(window.SLG) window.SLG.start();}catch(e){}
})();
})();
