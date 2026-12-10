import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { SvgAssetProps } from './types'

/** 书签：点击或回车翻面，正面是朱红书封，背面题「解忧」二字。 */
export function Bookmark({ className }: SvgAssetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`
  const [flipped, setFlipped] = useState(false)

  const toggle = () => setFlipped((v) => !v)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  }

  return (
    <div
      className={`bm-scene${flipped ? ' is-flipped' : ''}${className ? ` ${className}` : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={flipped ? '书签背面，点击翻回正面' : '书签正面，点击翻面'}
      onClick={toggle}
      onKeyDown={onKeyDown}
    >
      <div className="bm-inner">
        {/* 正面 */}
        <div className="bm-face bm-front">
          <svg viewBox="0 0 185 195" role="img" aria-label="朱红书签正面">
            <defs>
              <linearGradient id={id('cover')} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#b64734" />
                <stop offset="1" stopColor="#8f2f24" />
              </linearGradient>
            </defs>
            <rect x="26" y="38" width="108" height="126" rx="9" fill={`url(#${id('cover')})`} stroke="#7a261d" strokeWidth="2" />
            <rect x="38" y="50" width="84" height="102" rx="5" fill="none" stroke="#d9a441" strokeWidth="2" />
            <g stroke="#d9a441" strokeWidth="2.2" opacity="0.9" fill="none">
              <path d="M56 74 H104" />
              <path d="M56 92 H104" />
              <path d="M56 110 H92" />
            </g>
            <g stroke="#d9a441" strokeWidth="1.4" opacity="0.6" fill="none">
              <path d="M44 64 H116" />
              <path d="M44 136 H116" />
            </g>
            <circle cx="128" cy="54" r="7" fill="none" stroke="#c9a24a" strokeWidth="2.4" />
            <path d="M128 61 V86" stroke="#c9a24a" strokeWidth="1.8" />
            <path d="M120 86 H136 L132 152 H124 Z" fill="#b64734" opacity="0.95" />
            <path d="M124 86 V152 M132 86 V152" stroke="#8f2f24" strokeWidth="1" opacity="0.7" />
            <path d="M124 152 V176 M128 152 V180 M132 152 V176" stroke="#b64734" strokeWidth="1.6" />
          </svg>
        </div>

        {/* 背面 */}
        <div className="bm-face bm-back">
          <svg viewBox="0 0 185 195" role="img" aria-label="朱红书签背面，题解忧二字">
            <defs>
              <linearGradient id={id('back')} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#a83b2b" />
                <stop offset="1" stopColor="#7f281f" />
              </linearGradient>
            </defs>
            <rect x="26" y="38" width="108" height="126" rx="9" fill={`url(#${id('back')})`} stroke="#7a261d" strokeWidth="2" />
            <rect x="38" y="50" width="84" height="102" rx="5" fill="none" stroke="#d9a441" strokeWidth="2" />
            <text
              x="80"
              y="88"
              textAnchor="middle"
              fontSize="34"
              fill="#f0d089"
              fontFamily="'Noto Serif SC', 'Songti SC', SimSun, serif"
              letterSpacing="6"
            >
              解
            </text>
            <text
              x="80"
              y="134"
              textAnchor="middle"
              fontSize="34"
              fill="#f0d089"
              fontFamily="'Noto Serif SC', 'Songti SC', SimSun, serif"
              letterSpacing="6"
            >
              忧
            </text>
            <circle cx="128" cy="54" r="7" fill="none" stroke="#c9a24a" strokeWidth="2.4" />
            <path d="M128 61 V86" stroke="#c9a24a" strokeWidth="1.8" />
            <path d="M124 152 V176 M128 152 V180 M132 152 V176" stroke="#b64734" strokeWidth="1.6" />
          </svg>
        </div>
      </div>
    </div>
  )
}
