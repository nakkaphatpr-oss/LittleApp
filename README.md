# LittleApp v3.15 — Google Sheets

อ่านและบันทึกข้อมูลผ่าน Google Sheets แทน Supabase และ IndexedDB เปิดอ่านสาธารณะโดยไม่ต้อง Login เจ้าของใช้กุญแจบันทึกซึ่งเก็บในหน่วยความจำของแท็บเท่านั้น

**สถานะ: โค้ดพร้อมตั้งค่า แต่ยังไม่ย้ายข้อมูลจริง** ต้อง Deploy Apps Script, ตั้ง Environment Variables บน Vercel และนำเข้าพร้อมตรวจสอบข้อมูลก่อนถือว่าสำเร็จ

ทำตาม [GOOGLE-SHEETS-SETUP.md](GOOGLE-SHEETS-SETUP.md) ใช้โฟลเดอร์นี้เป็น root ของ GitHub/Vercel ไม่ใช่เฉพาะ dist เพราะต้องมี api/journal.js ด้วย

เอกสาร SUPABASE-SETUP และ UPDATE รุ่นเก่าเก็บเพื่ออ้างอิงประวัติ ไม่ใช้ติดตั้งรุ่นนี้ ไม่ลบข้อมูลต้นฉบับบน Supabase อัตโนมัติ
