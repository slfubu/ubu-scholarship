const WRITE_ROLES_ = ['SUPER_ADMIN','ADMIN','OFFICER'];
const ADMIN_ROLES_ = ['SUPER_ADMIN','ADMIN'];
function doGet(){
  try{
    principal_();
    return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('UBU | ระบบฐานข้อมูลทุนการศึกษา').addMetaTag('viewport','width=device-width, initial-scale=1');
  }catch(e){
    return HtmlService.createHtmlOutput('<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ไม่สามารถเข้าถึงระบบ</title><body style="font-family:sans-serif;padding:2rem"><h1>ไม่สามารถเข้าถึงระบบ</h1><p>กรุณาใช้บัญชีมหาวิทยาลัยที่ได้รับอนุญาต หรือติดต่อผู้ดูแลระบบ</p></body></html>');
  }
}
function include_(filename){if(!['Styles','App','Templates'].includes(filename))fail_('INTERNAL','ผิดพลาด');return HtmlService.createHtmlOutputFromFile(filename).getContent();}
function routes_(){return {
  'auth.profile':{roles:ROLES_,fn:(p,a)=>({actor:a,token:issueToken_(a)})},
  'scholarship.search':{roles:ROLES_,fn:search_},
  'scholarship.get':{roles:ROLES_,fn:getScholarship_},
  'scholarship.create':{roles:WRITE_ROLES_,write:true,fn:createScholarship_},
  'scholarship.update':{roles:WRITE_ROLES_,write:true,fn:updateScholarship_},
  'scholarship.archive':{roles:ADMIN_ROLES_,write:true,fn:(p,a)=>setStatus_(p,a,'ARCHIVED')},
  'scholarship.restore':{roles:ADMIN_ROLES_,write:true,fn:(p,a)=>setStatus_(p,a,'ACTIVE')},
  'detail.save':{roles:WRITE_ROLES_,write:true,fn:saveDetail_},
  'attachment.add':{roles:WRITE_ROLES_,write:true,fn:addAttachment_},
  'attachment.remove':{roles:WRITE_ROLES_,write:true,fn:removeAttachment_},
  'attachment.download':{roles:WRITE_ROLES_,fn:downloadAttachment_},
  'print.envelope':{roles:WRITE_ROLES_,write:true,fn:printEnvelope_},
  'audit.list':{roles:ADMIN_ROLES_,fn:auditList_},
  'users.list':{roles:['SUPER_ADMIN'],fn:usersList_},
  'users.save':{roles:['SUPER_ADMIN'],write:true,fn:userSave_}
};}
// Only public client-callable business function. No anonymous doPost/REST.
function api(request){
  const req=uuid_();
  try{
    object_(request);
    const op=text_(request.operation,50,true),routes=routes_();
    if(!Object.prototype.hasOwnProperty.call(routes,op))fail_('DENIED','คำขอไม่ได้รับอนุญาต');
    const route=routes[op],p=object_(request.payload===undefined?{}:request.payload);
    return withLock_(()=>{
      const a=principal_();authorize_(a,route.roles);rate_(a,!!route.write);
      if(op!=='auth.profile')checkToken_(a,request.token);
      let target='';
      if(typeof p.id==='string'&&/^[0-9a-f-]{36}$/i.test(p.id))target=p.id;
      if(op==='users.save'&&typeof p.email==='string'&&p.email.length<=254&&allowedEmail_(p.email.toLowerCase(),config_().ALLOWED_DOMAIN)&&ROLES_.includes(p.role)&&['ACTIVE','DISABLED'].includes(p.status))target=text_(p.email,254,true).toLowerCase()+' | '+p.role+' | '+p.status;
      if(typeof p.attachmentId==='string'&&/^[0-9a-f-]{36}$/i.test(p.attachmentId))target+=' / '+p.attachmentId;
      audit_(a,req,op,target,'START');
      let result;
      try{result=route.fn(p,a,req);}catch(e){audit_(a,req,op,target,'FAILED:'+(e.appCode||'INTERNAL'));throw e;}
      audit_(a,req,op,target||(result&&typeof result.id==='string'?result.id:''),'SUCCESS');
      return {ok:true,data:result,requestId:req};
    });
  }catch(e){
    // Never send stack traces, underlying service messages, tokens, or user payloads.
    if(!e.appCode)console.error('Request failed: '+req);
    return {ok:false,error:{code:e.appCode||'INTERNAL',message:e.appCode?e.message:'เกิดข้อผิดพลาด กรุณาติดต่อผู้ดูแลระบบ'},requestId:req};
  }
}
