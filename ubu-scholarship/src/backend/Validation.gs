function object_(v){if(!v||typeof v!=='object'||Array.isArray(v))fail_('VALIDATION','รูปแบบข้อมูลไม่ถูกต้อง');return v;}
function text_(v,max,required){
  if(v===undefined||v===null)v='';
  if(typeof v!=='string')fail_('VALIDATION','ข้อมูลต้องเป็นข้อความ');
  v=v.trim().normalize('NFC');
  if(v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)||(required&&!v))fail_('VALIDATION','ข้อมูลไม่ครบหรือยาวเกินกำหนด');
  return v;
}
function email_(v,required){v=text_(v,254,required).toLowerCase();if(v&&!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(v))fail_('VALIDATION','อีเมลไม่ถูกต้อง');return v;}
function url_(v,required){v=text_(v,1500,required);if(v&&!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\:\d{1,5})?(?:[/?#][^\s\\]*)?$/i.test(v))fail_('VALIDATION','อนุญาตเฉพาะ URL HTTPS ที่ถูกต้อง');return v;}
function id_(v){v=text_(v,36,true);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail_('VALIDATION','รหัสอ้างอิงไม่ถูกต้อง');return v;}
function version_(v){if(!Number.isSafeInteger(v)||v<0)fail_('VALIDATION','เวอร์ชันไม่ถูกต้อง');return v;}
function scholarshipInput_(p){
  object_(p);const r={code:text_(p.code,40,true).toUpperCase(),name:text_(p.name,200,true),address:text_(p.address,600),subdistrict:text_(p.subdistrict,100),district:text_(p.district,100),province:text_(p.province,100),postalCode:text_(p.postalCode,5),phone:text_(p.phone,60),email:email_(p.email),website:url_(p.website)};
  if(!/^[A-Z0-9][A-Z0-9._-]{0,39}$/.test(r.code))fail_('VALIDATION','รหัสทุนใช้ A-Z 0-9 จุด ขีด หรือขีดล่าง');
  if(r.postalCode&&!/^\d{5}$/.test(r.postalCode))fail_('VALIDATION','รหัสไปรษณีย์ต้องมี 5 หลัก');
  if(r.phone&&!/^[0-9+() .-]+$/.test(r.phone))fail_('VALIDATION','เบอร์โทรศัพท์ไม่ถูกต้อง');
  return r;
}
function detailInput_(p){object_(p);return {notes:text_(p.notes,3500)};}
function page_(p){const offset=p.offset===undefined?0:p.offset;if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)fail_('VALIDATION','หน้าข้อมูลไม่ถูกต้อง');return offset;}
function pdfBytes_(s){
  if(typeof s!=='string'||s.length>Math.ceil(MAX_FILE_/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s)||s.length%4)fail_('VALIDATION','ไฟล์ไม่ถูกต้องหรือใหญ่เกิน 3 MB');
  let b;try{b=Utilities.base64Decode(s);}catch(e){fail_('VALIDATION','ไฟล์ไม่ถูกต้อง');}
  if(b.length>MAX_FILE_||b.length<8||b.slice(0,5).map(x=>String.fromCharCode(x&255)).join('')!=='%PDF-')fail_('VALIDATION','รองรับเฉพาะ PDF ขนาดไม่เกิน 3 MB');
  return b;
}
