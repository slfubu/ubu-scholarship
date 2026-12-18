# แผนตรวจรับก่อน Production
## สิ่งที่ตรวจในสภาพแวดล้อมสร้าง Source
รัน npm run check ด้วย Node.js (test runner + build) ใช้บริการจำลองในหน่วยความจำและ local Node crypto ไม่ใช้บัญชี/ข้อมูลจริง
- สร้าง schema, CRUD, ค้นหา, version conflict, soft archive/restore, print/audit logs
- ปฏิเสธอีเมลว่าง/โดเมนไม่ตรง/บัญชีไม่รู้จัก/execution identity ผิด
- Role matrix, token ผิดบัญชี, revoke บัญชี, viewer notes ปิด
- PDF/link, attachment count 10, IDOR, download, soft remove
- Validate email/postcode/HTTPS, formula injection, unknown/prototype op, KMS fail-closed
- Ciphertext swap ถูกปฏิเสธโดย AAD, rate limits
- Manifest/access, public RPC surface, JS syntax และไม่มี innerHTML assignment
- Build flatten backend/frontend และ manifest
ผลทดสอบจริงดู TEST-RESULTS.txt ใน ZIP

## รายการที่เจ้าของระบบต้องตรวจจริง
- [ ] เปิด /exec ด้วย owner, officer, viewer, admin และ super admin ใน browser profile แยก
- [ ] ผู้ใช้ personal Gmail / external domain / account disabled / Google active identity ว่างเข้าไม่ได้
- [ ] Staff ไม่มีทางเปิด Sheet หรือ Drive folder โดยตรง; ตรวจ inherited/group permissions
- [ ] เปลี่ยน General access ของไฟล์ทดสอบแล้วระบบปฏิเสธ; คืน restricted ทันที
- [ ] ตรวจ RBAC ด้วย RPC โดยตรงใน staging ไม่ใช่ตรวจแค่ปุ่มที่ซ่อน
- [ ] เพิ่มรหัสทุนซ้ำและทดสอบสองแท็บเขียน version เดียวกัน
- [ ] ทดสอบตัวอักษรไทย, เลขไปรษณีย์ leading zero, XSS strings และ spreadsheet formula strings
- [ ] บันทึกข้อมูลที่อยู่/รายละเอียด/เอกสาร แล้วตรวจ ciphertext และ KMS audit logs
- [ ] ทดสอบ KMS IAM ถูกถอนใน staging: ห้ามบันทึก plaintext หรือ bypass
- [ ] แนบลิงก์/PDF, ไฟล์ผิดชนิด, ไฟล์ใหญ่เกิน และช่องที่ 11; ทดสอบ download ใน Chrome/Edge
- [ ] ตรวจชื่อ PDF และ Drive private ACL; malware scan ตามนโยบาย
- [ ] ตั้ง SENDER_ADDRESS ที่ถูกต้อง เลือกซอง DL, C5, C4, A4 ตรวจ print preview, ปรับขนาดและตำแหน่งด้วยซองจริง; ตรวจที่อยู่ยาว
- [ ] ตรวจ log สำหรับ user change, print request, การเขียนสำเร็จ/ล้มเหลว; log ไม่เก็บ notes/body/file bytes
- [ ] ทดสอบปริมาณข้อมูลจำลองตามจำนวนทุน/ผู้ใช้จริงและ Apps Script/KMS quotas
- [ ] สำรองข้อมูลและทดลองกู้คืนตาม SECURITY-TH.md
- [ ] ตรวจ dependency/action security, secret scanning และ ruleset ของ GitHub repo
- [ ] ผ่าน security/privacy review ของหน่วยงานก่อน Production

ข้อสังเกต: window.print() เปิด dialog ของเบราว์เซอร์โดยอัตโนมัติจากปุ่ม ไม่ใช่ silent printing; log เป็นคำขอสร้างข้อมูลพิมพ์ ไม่ยืนยันว่ากระดาษออกจากเครื่อง
