function allowedEmail_(email,domain){return typeof email==='string'&&email.endsWith('@'+domain)&&email.split('@').length===2&&email.length>domain.length+1;}
function principal_(){
  const c=config_(),email=(Session.getActiveUser().getEmail()||'').toLowerCase();
  if(!allowedEmail_(email,c.ALLOWED_DOMAIN)||Session.getEffectiveUser().getEmail().toLowerCase()!==c.OWNER_EMAIL.toLowerCase())fail_('DENIED','บัญชีนี้ไม่ได้รับอนุญาต');
  const u=find_('USERS','email',email);
  if(!u||u.status!=='ACTIVE'||!ROLES_.includes(u.role))fail_('DENIED','บัญชีนี้ไม่ได้รับอนุญาต');
  privateDriveObject_(DriveApp.getFileById(c.SHEET_ID));
  return {email,role:u.role};
}
function authorize_(actor,roles){if(!actor||!roles.includes(actor.role))fail_('DENIED','ไม่มีสิทธิ์ดำเนินการ');}
function cacheKey_(prefix,email){return prefix+Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,email));}
function issueToken_(actor){
  const cache=CacheService.getScriptCache(),key=cacheKey_('csrf:',actor.email);
  let token=cache.get(key);if(!token){token=uuid_()+uuid_();cache.put(key,token,1800);}return token;
}
function checkToken_(actor,token){
  if(typeof token!=='string'||token.length!==72||CacheService.getScriptCache().get(cacheKey_('csrf:',actor.email))!==token)fail_('SESSION','เซสชันหมดอายุ กรุณาโหลดหน้าใหม่');
}
function rate_(actor,write){
  const cache=CacheService.getScriptCache(),key=cacheKey_('rate:'+(write?'w:':'r:')+Math.floor(Date.now()/60000)+':',actor.email),n=Number(cache.get(key)||0);
  if(n>=(write?20:60))fail_('RATE','คำขอมากเกินไป กรุณารอสักครู่');cache.put(key,String(n+1),120);
}
