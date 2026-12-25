import { describe, it, expect } from 'vitest'
import { buildDaySummaries, lastStandardWeight, summarizeMeals, weightByDay } from './statsService'
import type { Meal, Weight } from '../types'

const meal = (date: string, kcal: number | null, protein: number | null): Meal => ({
  id: Math.random().toString(), date, mealType: 'lunch', items: [], kcal, protein, note: '', source: 'manual', createdAt: 1,
})

describe('statsService', () => {
  it('summarizeMeals 累加并容忍 null', () => {
    expect(summarizeMeals([meal('2026-12-24', 500, 30), meal('2026-12-24', null, 10)])).toEqual({ kcal: 500, protein: 40 })
  })

  it('buildDaySummaries 无记录日期补零', () => {
    const rows = buildDaySummaries([meal('2026-12-23', 800, 50)], ['2026-12-22', '2026-12-23'])
    expect(rows).toEqual([
      { date: '2026-12-22', kcal: 0, protein: 0, mealCount: 0 },
      { date: '2026-12-23', kcal: 800, protein: 50, mealCount: 1 },
    ])
  })

  it('lastStandardWeight 只取标准称，返回最新', () => {
    const ws: Weight[] = [
      { id: '1', date: '2026-12-18', kg: 78.9, standard: true, note: '', createdAt: 1 },
      { id: '2', date: '2026-12-24', kg: 79.1, standard: true, note: '', createdAt: 2 },
      { id: '3', date: '2026-12-25', kg: 80.0, standard: false, note: '', createdAt: 3 },
    ]
    expect(lastStandardWeight(ws)?.date).toBe('2026-12-24')
  })

  it('weightByDay 按日期分组保留多条', () => {
    const ws: Weight[] = [
      { id: '1', date: '2026-12-16', kg: 79.0, standard: false, note: '', createdAt: 1 },
      { id: '2', date: '2026-12-16', kg: 78.8, standard: true, note: '', createdAt: 2 },
    ]
    const rows = weightByDay(ws, ['2026-12-16', '2026-12-17'])
    expect(rows[0].entries.map((e) => e.kg)).toEqual([79.0, 78.8])
    expect(rows[1].entries).toEqual([])
  })
})
