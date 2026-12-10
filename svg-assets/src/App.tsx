import type { ReactNode } from 'react'
import './App.css'
import { Storefront } from './components/svg/Storefront'
import { Mountains } from './components/svg/Mountains'
import { WindowLantern } from './components/svg/WindowLantern'
import { BranchLantern } from './components/svg/BranchLantern'
import { Envelope } from './components/svg/Envelope'
import { Bookmark } from './components/svg/Bookmark'

interface GalleryItem {
  key: string
  title: string
  subtitle: string
  description: string
  hint: string
  render: () => ReactNode
}

const items: GalleryItem[] = [
  {
    key: 'storefront',
    title: '店面主视觉',
    subtitle: 'STOREFRONT',
    description: '屋檐、门洞暖光、五盏灯笼与木桌茶席，构成解忧馆的门面。',
    hint: '悬浮 · 灯笼摇曳',
    render: () => <Storefront className="asset" />,
  },
  {
    key: 'mountains',
    title: '淡墨远山',
    subtitle: 'INK MOUNTAINS',
    description: '三层山影由远及近，留白处透出宣纸的暖调。',
    hint: '悬浮 · 山影横移',
    render: () => <Mountains className="asset" />,
  },
  {
    key: 'window',
    title: '窗棂灯笼',
    subtitle: 'WINDOW LANTERN',
    description: '木格窗棂内悬一盏纸灯笼，暖光在窗面上晕开。',
    hint: '点击 · 点亮 / 熄灭',
    render: () => <WindowLantern className="asset" />,
  },
  {
    key: 'branch',
    title: '枝条灯笼',
    subtitle: 'BRANCH LANTERN',
    description: '斜枝缀叶垂果，两盏灯笼高低相望。',
    hint: '悬浮 · 双灯轻摆',
    render: () => <BranchLantern className="asset" />,
  },
  {
    key: 'envelope',
    title: '信封信笺',
    subtitle: 'ENVELOPE',
    description: '素笺封缄，系一枚火漆与丝带，藏着未说出口的话。',
    hint: '点击 · 展开信笺',
    render: () => <Envelope className="asset" />,
  },
  {
    key: 'bookmark',
    title: '朱红书签',
    subtitle: 'BOOKMARK',
    description: '朱红底描金纹，背面题「解忧」，可作阅读时的一枚停顿。',
    hint: '点击 · 翻面',
    render: () => <Bookmark className="asset" />,
  },
]

function App() {
  return (
    <div className="page">
      <header className="masthead">
        <div className="seal" aria-hidden="true">
          解忧
        </div>
        <div className="masthead-text">
          <p className="eyebrow">DESTINY SOLACE ATELIER</p>
          <h1>命运解忧馆 · 古风 SVG 画廊</h1>
          <p className="lede">
            六枚完全内联的 React SVG 组件，直接返回 <code>&lt;svg&gt;</code>，
            不依赖图片或外链，所有细节都能参与交互。
          </p>
        </div>
      </header>

      <main className="gallery">
        {items.map((item, index) => (
          <article className="card" key={item.key}>
            <div className="card-head">
              <span className="index">{String(index + 1).padStart(2, '0')}</span>
              <div>
                <h2>{item.title}</h2>
                <p className="sub">{item.subtitle}</p>
              </div>
            </div>
            <div className={`stage stage--${item.key}`}>{item.render()}</div>
            <div className="card-foot">
              <p>{item.description}</p>
              <span className="hint">{item.hint}</span>
            </div>
          </article>
        ))}
      </main>

      <footer className="footer">
        <span>素材取自《命运解忧馆》小程序内联 SVG 与小游戏绘制函数</span>
        <span>·</span>
        <span>React + Vite + TypeScript</span>
      </footer>
    </div>
  )
}

export default App
