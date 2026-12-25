import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { resetDb, put, getOne, getAll, del, getSetting, setSetting, clearStore } from './db'

describe('db', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('put / getOne / getAll / del', async () => {
    await put('meals', { id: 'm1', date: '2026-12-24', kcal: 500 })
    await put('meals', { id: 'm2', date: '2026-12-24', kcal: 600 })
    expect((await getOne<{ kcal: number }>('meals', 'm1'))?.kcal).toBe(500)
    expect((await getAll('meals')).length).toBe(2)
    await del('meals', 'm1')
    expect(await getOne('meals', 'm1')).toBeUndefined()
  })

  it('setting 读写与默认值', async () => {
    expect(await getSetting('targets', 'fallback')).toBe('fallback')
    await setSetting('targets', { kcalMin: 2000 })
    expect(await getSetting('targets', null)).toEqual({ kcalMin: 2000 })
    await clearStore('settings')
    expect(await getSetting('targets', 'gone')).toBe('gone')
  })

  it('打开失败会清掉缓存的 Promise，后续可重试', async () => {
    vi.stubGlobal('indexedDB', {
      open: () => {
        const req: any = {}
        setTimeout(() => { req.error = new Error('denied'); req.onerror?.() }, 0)
        return req
      },
    })
    try {
      await expect(getSetting('k', 'fb')).rejects.toThrow('denied')
    } finally {
      vi.unstubAllGlobals()
    }
    expect(await getSetting('k', 'fb')).toBe('fb')
  })

  it('indexedDB.open 同步抛错时也能重试', async () => {
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('blocked') } })
    try {
      await expect(getAll('meals')).rejects.toThrow('blocked')
    } finally {
      vi.unstubAllGlobals()
    }
    expect(await getAll('meals')).toEqual([])
  })
})
