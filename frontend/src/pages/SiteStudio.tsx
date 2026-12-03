import { useCallback, useEffect, useRef, useState } from 'react'
import './site-studio.css'
import { ErrorBox, PageHead } from '@/components/ui'
import { api, type GeneratedSite } from '@/api/client'

const PRESETS = [
  { label: 'Кофейня в Токио', prompt: 'Сделай сайт кофейни в Токио — тёплый, тихий, с сезонным меню и обжаркой малыми партиями' },
  { label: 'AI-платформа', prompt: 'Создай лендинг для AI-платформы, где рой агентов собирает исследование, дизайн и код' },
  { label: 'Дизайн-студия', prompt: 'Портфолио для небольшой дизайн-студии с характером: стратегия, айдентика и сайты' },
  { label: 'Магазин керамики', prompt: 'Магазин керамики ручной работы — лимитированные серии, честные материалы, бережная доставка' },
  { label: 'Фитнес-студия', prompt: 'Сайт фитнес-студии с персональными планами, живыми тренировками и понятным прогрессом' },
]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function formatTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

export default function SiteStudio() {
  const [prompt, setPrompt] = useState(PRESETS[0].prompt)
  const [site, setSite] = useState<GeneratedSite | null>(null)
  const [recent, setRecent] = useState<GeneratedSite[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)

  const loadRecent = useCallback(async () => {
    try {
      setRecent(await api.generatedSites())
    } catch {
      setRecent([])
    }
  }, [])

  useEffect(() => {
    void loadRecent()
  }, [loadRecent])

  async function generate() {
    const text = prompt.trim()
    if (text.length < 6) {
      setError('Опишите сайт хотя бы несколькими словами.')
      return
    }
    setBusy(true)
    setError('')
    setCopied(false)
    try {
      const created = await api.generateSite(text)
      setSite(created)
      setRecent((items) => [created, ...items.filter((item) => item.id !== created.id)].slice(0, 8))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function replay() {
    frameRef.current?.contentWindow?.postMessage({ type: 'site-swarm:replay' }, '*')
  }

  function openPreview() {
    if (!site) return
    window.open(site.preview_url, '_blank', 'noopener,noreferrer')
  }

  async function copyManifest() {
    if (!site) return
    try {
      const response = await fetch(site.manifest_url)
      const text = await response.text()
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Не удалось скопировать манифест.')
    }
  }

  return (
    <>
      <PageHead
        title="Site Studio"
        subtitle="Опишите сайт — генератор соберёт реальные HTML, CSS и манифест, а рой курсоров покажет, как страница собирается по шагам."
      />
      <div className="studio-layout">
        <section className="card studio-panel">
          <div className="card-head">
            <h2 className="card-title">Бриф</h2>
            <span className="faint small">stdout · no LLM</span>
          </div>
          <div className="field">
            <label htmlFor="studio-prompt">Что нужно собрать?</label>
            <textarea
              id="studio-prompt"
              className="textarea studio-brief"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault()
                  void generate()
                }
              }}
              placeholder="Например: тёплый лендинг кофейни в Токио с сезонным меню и историей обжарки"
              maxLength={420}
            />
          </div>
          <div className="studio-count faint small">{prompt.trim().length} / 420 · Ctrl+Enter</div>
          <div className="studio-presets" aria-label="Примеры брифов">
            {PRESETS.map((preset) => (
              <button key={preset.label} type="button" className="studio-preset" onClick={() => setPrompt(preset.prompt)}>
                {preset.label}
              </button>
            ))}
          </div>
          <button className="btn btn-primary studio-generate" type="button" disabled={busy} onClick={() => void generate()}>
            {busy ? 'Собираем…' : 'Собрать сайт'}
          </button>
          {error ? <ErrorBox message={error} onRetry={() => void generate()} /> : null}
          <p className="muted small studio-note">
            Генератор детерминированный: он выбирает индустрию, палитру, структуру и копирайт из брифа. Каждый запуск создаёт настоящие файлы и манифест сборки.
          </p>

          <div className="studio-recent">
            <div className="card-head">
              <h2 className="card-title">Недавние</h2>
              <button className="btn btn-sm" type="button" onClick={() => void loadRecent()}>Обновить</button>
            </div>
            {recent.length === 0 ? (
              <div className="faint small">Здесь появятся собранные сайты.</div>
            ) : (
              <div className="studio-recent-list">
                {recent.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`studio-recent-item${site?.id === item.id ? ' is-active' : ''}`}
                    onClick={() => setSite(item)}
                  >
                    <span className="studio-recent-main">
                      <b>{item.brand}</b>
                      <span>{item.industry_label} · {item.theme}</span>
                    </span>
                    <span className="studio-recent-time">{formatTime(item.created_at)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="studio-main">
          {site ? (
            <>
              <div className="studio-preview">
                <div className="studio-preview-bar">
                  <span className="studio-live-dot" />
                  <b>{site.brand}</b>
                  <span className="muted">{site.industry_label} · {site.theme} · {site.layout}</span>
                  <div className="studio-preview-actions">
                    <button className="btn btn-sm" type="button" onClick={replay}>Replay</button>
                    <button className="btn btn-sm" type="button" onClick={() => void copyManifest()}>
                      {copied ? 'Скопировано' : 'Манифест'}
                    </button>
                    <a className="btn btn-sm" href={site.manifest_url} download={`${site.brand}-build.json`}>Скачать</a>
                    <button className="btn btn-sm" type="button" onClick={openPreview}>Открыть</button>
                  </div>
                </div>
                <iframe
                  ref={frameRef}
                  key={site.id}
                  src={site.preview_url}
                  title={`Превью ${site.brand}`}
                  className="studio-frame"
                />
              </div>

              <div className="studio-meta">
                <div><span>События</span><b>{site.events.length}</b></div>
                <div><span>Файлы</span><b>{site.files.length}</b></div>
                <div><span>Тема</span><b>{site.theme}</b></div>
                <div><span>Язык</span><b>{site.language === 'ru' ? 'RU' : 'EN'}</b></div>
              </div>

              <div className="studio-grid">
                <article className="card">
                  <div className="card-head"><h2 className="card-title">Таймлайн сборки</h2><span className="faint small">{site.id}</span></div>
                  <ol className="studio-timeline">
                    {site.events.map((event) => (
                      <li key={event.seq}>
                        <span className="studio-timeline-dot" style={{ background: event.color }} />
                        <span className="studio-timeline-body">
                          <b>{event.agent_name}</b>
                          <span>{event.label}</span>
                        </span>
                        <code>{event.file}</code>
                      </li>
                    ))}
                  </ol>
                </article>
                <article className="card">
                  <div className="card-head"><h2 className="card-title">Файлы</h2><span className="faint small">real output</span></div>
                  <div className="studio-files">
                    {site.files.map((file) => (
                      <span key={file.path}>
                        <code>{file.path}</code>
                        <em>{formatBytes(file.bytes)}</em>
                      </span>
                    ))}
                  </div>
                  <div className="studio-brief-preview">
                    <span className="faint small">Бриф</span>
                    <p>{site.brief}</p>
                  </div>
                </article>
              </div>
            </>
          ) : (
            <div className="studio-empty">
              <div className="studio-empty-art"><span /><span /><span /></div>
              <h2>Здесь появится сайт</h2>
              <p>Выберите пример или напишите свой бриф. Генератор соберёт страницу, палитру и манифест, а затем проиграет сборку роем.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
