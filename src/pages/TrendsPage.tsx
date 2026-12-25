import { useEffect, useState } from 'react'
import { addDays, dateList, todayStr } from '../services/date'
import { DEFAULT_TARGETS, getTargets, listAllMeals, listWeights } from '../services/recordService'
import { buildDaySummaries, lastStandardWeight } from '../services/statsService'
import { BarChart, WeightChart } from '../components/Charts'
import type { Meal, Targets, Weight } from '../types'

export default function TrendsPage() {
  const [range, setRange] = useState<14 | 30>(14)
  const [meals, setMeals] = useState<Meal[]>([])
  const [weights, setWeights] = useState<Weight[]>([])
  const [targets, setTargets] = useState<Targets>(DEFAULT_TARGETS)

  async function load() {
    const [ms, ws, ts] = await Promise.all([listAllMeals(), listWeights(), getTargets()])
    setMeals(ms)
    setWeights(ws)
    setTargets(ts)
  }
  useEffect(() => { void load() }, [])

  const today = todayStr()
  const dates = dateList(addDays(today, -(range - 1)), today)
  const summaries = buildDaySummaries(meals, dates)
  const firstDate = dates[0]
  const weightPoints = weights
    .filter((w) => w.date >= firstDate && w.date <= today)
    .map((w) => ({ date: w.date, kg: w.kg, standard: w.standard }))
  const lastStd = lastStandardWeight(weights)

  return (
    <div>
      <h1 className="page-title">趋势</h1>

      <div className="row" style={{ marginBottom: 10 }}>
        <button className={range === 14 ? 'btn btn-primary' : 'btn'} onClick={() => setRange(14)}>近 14 天</button>
        <button className={range === 30 ? 'btn btn-primary' : 'btn'} onClick={() => setRange(30)}>近 30 天</button>
      </div>

      <section className="card">
        <h2 className="section-title">体重（kg）</h2>
        {lastStd && <p className="muted">最近标准晨称：{lastStd.date} · {lastStd.kg} kg（{(lastStd.kg * 2).toFixed(1)} 斤）</p>}
        <WeightChart points={weightPoints} />
        <p className="muted">实心点＝标准晨称，空心点＝非标准称</p>
      </section>

      <section className="card">
        <h2 className="section-title">每日热量（kcal）</h2>
        <BarChart data={summaries.map((s) => ({ date: s.date, value: s.kcal }))} low={targets.kcalMin} high={targets.kcalMax} unit="kcal" />
        <p className="muted">绿色带为目标区间 {targets.kcalMin}–{targets.kcalMax}</p>
      </section>

      <section className="card">
        <h2 className="section-title">每日蛋白（g）</h2>
        <BarChart data={summaries.map((s) => ({ date: s.date, value: s.protein }))} low={targets.proteinMin} high={targets.proteinMax} unit="g" />
        <p className="muted">绿色带为目标区间 {targets.proteinMin}–{targets.proteinMax} g</p>
      </section>
    </div>
  )
}
