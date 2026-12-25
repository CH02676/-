import type { RecordDraft } from '../types'

const MEAL_LABELS: Record<string, string> = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' }

type Props = {
  draft: RecordDraft
  status?: 'pending' | 'confirmed' | 'ignored'
  onConfirm: () => void
  onEdit: () => void
  onIgnore: () => void
}

export function RecordCard({ draft, status, onConfirm, onEdit, onIgnore }: Props) {
  return (
    <div className="record-card">
      <div className="record-card-title">
        {!status || status === 'pending' ? '待确认记录' : '记录'}
      </div>
      {draft.type === 'meal' ? (
        <>
          <div className="muted">
            {draft.date} · {MEAL_LABELS[draft.mealType]} · 约 {Math.round(draft.kcal ?? 0)} kcal / 蛋白 {Math.round(draft.protein ?? 0)} g
          </div>
          <ul className="record-items">
            {draft.items.map((it, i) => (
              <li key={i}>
                {it.name}
                {it.kcal != null ? ` · ${it.kcal} kcal` : ''}
                {it.protein != null ? ` · ${it.protein} g` : ''}
              </li>
            ))}
          </ul>
          {draft.note && <div className="muted">备注：{draft.note}</div>}
        </>
      ) : (
        <div className="muted">
          {draft.date} · 体重 {draft.kg} kg（{(draft.kg * 2).toFixed(1)} 斤）
          {draft.standard === false ? ' · 非标准称' : ' · 标准晨称'}
          {draft.note ? ` · ${draft.note}` : ''}
        </div>
      )}
      {status === 'confirmed' && <div className="record-status">✓ 已记入</div>}
      {status === 'ignored' && <div className="record-status muted">已忽略</div>}
      {(!status || status === 'pending') && (
        <div className="row wrap" style={{ marginTop: 8 }}>
          <button className="btn btn-primary small" onClick={onConfirm}>确认入库</button>
          <button className="btn small" onClick={onEdit}>修改</button>
          <button className="btn small" onClick={onIgnore}>忽略</button>
        </div>
      )}
    </div>
  )
}
