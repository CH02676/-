import { useEffect, useState } from 'react'
import ChatPage from './pages/ChatPage'
import RecordsPage from './pages/RecordsPage'
import TrendsPage from './pages/TrendsPage'
import SettingsPage from './pages/SettingsPage'
import Onboarding from './pages/Onboarding'
import { getSetting } from './services/db'

type Tab = 'chat' | 'records' | 'trends' | 'settings'

const TABS: { key: Tab; label: string }[] = [
  { key: 'chat', label: '对话' },
  { key: 'records', label: '记录' },
  { key: 'trends', label: '趋势' },
  { key: 'settings', label: '设置' },
]

function TabIcon({ name }: { name: Tab }) {
  const common = {
    viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  }
  if (name === 'chat') {
    return (
      <svg {...common}>
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H9l-4 3v-4.2A7.5 7.5 0 0 1 4.5 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5z" />
        <path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01" />
      </svg>
    )
  }
  if (name === 'records') {
    return (
      <svg {...common}>
        <path d="M4 12h16a8 8 0 0 1-16 0z" />
        <path d="M8 8.5c0-1.2.8-1.6.8-2.8M12 8.5c0-1.2.8-1.6.8-2.8M16 8.5c0-1.2.8-1.6.8-2.8" />
      </svg>
    )
  }
  if (name === 'trends') {
    return (
      <svg {...common}>
        <path d="M4 5v14h16" />
        <path d="M7.5 15l3.5-3.5 3 3 4.5-5.5" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('chat')
  const [ready, setReady] = useState<boolean | null>(null)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    getSetting('onboarded', false)
      .then((v) => { if (!cancelled) setReady(Boolean(v)) })
      .catch((e) => {
        if (!cancelled) setLoadError(e?.message || '未知错误')
      })
    return () => { cancelled = true }
  }, [attempt])

  if (loadError) {
    return (
      <div className="app">
        <main className="page" style={{ paddingBottom: 24 }}>
          <div className="card">
            <h1 className="page-title">无法访问本地数据库</h1>
            <p>无法访问本地数据库（{loadError}）。请检查浏览器是否处于隐私模式，或允许网站存储数据后重试。</p>
            <button
              className="btn btn-primary"
              onClick={() => {
                setLoadError('')
                setReady(null)
                setAttempt((n) => n + 1)
              }}
            >
              重试
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (ready === null) {
    return (
      <div className="app">
        <main className="page"><p className="empty">加载中…</p></main>
      </div>
    )
  }

  if (!ready) {
    return (
      <div className="app">
        <main className="page" style={{ paddingBottom: 24 }}>
          <Onboarding onDone={() => setReady(true)} />
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      <main className="page">
        {tab === 'chat' && <ChatPage />}
        {tab === 'records' && <RecordsPage />}
        {tab === 'trends' && <TrendsPage />}
        {tab === 'settings' && <SettingsPage />}
      </main>
      <nav className="bottom-nav">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={tab === t.key ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab(t.key)}
          >
            <span className="nav-icon"><TabIcon name={t.key} /></span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
