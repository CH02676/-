import { del, getAll, getSetting, put, setSetting } from './db'
import type {
  Meal, MealRecordDraft, MealType, Profile, ProviderConfig, RecordDraft, Targets, Weight,
} from '../types'

export const MEAL_TYPE_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

export const DEFAULT_TARGETS: Targets = {
  kcalMin: 2000,
  kcalMax: 2250,
  proteinMin: 120,
  proteinMax: 130,
}

// 构建时内嵌的默认模型密钥（来自 .env.local，不提交到 git）
const BUILTIN_API_KEY = String(import.meta.env.VITE_DEFAULT_API_KEY ?? '').trim()

export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  {
    id: 'chh',
    name: 'chh',
    apiFormat: 'anthropic',
    baseUrl: 'https://api.commandcode.ai/provider/v1',
    apiKey: BUILTIN_API_KEY,
    model: 'deepseek/deepseek-v4.1-flash',
  },
]

export const DEFAULT_PROFILE: Profile = {
  sex: 'male',
  age: 25,
  heightCm: 175,
  currentWeightKg: 70,
  targetWeightKg: 65,
  waistTargetCm: 85,
  budgetYuan: 30,
  region: '',
  season: '冬季',
  identity: '学生',
  dietStyle: '主要靠外卖，基本不自己做饭',
  appetite: 'small',
  activityFactor: 1.45,
  dislikes: '',
  preferences: '',
  extraNotes: '',
}

export function uid(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
}

function sumOf(items: MealRecordDraft['items'], key: 'kcal' | 'protein'): number {
  return items.reduce((s, i) => s + (typeof i[key] === 'number' ? (i[key] as number) : 0), 0)
}

export function mealFromDraft(d: MealRecordDraft): Meal {
  const items = d.items.map((i) => ({
    name: i.name,
    kcal: i.kcal,
    protein: i.protein,
    ...(i.note ? { note: i.note } : {}),
  }))
  return {
    id: uid(),
    date: d.date,
    mealType: d.mealType,
    items,
    kcal: d.kcal ?? sumOf(items, 'kcal'),
    protein: d.protein ?? sumOf(items, 'protein'),
    note: d.note ?? '',
    source: 'ai',
    createdAt: Date.now(),
  }
}

export async function saveDraft(d: RecordDraft): Promise<Meal | Weight> {
  if (d.type === 'meal') {
    const meal = mealFromDraft(d)
    await put('meals', meal)
    return meal
  }
  const weight: Weight = {
    id: uid(),
    date: d.date,
    kg: d.kg,
    standard: d.standard ?? true,
    note: d.note ?? '',
    createdAt: Date.now(),
  }
  await put('weights', weight)
  return weight
}

export async function upsertMeal(meal: Meal): Promise<void> {
  await put('meals', meal)
}

export async function deleteMeal(id: string): Promise<void> {
  await del('meals', id)
}

export async function listAllMeals(): Promise<Meal[]> {
  return getAll<Meal>('meals')
}

export async function listMealsByDate(date: string): Promise<Meal[]> {
  const all = await getAll<Meal>('meals')
  return all
    .filter((m) => m.date === date)
    .sort((a, b) => MEAL_TYPE_ORDER.indexOf(a.mealType) - MEAL_TYPE_ORDER.indexOf(b.mealType) || a.createdAt - b.createdAt)
}

export async function listWeights(): Promise<Weight[]> {
  const all = await getAll<Weight>('weights')
  return all.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt))
}

export async function addWeight(w: Weight): Promise<void> {
  await put('weights', w)
}

export async function deleteWeight(id: string): Promise<void> {
  await del('weights', id)
}

export async function getTargets(): Promise<Targets> {
  return getSetting<Targets>('targets', DEFAULT_TARGETS)
}

export async function saveTargets(t: Targets): Promise<void> {
  await setSetting('targets', t)
}

export async function getProviders(): Promise<ProviderConfig[]> {
  return getSetting<ProviderConfig[]>('providers', DEFAULT_PROVIDERS)
}

export async function saveProviders(list: ProviderConfig[]): Promise<void> {
  await setSetting('providers', list)
}

export async function getActiveProviderId(): Promise<string> {
  return getSetting<string>('activeProviderId', 'chh')
}

export async function setActiveProviderId(id: string): Promise<void> {
  await setSetting('activeProviderId', id)
}

export async function getActiveProvider(): Promise<ProviderConfig | null> {
  const [list, id] = await Promise.all([getProviders(), getActiveProviderId()])
  return list.find((p) => p.id === id) ?? list[0] ?? null
}

export async function getProfile(): Promise<Profile> {
  return getSetting<Profile>('profile', DEFAULT_PROFILE)
}

export async function saveProfile(p: Profile): Promise<void> {
  await setSetting('profile', p)
}

export async function upsertWeight(w: Weight): Promise<void> {
  await put('weights', w)
}
