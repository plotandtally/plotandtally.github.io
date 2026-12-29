/* Birth Year Weather: PDF files (jsPDF is loaded only when a file is made) */
const BYWP=(()=>{
let ready;const b64=b=>{let s='';const a=new Uint8Array(b);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s)};
const F={serif:['DMSerifDisplay-Regular','normal'],reg:['Lato-Regular','normal'],bold:['Lato-Bold','bold']};
function load(base){return ready||(ready=(async()=>{await new Promise((ok,no)=>{if(window.jspdf)return ok();const s=document.createElement('script');s.src=base+'lib/jspdf.umd.min.js';s.onload=ok;s.onerror=()=>no(Error('net'));document.head.append(s)});
 const o={};for(const k in F){const r=await fetch(base+'lib/'+F[k][0]+'.ttf');if(!r.ok)throw Error('net');o[k]=b64(await r.arrayBuffer())}return o})().catch(e=>{ready=null;throw e}))}
async function doc(base,w,h,title){const f=await load(base),d=new window.jspdf.jsPDF({unit:'pt',format:[w,h],orientation:w>h?'landscape':'portrait',compress:true});for(const k in F){d.addFileToVFS(k+'.ttf',f[k]);d.addFont(k+'.ttf',k,'normal')}d.setProperties({title,creator:'Birth Year Weather by Plot & Tally'});return d}
function pdfG(d){const g={rect(x,y,w,h,f){d.setFillColor(f);d.rect(x,y,w,h,'F')},
 poly(p,f){d.setFillColor(f);d.lines(p.slice(1).map((q,i)=>[q[0]-p[i][0],q[1]-p[i][1]]),p[0][0],p[0][1],[1,1],'F',true)},
 line(a,b,c,e,s,w){d.setDrawColor(s);d.setLineWidth(w);d.line(a,b,c,e)},
 circle(x,y,r,f,s,w){if(f)d.setFillColor(f);if(s){d.setDrawColor(s);d.setLineWidth(w)}d.circle(x,y,r,f&&s?'FD':f?'F':'S')},
 width(t,z,f){d.setFont(f,'normal');d.setFontSize(z);return d.getTextWidth(t)},
 text(t,x,y,z,f,col,al,sp,rot){if(!t)return;const cs=(sp||0)*z,w=g.width(t,z,f)+cs*(t.length-1);d.setTextColor(col);let a=rot||0,drop=0;if(a>90&&a<270){a+=180;drop=z*.72}const r=a*Math.PI/180,o=al==='middle'?-w/2:al==='right'?-w:0;
  d.text(t,x+Math.cos(r)*o-Math.sin(r)*drop,y+Math.sin(r)*o+Math.cos(r)*drop,{charSpace:cs,angle:-a})}};return g}
async function posterPDF(base,win,hin,r,o){const d=await doc(base,win*72,hin*72,'The weather on '+(r.day?BYW.long(r.day):r.y));BYW.poster(pdfG(d),win*72,hin*72,r,o);return d}
async function patternPDF(base,r,o){const W=612,H=792,M=46,ink='#22303A',soft='#5F676B',line='#D9D4C8',d=await doc(base,W,H,'Temperature blanket '+r.y+', '+o.place),g=pdfG(d),c=k=>BYW.color(o.pal,r.b,k),n=r.days.length;let page=1;
 const T=(t,x,y,z,f,col,al)=>g.text(t,x,y,z,f||'reg',col||ink,al),para=(t,x,y,w,z=11,lh=1.45)=>{d.setFont('reg','normal');d.setFontSize(z);for(const l of d.splitTextToSize(t,w)){T(l,x,y,z);y+=z*lh}return y+z*.45};
 const foot=()=>{T('Made for personal use. You may sell the finished blanket. Please do not resell this file.',M,H-26,8,'reg',soft);T('Page '+page,W-M,H-26,8,'reg',soft,'right')},next=()=>{foot();d.addPage([W,H],'portrait');page++};
 /* 1: overview and color key */
 T('The '+r.y+' temperature blanket',M,78,30,'serif');T(o.place+(o.name?'  \u2022  for '+o.name:''),M,100,13,'reg',soft);
 const sw=(W-2*M)/n;r.days.forEach((x,i)=>g.rect(M+i*sw,118,sw+.4,92,c(x.b)));
 let bx=null;if(r.day){bx=M+(r.days.indexOf(r.day)+.5)*sw;g.line(bx,114,bx,216,ink,1)}
 T('January 1',M,226,9,'reg',soft);T('December 31',W-M,226,9,'reg',soft,'right');
 let y=250;if(r.day)y=para('The marked row is '+BYW.long(r.day)+'. '+BYW.facts(r.day).replace(/  \u2022  /g,', ')+'.',M,y,W-2*M,11.5);
 y=para('One row is one day. The color of the row is that day\u2019s high temperature. '+n+' days make '+n+' rows. Choose one yarn for each letter below, then follow the row list.',M,y,W-2*M,11.5);
 y+=8;T('Color key',M,y,17,'serif');y+=20;const X=[M,M+62,M+165,M+232,M+310];['Letter','High (\u00B0F)','Rows','Yards','Your yarn and color'].forEach((t,i)=>T(t,X[i],y,10,'bold',soft));y+=7;g.line(M,y,W-M,y,line,.8);
 for(const b of r.b.list){y+=22;g.rect(X[0],y-12,16,16,BYW.PAL[o.pal][b.ci]);T(b.l,X[0]+24,y,12,'bold');T((b.from+' to '+b.to).replace(/-/g,'\u2212'),X[1],y,12);T(String(b.n),X[2],y,12);T(o.yards?String(Math.ceil(b.n*o.yards*1.1)):'______',X[3],y,12);g.line(X[4],y+3,W-M,y+3,line,.6)}
 if(r.b.none){y+=22;g.rect(X[0],y-12,16,16,BYW.NONE);T('No record',X[1],y,12);T(String(r.b.none),X[2],y,12);T('use the color of the row before',X[4],y,10,'reg',soft)}
 y+=24;para(o.yards?'Yards = rows \u00D7 '+o.yards+' yards in one row, plus 10% spare. Weave-in tails are not counted.':'Yards = rows \u00D7 the yards in one of your rows, plus 10% spare. To find the yards in one row: work a row at full width, pull it out and measure the yarn.',M,y,W-2*M,10);next();
 /* 2: instructions */
 y=78;T('How to make it',M,y,26,'serif');y+=30;const S=(h,ls)=>{T(h,M,y,15,'serif');y+=19;ls.forEach((l,i)=>{T((i+1)+'.',M,y,11,'bold');y=para(l,M+18,y,W-2*M-18,11)});y+=9};
 S('Plan the size first',['Work a test piece in the yarn you will use. Measure how tall 10 rows are.','Length of the blanket = '+n+' \u00D7 the height of 10 rows \u00F7 10. If 10 rows are 2 inches tall, '+n+' rows are '+(n*.2).toFixed(0)+' inches long. If that is too long, use a thinner yarn or a shorter stitch.','The width is up to you. 50 to 60 inches is a common throw width.']);
 S('Crochet, one row a day (US terms)',['Chain the width you want, plus 1 chain.','Row 1 (January 1): single crochet in the 2nd chain from the hook and in each chain across.','Every other row: chain 1, turn, single crochet in each stitch across.','To change color, stop when 2 loops of the last stitch are left on the hook. Pull the next color through both loops, then turn.','Days in a row with the same letter need no color change. Keep going.']);
 S('Knit, garter stitch',['Cast on the width you want on a long circular needle.','For one row a day, knit one row for each line in the list. Join the next color at the edge where you are and leave a tail. Tails will hang on both sides, so plan a border or a fringe.','For two rows a day, knit across and back for each line. All color changes then fall on one edge, but the blanket is twice as long and takes twice the yarn in the key.']);
 S('Finish',['Weave in the tails as you go, or carry a color up the side when it returns within a few rows.','Add a plain border in one color. It hides the edge changes.','Mark the special day: work it in a sparkly or plain white yarn, or sew a small button on that row.']);next();
 /* 3+: row list */
 const per=44,cols=3,cw=(W-2*M)/cols,rh=14.6;for(let p=0;p*per*cols<n;p++){T('Row list '+r.y,M,62,20,'serif');T('Tick each row when it is done.',W-M,62,10,'reg',soft,'right');
  for(let q=0;q<per*cols;q++){const i=p*per*cols+q,x=r.days[i];if(!x)break;const cx=M+Math.floor(q/per)*cw,yy=92+(q%per)*rh;if(x===r.day)g.rect(cx-4,yy-10.6,cw-12,rh,'#F1E9D2');if(x.d===1)g.line(cx-4,yy-11,cx+cw-16,yy-11,soft,.5);
   d.setDrawColor(soft);d.setLineWidth(.7);d.rect(cx,yy-8,8,8);T(String(i+1),cx+32,yy,8,'reg',soft,'right');T(BYW.short(x),cx+40,yy,10,x===r.day?'bold':'reg');T(x.hi===null?'none':String(x.hi).replace('-','\u2212')+'\u00B0',cx+104,yy,10,'reg',ink,'right');g.rect(cx+114,yy-9,18,11,c(x.b));T(x.b<0?'\u2013':r.b.list[x.b].l,cx+138,yy,10,'bold')}
  next()}
 /* last: month grid */
 T(r.y+' as a grid',M,70,24,'serif');para('For quilts, cross stitch or a pixel blanket: one square is one day. Months run down, days run across.',M,92,W-2*M,11);
 const gx=M+34,cs=(W-M-gx)/31,ch=38;for(let k=1;k<=31;k++)T(String(k),gx+(k-.5)*cs,136,7.5,'reg',soft,'middle');
 for(let m=0;m<12;m++){T(BYW.MON[m].slice(0,3),M,144+m*ch+23,11,'bold');r.days.filter(x=>x.m===m+1).forEach(x=>{const x0=gx+(x.d-1)*cs,y0=144+m*ch;g.rect(x0+.5,y0+.5,cs-1,ch-1,c(x.b));if(x.b>=0){const L=parseInt(BYW.color(o.pal,r.b,x.b).slice(1),16),lum=.3*(L>>16)+.59*(L>>8&255)+.11*(L&255);g.text(r.b.list[x.b].l,x0+cs/2,y0+ch/2+3,8,'bold',lum>140?ink:'#FFFFFF','middle')}if(x===r.day){d.setDrawColor(ink);d.setLineWidth(2);d.rect(x0,y0,cs,ch)}})}
 let ky=144+12*ch+26;r.b.list.forEach((b,i)=>{const kx=M+(i%6)*(W-2*M)/6,yy=ky+Math.floor(i/6)*20;g.rect(kx,yy-10,12,12,BYW.PAL[o.pal][b.ci]);T(b.l+'  '+(b.from+' to '+b.to).replace(/-/g,'\u2212'),kx+17,yy,9.5)});
 para('Measured at '+o.station+(o.miles>=1?', about '+Math.round(o.miles)+' miles from '+o.town:'')+'. Data: NOAA GHCN-Daily, a public record. Plot & Tally is not affiliated with or endorsed by NOAA.',M,H-62,W-2*M,8.5);foot();return d}
return{posterPDF,patternPDF}})();
