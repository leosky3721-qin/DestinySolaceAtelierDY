import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { SvgAssetProps } from './types'

/** 窗棂灯笼：灯笼绕顶部挂钩轻轻摇曳，点击可点亮 / 熄灭。 */
export function WindowLantern({ className }: SvgAssetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`
  const [lit, setLit] = useState(true)

  const toggle = () => setLit((v) => !v)
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  }

  return (
    <svg
      className={`wl-scene${lit ? ' is-lit' : ' is-dim'}${className ? ` ${className}` : ''}`}
      viewBox="0 0 220 520"
      role="button"
      tabIndex={0}
      aria-pressed={lit}
      aria-label={lit ? '窗棂灯笼，点击熄灭' : '窗棂灯笼，点击点亮'}
      onClick={toggle}
      onKeyDown={onKeyDown}
    >
      <defs>
        <linearGradient id={id('frame')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b08a5a" />
          <stop offset="1" stopColor="#8f6c42" />
        </linearGradient>
        <linearGradient id={id('lamp')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6c47e" />
          <stop offset="0.5" stopColor="#ef9c47" />
          <stop offset="1" stopColor="#e07f33" />
        </linearGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0" stopColor="#ffbd68" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffbd68" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 窗棂 */}
      <rect x="24" y="20" width="172" height="480" fill="#f8ecd8" stroke={`url(#${id('frame')})`} strokeWidth="6" />
      <rect x="44" y="40" width="132" height="440" fill="#fbf2e1" stroke="#c9a77a" strokeWidth="2" />
      <g stroke="#c9a77a" strokeWidth="2" opacity="0.75">
        <path d="M44 110 H176" />
        <path d="M44 180 H176" />
        <path d="M44 250 H176" />
        <path d="M44 320 H176" />
        <path d="M44 390 H176" />
        <path d="M88 40 V480" />
        <path d="M132 40 V480" />
      </g>
      <g stroke="#b08a5a" strokeWidth="1" opacity="0.5">
        <path d="M44 75 H176" />
        <path d="M44 145 H176" />
        <path d="M44 215 H176" />
        <path d="M44 285 H176" />
        <path d="M44 355 H176" />
        <path d="M44 425 H176" />
      </g>

      {/* 灯笼光晕 */}
      <circle className="wl-halo" cx="110" cy="200" r="86" fill={`url(#${id('halo')})`} />

      {/* 悬挂灯笼（绕顶部挂钩摇曳） */}
      <g className="wl-hang">
        <path d="M110 40 V112" stroke="#8f6c42" strokeWidth="3" />
        <rect x="96" y="112" width="28" height="12" rx="4" fill="#a9552f" />
        <ellipse cx="110" cy="200" rx="44" ry="62" fill={`url(#${id('lamp')})`} stroke="#c46a3f" strokeWidth="2" />
        <g stroke="#b85a2e" strokeWidth="1.4" fill="none" opacity="0.65">
          <path d="M110 138 V262" />
          <path d="M82 148 Q102 200 82 252" />
          <path d="M96 142 Q110 200 96 258" />
          <path d="M124 142 Q110 200 124 258" />
          <path d="M138 148 Q118 200 138 252" />
        </g>
        <rect x="96" y="258" width="28" height="10" rx="3" fill="#a9552f" />
        <path d="M110 268 V292" stroke="#a9552f" strokeWidth="2" />
        <path d="M104 292 Q110 306 116 292" fill="#c46a3f" />
        <path d="M110 300 V318" stroke="#c46a3f" strokeWidth="2" />
      </g>
    </svg>
  )
}
