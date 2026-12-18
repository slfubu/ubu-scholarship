# คู่มือติดตั้งภาษาไทย (สำหรับผู้ดูแล)
## 1. เตรียมบัญชีและสภาพแวดล้อม
- ต้องใช้ Google Workspace ของมหาวิทยาลัยที่ได้รับอนุมัติ และบัญชีผู้ดูแลระบบเฉพาะงานในโดเมนเดียวกับเจ้าหน้าที่ (เปิด MFA)
- ขออนุมัติฝ่าย IT/ผู้รับผิดชอบข้อมูลก่อนใช้งาน ตั้งค่า OAuth ภายในองค์กรตามนโยบาย Workspace
- แยก Development, Staging, Production ด้วย Script ID, Cloud project, Sheet, Folder, KMS key และ INSTANCE_ID คนละชุด ห้ามใช้ข้อมูลจริงบน test/staging
- เลือก Google Apps Script แบบ standalone ไม่ bind กับ Sheet; ป้องกันการให้สิทธิ์แก้ไขสคริปต์ผ่านการแชร์ Sheet

## 2. สร้างพื้นที่ข้อมูล
ใช้บัญชีเจ้าของระบบสร้าง Google Sheets เปล่าหนึ่งไฟล์ และสร้างโฟลเดอร์ Google Drive ใหม่ภายใต้ My Drive ระดับบนสุด (ไม่ใช่ Shared Drive หรือโฟลเดอร์ที่แชร์) ตั้ง General access เป็น Restricted ตรวจสอบไม่มีบุคคล/กลุ่มอื่นมีสิทธิ์โดยตรงหรือสืบทอด
- SHEET_ID = ส่วนหลัง /d/ ของ URL Sheets ก่อน /edit
- DRIVE_FOLDER_ID = ส่วนหลัง /folders/ ของ URL โฟลเดอร์
- ไม่ต้องสร้างชีตข้อมูลเอง setup_ จะสร้างหัวตารางให้
- อย่าแชร์ Sheet/Folder กับเจ้าหน้าที่ ให้ใช้งานผ่านเว็บเท่านั้น

## 3. ตั้ง Google Cloud KMS
1. สร้าง Standard Google Cloud Project สำหรับระบบ (ต้องมี billing, ตามนโยบายองค์กร)
2. เปิด Cloud Key Management Service API และตั้ง OAuth consent เป็น Internal หากองค์กรอนุญาต
3. ใน Cloud KMS สร้าง Key Ring และ symmetric CryptoKey purpose ENCRYPT_DECRYPT, protection level SOFTWARE; เลือก location ตามข้อกำหนดมหาวิทยาลัย
4. ให้บัญชี OWNER_EMAIL มี IAM role Cloud KMS CryptoKey Encrypter/Decrypter (roles/cloudkms.cryptoKeyEncrypterDecrypter) **ระดับ CryptoKey เท่านั้น** ไม่ให้ role Admin หากไม่จำเป็น แยกผู้ดูแลกุญแจจากผู้ deploy
5. คัดลอก resource name ของ CryptoKey เช่น projects/PROJECT/locations/LOCATION/keyRings/RING/cryptoKeys/KEY (ไม่ใส่ cryptoKeyVersions)
6. เปิด audit logging ตามนโยบาย ตั้งการหมุนกุญแจและห้ามลบ/disable เวอร์ชันเดิมจนกว่าข้อมูลและ backup ที่เกี่ยวข้องถูกจัดการครบ
7. ใน Apps Script Project Settings > Google Cloud Platform (GCP) Project เปลี่ยนเป็น Standard Project ที่เตรียมไว้ด้วย project number; ทบทวน consent / scopes

## 4. สร้าง Source Code Repository (Private)
สร้าง repo ว่างบน GitHub เลือก Private (ไม่สร้าง README ซ้ำ) เปิด Terminal ในโฟลเดอร์ที่แตก ZIP:
```bash
git init
git add .
git commit -m "Initial UBU Scholarship system"
git branch -M main
git remote add origin https://github.com/YOUR-ORG/ubu-scholarship-database.git
git push -u origin main
```
แทน YOUR-ORG ด้วยองค์กรจริง ใช้ credential manager / SSH ขององค์กร ไม่ฝัง PAT ใน URL เปิด branch protection / Rulesets, PR review, required CI, secret scanning (ตามแพ็กเกจ), Dependabot และ จำกัด collaborator
CI รัน tests/build ด้วย GitHub-hosted runner; **ไม่มี deploy อัตโนมัติหรือ OAuth refresh token ใน GitHub** เจ้าของ deploy จากเครื่องที่จัดการโดยมหาวิทยาลัยหลัง PR review เท่านั้น

## 5. ส่งโค้ดผ่าน Clasp (แนะนำ PowerShell บน Windows)
1. สร้าง Apps Script standalone จาก https://script.google.com/home/projects/create ตั้งชื่อ UBU Scholarship (Staging)
2. เปิด Apps Script API ที่ https://script.google.com/home/usersettings หาก Workspace อนุญาต
3. คัดลอก Script ID จาก Project Settings (ไม่ใช่ Deployment ID)
```powershell
npm install -g @google/clasp
clasp login
Copy-Item .clasp.json.example .clasp.json
```
แก้ .clasp.json ให้ scriptId เป็น Script ID จริง; rootDir เป็น dist
ห้าม commit .clasp.json / .clasprc.json หรือ OAuth token
```powershell
npm run check
clasp status
clasp push
```
ตรวจสอบว่า status แสดงเฉพาะไฟล์ใน dist และไม่ push ไฟล์ test/docs/config ตัวอย่าง
ถ้า clasp ถามเรื่อง OAuth scope หรือ overwrite manifest ให้ตรวจสอบว่า project ที่เลือกเป็น Staging จริงก่อนอนุมัติ
หาก npm แจ้งชื่อคำสั่งต่างจากคู่มือ ให้ใช้ clasp --help ตามเวอร์ชันที่ติดตั้ง
บน macOS/Linux ใช้ cp .clasp.json.example .clasp.json แทน Copy-Item

## 6. ตั้งค่า Script Properties
ใน Apps Script Editor > Project Settings > Script Properties เพิ่ม:
| Property | ค่า |
|---|---|
| SHEET_ID | ID ของ Sheet เปล่า |
| DRIVE_FOLDER_ID | ID โฟลเดอร์ส่วนตัว |
| ALLOWED_DOMAIN | โดเมนอีเมลเจ้าหน้าที่จริง เช่น example.edu (ไม่ใส่ @) |
| OWNER_EMAIL | อีเมลของบัญชี deploy ในโดเมนเดียวกัน |
| KMS_KEY | CryptoKey resource name จากข้อ 3 |
| INSTANCE_ID | รหัสเฉพาะระบบนี้ เช่น UUID ที่สร้างใหม่ (ห้ามใช้ซ้ำข้าม environment) |
| SENDER_ADDRESS | ชื่อหน่วยงานและที่อยู่ผู้ส่งที่ตรวจสอบแล้ว (ใส่ขึ้นบรรทัดใหม่ได้) |

ตัวอย่างเป็นค่าจำลอง ห้ามใช้แทนโดเมนหรือข้อมูลมหาวิทยาลัยจริง การระบุ SENDER_ADDRESS ไม่บังคับ แต่ต้องตั้งค่าก่อนพิมพ์ใช้งานจริง; default มีเพียงชื่อมหาวิทยาลัย/งานทุน
Script Properties เก็บตัวระบุและ config ไม่เก็บ key material; ผู้มีสิทธิ์แก้สคริปต์อ่านได้ จึงห้ามให้สิทธิ์ Editor กับเจ้าหน้าที่ทั่วไป
เลือกฟังก์ชัน setup_ ใน Apps Script Editor แล้ว Run ด้วยบัญชี OWNER_EMAIL ยืนยันสิทธิ์ Google ตามที่ร้องขอ
ระบบจะสร้าง 6 ชีต ตรวจสิทธิ์ Drive/Sheets ทดสอบ KMS เข้ารหัสและถอดรหัส และเพิ่ม owner เป็น SUPER_ADMIN เมื่อ USERS ยังว่าง
ถ้าตั้งค่าไม่ครบหรือ KMS ล้มเหลว อย่า deploy แก้ปัญหาก่อนแล้วรัน setup_ ซ้ำ ไม่ใช้ setup_ เพื่อ reset บัญชี

## 7. Deploy
Apps Script Editor > Deploy > New deployment > Web app
- Execute as: Me (OWNER_EMAIL)
- Who has access: ผู้ใช้ในโดเมน Workspace เดียวกันเท่านั้น
- ห้าม Anyone / Anonymous
- Deploy และคัดลอก Web app URL ลงท้าย /exec
- เปิด URL โดยล็อกอินบัญชีโดเมนที่ได้รับอนุญาต หาก Google ไม่คืน active email ระบบจะปฏิเสธอย่างตั้งใจ ห้ามเปลี่ยนเป็น effective email เพื่อให้ผ่าน เพราะจะให้ทุกคนใช้สิทธิ์ owner
- ให้ SUPER_ADMIN เพิ่มบัญชีเจ้าหน้าที่จากเมนูจัดการเจ้าหน้าที่ แล้วทดสอบบัญชีแต่ละ role แบบแยก Browser profile
- /dev สำหรับ script editor เท่านั้น ไม่ใช่ URL ใช้จริง

กรณีพบข้อความ “ไม่สามารถเปิดไฟล์ได้ในเวลานี้” ตรวจสอบว่า URL เป็น /exec ของ deployment ที่ยัง active, ลงชื่อด้วยบัญชีมหาวิทยาลัยที่ถูกต้อง, และค่านโยบาย domain ถูกอนุญาต; ลองเปิดตรงใน browser profile ของบัญชี อย่าเปิด sharing เป็น Public เพื่อแก้
หากผู้ใช้ต้องเข้า Google Account ส่วนตัว ให้หยุดและให้ฝ่าย IT ออกแบบ OIDC/backend ที่รองรับ ไม่ใช้สถาปัตยกรรมนี้นอกโดเมน

## 8. GitHub Pages
GitHub ใช้จัดการ source; GAS ให้บริการทั้งหน้าเว็บและ API ภายใน Workspace เนื่องจากการใช้ GitHub Pages เป็น frontend แยก origin เพิ่มปัญหา CORS, redirect, auth และการจัดการ token หากจำเป็นต้องใช้ Pages สามารถทำหน้า landing ที่มีลิงก์ไป /exec เท่านั้น ไม่วางฐานข้อมูลหรือ OAuth token บน Pages และไม่เปิด Pages เป็นทางผ่านที่ข้ามการตรวจสิทธิ์

## 9. อัปเดต / ย้อนเวอร์ชัน
Pull main ที่ผ่าน review; npm run check > clasp status > clasp push
ใน Apps Script Editor > Deploy > Manage deployments > Edit > เลือก New version > Deploy (ใช้ URL เดิม)
ทบทวน execute-as-owner และ domain-only ทุกครั้ง; เปิด Staging ทดสอบก่อนทำ Production
Rollback เลือก script version ก่อนหน้าที่ Manage deployments; ตรวจสอบ schema และ backup ก่อนย้อน
ห้ามใช้ clasp push --force กับ production โดยไม่ตรวจ diff และ backup
ปิด deployment ทันทีเมื่อเกิดเหตุข้อมูลรั่วหรือบัญชี owner ถูกยึด และประสานทีม IT ดู SECURITY-TH.md

## เอกสารอ้างอิง Google
- https://developers.google.com/apps-script/guides/clasp
- https://developers.google.com/apps-script/guides/web
- https://developers.google.com/apps-script/manifest/web-app-api-executable
- https://developers.google.com/apps-script/reference/base/session
- https://developers.google.com/apps-script/guides/html/communication
- https://cloud.google.com/kms/docs/reference/rest/v1/projects.locations.keyRings.cryptoKeys/encrypt
- https://cloud.google.com/kms/docs/reference/rest/v1/projects.locations.keyRings.cryptoKeys/decrypt
