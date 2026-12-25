// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import App from './App'
import { resetDb, setSetting } from './services/db'

describe('App', () => {
  beforeEach(async () => { await resetDb() })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('未完成引导时显示引导页', async () => {
    render(<App />)
    expect(await screen.findByText('开始使用')).toBeTruthy()
  })

  it('完成引导后默认显示对话页，点击底部导航可切换', async () => {
    await setSetting('onboarded', true)
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: '饮食顾问' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /设置/ }))
    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeTruthy()
    // 等设置页的异步加载完成，避免遗留的数据库访问影响后续用例
    expect(await screen.findByText('个人档案')).toBeTruthy()
  })

  it('IndexedDB 不可用时显示错误提示页，重试后可恢复', async () => {
    await resetDb()
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('denied') } })
    render(<App />)
    expect(await screen.findByText('无法访问本地数据库')).toBeTruthy()
    expect(screen.getByText(/隐私模式/)).toBeTruthy()
    vi.unstubAllGlobals()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('开始使用')).toBeTruthy()
  })
})
