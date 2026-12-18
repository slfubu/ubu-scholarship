# ความปลอดภัย: threat model, การควบคุม และขอบเขต
## หลักการ
ระบบภายในองค์กร, deny-by-default; Google Workspace เป็น Identity Provider; owner เป็น execution identity ของ server ไม่ใช่ identity ของผู้เข้าระบบ
ทุก API ตรวจ active user, domain แบบตรงตัว, execution identity, USERS, role และสถานะ; ไม่เชื่อ email/role ใน payload
หาก active email ว่างจะปฏิเสธ (ข้อจำกัดที่ Google ระบุไว้สำหรับบางบริบท); ห้ามใช้ effective email แทน
MFA และการปิดบัญชี Google Workspace เป็นการตั้งค่าที่ผู้ดูแล Google ต้องเปิดจริง ระบบไม่สามารถตรวจ MFA claim เอง
แอปไม่เก็บ password / refresh token / API key / KMS key material

## มาตรการที่มีใน Source Code
| ภัย | มาตรการ | ขอบเขต |
|---|---|---|
| Unauthorized access | Domain-only deployment + exact domain + allowlist + RBAC ทุก API | ต้องตั้งค่า deployment ถูกต้อง |
| IDOR | ตรวจทุน ACTIVE, ผูก attachment กับ parent, ไม่เปิด fileId | ทุก role ที่มี operation เข้าถึงได้ทุกทุน ACTIVE |
| CSRF | Google RPC transport + token ต่อบัญชี 30 นาทีใน ScriptCache | token เป็น defense in depth, cache อาจหมดก่อน; ไม่ใช่ OAuth token, ไม่ได้ป้องกัน replay ทั้งหมด |
| XSS | DOM textContent/createElement; URL HTTPS; ไม่ใช้ innerHTML กับข้อมูล | ลิงก์ภายนอกยังอาจเป็น phishing |
| Formula injection | v: prefix ทุกเซลล์ | ห้าม strip prefix แล้ว export CSV โดยไม่ sanitize |
| Concurrent write | ScriptLock ทุก RPC + optimistic version ของทุนและรายละเอียด + attachment count ภายใต้ lock | ไม่มี distributed lock ข้ามสคริปต์ |
| API abuse | Cache-based 60 read/20 write ต่อนาทีต่อบัญชี ภายใต้ lock | best effort: cache อาจ eviction; ไม่ใช่ WAF/DoS protection |
| File abuse | PDF header, base64, size 3 MiB, 10 slots, server file lookup; restricted Drive | **ไม่ใช่ malware scan**; PDF อาจมี active content; ต้องเปิด Drive/endpoint scanning |
| Data leakage | ตรวจ restricted owner-only Sheet ทุก RPC ที่ผ่าน allowlist; private folder/file เมื่อใช้งาน, no public URLs; viewer ไม่มี internal notes/files | ต้องตรวจ inherited/group permissions ใน Admin console; ผู้มีสิทธิ์อ่าน/พิมพ์ยังคัดลอกได้ |
| Secrets | KMS REST ผ่าน owner OAuth server only, no secret in repo; private repo/PR | script editors และ deploy owner เป็น privileged; จำกัดจำนวน |
| Encryption | HTTPS และ KMS symmetric authenticated encryption + AAD ผูก instance/entity/id/version | metadata บางส่วน plaintext; Drive PDF ไม่เข้ารหัสระดับแอป |
| Audit | START/SUCCESS/FAILED หลังผ่าน auth/token/role/rate; request ID + actor + target; print requests แยก | ไม่ใช่ immutable/WORM, ไม่ยืนยันพิมพ์สำเร็จ, ไม่บันทึก anonymous/denied/rate-limited ทุกเหตุการณ์ |
| Supply chain | CI pins actions by SHA, read-only permission, no npm dependency and no tokens in workflows | ต้องตรวจสอบ clasp และ action updates ตามนโยบาย |
| Availability | bounded page size, input/size limits, error fail closed | sheet scans และ synchronous KMS calls จำกัด throughput |

## การเข้ารหัสข้อมูล
- application layer encryption บังคับ (ไม่มี plaintext fallback) ใช้ Google Cloud KMS symmetric SOFTWARE key, ENCRYPT_DECRYPT; ไม่สร้าง AES implementation เอง
- AES/GCM implementation อยู่ใน KMS; Node tests ใช้ AES-256-GCM จำลองเพื่อทดสอบ interface/AAD เท่านั้น ไม่ใช่หลักฐานว่า Cloud KMS จริงทำงานแล้ว
- plaintext JSON เป็น UTF-8 base64 สำหรับส่ง KMS API; ciphertext ใน Sheet ไม่ใช่การใช้ base64 เป็นการเข้ารหัส
- AAD = JSON [INSTANCE_ID, entity type, entity id, version] ป้องกัน swap ciphertext ข้าม entity/instance/version; ไม่ป้องกันการ rollback แถวทั้งหมดหรือผู้มีสิทธิ์แก้ backend
- code/name, status, role, ids, timestamps และ audit log เป็น plaintext (v: prefix ไม่ใช่ encryption) จงอย่าใส่ข้อมูลส่วนบุคคลในชื่อทุน/รหัสทุน
- PDF bytes ถูกเก็บใน Drive ที่มีการเข้ารหัสของ Google, ไม่ถูกเข้ารหัสด้วย KMS application layer; fileId และ title เข้ารหัสใน Sheets; ถ้าต้องการ customer-controlled encryption ของไฟล์ ให้ใช้ระบบ object storage/CMEK ที่รองรับก่อนใช้งานจริง
- ระบบไม่ได้ตรวจ CRC32C ของ KMS REST response; network protection อาศัย TLS และ KMS AEAD; การปรับปรุงระดับ production ควรพิจารณา integrity checksum ตามคู่มือ KMS
- ห้าม disable/destroy key version เดิมจนตรวจว่าข้อมูลและ backup ไม่ต้องใช้ ถ้า key/instance ID สูญหาย ciphertext ไม่สามารถกู้ด้วยระบบนี้

## ปฏิบัติการป้องกันข้อมูลรั่วไหล
- ขออนุมัติผู้ดูแล Google Workspace ให้เปิด MFA, block external sharing, Drive DLP / endpoint policy ตาม license, restricted access และแจ้งเตือนการเปลี่ยน sharing
- ตรวจว่าทั้ง Sheet และ Folder อยู่ My Drive ส่วนตัวระดับบนสุด, ไม่แชร์กับกลุ่ม, ไม่มี external collaborator, ไม่มี shortcut ที่แชร์; ตรวจ ACL หลัง deploy และเป็นประจำ
- เจ้าหน้าที่ใช้ role ต่ำสุด; ทวนรายชื่อสิทธิ์ทุกเดือนและ disable ทันทีที่พ้นหน้าที่
- PDF malware-scanning และตรวจความน่าเชื่อถือของ external links เป็นข้อกำหนดปฏิบัติการก่อนใช้งานจริง; อย่าอัปโหลดไฟล์ผู้ไม่ทราบที่มา
- ห้ามส่ง ciphertext, log, Key config, URL ที่มี credentials หรือ screenshots ที่มีข้อมูลจริงให้เครื่องมือภายนอกโดยไม่อนุมัติ
- เก็บ log KMS/Workspace/Apps Script ในพื้นที่ที่ได้รับการคุ้มครอง หากต้องการ immutable audit ให้ส่งไปยัง Cloud Logging sink/SIEM ที่แยกสิทธิ์และกำหนด retention (ไม่ได้ติดตั้งใน ZIP)
- ไม่สามารถรับประกันป้องกัน screenshot, พิมพ์ หรือคัดลอกโดยผู้ใช้ที่มีสิทธิ์ได้
- ให้ฝ่าย IT/คุ้มครองข้อมูลกำหนดข้อมูลที่อนุญาต ระยะเวลาเก็บ และแผนตอบสนองเหตุการณ์ ไม่บันทึกข้อมูลนักศึกษารายบุคคลในระบบข้อมูลหน่วยงานทุนนี้โดยไม่ขยายมาตรการ

## สำรอง กู้คืน และการจัดการไฟล์ที่นำออก
1. กำหนดรอบ backup ตาม RPO/RTO: owner สำรอง Google Sheet และ PDF folder ในพื้นที่ restricted ที่ควบคุมโดยองค์กร ห้ามแชร์ public และอย่าเก็บ plaintext export
2. สำรอง ciphertext/schema/audit/instance ID และ KMS resource/versions ในทะเบียนที่ควบคุมสิทธิ์ ไม่ export encryption key
3. ทำ backup ขณะหยุดรับคำขอเขียนเพื่อความสอดคล้องของ Sheet/Drive; เก็บ manifest ของไฟล์ UUID และ file ID; **สำเนา Drive เปลี่ยน ID** จึงไม่ใช่ restore ที่ใช้งานได้ทันที
4. กู้คืนใน Staging ที่แยกและ restricted: หากใช้ ciphertext เดิม ต้องมี KMS key เดิมและ INSTANCE_ID เดิมอย่างถูกต้อง รวมถึง fileId เดิมที่ยังอยู่ หรือ migration metadata แบบถอด/เข้ารหัสใหม่อย่างได้รับอนุญาต; อย่าชี้ staging ไป production storage
5. การนำเอกสารออกใช้ soft archive; ตัวไฟล์อยู่ใน Drive เนื่องจาก retention/reconciliation ต้องกำหนดการลบถาวรโดยผู้ดูแลตามนโยบายและตรวจ backup ก่อนลบ ไม่ลบไฟล์จากการเดา ID
6. หาก upload ล้มเหลวหลังสร้างไฟล์ อาจเกิด orphan UUID.pdf ในโฟลเดอร์ส่วนตัว; reconcile เทียบ refs (โดย utility ภายในที่ผู้ดูแลเขียน/ตรวจสอบ) ก่อนลบ
7. ทดสอบกู้คืนและบันทึกผลเป็นระยะ ไม่มี automated backup/restore หรือ orphan cleanup ในรุ่นนี้

## กรณีเหตุผิดปกติ
ปิด deployment หรือ disable affected accounts/owner credential, ประสาน IT, รักษาหลักฐาน audit/Drive/KMS logs, ตรวจ sharing และ revoke session/refresh tokens ตามนโยบาย, ตรวจสอบขอบเขตผลกระทบก่อนเปิดกลับ
อย่าลบ KMS key เพื่อแก้เหตุฉุกเฉินโดยไม่มีแผนกู้ข้อมูล; หากจำเป็นให้ใช้ break-glass process ขององค์กร
ตรวจ incident ตามกฎหมายและระเบียบของหน่วยงานโดยผู้รับผิดชอบข้อมูล

## Production gates
ไม่รับรองว่าปลอดภัยสูงสุดหรือผ่าน penetration test; ต้องผ่านการทดสอบบัญชี Workspace จริง, IAM, ACL, OAuth, KMS, การอัปโหลด/ดาวน์โหลด, อุปกรณ์พิมพ์, quota/load, backup restore และ security review อิสระก่อนเปิดจริง
GAS/Sheets เหมาะกับงานภายในขนาดเล็ก/ปานกลาง หากต้องการ WAF, immutable log, transaction, high availability, per-record ACL หรือ API ภายนอก ให้ย้าย backend ไป Cloud Run + API Gateway + database ที่เหมาะสม
