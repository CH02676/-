import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { resetDb } from './db'
import {
  saveDraft, listMealsByDate, deleteMeal, mealFromDraft, listWeights, addWeight, deleteWeight,
  getTargets, saveTargets, getProviders, saveProviders, getActiveProvider, setActiveProviderId, DEFAULT_TARGETS,
} from './recordService'

describe('recordService', () => {
  beforeEach(async () => { await resetDb() })

  it('保存餐食草稿并按日期/餐次顺序读取', async () => {
    await saveDraft({ type: 'meal', date: '2026-12-24', mealType: 'dinner', items: [{ name: '鸡腿', kcal: 300, protein: 30 }], kcal: null, protein: null })
    await saveDraft({ type: 'meal', date: '2026-12-24', mealType: 'breakfast', items: [{ name: '鸡蛋', kcal: 150, protein: 13 }], kcal: null, protein: null })
    await saveDraft({ type: 'meal', date: '2026-12-23', mealType: 'lunch', items: [{ name: '鱼', kcal: 200, protein: 20 }], kcal: 200, protein: 20 })
    const today = await listMealsByDate('2026-12-24')
    expect(today.map((m) => m.mealType)).toEqual(['breakfast', 'dinner'])
    expect(today[0].kcal).toBe(150)
    expect(today[1].protein).toBe(30)
    expect(today[0].source).toBe('ai')
    await deleteMeal(today[0].id)
    expect((await listMealsByDate('2026-12-24')).length).toBe(1)
  })

  it('mealFromDraft 未给合计时按明细求和', () => {
    const m = mealFromDraft({ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: 'a', kcal: 100, protein: 10 }, { name: 'b', kcal: null, protein: 5 }], kcal: null, protein: null })
    expect(m.kcal).toBe(100)
    expect(m.protein).toBe(15)
  })

  it('体重保存与删除', async () => {
    const w = await saveDraft({ type: 'weight', date: '2026-12-24', kg: 79.1, standard: true, note: '晨称' }) as any
    expect(w.type).toBeUndefined()
    expect((await listWeights()).length).toBe(1)
    await addWeight({ id: 'w2', date: '2026-12-25', kg: 78.8, standard: true, note: '', createdAt: 1 })
    const all = await listWeights()
    expect(all.map((x) => x.date)).toEqual(['2026-12-24', '2026-12-25'])
    await deleteWeight(all[0].id)
    expect((await listWeights()).length).toBe(1)
  })

  it('目标与供应商配置读写', async () => {
    expect(await getTargets()).toEqual(DEFAULT_TARGETS)
    await saveTargets({ kcalMin: 1900, kcalMax: 2100, proteinMin: 110, proteinMax: 130 })
    expect((await getTargets()).kcalMin).toBe(1900)
    const providers = await getProviders()
    expect(providers[0].baseUrl).toBe('https://api.commandcode.ai/provider/v1')
    expect(providers[0].model).toBe('deepseek/deepseek-v4.1-flash')
    expect((await getActiveProvider())?.id).toBe('chh')
    await saveProviders([...providers, { id: 'x', name: 'x', apiFormat: 'anthropic', baseUrl: 'https://x/v1', apiKey: 'k', model: 'm' }])
    await setActiveProviderId('x')
    expect((await getActiveProvider())?.name).toBe('x')
  })
})
