import { describe, it, expect } from 'vitest'
import { calcBmr, calcTdee, calcTargets } from './nutrition'
import type { Profile } from '../types'

const profile: Profile = {
  sex: 'male', age: 24, heightCm: 183, currentWeightKg: 79.05, targetWeightKg: 73, appetite: 'small', activityFactor: 1.45,
}

describe('nutrition', () => {
  it('Mifflin-St Jeor：男', () => {
    expect(calcBmr(profile, 79.05)).toBe(1819)
  })

  it('Mifflin-St Jeor：女', () => {
    expect(calcBmr({ ...profile, sex: 'female' }, 60)).toBe(1463)
  })

  it('TDEE 按活动系数放大', () => {
    expect(calcTdee(1819, 1.45)).toBe(2638)
    expect(calcTdee(1819)).toBe(2638)
  })

  it('按档案生成温和缺口的热量与蛋白目标', () => {
    const t = calcTargets(profile, 79.05)
    expect(t.kcalMin).toBe(2100)
    expect(t.kcalMax).toBe(2250)
    expect(t.proteinMin).toBe(125)
    expect(t.proteinMax).toBe(135)
  })

  it('体重很轻时热量下限不低于 1200，蛋白下限不低于 60', () => {
    const t = calcTargets({ ...profile, sex: 'female', age: 50, heightCm: 150, appetite: 'normal' }, 45)
    expect(t.kcalMin).toBeGreaterThanOrEqual(1200)
    expect(t.proteinMin).toBeGreaterThanOrEqual(60)
    expect(t.kcalMax).toBeGreaterThan(t.kcalMin)
  })
})
