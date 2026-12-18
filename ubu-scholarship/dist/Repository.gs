// Prefix ALL values to preserve leading zeros and prevent spreadsheet formula injection.
function encodeCell_(v){return 'v:'+String(v);}
function decodeCell_(v){if(typeof v!=='string'||!v.startsWith('v:'))fail_('INTEGRITY','โครงสร้างฐานข้อมูลผิดปกติ');return v.slice(2);}
function table_(name){if(!Object.prototype.hasOwnProperty.call(SCHEMA_,name))fail_('INTERNAL','ผิดพลาด');const s=SpreadsheetApp.openById(config_().SHEET_ID).getSheetByName(name);if(!s)fail_('CONFIG','ฐานข้อมูลยังไม่พร้อม');return s;}
function rows_(name){
  const s=table_(name),keys=SCHEMA_[name],n=s.getLastRow();
  if(n<1||s.getRange(1,1,1,keys.length).getValues()[0].join('|')!==keys.join('|'))fail_('INTEGRITY','หัวตารางผิดปกติ');
  if(n===1)return [];
  return s.getRange(2,1,n-1,keys.length).getValues().map((line,i)=>{
    const r={_row:i+2};keys.forEach((k,j)=>r[k]=decodeCell_(line[j]));return r;
  });
}
function put_(name,r){
  const s=table_(name),keys=SCHEMA_[name],line=keys.map(k=>encodeCell_(r[k]===undefined?'':r[k]));
  s.getRange(r._row||s.getLastRow()+1,1,1,line.length).setNumberFormat('@').setValues([line]);SpreadsheetApp.flush();
}
function find_(name,key,value){return rows_(name).find(r=>r[key]===value);}
function activeScholarship_(id){const r=find_('SCHOLARSHIPS','id',id_(id));if(!r||r.status!=='ACTIVE')fail_('NOT_FOUND','ไม่พบทุนการศึกษา');return r;}
function checkVersion_(r,v){if(Number(r.version)!==version_(v))fail_('CONFLICT','ข้อมูลมีการแก้ไข กรุณาโหลดข้อมูลใหม่');}
function withLock_(fn){const lock=LockService.getScriptLock();if(!lock.tryLock(12000))fail_('BUSY','ระบบกำลังทำงาน กรุณาลองใหม่');try{return fn();}finally{lock.releaseLock();}}
