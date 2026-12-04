const TIME_ZONE = 'Asia/Bangkok'

const isoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})

const thaiDate = new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric'
})

/** วันที่ตามเวลาประเทศไทยในรูปแบบ YYYY-MM-DD */
export const toBangkokDate = (instant: Date) => isoDate.format(instant)

/** แปลงวันที่ YYYY-MM-DD เป็นข้อความแบบพุทธศักราช เช่น 30 ก.ย. 2569 */
export const formatThaiDate = (date: string) => thaiDate.format(new Date(`${date}T00:00:00Z`))
