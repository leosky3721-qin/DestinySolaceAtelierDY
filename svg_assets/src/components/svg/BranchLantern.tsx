import { useId } from 'react'
import type { SvgAssetProps } from './types'

/** 枝条灯笼：两盏灯笼异相摇曳，叶片随风轻颤。 */
export function BranchLantern({ className }: SvgAssetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`

  return (
    <svg
      className={className}
      viewBox="0 0 300 460"
      role="img"
      aria-label="枝条灯笼"
    >
      <defs>
        <linearGradient id={id('lamp')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f8cb8a" />
          <stop offset="0.5" stopColor="#f0a04a" />
          <stop offset="1" stopColor="#e07f33" />
        </linearGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0" stopColor="#ffc270" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffc270" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 枝条 */}
      <path
        d="M300 20 Q240 60 208 104 Q172 150 120 176 Q84 194 58 214"
        fill="none"
        stroke="#6b4b34"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M236 46 Q210 96 176 118" fill="none" stroke="#6b4b34" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M150 158 Q120 130 90 128" fill="none" stroke="#6b4b34" strokeWidth="3" strokeLinecap="round" />
      <path d="M120 176 Q104 214 94 250" fill="none" stroke="#6b4b34" strokeWidth="2.5" strokeLinecap="round" />

      {/* 叶片 */}
      <g className="bl-leaves" fill="#7f9271">
        <ellipse cx="246" cy="78" rx="10" ry="24" transform="rotate(38 246 78)" />
        <ellipse cx="214" cy="54" rx="9" ry="22" transform="rotate(-18 214 54)" />
        <ellipse cx="188" cy="106" rx="10" ry="24" transform="rotate(42 188 106)" />
        <ellipse cx="160" cy="118" rx="9" ry="21" transform="rotate(-30 160 118)" />
        <ellipse cx="132" cy="146" rx="9" ry="22" transform="rotate(34 132 146)" />
        <ellipse cx="106" cy="138" rx="8" ry="20" transform="rotate(-42 106 138)" />
        <ellipse cx="82" cy="190" rx="8" ry="19" transform="rotate(26 82 190)" />
        <ellipse cx="64" cy="204" rx="8" ry="18" transform="rotate(-24 64 204)" />
      </g>
      <g className="bl-leaves bl-leaves--light" fill="#a9b39a" opacity="0.85">
        <ellipse cx="230" cy="96" rx="7" ry="16" transform="rotate(52 230 96)" />
        <ellipse cx="174" cy="136" rx="7" ry="16" transform="rotate(-12 174 136)" />
        <ellipse cx="118" cy="160" rx="7" ry="15" transform="rotate(48 118 160)" />
      </g>

      {/* 果实 */}
      <g fill="#d9a441">
        <circle cx="228" cy="120" r="4" />
        <circle cx="204" cy="134" r="3.4" />
        <circle cx="180" cy="92" r="3.6" />
        <circle cx="152" cy="166" r="3.4" />
        <circle cx="128" cy="128" r="3.2" />
        <circle cx="98" cy="176" r="3" />
        <circle cx="256" cy="110" r="3" />
      </g>

      {/* 灯笼 */}
      <g className="bl-lantern bl-lantern--a">
        <path d="M94 250 V286" stroke="#8f6c42" strokeWidth="2" />
        <circle className="bl-halo" cx="94" cy="326" r="48" fill={`url(#${id('halo')})`} />
        <rect x="86" y="286" width="16" height="8" rx="3" fill="#a9552f" />
        <ellipse cx="94" cy="326" rx="24" ry="34" fill={`url(#${id('lamp')})`} stroke="#c46a3f" strokeWidth="1.5" />
        <path
          d="M94 292 V360M82 298 Q94 326 82 354M106 298 Q94 326 106 354"
          stroke="#b85a2e"
          strokeWidth="1"
          fill="none"
          opacity="0.6"
        />
        <rect x="86" y="356" width="16" height="7" rx="2" fill="#a9552f" />
        <path d="M94 363 V378" stroke="#a9552f" strokeWidth="2" />
      </g>
      <g className="bl-lantern bl-lantern--b">
        <path d="M252 128 V170" stroke="#8f6c42" strokeWidth="2" />
        <circle className="bl-halo" cx="252" cy="208" r="40" fill={`url(#${id('halo')})`} />
        <rect x="245" y="170" width="14" height="7" rx="2" fill="#a9552f" />
        <ellipse cx="252" cy="208" rx="20" ry="29" fill={`url(#${id('lamp')})`} stroke="#c46a3f" strokeWidth="1.4" />
        <path
          d="M252 179 V237M241 184 Q252 208 241 232M263 184 Q252 208 263 232"
          stroke="#b85a2e"
          strokeWidth="1"
          fill="none"
          opacity="0.6"
        />
        <rect x="245" y="233" width="14" height="6" rx="2" fill="#a9552f" />
        <path d="M252 239 V253" stroke="#a9552f" strokeWidth="2" />
      </g>
    </svg>
  )
}
