import type { Profile, Targets } from '../types'

export function calcBmr(p: Pick<Profile, 'sex' | 'age' | 'heightCm'>, weightKg: number): number {
  const base = 10 * weightKg + 6.25 * p.heightCm - 5 * p.age
  return Math.round(base + (p.sex === 'male' ? 5 : -161))
}

export function calcTdee(bmr: number, activityFactor = 1.45): number {
  return Math.round(bmr * activityFactor)
}

function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step
}

export function calcTargets(profile: Profile, weightKg: number): Targets {
  const bmr = calcBmr(profile, weightKg)
  const tdee = calcTdee(bmr, profile.activityFactor ?? 1.45)
  const kcalMin = Math.max(1200, roundTo(tdee - 550, 50))
  const kcalMax = Math.max(kcalMin + 100, roundTo(tdee - 400, 50))
  const proteinMin = Math.max(60, roundTo(weightKg * 1.6, 5))
  return { kcalMin, kcalMax, proteinMin, proteinMax: proteinMin + 10 }
}
