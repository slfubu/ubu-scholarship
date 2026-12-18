function search_(p,actor){
  const q=text_(p.query,200).toLowerCase(),mode=p.mode||'all',offset=page_(p);
  if(!['all','code','name'].includes(mode))fail_('VALIDATION','ตัวกรองไม่ถูกต้อง');
  const archived=p.archived===true;if(archived)authorize_(actor,['SUPER_ADMIN','ADMIN']);
  const all=rows_('SCHOLARSHIPS').filter(r=>r.status===(archived?'ARCHIVED':'ACTIVE')&&((mode!=='name'&&r.code.toLowerCase().includes(q))||(mode!=='code'&&r.name.toLowerCase().includes(q)))).sort((a,b)=>a.code.localeCompare(b.code));
  return {total:all.length,items:all.slice(offset,offset+25).map(r=>({id:r.id,code:r.code,name:r.name,status:r.status,version:Number(r.version),updatedAt:r.updatedAt}))};
}
function recordView_(r){return {...decrypt_('scholarship',r.id,r.version,r.ciphertext),id:r.id,code:r.code,name:r.name,status:r.status,version:Number(r.version),updatedAt:r.updatedAt};}
function getScholarship_(p,actor){
  const r=activeScholarship_(p.id),record=recordView_(r);
  // Viewer can see provider contacts, but never internal staff notes or attachments.
  if(actor.role==='VIEWER')return {record,details:null,attachments:[]};
  const d=find_('SCHOLARSHIP_DETAILS','scholarshipId',r.id);
  return {record,details:d?{...decrypt_('detail',r.id,d.version,d.ciphertext),version:Number(d.version)}:{notes:'',version:0},attachments:listAttachments_(r.id)};
}
function createScholarship_(p,a){
  const data=scholarshipInput_(p),{code,name,...privateData}=data;
  if(find_('SCHOLARSHIPS','code',code))fail_('DUPLICATE','รหัสทุนซ้ำ (รวมรายการยกเลิก)');
  const id=uuid_(),t=now_();put_('SCHOLARSHIPS',{id,code,name,ciphertext:encrypt_('scholarship',id,1,privateData),status:'ACTIVE',version:1,createdAt:t,createdBy:a.email,updatedAt:t,updatedBy:a.email});return {id};
}
function updateScholarship_(p,a){
  const r=activeScholarship_(p.id);checkVersion_(r,p.version);
  const {code,name,...privateData}=scholarshipInput_(p);
  if(rows_('SCHOLARSHIPS').some(x=>x.id!==r.id&&x.code===code))fail_('DUPLICATE','รหัสทุนซ้ำ');
  const version=Number(r.version)+1;
  put_('SCHOLARSHIPS',{...r,code,name,version,ciphertext:encrypt_('scholarship',r.id,version,privateData),updatedAt:now_(),updatedBy:a.email});return {id:r.id};
}
function setStatus_(p,a,status){
  const r=find_('SCHOLARSHIPS','id',id_(p.id));if(!r||r.status===status||!['ACTIVE','ARCHIVED'].includes(r.status))fail_('NOT_FOUND','ไม่พบข้อมูลที่เปลี่ยนสถานะได้');
  checkVersion_(r,p.version);const version=Number(r.version)+1,privateData=decrypt_('scholarship',r.id,r.version,r.ciphertext);
  put_('SCHOLARSHIPS',{...r,status,version,ciphertext:encrypt_('scholarship',r.id,version,privateData),updatedAt:now_(),updatedBy:a.email});return {id:r.id};
}
function saveDetail_(p,a){
  const r=activeScholarship_(p.id),old=find_('SCHOLARSHIP_DETAILS','scholarshipId',r.id),version=version_(p.version);
  if(Number(old?old.version:0)!==version)fail_('CONFLICT','รายละเอียดถูกแก้ไข กรุณาโหลดใหม่');
  put_('SCHOLARSHIP_DETAILS',{...(old||{}),scholarshipId:r.id,version:version+1,ciphertext:encrypt_('detail',r.id,version+1,detailInput_(p)),updatedAt:now_(),updatedBy:a.email});return {id:r.id};
}
function printEnvelope_(p,a,req){
  const r=activeScholarship_(p.id),s=recordView_(r);
  put_('PRINT_LOGS',{time:now_(),requestId:req,actor:a.email,scholarshipId:r.id});
  const c=config_();return {name:s.name,address:s.address,subdistrict:s.subdistrict,district:s.district,province:s.province,postalCode:s.postalCode,sender:c.SENDER_ADDRESS||'มหาวิทยาลัยอุบลราชธานี • งานทุนการศึกษา'};
}
