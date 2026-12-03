import { useState } from 'react'
import './swarm.css'

const DEMO_PATH = '/swarm-rebuild/'

export default function SwarmRebuild() {
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)

  function launch() {
    setLink(`${window.location.origin}${DEMO_PATH}`)
    setCopied(false)
  }

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return <section className="swarm-card card swarm-launcher" aria-labelledby="swarm-title">
    <div className="swarm-head">
      <div>
        <div className="eyebrow">LIVE DEMO · SWARM REBUILD × AGENT CIVILIZATION</div>
        <h2 id="swarm-title">Рой курсоров стирает страницу и собирает её заново</h2>
        <p>Оригинальный движок Swarm Rebuild применяется к нашей сцене Agent Civilization. Страница исчезает до пустого canvas, затем агенты-курсоры заново рисуют hero, DAG, карточки агентов и терминал — в реальном времени. Локальная копия, без Chrome-расширения.</p>
      </div>
      <div className="swarm-counter"><strong>15</strong><span>агентов-курсоров</span><small>вступительная сцена</small></div>
    </div>

    {!link ? <div className="swarm-launcher-stage">
      <div className="swarm-launcher-preview" aria-hidden="true">
        <div className="swarm-launcher-window">
          <div className="swarm-launcher-bar"><i /><i /><i /><span>agent civilization · demo page</span></div>
          <div className="swarm-launcher-body">
            <div className="swarm-launcher-side">
              <span className="swarm-launcher-logo" />
              <span /><span /><span />
            </div>
            <div className="swarm-launcher-main">
              <span className="swarm-launcher-search" />
              <strong />
              <span className="swarm-launcher-line wide" />
              <span className="swarm-launcher-line" />
              <div className="swarm-launcher-cards"><span /><span /><span /></div>
            </div>
          </div>
        </div>
        <span className="swarm-launcher-cursor c1">➤ Ada</span>
        <span className="swarm-launcher-cursor c2">➤ Grace</span>
        <span className="swarm-launcher-cursor c3">➤ Linus</span>
      </div>
      <div className="swarm-launcher-copy">
        <div className="eyebrow">DEMO MODE · ZERO INSTALL</div>
        <h3>Получить ссылку на новую сцену</h3>
        <p>Нажми «Запустить Swarm Rebuild». Откроется отдельная страница с нашей сценой Agent Civilization — рой сотрёт её до чистого canvas и соберёт заново на твоих глазах.</p>
        <button className="btn btn-primary swarm-launch-btn" type="button" onClick={launch}>▶ Запустить Swarm Rebuild</button>
        <small>Движок Swarm Rebuild · сцена Agent Civilization · без расширения Chrome</small>
      </div>
    </div> : <div className="swarm-magic-link">
      <div className="swarm-magic-burst" aria-hidden="true"><span>✦</span><i /><i /><i /></div>
      <div className="swarm-magic-copy">
        <div className="eyebrow">READY · AGENT CIVILIZATION SCENE</div>
        <h3>Ссылка на demo mode со сценой Agent Civilization</h3>
        <p>Открой ссылку — оригинальный движок Swarm Rebuild сотрёт нашу сцену Agent Civilization и соберёт её заново роем курсоров. Это тот же demo mode, но с новым сайтом для показухи.</p>
        <div className="swarm-magic-url"><code>{link}</code><button className="btn" type="button" onClick={() => void copyLink()}>{copied ? 'Скопировано ✓' : 'Копировать'}</button></div>
        <div className="swarm-magic-actions">
          <a className="btn btn-primary" href={link} target="_blank" rel="noreferrer">✦ Открыть Agent Civilization demo →</a>
          <button className="btn" type="button" onClick={() => { setLink(''); setCopied(false) }}>Новая ссылка</button>
        </div>
        <small className="swarm-magic-note">Совет: открой в новой вкладке. Если звук молчит — нажми на страницу, браузер блокирует audio без жеста.</small>
      </div>
    </div>}

    <div className="swarm-honesty">DEMO MODE · движок Swarm Rebuild · сцена Agent Civilization · локальная копия · без API-плана и без расширения Chrome.</div>
  </section>
}
