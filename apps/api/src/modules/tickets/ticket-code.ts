import { sql } from 'drizzle-orm'

/**
 * เลข Ticket ถัดไป เช่น ND-2044 → ND-2045 (ยังไม่มี Ticket ได้ ND-1)
 * ใช้เป็นค่าของคอลัมน์ code ในคำสั่ง insert โดยตรง การหาเลขล่าสุดและการบันทึกจึงเกิดในคำสั่งเดียว
 * ไม่ออกเลขซ้ำเมื่อสร้างพร้อมกัน และเทียบเลขเป็นตัวเลข (ND-10 มาหลัง ND-9)
 */
export const nextTicketCodeSql = sql<string>`'ND-' || (select coalesce(max(cast(substr(code, 4) as integer)), 0) + 1 from tickets)`
