
'use strict';
const $=id=>document.getElementById(id),main=$('main');
const state={actor:null,token:null,expiresAt:0,lastActivity:0,lastRenew:0,busy:false,query:'',mode:'all',offset:0,archived:false};
const IDLE_MS=40*60*1000,TOUCH_MS=60*1000;
const SESSION_PROTOCOL=3,SESSION_KEY='ubu.scholarship.session.v23:'+location.pathname;
let expiryTimer=null,touchInFlight=false,loaderTimer=null,loadingCount=0,popupResolver=null,renewalWarning=false;
function saveSession(){
 try{if(state.token)sessionStorage.setItem(SESSION_KEY,JSON.stringify({token:state.token,expiresAt:state.expiresAt,lastActivity:state.lastActivity}));else sessionStorage.removeItem(SESSION_KEY);}catch(e){}
}
function readSession(){try{return JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');}catch(e){return null;}}
function clearSession(){state.token=null;state.actor=null;state.expiresAt=0;state.lastActivity=0;state.lastRenew=0;renewalWarning=false;clearTimeout(expiryTimer);saveSession();}
function expired(){return !!state.token&&(Date.now()>=state.expiresAt||Date.now()-state.lastActivity>=IDLE_MS);}
function scheduleExpiry(){clearTimeout(expiryTimer);if(state.token)expiryTimer=setTimeout(checkIdle,Math.max(0,Math.min(state.expiresAt,state.lastActivity+IDLE_MS)-Date.now()));}
function setServerExpiry(token,x){if(state.token===token&&Number.isSafeInteger(x)&&x>Date.now()){if(x>state.expiresAt){state.lastRenew=Date.now();state.expiresAt=x;}saveSession();scheduleExpiry();}}
function checkIdle(){
 if(expired()){const token=state.token;showLogin('หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบใหม่');notice('ไม่มีการใช้งานเป็นเวลา 40 นาที หรือเซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',false,'ออกจากระบบอัตโนมัติ','info');UBUApi.call('auth.logout',{},token).catch(()=>{});}
 else scheduleExpiry();
}
function noteActivity(e){if(!e.isTrusted||!state.token)return;if(expired()){checkIdle();return;}state.lastActivity=Date.now();saveSession();scheduleExpiry();}
function beginLoading(message){if(++loadingCount!==1)return;$('loadingMessage').textContent=message||'ระบบกำลังประมวลผล กรุณารอสักครู่';loaderTimer=setTimeout(()=>{$('loadingOverlay').hidden=false;},140);}
function endLoading(){loadingCount=Math.max(0,loadingCount-1);if(!loadingCount){clearTimeout(loaderTimer);$('loadingOverlay').hidden=true;}}
async function loading(fn,message){beginLoading(message);try{return await fn();}finally{endLoading();}}

const fields=[
 ['code','รหัสทุน',40,true],['name','ชื่อทุนการศึกษา',200,true],['address','ที่อยู่ทุน',600,false,'textarea'],
 ['subdistrict','ตำบล / แขวง',100],['district','อำเภอ / เขต',100],['province','จังหวัด',100],
 ['postalCode','รหัสไปรษณีย์',5],['phone','เบอร์โทรศัพท์',60,false,'tel'],['email','อีเมลทุน',254,false,'email'],['website','ลิงก์เว็บไซต์ทุน',1500,false,'url']
];
const canWrite=()=>state.actor?.role==='ADMIN';
const isAdmin=()=>state.actor?.role==='ADMIN';
function el(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=String(txt);if(cls)n.className=cls;return n;}
function button(label,onClick,cls='secondary small'){const b=el('button',label,'btn '+cls);b.type='button';b.addEventListener('click',()=>task(onClick));return b;}
function finishPopup(result=false){const d=$('popup');if(d.open)d.close();if(popupResolver){const resolve=popupResolver;popupResolver=null;resolve(result);}}
function displayPopup(msg,kind,title,confirming=false){
 if($('popup').open)finishPopup(false);
 const d=$('popup');d.dataset.kind=kind;$('popupSymbol').textContent={success:'✓',error:'!',info:'i',confirm:'?'}[kind]||'i';
 $('popupTitle').textContent=title;$('popupMessage').textContent=String(msg);$('popupCancel').hidden=!confirming;$('popupOk').textContent=confirming?'ยืนยัน':'ตกลง';d.showModal();$('popupOk').focus();
}
function notice(msg,error=false,title=null,kind=null){displayPopup(msg,kind||(error?'error':'success'),title||(error?'เกิดข้อผิดพลาด':'ดำเนินการสำเร็จ'));}
function confirmPopup(msg,title='ยืนยันการดำเนินการ'){displayPopup(msg,'confirm',title,true);return new Promise(resolve=>{popupResolver=resolve;});}
$('popupOk').addEventListener('click',()=>finishPopup(true));
$('popupCancel').addEventListener('click',()=>finishPopup(false));
$('popup').addEventListener('cancel',e=>{e.preventDefault();finishPopup(false);});
async function rpc(operation,payload={},silent=false){
 const token=state.token;
 if(!token||expired()){const e=new Error('เซสชันหมดอายุ');e.code='SESSION';throw e;}
 const run=()=>UBUApi.call(operation,payload,token,x=>setServerExpiry(token,x));
 const data=await (silent?run():loading(run,operation==='auth.profile'?'กำลังตรวจสอบเซสชัน':operation.startsWith('scholarship.')?'กำลังประมวลผลข้อมูลทุน':'ระบบกำลังประมวลผล กรุณารอสักครู่'));
 if(token!==state.token||(!silent&&operation!=='auth.logout'&&expired())){const e=new Error('เซสชันหมดอายุ');e.code='SESSION';throw e;}
 return data;
}
async function task(fn){
 if(state.busy)return;state.busy=true;
 const enabled=[...document.querySelectorAll('main button:not(:disabled), .topbar button:not(:disabled), #sidebar button:not(:disabled)')];enabled.forEach(b=>b.disabled=true);main.setAttribute('aria-busy','true');
 try{await fn();}catch(e){
  if(state.token&&e.code==='SESSION'){showLogin('เซสชันไม่พร้อม หรือบัญชีไม่มีสิทธิ์ กรุณาเข้าสู่ระบบใหม่');}
  notice(e.message||'เกิดข้อผิดพลาด',true);
 }finally{enabled.forEach(b=>{if(b.isConnected)b.disabled=false});state.busy=false;main.removeAttribute('aria-busy');}
}
function showLogin(message='เข้าสู่ระบบด้วยบัญชีเจ้าหน้าที่จากระบบเดิม'){
 setScholarshipMenu(false);
 document.body.classList.add('signed-out');document.body.classList.remove('menu-open','menu-collapsed');$('menuBackdrop').hidden=true;finishPopup(false);clearSession();$('profile').textContent='ยังไม่ได้เข้าสู่ระบบ';$('sidebar').hidden=true;$('logout').hidden=true;$('printArea').replaceChildren();
 main.replaceChildren();
 const shell=el('div',undefined,'login-shell'),intro=el('section',undefined,'login-intro'),p=el('section',undefined,'login-panel');
 intro.append(el('h1','ระบบฐานข้อมูลทุนการศึกษา มหาวิทยาลัยอุบลราชธานี'),el('p','ระบบฐานข้อมูลบริหารจัดการทุนการศึกษา ประเภทการติดตามนักศึกษาได้ทุนต่อเนื่อง ทุนรายปี และระบบบริหารจัดการข้อมูลทุน','login-description'),el('p','ทุนการศึกษา งานสวัสดิการนักศึกษา กองพัฒนานักศึกษา','login-credit'));
 const head=el('header',undefined,'login-header'),logoBox=el('div',undefined,'login-logo-box'),logo=el('img'),fallback=el('span','UBU','login-logo-fallback');
 logo.alt='ตรามหาวิทยาลัยอุบลราชธานี';logo.referrerPolicy='no-referrer';logo.addEventListener('error',()=>{logo.hidden=true;fallback.hidden=false;});logo.addEventListener('load',()=>{fallback.hidden=true;});logo.src='https://lh3.googleusercontent.com/d/1RZyiY78Czi9T7-gZjUfAJ6yCHCLRI7UK';logoBox.append(logo,fallback);
 head.append(logoBox,el('h2','เข้าสู่ระบบ'),el('p','ระบบฐานข้อมูลทุนการศึกษา มหาวิทยาลัยอุบลราชธานี','login-system'),el('p',message,'sub'));p.append(head);
 const form=el('form'),userLabel=el('div',undefined,'floating-field'),passLabel=el('div',undefined,'floating-field');
 const user=el('input'),pass=el('input'),submitButton=el('button','เข้าสู่ระบบ','btn login-submit');
 form.method='POST';user.name='username';user.type='text';user.autocomplete='username';user.maxLength=128;user.required=true;user.placeholder=' ';user.id='loginStudentId';
 pass.id='loginPassword';pass.name='password';pass.type='password';pass.autocomplete='current-password';pass.maxLength=1024;pass.required=true;pass.placeholder=' ';
 submitButton.type='submit';const userText=el('label','ชื่อผู้ใช้ (studentId)');userText.htmlFor=user.id;userLabel.append(user,userText);
 const passWrap=el('div',undefined,'password-wrap'),toggle=el('button','แสดง','password-toggle');toggle.type='button';toggle.setAttribute('aria-label','แสดงรหัสผ่าน');toggle.setAttribute('aria-pressed','false');
 toggle.addEventListener('click',()=>{const visible=pass.type==='password';pass.type=visible?'text':'password';toggle.textContent=visible?'ซ่อน':'แสดง';toggle.setAttribute('aria-label',visible?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน');toggle.setAttribute('aria-pressed',String(visible));});
 const passwordLabel=el('label','รหัสผ่าน');passwordLabel.htmlFor=pass.id;passWrap.append(pass,passwordLabel,toggle);passLabel.append(passWrap);form.append(userLabel,passLabel,submitButton);
 submit(form,async()=>{const username=user.value.trim(),password=pass.value;pass.value='';pass.type='password';toggle.textContent='แสดง';toggle.setAttribute('aria-label','แสดงรหัสผ่าน');toggle.setAttribute('aria-pressed','false');submitButton.textContent='กำลังเข้าสู่ระบบ…';try{await acceptSession(await loading(()=>UBUApi.login(username,password),'กำลังตรวจสอบข้อมูลเข้าสู่ระบบ'));notice('เข้าสู่ระบบสำเร็จ ยินดีต้อนรับเจ้าหน้าที่',false,'เข้าสู่ระบบสำเร็จ');}finally{if(submitButton.isConnected)submitButton.textContent='เข้าสู่ระบบ';}});
 p.append(form,el('p','สำหรับเจ้าหน้าที่สิทธิ์ admin เท่านั้น','login-note'));shell.append(intro,p);main.append(shell);

}
function verifyProtocol(d){
 if(d?.sessionProtocol!==SESSION_PROTOCOL){const e=new Error('Backend ไม่ตรงกับรุ่นที่รองรับ กรุณาอัปเดต Auth.gs, Main.gs, Transport.gs และ Deploy เป็นเวอร์ชันใหม่ โดยตรวจสอบ URL /exec ใน config.js');e.code='VERSION';throw e;}
}
async function acceptSession(d,resuming=false){
 verifyProtocol(d);
 setScholarshipMenu(false);
 document.body.classList.remove('signed-out');state.actor=d.actor;state.token=d.token;state.expiresAt=d.expiresAt;if(!resuming)state.lastActivity=Date.now();state.lastRenew=Date.now();saveSession();scheduleExpiry();$('profile').textContent=d.actor.studentId+' · '+d.actor.role;$('logout').hidden=false;
 document.querySelectorAll('[data-role]').forEach(b=>{b.hidden=!(b.dataset.role==='write'?canWrite():b.dataset.role==='admin'?isAdmin():false);});$('sidebar').hidden=false;syncMenu();
 await searchPage(false,true);
}
$('logout').addEventListener('click',()=>task(async()=>{if(!await confirmPopup('คุณต้องการออกจากระบบหรือไม่?','ออกจากระบบ'))return;try{await rpc('auth.logout');}finally{showLogin();}notice('ออกจากระบบเรียบร้อยแล้ว',false,'ออกจากระบบ','info');}));

function template(id){main.replaceChildren($(id).content.cloneNode(true));}
function setScholarshipMenu(open){$('scholarshipSubmenu').hidden=!open;$('scholarshipMenu').setAttribute('aria-expanded',String(open));}
setScholarshipMenu(false);
$('scholarshipMenu').addEventListener('click',()=>{
 if(!mobileMenu.matches&&document.body.classList.contains('menu-collapsed')){document.body.classList.remove('menu-collapsed');setScholarshipMenu(true);syncMenu();return;}
 setScholarshipMenu($('scholarshipSubmenu').hidden);
});
function setNav(nav){closeMobileMenu();const grouped=['search','create','manage'].includes(nav);$('scholarshipMenu').classList.toggle('group-active',grouped);document.querySelectorAll('[data-nav]').forEach(b=>{const selected=b.dataset.nav===nav;b.classList.toggle('selected',selected);if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}
function formObject(form){return Object.fromEntries(new FormData(form));}
function submit(form,fn){form.addEventListener('submit',e=>{e.preventDefault();task(()=>fn(form));});}
function panel(title,sub){main.replaceChildren(el('h1',title),el('p',sub,'sub'));const p=el('section',undefined,'panel');main.append(p);return p;}
function table(headers,items,render){
 const wrap=el('div',undefined,'tablewrap'),t=el('table'),head=el('thead'),hr=el('tr');headers.forEach(h=>hr.append(el('th',h)));head.append(hr);t.append(head);
 const body=el('tbody');items.forEach(r=>{const tr=el('tr');render(r).forEach(c=>{const td=el('td');td.append(c instanceof Node?c:document.createTextNode(String(c??'—')));tr.append(td)});body.append(tr)});t.append(body);wrap.append(t);return wrap;
}
function paging(container,offset,total,size,go){
 const p=el('div',undefined,'pagination'),prev=button('ก่อนหน้า',()=>go(Math.max(0,offset-size))),next=button('ถัดไป',()=>go(offset+size));
 prev.disabled=offset===0;next.disabled=offset+size>=total;p.append(prev,el('span',total? (offset+1)+'–'+Math.min(offset+size,total)+' / '+total:'0 รายการ','muted'),next);container.append(p);
}
async function searchPage(archived=false,reset=false){
 if(reset){state.query='';state.mode='all';state.offset=0;}state.archived=archived;
 setNav(archived?'manage':'search');template('searchTemplate');
 if(archived){main.querySelector('h1').textContent='จัดการทุนที่ยกเลิก';main.querySelector('.sub').textContent='ค้นหารายการที่ยกเลิกและกู้คืนข้อมูล';}
 const f=$('searchForm');f.elements.query.value=state.query;f.elements.mode.value=state.mode;
 $('addNew').hidden=!canWrite()||archived;$('addNew').addEventListener('click',()=>task(()=>formPage()));
 submit(f,async x=>{state.query=x.elements.query.value;state.mode=x.elements.mode.value;state.offset=0;const total=await loadSearch();notice('พบข้อมูลทุน '+total.toLocaleString('th-TH')+' รายการ',false,'ผลการค้นหา','info');});
 await loadSearch();
}
async function loadSearch(){
 const r=await rpc('scholarship.search',{query:state.query,mode:state.mode,offset:state.offset,archived:state.archived});const box=$('results');box.replaceChildren();$('resultCount').textContent=r.total.toLocaleString('th-TH')+' รายการ';
 if(!r.items.length)box.append(el('div','ไม่พบข้อมูลทุนการศึกษา','empty-state'));
 else box.append(table(['รหัสทุน','ชื่อทุนการศึกษา','ปรับปรุงล่าสุด','ดำเนินการ'],r.items,x=>[
 x.code,x.name,new Date(x.updatedAt).toLocaleDateString('th-TH'),state.archived?button('กู้คืน',async()=>{if(await confirmPopup('กู้คืนทุน '+x.code+' หรือไม่?','กู้คืนข้อมูล')){await rpc('scholarship.restore',{id:x.id,version:x.version});notice('กู้คืนแล้ว');await loadSearch();}}):button('ดูรายละเอียด',()=>detailPage(x.id))
 ]));
 paging(box,state.offset,r.total,25,async n=>{state.offset=n;await loadSearch()});return r.total;
}
function formPage(record=null){
 setNav('create');template('formTemplate');$('formTitle').textContent=record?'แก้ไขข้อมูลทุน':'เพิ่มข้อมูลทุนการศึกษา';
 const form=$('scholarshipForm');
 fields.forEach(([key,label,max,required,type])=>{
  const wrap=el('label',label+(required?' *':''),'field'+(type==='textarea'||key==='website'?' full':''));
  const n=el(type==='textarea'?'textarea':'input');n.name=key;n.maxLength=max;n.required=!!required;n.value=record?.[key]||'';if(type==='textarea')n.rows=3;else n.type=type||'text';if(key==='postalCode')n.inputMode='numeric';wrap.append(n);$('formFields').append(wrap);
 });
 $('cancelForm').addEventListener('click',()=>task(()=>record?detailPage(record.id):searchPage(false)));
 submit(form,async f=>{
  const p=formObject(f);if(record){p.id=record.id;p.version=record.version;}
  const r=await rpc(record?'scholarship.update':'scholarship.create',p);notice('บันทึกข้อมูลเรียบร้อย');await detailPage(r.id);
 });
}
function link(url,label){
 // No javascript:, no assignment to HTML. URL must also have passed backend validation.
 try{const u=new URL(url);if(u.protocol!=='https:')return el('span','ลิงก์ไม่ถูกต้อง');const a=el('a',label||url);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;}catch(e){return el('span','ลิงก์ไม่ถูกต้อง');}
}
async function detailPage(id){
 const data=await rpc('scholarship.get',{id});const r=data.record;setNav('search');template('detailTemplate');
 $('detailTitle').textContent=r.name;$('detailCode').textContent='รหัสทุน '+r.code+' · แก้ไขล่าสุด '+new Date(r.updatedAt).toLocaleString('th-TH');
 $('backSearch').addEventListener('click',()=>task(()=>searchPage(false)));
 fields.slice(2).forEach(([key,name])=>{const item=el('div',undefined,'detail-item');item.append(el('small',name),key==='website'&&r[key]?link(r[key]):el('span',r[key]||'—'));$('recordFields').append(item);});
 if(canWrite()){
  const size=el('select');size.setAttribute('aria-label','ขนาดซอง');size.style.width='auto';[['DL','DL 220 × 110 มม.'],['C5','C5 229 × 162 มม.'],['C4','C4 324 × 229 มม.'],['A4','A4 210 × 297 มม.']].forEach(([value,label])=>{const o=el('option',label);o.value=value;size.append(o)});
  $('recordActions').append(size,button('พิมพ์จ่าหน้าซอง',async()=>printEnvelope(await rpc('print.envelope',{id}),size.value),'small'),button('แก้ไข',()=>formPage(r)));
  if(isAdmin())$('recordActions').append(button('ยกเลิกทุน',async()=>{if(await confirmPopup('ยืนยันยกเลิกทุน '+r.code+'? สามารถกู้คืนได้','ยกเลิกข้อมูลทุน')){await rpc('scholarship.archive',{id,version:r.version});notice('ยกเลิกรายการแล้ว');await searchPage(false,true);}},'danger small'));
 }
 $('notesPanel').hidden=!canWrite();$('attachmentsPanel').hidden=!canWrite();
 if(!canWrite())return;
 $('notesForm').elements.notes.value=data.details.notes;
 submit($('notesForm'),async f=>{await rpc('detail.save',{id,version:data.details.version,notes:f.elements.notes.value});notice('บันทึกรายละเอียดแล้ว');await detailPage(id);});
 const a=data.attachments;$('attachmentCount').textContent=a.length+' / 10';
 if(!a.length)$('documents').append(el('div','ยังไม่มีเอกสารแนบ','empty-state'));
 a.forEach(x=>{
   const row=el('div',undefined,'doc-row'),left=el('div'),actions=el('div',undefined,'actions');
   left.append(el('h3',x.title),el('small',x.kind==='LINK'?'ลิงก์ภายนอก':'ไฟล์ PDF','muted'));
   if(x.kind==='LINK')actions.append(link(x.url,'เปิดลิงก์ ↗'));
   else actions.append(button('ดาวน์โหลด',async()=>{const d=await rpc('attachment.download',{id,attachmentId:x.id});const raw=atob(d.base64),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),u=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const l=el('a');l.href=u;l.download=d.filename;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);notice('เตรียมดาวน์โหลดเอกสารแล้ว',false,'ดาวน์โหลดเอกสาร','info');}));
   actions.append(button('นำออก',async()=>{if(await confirmPopup('นำเอกสารนี้ออกจากรายการ?','นำเอกสารออก')){await rpc('attachment.remove',{id,attachmentId:x.id});notice('นำออกแล้ว');await detailPage(id);}},'danger small'));
   row.append(left,actions);$('documents').append(row);
 });
 const f=$('attachmentForm');f.hidden=a.length>=10;
 function toggle(){const pdf=f.elements.kind.value==='PDF';$('fileField').hidden=!pdf;$('linkField').hidden=pdf;f.elements.url.required=!pdf;f.elements.file.required=pdf;}f.elements.kind.addEventListener('change',toggle);toggle();
 submit(f,async form=>{
  const p={id,title:form.elements.title.value,kind:form.elements.kind.value};
  if(p.kind==='PDF'){
   const file=form.elements.file.files[0];if(!file||file.size>3*1024*1024)throw new Error('เลือกไฟล์ PDF ไม่เกิน 3 MB');
   p.base64=await new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(String(reader.result).split(',')[1]);reader.onerror=()=>rej(new Error('ไม่สามารถอ่านไฟล์'));reader.readAsDataURL(file);});
  }else p.url=form.elements.url.value;
  await rpc('attachment.add',p);notice('เพิ่มเอกสารแล้ว');await detailPage(id);
 });
}
function printEnvelope(s,size){
 const sizes={DL:[220,110],C5:[229,162],C4:[324,229],A4:[210,297]},[w,h]=sizes[size]||sizes.DL,style=el('style','@page { size:'+w+'mm '+h+'mm; margin:0; } @media print{ .envelope{width:'+w+'mm;height:'+h+'mm;min-height:0;} }');
 const env=el('div',undefined,'envelope'),sender=el('div',s.sender,'sender'),recipient=el('div',[s.name,s.address,[s.subdistrict,s.district].filter(Boolean).join(' '),[s.province,s.postalCode].filter(Boolean).join(' ')].filter(Boolean).join('\n'),'recipient');
 env.append(sender,recipient);$('printArea').replaceChildren(style,env);
 const clear=()=>{$('printArea').replaceChildren();};window.addEventListener('afterprint',clear,{once:true});
 window.print(); // Browser confirmation and printer settings remain under user control.
 notice('ระบบเปิดหน้าต่างพิมพ์จ่าหน้าซองแล้ว กรุณาตรวจสอบการตั้งค่าเครื่องพิมพ์',false,'พิมพ์จ่าหน้าซอง','info');
}
async function auditPage(offset=0){
 setNav('audit');const d=await rpc('audit.list',{offset});const p=panel('ประวัติการใช้งาน','บันทึกการเข้าสู่ระบบและการดำเนินการของเจ้าหน้าที่');
 p.append(table(['เวลา','ผู้ใช้งาน','Operation','รายการอ้างอิง','ผลลัพธ์','รหัสคำขอ'],d.items,x=>[new Date(x.time).toLocaleString('th-TH'),x.actor,x.operation,x.target,x.outcome,x.requestId]));paging(p,offset,d.total,50,auditPage);
}
const mobileMenu=window.matchMedia('(max-width:760px)');
function syncMenu(){
 const mobile=mobileMenu.matches,open=mobile?document.body.classList.contains('menu-open'):!document.body.classList.contains('menu-collapsed');
 $('toggleSidebar').setAttribute('aria-expanded',String(open));
 $('menuBackdrop').hidden=!(mobile&&open&&!document.body.classList.contains('signed-out'));
}
function closeMobileMenu(){document.body.classList.remove('menu-open');setScholarshipMenu(false);syncMenu();}
$('toggleSidebar').addEventListener('click',()=>{document.body.classList.toggle(mobileMenu.matches?'menu-open':'menu-collapsed');setScholarshipMenu(false);syncMenu();});
$('menuBackdrop').addEventListener('click',closeMobileMenu);
mobileMenu.addEventListener('change',closeMobileMenu);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menu-open')){closeMobileMenu();$('toggleSidebar').focus();}});
document.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click',()=>task(async()=>{
 switch(b.dataset.nav){case 'search':return searchPage(false,true);case 'create':return formPage();case 'manage':return searchPage(true,true);case 'audit':return auditPage();}
})));
// Restore only this tab's existing token, then revalidate with the server.
async function restoreSession(){
 const saved=readSession();
 if(!saved||typeof saved.token!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(saved.token)||!Number.isSafeInteger(saved.expiresAt)||!Number.isSafeInteger(saved.lastActivity)||saved.lastActivity>Date.now()||saved.expiresAt<=Date.now()||Date.now()-saved.lastActivity>=IDLE_MS){showLogin();return;}
 state.token=saved.token;state.expiresAt=saved.expiresAt;state.lastActivity=saved.lastActivity;state.lastRenew=Date.now();
 try{const profile=await rpc('auth.profile');verifyProtocol(profile);await acceptSession({actor:profile.actor,token:state.token,expiresAt:state.expiresAt,sessionProtocol:profile.sessionProtocol},true);}
 catch(e){
  if(e.code==='SESSION'||expired()){showLogin();notice(e.message||'เซสชันหมดอายุ',true,'กรุณาเข้าสู่ระบบใหม่');return;}
  // Connection/route/config errors are not proof of expiration. Hide protected data until validation succeeds.
  state.actor=null;document.body.classList.add('signed-out');$('sidebar').hidden=true;$('logout').hidden=true;
  main.replaceChildren();const p=el('section',undefined,'panel reconnect-panel');p.append(el('h2','ไม่สามารถตรวจสอบเซสชันได้'),el('p',e.message||'การเชื่อมต่อขัดข้อง','sub'),button('ลองเชื่อมต่ออีกครั้ง',restoreSession,'small'),button('เข้าสู่ระบบใหม่',()=>showLogin(),'secondary small'));main.append(p);scheduleExpiry();
  notice(e.message||'ไม่สามารถตรวจสอบเซสชันได้',true,'ตรวจสอบการเชื่อมต่อ');
 }
}
for(const type of ['pointerdown','keydown','input','wheel','touchstart'])document.addEventListener(type,noteActivity,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkIdle();});
document.addEventListener('invalid',e=>{e.preventDefault();if(!$('popup').open)notice(e.target.validationMessage||'กรุณากรอกข้อมูลให้ครบถ้วน',true,'ตรวจสอบข้อมูล');},true);
setInterval(async()=>{
 if(!state.token||!state.actor||state.busy||touchInFlight)return;
 if(expired()){checkIdle();return;}
 if(state.lastActivity<=state.lastRenew||Date.now()-state.lastRenew<TOUCH_MS)return;
 const token=state.token;touchInFlight=true;
 try{const d=await rpc('auth.touch',{},true);verifyProtocol(d);renewalWarning=false;}
 catch(e){if(state.token!==token)return;if(e.code==='SESSION'){showLogin();notice(e.message,true,'เซสชันหมดอายุ');}
 else if(!renewalWarning){renewalWarning=true;notice(e.code==='DENIED'?'Backend ปฏิเสธคำขอต่ออายุ กรุณาตรวจสอบการ Deploy V2.3.0 และ API_URL (ยังไม่ออกจากระบบ)':e.message,true,'ไม่สามารถต่ออายุเซสชันได้');}}
 finally{touchInFlight=false;}
},15000);
const sidebarLogo=$('sidebarLogo');function logoFallback(){sidebarLogo.hidden=true;$('sidebarLogoFallback').hidden=false;}
sidebarLogo.addEventListener('error',logoFallback);if(sidebarLogo.complete&&!sidebarLogo.naturalWidth)logoFallback();
// Remove the launch ticket before sending it to our own GAS, and never store it.
async function startScholarship(){
 const hash=location.hash;
 if(!hash.startsWith('#sso='))return restoreSession();
 let ticket='';
 try{ticket=decodeURIComponent(hash.slice(5));}catch(e){}
 try{history.replaceState(history.state,'',location.pathname+location.search);}catch(e){showLogin('ไม่สามารถล้างข้อมูล SSO จาก URL ได้ กรุณากลับไปเปิดเมนู C1 ใหม่');return;}
 // Explicit SSO launch never silently uses another account's existing session.
 clearSession();
 if(!/^[A-Za-z0-9_-]{1,4096}\.[A-Za-z0-9_-]{43}$/.test(ticket)){
  showLogin('ข้อมูล SSO ไม่ถูกต้อง กรุณากลับไปเปิดเมนู C1 ใหม่');return;
 }
 try{
  const d=await loading(()=>UBUApi.loginSso(ticket),'กำลังยืนยันตัวตนผ่าน S-MIS PORTAL');
  ticket='';
  await acceptSession(d);
 }catch(e){
  ticket='';
  showLogin('ไม่สามารถเข้าสู่ระบบผ่าน SSO ได้ กรุณากลับไปเปิดเมนู C1 ใหม่ หรือเข้าสู่ระบบด้วยบัญชีเดิม');
  notice(e.message||'ไม่สามารถยืนยันตัวตนผ่าน SSO ได้',true,'ตรวจสอบการเข้าสู่ระบบ');
 }
}
task(startScholarship);
