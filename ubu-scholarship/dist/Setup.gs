// Run only in Apps Script editor as deployment owner. Private functions are not RPC callable.
function setup_(){
  const c=config_(),owner=Session.getEffectiveUser().getEmail().toLowerCase();
  if(owner!==c.OWNER_EMAIL.toLowerCase()||!allowedEmail_(owner,c.ALLOWED_DOMAIN))fail_('DENIED','ต้องใช้บัญชีเจ้าของระบบในโดเมน');
  withLock_(()=>{
    const ss=SpreadsheetApp.openById(c.SHEET_ID);
    Object.keys(SCHEMA_).forEach(name=>{
      let s=ss.getSheetByName(name);
      if(!s)s=ss.insertSheet(name);
      const keys=SCHEMA_[name];
      if(s.getLastRow()===0){s.getRange(1,1,1,keys.length).setValues([keys]).setFontWeight('bold');s.setFrozenRows(1);}
      else if(s.getRange(1,1,1,keys.length).getValues()[0].join('|')!==keys.join('|'))fail_('INTEGRITY','หัวตารางเดิมไม่ตรง: '+name);
    });
    // Verify owner controls the storage, and KMS round-trip before enabling first administrator.
    folder_();privateDriveObject_(DriveApp.getFileById(c.SHEET_ID));
    const cipher=encrypt_('setup',c.INSTANCE_ID,1,{test:'ok'});
    if(decrypt_('setup',c.INSTANCE_ID,1,cipher).test!=='ok')fail_('CRYPTO','KMS ไม่พร้อม');
    if(rows_('USERS').length===0)put_('USERS',{email:owner,role:'SUPER_ADMIN',status:'ACTIVE'});
    console.log('Setup completed. Check deployment and access using staging accounts.');
  });
}
