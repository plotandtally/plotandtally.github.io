// Plot & Tally free estimate maker: everything stays in the browser (localStorage for your business details).
(function(){const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='pt_est_biz',biz=['b_name','b_phone','b_email','b_addr','b_terms','cur'];
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');biz.forEach(k=>{if(s[k]!=null&&$(k))$(k).value=s[k]});if(s.logo)window.__logo=s.logo}catch(e){}
if(/[?&]type=invoice/.test(location.search))$('d_type').value='Invoice';
const today=new Date(),iso=d=>d.toISOString().slice(0,10);$('d_date').value=iso(today);let dueEdited=false;$('d_valid').addEventListener('input',()=>{dueEdited=true});
// Default: estimates are valid 30 days, invoices are due in 14 days (matches the default terms).
function due(){if(!dueEdited)$('d_valid').value=iso(new Date(today.getTime()+($('d_type').value==='Invoice'?14:30)*864e5))}due();
$('d_no').value=($('d_type').value==='Invoice'?'INV-':'EST-')+today.getFullYear()+'-'+String(Math.floor(Math.random()*900)+100);
function row(d,q,p){const tr=document.createElement('tr');tr.innerHTML='<td><input class="i_d" value="'+esc(d)+'"></td><td><input class="i_q" type="number" min="0" step="any" value="'+q+'"></td><td><input class="i_p" type="number" min="0" step="0.01" value="'+p+'"></td><td><button type="button" class="x" aria-label="Remove line">×</button></td>';
 tr.querySelector('.x').onclick=()=>{tr.remove();run()};tr.querySelectorAll('input').forEach(i=>i.addEventListener('input',run));$('items').appendChild(tr)}
(window.PT_ITEMS||[]).forEach(r=>row(...r));$('add').onclick=()=>{row('',1,0);run()};
$('logo').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{window.__logo=r.result;save();run()};r.readAsDataURL(f)});
$('nologo').onclick=()=>{window.__logo='';save();run()};
function save(){const s={};biz.forEach(k=>s[k]=$(k).value);s.logo=window.__logo||'';try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
function run(){const C=$('cur').value||'$',m=x=>C+(Math.round(x*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 let sub=0,rows='';document.querySelectorAll('#items tr').forEach(tr=>{const d=tr.querySelector('.i_d').value,q=+tr.querySelector('.i_q').value||0,p=+tr.querySelector('.i_p').value||0,a=q*p;sub+=a;
  if(d||a)rows+='<tr><td>'+esc(d)+'</td><td class="r">'+q+'</td><td class="r">'+m(p)+'</td><td class="r">'+m(a)+'</td></tr>'});
 const disc=+$('d_disc').value||0,taxp=+$('d_tax').value||0,after=Math.max(sub-disc,0),tax=after*taxp/100,tot=after+tax,T=$('d_type').value;
 const L=window.__logo?'<img src="'+window.__logo+'" alt="" style="max-height:70px;max-width:200px">':'';
 $('doc').innerHTML='<div class="dh"><div>'+L+'<div class="bn">'+esc($('b_name').value||'Your Business Name')+'</div><div class="sm">'+esc($('b_addr').value).replace(/\n/g,'<br>')+'<br>'+esc($('b_phone').value)+(($('b_phone').value&&$('b_email').value)?' · ':'')+esc($('b_email').value)+'</div></div>'+
 '<div class="rt"><div class="tt">'+T.toUpperCase()+'</div><div class="sm">No. '+esc($('d_no').value)+'<br>Date: '+esc($('d_date').value)+'<br>'+(T==='Invoice'?'Due: ':'Valid until: ')+esc($('d_valid').value)+'</div></div></div>'+
 '<div class="to"><div class="lb">'+(T==='Invoice'?'Bill to':'Prepared for')+'</div><b>'+esc($('c_name').value||'Customer name')+'</b><br>'+esc($('c_addr').value).replace(/\n/g,'<br>')+'</div>'+
 '<table class="it"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>'+rows+'</tbody></table>'+
 '<table class="tot"><tr><td>Subtotal</td><td class="r">'+m(sub)+'</td></tr>'+(disc?'<tr><td>Discount</td><td class="r">−'+m(disc)+'</td></tr>':'')+(taxp?'<tr><td>Tax ('+taxp+'%)</td><td class="r">'+m(tax)+'</td></tr>':'')+'<tr class="g"><td>Total</td><td class="r">'+m(tot)+'</td></tr></table>'+
 ($('b_terms').value?'<div class="terms"><div class="lb">Terms & notes</div>'+esc($('b_terms').value).replace(/\n/g,'<br>')+'</div>':'')+
 (T==='Estimate'?'<div class="sig">Accepted by: ______________________ &nbsp; Date: __________</div>':'')+
 ($('credit').checked?'<div class="cr">Made with the free estimate maker at plotandtally.github.io</div>':'');
 save()}
document.querySelectorAll('.f input,.f select,.f textarea').forEach(e=>e.addEventListener('input',run));
$('d_type').addEventListener('change',()=>{const v=$('d_no').value.replace(/^(EST|INV)-/,'');$('d_no').value=($('d_type').value==='Invoice'?'INV-':'EST-')+v;due();run()});
$('pdf').onclick=()=>{run();document.title=($('d_type').value+' '+$('d_no').value+' '+($('c_name').value||'')).trim();window.print()};
run()})();