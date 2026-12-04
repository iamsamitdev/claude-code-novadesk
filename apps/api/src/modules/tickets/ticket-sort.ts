type Sortable = {
  code: string
  sla: { stage: string | null; state: string; remainingMinutes: number }
}

// กลุ่มตามลำดับแสดงผล: กำลังนับ SLA, หยุดนับ, ปิดแล้ว
const group = ({ sla }: Sortable) => (sla.stage === null ? 2 : sla.state === 'paused' ? 1 : 0)

const codeNumber = ({ code }: Sortable) => Number(code.slice(code.indexOf('-') + 1))

/**
 * เรียงคิวงานตาม design.md: เวลาที่เหลือของ SLA ขั้นถัดไปน้อยไปมาก Ticket ที่หยุดนับอยู่ท้าย
 * Ticket ที่ปิดแล้วไม่มีขั้นถัดไป จึงเรียงเลขใหม่ไปเก่า
 */
export const sortBySla = <T extends Sortable>(items: T[]) =>
  [...items].sort((a, b) => {
    const byGroup = group(a) - group(b)
    if (byGroup !== 0) return byGroup
    const byRemaining = group(a) === 2 ? 0 : a.sla.remainingMinutes - b.sla.remainingMinutes
    return byRemaining || codeNumber(b) - codeNumber(a)
  })
