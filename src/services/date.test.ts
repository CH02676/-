import { describe, it, expect } from 'vitest'
import { addDays, dateList, parseDateStr, toDateStr, todayStr, weekdayZh } from './date'

describe('date 工具', () => {
  it('addDays 跨月/跨年正确', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('dateList 含首尾且升序', () => {
    expect(dateList('2026-12-22', '2026-12-24')).toEqual(['2026-12-22', '2026-12-23', '2026-12-24'])
  })
  it('解析与格式化互为逆运算', () => {
    expect(toDateStr(parseDateStr('2026-12-24'))).toBe('2026-12-24')
  })
  it('todayStr 使用本地日期', () => {
    expect(todayStr(new Date(2026, 11, 24, 23, 59))).toBe('2026-12-24')
  })
  it('weekdayZh', () => {
    expect(weekdayZh('2026-12-24')).toBe('周四')
  })
})
