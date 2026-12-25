import templateMd from '../assets/rules-template.md?raw'
import personalizationMd from '../assets/rules-personalization.md?raw'
import { getAll } from './db'
import { getProfile, getTargets } from './recordService'
import { calcBmr, calcTdee } from './nutrition'
import type { Profile, Targets, Weight } from '../types'

export const DEFAULT_TEMPLATE = templateMd.trim()
export const BUILTIN_PERSONALIZATION = personalizationMd.trim()

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function renderTemplate(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '')
}

export function buildTemplateVars(profile: Profile, weightKg: number, targets: Targets): Record<string, string> {
  const bmr = calcBmr(profile, weightKg)
  const factor = profile.activityFactor ?? 1.45
  const tdee = calcTdee(bmr, factor)
  const appetiteNote =
    profile.appetite === 'small'
      ? '小：推荐分量按常规量的 65–75%，点单优先「小份/半份/少面」，不够再加；吃不完时先吃肉、蛋、鱼、豆腐，主食可以剩'
      : profile.appetite === 'large'
        ? '偏大：按常规分量推荐，优先保证蛋白质和蔬菜，主食适量'
        : '正常：按常规分量推荐'
  return {
    sex: profile.sex === 'male' ? '男' : '女',
    age: String(profile.age),
    heightCm: String(profile.heightCm),
    weightKg: String(round2(weightKg)),
    weightJin: String(round2(weightKg * 2)),
    targetWeightKg: String(profile.targetWeightKg),
    waistTarget: profile.waistTargetCm ? `（腰围目标 < ${profile.waistTargetCm} cm）` : '',
    season: profile.season?.trim() || '当季',
    identity: profile.identity?.trim() || '未填写',
    budgetYuan: profile.budgetYuan ? String(profile.budgetYuan) : '不限',
    region: profile.region?.trim() || '未填写',
    dietStyle: profile.dietStyle?.trim() || '主要靠外卖',
    appetiteNote,
    dislikes: profile.dislikes?.trim() || '无特殊忌口',
    preferences: profile.preferences?.trim() || '无特殊偏好',
    extraNotes: profile.extraNotes?.trim() || '无',
    bmr: String(bmr),
    tdee: String(tdee),
    activityFactor: String(factor),
    kcalMin: String(targets.kcalMin),
    kcalMax: String(targets.kcalMax),
    proteinMin: String(targets.proteinMin),
    proteinMax: String(targets.proteinMax),
  }
}

export function composeCombinedRules(
  profile: Profile,
  weightKg: number,
  targets: Targets,
  personalization: string,
): string {
  const vars = buildTemplateVars(profile, weightKg, targets)
  const extra = personalization.trim()
  vars.personalizationBlock = extra
    ? `\n\n---\n\n## 个性化补充（用户专属经验与偏好）\n\n${extra}`
    : ''
  return renderTemplate(DEFAULT_TEMPLATE, vars)
}

async function latestWeightKg(profile: Profile): Promise<number> {
  const weights = await getAll<Weight>('weights')
  const std = weights
    .filter((w) => w.standard)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt))
  const last = std[std.length - 1] ?? weights[weights.length - 1]
  return last?.kg ?? profile.currentWeightKg
}

export async function getRulesText(): Promise<string> {
  const [profile, targets] = await Promise.all([getProfile(), getTargets()])
  const weightKg = await latestWeightKg(profile)
  return composeCombinedRules(profile, weightKg, targets, BUILTIN_PERSONALIZATION)
}
