import type { Meal, Weight } from '../types'

export type DaySummary = { date: string; kcal: number; protein: number; mealCount: number }

export function summarizeMeals(meals: Meal[]): { kcal: number; protein: number } {
  return meals.reduce(
    (acc, m) => ({ kcal: acc.kcal + (m.kcal ?? 0), protein: acc.protein + (m.protein ?? 0) }),
    { kcal: 0, protein: 0 },
  )
}

export function buildDaySummaries(meals: Meal[], dates: string[]): DaySummary[] {
  return dates.map((date) => {
    const dayMeals = meals.filter((m) => m.date === date)
    const sum = summarizeMeals(dayMeals)
    return { date, kcal: sum.kcal, protein: sum.protein, mealCount: dayMeals.length }
  })
}

export function lastStandardWeight(weights: Weight[]): Weight | null {
  const std = weights.filter((w) => w.standard)
  if (std.length === 0) return null
  return std[std.length - 1]
}

export function weightByDay(
  weights: Weight[],
  dates: string[],
): { date: string; entries: { kg: number; standard: boolean }[] }[] {
  return dates.map((date) => ({
    date,
    entries: weights.filter((w) => w.date === date).map((w) => ({ kg: w.kg, standard: w.standard })),
  }))
}
