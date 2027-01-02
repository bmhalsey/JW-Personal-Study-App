/* The two pictures in the app: the sunrise path on Week and the garden it grows.
   This file only draws. It never reads or saves notes; app.js hands it plain numbers.
   Colors that differ at night come from index.html (--night), so both themes share one drawing. */
(function(root){
'use strict';

/* ---------- small helpers ---------- */
/* the same seed always gives the same picture, so a tree never changes shape between visits */
function rng(seed){let s=(seed*9301+49297)%233280;return ()=>{s=(s*9301+49297)%233280;return s/233280;};}
const r1=n=>Math.round(n*10)/10;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const flower=(x,y,r,petal,mid)=>{
  let o='';
  for(let i=0;i<5;i++){const a=i*1.2566-1.5708;o+='<circle cx="'+r1(x+Math.cos(a)*r)+'" cy="'+r1(y+Math.sin(a)*r)+'" r="'+r1(r*.78)+'"/>';}
  return '<g fill="'+petal+'">'+o+'</g><circle cx="'+x+'" cy="'+y+'" r="'+r1(r*.62)+'" fill="'+(mid||'#F2A93B')+'"/>';
};
const PETALS=['#FFD98A','#F7B7A3','#FFF4DA','#E7A6C4','#C9B6EA'];

/* ---------- the sunrise path ---------- */
const PATH='M44 482 C44 446 78 450 78 424 C78 390 292 412 292 376 C292 344 100 366 100 330 C100 298 288 320 288 284 C288 252 106 272 106 238 C106 208 268 226 268 194 C268 178 250 172 240 158';
/* where each stop sits, as percentages of the picture, and which side its label goes */
const STOPS=[
  {x:20,y:84.5,side:'r'},{x:69,y:75.5,side:'l'},{x:20,y:65,side:'r'},{x:67,y:55,side:'l'},{x:20.500,y:45.5,side:'r'},{x:63,y:36,side:'l'}];
function plant(p,i){
  /* seed, sprout and bloom are all drawn; the group's data-stage shows the right one */
  const c=PETALS[i%PETALS.length];
  return '<g class="sp-plant" data-plant="'+i+'" data-stage="0" transform="translate('+p[0]+' '+p[1]+')">'
    +'<ellipse cx="0" cy="1" rx="11" ry="3.500" fill="#0B2C2A" opacity=".35"/>'
    +'<g class="sp-sprout"><path d="M0 0 C0 -6 1 -9 0 -14" stroke="#CDE9C4" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M0 -8 C-7 -8 -9 -13 -9 -16 C-3 -16 0 -13 0 -8Z M0 -11 C6 -11 9 -15 9 -19 C3 -19 0 -16 0 -11Z" fill="#9CD08F"/></g>'
    +'<g class="sp-bloom"><path d="M0 0 C-1 -8 1 -14 0 -22 M0 -6 C-6 -6 -9 -9 -10 -13 M0 -9 C6 -9 9 -12 10 -16" stroke="#9CD08F" stroke-width="2.400" fill="none" stroke-linecap="round"/>'+flower(0,-26,5.400,c)
    +'<path d="M-8 0 C-9 -5 -10 -8 -10 -11" stroke="#9CD08F" stroke-width="2" fill="none" stroke-linecap="round"/>'+flower(-10,-14,3.400,c)+'</g></g>';
}
function stars(n,w,h,seed){
  const r=rng(seed);let o='';
  for(let i=0;i<n;i++) o+='<circle class="'+(i%3?'':'sc-twinkle')+'" style="animation-delay:-'+r1(r()*5)+'s" cx="'+r1(r()*w)+'" cy="'+r1(r()*h)+'" r="'+r1(.7+r()*1.100)+'"/>';
  return o;
}
const cloud=(x,y,s,cls)=>'<g class="'+(cls||'')+'"><g transform="translate('+x+' '+y+') scale('+s+')"><path d="M-34 8 C-44 8 -45 -4 -34 -5 C-33 -15 -18 -18 -12 -10 C-6 -20 12 -18 13 -6 C24 -9 32 -1 28 8Z"/></g></g>';
const bird=(x,y,s)=>'<path transform="translate('+x+' '+y+') scale('+s+')" d="M-9 -3 C-6 -6 -2 -4 0 0 C2 -4 6 -6 9 -3" fill="none" stroke="#1F4A48" stroke-width="2" stroke-linecap="round"/>';
function sunrise(){
  const r=rng(7);let grass='',meadow='';
  for(let i=0;i<26;i++){const x=r1(r()*390),y=r1(270+r()*200);grass+='<path d="M'+x+' '+y+' l-3 -7 M'+x+' '+y+' l0 -9 M'+x+' '+y+' l3 -7"/>';}
  for(let i=0;i<22;i++){const x=r1(r()*390),y=r1(262+r()*212);meadow+='<circle cx="'+x+'" cy="'+y+'" r="'+r1(1.600+r()*1.200)+'" fill="'+PETALS[i%5]+'"/>';}
  const fir=(x,y,s)=>'<path transform="translate('+x+' '+y+') scale('+s+')" d="M0 -30 L9 -12 L5 -12 L12 2 L-12 2 L-5 -12 L-9 -12Z"/>';
  const rays=Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+')" d="M-4 -52 L-9 -150 L9 -150 L4 -52Z"/>').join('');
  return '<svg class="sp-svg" viewBox="0 0 390 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'
  +'<defs>'
  +'<linearGradient id="spNight" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="480"><stop offset="0" stop-color="#10233F"/><stop offset=".3" stop-color="#2B4A6B"/><stop offset=".46" stop-color="#7C7F96"/></linearGradient>'
  +'<linearGradient id="spDawn" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="480"><stop offset="0" stop-color="#3E6C90"/><stop offset=".22" stop-color="#93A7BD"/><stop offset=".38" stop-color="#F3BFA0"/><stop offset=".48" stop-color="#FFD98A"/></linearGradient>'
  +'<linearGradient id="spDay" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="480"><stop offset="0" stop-color="#8CCBE6"/><stop offset=".3" stop-color="#C5E9F2"/><stop offset=".48" stop-color="#FFF4DA"/></linearGradient>'
  +'<radialGradient id="spGlow"><stop offset="0" stop-color="#FFF4DA" stop-opacity=".95"/><stop offset=".4" stop-color="#FFD98A" stop-opacity=".5"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>'
  +'<radialGradient id="spRay" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="150"><stop offset=".3" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient><linearGradient id="spFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A5D3C4"/><stop offset="1" stop-color="#6DB3A2"/></linearGradient>'
  +'<linearGradient id="spMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#62B095"/><stop offset=".4" stop-color="#3D8D77"/></linearGradient>'
  +'<linearGradient id="spNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3F9A79"/><stop offset=".5" stop-color="#257563"/><stop offset="1" stop-color="#18594F"/></linearGradient>'
  +'<linearGradient id="spMist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF4DA" stop-opacity="0"/><stop offset=".5" stop-color="#FFF4DA" stop-opacity=".55"/><stop offset="1" stop-color="#FFF4DA" stop-opacity="0"/></linearGradient>'
  +'<mask id="spLit" maskUnits="userSpaceOnUse" x="0" y="0" width="390" height="490"><path class="sp-litmask" d="'+PATH+'" pathLength="100" fill="none" stroke="#fff" stroke-width="16"/></mask>'
  +'</defs>'
  +'<rect y="-160" width="390" height="640" fill="url(#spNight)"/><rect class="sp-dawn" y="-160" width="390" height="640" fill="url(#spDawn)"/><rect class="sp-day" y="-160" width="390" height="640" fill="url(#spDay)"/>'
  +'<g class="sp-stars" fill="#FFF8E6">'+stars(34,390,150,3)+'</g>'
  +'<g class="sp-sun"><circle cx="240" cy="182" r="130" fill="url(#spGlow)"/><g transform="translate(240 182)"><g class="sp-rays" fill="url(#spRay)">'+rays+'</g></g><circle cx="240" cy="182" r="40" fill="#FFD98A"/><circle cx="240" cy="182" r="34" fill="#FFE7B0"/></g>'
  +'<g class="sp-clouds" fill="#FFFFFF">'+cloud(60,92,.9,'sc-drift')+cloud(330,140,.7,'sc-drift slow')+cloud(150,128,.5,'sc-drift slow')+'</g>'
  +'<g class="sp-birds"><g class="sc-glide">'+bird(120,112,.8)+bird(140,104,.65)+bird(104,102,.55)+'</g></g>'
  +'<path d="M0 176 C40 150 74 158 110 166 C150 174 176 150 214 156 C262 164 300 138 340 148 C362 153 378 158 390 156 L390 480 L0 480Z" fill="url(#spFar)"/>'
  +'<path d="M0 206 C60 168 120 186 180 194 C240 202 320 168 390 190 L390 480 L0 480Z" fill="url(#spMid)"/>'
  +'<g fill="#1B5A53">'+fir(18,204,.7)+fir(34,200,.9)+fir(362,190,.8)+fir(378,194,.62)+fir(344,188,.55)+'</g>'
  +'<rect class="sp-mist" x="-40" y="178" width="470" height="54" fill="url(#spMist)"/>'
  +'<path d="M0 262 C90 226 160 270 240 246 C300 230 350 250 390 240 L390 480 L0 480Z" fill="url(#spNear)"/>'
  +'<path d="M0 372 C80 346 170 388 250 366 C310 350 350 360 390 352 L390 480 L0 480Z" fill="#125450" opacity=".4"/>'
  +'<g stroke="#7CC4A0" stroke-width="1.600" stroke-linecap="round" fill="none" opacity=".6">'+grass+'</g>'
  +'<g class="sp-meadow">'+meadow+'</g>'
  +'<path class="sp-shade" d="M0 176 C40 150 74 158 110 166 C150 174 176 150 214 156 C262 164 300 138 340 148 C362 153 378 158 390 156 L390 480 L0 480Z" fill="#0A1D33"/>'
  +'<path d="'+PATH+'" fill="none" stroke="#FFF4DA" stroke-opacity=".5" stroke-width="7" stroke-linecap="round" stroke-dasharray=".1 15"/>'
  +'<path d="'+PATH+'" fill="none" stroke="#FFD98A" stroke-width="10" stroke-linecap="round" stroke-dasharray=".1 15" mask="url(#spLit)"/>'
  +[[30,426],[322,388],[30,338],[316,288],[30,238],[300,212]].map(plant).join('')
  +'<rect class="sp-dusk" y="-160" width="390" height="640" fill="#0B1B36"/>'
  +'</svg>';
}

/* ---------- the garden ---------- */
/* where trees stand, front first; the newest twelve are drawn, older ones become the woods behind */
const SPOTS=[[74,330,1],[196,296,.84],[300,262,.74],[34,262,.68],[124,250,.64],[226,232,.56],[72,222,.52],[168,218,.5],[284,216,.46],[20,204,.42],[118,202,.42],[212,198,.4]];
/* a kind of tree for each part of the Bible */
function treeKind(book){
  return book<0?'olive':book<5?'oak':book<17?'olive':book<22?'palm':book<39?'cedar':book<44?'fig':book<65?'almond':'life';
}
const LEAF={oak:['#2F7D4F','#3E8E41','#256A45'],olive:['#6E9A6B','#88B07F','#567F57'],palm:['#3E8E41','#57A455','#2C6E3C'],
  cedar:['#1F6150','#2C7A64','#174C40'],fig:['#3E8E41','#5BA64C','#2F7D4F'],almond:['#F3C3CF','#FBE0E6','#E3A3B5'],life:['#4E9D46','#7DBB55','#3A7F3C']};
function tree(t,i){
  const sp=SPOTS[i],r=rng(t.n*37+11),c=LEAF[t.kind],s=sp[2]*(t.big||1);
  const trunk='#8A5A2B',dark='#6B4320';
  let body='',spots=[];
  if(t.kind==='palm'){
    body='<path d="M-5 0 C-4 -30 2 -50 3 -72 L9 -72 C9 -48 4 -28 7 0Z" fill="'+trunk+'"/>';
    for(let k=0;k<9;k++){const a=-175+k*21.500;body+='<path transform="translate(6 -74) rotate('+a+')" d="M0 0 C14 -12 34 -10 46 4 C32 0 16 2 0 0Z" fill="'+c[k%3]+'"/>';}
    spots=[[0,-66],[12,-66],[6,-60],[-5,-72],[17,-72],[1,-56],[11,-57]];
  }else if(t.kind==='cedar'){
    body='<path d="M-5 0 L-3 -30 L3 -30 L5 0Z" fill="'+trunk+'"/>';
    [[0,-22,44,26],[0,-42,37,24],[0,-62,29,23],[0,-82,20,24]].forEach((l,k)=>{body+='<path d="M'+(-l[2])+' '+l[1]+' C'+(-l[2]*.5)+' '+(l[1]+5)+' '+(l[2]*.5)+' '+(l[1]+5)+' '+l[2]+' '+l[1]+' C'+(l[2]*.55)+' '+(l[1]-8)+' '+(l[2]*.2)+' '+(l[1]-l[3])+' 0 '+(l[1]-l[3]-4)+' C'+(-l[2]*.2)+' '+(l[1]-l[3])+' '+(-l[2]*.55)+' '+(l[1]-8)+' '+(-l[2])+' '+l[1]+'Z" fill="'+c[k%3]+'"/>';});
    spots=[[-24,-26],[20,-27],[-2,-34],[-16,-48],[16,-48],[0,-62],[6,-80]];
  }else{
    const wide=t.kind==='fig'?1.120:t.kind==='olive'?1.050:1;
    body='<path d="M-7 0 C-3 -14 -5 -24 -9 -36 L-3 -36 L0 -26 L4 -38 L10 -38 C5 -24 4 -14 8 0Z" fill="'+trunk+'"/><path d="M1 0 C1 -14 1 -22 1 -28 L8 -38 C4 -24 4 -14 8 0Z" fill="'+dark+'" opacity=".5"/>';
    const blobs=[[-24,-46,19],[24,-46,19],[-13,-66,20],[14,-66,20],[0,-50,23],[0,-80,16]];
    body+=blobs.map((b,k)=>'<circle cx="'+r1(b[0]*wide+(r()-.5)*5)+'" cy="'+r1(b[1]+(r()-.5)*5)+'" r="'+r1(b[2]*(.94+r()*.12))+'" fill="'+c[[2,2,0,0,0,1][k]]+'"/>').join('')
      +'<g fill="'+c[1]+'" opacity=".75">'+[[-20,-56,7],[6,-76,8],[18,-58,6],[-6,-60,7]].map(b=>'<circle cx="'+r1(b[0]*wide)+'" cy="'+b[1]+'" r="'+b[2]+'"/>').join('')+'</g>';
    spots=[[-22,-42],[20,-40],[-4,-48],[-13,-66],[14,-62],[28,-52],[1,-78]].map(p=>[r1(p[0]*wide),p[1]]);
  }
  const fruit=t.kind==='fig'?'#6E4A86':t.kind==='olive'?'#3F4A2A':'#F2A93B';
  const fr=spots.slice(0,t.fruit).map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4.600" fill="'+fruit+'"/><circle cx="'+(p[0]-1.400)+'" cy="'+(p[1]-1.500)+'" r="1.400" fill="#FFF4DA" opacity=".8"/>').join('');
  return '<g transform="translate('+sp[0]+' '+sp[1]+') scale('+r1(s*100)/100+')"><ellipse cx="2" cy="1" rx="34" ry="6" fill="#123F2A" opacity=".28"/>'
    +(t.on?'<ellipse cx="0" cy="-44" rx="54" ry="60" fill="#FFF4DA" opacity=".28"/><ellipse class="gd-ring" cx="0" cy="-44" rx="54" ry="60" fill="none" stroke="#FFFFFF" stroke-width="'+r1(3/s)+'" stroke-dasharray="7 7"/>':'')
    +'<g class="'+(t.fresh?'gd-rise':'')+'"><g class="gd-sway" style="animation-delay:-'+r1(r()*6)+'s">'+body+fr+'</g></g></g>';
}
/* the next tree: a shoot that gets taller with each good week */
function sapling(k){
  const h=16+k*13,x=200,y=372;
  let o='<ellipse cx="'+x+'" cy="'+(y+1)+'" rx="'+(16+k*3)+'" ry="5" fill="#6B4A1E"/><path d="M'+x+' '+y+' C'+(x-2)+' '+r1(y-h*.5)+' '+(x+2)+' '+r1(y-h*.7)+' '+x+' '+r1(y-h)+'" stroke="'+(k>1?'#8A5A2B':'#57A455')+'" stroke-width="'+r1(2.600+k*.7)+'" fill="none" stroke-linecap="round"/>';
  for(let i=0;i<2+Math.round(k*2);i++){const t=.35+.65*i/(1+k*2),ly=r1(y-h*t),d=i%2?1:-1,w=r1(9+k*1.500);
    o+='<path d="M'+x+' '+ly+' c'+r1(d*w*.3)+' '+r1(-w*.7)+' '+r1(d*w*.9)+' '+r1(-w*.8)+' '+r1(d*w*1.300)+' '+r1(-w*.6)+' c'+r1(-d*w*.1)+' '+r1(w*.6)+' '+r1(-d*w*.7)+' '+r1(w*.8)+' '+r1(-d*w*1.300)+' '+r1(w*.6)+'Z" fill="'+(i%3?'#57A455':'#7DBB55')+'"/>';}
  return '<g class="gd-sway">'+o+'</g>';
}
/* a flower bed: stage 0 seeds, up to 1 in full flower */
const BEDS=[[54,424],[148,431],[242,431],[336,424]];
function bed(b,i){
  const x=BEDS[i][0],y=BEDS[i][1];
  let o='<ellipse cx="'+x+'" cy="'+y+'" rx="41" ry="15" fill="#4E3415"/><ellipse cx="'+x+'" cy="'+(y-2)+'" rx="39" ry="13" fill="#6B4A1E"/><path d="M'+(x-28)+' '+(y-5)+' q28 6 56 0 M'+(x-32)+' '+(y+1)+' q32 7 64 0" stroke="#8A6330" stroke-width="1.600" fill="none"/>';
  const at=[[-26,-3],[-13,2],[0,-4],[13,2],[26,-3]],g=b.grow,c=PETALS[(b.hue||0)%PETALS.length];
  at.forEach((p,k)=>{
    const px=x+p[0],py=y+p[1],my=clamp(g*1.250-(k%3)*.12,0,1);
    if(my<=.05){o+='<ellipse cx="'+px+'" cy="'+py+'" rx="2.400" ry="1.700" fill="#D9B77C"/>';return;}
    const h=r1(6+my*16);
    o+='<path d="M'+px+' '+py+' v-'+h+'" stroke="#57A455" stroke-width="2.200" stroke-linecap="round"/><path d="M'+px+' '+r1(py-h*.45)+' c-5 0 -7 -3 -7 -6 c4 0 7 2 7 6 c0 -4 3 -6 7 -6 c0 3 -2 6 -7 6Z" fill="#7DBB55"/>';
    if(g>=1) o+='<g class="gd-sway" style="animation-delay:-'+k+'s">'+flower(px,r1(py-h-3),3.800,c)+'</g>';
    else if(my>.55) o+='<ellipse cx="'+px+'" cy="'+r1(py-h-2)+'" rx="2.800" ry="4" fill="'+c+'"/>';
  });
  if(b.on) o+='<ellipse class="gd-ring" cx="'+x+'" cy="'+(y-6)+'" rx="45" ry="26" fill="none" stroke="#FFFFFF" stroke-width="2.600" stroke-dasharray="7 7"/>';
  return o;
}
/* One butterfly, wings open. --fly is its colour, so the same drawing serves the path and the garden. */
function wings(){
  const half='<path d="M1 -2 C6 -22 27 -24 26 -12 C25 -2 14 2 1 1Z" fill="var(--fly)"/><path d="M1 0 C14 1 20 8 16 15 C11 22 3 12 1 3Z" fill="var(--fly)"/><path d="M1 0 C14 1 20 8 16 15 C11 22 3 12 1 3Z" fill="#14262B" opacity=".12"/><path d="M6 -6 C12 -15 20 -17 22 -12" stroke="#FFFFFF" stroke-width="1.600" fill="none" stroke-linecap="round" opacity=".75"/><circle cx="19" cy="-8" r="2" fill="#FFFFFF" opacity=".8"/><circle cx="11" cy="11" r="1.700" fill="#FFFFFF" opacity=".7"/>';
  return '<g class="fly-w">'+half+'</g><g transform="scale(-1 1)"><g class="fly-w">'+half+'</g></g>'
    +'<path d="M0 -8 V11" stroke="#3A2A12" stroke-width="2.600" stroke-linecap="round"/><path d="M0 -8 C-1 -13 -4 -15 -6 -16 M0 -8 C1 -13 4 -15 6 -16" stroke="#3A2A12" stroke-width="1.200" fill="none" stroke-linecap="round"/>';
}
function butterfly(){return '<svg viewBox="-30 -26 60 50" aria-hidden="true" focusable="false"><g class="fly-b">'+wings()+'</g></svg>';}
/* Where the golden butterflies fly, newest place first. Kept clear of the name tags and the beds. */
const FLIGHTS=[[152,338,.62],[262,318,.52],[40,372,.58],[238,268,.46],[108,292,.46],[330,374,.56],[176,250,.4],[60,214,.36],[286,392,.5],[20,300,.46],[256,206,.34],[108,384,.5],[330,236,.4],[150,182,.32]];
const GOLD=['#F2A93B','#FFC857','#F7B84B','#FFD98A'];
function fly(f,at){
  const s=f.fresh||f.on?at[2]*1.300:at[2];
  return '<g transform="translate('+at[0]+' '+at[1]+')"><g class="'+(f.fresh?'gd-rise':'')+'">'+(f.on?'<circle r="27" fill="#FFF4DA" opacity=".4"/><circle class="gd-ring" r="27" fill="none" stroke="#FFFFFF" stroke-width="2.600" stroke-dasharray="7 7"/>':'')
    +'<g class="gd-flit" style="animation-delay:-'+(f.n*1.700%9).toFixed(1)+'s;--fly:'+GOLD[f.n%4]+'"><g transform="rotate('+((f.n*47)%44-22)+') scale('+r1(s*100)/100+')">'+wings()+'</g></g></g></g>';
}
/* what else has moved in, drawn only once it has been reached */
const EXTRA={
  lilies:()=>[[262,394],[276,400],[290,392],[116,394],[102,388]].map(p=>'<g transform="translate('+p[0]+' '+p[1]+')"><path d="M0 0 v-13" stroke="#57A455" stroke-width="2"/><path d="M0 -12 C-7 -14 -7 -21 -5 -23 C-3 -21 -2 -20 0 -24 C2 -20 3 -21 5 -23 C7 -21 7 -14 0 -12Z" fill="#FFF8F0"/><path d="M0 -13 v-6" stroke="#F2A93B" stroke-width="1.600"/></g>').join(''),
  birds:()=>'<g class="sc-glide">'+bird(150,96,1)+bird(172,86,.8)+bird(132,84,.7)+'</g><g class="sc-glide" style="animation-delay:-9s">'+bird(60,140,.7)+bird(76,134,.6)+'</g>',
  /* bees working the flower beds */
  bees:()=>[[176,408,0],[74,402,-4],[268,410,-7]].map(b=>'<g transform="translate('+b[0]+' '+b[1]+')"><g class="gd-flit" style="animation-delay:'+b[2]+'s"><ellipse cx="-1.500" cy="-4" rx="3.400" ry="2.300" fill="#FFFFFF" opacity=".85" transform="rotate(-24 -1.500 -4)"/><ellipse cx="2.600" cy="-4.200" rx="3" ry="2" fill="#FFFFFF" opacity=".7" transform="rotate(20 2.600 -4.200)"/><ellipse cx="0" cy="0" rx="5" ry="3.400" fill="#FFD98A"/><path d="M-1.600 -3.200 V3.200 M1.400 -3.200 V3.200" stroke="#3A2A12" stroke-width="1.500"/><circle cx="4.400" cy="-.4" r="1.900" fill="#3A2A12"/></g></g>').join(''),
  vines:()=>'<g transform="translate(300 334)">'+[0,1,2].map(i=>'<g transform="translate('+i*22+' '+(i*3)+')"><path d="M0 0 v-30" stroke="#8A5A2B" stroke-width="2.600"/><circle cx="-4" cy="-24" r="7" fill="#57A455"/><circle cx="5" cy="-27" r="7" fill="#3E8E41"/><circle cx="1" cy="-17" r="6.500" fill="#57A455"/><g fill="#6E4A86"><circle cx="-4" cy="-15" r="2.300"/><circle cx="0" cy="-15" r="2.300"/><circle cx="-2" cy="-11" r="2.300"/><circle cx="6" cy="-20" r="2.300"/><circle cx="9" cy="-19" r="2.300"/><circle cx="7" cy="-16" r="2.300"/></g></g>').join('')+'<path d="M-6 -30 L50 -22" stroke="#8A5A2B" stroke-width="1.800"/></g>',
  home:()=>'<g transform="translate(252 190)"><ellipse cx="0" cy="2" rx="38" ry="5" fill="#123F2A" opacity=".25"/><rect x="-27" y="-27" width="54" height="28" rx="2" fill="#FFF4DA"/><path d="M-34 -25 L0 -48 L34 -25Z" fill="#C6724C"/><path d="M14 -42 v-10 h8 v15Z" fill="#B0623F"/><rect x="-6" y="-16" width="12" height="17" rx="6" fill="#8A5A2B"/><rect class="gd-window" x="-21" y="-19" width="10" height="9" rx="1.500" fill="#BEE5F0"/><rect class="gd-window" x="11" y="-19" width="10" height="9" rx="1.500" fill="#BEE5F0"/><g class="gd-smoke" fill="#FFFFFF"><circle cx="18" cy="-57" r="3.500"/><circle cx="21" cy="-65" r="4.500"/></g></g>',
  lamb:()=>'<g transform="translate(146 356)"><ellipse cx="2" cy="1" rx="20" ry="3.500" fill="#123F2A" opacity=".25"/><path d="M-7 -6 v7 M-1 -6 v7 M7 -6 v7 M12 -6 v7" stroke="#4A4138" stroke-width="2.600" stroke-linecap="round"/><g fill="#FFFDF6"><circle cx="-7" cy="-13" r="8"/><circle cx="2" cy="-16" r="9"/><circle cx="10" cy="-12" r="8"/><circle cx="2" cy="-9" r="8"/></g><g class="gd-nod"><ellipse cx="-16" cy="-17" rx="6" ry="5" fill="#4A4138"/><ellipse cx="-12" cy="-21" rx="2" ry="4" fill="#4A4138" transform="rotate(50 -12 -21)"/><circle cx="-18" cy="-18" r="1" fill="#FFFFFF"/></g></g>',
  wolf:()=>'<g transform="translate(84 368) scale(1.150)"><ellipse cx="0" cy="1" rx="27" ry="3.800" fill="#123F2A" opacity=".25"/><path d="M-14 -2 C-24 3 -36 0 -37 -8 C-31 -3 -26 -9 -15 -9Z" fill="#6C7077"/><path d="M-37 -8 C-36 -3 -32 -1 -29 -1 C-32 -3 -33 -5 -33 -7Z" fill="#E4E6E8"/><path d="M-17 0 C-20 -13 -8 -16 4 -14 C13 -14 18 -7 18 0Z" fill="#858A92"/><path d="M8 -1 L24 -1 C26 -1 26 -4 23 -4 L10 -5Z" fill="#9DA2A9"/><g class="gd-nod"><path d="M5 -9 L3 -17 L9 -20 L9 -29 L15 -22 L18 -22 L22 -29 L24 -20 C26 -18 27 -16 28 -15 L35 -11 C35 -8 31 -7 26 -7 C21 -4 12 -3 5 -9Z" fill="#858A92"/><path d="M14 -6 C15 -11 21 -13 27 -13 L35 -11 C35 -8 31 -7 26 -7 C22 -4 17 -4 14 -6Z" fill="#E4E6E8"/><path d="M10.500 -25 L10.500 -21 L13 -21.500Z M21.500 -25.500 L19.500 -21.500 L22.500 -21Z" fill="#54585F"/><circle cx="34.200" cy="-11" r="1.700" fill="#2A2A2E"/><path d="M19 -15 q2 1.700 4 .2" stroke="#2A2A2E" stroke-width="1.400" fill="none" stroke-linecap="round"/></g></g>',
  deer:()=>'<g transform="translate(330 300)"><ellipse cx="0" cy="1" rx="18" ry="3" fill="#123F2A" opacity=".25"/><path d="M-10 -12 L-11 0 M-5 -12 L-5 0 M7 -12 L7 0 M11 -12 L12 0" stroke="#8A5A2B" stroke-width="2.400" stroke-linecap="round"/><ellipse cx="0" cy="-17" rx="14" ry="7.500" fill="#B77B43"/><path d="M-9 -18 L-17 -32 L-11 -34 L-3 -20Z" fill="#B77B43"/><ellipse cx="-17" cy="-34" rx="6.500" ry="4" fill="#B77B43" transform="rotate(18 -17 -34)"/><path d="M-13 -38 C-12 -46 -8 -48 -6 -52 M-11 -44 l6 -2 M-16 -38 C-18 -46 -16 -50 -18 -54 M-17 -46 l-6 -2" stroke="#6B4320" stroke-width="1.800" fill="none" stroke-linecap="round"/><g fill="#FFF4DA"><circle cx="-2" cy="-20" r="1.300"/><circle cx="4" cy="-18" r="1.300"/><circle cx="8" cy="-21" r="1.300"/></g></g>',
  lion:()=>'<g transform="translate(262 352)"><ellipse cx="0" cy="1" rx="26" ry="4" fill="#123F2A" opacity=".25"/><path d="M-4 0 C-8 -14 4 -17 14 -15 C24 -14 27 -6 26 0Z" fill="#DDA550"/><path d="M26 -3 C34 -4 34 -12 31 -15" stroke="#DDA550" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="31" cy="-16" r="2.800" fill="#9C6424"/><g class="gd-nod"><circle cx="-8" cy="-14" r="12.500" fill="#9C6424"/><circle cx="-9" cy="-13" r="8" fill="#E8B865"/><circle cx="-12" cy="-15" r="1.100" fill="#3B2A1A"/><circle cx="-6" cy="-15" r="1.100" fill="#3B2A1A"/><path d="M-11 -10 q2 2 4 0" stroke="#3B2A1A" stroke-width="1.200" fill="none" stroke-linecap="round"/></g><path d="M-26 0 l9 -5 M-27 -3 l10 0 M-24 -6 l7 5" stroke="#E9CF7E" stroke-width="2" stroke-linecap="round"/></g>',
  rainbow:()=>'<g fill="none" stroke-width="6" opacity=".55">'+['#E58A7B','#F2B66B','#F7DE8B','#9CD08F','#8CCBE6','#B9A5DD'].map((c,i)=>'<path d="M'+(-30+i*6)+' 190 A '+(176-i*6)+' '+(150-i*6)+' 0 0 1 '+(322-i*6)+' 190" stroke="'+c+'"/>').join('')+'</g>',
  falls:()=>'<g><path d="M352 150 C360 140 384 138 392 142 L392 200 L346 204Z" fill="#7C8F8B"/><path d="M360 146 L378 144 L380 206 L356 208Z" fill="#CFF0F8"/><g class="gd-fall" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="9 7" opacity=".9"><path d="M363 148 L361 206"/><path d="M369 147 L368 206"/><path d="M375 146 L376 206"/></g><ellipse cx="368" cy="208" rx="18" ry="5" fill="#FFFFFF" opacity=".7"/></g>'
};
const RIVER='M368 198 C350 210 384 222 376 244 C366 270 348 282 360 306 C372 334 398 338 400 352 L400 262 C404 236 372 214 374 198Z M362 306 C348 340 372 372 356 396 C344 414 372 424 400 428 L400 330Z';
function garden(m){
  const kids=m.trees.map((t,i)=>({t:t,i:i})).reverse();
  /* things standing among the trees are drawn in order of how near they are */
  const near=[];
  kids.forEach(k=>near.push([SPOTS[k.i][1],tree(k.t,k.i)]));
  const at={home:190,vines:340,lamb:356,wolf:366,deer:300,lion:353,lilies:394};
  Object.keys(at).forEach(k=>{if(m.extras.includes(k)) near.push([at[k],'<g class="'+(m.news===k?'gd-rise':'')+'">'+EXTRA[k]()+'</g>']);});
  near.push([372,sapling(m.sapling)]);
  near.sort((a,b)=>a[0]-b[0]);
  const r=rng(21);let tufts='',woods='';
  for(let i=0;i<30;i++){const x=r1(r()*340),y=r1(236+r()*230);tufts+='<path d="M'+x+' '+y+' l-3 -6 M'+x+' '+y+' l0 -8 M'+x+' '+y+' l3 -6"/>';}
  for(let i=0;i<Math.min(m.woods,40);i++){const x=r1(8+r()*300),y=r1(178+r()*10),s=7+r()*5;woods+='<circle cx="'+x+'" cy="'+r1(y-s)+'" r="'+r1(s)+'" fill="'+['#3F8A70','#35795F','#4C9A78'][i%3]+'"/><path d="M'+x+' '+y+' v'+4+'" stroke="#6B4320" stroke-width="2"/>';}
  const has=k=>m.extras.includes(k);
  return '<svg class="gd-svg" viewBox="0 0 390 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'
  +'<defs><linearGradient id="gdSky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="480"><stop offset="0" stop-color="#9FD6EA"/><stop offset=".3" stop-color="#D3EFF5"/><stop offset=".42" stop-color="#FFF4DA"/></linearGradient>'
  +'<linearGradient id="gdEve" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="480"><stop offset="0" stop-color="#14233F"/><stop offset=".26" stop-color="#3A4F78"/><stop offset=".42" stop-color="#B98A86"/></linearGradient>'
  +'<radialGradient id="gdGlow"><stop offset="0" stop-color="#FFF4DA"/><stop offset=".4" stop-color="#FFE7B0" stop-opacity=".6"/><stop offset="1" stop-color="#FFE7B0" stop-opacity="0"/></radialGradient>'
  +'<linearGradient id="gdFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9CCDBB"/><stop offset=".3" stop-color="#6FB39C"/></linearGradient>'
  +'<linearGradient id="gdMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7CBF86"/><stop offset=".6" stop-color="#4F9E6C"/></linearGradient>'
  +'<linearGradient id="gdNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5BAA66"/><stop offset="1" stop-color="#2C7A55"/></linearGradient></defs>'
  +'<rect y="-160" width="390" height="640" fill="url(#gdSky)"/><g class="gd-eve"><rect y="-160" width="390" height="640" fill="url(#gdEve)"/><g fill="#FFF8E6">'+stars(30,390,130,9)+'</g></g>'
  +'<g class="gd-noon"><circle cx="318" cy="106" r="92" fill="url(#gdGlow)"/><circle cx="318" cy="106" r="27" fill="#FFD98A"/></g>'
  +'<g class="gd-eve"><path d="M322 82 a24 24 0 1 0 18 38 a20 20 0 0 1 -18 -38Z" fill="#FFF4DA"/></g>'
  +(has('rainbow')?EXTRA.rainbow():'')
  +'<g class="gd-clouds" fill="#FFFFFF">'+cloud(70,116,.9,'sc-drift')+cloud(212,92,.6,'sc-drift slow')+'</g>'
  +'<path d="M0 176 C50 146 96 156 142 164 C196 172 244 140 300 150 C340 156 368 148 390 152 L390 480 L0 480Z" fill="url(#gdFar)"/>'
  +woods
  +'<path d="M0 200 C70 176 130 194 200 188 C268 182 330 176 390 190 L390 480 L0 480Z" fill="url(#gdMid)"/>'
  +'<path d="M0 290 C90 262 170 296 250 280 C310 270 350 276 390 268 L390 480 L0 480Z" fill="url(#gdNear)"/>'
  +'<path d="M-10 420 C90 396 210 420 400 392 L400 480 L-10 480Z" fill="#256A4C" opacity=".4"/>'
  +(has('falls')?EXTRA.falls():'')
  +'<path d="'+RIVER+'" fill="#8FD0E8"/><g class="gd-water" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-dasharray="10 16" opacity=".8"><path d="M384 240 C384 252 380 262 378 270"/><path d="M372 292 C372 316 388 334 388 352"/><path d="M372 376 C360 400 376 412 392 418"/></g>'
  +'<g stroke="#8CCB84" stroke-width="1.500" stroke-linecap="round" fill="none" opacity=".75">'+tufts+'</g>'
  +near.map(x=>x[1]).join('')
  +m.beds.map(bed).join('')
  +(has('birds')?EXTRA.birds():'')+(has('bees')?EXTRA.bees():'')
  +(m.flies||[]).map(f=>fly(f,FLIGHTS[f.n%FLIGHTS.length])).join('')
  +'<rect class="gd-dusk" y="-160" width="390" height="640" fill="#0B1B36"/>'
  +'<g class="gd-eve gd-flies" fill="#FFE7A0">'+[[60,300],[118,380],[170,330],[232,392],[290,310],[330,372],[206,250],[88,420]].map((p,i)=>'<circle class="sc-twinkle" style="animation-delay:-'+i*.7+'s" cx="'+p[0]+'" cy="'+p[1]+'" r="2.200"/>').join('')+'</g>'
  +'</svg>';
}

const api={sunrise:sunrise,garden:garden,butterfly:butterfly,FLIGHTS:FLIGHTS,treeKind:treeKind,STOPS:STOPS,SPOTS:SPOTS,BEDS:BEDS,EXTRAS:Object.keys(EXTRA)};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.SCENES=api;
})(typeof window!=='undefined'?window:globalThis);
