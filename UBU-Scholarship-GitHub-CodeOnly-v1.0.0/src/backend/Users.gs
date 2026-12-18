function usersList_(){return rows_('USERS').map(({_row,...r})=>r);}
function userSave_(p,a){
  const email=email_(p.email,true);
  if(!allowedEmail_(email,config_().ALLOWED_DOMAIN)||!ROLES_.includes(p.role)||!['ACTIVE','DISABLED'].includes(p.status))fail_('VALIDATION','บัญชีหรือสิทธิ์ไม่ถูกต้อง');
  if(email===a.email)fail_('DENIED','ไม่สามารถแก้ไขสิทธิ์ตนเอง');
  const old=find_('USERS','email',email);
  put_('USERS',{...(old||{}),email,role:p.role,status:p.status});
  if(p.status==='DISABLED')CacheService.getScriptCache().remove(cacheKey_('csrf:',email));
  return {saved:true};
}
