'use strict';
window.UBUApi=(()=>{
 const KEY='ubu.oauth.transaction.v2';
 function value(){
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 async function sha(s){
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 function endpoint(){
  if(window.top!==window.self)throw new Error('กรุณาเปิดเว็บไซต์ GitHub Pages โดยตรง');
  const u=new URL(UBU_CONFIG.API_URL,location.href);
  if(u.protocol!=='https:'||u.hostname!=='script.google.com'||u.port||u.username||u.password||u.search||u.hash||!/^\/(?:a\/macros\/[a-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname))throw new Error('กรุณาตั้งค่า API_URL ใน config.js ให้เป็น GAS /exec');
  return u.href;
 }
 function trustedOrigin(origin){
  return /^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/.test(origin);
 }
 function belongsTo(source,frame){
  try{
   for(let i=0;i<8&&source;i++){
    if(source===frame.contentWindow)return true;
    const parent=source.parent;if(parent===source)break;source=parent;
   }
  }catch(e){}
  return false;
 }
 function call(operation,payload={},token=null){
  const url=endpoint(),replyId=value();
  return new Promise((resolve,reject)=>{
   const frame=document.createElement('iframe'),form=document.createElement('form'),input=document.createElement('input');
   frame.name='ubu_'+replyId;frame.title='API transport';frame.className='transport-frame';frame.setAttribute('aria-hidden','true');
   form.hidden=true;form.method='POST';form.action=url;form.target=frame.name;form.enctype='application/x-www-form-urlencoded';
   input.type='hidden';input.name='request';input.value=JSON.stringify({operation,payload,token,replyId});form.append(input);
   let timeout;
   const clean=()=>{clearTimeout(timeout);window.removeEventListener('message',received);form.remove();frame.remove();};
   function received(event){
    const m=event.data;
    if(!trustedOrigin(event.origin)||!belongsTo(event.source,frame)||!m||m.marker!=='ubu-api-v2'||m.id!==replyId||typeof m.payload!=='string'||m.payload.length>10000000)return;
    try{
      const bytes=Uint8Array.from(atob(m.payload),x=>x.charCodeAt(0)),r=JSON.parse(new TextDecoder().decode(bytes));
      clean();if(r?.ok){resolve(r.data);return;}
      const e=new Error((r?.error?.message||'การตอบกลับไม่ถูกต้อง')+(r?.requestId?' · '+r.requestId:''));e.code=r?.error?.code;reject(e);
    }catch(e){clean();reject(new Error('การตอบกลับ API ไม่ถูกต้อง'));}
   }
   window.addEventListener('message',received);
   timeout=setTimeout(()=>{clean();reject(new Error('API ไม่ตอบกลับ กรุณาตรวจสอบการ Deploy, API_URL และ PAGES_URL ก่อนดำเนินการซ้ำ'))},90000);
   try{document.body.append(frame,form);form.submit();}catch(e){clean();reject(new Error('ไม่สามารถเชื่อมต่อ API'));}
  });
 }
 async function beginLogin(){
  const state=value(),verifier=value(),nonce=value(),challenge=await sha(verifier);
  const d=await call('auth.begin',{state,challenge,nonce});
  const u=new URL(d.url),redirect=new URL(u.searchParams.get('redirect_uri'));
  if(u.origin!=='https://accounts.google.com'||u.pathname!=='/o/oauth2/v2/auth'||u.searchParams.get('state')!==state||u.searchParams.get('nonce')!==nonce||u.searchParams.get('code_challenge')!==challenge||redirect.href!==new URL('./',location.href).href)throw new Error('PAGES_URL ไม่ตรงกับเว็บไซต์ปัจจุบัน');
  sessionStorage.setItem(KEY,JSON.stringify({state,verifier,createdAt:Date.now()}));
  location.assign(u.href);
 }
 async function completeLogin(){
  const u=new URL(location.href),code=u.searchParams.get('code'),error=u.searchParams.get('error'),state=u.searchParams.get('state');
  if(!code&&!error)return null;
  // Strip OAuth parameters before any later navigation. Credentials are never persisted.
  history.replaceState(null,'',u.pathname);
  const raw=sessionStorage.getItem(KEY);sessionStorage.removeItem(KEY);
  if(error)throw new Error('Google ยกเลิกหรือปฏิเสธการเข้าสู่ระบบ');
  let t;try{t=JSON.parse(raw);}catch(e){}
  if(!t||!state||state!==t.state||Date.now()-t.createdAt>600000)throw new Error('คำขอเข้าสู่ระบบหมดอายุ กรุณาลองใหม่');
  return call('auth.login',{state,code,verifier:t.verifier});
 }
 return Object.freeze({call,beginLogin,completeLogin});
})();
