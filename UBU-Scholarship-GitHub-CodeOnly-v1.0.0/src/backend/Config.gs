const SCHEMA_ = Object.freeze({
  SCHOLARSHIPS:['id','code','name','ciphertext','status','version','createdAt','createdBy','updatedAt','updatedBy'],
  SCHOLARSHIP_DETAILS:['scholarshipId','ciphertext','version','updatedAt','updatedBy'],
  ATTACHMENTS:['id','scholarshipId','ciphertext','kind','status','createdAt','createdBy'],
  USERS:['email','role','status'],
  AUDIT_LOGS:['time','requestId','actor','operation','target','outcome'],
  PRINT_LOGS:['time','requestId','actor','scholarshipId']
});
const ROLES_ = ['SUPER_ADMIN','ADMIN','OFFICER','VIEWER'];
const MAX_FILE_ = 3*1024*1024;
function config_(){
  const p=PropertiesService.getScriptProperties().getProperties();
  for(const k of ['SHEET_ID','DRIVE_FOLDER_ID','ALLOWED_DOMAIN','OWNER_EMAIL','KMS_KEY','INSTANCE_ID']){
    if(!p[k]) fail_('CONFIG','ระบบยังไม่ได้ตั้งค่า');
  }
  if(!/^[a-z0-9.-]+$/.test(p.ALLOWED_DOMAIN) || !/^projects\/[a-zA-Z0-9_-]+\/locations\/[a-zA-Z0-9_-]+\/keyRings\/[a-zA-Z0-9_-]+\/cryptoKeys\/[a-zA-Z0-9_-]+$/.test(p.KMS_KEY) || !/^[a-zA-Z0-9_-]{8,100}$/.test(p.INSTANCE_ID)) fail_('CONFIG','การตั้งค่าไม่ถูกต้อง');
  return p;
}
function now_(){return new Date().toISOString();}
function uuid_(){return Utilities.getUuid();}
function fail_(code,message){const e=new Error(message);e.appCode=code;throw e;}
