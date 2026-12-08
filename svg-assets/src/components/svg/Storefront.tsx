import { useId } from 'react'
import type { SvgAssetProps } from './types'

/** 店面主视觉：屋檐、灯笼、木桌茶具、折扇与卷轴。灯笼可随悬浮摇曳。 */
export function Storefront({ className }: SvgAssetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`

  return (
    <svg
      className={className}
      viewBox="0 0 640 440"
      role="img"
      aria-label="命运解忧馆店面主视觉"
    >
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9ecd6" />
          <stop offset="1" stopColor="#e8d2b0" />
        </linearGradient>
        <linearGradient id={id('roof')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b5544" />
          <stop offset="1" stopColor="#4d3d32" />
        </linearGradient>
        <linearGradient id={id('door')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4c98c" />
          <stop offset="1" stopColor="#d2935a" />
        </linearGradient>
        <linearGradient id={id('paper')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fdf3df" />
          <stop offset="1" stopColor="#f2dfc0" />
        </linearGradient>
        <radialGradient id={id('glow')}>
          <stop offset="0" stopColor="#ffb95e" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb95e" stopOpacity="0" />
        </radialGradient>
        <pattern
          id={id('lattice')}
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
        >
          <rect width="18" height="18" fill="#f8e7c8" />
          <path
            d="M0 0H18M0 9H18M0 0V18M9 0V18"
            stroke="#a67a4d"
            strokeWidth="1.2"
            opacity="0.7"
          />
        </pattern>
      </defs>

      {/* 远山 */}
      <path
        d="M0 250 Q70 150 140 210 Q200 160 260 225 Q330 165 400 230 Q470 180 540 238 Q590 210 640 250 V300 H0 Z"
        fill="#8a9a8c"
        opacity="0.16"
      />
      <path
        d="M0 278 Q90 218 180 258 Q260 222 340 268 Q430 232 520 272 Q580 250 640 276 V320 H0 Z"
        fill="#5d6b5f"
        opacity="0.12"
      />

      {/* 屋顶 */}
      <path d="M82 196 Q320 104 558 196 L536 216 Q320 138 104 216 Z" fill={`url(#${id('roof')})`} />
      <path d="M82 196 Q56 190 44 166 Q78 178 106 184 Z" fill="#5a4638" />
      <path d="M558 196 Q584 190 596 166 Q562 178 534 184 Z" fill="#5a4638" />
      <g stroke="#8b735c" strokeWidth="2" opacity="0.35" fill="none">
        <path d="M128 160 Q320 124 512 160" />
        <path d="M112 178 Q320 138 528 178" />
        <path d="M96 194 Q320 154 544 194" />
      </g>
      <g stroke="#3f322a" strokeWidth="1.4" opacity="0.28">
        <path d="M150 152 L140 194" />
        <path d="M196 145 L188 188" />
        <path d="M244 139 L238 183" />
        <path d="M292 136 L288 180" />
        <path d="M340 135 L338 179" />
        <path d="M388 136 L390 180" />
        <path d="M436 139 L440 183" />
        <path d="M484 145 L490 188" />
        <path d="M528 152 L538 194" />
      </g>

      {/* 墙体与柱 */}
      <rect
        x="118"
        y="196"
        width="404"
        height="166"
        rx="4"
        fill={`url(#${id('wall')})`}
        stroke="#b08a5a"
        strokeWidth="2"
      />
      <rect x="118" y="196" width="16" height="166" fill="#7f5a3c" />
      <rect x="506" y="196" width="16" height="166" fill="#7f5a3c" />
      <rect x="134" y="196" width="372" height="10" fill="#8a6647" />
      <rect x="134" y="352" width="372" height="10" fill="#8a6647" />

      {/* 门洞与暖光 */}
      <rect x="238" y="208" width="164" height="148" fill={`url(#${id('door')})`} />
      <path d="M238 208 H402 V356 H238 Z" fill="none" stroke="#6e4a2d" strokeWidth="3" />
      <g stroke="#8a5a34" strokeWidth="1.3" opacity="0.6">
        <path d="M238 260 H402" />
        <path d="M238 312 H402" />
        <path d="M278 208 V356" />
        <path d="M320 208 V356" />
        <path d="M362 208 V356" />
      </g>

      {/* 左右窗棂 */}
      <rect
        x="144"
        y="212"
        width="74"
        height="128"
        fill={`url(#${id('lattice')})`}
        stroke="#8a6647"
        strokeWidth="3"
      />
      <rect
        x="422"
        y="212"
        width="74"
        height="128"
        fill={`url(#${id('lattice')})`}
        stroke="#8a6647"
        strokeWidth="3"
      />

      {/* 灯笼 */}
      <g className="sf-lantern sf-lantern--1">
        <path d="M212 200 V216" stroke="#6e4a2d" strokeWidth="2" />
        <circle className="sf-halo" cx="212" cy="246" r="34" fill={`url(#${id('glow')})`} />
        <ellipse cx="212" cy="246" rx="15" ry="21" fill="#f0a04a" stroke="#c46a3f" strokeWidth="1.4" />
        <path
          d="M212 225 V267M203 228 Q212 246 221 228M203 264 Q212 246 221 264"
          stroke="#c46a3f"
          strokeWidth="1"
          fill="none"
          opacity="0.7"
        />
        <path d="M212 267 V280" stroke="#a9552f" strokeWidth="2" />
      </g>
      <g className="sf-lantern sf-lantern--2">
        <path d="M320 198 V220" stroke="#6e4a2d" strokeWidth="2" />
        <circle className="sf-halo" cx="320" cy="258" r="44" fill={`url(#${id('glow')})`} />
        <ellipse cx="320" cy="258" rx="20" ry="27" fill="#f2a54e" stroke="#c46a3f" strokeWidth="1.5" />
        <path
          d="M320 231 V285M308 234 Q320 258 332 234M308 282 Q320 258 332 282"
          stroke="#c46a3f"
          strokeWidth="1"
          fill="none"
          opacity="0.7"
        />
        <path d="M320 285 V300" stroke="#a9552f" strokeWidth="2" />
      </g>
      <g className="sf-lantern sf-lantern--3">
        <path d="M428 200 V216" stroke="#6e4a2d" strokeWidth="2" />
        <circle className="sf-halo" cx="428" cy="246" r="34" fill={`url(#${id('glow')})`} />
        <ellipse cx="428" cy="246" rx="15" ry="21" fill="#f0a04a" stroke="#c46a3f" strokeWidth="1.4" />
        <path
          d="M428 225 V267M419 228 Q428 246 437 228M419 264 Q428 246 437 264"
          stroke="#c46a3f"
          strokeWidth="1"
          fill="none"
          opacity="0.7"
        />
        <path d="M428 267 V280" stroke="#a9552f" strokeWidth="2" />
      </g>
      <g className="sf-lantern sf-lantern--4">
        <path d="M118 200 V208" stroke="#6e4a2d" strokeWidth="2" />
        <circle className="sf-halo" cx="118" cy="232" r="28" fill={`url(#${id('glow')})`} />
        <ellipse cx="118" cy="232" rx="13" ry="18" fill="#ef9c47" stroke="#c46a3f" strokeWidth="1.3" />
        <path d="M118 250 V262" stroke="#a9552f" strokeWidth="2" />
      </g>
      <g className="sf-lantern sf-lantern--5">
        <path d="M522 200 V208" stroke="#6e4a2d" strokeWidth="2" />
        <circle className="sf-halo" cx="522" cy="232" r="28" fill={`url(#${id('glow')})`} />
        <ellipse cx="522" cy="232" rx="13" ry="18" fill="#ef9c47" stroke="#c46a3f" strokeWidth="1.3" />
        <path d="M522 250 V262" stroke="#a9552f" strokeWidth="2" />
      </g>

      {/* 地面 */}
      <path d="M54 392 H586" stroke="#c9a77a" strokeWidth="2" opacity="0.6" />
      <path d="M54 392 Q320 372 586 392 V410 H54 Z" fill="#e8d5b8" opacity="0.7" />
      <g stroke="#c9a77a" strokeWidth="1" opacity="0.4">
        <path d="M150 396 V410" />
        <path d="M240 390 V410" />
        <path d="M330 388 V410" />
        <path d="M420 390 V410" />
        <path d="M510 396 V410" />
      </g>

      {/* 木桌与茶具 */}
      <rect x="56" y="342" width="150" height="12" rx="4" fill="#8a5a3a" />
      <rect x="64" y="354" width="10" height="38" fill="#7a4a2d" />
      <rect x="188" y="354" width="10" height="38" fill="#7a4a2d" />
      <rect x="64" y="366" width="134" height="6" fill="#7a4a2d" opacity="0.7" />
      <ellipse cx="108" cy="338" rx="17" ry="7" fill="#e9f0e6" stroke="#8fa898" strokeWidth="1.4" />
      <path
        d="M96 338 Q99 328 108 328 Q117 328 120 338"
        fill="#e9f0e6"
        stroke="#8fa898"
        strokeWidth="1.4"
      />
      <ellipse cx="108" cy="328" rx="7" ry="3" fill="#cfe0d2" />
      <ellipse cx="148" cy="339" rx="13" ry="6" fill="#e9f0e6" stroke="#8fa898" strokeWidth="1.2" />
      <path
        d="M138 339 Q140 331 148 331 Q156 331 158 339"
        fill="#e9f0e6"
        stroke="#8fa898"
        strokeWidth="1.2"
      />
      <ellipse cx="176" cy="340" rx="12" ry="6" fill="#e9f0e6" stroke="#8fa898" strokeWidth="1.2" />
      <path
        d="M166 340 Q168 332 176 332 Q184 332 186 340"
        fill="#e9f0e6"
        stroke="#8fa898"
        strokeWidth="1.2"
      />

      {/* 折扇 */}
      <g transform="translate(468 344)">
        <path d="M-62 6 A62 62 0 0 1 62 6 Z" fill={`url(#${id('paper')})`} stroke="#b78a2e" strokeWidth="2" />
        <g stroke="#8a6234" strokeWidth="1.4" opacity="0.9">
          <path d="M0 4 L-58 2" />
          <path d="M0 4 L-48 18" />
          <path d="M0 4 L-34 30" />
          <path d="M0 4 L-18 38" />
          <path d="M0 4 L0 40" />
          <path d="M0 4 L18 38" />
          <path d="M0 4 L34 30" />
          <path d="M0 4 L48 18" />
          <path d="M0 4 L58 2" />
        </g>
        <path d="M-34 20 Q-10 8 14 22" fill="none" stroke="#7f9271" strokeWidth="2" opacity="0.75" />
        <circle cx="-26" cy="18" r="3" fill="#c46a3f" opacity="0.8" />
        <circle cx="2" cy="16" r="2.6" fill="#c46a3f" opacity="0.8" />
        <circle cx="26" cy="22" r="2.4" fill="#c46a3f" opacity="0.8" />
      </g>

      {/* 卷轴 */}
      <g transform="translate(376 402)">
        <rect x="0" y="8" width="96" height="22" rx="4" fill="#f4e2c2" stroke="#b78a2e" strokeWidth="1.4" />
        <rect x="0" y="4" width="12" height="30" rx="6" fill="#d9b271" stroke="#a9823f" strokeWidth="1" />
        <rect x="84" y="4" width="12" height="30" rx="6" fill="#d9b271" stroke="#a9823f" strokeWidth="1" />
        <path d="M18 12 H78 M18 20 H78" stroke="#c9a77a" strokeWidth="1.2" opacity="0.7" />
        <path d="M42 8 Q46 4 50 8" stroke="#a33b2b" strokeWidth="2" fill="none" />
        <path d="M74 8 Q78 4 82 8" stroke="#a33b2b" strokeWidth="2" fill="none" />
      </g>

      {/* 植物 */}
      <g fill="#7f9271" opacity="0.9">
        <ellipse cx="78" cy="306" rx="7" ry="18" transform="rotate(-24 78 306)" />
        <ellipse cx="92" cy="300" rx="6" ry="16" transform="rotate(12 92 300)" />
        <ellipse cx="66" cy="318" rx="6" ry="14" transform="rotate(-48 66 318)" />
        <ellipse cx="548" cy="304" rx="7" ry="18" transform="rotate(22 548 304)" />
        <ellipse cx="562" cy="300" rx="6" ry="16" transform="rotate(-8 562 300)" />
        <ellipse cx="578" cy="316" rx="6" ry="14" transform="rotate(40 578 316)" />
      </g>
      <g stroke="#6e7f61" strokeWidth="2" opacity="0.7" fill="none">
        <path d="M84 330 Q82 312 78 304" />
        <path d="M554 330 Q556 312 562 302" />
      </g>
    </svg>
  )
}
