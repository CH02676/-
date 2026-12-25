// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { RecordCard } from './RecordCard'

afterEach(cleanup)

describe('RecordCard', () => {
  const draft = { type: 'meal' as const, date: '2026-12-24', mealType: 'lunch' as const, items: [{ name: '清蒸鱼', kcal: 180, protein: 27 }], kcal: 180, protein: 27, note: '' }

  it('待确认时显示内容与三个按钮', () => {
    const onConfirm = vi.fn()
    render(<RecordCard draft={draft} status="pending" onConfirm={onConfirm} onEdit={() => {}} onIgnore={() => {}} />)
    expect(screen.getByText('待确认记录')).toBeTruthy()
    expect(screen.getByText('清蒸鱼 · 180 kcal · 27 g')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '确认入库' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('已确认后不再显示按钮', () => {
    render(<RecordCard draft={draft} status="confirmed" onConfirm={() => {}} onEdit={() => {}} onIgnore={() => {}} />)
    expect(screen.getByText('记录')).toBeTruthy()
    expect(screen.getByText('✓ 已记入')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '确认入库' })).toBeNull()
  })
})
