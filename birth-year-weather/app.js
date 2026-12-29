const $=i=>document.getElementById(i),BUY='',HASH='',KEY='byw_key',BASE='';
let ST,PL,cur=null,pro=false,run=0,sel=null;
const ST_NAMES={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
const say=(t,bad)=>{$('msg').textContent=t;$('msg').className=bad?'warn':'muted'},norm=s=>s.toLowerCase().replace(/^saint /,'st. ').replace(/[^a-z0-9 ,]/g,'').replace(/\s+/g,' ').trim(),label=p=>p[0]+', '+p[1];
async function hex(s){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.toUpperCase().replace(/[^A-Z0-9]/g,'')));return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
const matches=async c=>!!HASH&&await hex(c)===HASH;
/* town picker */
function find(q){q=norm(q);if(!q)return[];const [t,s]=q.split(',').map(x=>x.trim()),out=[];for(const p of PL){const n=p[2];if(n.startsWith(t)&&(!s||p[1].toLowerCase().startsWith(s)||ST_NAMES[p[1]].toLowerCase().startsWith(s)))out.push(p);if(out.length>=8)break}
 if(!out.length&&!s){const m=q.match(/^(.+) ([a-z ]+)$/);if(m){for(const p of PL)if(p[2]===m[1]&&(p[1].toLowerCase()===m[2]||ST_NAMES[p[1]].toLowerCase()===m[2]))out.push(p)}}return out}
let hot=-1,opts=[];
function list(){sel=null;opts=PL?find($('town').value):[];hot=-1;const u=$('towns');u.replaceChildren(...opts.map((p,i)=>{const l=document.createElement('li');l.role='option';l.id='t'+i;l.textContent=p[0]+', '+ST_NAMES[p[1]];l.addEventListener('mousedown',e=>{e.preventDefault();pick(i)});return l}));u.hidden=!opts.length;$('town').setAttribute('aria-expanded',!!opts.length)}
function pick(i){sel=opts[i];$('town').value=label(sel);$('towns').hidden=true;$('town').setAttribute('aria-expanded',false)}
$('town').addEventListener('input',list);$('town').addEventListener('blur',()=>{$('towns').hidden=true});
$('town').addEventListener('keydown',e=>{if($('towns').hidden)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();hot=(hot+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;[...$('towns').children].forEach((l,i)=>l.setAttribute('aria-selected',i===hot));$('town').setAttribute('aria-activedescendant','t'+hot)}else if(e.key==='Enter'&&hot>=0){e.preventDefault();pick(hot)}else if(e.key==='Escape')$('towns').hidden=true});
/* date selects */
const opt=(v,t)=>new Option(t,v);
BYW.MON.forEach((m,i)=>$('month').add(opt(i+1,m)));for(let y=BYW.Y1;y>=BYW.Y0;y--)$('year').add(opt(y,y));
function daysIn(){const m=+$('month').value,y=+$('year').value,n=m?new Date(Date.UTC(y||2000,m,0)).getUTCDate():31,k=$('day').value;$('day').replaceChildren(opt('','Day'),...Array.from({length:n},(_,i)=>opt(i+1,i+1)));if(+k<=n)$('day').value=k}
$('month').onchange=$('year').onchange=daysIn;daysIn();
/* free share card */
function card(cv,r,o){const W=cv.width=1080,H=cv.height=1350,c=cv.getContext('2d'),g=BYW.canvasG(c),ink='#22303A',soft='#5F676B',x=r.day;c.fillStyle='#FBF8F1';c.fillRect(0,0,W,H);
 const sw=W/r.days.length;r.days.forEach((d,i)=>g.rect(i*sw,0,sw+1,430,BYW.color(o.pal,r.b,d.b)));const px=(r.days.indexOf(x)+.5)*sw;g.rect(px-3,0,6,470,ink);g.circle(px,478,13,ink);
 const fit=(t,z,f,w)=>{while(g.width(t,z,f)>w)z*=.96;return z};
 const head=o.name?'The day '+o.name+' was born':'The weather on that day';g.text(head,W/2,610,fit(head,78,'serif',960),'serif',ink,'middle',0);
 const l=BYW.long(x);g.text(l,W/2,680,fit(l,42,'reg',960),'reg',soft,'middle',0);g.text(o.place,W/2,735,fit(o.place,34,'reg',960),'reg',soft,'middle',0);
 const cells=[['HIGH',x.hi===null?'\u2013':BYW.deg(x.hi)],['LOW',x.lo===null?'\u2013':BYW.deg(x.lo)]],w=x.wet;if(w)cells.push([w.k==='snow'?'SNOW':'RAIN',w.k==='dry'?'None':(w.k==='snow'?w.v.toFixed(1):w.v.toFixed(2))+' in']);
 cells.forEach((q,i)=>{const cx=W*(i+.5)/cells.length;g.text(q[1],cx,920,fit(q[1],108,'serif',W/cells.length-80),'serif',ink,'middle',0);g.text(q[0],cx,970,28,'bold',soft,'middle',.14)});
 const u=usualLine(r);if(u)g.text(u,W/2,1070,fit(u,36,'reg',960),'reg',ink,'middle',0);const e='Hottest day of '+r.y+': '+BYW.short(r.hot)+', '+BYW.deg(r.hot.hi)+'. Coldest night: '+BYW.short(r.cold)+', '+BYW.deg(r.cold.lo)+'.';g.text(e,W/2,1130,fit(e,32,'reg',960),'reg',soft,'middle',0);
 g.text('Each stripe is one day of '+r.y+'. Find your day at',W/2,1240,28,'reg',soft,'middle',0);g.text('plotandtally.github.io/birth-year-weather',W/2,1285,34,'bold',ink,'middle',0)}
function usualLine(r){if(!r.day||r.day.hi===null||!r.usual)return'';const d=Math.round(r.day.hi-r.usual.mean);return d===0?'About the usual high for that time of year.':Math.abs(d)+'\u00B0F '+(d>0?'warmer':'colder')+' than the usual high for that time of year.'}
const opts2=()=>({pal:$('pal').value,name:$('name').value.trim().slice(0,40),place:label(cur.place),town:cur.place[0],station:cur.s[1]+', '+cur.s[2],miles:cur.d,yards:Math.min(200,Math.max(0,parseFloat($('yards').value)||0))});
function draw(){if(!cur)return;const o=opts2(),r=cur.r,cv=$('poster');card($('card'),r,o);cv.width=1000;cv.height=1250;const c=cv.getContext('2d');BYW.poster(BYW.canvasG(c),1000,1250,r,o);if(!pro){c.save();c.translate(500,455);c.rotate(-.35);c.font='700 120px "BYW Sans",sans-serif';c.textAlign='center';c.fillStyle='rgba(34,48,58,.13)';c.fillText('PREVIEW',0,-190);c.fillText('PREVIEW',0,330);c.restore()}}
const li=(t)=>{const l=document.createElement('li');l.textContent=t;return l};
async function show(ev){ev&&ev.preventDefault();if(!PL)return say('Still loading. Try again in a second.');
 const q=$('town').value;let p=sel&&label(sel)===q?sel:null;if(!p){const f=find(q);p=f.find(z=>norm(label(z))===norm(q)||norm(z[0])===norm(q))||(f.length===1?f[0]:null);if(p){sel=p;$('town').value=label(p)}}
 const y=+$('year').value,m=+$('month').value,d=+$('day').value;
 if(!p){$('town').focus();return say(q.trim()?'Pick your town from the list. If it is not there, choose the nearest larger town.':'Type the town first.',1)}if(!m||!d||!y)return say('Choose the month, day and year.',1);
 const k=++run;$('result').hidden=true;cur=null;say('Looking it up\u2026');try{const c=BYW.near([p[0],p[1],p[3],p[4]],y,ST).slice(0,5);if(!c.length)return say('No station within 60 miles of '+label(p)+' has a good record for '+y+'. Try the nearest larger town.',1);
  let got=null;for(const z of c){const D=await BYW.station(z.s[0],BASE);if(D.hi[BYW.idx(y,m,d)]!==-128){got={...z,D};break}}if(k!==run)return;if(!got)return say('The nearby stations have no high for that date. Try a larger town close by.',1);
  await document.fonts.load('400 20px "BYW Serif"');await document.fonts.load('400 20px "BYW Sans"');await document.fonts.load('700 20px "BYW Sans"');
  cur={...got,place:p,r:BYW.build(got.D,y,m,d)};const r=cur.r,x=r.day;$('when').textContent=BYW.long(x)+' in '+label(p);
  $('hi').textContent=x.hi===null?'No record':BYW.deg(x.hi);$('lo').textContent=x.lo===null?'No record':BYW.deg(x.lo);const w=x.wet;$('wetk').textContent=w&&w.k==='snow'?'Snow':'Rain';$('wet').textContent=!w?'No record':w.k==='dry'?'None':(w.k==='snow'?w.v.toFixed(1):w.v.toFixed(2))+' in';
  const L=[];if(r.usual)L.push(usualLine(r)+' The usual high is '+BYW.deg(Math.round(r.usual.mean))+' (average of '+r.usual.years+' other years here).');L.push('The hottest day of '+y+' was '+BYW.short(r.hot)+' at '+BYW.deg(r.hot.hi)+'. The coldest night was '+BYW.short(r.cold)+' at '+BYW.deg(r.cold.lo)+'.');
  const f=r.days.filter(z=>z.hi!==null&&z.hi<=32).length,h=r.days.filter(z=>z.hi!==null&&z.hi>=90).length;L.push(h+(h===1?' day':' days')+' reached 90\u00B0F that year, and '+f+(f===1?' day':' days')+' stayed at or below freezing.');$('facts').replaceChildren(...L.map(li));
  $('src').textContent='Measured at '+cur.s[1]+', '+cur.s[2]+', about '+Math.max(1,Math.round(cur.d))+(Math.round(cur.d)<=1?' mile':' miles')+' from the center of '+p[0]+(cur.d>30?'. That is far enough for the weather to have been different in your town':'')+'.'+(cur.s[0][2]==='C'?' This station was read by hand once a day, so a high can belong to the afternoon before.':'')+(r.b.none?' '+r.b.none+(r.b.none===1?' day has':' days have')+' no record and '+(r.b.none===1?'is':'are')+' shown in gray.':'');
  $('result').hidden=false;$('tick').textContent=y;draw();say('');$('result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})}catch(e){if(k===run)say(e.message==='old-browser'?'Your browser is too old for this page. Please update it or try another one.':'The weather file did not load. Check your connection and try again.',1)}}
$('form').addEventListener('submit',show);$('pal').onchange=draw;$('name').oninput=draw;
const slug=()=>(cur.place[0]+'-'+cur.r.y+'-'+String(cur.r.day.m).padStart(2,'0')+'-'+String(cur.r.day.d).padStart(2,'0')).toLowerCase().replace(/[^a-z0-9]+/g,'-');
const png=()=>new Promise(r=>$('card').toBlob(r,'image/png')),save=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2e4)};
$('save').onclick=async()=>save(await png(),slug()+'.png');
$('share').onclick=async()=>{const f=new File([await png()],slug()+'.png',{type:'image/png'});try{await navigator.share({files:[f]})}catch(e){}};
try{if(navigator.canShare&&navigator.canShare({files:[new File([''],'a.png',{type:'image/png'})]}))$('share').hidden=false}catch(e){}
/* paid files */
function sync(){$('paid').hidden=!pro;$('offer').hidden=pro||!BUY;$('own').hidden=!HASH||pro;document.querySelectorAll('.buy').forEach(a=>{a.hidden=!BUY||pro;if(BUY)a.href=BUY+'?utm_source=site&utm_medium='+a.dataset.m+'&utm_campaign=birthyear'});document.querySelectorAll('.onsale').forEach(e=>e.hidden=!BUY);draw()}
const busy=async(b,f)=>{const t=b.textContent;b.disabled=true;b.textContent='Making your PDF\u2026';$('pmsg').textContent='';try{await f();$('pmsg').textContent='Done. The PDF is in your downloads.'}catch(e){console.error(e);$('pmsg').textContent='That did not work. Check your connection and try again.'}b.disabled=false;b.textContent=t};
document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>busy(b,async()=>{const[w,h]=b.dataset.size.split('x').map(Number);(await BYWP.posterPDF(BASE,w,h,cur.r,opts2())).save(slug()+'-poster-'+b.dataset.size+'.pdf')}));
$('pattern').onclick=()=>busy($('pattern'),async()=>{(await BYWP.patternPDF(BASE,cur.r,opts2())).save(slug()+'-blanket-pattern.pdf')});
async function unlock(c,quiet){if(await matches(c)){pro=true;try{localStorage.setItem(KEY,c)}catch(e){}sync();return true}if(!quiet)$('cmsg').textContent='That code did not match. Copy it exactly from your Start here file.';return false}
$('codeform').onsubmit=async e=>{e.preventDefault();if(await unlock($('code').value))$('welcome').hidden=false};
(async()=>{sync();try{const m=location.hash.match(/^#key=([\w-]+)/);if(m){history.replaceState(null,'',location.pathname);if(await unlock(m[1],true))$('welcome').hidden=false}else{const c=localStorage.getItem(KEY);if(c)await unlock(c,true)}}catch(e){}
 try{const[a,b]=await Promise.all(['stations','places'].map(n=>fetch(BASE+'data/'+n+'.json').then(r=>{if(!r.ok)throw 0;return r.json()})));ST=a;PL=b.map(p=>[p[0],p[1],norm(p[0]),p[2],p[3]]);if(document.activeElement===$('town'))list()}catch(e){say('The town list did not load. Please reload the page.',1)}})();
