# HANDOFF (4 ธ.ค. 2569)
Branch `feature/ticket-intake` · commit ล่าสุด `06094d0` · แผน: `docs/plans/day1-ticket-intake.md`

## ทำเสร็จวันนี้
- เพิ่ม `AGENTS.md` และ `CLAUDE.md` (`b39ef8f`)
- API: รับแจ้งเหตุผูกสัญญา MA, ค้นหา/กรอง, เรียงตาม SLA, แก้การออกเลข Ticket, Migration `0002` (`06094d0`)
- UI คิวงาน: แถบค้นหา, แท็บ, ตัวกรอง, ตาราง, SLA Fuse, Dialog รับแจ้งเหตุ, Toast (`06094d0`)
- แก้ต่อ (ยังไม่ commit): ข้อความ Error เมื่อติดต่อ API ไม่ได้, ระยะห่างใต้หัวข้อ, แท็กชื่อลูกค้าในตาราง
- ตรวจล่าสุดรวมงานที่ยังไม่ commit: เทสต์ผ่าน 61/61, `typecheck` และ `lint` ผ่าน

## ไฟล์สำคัญ
- `apps/api/src/modules/tickets/`: `ticket-service.ts`, `ticket-schema.ts`, `ticket-sort.ts`, `tickets.test.ts`
- `apps/api/drizzle/0002_ticket_channel.sql`
- `apps/web/src/pages/TicketListPage.tsx`, `apps/web/src/lib/api.ts`
- `apps/web/src/components/`: `NewTicketDialog.tsx`, `TicketTable.tsx`

## ยังค้าง
- ตรวจและ commit 4 ไฟล์ใน `apps/web` (`NewTicketDialog`, `TicketTable`, `api.ts`, `TicketListPage`)
- `format:check` ไม่ผ่าน 4 ไฟล์: `AGENTS.md`, `CLAUDE.md`, ไฟล์แผน, `.vscode/settings.json`
- ยืนยันการตรวจ UI: เทียบ `.screenshots/tickets.png` กับ Mockup, ภาพ Dialog, รายการตรวจด้วยมือในแผน (ไม่พบบันทึกผล)
- Pull Request (แนบภาพหน้าจอ); branch ยังไม่ได้ตั้ง upstream
- นอกขอบเขต Day 1: ส่งช่างและหน้ารายละเอียด (Day 2), SLA Engine และหน้า SLA วันนี้ (Day 3)

## ข้อควรระวังพรุ่งนี้
- SLA ยังใช้ `legacy/sla.ts`: Standard/Basic นับเวลานาฬิกา ลำดับคิวอาจคลาด ห้ามเพิ่มโค้ดใน `legacy/`
- `apps/web` ไม่มีเทสต์อัตโนมัติ ต้องตรวจในเบราว์เซอร์
- `npm run db:reset` ลบข้อมูลในฐานพัฒนา
- ห้ามแก้ Migration เดิม (รวม `0002`), ห้ามแตะ `.env`, ห้ามติดตั้ง Package โดยไม่ถาม
- `.vscode/settings.json` ติดไปใน `06094d0` ควรตัดสินใจว่าจะเก็บไว้หรือไม่
