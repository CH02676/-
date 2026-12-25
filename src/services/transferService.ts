import { clearStore, del, getAll, put } from './db'
import { pad2 } from './date'
import type { Meal, MealType, Weight } from '../types'

const DATE_RE = /(\d{4})-(\d{2})-(\d{2})/
const MD_RE = /(\d{1,2})-(\d{1,2})/
const MEAL_ROWS: [RegExp, MealType][] = [
  [/^早餐/, 'breakfast'],
  [/^午餐/, 'lunch'],
  [/^晚餐/, 'dinner'],
  [/^(加餐|下午|上午|夜宵)/, 'snack'],
]

function firstNumber(cell: string): number | null {
  const m = cell.replace(/,/g, '').match(/\d+(?:\.\d+)?/)
  return m ? Number(m[0]) : null
}

function tableCells(line: string): string[] | null {
  const t = line.trim()
  if (!t.startsWith('|')) return null
  const cells = t.split('|').map((c) => c.trim())
  cells.shift()
  cells.pop()
  return cells
}

export function parseRulesDoc(markdown: string, year = new Date().getFullYear()): { weights: Weight[]; meals: Meal[] } {
  const weights: Weight[] = []
  const meals: Meal[] = []

  const weightPart = (markdown.split(/^###\s*体重与围度.*$/m)[1] ?? '').split(/^###\s/m)[0]
  for (const line of weightPart.split('\n')) {
    const cells = tableCells(line)
    if (!cells || cells.length < 3) continue
    const dm = cells[0].match(MD_RE)
    if (!dm) continue
    const wcell = cells[1]
    const km = wcell.match(/([\d.]+)\s*kg/i)
    const jm = wcell.match(/([\d.]+)\s*斤/)
    const kg = km ? Number(km[1]) : jm ? Number(jm[1]) / 2 : NaN
    if (!Number.isFinite(kg) || kg <= 0) continue
    const date = `${year}-${pad2(Number(dm[1]))}-${pad2(Number(dm[2]))}`
    const standard = !/晚|非标准/.test(cells[0] + (cells[cells.length - 1] ?? ''))
    weights.push({
      id: `import-weight-${date}${standard ? '' : '-nonstd'}`,
      date,
      kg: Math.round(kg * 100) / 100,
      standard,
      note: cells[cells.length - 1] ?? '',
      createdAt: Date.parse(`${date}T08:00:00`),
    })
  }

  const dailyPart = markdown.split(/^###\s*每日饮食记录.*$/m)[1] ?? ''
  const sections = dailyPart.split(/^####\s+/m).slice(1)
  for (const sec of sections) {
    const head = sec.split('\n')[0]
    const dm = head.match(DATE_RE)
    if (!dm) continue
    const date = `${dm[1]}-${dm[2]}-${dm[3]}`
    let seq = 0
    for (const line of sec.split('\n')) {
      const cells = tableCells(line)
      if (!cells || cells.length < 4) continue
      if (/^体重/.test(cells[0])) continue
      const mt = MEAL_ROWS.find(([re]) => re.test(cells[0]))
      if (!mt) continue
      const food = cells[1]
      if (!food || /未吃|不加餐|^[—\-–]+$/.test(food)) continue
      const kcal = firstNumber(cells[2])
      const protein = firstNumber(cells[3])
      seq += 1
      meals.push({
        id: `import-meal-${date}-${mt[1]}-${seq}`,
        date,
        mealType: mt[1],
        items: [{ name: food, kcal, protein }],
        kcal,
        protein,
        note: '',
        source: 'ai',
        createdAt: Date.parse(`${date}T12:00:00`) + seq * 60000,
      })
    }
  }

  return { weights, meals }
}

export async function importRulesDoc(markdown: string, year?: number): Promise<{ weights: number; meals: number }> {
  const parsed = parseRulesDoc(markdown, year)
  const oldMeals = await getAll<Meal>('meals')
  for (const m of oldMeals) if (m.id.startsWith('import-meal-')) await del('meals', m.id)
  const oldWeights = await getAll<Weight>('weights')
  for (const w of oldWeights) if (w.id.startsWith('import-weight-')) await del('weights', w.id)
  for (const w of parsed.weights) await put('weights', w)
  for (const m of parsed.meals) await put('meals', m)
  return { weights: parsed.weights.length, meals: parsed.meals.length }
}

export async function exportBackup(): Promise<string> {
  const [meals, weights, settings, chat] = await Promise.all([
    getAll<Meal>('meals'),
    getAll<Weight>('weights'),
    getAll<{ key: string; value: unknown }>('settings'),
    getAll<unknown>('chat'),
  ])
  return JSON.stringify(
    { app: 'diet-advisor', version: 1, exportedAt: Date.now(), meals, weights, settings, chat },
    null,
    2,
  )
}

export async function importBackup(json: string): Promise<{ meals: number; weights: number }> {
  let data: any
  try {
    data = JSON.parse(json)
  } catch {
    throw new Error('备份文件不是有效的 JSON')
  }
  if (!data || data.app !== 'diet-advisor' || !Array.isArray(data.meals) || !Array.isArray(data.weights)) {
    throw new Error('备份文件格式不正确')
  }
  const hasSettings = Array.isArray(data.settings)
  const toClear: Promise<void>[] = [clearStore('meals'), clearStore('weights'), clearStore('chat')]
  if (hasSettings) toClear.push(clearStore('settings'))
  await Promise.all(toClear)
  for (const m of data.meals) await put('meals', m)
  for (const w of data.weights) await put('weights', w)
  if (hasSettings) for (const s of data.settings) await put('settings', s)
  if (Array.isArray(data.chat)) for (const c of data.chat) await put('chat', c)
  return { meals: data.meals.length, weights: data.weights.length }
}
