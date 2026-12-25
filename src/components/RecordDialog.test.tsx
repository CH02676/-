// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import { RecordDialog } from './RecordDialog'

afterEach(cleanup)

describe('RecordDialog', () => {
  it('餐食：保存时按明细求和', () => {
    const onSaved = vi.fn()
    render(
      <RecordDialog
        initial={{ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '鱼', kcal: 180, protein: 27 }, { name: '米饭', kcal: 235, protein: 5 }], kcal: null, protein: null }}
        onSaved={onSaved}
        onClose={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ type: 'meal', kcal: 415, protein: 32 }))
  })

  it('体重：斤换算成 kg', () => {
    const onSaved = vi.fn()
    render(
      <RecordDialog
        initial={{ type: 'weight', date: '2026-12-24', kg: 79.1, standard: true, note: '' }}
        onSaved={onSaved}
        onClose={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '斤' }))
    const input = screen.getByLabelText('体重数值') as HTMLInputElement
    fireEvent.change(input, { target: { value: '158' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ type: 'weight', kg: 79 }))
  })

  it('份量按钮按基准换算热量与蛋白，可切回 1 份', () => {
    const onSaved = vi.fn()
    render(
      <RecordDialog
        initial={{ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '清蒸鱼', kcal: 180, protein: 27 }], kcal: null, protein: null }}
        onSaved={onSaved}
        onClose={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '半份' }))
    expect(screen.getByText('合计约 90 kcal / 13.5 g 蛋白')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '1.5份' }))
    expect(screen.getByText('合计约 270 kcal / 40.5 g 蛋白')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({
      items: [expect.objectContaining({ kcal: 270, protein: 40.5 })],
      kcal: 270,
      protein: 40.5,
    }))
  })

  it('名称为空时给出错误提示且不保存', () => {
    const onSaved = vi.fn()
    render(
      <RecordDialog
        initial={{ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '', kcal: null, protein: null }], kcal: null, protein: null }}
        onSaved={onSaved}
        onClose={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByText('请至少填写一样食物')).toBeTruthy()
  })

  it('新增体重（kg=0）时输入框为空', () => {
    render(
      <RecordDialog
        initial={{ type: 'weight', date: '2026-12-24', kg: 0, standard: true, note: '' }}
        onSaved={vi.fn()}
        onClose={() => {}}
      />,
    )
    const input = screen.getByLabelText('体重数值') as HTMLInputElement
    expect(input.value).toBe('')
  })

  it('保存中禁用按钮并防止重复提交；失败时显示错误并恢复可保存', async () => {
    let rejectFn: (e: any) => void = () => {}
    const onSaved = vi.fn(() => new Promise<void>((_, reject) => { rejectFn = reject }))
    render(
      <RecordDialog
        initial={{ type: 'meal', date: '2026-12-24', mealType: 'lunch', items: [{ name: '鱼', kcal: 180, protein: 27 }], kcal: null, protein: null }}
        onSaved={onSaved}
        onClose={() => {}}
      />,
    )
    const saveBtn = screen.getByRole('button', { name: '保存' })
    fireEvent.click(saveBtn)
    fireEvent.click(saveBtn)
    expect(onSaved).toHaveBeenCalledTimes(1)
    const savingBtn = screen.getByRole('button', { name: '保存中…' }) as HTMLButtonElement
    expect(savingBtn.disabled).toBe(true)
    expect((screen.getByRole('button', { name: '取消' }) as HTMLButtonElement).disabled).toBe(true)

    await act(async () => { rejectFn(new Error('磁盘已满')) })
    expect(await screen.findByText('保存失败：磁盘已满')).toBeTruthy()
    const retryBtn = screen.getByRole('button', { name: '保存' }) as HTMLButtonElement
    expect(retryBtn.disabled).toBe(false)
  })
})
