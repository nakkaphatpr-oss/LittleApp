# ตั้งค่า Google Sheets ให้ LittleApp v3.15

ปลายทาง: Spreadsheet ID `1Q_-RurDQmXYWWK6PtG5BoA9oqUZiP6yevci8JOB5kgc`

เว็บไซต์: https://little-app-rho.vercel.app

## 1. สำรองข้อมูลจริงก่อนเปลี่ยนเว็บ

- ใช้ปุ่มสำรองข้อมูลในเว็บรุ่นเก่า ดาวน์โหลด LittleApp-backup-....json และเก็บไว้
- ถ้า Supabase paused และเปิดเว็บเพื่อสำรองไม่ได้ ให้ Restore project แล้วส่งออกค่าช่อง `payload` ของแถวข้อมูลของคุณจาก `public.littleapp_journals` เป็น JSON object (มี trades, holdings ฯลฯ) ไม่ใช่ CSV หรือ array ของแถวตาราง
- ถ้ามีหลายแถว/หลายบัญชี เก็บทุกแถวไว้ก่อน รุ่นนี้รับหนึ่งชุดข้อมูลร่วมกัน ต้องตรวจ ID ซ้ำและรายการที่ต่างกันก่อนรวม
- เว็บ v3.13 ใช้ Supabase; ปุ่มย้ายในเครื่องของรุ่นนี้อ่านเฉพาะ IndexedDB จาก v3.14 บนโดเมนและ browser เดียวกัน

## 2. สร้าง Apps Script แบบ standalone

1. เข้า https://script.google.com/home/start ด้วยบัญชีเจ้าของชีต ตั้งชื่อ LittleApp Sheets Bridge
2. แทนเนื้อหา Code.gs ด้วยไฟล์ `google-sheets/INSTALL.gs` ทั้งหมด ไฟล์นี้รวม Model และ Code แล้ว **ไม่ต้องเพิ่ม Model.js หรือ Code.gs ซ้ำ**
3. Project Settings → Show appsscript.json manifest file แล้วแทนเนื้อหา appsscript.json ด้วยไฟล์ชื่อเดียวกันที่ให้มา เพื่อเปิด advanced Google Sheets service
4. สร้างค่าลับสุ่มสองค่าที่ต่างกัน ยาวอย่างน้อย 32 ตัวอักษร: bridge token และ owner key เก็บใน password manager ห้ามใส่ในชีต, GitHub หรือ dist
5. Project Settings → Script properties เพิ่ม `BRIDGE_TOKEN` = bridge token
6. Run ฟังก์ชัน `setup` และอนุญาตสิทธิ์ด้วยบัญชีเจ้าของ ขั้นตอนนี้สร้างเฉพาะโครงสร้าง ไม่สร้างธุรกรรม
7. Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone → Deploy แล้วคัดลอก URL ลงท้าย `/exec`

ใช้ standalone script ไม่ผูกกับชีตที่เปิดให้คนอื่นแก้ไข เพราะมี bridge token ใน Script properties

## 3. ตั้งสิทธิ์ชีต

Share → General access → Anyone with the link เป็น **Viewer** สาธารณะดูข้อมูลได้ แต่แก้ไขประวัติไม่ได้ เว็บเขียนผ่านเจ้าของสคริปต์ ไม่ต้องให้สาธารณะเป็น Editor

แท็บระบบที่สร้างไว้ถูกป้องกันให้เจ้าของแก้ไขได้ แต่การป้องกันแท็บไม่ใช่การเปลี่ยนสิทธิ์ทั้งไฟล์

## 4. ตั้ง Vercel และ Deploy

อัปโหลดเนื้อหาทั้งโฟลเดอร์ LittleApp-GitHub ไป repository: dist, api, vercel.json อยู่ระดับเดียวกัน ไม่ใช่เฉพาะ dist

Settings → Environment Variables เพิ่มใน Production (และ Preview หากจะทดสอบ):

| ชื่อ | ค่า |
|---|---|
| GOOGLE_SHEETS_WEB_APP_URL | URL /exec |
| GOOGLE_SHEETS_BRIDGE_TOKEN | bridge token ตรงกับ Script properties |
| LITTLEAPP_OWNER_KEY | owner key อีกค่าหนึ่ง ใช้ในปุ่มโหมดเจ้าของ |

Redeploy ไม่มี build/npm install; output directory คือ dist ตาม vercel.json ต้องมี Node API จึงบันทึกได้

## 5. ย้ายและตรวจข้อมูล

1. เปิดเว็บ ต้องเห็น “เชื่อมชีตแล้ว · ยังไม่มีข้อมูลที่ย้ายหรือบันทึก” ถ้าขึ้น SETUP_REQUIRED ให้แก้ข้อ 2–4 ก่อน
2. เปิด “โหมดเจ้าของ” กรอก owner key ไม่ใช่ bridge token
3. ถ้ามี IndexedDB ของ v3.14 กด “ย้ายข้อมูลเดิมในเครื่อง → Sheets” ใช้ได้เฉพาะชีต revision 0 และอ่านกลับเทียบ JSON ทุกฟิลด์ก่อนรายงานสำเร็จ
4. ข้อมูล Supabase ให้นำเข้าไฟล์สำรอง JSON ผ่านเมนูข้อมูล → นำเข้าข้อมูล การนำเข้าแทนชุดปัจจุบัน ต้องตรวจยอดก่อนยืนยัน
5. โหลดล่าสุดและส่งออก JSON เปรียบเทียบต้นฉบับ: accounts, trades, holdings, spotTransactions, plans, reviews รวมภาพ, cashFlows, equitySnapshots, spotQuotes, portfolioDefaults, financeAccounts, financeAdjustments, financeSettings และ entries/closes/charges ใน trades ต้องครบ การนำเข้าปกติอาจเพิ่มบัญชีเริ่มต้นและประวัติแก้ไขตามกลไกเดิม
6. เปิดอีกเบราว์เซอร์โดยไม่กรอกกุญแจ ต้องอ่านข้อมูลเดียวกันได้ บันทึกไม่ได้ ทดลองรายการจริงที่ต้องการบันทึกแล้วรีโหลดตรวจจากอีกเบราว์เซอร์
7. ตรวจ _Meta และ _Commits revision ตรงกัน และมีข้อมูลใน LA_* ก่อนถือว่าสำเร็จ อย่าลบ Supabase หรือสำรองต้นฉบับจนตรวจครบ

## โครงสร้างและข้อจำกัด

- _Payloads เก็บ JSON ทั้งชุด gzip/base64 แบ่งเซลล์ รวมข้อมูลซ้อน ภาพ และฟิลด์เพิ่มเติม
- _Commits เก็บ revision, เวลา UTC, checksum SHA-256 และตำแหน่งข้อมูลแต่ละรุ่น; _Meta ชี้รุ่นล่าสุด
- LA_* เป็นตารางอ่านง่ายจากข้อมูลล่าสุด ต้องแก้ผ่านเว็บเพื่อให้ยอดและต้นฉบับตรงกัน
- _Upload พักข้อมูลระหว่างส่ง; commit ใช้ batchUpdate เดียวอัปเดตต้นฉบับและตารางพร้อมกัน
- CAS revision ป้องกันแท็บเก่าทับข้อมูลใหม่ เมื่อขัดแย้งหรือยืนยันไม่ได้ ให้คัดลอกข้อความที่ยังไม่บันทึกแล้วโหลดล่าสุด
- ทุกการบันทึกเก็บ snapshot ทั้งชุด ประวัติที่ลบจากหน้าเว็บยังคงอยู่ใน snapshot เก่าและเป็นสาธารณะตามสิทธิ์ชีต
- ข้อมูลต่อ snapshot จำกัด 8 MB; ลดภาพแนบเมื่อจำเป็น หลายรุ่นทำให้ชีตใหญ่ขึ้น ต้องติดตามพื้นที่/โควตา รุ่นนี้ไม่ลบ revision เก่าอัตโนมัติ
- ใช้ภายในโควตาบัญชี Google/Vercel ไม่รับรองการใช้งานไม่จำกัด เมื่อ API ล้มเหลวจะไม่อ้างว่าบันทึกแล้ว และไม่บันทึกลงเครื่องแทนอย่างเงียบ ๆ
- กุญแจอยู่ในหน่วยความจำ รีโหลดแล้วใส่ใหม่ ผู้อ่านไม่ต้อง Login และส่งออก JSON ได้

## สถานะการทดสอบ

ผ่านการทดสอบแบบจำลอง Apps Script/Sheets API ร่วมกับ browser และ Node API: multipart gzip, ภาพใหญ่, ฟิลด์เพิ่มเติม, nested records, ปฏิเสธเขียนโดยไม่มีกุญแจ, reload, CAS conflict และ failure ไม่เปลี่ยน revision ก่อนหน้า

ยังต้องทดสอบ deployment จริงหลังได้ /exec, ตั้งค่าลับ และย้ายข้อมูลจริง การทดสอบจำลองไม่ยืนยันโควตาหรือสิทธิ์บัญชีจริง
