import { useId } from 'react'
import type { SvgAssetProps } from './types'

/** 淡墨远山：三层山影随悬浮缓缓横移，形成视差与云雾感。 */
export function Mountains({ className }: SvgAssetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`

  return (
    <svg
      className={className}
      viewBox="0 0 750 300"
      role="img"
      aria-label="淡墨远山"
    >
      <defs>
        <linearGradient id={id('far')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a9a8c" stopOpacity="0.22" />
          <stop offset="1" stopColor="#8a9a8c" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={id('near')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d6b5f" stopOpacity="0.2" />
          <stop offset="1" stopColor="#5d6b5f" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <g className="mtn-layer mtn-layer--far">
        <path
          d="M0 236 Q86 118 170 200 Q244 130 330 214 Q416 140 500 220 Q578 160 660 224 Q708 196 750 232 V300 H0 Z"
          fill={`url(#${id('far')})`}
        />
      </g>
      <g className="mtn-layer mtn-layer--near">
        <path
          d="M0 262 Q90 200 176 240 Q258 186 342 254 Q432 200 520 260 Q596 218 676 262 Q714 242 750 262 V300 H0 Z"
          fill={`url(#${id('near')})`}
        />
      </g>
      <g className="mtn-layer mtn-layer--mist">
        <path
          d="M0 286 Q120 246 240 278 Q360 246 480 282 Q600 252 720 284 Q736 276 750 282 V300 H0 Z"
          fill="#e8dccb"
          opacity="0.45"
        />
      </g>
    </svg>
  )
}
