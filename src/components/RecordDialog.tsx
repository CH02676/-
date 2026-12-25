import { Fragment, useRef, useState } from 'react'
import type { MealItem, MealRecordDraft, MealType, RecordDraft, WeightRecordDraft } from '../types'

const MEAL_LABELS: [MealType, string][] = [
  ['breakfast', '早餐'],
  ['lunch', '午餐'],
  ['dinner', '晚餐'],
  ['snack', '加餐'],
]

type Props = {
  initial: RecordDraft
  onSaved: (draft: RecordDraft) => void | Promise<void>
  onClose: () => void
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

type BaseValues = { kcal: number | null; protein: number | null }
const PORTION_OPTIONS: { label: string; value: number }[] = [
  { label: '半份', value: 0.5 },
  { label: '1份', value: 1 },
  { label: '1.5份', value: 1.5 },
  { label: '2份', value: 2 },
]

export function RecordDialog({ initial, onSaved, onClose }: Props) {
  const [draft, setDraft] = useState<RecordDraft>(initial)
  const [error, setError] = useState('')
  const [unit, setUnit] = useState<'kg' | 'jin'>('kg')
  const [weightInput, setWeightInput] = useState(initial.type === 'weight' && initial.kg > 0 ? String(initial.kg) : '')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  // 每行按「初始估算」为 1 份的基准，份量按钮按基准换算热量和蛋白
  const [bases, setBases] = useState<BaseValues[]>(() =>
    initial.type === 'meal' ? initial.items.map((i) => ({ kcal: i.kcal, protein: i.protein })) : [],
  )
  const [portions, setPortions] = useState<number[]>(() => (initial.type === 'meal' ? initial.items.map(() => 1) : []))

  function patchMeal(patch: Partial<MealRecordDraft>) {
    setDraft((d) => (d.type === 'meal' ? { ...d, ...patch } : d))
  }
  function patchWeight(patch: Partial<WeightRecordDraft>) {
    setDraft((d) => (d.type === 'weight' ? { ...d, ...patch } : d))
  }
  function updateItem(i: number, patch: Partial<MealItem>) {
    if ('kcal' in patch || 'protein' in patch) {
      setBases((prev) =>
        prev.map((b, idx) =>
          idx === i
            ? { kcal: 'kcal' in patch ? patch.kcal ?? null : b.kcal, protein: 'protein' in patch ? patch.protein ?? null : b.protein }
            : b,
        ),
      )
      setPortions((prev) => prev.map((p, idx) => (idx === i ? 1 : p)))
    }
    setDraft((d) => {
      if (d.type !== 'meal') return d
      const items = d.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it))
      return { ...d, items }
    })
  }
  function applyPortion(i: number, factor: number) {
    const base = bases[i] ?? { kcal: null, protein: null }
    setPortions((prev) => prev.map((p, idx) => (idx === i ? factor : p)))
    setDraft((d) => {
      if (d.type !== 'meal') return d
      const items = d.items.map((it, idx) =>
        idx === i
          ? {
              ...it,
              kcal: base.kcal == null ? null : Math.round(base.kcal * factor),
              protein: base.protein == null ? null : Math.round(base.protein * factor * 10) / 10,
            }
          : it,
      )
      return { ...d, items }
    })
  }
  function addItem() {
    setBases((prev) => [...prev, { kcal: null, protein: null }])
    setPortions((prev) => [...prev, 1])
    setDraft((d) => (d.type === 'meal' ? { ...d, items: [...d.items, { name: '', kcal: null, protein: null }] } : d))
  }
  function removeItem(i: number) {
    setBases((prev) => prev.filter((_, idx) => idx !== i))
    setPortions((prev) => prev.filter((_, idx) => idx !== i))
    setDraft((d) => (d.type === 'meal' ? { ...d, items: d.items.filter((_, idx) => idx !== i) } : d))
  }
  function switchUnit(next: 'kg' | 'jin') {
    if (next === unit) return
    const v = Number(weightInput)
    if (weightInput.trim() !== '' && Number.isFinite(v)) {
      setWeightInput(String(next === 'jin' ? round2(v * 2) : round2(v / 2)))
    }
    setUnit(next)
  }

  async function handleSave() {
    if (savingRef.current) return
    let next: RecordDraft
    if (draft.type === 'meal') {
      const items = draft.items.filter((i) => i.name.trim())
      if (items.length === 0) return setError('请至少填写一样食物')
      const kcal = items.reduce((s, i) => s + (i.kcal ?? 0), 0)
      const protein = items.reduce((s, i) => s + (i.protein ?? 0), 0)
      next = {
        ...draft,
        items: items.map((i) => ({ ...i, name: i.name.trim(), kcal: i.kcal ?? null, protein: i.protein ?? null })),
        kcal: round2(kcal),
        protein: round2(protein),
      }
    } else {
      const raw = Number(weightInput)
      if (weightInput.trim() === '' || !Number.isFinite(raw) || raw <= 0) return setError('请填写有效的体重数值')
      const kg = round2(unit === 'jin' ? raw / 2 : raw)
      if (kg < 20 || kg > 300) return setError('体重数值看起来不合理，请检查单位')
      next = { ...draft, kg }
    }
    setError('')
    savingRef.current = true
    setSaving(true)
    try {
      await onSaved(next)
    } catch (e: any) {
      setError(e?.message ? `保存失败：${e.message}` : '保存失败，请重试')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const totalKcal = draft.type === 'meal' ? draft.items.reduce((s, i) => s + (i.kcal ?? 0), 0) : 0
  const totalProtein = draft.type === 'meal' ? draft.items.reduce((s, i) => s + (i.protein ?? 0), 0) : 0

  return (
    <div className="modal-backdrop" onClick={() => { if (!saving) onClose() }}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">{draft.type === 'meal' ? '餐食记录' : '体重记录'}</h2>

        {draft.type === 'meal' ? (
          <>
            <div className="row">
              <label className="field-label grow">日期
                <input className="input" type="date" value={draft.date} onChange={(e) => patchMeal({ date: e.target.value })} />
              </label>
              <label className="field-label grow">餐次
                <select value={draft.mealType} onChange={(e) => patchMeal({ mealType: e.target.value as MealType })}>
                  {MEAL_LABELS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>

            {draft.items.map((it, i) => (
              <Fragment key={i}>
                <div className="item-row">
                  <input className="input grow" placeholder="食物名称" value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} />
                  <input className="input num" type="number" inputMode="decimal" placeholder="kcal" value={it.kcal ?? ''} onChange={(e) => updateItem(i, { kcal: e.target.value === '' ? null : Number(e.target.value) })} />
                  <input className="input num" type="number" inputMode="decimal" placeholder="蛋白g" value={it.protein ?? ''} onChange={(e) => updateItem(i, { protein: e.target.value === '' ? null : Number(e.target.value) })} />
                  <button className="btn icon-btn" aria-label="删除这一行" onClick={() => removeItem(i)}>✕</button>
                </div>
                <div className="portion-row" aria-label={`${it.name || '这一行'}的份量`}>
                  <span className="muted">份量</span>
                  {PORTION_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      className={portions[i] === opt.value ? 'portion-chip active' : 'portion-chip'}
                      onClick={() => applyPortion(i, opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </Fragment>
            ))}
            <button className="btn" onClick={addItem}>＋ 添加一样</button>
            <p className="muted totals">合计约 {round2(totalKcal)} kcal / {round2(totalProtein)} g 蛋白</p>
            <label className="field-label">备注
              <input className="input" value={draft.note ?? ''} onChange={(e) => patchMeal({ note: e.target.value })} placeholder="例如：食堂午餐" />
            </label>
          </>
        ) : (
          <>
            <label className="field-label">日期
              <input className="input" type="date" value={draft.date} onChange={(e) => patchWeight({ date: e.target.value })} />
            </label>
            <label className="field-label">体重数值
              <div className="row">
                <input className="input grow" type="number" inputMode="decimal" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} />
                <div className="unit-toggle">
                  <button type="button" className={unit === 'kg' ? 'active' : ''} onClick={() => switchUnit('kg')}>公斤</button>
                  <button type="button" className={unit === 'jin' ? 'active' : ''} onClick={() => switchUnit('jin')}>斤</button>
                </div>
              </div>
            </label>
            <label className="check-row">
              <input type="checkbox" checked={draft.standard ?? true} onChange={(e) => patchWeight({ standard: e.target.checked })} />
              标准晨称（起床后、空腹、同秤同位置）
            </label>
            <label className="field-label">备注
              <input className="input" value={draft.note ?? ''} onChange={(e) => patchWeight({ note: e.target.value })} placeholder="可留空" />
            </label>
          </>
        )}

        {error && <p className="error-text">{error}</p>}
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn grow" disabled={saving} onClick={onClose}>取消</button>
          <button className="btn btn-primary grow" disabled={saving} onClick={() => void handleSave()}>{saving ? '保存中…' : '保存'}</button>
        </div>
      </div>
    </div>
  )
}
