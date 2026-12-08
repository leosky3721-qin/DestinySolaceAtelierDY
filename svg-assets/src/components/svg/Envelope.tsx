import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { SvgAssetProps } from './types'

/** 信封：悬浮或点击时封口展开，露出一角信笺。 */
export function Envelope({ className }: SvgAssetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`
  const [open, setOpen] = useState(false)

  const toggle = () => setOpen((v) => !v)
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  }

  return (
    <svg
      className={`env-scene${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
      viewBox="0 0 280 185"
      role="button"
      tabIndex={0}
      aria-pressed={open}
      aria-label={open ? '信封已展开，点击合上' : '信封，点击展开'}
      onClick={toggle}
      onKeyDown={onKeyDown}
    >
      <defs>
        <linearGradient id={id('env')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fdf5e6" />
          <stop offset="1" stopColor="#efdfc3" />
        </linearGradient>
        <linearGradient id={id('letter')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#f6e8cd" />
        </linearGradient>
        <clipPath id={id('peek')}>
          <rect x="0" y="0" width="280" height="58" />
        </clipPath>
      </defs>

      {/* 信封主体 */}
      <rect x="20" y="52" width="240" height="112" rx="6" fill={`url(#${id('env')})`} stroke="#c9a77a" strokeWidth="2" />
      <path d="M20 164 L104 108 M260 164 L176 108" fill="none" stroke="#d8b98e" strokeWidth="1.5" opacity="0.8" />

      {/* 封口：展开时上翻 */}
      <g className="env-flap">
        <path d="M20 58 L140 128 L260 58" fill="#f3e5cb" stroke="#c9a77a" strokeWidth="2" />
      </g>

      {/* 信笺：只在信封上沿以上露出 */}
      <g clipPath={`url(#${id('peek')})`}>
        <g className="env-letter">
          <rect x="42" y="24" width="196" height="96" rx="3" fill={`url(#${id('letter')})`} stroke="#d8b98e" strokeWidth="1.5" />
          <g stroke="#c9a77a" strokeWidth="1.2" opacity="0.65">
            <path d="M60 46 H220" />
            <path d="M60 62 H220" />
            <path d="M60 78 H196" />
          </g>
        </g>
      </g>

      {/* 火漆与系带 */}
      <circle cx="256" cy="88" r="5" fill="none" stroke="#b78a2e" strokeWidth="2" />
      <path d="M256 93 V132" stroke="#b78a2e" strokeWidth="1.6" />
      <path d="M248 132 H264 L260 160 H252 Z" fill="#c9a24a" opacity="0.9" />
      <path d="M252 132 V160 M260 132 V160" stroke="#a9823f" strokeWidth="1" opacity="0.6" />
    </svg>
  )
}
