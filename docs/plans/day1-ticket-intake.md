# แผนพัฒนา "รับแจ้งเหตุและค้นหา Ticket" (AC-1 ถึง AC-6)

## Context
ตอนนี้ NovaDesk มีแค่คิวงานแบบอ่านอย่างเดียว ยังรับแจ้งเหตุผ่าน API ไม่ได้ และค้นหาหรือกรองไม่ได้ `createTicket` ยังไม่ตรวจสัญญา และ `nextTicketCode` เรียงเลขแบบข้อความจนออกเลขซ้ำได้ งานแบ่งเป็น 2 ขั้น: API ให้เทสต์ผ่านก่อน แล้วจึงทำ UI

## ข้อตัดสินใจ
**คุณยืนยันแล้ว**
- `channel`: `phone`, `email`, `line`, `portal` บังคับส่ง แถวเก่าได้ค่า default `phone`
- ฟอร์มรับแจ้งเหตุเป็น Dialog: ลูกค้า, สัญญา, เรื่อง, ระดับ, ช่องทาง, ต้องไปหน้างาน
- ตัวกรอง "สัญญา" คือระดับสัญญา (`tier`)
- ทำแท็บกรองพร้อมจำนวนเพิ่ม

**ข้อสมมติของผม (แก้ได้ก่อนอนุมัติ)**
- สัญญาไม่มีอยู่จริง ผิดลูกค้า หมดอายุ หรือยังไม่เริ่ม ตอบ 422 ทั้งหมด
- `GET /api/tickets` ไม่ระบุ `status` คืนเฉพาะที่ยังไม่ปิด; `status=resolved` คืนที่ปิดแล้ว
- จำนวนบนแท็บและหัวข้อหน้านับจากผลหลังค้นหาและกรองแล้ว

## ข้อจำกัด
ไม่ติดตั้ง Package ใหม่ ไม่แก้ไฟล์ใน `apps/api/src/legacy/` (เรียกใช้ `toTicketRow` และ `calcSla` ได้) ไม่แก้ Migration เดิม ไม่แตะ `.env`

---

# ขั้นที่ 1: API (AC-1 ถึง AC-4)

## ไฟล์ที่จะแก้
| ไฟล์ (`apps/api/src/`) | สิ่งที่ทำ |
| --- | --- |
| `db/schema.ts` | เพิ่ม `TICKET_CHANNELS`, `TicketChannel`, คอลัมน์ `channel` (`notNull().default('phone')`) |
| `lib/errors.ts` | เพิ่ม `unprocessable(code, message)` คืน `AppError` 422 |
| `modules/tickets/ticket-schema.ts` | เพิ่ม `channel` และ `listTicketsQuery` (`q` ตัดช่องว่าง ยาวไม่เกิน 200, `status`, `tier`, `customerId`; ค่าว่างถือว่าไม่ระบุ); ข้อความ Zod ภาษาไทยทุกฟิลด์รวมกรณีไม่ส่งมา |
| `modules/tickets/ticket-routes.ts` | เพิ่ม `POST /` ตอบ 201; JSON เสียตอบ 400 `INVALID_JSON`; `GET /` ตรวจ query ด้วย Zod |
| `modules/tickets/ticket-service.ts` | ตรวจสัญญาก่อนบันทึก; ออกเลขใน `insert`; บันทึก `channel`; ค้นหาและกรองใน SQL; เรียงด้วย `sortBySla` แทน `sortByCodeDesc` |
| `modules/tickets/ticket-code.ts` | แทน `nextTicketCode` ด้วย SQL expression `'ND-' \|\| (max(cast(substr(code,4) as integer)) + 1)` ใช้ในคำสั่ง `insert` เดียว แก้ทั้งเลขเรียงผิดและการสร้างพร้อมกัน |
| `modules/tickets/tickets.test.ts` | เทสต์ตามหัวข้อด้านล่าง; เปลี่ยนลำดับที่คาดหวังเป็นตาม SLA; เพิ่ม `channel` ในเทสต์เดิม; ย้ายเทสต์ `nextTicketCode` ไปทดสอบผ่าน `createTicket` |

## ไฟล์ที่จะสร้าง
- `apps/api/drizzle/0002_ticket_channel.sql` และ `meta/0002_snapshot.json` สร้างด้วย `npm run db:generate -w apps/api -- --name ticket_channel` (เครื่องมืออัปเดต `_journal.json` เอง) คาดว่า SQL มีแค่ `ALTER TABLE ... ADD channel`
- `modules/tickets/ticket-sort.ts`: เรียงตาม `sla.remainingMinutes` น้อยไปมาก, หยุดนับอยู่ท้าย, Ticket ที่ปิดแล้วเรียงเลขใหม่ไปเก่า
- `lib/thai-date.ts`: วันที่ปัจจุบันตามเวลาไทย (`YYYY-MM-DD`) และวันที่แบบ "30 ก.ย. 2569" ด้วย `Intl` (เขียนใหม่ ไม่ลอกจาก `legacy/`)

## กติกา AC-2 (ใช้ `isContractActive` จาก `contracts/contract-service.ts`)
| กรณี | `error.code` | ข้อความ |
| --- | --- | --- |
| ไม่พบสัญญา | `CONTRACT_NOT_FOUND` | บันทึกไม่ได้ ไม่พบสัญญาที่เลือก เลือกสัญญาใหม่อีกครั้ง |
| สัญญาของลูกค้าอื่น | `CONTRACT_CUSTOMER_MISMATCH` | บันทึกไม่ได้ สัญญา {เลข} ไม่ใช่ของลูกค้าที่เลือก เลือกสัญญาของลูกค้ารายนี้ |
| สิ้นสุดแล้ว | `CONTRACT_EXPIRED` | บันทึกไม่ได้ สัญญา {เลข} สิ้นสุดแล้วเมื่อ {วันที่} เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า |
| ยังไม่เริ่ม | `CONTRACT_NOT_STARTED` | บันทึกไม่ได้ สัญญา {เลข} จะเริ่มวันที่ {วันที่} เลือกสัญญาที่ใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า |
| `siteId` ของลูกค้าอื่น | `SITE_CUSTOMER_MISMATCH` | บันทึกไม่ได้ หน้างานไม่ใช่ของลูกค้าที่เลือก เลือกหน้างานใหม่ |

## เทสต์ (`app.request()` + SQLite in-memory)
**กรณีปกติ**
- POST ครบฟิลด์ ได้ 201, `code` = ND-2045, `status` = new, `reportedAt` = `TEST_NOW`, `channel` ตรง, มีเหตุการณ์ "รับแจ้งเหตุ"
- Ticket ที่สร้างแล้วปรากฏใน `GET /api/tickets`
- `q` ค้นเจอจากเลข Ticket, เรื่อง, ชื่อลูกค้า, เลขสัญญา
- กรอง `status`, `tier`, `customerId` ทีละตัวและรวมกับ `q`
- ลำดับจาก `seedBasic`: ND-2038, 2040, 2042, 2044, 2027

**กรณีขอบ**
- สัญญา: ไม่พบ, ผิดลูกค้า, `MA-2568-031` หมดอายุ (ตรวจข้อความเต็ม), ยังไม่เริ่ม: ได้ 422 และไม่มีแถวใหม่
- วันสุดท้ายของสัญญา 23:59 น. เวลาไทยรับได้; 00:00 น. วันถัดไปไม่รับ (ขณะที่ UTC ยังเป็นวันเดิม)
- ข้อมูล: ไม่ส่งฟิลด์บังคับ, `priority` = 0, 5, 2.5, `"2"`, `channel` นอกรายการ, `title` ว่างหรือ 201 ตัวอักษร: ได้ 400 ข้อความไทย
- JSON เสีย ได้ 400 `INVALID_JSON`
- `siteId` ของลูกค้าอื่น ได้ 422
- เลข Ticket: ฐานไม่มี Ticket ได้ ND-1; มี ND-9 และ ND-10 ได้ ND-11; ND-9999, ND-10000 ได้ ND-10001; สร้างพร้อมกัน 10 รายการได้เลขไม่ซ้ำ
- `q` ที่มี `%`, `_`, `'` ถูกค้นเป็นตัวอักษรธรรมดา; อักษรอังกฤษไม่สนตัวพิมพ์; ช่องว่างล้วนเท่ากับไม่ค้น; ไม่พบได้ `items: []`
- `status` หรือ `tier` ไม่ถูกต้อง ได้ 400; `status=resolved` ได้ ND-2001

## วิธีตรวจผล
1. `npm test -w apps/api` และ `npm run typecheck` ผ่านทั้งหมด
2. เปิด SQL ของ Migration ใหม่ตรวจ และ `git status` ยืนยันว่า `0000`, `0001`, `legacy/` ไม่ถูกแก้
3. `npm run db:reset` (**ลบข้อมูลในฐานพัฒนา**) แล้ว `npm run dev` ลองเรียก POST และ GET จริงที่ :3000

---

# ขั้นที่ 2: UI (AC-5, AC-6) เริ่มเมื่อขั้นที่ 1 ผ่าน

อ่าน `docs/design/mockups/01-ticket-list.html` และภาพ PNG ก่อนเขียน ใช้ Token เดิมและ `lucide-react`

## ไฟล์ที่จะแก้ (`apps/web/src/`)
| ไฟล์ | สิ่งที่ทำ |
| --- | --- |
| `lib/api.ts` | เพิ่ม `postJson`, type ของลูกค้า สัญญา ช่องทาง และ `sla.remainingMinutes` |
| `pages/TicketListPage.tsx` | ถือ state คำค้น ตัวกรอง แท็บ Dialog; ดึงข้อมูลใหม่แบบหน่วงสั้น ๆ และยกเลิกคำขอเก่า; หัวข้อหน้า, หน้าว่าง, Error |
| `components/AppLayout.tsx` | ย้าย padding ออกจาก `main` ให้แถบด้านบนเต็มความกว้าง |

`styles/novadesk.css` มี `.fuse` แล้ว คาดว่าไม่ต้องแก้ ใช้ `TierBadge`, `PriorityBars`, `StatusLabel` เดิม

## ไฟล์ที่จะสร้าง (`apps/web/src/`)
| ไฟล์ | หน้าที่ |
| --- | --- |
| `components/TicketTopBar.tsx` | ช่องค้นหาและปุ่ม "รับแจ้งเหตุ"; กด `/` เพื่อโฟกัส (รองรับแป้นไทยด้วย `event.code`) ไม่ทำงานขณะพิมพ์ในช่องอื่นหรือ Dialog เปิด |
| `components/TicketTabs.tsx` | 5 แท็บพร้อมจำนวน |
| `lib/ticket-tabs.ts` | เงื่อนไขแท็บ: ใกล้เกิน `sla.state=risk`, เกิน `breach`, หน้างาน `requiresOnsite`, รอลูกค้า `status=waiting_customer` |
| `components/TicketFilters.tsx` | `<select>` ลูกค้า (จาก `GET /api/customers`) และระดับสัญญา; ข้อความ "เรียงตาม" |
| `components/TicketTable.tsx` | ตาราง 7 คอลัมน์ ความกว้างตาม Mockup, เส้นสีซ้าย 3px เฉพาะ risk และ breach |
| `components/SlaFuse.tsx` | props `state`, `usedPercent`, `label`, `target` |
| `components/EngineerCell.tsx` | Avatar อักษรย่อ หรือวงเส้นประกับ "ยังไม่มีช่าง" |
| `components/NewTicketDialog.tsx` | `<dialog>` ของเบราว์เซอร์ |
| `components/Toast.tsx` | "รับแจ้งเหตุ ND-xxxx แล้ว" |

## พฤติกรรม Dialog
- ช่องสัญญาปิดไว้จนกว่าจะเลือกลูกค้า (`GET /api/contracts?customerId=`) เปลี่ยนลูกค้าแล้วล้างสัญญา ไม่เลือกให้อัตโนมัติ
- ลูกค้า สัญญา เรื่อง ระดับ ช่องทาง บังคับกรอก ไม่มีค่าเริ่มต้น
- รายการสัญญาแสดงเลข ระดับ และวันสิ้นสุด; เลือกสัญญาหมดอายุแล้วแสดงข้อความ 422 จาก API ใน Dialog โดยไม่ล้างข้อมูลที่กรอก
- ระหว่างบันทึกปิดปุ่มกันกดซ้ำ; สำเร็จแล้วปิด Dialog แสดง Toast และโหลดคิวใหม่; Esc หรือ "ยกเลิก" ปิดได้

## เทสต์
`apps/web` ไม่มีชุดเทสต์ และแผนนี้ไม่เพิ่มเครื่องมือ จึงตรวจด้วยมือในเบราว์เซอร์ (เทสต์อัตโนมัติครอบคลุมเฉพาะ API)

**กรณีปกติ:** ค้นหา 4 แบบ; กรองลูกค้าและระดับ; สลับแท็บและจำนวนตรงกับแถว; กด `/`; รับแจ้งเหตุสำเร็จแล้วแถวใหม่ขึ้นตามลำดับ SLA

**กรณีขอบ:** ยังไม่เลือกลูกค้าหรือสัญญาแล้วบันทึกไม่ได้; สัญญา `MA-2568-031`; เปลี่ยนลูกค้าหลังเลือกสัญญา; กด `/` ขณะพิมพ์ชื่อเรื่อง; ค้นไม่พบและแท็บว่าง (มีปุ่มล้างตัวกรอง); API ปิดอยู่; เรื่องยาว 200 ตัวอักษร; ใช้ฟอร์มด้วยคีย์บอร์ดอย่างเดียว

## วิธีตรวจผล
1. `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`
2. `npm run dev` แล้ว `npm run shot -- /tickets` เทียบ `.screenshots/tickets.png` กับ `docs/design/mockups/png/01-ticket-list.png` (ขนาด 1440x1000) และถ่ายภาพ Dialog เพิ่ม
3. ทำรายการตรวจด้วยมือข้างบน
4. สรุปไฟล์ที่แก้ จุดที่ต่างจาก Mockup และสิ่งที่ยังไม่ได้ทำ

---

# สิ่งที่อยู่นอกขอบเขต
- ตัวกรองทีมและช่าง, แบ่งหน้า, เมนูซ้ายและตัวเลข, ชื่อผู้ใช้มุมล่าง
- การส่งช่างและลิงก์ "ส่งช่าง", หน้ารายละเอียด Ticket (Day 2)
- SLA Engine, เวลาทำการ, วันหยุด, หน้า SLA วันนี้ (Day 3)
- ช่องหน้างานและรายละเอียดใน Dialog (API ยังรับ `siteId`, `description` แบบไม่บังคับ)
- Login และสิทธิ์ผู้ใช้
- การรวมบันทึก Ticket กับเหตุการณ์ใน Transaction เดียว
- Commit และ Pull Request (ทำเมื่อคุณสั่ง)

## ข้อจำกัดที่จะยังเหลือ
- คอลัมน์ SLA ใช้ `legacy/sla.ts` ตาม AC-6: Standard และ Basic นับเวลานาฬิกา ข้อความไม่มี "ทำการ" และลำดับคิวอาจคลาดตามไปด้วย ซึ่งยังไม่ครบตาม design.md ข้อ 9.5
- ข้อมูล Seed มีจำนวน Ticket น้อยกว่า Mockup ตัวเลขในภาพจึงไม่ตรงกัน
