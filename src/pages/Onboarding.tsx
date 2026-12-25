import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { DEFAULT_PROVIDERS, getProviders, saveProviders, setActiveProviderId } from '../services/recordService'
import { testConnection } from '../services/aiClient'
import { importRulesDoc } from '../services/transferService'
import { setSetting } from '../services/db'
import type { ProviderConfig } from '../types'

const NEED_KEY = !DEFAULT_PROVIDERS[0].apiKey.trim()

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const [key, setKey] = useState('')
  const [testMsg, setTestMsg] = useState('')
  const [testing, setTesting] = useState(false)
  const [importMsg, setImportMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function saveKey(): Promise<boolean> {
    const apiKey = key.trim()
    if (!apiKey) {
      setTestMsg('请先填写 API 密钥')
      return false
    }
    const base = DEFAULT_PROVIDERS[0]
    const next: ProviderConfig = { ...base, apiKey }
    const existing = await getProviders()
    const list = existing.some((p) => p.id === next.id)
      ? existing.map((p) => (p.id === next.id ? next : p))
      : [next, ...existing]
    await saveProviders(list)
    await setActiveProviderId(next.id)
    return true
  }

  async function runTest() {
    const apiKey = key.trim()
    if (!apiKey) {
      setTestMsg('请先填写 API 密钥')
      return
    }
    setTesting(true)
    setTestMsg('')
    try {
      const r = await testConnection({ ...DEFAULT_PROVIDERS[0], apiKey })
      setTestMsg(r.message)
    } finally {
      setTesting(false)
    }
  }

  async function onPickDoc(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const text = await f.text()
    try {
      const r = await importRulesDoc(text)
      setImportMsg(`已导入 ${r.weights} 条体重、${r.meals} 条饮食记录`)
    } catch (err: any) {
      setImportMsg(err?.message ?? '导入失败')
    }
  }

  async function finish() {
    await setSetting('onboarded', true)
    onDone()
  }

  const importStep = NEED_KEY ? 2 : 1

  if (step === 0) {
    return (
      <div className="onboarding">
        <h1 className="page-title">减脂饮食顾问</h1>
        <p>你的专属减脂饮食顾问，装在手机里随时用。</p>
        <ul className="muted onboarding-list">
          <li>问「今天吃什么」，按你的档案和预算给方案</li>
          <li>拍一张饭菜照片，估算热量和蛋白并帮你记录</li>
          <li>记录体重、看趋势</li>
          <li>所有数据保存在这台手机本地</li>
        </ul>
        <button className="btn btn-primary" onClick={() => setStep(NEED_KEY ? 1 : importStep)}>开始使用</button>
      </div>
    )
  }

  if (step === 1 && NEED_KEY) {
    return (
      <div className="onboarding">
        <h1 className="page-title">接入 AI 模型</h1>
        <p className="muted">默认使用内置的模型接口，只需要填一次你的 API 密钥，之后在设置里也可以更换模型。</p>
        <label className="field-label">API 密钥
          <input
            className="input"
            type="password"
            autoComplete="off"
            placeholder="粘贴你的 API 密钥"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </label>
        {testMsg && <p className="muted test-msg">{testMsg}</p>}
        <div className="row wrap" style={{ marginTop: 10 }}>
          <button className="btn" disabled={testing || !key.trim()} onClick={() => void runTest()}>
            {testing ? '测试中…' : '测试连接'}
          </button>
          <button className="btn btn-primary grow" disabled={!key.trim()} onClick={() => { void saveKey().then((ok) => { if (ok) setStep(importStep) }) }}>
            保存并继续
          </button>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn grow" onClick={() => setStep(importStep)}>先跳过，稍后在设置里填写</button>
        </div>
      </div>
    )
  }

  return (
    <div className="onboarding">
      <h1 className="page-title">导入历史记录（可选）</h1>
      <p className="muted">如果有电脑上那份「职责说明.md」，可以把里面的体重和饮食记录一次导进来。以后也能在设置页再次导入。</p>
      <button className="btn" onClick={() => fileRef.current?.click()}>选择 职责说明.md</button>
      <input ref={fileRef} type="file" accept=".md,text/markdown,text/plain" hidden onChange={onPickDoc} />
      {importMsg && <p className="muted test-msg">{importMsg}</p>}
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn grow" onClick={() => void finish()}>跳过</button>
        <button className="btn btn-primary grow" onClick={() => void finish()}>完成，开始使用</button>
      </div>
    </div>
  )
}
