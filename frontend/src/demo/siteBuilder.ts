import type { GeneratedSite, SiteBuildEvent } from '../api/client'
import playerSource from '../../public/site-builder/swarm-player.js?raw'

type Theme = {
  key: string
  name: string
  bg: string
  surface: string
  text: string
  muted: string
  dim: string
  line: string
  accent: string
  accent2: string
}

type Industry = {
  key: string
  keywords: string[]
  label: { ru: string; en: string }
  brand: string
  title: { ru: string; en: string }
  lede: { ru: string; en: string }
  features: { ru: [string, string][]; en: [string, string][] }
  metric: { ru: [string, string][]; en: [string, string][] }
}

const THEMES: Theme[] = [
  {
    key: 'midnight',
    name: 'Midnight Signal',
    bg: '#080b13',
    surface: '#101622',
    text: '#f4f7ff',
    muted: '#a9b6d0',
    dim: '#6f7f9f',
    line: 'rgba(174,194,234,.16)',
    accent: '#6ee7b7',
    accent2: '#60a5fa',
  },
  {
    key: 'ember',
    name: 'Ember Studio',
    bg: '#130c0a',
    surface: '#211310',
    text: '#fff7ef',
    muted: '#d8b9a8',
    dim: '#9c7765',
    line: 'rgba(255,196,156,.16)',
    accent: '#fbbf24',
    accent2: '#fb7185',
  },
  {
    key: 'coast',
    name: 'Coastal Light',
    bg: '#f5f8f6',
    surface: '#ffffff',
    text: '#10221f',
    muted: '#526964',
    dim: '#7d918c',
    line: 'rgba(16,34,31,.12)',
    accent: '#0f9d81',
    accent2: '#2f6fed',
  },
  {
    key: 'violet',
    name: 'Violet Circuit',
    bg: '#0b0814',
    surface: '#151024',
    text: '#f8f5ff',
    muted: '#b9add3',
    dim: '#8477a0',
    line: 'rgba(201,182,255,.16)',
    accent: '#c084fc',
    accent2: '#6ee7b7',
  },
]

const INDUSTRIES: Industry[] = [
  {
    key: 'ai',
    keywords: ['ai', 'ии', 'agent', 'агент', 'нейросет', 'machine', 'ml', 'автоматизац'],
    label: { ru: 'AI-платформа', en: 'AI Platform' },
    brand: 'Nexa',
    title: { ru: 'Автономные агенты для реальных задач', en: 'Autonomous agents for real work' },
    lede: {
      ru: 'Платформа собирает специализированных AI-агентов в понятный рабочий процесс — без ручной склейки инструментов.',
      en: 'A platform that turns specialised AI agents into one clear workflow without manual tool glue.',
    },
    features: {
      ru: [['Оркестрация', 'Планы, зависимости и контроль результата в одном окне.'], ['Проверяемые результаты', 'Каждый шаг оставляет след, метрики и артефакт.'], ['Быстрый старт', 'Готовые сценарии запускаются за пару минут.']],
      en: [['Orchestration', 'Plans, dependencies and result control in one place.'], ['Verifiable output', 'Every step leaves a trace, metrics and an artifact.'], ['Fast start', 'Ready scenarios launch in minutes.']],
    },
    metric: { ru: [['99.9%', 'доступность'], ['120+', 'готовых сценариев'], ['24/7', 'наблюдение']], en: [['99.9%', 'uptime'], ['120+', 'ready scenarios'], ['24/7', 'observability']] },
  },
  {
    key: 'cafe',
    keywords: ['коф', 'cafe', 'coffee', 'пекар', 'bakery', 'ресторан', 'чай', 'food'],
    label: { ru: 'Кофейня', en: 'Cafe' },
    brand: 'Kissa',
    title: { ru: 'Кофе, который хочется вернуть', en: 'Coffee worth coming back for' },
    lede: {
      ru: 'Небольшая кофейня с собственной обжаркой, сезонным меню и спокойным ритмом большого города.',
      en: 'A small roastery cafe with a seasonal menu and a calm rhythm in the middle of the city.',
    },
    features: {
      ru: [['Своя обжарка', 'Свежие зёрна каждую неделю и понятные вкусовые ноты.'], ['Сезонное меню', 'Десерты и напитки, которые меняются вместе с сезоном.'], ['Уютный зал', 'Розетки, тишина и место для неспешной работы.']],
      en: [['House roast', 'Fresh beans every week with clear tasting notes.'], ['Seasonal menu', 'Drinks and pastry that change with the season.'], ['Calm space', 'Power sockets, quiet corners and room to work.']],
    },
    metric: { ru: [['4.9', 'рейтинг гостей'], ['12', 'сортов зерна'], ['8:00', 'открытие']], en: [['4.9', 'guest rating'], ['12', 'bean origins'], ['8:00', 'opening']] },
  },
  {
    key: 'studio',
    keywords: ['studio', 'студи', 'design', 'дизайн', 'creative', 'бренд', 'brand', 'портфолио'],
    label: { ru: 'Креативная студия', en: 'Creative Studio' },
    brand: 'Forma',
    title: { ru: 'Сильные бренды начинаются с формы', en: 'Strong brands begin with form' },
    lede: {
      ru: 'Стратегия, визуальная система и цифровой опыт для компаний, которым важно выглядеть точно.',
      en: 'Strategy, visual systems and digital experiences for companies that need to look precise.',
    },
    features: {
      ru: [['Бренд-стратегия', 'Позиционирование, тон голоса и большая идея.'], ['Визуальная система', 'Логотип, типографика, цвет и правила применения.'], ['Цифровой продукт', 'Сайт или интерфейс, который продолжает бренд.']],
      en: [['Brand strategy', 'Positioning, tone of voice and the big idea.'], ['Visual system', 'Logo, typography, colour and usage rules.'], ['Digital product', 'A site or interface that carries the brand forward.']],
    },
    metric: { ru: [['48', 'проекта'], ['11', 'наград'], ['9 лет', 'практики']], en: [['48', 'projects'], ['11', 'awards'], ['9 yrs', 'in practice']] },
  },
  {
    key: 'shop',
    keywords: ['shop', 'магазин', 'store', 'ecommerce', 'товар', 'product', 'market', 'маркет'],
    label: { ru: 'Магазин', en: 'Shop' },
    brand: 'Loom',
    title: { ru: 'Вещи, которые остаются надолго', en: 'Objects made to stay' },
    lede: {
      ru: 'Небольшая коллекция предметов для дома и повседневной жизни — без лишнего и с вниманием к деталям.',
      en: 'A small collection of objects for home and everyday life, considered down to the detail.',
    },
    features: {
      ru: [['Отбор вручную', 'Каждая вещь проходит проверку на качество и смысл.'], ['Честные материалы', 'Понятное происхождение и долгий срок службы.'], ['Бережная доставка', 'Надёжная упаковка и понятный трекинг.']],
      en: [['Hand-picked', 'Every object is checked for quality and purpose.'], ['Honest materials', 'Clear origin and a long service life.'], ['Careful delivery', 'Reliable packaging and clear tracking.']],
    },
    metric: { ru: [['2 400+', 'клиентов'], ['30 дней', 'на возврат'], ['4.8', 'средняя оценка']], en: [['2,400+', 'customers'], ['30 days', 'returns'], ['4.8', 'average rating']] },
  },
  {
    key: 'fitness',
    keywords: ['fit', 'фитнес', 'gym', 'трениров', 'sport', 'спорт', 'йог'],
    label: { ru: 'Фитнес-студия', en: 'Fitness Studio' },
    brand: 'Pulse',
    title: { ru: 'Тренировки, которые встраиваются в жизнь', en: 'Training that fits real life' },
    lede: {
      ru: 'Персональные программы, небольшие группы и тренер, который помогает двигаться в своём темпе.',
      en: 'Personal programmes, small groups and a coach who helps you move at your own pace.',
    },
    features: {
      ru: [['Персональный план', 'Программа под цель, расписание и уровень подготовки.'], ['Малые группы', 'До шести человек — тренер видит каждого.'], ['Прогресс в цифрах', 'Понятные метрики вместо ощущения «кажется».']],
      en: [['Personal plan', 'A programme built around your goal and schedule.'], ['Small groups', 'Up to six people so the coach sees everyone.'], ['Measured progress', 'Clear metrics instead of guesswork.']],
    },
    metric: { ru: [['850+', 'клиентов'], ['6', 'человек в группе'], ['92%', 'доходят до цели']], en: [['850+', 'members'], ['6', 'per group'], ['92%', 'reach their goal']] },
  },
  {
    key: 'finance',
    keywords: ['finance', 'финанс', 'bank', 'банк', 'invest', 'инвест', 'crypto', 'бухгалт'],
    label: { ru: 'Финтех', en: 'Fintech' },
    brand: 'Northstar',
    title: { ru: 'Финансы без слепых зон', en: 'Finance without blind spots' },
    lede: {
      ru: 'Прозрачный обзор денежных потоков, автоматизация рутины и спокойствие для команды.',
      en: 'A clear view of cash flow, automated routine and peace of mind for the team.',
    },
    features: {
      ru: [['Единый обзор', 'Счета, платежи и обязательства на одном экране.'], ['Автоматизация', 'Регулярные операции без ручных таблиц.'], ['Контроль доступа', 'Роли и журнал действий для каждого процесса.']],
      en: [['One view', 'Accounts, payments and obligations on one screen.'], ['Automation', 'Recurring operations without manual spreadsheets.'], ['Access control', 'Roles and an action log for every process.']],
    },
    metric: { ru: [['₽ 2.4 млрд', 'оборот'], ['99.95%', 'точность'], ['24/7', 'поддержка']], en: [['$24M', 'processed'], ['99.95%', 'accuracy'], ['24/7', 'support']] },
  },
  {
    key: 'education',
    keywords: ['school', 'школ', 'курс', 'course', 'education', 'образован', 'learn', 'урок'],
    label: { ru: 'Школа', en: 'School' },
    brand: 'Atlas',
    title: { ru: 'Учиться понятно и без перегрузки', en: 'Learning that stays clear' },
    lede: {
      ru: 'Практические программы с наставниками, короткими модулями и понятным результатом на выходе.',
      en: 'Practical programmes with mentors, short modules and a clear outcome at the end.',
    },
    features: {
      ru: [['Короткие модули', 'Материал разбит на шаги, которые легко удержать.'], ['Наставник рядом', 'Обратная связь по каждому практическому заданию.'], ['Проект в портфолио', 'Финальная работа, которую можно показать.']],
      en: [['Short modules', 'Material split into steps you can actually keep.'], ['Mentor support', 'Feedback on every practical assignment.'], ['Portfolio project', 'A final piece you can show to others.']],
    },
    metric: { ru: [['3 200+', 'студентов'], ['18', 'наставников'], ['4.7', 'оценка курсов']], en: [['3,200+', 'students'], ['18', 'mentors'], ['4.7', 'course rating']] },
  },
  {
    key: 'clinic',
    keywords: ['clinic', 'клиник', 'medical', 'медицин', 'health', 'здоров', 'стоматолог', 'врач'],
    label: { ru: 'Клиника', en: 'Clinic' },
    brand: 'Aster',
    title: { ru: 'Забота, в которой видно человека', en: 'Care that sees the person' },
    lede: {
      ru: 'Современная клиника с внимательными врачами, понятной диагностикой и спокойной атмосферой.',
      en: 'A modern clinic with attentive doctors, clear diagnostics and a calm atmosphere.',
    },
    features: {
      ru: [['Диагностика', 'Современное оборудование и понятные объяснения.'], ['Свои врачи', 'Команда с опытом и специализацией.'], ['Удобная запись', 'Онлайн-слоты и напоминания без звонков.']],
      en: [['Diagnostics', 'Modern equipment and explanations you can follow.'], ['Resident doctors', 'A team with experience and focus.'], ['Easy booking', 'Online slots and reminders without phone calls.']],
    },
    metric: { ru: [['15 лет', 'клинике'], ['42', 'врача'], ['4.9', 'рейтинг пациентов']], en: [['15 yrs', 'open'], ['42', 'doctors'], ['4.9', 'patient rating']] },
  },
]

const BUILD_AGENTS = [
  ['task-planner', 'Atlas', '#6ee7b7'],
  ['frontend-forge', 'Forge', '#60a5fa'],
  ['design-prism', 'Prism', '#c084fc'],
  ['content-nova', 'Nova', '#fbbf24'],
  ['ledger-keeper', 'Ledger', '#fb7185'],
  ['quality-sentinel', 'Sentinel', '#34d399'],
  ['canvas-weaver', 'Canvas', '#a78bfa'],
  ['motion-echo', 'Echo', '#f472b6'],
  ['schema-vector', 'Vector', '#38bdf8'],
  ['quantum-critic', 'Quantum', '#facc15'],
] as const

const SITE_CSS = `
*{box-sizing:border-box}
html{scroll-behavior:smooth}
html.sb-boot [data-build]{opacity:0}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--mono);line-height:1.65;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button{font:inherit}
.wrap{width:min(1180px,calc(100% - 40px));margin:0 auto}
.site-nav{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:18px 0;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--bg) 82%,transparent);backdrop-filter:blur(18px)}
.brand{display:flex;align-items:center;gap:11px;font-weight:700;letter-spacing:-.03em}
.brand i{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#06100d;font-style:normal;font-size:13px;font-weight:800}
.nav-links{display:flex;align-items:center;gap:24px;color:var(--muted);font-size:12px}
.nav-links a:hover{color:var(--text)}
.nav-cta{padding:10px 16px;border:1px solid var(--line);border-radius:999px;color:var(--text);background:var(--surface)}
.hero{position:relative;display:grid;grid-template-columns:minmax(0,1.12fr) minmax(300px,.88fr);gap:56px;align-items:center;padding:96px 0 82px;overflow:hidden}
.hero::before{content:"";position:absolute;inset:-20% -10% auto 40%;height:520px;background:radial-gradient(circle at 50% 50%,var(--accent-soft),transparent 62%),radial-gradient(circle at 70% 40%,var(--accent-2-soft),transparent 55%);filter:blur(20px);pointer-events:none}
.eyebrow{position:relative;display:inline-flex;align-items:center;gap:8px;margin:0 0 20px;color:var(--accent);font-size:10px;letter-spacing:.18em;text-transform:uppercase}
.eyebrow::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
h1{position:relative;margin:0 0 22px;max-width:760px;font-size:clamp(40px,6.2vw,78px);line-height:.98;letter-spacing:-.065em}
.lede{position:relative;margin:0 0 30px;max-width:620px;color:var(--muted);font-size:clamp(15px,1.6vw,18px)}
.hero-actions{display:flex;flex-wrap:wrap;gap:12px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 20px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--text);font-size:12px;font-weight:600;transition:transform .2s ease,border-color .2s ease}
.btn:hover{transform:translateY(-2px);border-color:var(--accent)}
.btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#08120e;border-color:transparent}
.hero-art{position:relative;min-height:390px;border:1px solid var(--line);border-radius:28px;background:linear-gradient(145deg,var(--surface),color-mix(in srgb,var(--surface) 55%,var(--bg)));box-shadow:0 40px 120px -50px #000;overflow:hidden}
.hero-art::before{content:"";position:absolute;inset:22px;border:1px solid var(--line);border-radius:20px;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:36px 36px;opacity:.5}
.orb{position:absolute;left:50%;top:46%;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,var(--accent) 28%,var(--accent2) 70%,transparent 72%);transform:translate(-50%,-50%);filter:blur(1px);box-shadow:0 0 80px var(--accent-soft)}
.ring{position:absolute;left:50%;top:46%;border:1px solid var(--line);border-radius:50%;transform:translate(-50%,-50%);animation:spin 18s linear infinite}
.ring.one{width:260px;height:260px}.ring.two{width:330px;height:330px;animation-direction:reverse;animation-duration:26s}
.hero-art .tag{position:absolute;padding:8px 11px;border:1px solid var(--line);border-radius:9px;background:color-mix(in srgb,var(--surface) 88%,transparent);font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.hero-art .tag.one{left:22px;bottom:24px}.hero-art .tag.two{right:22px;top:24px;color:var(--accent)}
.section{padding:84px 0;border-top:1px solid var(--line)}
.section-head{display:flex;justify-content:space-between;gap:32px;align-items:end;margin-bottom:38px}
.section-head h2{margin:0;font-size:clamp(28px,3.4vw,46px);line-height:1.05;letter-spacing:-.05em}
.section-head p{margin:0;max-width:430px;color:var(--muted);font-size:14px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.card{position:relative;padding:26px;border:1px solid var(--line);border-radius:20px;background:var(--surface);overflow:hidden}
.card::after{content:"";position:absolute;right:-40px;top:-40px;width:140px;height:140px;border-radius:50%;background:var(--accent-soft);filter:blur(20px);opacity:.7}
.card span{display:inline-grid;place-items:center;width:34px;height:34px;margin-bottom:18px;border:1px solid var(--line);border-radius:10px;color:var(--accent);font-size:10px}
.card h3{position:relative;margin:0 0 10px;font-size:18px;letter-spacing:-.03em}
.card p{position:relative;margin:0;color:var(--muted);font-size:13px}
.proof{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;padding:1px;border:1px solid var(--line);border-radius:22px;background:var(--line);overflow:hidden}
.metric{padding:30px;background:var(--surface)}
.metric strong{display:block;font-size:clamp(30px,4vw,52px);line-height:1;letter-spacing:-.06em;color:var(--accent)}
.metric span{display:block;margin-top:10px;color:var(--muted);font-size:11px;letter-spacing:.08em;text-transform:uppercase}
.contact{display:grid;grid-template-columns:1.1fr .9fr;gap:44px;align-items:center;padding:64px 0}
.contact h2{margin:0 0 14px;font-size:clamp(30px,4vw,54px);line-height:1;letter-spacing:-.06em}
.contact p{margin:0;color:var(--muted);font-size:14px}
.form{display:grid;gap:10px;padding:24px;border:1px solid var(--line);border-radius:22px;background:var(--surface)}
.form input,.form textarea{width:100%;padding:13px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--text);font:inherit;font-size:13px;outline:none}
.form textarea{resize:vertical;min-height:96px}
.form input:focus,.form textarea:focus{border-color:var(--accent)}
.form button{padding:13px 18px;border:0;border-radius:12px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#08120e;font-weight:700;cursor:pointer}
.footer{display:flex;justify-content:space-between;gap:24px;padding:30px 0 40px;border-top:1px solid var(--line);color:var(--dim);font-size:11px}
.sb-hud{position:fixed;left:clamp(14px,2.6vw,40px);bottom:clamp(14px,2.6vw,36px);width:min(368px,calc(100vw - 28px));padding:15px;border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(18px);box-shadow:0 24px 70px -34px rgba(0,0,0,.9);z-index:2147483001;color:var(--text)}
.sb-hud-top{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--dim);font-size:8px;letter-spacing:.14em;text-transform:uppercase}
.sb-hud-top b{color:var(--accent);font-weight:600}
.sb-hud-top b::before{content:"";display:inline-block;width:5px;height:5px;margin-right:5px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);vertical-align:1px}
.sb-big-label{margin:13px 0 2px;font-size:23px;line-height:1;letter-spacing:-.055em;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-provider{color:var(--muted);font-size:9px;letter-spacing:.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-roll{display:flex;flex-wrap:wrap;gap:4px;margin-top:12px}
.sb-roll i{padding:3px 6px;border:1px solid var(--line);border-radius:5px;color:var(--dim);font-size:7px;font-style:normal;letter-spacing:.05em;text-transform:uppercase}
.sb-roll i.is-on{color:var(--accent);border-color:var(--accent);background:var(--accent-soft)}
.sb-wave{display:flex;align-items:center;gap:3px;height:24px;margin:12px 0 9px}
.sb-wave i{flex:1;min-width:2px;height:20%;border-radius:2px;background:linear-gradient(180deg,var(--accent),var(--accent2));opacity:.7;animation:wave 1.15s ease-in-out infinite}
.sb-wave i:nth-child(2n){animation-delay:.12s}.sb-wave i:nth-child(3n){animation-delay:.24s}
.sb-progress{height:2px;overflow:hidden;border-radius:999px;background:var(--line)}
.sb-progress span{display:block;width:0;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--accent),var(--accent2));transition:width .35s ease}
.sb-files{display:flex;flex-wrap:wrap;gap:4px 10px;min-height:14px;margin-top:9px;color:var(--dim);font-size:8px}
.sb-file{display:inline-flex;align-items:center;gap:4px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-file::before{content:"";width:3px;height:3px;border-radius:50%;background:var(--accent);flex:none}
@keyframes spin{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes wave{0%,100%{height:20%;opacity:.45}50%{height:100%;opacity:.95}}
@media(max-width:900px){.hero{grid-template-columns:1fr;gap:34px;padding-top:70px}.hero-art{min-height:300px}.section-head{display:block}.section-head p{margin-top:14px}.cards{grid-template-columns:1fr}.contact{grid-template-columns:1fr}.proof{grid-template-columns:1fr}.nav-links{display:none}.footer{display:block}}
@media(max-width:620px){.wrap{width:min(100% - 28px,1180px)}.sb-hud{left:10px;right:10px;bottom:10px;width:auto;padding:12px}.sb-big-label{font-size:19px}.sb-roll{display:none}}
`

function hash(value: string): number {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return result >>> 0
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function pickIndustry(prompt: string): Industry {
  const normalized = prompt.toLowerCase()
  return INDUSTRIES.find((industry) => industry.keywords.some((keyword) => normalized.includes(keyword))) ?? INDUSTRIES[2]
}

function deriveBrand(prompt: string, industry: Industry): string {
  const match = prompt.match(/(?:для|for|называется|called|бренд|brand)\s+[«"']?([A-ZА-ЯЁ][\wА-Яа-яЁё-]{1,22})/u)
  return match?.[1] ?? industry.brand
}

export function buildDemoSite(prompt: string, id: string): GeneratedSite {
  const cleanPrompt = prompt.trim().slice(0, 500)
  const language: 'ru' | 'en' = /[А-Яа-яЁё]/.test(cleanPrompt) ? 'ru' : 'en'
  const industry = pickIndustry(cleanPrompt)
  const theme = THEMES[hash(cleanPrompt) % THEMES.length]
  const brand = deriveBrand(cleanPrompt, industry)
  const title = industry.title[language]
  const lede = industry.lede[language]
  const features = industry.features[language]
  const metrics = industry.metric[language]
  const layout = industry.key === 'ai' || industry.key === 'finance' ? 'signal' : industry.key === 'shop' || industry.key === 'cafe' ? 'commerce' : 'editorial'
  const labels = language === 'ru'
    ? { nav: ['Возможности', 'Результат', 'Контакт'], cta: 'Обсудить проект', secondary: 'Смотреть работы', formTitle: 'Расскажите о задаче', formText: 'Ответим в течение одного рабочего дня. Без обязательств и лишних звонков.', name: 'Имя', email: 'Email', message: 'Что нужно сделать?', submit: 'Отправить заявку', footer: 'Сделано как демонстрационный сайт Agent Civilization.', live: 'СБОРКА', agent: 'планировщик' }
    : { nav: ['Features', 'Outcome', 'Contact'], cta: 'Start a project', secondary: 'See the work', formTitle: 'Tell us about the task', formText: 'We reply within one business day. No obligation, no extra calls.', name: 'Name', email: 'Email', message: 'What are you building?', submit: 'Send request', footer: 'Generated as a demo site by Agent Civilization.', live: 'BUILD', agent: 'planner' }

  const events: SiteBuildEvent[] = [
    { seq: 1, agent: BUILD_AGENTS[0][0], agent_name: BUILD_AGENTS[0][1], color: BUILD_AGENTS[0][2], action: 'plan', label: language === 'ru' ? 'Разбирает бриф' : 'Reads the brief', selector: '[data-build="nav"]', file: 'README.md', duration: 460 },
    { seq: 2, agent: BUILD_AGENTS[1][0], agent_name: BUILD_AGENTS[1][1], color: BUILD_AGENTS[1][2], action: 'layout', label: language === 'ru' ? 'Собирает каркас' : 'Builds the shell', selector: '[data-build="hero"]', file: 'index.html', duration: 620 },
    { seq: 3, agent: BUILD_AGENTS[2][0], agent_name: BUILD_AGENTS[2][1], color: BUILD_AGENTS[2][2], action: 'theme', label: language === 'ru' ? 'Настраивает палитру' : 'Sets the palette', selector: ':root', file: 'styles.css', duration: 540 },
    { seq: 4, agent: BUILD_AGENTS[3][0], agent_name: BUILD_AGENTS[3][1], color: BUILD_AGENTS[3][2], action: 'copy', label: language === 'ru' ? 'Пишет тексты' : 'Writes the copy', selector: '[data-build="features"]', file: 'index.html', duration: 610 },
    { seq: 5, agent: BUILD_AGENTS[4][0], agent_name: BUILD_AGENTS[4][1], color: BUILD_AGENTS[4][2], action: 'proof', label: language === 'ru' ? 'Добавляет метрики' : 'Adds proof points', selector: '[data-build="proof"]', file: 'index.html', duration: 480 },
    { seq: 6, agent: BUILD_AGENTS[6][0], agent_name: BUILD_AGENTS[6][1], color: BUILD_AGENTS[6][2], action: 'form', label: language === 'ru' ? 'Создаёт форму' : 'Creates the form', selector: '[data-build="contact"]', file: 'index.html', duration: 560 },
    { seq: 7, agent: BUILD_AGENTS[2][0], agent_name: BUILD_AGENTS[2][1], color: BUILD_AGENTS[2][2], action: 'responsive', label: language === 'ru' ? 'Проверяет адаптивность' : 'Checks responsiveness', selector: '@media', file: 'styles.css', duration: 700 },
    { seq: 8, agent: BUILD_AGENTS[5][0], agent_name: BUILD_AGENTS[5][1], color: BUILD_AGENTS[5][2], action: 'a11y', label: language === 'ru' ? 'Проверяет доступность' : 'Audits accessibility', selector: '[data-a11y]', file: 'index.html', duration: 390 },
    { seq: 9, agent: BUILD_AGENTS[8][0], agent_name: BUILD_AGENTS[8][1], color: BUILD_AGENTS[8][2], action: 'manifest', label: language === 'ru' ? 'Собирает манифест' : 'Builds the manifest', selector: '[data-build="footer"]', file: 'build.json', duration: 360 },
    { seq: 10, agent: BUILD_AGENTS[9][0], agent_name: BUILD_AGENTS[9][1], color: BUILD_AGENTS[9][2], action: 'review', label: language === 'ru' ? 'Готовит handoff' : 'Prepares handoff', selector: '[data-build="footer"]', file: 'README.md', duration: 320 },
  ]

  const manifest = {
    id,
    brand,
    title,
    language,
    industry: industry.key,
    layout,
    theme: theme.name,
    prompt: cleanPrompt,
    sections: ['nav', 'hero', 'features', 'proof', 'contact', 'footer'],
    metrics,
    events,
  }

  const featuresHtml = features.map(([name, text], index) => `<article class="card"><span>0${index + 1}</span><h3>${escapeHtml(name)}</h3><p>${escapeHtml(text)}</p></article>`).join('')
  const metricsHtml = metrics.map(([value, label]) => `<div class="metric"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`).join('')
  const rollHtml = BUILD_AGENTS.map(([agent]) => `<i>${agent}</i>`).join('')
  const waveHtml = '<i></i>'.repeat(16)
  const manifestScript = JSON.stringify(manifest).replaceAll('<', '\\u003c')

  const html = `<!doctype html>
<html lang="${language}" class="sb-boot">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeHtml(lede)}">
<title>${escapeHtml(brand)} — ${escapeHtml(title)}</title>
<style>:root{--bg:${theme.bg};--surface:${theme.surface};--text:${theme.text};--muted:${theme.muted};--dim:${theme.dim};--line:${theme.line};--accent:${theme.accent};--accent-2:${theme.accent2};--accent-soft:color-mix(in srgb,${theme.accent} 18%,transparent);--accent-2-soft:color-mix(in srgb,${theme.accent2} 16%,transparent);--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}${SITE_CSS}</style>
</head>
<body>
<div id="sb-stage-back"><div class="sb-stage-grid"></div></div>
<div id="sb-stage" aria-hidden="true"></div>
<header data-build="nav" class="site-nav wrap">
  <a class="brand" href="#top"><i>${escapeHtml(brand.slice(0, 2).toUpperCase())}</i><span>${escapeHtml(brand)}</span></a>
  <nav class="nav-links" aria-label="Main navigation"><a href="#features">${escapeHtml(labels.nav[0])}</a><a href="#proof">${escapeHtml(labels.nav[1])}</a><a href="#contact">${escapeHtml(labels.nav[2])}</a></nav>
  <a class="nav-cta" href="#contact">${escapeHtml(labels.cta)}</a>
</header>
<main id="top">
  <section data-build="hero" class="hero wrap">
    <div>
      <p class="eyebrow">${escapeHtml(industry.label[language])}</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="lede">${escapeHtml(lede)}</p>
      <div class="hero-actions"><a class="btn primary" href="#contact">${escapeHtml(labels.cta)}</a><a class="btn" href="#proof">${escapeHtml(labels.secondary)}</a></div>
    </div>
    <div class="hero-art" aria-hidden="true"><div class="ring one"></div><div class="ring two"></div><div class="orb"></div><span class="tag one">${escapeHtml(brand)} / ${escapeHtml(theme.name)}</span><span class="tag two">LIVE SYSTEM</span></div>
  </section>
  <section data-build="features" class="section wrap">
    <div class="section-head"><h2>${escapeHtml(labels.nav[0])}</h2><p>${escapeHtml(lede)}</p></div>
    <div class="cards">${featuresHtml}</div>
  </section>
  <section data-build="proof" class="section wrap">
    <div class="section-head"><h2>${escapeHtml(labels.nav[1])}</h2><p>${escapeHtml(cleanPrompt || lede)}</p></div>
    <div class="proof">${metricsHtml}</div>
  </section>
  <section data-build="contact" class="contact wrap" id="contact">
    <div data-a11y><p class="eyebrow">CONTACT</p><h2>${escapeHtml(labels.formTitle)}</h2><p>${escapeHtml(labels.formText)}</p></div>
    <form class="form" onsubmit="event.preventDefault();this.querySelector('button').textContent='${language === 'ru' ? 'Заявка отправлена' : 'Request sent'}'"><input aria-label="${escapeHtml(labels.name)}" placeholder="${escapeHtml(labels.name)}" required><input aria-label="${escapeHtml(labels.email)}" type="email" placeholder="${escapeHtml(labels.email)}" required><textarea aria-label="${escapeHtml(labels.message)}" placeholder="${escapeHtml(labels.message)}" required></textarea><button type="submit">${escapeHtml(labels.submit)}</button></form>
  </section>
</main>
<footer data-build="footer" class="footer wrap"><span>© ${new Date().getFullYear()} ${escapeHtml(brand)}</span><span>${escapeHtml(labels.footer)}</span></footer>
<div class="sb-hud" role="status" aria-live="polite">
  <div class="sb-hud-top"><span>AGENT CIVILIZATION · SITE BUILDER</span><b id="sb-live">${escapeHtml(labels.live)}</b></div>
  <div class="sb-big-label" id="sb-agent-label">task-planner</div>
  <div class="sb-provider" id="sb-agent-action">BUILD 00 / 10</div>
  <div class="sb-roll" id="sb-roll">${rollHtml}</div>
  <div class="sb-wave">${waveHtml}</div>
  <div class="sb-progress"><span id="sb-bar"></span></div>
  <div class="sb-files" id="sb-files"></div>
</div>
<script>window.__SITE_BUILD__=${manifestScript};</script>
<script>${playerSource}</script>
</body>
</html>`

  const manifestJson = JSON.stringify(manifest, null, 2)
  const bytes = (value: string) => new TextEncoder().encode(value).length
  const previewUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const manifestUrl = `data:application/json;charset=utf-8,${encodeURIComponent(manifestJson)}`

  return {
    id,
    prompt: cleanPrompt,
    brief: cleanPrompt || lede,
    language,
    industry: industry.key,
    industry_label: industry.label[language],
    layout,
    brand,
    title,
    theme: theme.name,
    created_at: new Date().toISOString(),
    preview_url: previewUrl,
    manifest_url: manifestUrl,
    download_url: previewUrl,
    files: [
      { path: 'index.html', bytes: bytes(html) },
      { path: 'styles.css', bytes: bytes(SITE_CSS) },
      { path: 'build.json', bytes: bytes(manifestJson) },
    ],
    events,
  }
}
