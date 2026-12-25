// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import SettingsPage from './SettingsPage'
import { resetDb } from '../services/db'

describe('SettingsPage', () => {
  beforeEach(async () => { await resetDb() })
  afterEach(cleanup)

  it('加载后显示默认模型（不暴露 chh 配置与密钥）与默认目标', async () => {
    render(<SettingsPage />)
    expect(await screen.findByText('默认模型')).toBeTruthy()
    expect(screen.queryByText('deepseek/deepseek-v4.1-flash')).toBeNull()
    expect(screen.queryByText('chh')).toBeNull()
    expect(screen.queryByText('https://api.commandcode.ai/provider/v1')).toBeNull()
    const kcalMin = (await screen.findByLabelText('热量下限')) as HTMLInputElement
    expect(kcalMin.value).toBe('2000')
  })

  it('导出后显示只读备份文本面板，可复制并关闭', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<SettingsPage />)
    await screen.findByText('默认模型')
    fireEvent.click(screen.getByRole('button', { name: '导出备份（JSON）' }))
    const ta = (await screen.findByLabelText('备份内容')) as HTMLTextAreaElement
    expect(ta.value).toContain('"app": "diet-advisor"')
    expect(ta.readOnly).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '复制' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('diet-advisor')))
    fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    expect(screen.queryByLabelText('备份内容')).toBeNull()
  })
})
