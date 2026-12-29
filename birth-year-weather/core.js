/* Birth Year Weather: data, colors and drawing. Plot & Tally */
const BYW=(()=>{
const Y0=1940,Y1=2025,DAY=864e5,B=Date.UTC(Y0,0,1),N=Math.round((Date.UTC(Y1,11,31)-B)/DAY)+1;
const idx=(y,m,d)=>Math.round((Date.UTC(y,m-1,d)-B)/DAY);
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'],WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const PAL={
 'Classic':['#1F2F6B','#2F5BA0','#3F8CBF','#6DB7C9','#A9D3BE','#DDE3A0','#F6D77A','#F3B04E','#EB8240','#DB5239','#B72C3A','#7E1836'],
 'Garden':['#23423F','#2F6B5E','#4F9179','#86B58F','#BFD3A2','#EDE6B9','#F2CFA0','#E9A98B','#DC7F7F','#BF5876','#8F3A68','#5C2752'],
 'Denim & rust':['#17263F','#274266','#42648C','#6C8CAD','#9FB4C6','#D5D6CC','#EAD9B8','#E0B98A','#CE925F','#B46A3F','#8E472B','#5F2C1F']};
const dist=(a,b,c,d)=>{const p=Math.PI/180,h=Math.sin((c-a)*p/2)**2+Math.cos(a*p)*Math.cos(c*p)*Math.sin((d-b)*p/2)**2;return 3959*2*Math.asin(Math.sqrt(h))};
async function inflate(buf){if(!('DecompressionStream' in window))throw Error('old-browser');return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
const cache={};
function station(id,base){return cache[id]||(cache[id]=(async()=>{const r=await fetch(base+'data/'+id+'.gz');if(!r.ok)throw Error('net');let b=await r.arrayBuffer();const h=new Uint8Array(b,0,2);if(h[0]===0x1f&&h[1]===0x8b)b=await inflate(b);if(b.byteLength!==N*4)throw Error('data');const v=new DataView(b);return{hi:new Int8Array(b,0,N),lo:new Int8Array(b,N,N),wet:i=>v.getUint16(2*N+2*i,true)}})().catch(e=>{delete cache[id];throw e}))}
const wetText=w=>w===65535?null:w>=32768?{k:'snow',v:(w-32768)/10}:w>0?{k:'rain',v:w/100}:{k:'dry',v:0};
/* airport records use midnight-to-midnight days, so they win over volunteer stations that are a little closer */
function near(place,year,st){return st.filter(s=>s[5][year-Y0]!=='0').map(s=>({s,d:dist(place[2],place[3],s[3],s[4])})).filter(o=>o.d<=60).sort((a,b)=>(a.d+(a.s[0][2]==='C'?12:0))-(b.d+(b.s[0][2]==='C'?12:0)))}
function yearOf(D,y){const out=[],a=idx(y,1,1),b=idx(y,12,31);for(let i=a;i<=b;i++){const t=new Date(B+i*DAY);out.push({i,y,m:t.getUTCMonth()+1,d:t.getUTCDate(),wd:t.getUTCDay(),hi:D.hi[i]===-128?null:D.hi[i],lo:D.lo[i]===-128?null:D.lo[i],wet:wetText(D.wet(i))})}return out}
/* mean high for the same calendar date and the 7 days either side, all other years on record */
function usual(D,y,m,d){let s=0,n=0,yrs=new Set();for(let k=Y0;k<=Y1;k++){if(k===y)continue;const c=idx(k,m,Math.min(d,m===2?28:31));for(let j=c-7;j<=c+7;j++)if(j>=0&&j<N&&D.hi[j]!==-128){s+=D.hi[j];n++;yrs.add(k)}}return n>=150?{mean:s/n,years:yrs.size}:null}
function bands(days){const h=days.filter(x=>x.hi!==null).map(x=>x.hi),mn=Math.min(...h),mx=Math.max(...h);let step=10,a,n;for(const s of [4,5,6,8,10,12,15]){a=Math.floor(mn/s)*s;n=Math.floor((mx-a)/s)+1;if(n<=12){step=s;break}}
 const out=[];for(let k=0;k<n;k++)out.push({from:a+k*step,to:a+k*step+step-1,n:0,ci:n===1?6:Math.round(k*11/(n-1)),l:String.fromCharCode(65+k)});days.forEach(x=>{if(x.hi!==null){x.b=Math.floor((x.hi-a)/step);out[x.b].n++}else x.b=-1});return{list:out,step,none:days.filter(x=>x.hi===null).length,mn,mx}}
function build(D,y,m,d){const days=yearOf(D,y),b=bands(days),day=days.find(x=>x.m===m&&x.d===d);return{D,y,days,b,day,usual:usual(D,y,m,d),hot:days.reduce((p,c)=>c.hi!==null&&(!p||c.hi>p.hi)?c:p,null),cold:days.reduce((p,c)=>c.lo!==null&&(!p||c.lo<p.lo)?c:p,null)}}
const NONE='#C9C5BC',color=(p,b,k)=>k<0?NONE:PAL[p][b.list[k].ci];
const short=x=>MON[x.m-1].slice(0,3)+' '+x.d,long=x=>WD[x.wd]+', '+MON[x.m-1]+' '+x.d+', '+x.y;
const deg=v=>(v<0?'\u2212'+(-v):v)+'\u00B0F';
function wetLine(w){return !w?null:w.k==='snow'?'Snow '+w.v.toFixed(1)+' in':w.k==='rain'?'Rain '+w.v.toFixed(2)+' in':'No rain or snow'}
function facts(x){return [x.hi!==null?'High '+deg(x.hi):null,x.lo!==null?'Low '+deg(x.lo):null,wetLine(x.wet)].filter(Boolean).join('  \u2022  ')}
/* g: {rect,poly,line,text,circle} in poster units. Same calls draw the screen preview and the PDF */
function poster(g,W,H,r,o){const bg='#FBF8F1',ink='#22303A',soft='#6B7276',cx=W/2,R=W*.405,cy=H*.052+R+W*.045,r0=W*.155,days=r.days,n=days.length;
 g.rect(0,0,W,H,bg);
 const lo=r.b.mn-(r.b.mx-r.b.mn)*.10,rad=v=>r0+(R-r0)*(v-lo)/(r.b.mx-lo),pt=(a,q)=>[cx+Math.sin(a)*q,cy-Math.cos(a)*q],T=2*Math.PI/n;
 for(const v of r.b.list.filter(z=>z.from%20===0&&z.from>lo).map(z=>z.from))g.circle(cx,cy,rad(v),null,'#E4DED0',W*.0009);
 days.forEach((x,i)=>{const a=i*T+T*.04,b=(i+1)*T-T*.04,q=x.hi===null?r0+(R-r0)*.05:rad(x.hi);g.poly([pt(a,r0),pt(a,q),pt(b,q),pt(b,r0)],color(o.pal,r.b,x.b))});
 let c=0;for(let m=0;m<12;m++){const len=days.filter(x=>x.m===m+1).length,a=c*T;g.line(...pt(a,R+W*.008),...pt(a,R+W*.02),soft,W*.0012);g.text(MON[m].slice(0,3).toUpperCase(),...pt((c+len/2)*T,R+W*.027),W*.0135,'bold',soft,'middle',.12,((c+len/2)*T)*180/Math.PI);c+=len}
 if(r.day){const a=(days.indexOf(r.day)+.5)*T;g.line(...pt(a,(r.day.hi===null?r0:rad(r.day.hi))+W*.004),...pt(a,R+W*.012),ink,W*.0022);g.circle(...pt(a,R+W*.012),W*.0065,ink,null,0)}
 g.text(String(r.y),cx,cy+W*.012,W*.078,'serif',ink,'middle',0);
 g.text(r.day&&r.day.hi!==null?'HIGH '+deg(r.day.hi):'',cx,cy+W*.048,W*.0165,'bold',soft,'middle',.1);
 let y=cy+R+H*.088;const s=Math.min(1,(H-y)/(W*.30));
 const fit=(t,z,f,w)=>{while(g.width(t,z,f)>w&&z>4)z*=.96;return z};
 if(o.name){g.text(o.name,cx,y,fit(o.name,W*.056*s,'serif',W*.84),'serif',ink,'middle',0);y+=W*.043*s}
 const l1=r.day?long(r.day):String(r.y);g.text(l1,cx,y,fit(l1,(o.name?W*.026:W*.045)*s,o.name?'reg':'serif',W*.84),o.name?'reg':'serif',ink,'middle',0);y+=W*.034*s;
 g.text(o.place,cx,y,fit(o.place,W*.021*s,'reg',W*.84),'reg',soft,'middle',0);y+=W*.040*s;
 if(r.day){const f=facts(r.day);g.text(f,cx,y,fit(f,W*.020*s,'bold',W*.84),'bold',ink,'middle',0)}
 const k=r.b.list,bw=Math.min(W*.056,W*.7/k.length),x0=cx-bw*k.length/2,by=H-W*.082;
 k.forEach((z,i)=>{g.rect(x0+i*bw,by,bw,W*.013,PAL[o.pal][z.ci]);g.text(String(z.from).replace('-','\u2212')+'\u00B0',x0+i*bw,by+W*.029,W*.0115,'reg',soft,'middle',0)});g.text(k[k.length-1].to+1+'\u00B0',x0+k.length*bw,by+W*.029,W*.0115,'reg',soft,'middle',0);
 g.text('Each bar is one day\u2019s high. January starts at the top. Measured at '+o.station+'. Data: NOAA GHCN-Daily.',cx,H-W*.026,W*.0098,'reg',soft,'middle',0)}
const FN={serif:'"BYW Serif"',reg:'"BYW Sans"',bold:'"BYW Sans"'};
function canvasG(c){const font=(z,f)=>(f==='bold'?'700 ':'400 ')+z+'px '+FN[f]+',Georgia,serif';return{
 rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)},poly(p,f){c.fillStyle=f;c.beginPath();p.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.closePath();c.fill()},
 line(a,b,d,e,s,w){c.strokeStyle=s;c.lineWidth=w;c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()},circle(x,y,r,f,s,w){c.beginPath();c.arc(x,y,r,0,7);if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}},
 width(t,z,f){c.font=font(z,f);return c.measureText(t).width},
 text(t,x,y,z,f,col,al,sp,rot){if(!t)return;c.save();c.font=font(z,f);c.fillStyle=col;c.textAlign=al==='middle'?'center':al||'left';if('letterSpacing' in c)c.letterSpacing=(sp||0)*z+'px';c.translate(x,y);if(rot){let a=rot;if(a>90&&a<270){a+=180;c.rotate(a*Math.PI/180);c.fillText(t,0,z*.72)}else{c.rotate(a*Math.PI/180);c.fillText(t,0,0)}}else c.fillText(t,0,0);c.restore()}}}
return{Y0,Y1,N,B,MON,WD,PAL,NONE,idx,dist,near,station,build,color,short,long,deg,facts,wetLine,poster,canvasG}})();
