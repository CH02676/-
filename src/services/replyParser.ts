import type { MealItem, MealRecordDraft, MealType, RecordDraft, WeightRecordDraft } from '../types'

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

function isRealDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(2000, 0, 1, 12, 0, 0)
  dt.setFullYear(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function validateDraft(obj: unknown): RecordDraft | null {
  if (!obj || typeof obj !== 'object') return null
  const o = obj as Record<string, unknown>
  if (typeof o.date !== 'string' || !isRealDate(o.date)) return null

  if (o.type === 'weight') {
    const kg = numOrNull(o.kg)
    if (kg === null || kg < 20 || kg > 300) return null
    const draft: WeightRecordDraft = {
      type: 'weight',
      date: o.date,
      kg,
      standard: typeof o.standard === 'boolean' ? o.standard : true,
      note: typeof o.note === 'string' ? o.note : '',
    }
    return draft
  }

  if (o.type === 'meal') {
    if (typeof o.mealType !== 'string' || !MEAL_TYPES.includes(o.mealType as MealType)) return null
    if (!Array.isArray(o.items) || o.items.length === 0) return null
    const items: MealItem[] = []
    for (const raw of o.items) {
      if (!raw || typeof raw !== 'object') return null
      const it = raw as Record<string, unknown>
      if (typeof it.name !== 'string' || !it.name.trim()) return null
      items.push({
        name: it.name.trim(),
        kcal: numOrNull(it.kcal),
        protein: numOrNull(it.protein),
        ...(typeof it.note === 'string' && it.note ? { note: it.note } : {}),
      })
    }
    const sum = (key: 'kcal' | 'protein') => items.reduce((s, i) => s + (i[key] ?? 0), 0)
    const draft: MealRecordDraft = {
      type: 'meal',
      date: o.date,
      mealType: o.mealType as MealType,
      items,
      kcal: numOrNull(o.kcal) ?? sum('kcal'),
      protein: numOrNull(o.protein) ?? sum('protein'),
      note: typeof o.note === 'string' ? o.note : '',
    }
    return draft
  }

  return null
}

export function parseReply(raw: string): { text: string; record: RecordDraft | null } {
  const m = raw.match(/```record\s*\n?([\s\S]*?)```/i)
  if (!m) return { text: raw.trim(), record: null }
  const text = (raw.slice(0, m.index) + raw.slice((m.index ?? 0) + m[0].length)).trim()
  let record: RecordDraft | null = null
  try {
    record = validateDraft(JSON.parse(m[1].trim()))
  } catch {
    record = null
  }
  return { text, record }
}
