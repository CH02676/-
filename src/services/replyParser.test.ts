import { describe, it, expect } from 'vitest'
import { parseReply, validateDraft } from './replyParser'

describe('replyParser', () => {
  it('分离正文与 record JSON（餐食）', () => {
    const raw = '午餐整体不错。\n\n```record\n{"type":"meal","date":"2026-12-24","mealType":"lunch","items":[{"name":"清蒸鱼","kcal":180,"protein":27}],"kcal":180,"protein":27,"note":""}\n```'
    const r = parseReply(raw)
    expect(r.text).toBe('午餐整体不错。')
    expect(r.record).toMatchObject({ type: 'meal', mealType: 'lunch', kcal: 180, protein: 27 })
  })

  it('体重记录', () => {
    const raw = '已记录。\n```record\n{"type":"weight","date":"2026-12-25","kg":78.9,"standard":true,"note":"晨称"}\n```'
    const r = parseReply(raw)
    expect(r.text).toBe('已记录。')
    expect(r.record).toEqual({ type: 'weight', date: '2026-12-25', kg: 78.9, standard: true, note: '晨称' })
  })

  it('没有 record 块时原样返回', () => {
    expect(parseReply('你好')).toEqual({ text: '你好', record: null })
  })

  it('JSON 非法时只去掉代码块、不产生记录', () => {
    const r = parseReply('正文\n```record\n{not json}\n```')
    expect(r.text).toBe('正文')
    expect(r.record).toBeNull()
  })

  it('validateDraft 拒绝缺字段/非法值', () => {
    expect(validateDraft(null)).toBeNull()
    expect(validateDraft({ type: 'meal' })).toBeNull()
    expect(validateDraft({ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [] })).toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-12-24', kg: 0 })).toBeNull()
    const ok = validateDraft({ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '鱼' }] })
    expect(ok && ok.type === 'meal' && ok.items[0].kcal).toBeNull()
  })

  it('validateDraft 拒绝不存在的日期', () => {
    expect(validateDraft({ type: 'meal', date: '2026-13-45', mealType: 'lunch', items: [{ name: '鱼' }] })).toBeNull()
    expect(validateDraft({ type: 'meal', date: '2026-02-31', mealType: 'lunch', items: [{ name: '鱼' }] })).toBeNull()
    expect(validateDraft({ type: 'meal', date: '2026-04-31', mealType: 'lunch', items: [{ name: '鱼' }] })).toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-02-31', kg: 79 })).toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-00-10', kg: 79 })).toBeNull()
    expect(validateDraft({ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '鱼' }] })).not.toBeNull()
    expect(validateDraft({ type: 'weight', date: '2028-02-29', kg: 79 })).not.toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-02-29', kg: 79 })).toBeNull()
  })

  it('validateDraft 体重必须在 20–300 kg', () => {
    expect(validateDraft({ type: 'weight', date: '2026-12-24', kg: 19.9 })).toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-12-24', kg: 300.5 })).toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-12-24', kg: 20 })).not.toBeNull()
    expect(validateDraft({ type: 'weight', date: '2026-12-24', kg: 300 })).not.toBeNull()
  })
})
