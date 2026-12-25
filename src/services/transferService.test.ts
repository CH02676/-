import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { resetDb, getAll, put } from './db'
import { exportBackup, importBackup, importRulesDoc, parseRulesDoc } from './transferService'
import {
  getActiveProviderId, getProviders, saveDraft, saveProviders, setActiveProviderId,
} from './recordService'
import type { Meal, ProviderConfig, Weight } from '../types'

const SAMPLE = `# 测试

### 体重与围度

| 日期 | 体重 | 腰围 | 颈围 | 体脂 | 备注 |
| --- | --- | --- | --- | --- | --- |
| 12-08 | 80.0 kg（160 斤） | 待测 | 待测 | 约 18% | 建档 |
| 12-16（晚） | 79.0 kg（158 斤） | 待测 | 待测 | — | 晚间洗澡后称 |
| **12-24** | **79.1 kg（158.2 斤）** | 待测 | 待测 | — | 标准晨称 |

### 每日饮食记录

#### 2026-12-08 ── 1335 kcal / 74 g

| 餐次 | 吃了什么 | 热量 | 蛋白 |
| --- | --- | --- | --- |
| 早餐 | **未吃** | — | — |
| 午餐（称重店 16 元） | 小白菜 240 g、红烧鸡块 3 块 | 690 | 46 g |
| 加餐 | 德亚脱脂奶 140 mL | 50 | 5 g |

#### 2026-12-24（周四）── 截至午餐 约 715 kcal / 约 51 g（未含米饭）

| 餐次 | 吃了什么 | 热量 | 蛋白 |
| --- | --- | --- | --- |
| 体重 | **79.1 kg（158.2 斤）**，标准晨称 | — | — |
| 早餐 | 鸡蛋 2 个 | 约 150 | 约 13 g |
| 午餐（食堂） | 炒豆角 90 g、鱼块 2 块 | 约 565 | 约 38 g |
`

describe('parseRulesDoc', () => {
  it('解析体重表：斤换算 kg、识别非标准称', () => {
    const { weights } = parseRulesDoc(SAMPLE, 2026)
    expect(weights.map((w) => w.date)).toEqual(['2026-12-08', '2026-12-16', '2026-12-24'])
    expect(weights[0].kg).toBe(80)
    expect(weights[2].kg).toBe(79.1)
    expect(weights[1].standard).toBe(false)
    expect(weights[0].standard).toBe(true)
  })

  it('解析饮食表：跳过未吃行与体重行，餐次映射正确', () => {
    const { meals } = parseRulesDoc(SAMPLE, 2026)
    expect(meals.map((m) => `${m.date}:${m.mealType}`)).toEqual([
      '2026-12-08:lunch', '2026-12-08:snack', '2026-12-24:breakfast', '2026-12-24:lunch',
    ])
    expect(meals[0].kcal).toBe(690)
    expect(meals[0].protein).toBe(46)
    expect(meals[2].kcal).toBe(150)
    expect(meals[2].items[0].name).toBe('鸡蛋 2 个')
  })

  it('跳过真实文档里的「不加餐」与占位破折号行', () => {
    const md = `### 每日饮食记录

#### 2026-12-24 ── 约 300 kcal

| 餐次 | 吃了什么 | 热量 | 蛋白 |
| --- | --- | --- | --- |
| 早餐 | 鸡蛋 2 个 | 150 | 13 g |
| 下午 | 用户明确不加餐 | — | — |
| 晚餐 | — | — | — |
| 加餐 | 未吃 | — | — |
`
    const { meals } = parseRulesDoc(md, 2026)
    expect(meals.map((m) => m.mealType)).toEqual(['breakfast'])
    expect(meals[0].items[0].name).toBe('鸡蛋 2 个')
  })
})

describe('importRulesDoc / 备份', () => {
  beforeEach(async () => { await resetDb() })

  it('导入幂等：重复导入不产生重复记录', async () => {
    const r1 = await importRulesDoc(SAMPLE, 2026)
    expect(r1).toEqual({ weights: 3, meals: 4 })
    await importRulesDoc(SAMPLE, 2026)
    expect((await getAll<Meal>('meals')).length).toBe(4)
    expect((await getAll<Weight>('weights')).length).toBe(3)
  })

  it('导出再导入可恢复数据', async () => {
    await saveDraft({ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '鱼', kcal: 200, protein: 20 }], kcal: 200, protein: 20 })
    await put('weights', { id: 'w1', date: '2026-12-24', kg: 79.1, standard: true, note: '', createdAt: 1 })
    const json = await exportBackup()
    await resetDb()
    const r = await importBackup(json)
    expect(r).toEqual({ meals: 1, weights: 1 })
    expect((await getAll<Meal>('meals'))[0].items[0].name).toBe('鱼')
  })

  it('非法备份文件报错', async () => {
    await expect(importBackup('{"app":"other"}')).rejects.toThrow('备份文件格式不正确')
    await expect(importBackup('not json')).rejects.toThrow('不是有效的 JSON')
  })

  it('备份缺少 settings 时保留现有模型配置与设置', async () => {
    const custom: ProviderConfig[] = [{
      id: 'custom', name: '自定义', apiFormat: 'anthropic', baseUrl: 'https://x/v1', apiKey: 'secret', model: 'm1',
    }]
    await saveProviders(custom)
    await setActiveProviderId('custom')
    await put('meals', { id: 'old-meal', date: '2026-12-20', mealType: 'lunch', items: [], kcal: 1, protein: 1, note: '', source: 'manual', createdAt: 1 })
    const backup = JSON.stringify({ app: 'diet-advisor', version: 1, meals: [], weights: [] })
    const r = await importBackup(backup)
    expect(r).toEqual({ meals: 0, weights: 0 })
    expect((await getAll<Meal>('meals')).length).toBe(0)
    expect(await getProviders()).toEqual(custom)
    expect(await getActiveProviderId()).toBe('custom')
  })
})
