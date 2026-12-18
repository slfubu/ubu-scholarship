function privateDriveObject_(f){
  const owner=f.getOwner(),who=config_().OWNER_EMAIL.toLowerCase();
  if(!owner||owner.getEmail().toLowerCase()!==who||f.getSharingAccess()!==DriveApp.Access.PRIVATE||
     f.getEditors().some(u=>u.getEmail().toLowerCase()!==who)||f.getViewers().some(u=>u.getEmail().toLowerCase()!==who))
    fail_('DRIVE','พื้นที่จัดเก็บไฟล์ไม่เป็นส่วนตัว');
  return f;
}
function folder_(){
  const f=privateDriveObject_(DriveApp.getFolderById(config_().DRIVE_FOLDER_ID));
  if(f.isTrashed())fail_('DRIVE','พื้นที่จัดเก็บไม่พร้อม');return f;
}
function attachmentRows_(scholarshipId){return rows_('ATTACHMENTS').filter(r=>r.scholarshipId===scholarshipId&&r.status==='ACTIVE');}
function listAttachments_(sid){
  return attachmentRows_(sid).map(r=>{const d=decrypt_('attachment',r.id,1,r.ciphertext);if(d.scholarshipId!==r.scholarshipId||d.kind!==r.kind)fail_('INTEGRITY','เอกสารผิดปกติ');return {id:r.id,kind:r.kind,title:d.title,...(r.kind==='LINK'?{url:d.url}:{}),createdAt:r.createdAt};});
}
function addAttachment_(p,a){
  const s=activeScholarship_(p.id);
  if(attachmentRows_(s.id).length>=10)fail_('LIMIT','แนบได้สูงสุด 10 รายการต่อทุน');
  const title=text_(p.title,180,true),kind=p.kind,id=uuid_();
  if(!['LINK','PDF'].includes(kind))fail_('VALIDATION','ประเภทเอกสารไม่ถูกต้อง');
  let file=null;
  try{
    let metadata={title,scholarshipId:s.id,kind};
    if(kind==='LINK')metadata.url=url_(p.url,true);
    else{
      const bytes=pdfBytes_(p.base64);
      file=folder_().createFile(Utilities.newBlob(bytes,'application/pdf',id+'.pdf'));
      privateDriveObject_(file);
      metadata.fileId=file.getId();
    }
    put_('ATTACHMENTS',{id,scholarshipId:s.id,ciphertext:encrypt_('attachment',id,1,metadata),kind,status:'ACTIVE',createdAt:now_(),createdBy:a.email});
    return {id};
  }catch(e){
    // If Sheets outcome is ambiguous, retain private file for reconciliation rather than trash a potentially referenced file.
    if(file){console.warn('Private upload may require reconciliation: '+id);}
    throw e;
  }
}
function attachment_(p){
  const s=activeScholarship_(p.id),r=find_('ATTACHMENTS','id',id_(p.attachmentId));
  if(!r||r.status!=='ACTIVE'||r.scholarshipId!==s.id)fail_('NOT_FOUND','ไม่พบเอกสาร');
  return r;
}
function removeAttachment_(p){const r=attachment_(p);put_('ATTACHMENTS',{...r,status:'ARCHIVED'});return {id:r.id};}
function downloadAttachment_(p){
  const r=attachment_(p);if(r.kind!=='PDF')fail_('VALIDATION','ไม่ใช่ไฟล์ PDF');
  const meta=decrypt_('attachment',r.id,1,r.ciphertext);
  if(meta.scholarshipId!==r.scholarshipId||meta.kind!==r.kind)fail_('INTEGRITY','เอกสารผิดปกติ');
  const folder=folder_(),file=privateDriveObject_(DriveApp.getFileById(meta.fileId)),parents=file.getParents();
  if(!parents.hasNext()||parents.next().getId()!==folder.getId()||parents.hasNext()||file.isTrashed()||file.getMimeType()!=='application/pdf'||file.getSize()>MAX_FILE_)fail_('DRIVE','เอกสารไม่พร้อม');
  const base64=Utilities.base64Encode(file.getBlob().getBytes());pdfBytes_(base64);
  return {base64,filename:meta.title.replace(/[\\/:*?"<>|\r\n]/g,'_')+'.pdf'};
}
