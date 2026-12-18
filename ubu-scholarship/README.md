# UBU Scholarship Database Management System
ระบบฐานข้อมูลทุนการศึกษา มหาวิทยาลัยอุบลราชธานี — รุ่น 1.0.0

เว็บแอปภายใน Google Workspace สำหรับเจ้าหน้าที่ ใช้ Google Sheets + Google Drive + Apps Script (GAS) + Google Cloud KMS และ GitHub Private Repository เป็นแหล่ง Source Code

**สถานะ:** ชุดซอร์สโค้ดพร้อมตั้งค่าและทดสอบใน Staging ไม่ใช่ระบบที่ติดตั้งแล้ว ห้ามเปิด Production ก่อนผ่านรายการตรวจรับในคู่มือ

## เริ่มต้น (Windows / macOS / Linux)
1. แตก ZIP และเปิดโฟลเดอร์นี้ใน VS Code
2. ติดตั้ง Node.js 22 ขึ้นไปและ Git
3. รัน `npm run check` (ไม่มี npm dependencies ที่ต้องติดตั้ง)
4. ทำตาม [คู่มือติดตั้งภาษาไทย](docs/DEPLOYMENT-TH.md) ตั้งค่า Google Workspace, Google Sheets, Drive, Cloud KMS และ Clasp
5. ใช้ URL `/exec` ที่ได้จากการ Deploy GAS โดยตรง ไม่ใช่ GitHub Pages หรือ URL หน้าต่าง Apps Script editor

## ฟังก์ชัน
- ค้นหารหัสทุนหรือชื่อทุนและแบ่งหน้า (25 รายการ)
- เพิ่ม/แก้ไขข้อมูลที่อยู่และช่องทางติดต่อ ตรวจสอบรหัสซ้ำและเวอร์ชัน
- ยกเลิกทุนและกู้คืนโดยผู้ดูแล
- จ่าหน้าซอง DL/C5/C4/A4 พร้อมบันทึกคำขอพิมพ์
- บันทึกรายละเอียดภายใน (ข้อความ 3,500 ตัวอักษร)
- แนบลิงก์ HTTPS หรือ PDF สูงสุด 10 รายการที่ยังใช้งาน ต่อทุน; PDF ไม่เกิน 3 MiB
- Google Workspace SSO, RBAC 4 ระดับ, เปิด/ปิดบัญชี, API แบบ RPC
- KMS เข้ารหัสข้อมูลส่วนที่กำหนด, Audit log และ Print log

## โครงสร้างโครงการ
```
src/
  backend/          ไฟล์ .gs แยก Config/Auth/Crypto/Repository/Services/API/Setup
  frontend/         Index, Styles, Templates, App (HTML/CSS/JS)
  appsscript.json   V8, timezone, scopes, execute-as-owner, domain-only
scripts/build.mjs   Flatten ไฟล์สำหรับ clasp
tests/              Node.js tests และจำลองบริการ Google
.github/            CI และ Dependabot
docs/               คู่มือติดตั้ง/API/ความปลอดภัย/ตรวจรับ
```
`dist/` สร้างจาก `npm run build` ไม่ต้อง commit; แก้ต้นฉบับที่ src/ เท่านั้น

## เอกสาร
- [ติดตั้งและอัปเดต](docs/DEPLOYMENT-TH.md)
- [API และฐานข้อมูล](docs/API-TH.md)
- [Security model / ข้อจำกัด / ปฏิบัติการ](docs/SECURITY-TH.md)
- [ตรวจรับ Staging](docs/ACCEPTANCE-TH.md)

**สำคัญ:** ไม่มีข้อมูลจริง, OAuth token, key encryption, หรือไฟล์บัญชี Google ใน ZIP รหัสทุน/ชื่อทุนเป็นดัชนีค้นหาไม่เข้ารหัสระดับแอป ข้อมูลที่อยู่/ติดต่อ/หมายเหตุ และ metadata ของเอกสารเข้ารหัส KMS; ไฟล์ PDF ใช้การเข้ารหัสของ Google Drive ไม่ใช่ KMS ของแอป
