import { describe, it, expect } from 'vitest'
import { composeCombinedRules, renderTemplate, buildTemplateVars } from './rulesService'
import { DEFAULT_PROFILE, DEFAULT_TARGETS } from './recordService'

describe('rulesService 模板', () => {
  it('renderTemplate 替换占位符，未知占位符为空', () => {
    expect(renderTemplate('你好 {{name}}，{{missing}}！', { name: '世界' })).toBe('你好 世界，！')
  })

  it('buildTemplateVars 根据档案算出性别、体重、BMR、TDEE 与食量说明', () => {
    const v = buildTemplateVars(DEFAULT_PROFILE, 70, DEFAULT_TARGETS)
    expect(v.sex).toBe('男')
    expect(v.age).toBe('25')
    expect(v.weightKg).toBe('70')
    expect(v.weightJin).toBe('140')
    expect(v.bmr).toBe('1674')
    expect(v.tdee).toBe('2427')
    expect(v.appetiteNote).toContain('65–75%')
    expect(v.kcalMin).toBe('2000')
    expect(v.kcalMax).toBe('2250')
  })

  it('composeCombinedRules 拼出模板 + 个性化补充，不含遗留占位符', () => {
    const s = composeCombinedRules(DEFAULT_PROFILE, 70, DEFAULT_TARGETS, '## 我的个性化\n\n江西瓦罐汤优先')
    expect(s).toContain('- 性别：男')
    expect(s).toContain('- 每日摄入目标：2000–2250 kcal')
    expect(s).toContain('## 个性化补充（用户专属经验与偏好）')
    expect(s).toContain('江西瓦罐汤优先')
    expect(s).not.toMatch(/\{\{\w+\}\}/)
  })

  it('个性化补充为空时不追加该节', () => {
    const s = composeCombinedRules(DEFAULT_PROFILE, 70, DEFAULT_TARGETS, '   ')
    expect(s).not.toContain('个性化补充')
    expect(s).toContain('「今天吃什么」输出格式')
  })
})
