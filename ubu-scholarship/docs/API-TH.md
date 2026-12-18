# API, สิทธิ์และฐานข้อมูล
## API ภายในเท่านั้น
Google Apps Script HTML Service -> google.script.run.api(request)
ตัวอย่างจาก client ที่ผ่าน Google Workspace SSO:
```javascript
google.script.run.withSuccessHandler(console.log).api({
  operation: "scholarship.search",
  token: sessionToken, // ได้จาก auth.profile, เก็บในหน่วยความจำหน้าเว็บเท่านั้น
  payload: { query:"SCH-001", mode:"code", offset:0, archived:false }
});
```
Response: {ok:true,data:...,requestId:"UUID"} หรือ {ok:false,error:{code,message},requestId:"UUID"}
ไม่มี public REST endpoint, ไม่รับ credentials / role / actor จาก payload, ไม่ใช้ API key ใน browser
หากต้องการเชื่อมระบบภายนอกในอนาคตควรใช้ secure gateway + OIDC/IAM; อย่าเปิด doPost แบบ anonymous
รายละเอียด arguments:
| Operation | Payload | Role |
|---|---|---|
| auth.profile | {} | ทั้งหมด |
| scholarship.search | query?, mode? all/code/name, offset?, archived? | ทั้งหมด; archived = ADMIN+ |
| scholarship.get | id | ทั้งหมด; VIEWER ไม่ได้ notes/attachments |
| scholarship.create | code, name, address?, subdistrict?, district?, province?, postalCode?, phone?, email?, website? | OFFICER+ |
| scholarship.update | create fields + id, version | OFFICER+ |
| scholarship.archive / restore | id, version | ADMIN+ |
| detail.save | id, version (0 เมื่อยังไม่มี), notes | OFFICER+ |
| attachment.add | id, title, kind LINK/PDF, url หรือ base64 | OFFICER+ |
| attachment.remove | id, attachmentId | OFFICER+ |
| attachment.download | id, attachmentId | OFFICER+ |
| print.envelope | id | OFFICER+ |
| audit.list | offset? | ADMIN+ |
| users.list | {} | SUPER_ADMIN |
| users.save | email, role, status ACTIVE/DISABLED | SUPER_ADMIN |

Roles = VIEWER, OFFICER, ADMIN, SUPER_ADMIN. ทุก role มีสิทธิ์เท่ากันต่อทุนที่ ACTIVE ตาม operation ไม่มีการแบ่งสิทธิ์รายคณะหรือผู้รับผิดชอบทุน หากต้องการต้องเพิ่ม ACL แยกรายรายการก่อนเปิดใช้งาน
Version = integer ใช้ป้องกันเขียนทับข้อมูลเก่าจากเบราว์เซอร์; ห้ามแก้ไขชีตด้วยมือ ระบบอาศัย lock ใน deployment เดียว
การแก้ไขเอกสารใช้การนำออกและเพิ่มใหม่; ไฟล์ที่นำออกเก็บไว้เพื่อ reconciliation/retention ตามนโยบาย ไม่สามารถดาวน์โหลดผ่านแอป

## Google Sheets
| Sheet | Columns (ตามลำดับ) |
|---|---|
| SCHOLARSHIPS | id,code,name,ciphertext,status,version,createdAt,createdBy,updatedAt,updatedBy |
| SCHOLARSHIP_DETAILS | scholarshipId,ciphertext,version,updatedAt,updatedBy |
| ATTACHMENTS | id,scholarshipId,ciphertext,kind,status,createdAt,createdBy |
| USERS | email,role,status |
| AUDIT_LOGS | time,requestId,actor,operation,target,outcome |
| PRINT_LOGS | time,requestId,actor,scholarshipId |

ทุกเซลล์ข้อมูลขึ้นต้นด้วย v: ป้องกัน formula injection, เลขศูนย์หน้า และ auto-format; หัวตารางไม่มี prefix
ข้อมูล address, subdistrict, district, province, postalCode, phone, email, website เก็บใน SCHOLARSHIPS.ciphertext
notes เก็บใน SCHOLARSHIP_DETAILS.ciphertext
title, url หรือ fileId, scholarshipId และ kind เก็บใน ATTACHMENTS.ciphertext พร้อมข้อมูลอ้างอิงขั้นต่ำภายนอกเพื่อควบคุมสิทธิ์
code/name, accounts, UUID, status, versions, timestamps และ audit actor/target ไม่เข้ารหัสระดับแอป เพื่อค้นหาและกำหนดสิทธิ์/ตรวจสอบ
ชื่อไฟล์จริงใน Drive เป็น UUID.pdf ไม่ใช่ชื่อประกาศ
กำหนด ROLE ด้วย backend constants; SETTINGS ด้วย Script Properties จึงไม่สร้าง ROLES/SETTINGS Sheet ที่เปิดให้แก้ค่า policy โดยตรง

## รหัสผลลัพธ์
DENIED, SESSION, RATE, VALIDATION, DUPLICATE, NOT_FOUND, LIMIT, CONFLICT, CRYPTO, DRIVE, CONFIG, INTEGRITY, BUSY, INTERNAL
คำขออาจ commit ไปแล้วหากเครือข่ายขาดหรือ audit post-write ไม่สำเร็จ: ตรวจข้อมูลและ requestId ก่อนลองซ้ำ ไม่มี end-to-end idempotency key
