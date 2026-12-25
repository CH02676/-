import { useEffect, useRef, useState } from 'react'

type Props = {
  thinking: string
  streaming: boolean
}

export function ThinkingPanel({ thinking, streaming }: Props) {
  const [open, setOpen] = useState(streaming)
  const wasStreaming = useRef(streaming)

  useEffect(() => {
    if (wasStreaming.current && !streaming) setOpen(false)
    wasStreaming.current = streaming
  }, [streaming])

  if (!thinking) return null

  return (
    <details
      className="thinking-box"
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
    >
      <summary>{streaming ? '思考中…' : '思考过程'}</summary>
      <div className="thinking-body">{thinking}</div>
    </details>
  )
}
