import { useCallback, useEffect, useState } from 'react'
import { addDays, todayStr, weekdayZh } from '../services/date'
import {
  DEFAULT_TARGETS, deleteMeal, deleteWeight, getTargets, listMealsByDate, listWeights, saveDraft, upsertMeal, upsertWeight,
} from '../services/recordService'
import { RecordDialog } from '../components/RecordDialog'
import type { Meal, MealType, RecordDraft, Targets, Weight } from '../types'

const MEAL_LABELS: Record<MealType, string> = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' }

function defaultMealType(): MealType {
  const h = new Date().getHours()
  if (h < 10) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snack'
}

export default function RecordsPage() {
  const [date, setDate] = useState(todayStr())
  const [meals, setMeals] = useState<Meal[]>([])
  const [weights, setWeights] = useState<Weight[]>([])
  const [targets, setTargets] = useState<Targets>(DEFAULT_TARGETS)
  const [dialog, setDialog] = useState<RecordDraft | null>(null)
  const [editMeal, setEditMeal] = useState<Meal | null>(null)
  const [editWeight, setEditWeight] = useState<Weight | null>(null)
  const [toast, setToast] = useState('')

  const load = useCallback(async (d: string) => {
    const [ms, ws, ts] = await Promise.all([listMealsByDate(d), listWeights(), getTargets()])
    setMeals(ms)
    setWeights(ws.filter((w) => w.date === d))
    setTargets(ts)
  }, [])

  useEffect(() => { void load(date) }, [date, load])

  function flash(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(''), 1800)
  }

  async function handleSaved(d: RecordDraft) {
    if (editMeal && d.type === 'meal') {
      await upsertMeal({
        ...editMeal,
        date: d.date,
        mealType: d.mealType,
        items: d.items,
        kcal: d.kcal,
        protein: d.protein,
        note: d.note ?? '',
      })
    } else if (editWeight && d.type === 'weight') {
      await upsertWeight({
        ...editWeight,
        date: d.date,
        kg: d.kg,
        standard: d.standard ?? true,
        note: d.note ?? '',
      })
    } else {
      await saveDraft(d)
    }
    setDialog(null)
    setEditMeal(null)
    setEditWeight(null)
    await load(date)
    flash('已保存')
  }

  function openAddMeal() {
    setEditMeal(null)
    setEditWeight(null)
    setDialog({ type: 'meal', date, mealType: defaultMealType(), items: [{ name: '', kcal: null, protein: null }], kcal: null, protein: null, note: '' })
  }
  function openEditMeal(m: Meal) {
    setEditMeal(m)
    setEditWeight(null)
    setDialog({ type: 'meal', date: m.date, mealType: m.mealType, items: m.items.map((i) => ({ ...i })), kcal: m.kcal, protein: m.protein, note: m.note })
  }
  function openAddWeight() {
    setEditMeal(null)
    setEditWeight(null)
    setDialog({ type: 'weight', date, kg: 0, standard: true, note: '' })
  }
  function openEditWeight(w: Weight) {
    setEditMeal(null)
    setEditWeight(w)
    setDialog({ type: 'weight', date: w.date, kg: w.kg, standard: w.standard, note: w.note })
  }

  async function handleDeleteMeal(m: Meal) {
    if (!window.confirm(`删除这条${MEAL_LABELS[m.mealType]}记录吗？`)) return
    await deleteMeal(m.id)
    await load(date)
  }
  async function handleDeleteWeight(w: Weight) {
    if (!window.confirm(`删除 ${w.date} 的体重记录（${w.kg} kg）吗？`)) return
    await deleteWeight(w.id)
    await load(date)
  }

  const totalKcal = meals.reduce((s, m) => s + (m.kcal ?? 0), 0)
  const totalProtein = meals.reduce((s, m) => s + (m.protein ?? 0), 0)
  const isToday = date === todayStr()
  const overKcal = totalKcal > targets.kcalMax

  return (
    <div>
      <h1 className="page-title">记录</h1>

      <div className="date-nav card">
        <button className="btn" onClick={() => setDate(addDays(date, -1))}>‹ 前一天</button>
        <div className="date-center">
          <input
            className="date-input"
            type="date"
            aria-label="选择日期"
            value={date}
            onChange={(e) => { if (e.target.value) setDate(e.target.value) }}
          />
          <div className="muted">{isToday ? `今天 · ${date} ${weekdayZh(date)}` : `${date} ${weekdayZh(date)}`}</div>
        </div>
        <button className="btn" onClick={() => setDate(addDays(date, 1))}>后一天 ›</button>
      </div>
      {!isToday && (
        <div className="row" style={{ marginBottom: 10 }}>
          <button className="btn" onClick={() => setDate(todayStr())}>回到今天</button>
        </div>
      )}

      <div className="card summary-card">
        <div className="summary-item">
          <div className="summary-num" style={overKcal ? { color: 'var(--warn)' } : undefined}>{Math.round(totalKcal)}</div>
          <div className="muted">kcal / 目标 {targets.kcalMin}–{targets.kcalMax}</div>
        </div>
        <div className="summary-item">
          <div className="summary-num">{Math.round(totalProtein)} g</div>
          <div className="muted">蛋白 / 目标 {targets.proteinMin}–{targets.proteinMax} g</div>
        </div>
      </div>

      <div className="row wrap" style={{ marginBottom: 10 }}>
        <button className="btn btn-primary" onClick={openAddMeal}>＋ 记一顿</button>
        <button className="btn" onClick={openAddWeight}>＋ 记体重</button>
      </div>

      {meals.length === 0 && <div className="card empty">这一天还没有饮食记录</div>}
      {meals.map((m) => (
        <div key={m.id} className="card meal-card">
          <div className="row">
            <div className="grow">
              <span className="meal-type">{MEAL_LABELS[m.mealType]}</span>
              <span className="muted"> 约 {Math.round(m.kcal ?? 0)} kcal · 蛋白 {Math.round(m.protein ?? 0)} g</span>
            </div>
            <button className="btn small" onClick={() => openEditMeal(m)}>编辑</button>
            <button className="btn small btn-danger" onClick={() => handleDeleteMeal(m)}>删除</button>
          </div>
          <div className="meal-items">
            {m.items.map((it, idx) => (
              <div key={idx} className="meal-item-line">{it.name}{it.kcal != null ? `（${it.kcal} kcal` : '（'}{it.protein != null ? ` / ${it.protein} g）` : '）'}</div>
            ))}
          </div>
          {m.note && <div className="muted">备注：{m.note}</div>}
        </div>
      ))}

      <h2 className="section-title" style={{ marginTop: 16 }}>当日体重</h2>
      {weights.length === 0 && <div className="card empty">这一天还没有体重记录</div>}
      {weights.map((w) => (
        <div key={w.id} className="card row">
          <div className="grow">
            <strong>{w.kg} kg</strong> <span className="muted">（{(w.kg * 2).toFixed(1)} 斤）</span>
            {!w.standard && <span className="badge badge-muted">非标准称</span>}
            {w.note && <div className="muted">{w.note}</div>}
          </div>
          <button className="btn small" onClick={() => openEditWeight(w)}>编辑</button>
          <button className="btn small btn-danger" onClick={() => handleDeleteWeight(w)}>删除</button>
        </div>
      ))}

      {dialog && (
        <RecordDialog
          initial={dialog}
          onSaved={handleSaved}
          onClose={() => { setDialog(null); setEditMeal(null); setEditWeight(null) }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
