import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Check, Columns3, LayoutGrid, Plus, TrendingUp, Users, UserPlus, Wallet } from 'lucide-react';
import './HeroDemo.css';

/**
 * Башкы беттеги "жандуу" терезе: системанын ичинде эмне болорун кезек менен көрсөтөт.
 * 1) кардар катталат → 2) сатуу жолунда «Сатылды» кадамына жетет → 3) башкы беттеги сандар өсөт.
 */

const SCENES = [
  { key: 'register', ms: 6200, icon: UserPlus },
  { key: 'pipeline', ms: 7000, icon: Columns3 },
  { key: 'dashboard', ms: 6400, icon: LayoutGrid },
] as const;

const STAGES = [
  { key: 'stage1', color: '#5170FF' },
  { key: 'stage2', color: '#0EA5E9' },
  { key: 'stage3', color: '#8B5CF6' },
  { key: 'stage4', color: '#F59E0B' },
  { key: 'stage5', color: '#22B07D' },
] as const;

/** Ар бир тилкеде мурунтан турган кардарлар (кооздук үчүн) */
const OTHERS = [['Айбек Н.', 'Жылдыз К.'], ['Нургүл А.'], ['Динара С.', 'Эрлан М.'], ['Бакыт Ж.'], ['Асель Т.']];

const NAME = 'Азамат Токтосунов';
const PHONE = '+996 700 123 456';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Учурдагы көрүнүш жана анын башталганынан бери өткөн убакыт (мс) */
function useTimeline(rootRef: React.RefObject<HTMLElement>) {
  const [scene, setScene] = useState(0);
  const [elapsed, setElapsed] = useState(() => (reduced() ? SCENES[0].ms : 0));
  const visible = useRef(true);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [rootRef]);

  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => {
      if (!visible.current || document.hidden) return;
      setElapsed((e) => e + 80);
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  // Көрүнүш бүткөндө кийинкисине өтөбүз
  useEffect(() => {
    if (!reduced() && elapsed >= SCENES[scene].ms) {
      setScene((s) => (s + 1) % SCENES.length);
      setElapsed(0);
    }
  }, [elapsed, scene]);

  const jump = (i: number) => {
    setScene(i);
    setElapsed(reduced() ? SCENES[i].ms : 0);
  };
  return { scene, elapsed, jump };
}

/** 0..1 аралыгындагы жумшак өсүү */
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const typed = (text: string, e: number, from: number, perChar = 55) =>
  text.slice(0, Math.max(0, Math.floor((e - from) / perChar)));

function RegisterScene({ e }: { e: number }) {
  const { t } = useTranslation();
  const name = typed(NAME, e, 400);
  const phone = typed(PHONE, e, 1650, 50);
  const picked = e >= 3000;
  const pressed = e >= 3700 && e < 3950;
  const saved = e >= 3950;
  const cursor = e < 1500 ? 'name' : e < 2600 ? 'phone' : e < 3300 ? 'chip' : 'save';
  return (
    <div className="hd-register">
      <div className={`hd-modal ${saved ? 'done' : ''}`}>
        <div className="hd-modal-head">
          <UserPlus size={14} /> {t('landing.demoNewClient')}
        </div>
        <label className="hd-field">
          <span>{t('landing.mockName')}</span>
          <div className={`hd-input ${e >= 300 && e < 1550 ? 'focus' : ''}`}>
            {name}
            {e >= 300 && e < 1550 && <i className="hd-caret" />}
          </div>
        </label>
        <label className="hd-field">
          <span>{t('landing.mockPhone')}</span>
          <div className={`hd-input num ${e >= 1550 && e < 2650 ? 'focus' : ''}`}>
            {phone}
            {e >= 1550 && e < 2650 && <i className="hd-caret" />}
          </div>
        </label>
        <div className="hd-field">
          <span>{t('landing.mockSource')}</span>
          <div className="hd-chips">
            <span className={`hd-chip ${picked ? 'on' : ''}`} style={{ '--c': '#E1306C' } as CSSProperties}>
              Instagram
            </span>
            <span className="hd-chip" style={{ '--c': '#25D366' } as CSSProperties}>
              WhatsApp
            </span>
            <span className="hd-chip" style={{ '--c': '#8a91ad' } as CSSProperties}>
              TikTok
            </span>
          </div>
        </div>
        <div className={`hd-save ${pressed ? 'pressed' : ''}`}>{t('landing.demoSave')}</div>
        <div className={`hd-cursor at-${cursor} ${pressed ? 'click' : ''}`} aria-hidden="true">
          <Pointer />
        </div>
      </div>
      <div className={`hd-toast ${saved ? 'show' : ''}`}>
        <span className="hd-toast-ico">
          <Check size={14} />
        </span>
        <div>
          <strong>{t('landing.demoSaved')}</strong>
          <span>{t('landing.demoAssigned')}</span>
        </div>
      </div>
    </div>
  );
}

function PipelineScene({ e }: { e: number }) {
  const { t } = useTranslation();
  // Кардар ар бир кадамга кезек менен жылат
  const col = e < 1400 ? 0 : e < 2500 ? 1 : e < 3600 ? 2 : e < 4700 ? 3 : 4;
  const moving = [1250, 2350, 3450, 4550].some((m) => e >= m && e < m + 380);
  const won = e >= 5000;
  return (
    <div className="hd-board">
      {STAGES.map((s, i) => (
        <div key={s.key} className={`hd-col ${won && i === 4 ? 'won' : ''}`} style={{ '--c': s.color } as CSSProperties}>
          <div className="hd-col-head">
            <span className="hd-dot" />
            <span className="hd-col-name">{t(`landing.${s.key}`)}</span>
          </div>
          {OTHERS[i].map((n) => (
            <div key={n} className="hd-deal ghost">
              <strong>{n}</strong>
              <i />
            </div>
          ))}
        </div>
      ))}
      <div className={`hd-deal hd-traveler ${moving ? 'lift' : ''} ${won ? 'won' : ''}`} style={{ '--col': col } as CSSProperties}>
        <strong>Азамат Т.</strong>
        <span>MacBook Air M2</span>
        <span className="hd-src">Instagram</span>
      </div>
      <div className={`hd-sale ${won ? 'show' : ''}`}>+64 900 сом</div>
    </div>
  );
}

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');
const CHART = 'M0,62 C18,58 26,40 44,44 C62,48 70,22 90,26 C110,30 118,46 138,38 C158,30 166,12 186,14 C204,16 212,6 220,4';

function DashboardScene({ e }: { e: number }) {
  const { t } = useTranslation();
  const k = ease((e - 200) / 1500);
  const kpis = [
    { icon: Users, label: t('landing.demoNewClients'), value: fmt(79 * k), tone: 'brand' },
    { icon: TrendingUp, label: t('landing.demoSales'), value: fmt(24 * k), tone: 'green' },
    { icon: Wallet, label: t('landing.demoRevenue'), value: `${fmt(1_937_600 * k)} сом`, tone: 'brand' },
  ];
  const draw = ease((e - 600) / 1800);
  const sellers = [
    { name: 'Айзада', v: 0.92 },
    { name: 'Нурбек', v: 0.74 },
    { name: 'Эмил', v: 0.48 },
  ];
  return (
    <div className="hd-dash">
      <div className="hd-kpis">
        {kpis.map((x) => (
          <div key={x.label} className="hd-kpi">
            <span className={`hd-kpi-ico ${x.tone}`}>
              <x.icon size={13} />
            </span>
            <span className="hd-kpi-label">{x.label}</span>
            <strong className="num">{x.value}</strong>
          </div>
        ))}
      </div>
      <div className="hd-dash-row">
        <div className="hd-panel hd-chart">
          <span className="hd-panel-title">{t('landing.demoChart')}</span>
          <svg viewBox="0 0 220 70" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="hd-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.32" />
                <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${CHART} L220,70 L0,70 Z`} fill="url(#hd-fill)" style={{ opacity: draw }} />
            <path d={CHART} fill="none" stroke="var(--color-brand)" strokeWidth="2" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div className="hd-panel hd-sellers">
          <span className="hd-panel-title">{t('landing.demoSellers')}</span>
          {sellers.map((s, i) => (
            <div key={s.name} className="hd-seller">
              <span>{s.name}</span>
              <div className="hd-bar">
                <i style={{ width: `${s.v * ease((e - 500 - i * 150) / 1200) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={`hd-toast ${e >= 3400 ? 'show' : ''}`}>
        <span className="hd-toast-ico green">
          <Bell size={14} />
        </span>
        <div>
          <strong>{t('landing.demoSoldNotif')}</strong>
          <span>Азамат Т. · MacBook Air M2</span>
        </div>
      </div>
    </div>
  );
}

function Pointer() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 2l15 9-6.6 1.6L9.6 19z" fill="#fff" stroke="#141a33" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Мышканы ээрчип терезени бир аз бурат (reduced-motion күйүк болсо — жок) */
function useTilt(ref: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let frame = 0;
    const onMove = (ev: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--ry', `${(ev.clientX / window.innerWidth - 0.5) * 8}deg`);
        el.style.setProperty('--rx', `${(ev.clientY / window.innerHeight - 0.5) * -6}deg`);
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, [ref]);
}

export function HeroDemo() {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const { scene, elapsed, jump } = useTimeline(rootRef);
  useTilt(tiltRef);
  const current = SCENES[scene];
  const nav = [
    { icon: LayoutGrid, scene: 2 },
    { icon: Columns3, scene: 1 },
    { icon: UserPlus, scene: 0 },
    { icon: Users, scene: -1 },
  ];

  return (
    <div className="hd" ref={rootRef}>
      <div className="hd-stage" ref={tiltRef}>
        <div className="hd-window" role="img" aria-label={t('landing.demoAria')}>
          <div className="hd-chrome">
            <i />
            <i />
            <i />
            <span className="hd-url">paidalan.com</span>
          </div>
          <div className="hd-app">
            <aside className="hd-side">
              <img src="/favicon.png" alt="" width={26} height={26} />
              {nav.map((n, i) => (
                <span key={i} className={`hd-nav ${n.scene === scene ? 'on' : ''}`}>
                  <n.icon size={15} />
                </span>
              ))}
            </aside>
            <div className="hd-main">
              <div className="hd-top">
                <strong>{t(`landing.demo_${current.key}`)}</strong>
                <span className="hd-grow" />
                <span className={`hd-bell ${scene === 2 && elapsed >= 3400 ? 'ring' : ''}`}>
                  <Bell size={14} />
                </span>
                <span className="hd-new">
                  <Plus size={12} /> {t('landing.demoNewClient')}
                </span>
              </div>
              <div className="hd-body" key={scene}>
                {scene === 0 && <RegisterScene e={elapsed} />}
                {scene === 1 && <PipelineScene e={elapsed} />}
                {scene === 2 && <DashboardScene e={elapsed} />}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="hd-tabs" role="tablist" aria-label={t('landing.demoAria')}>
        {SCENES.map((s, i) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={i === scene}
            className={`hd-tab ${i === scene ? 'on' : ''}`}
            onClick={() => jump(i)}
          >
            <s.icon size={14} />
            {t(`landing.demo_${s.key}`)}
            <i style={{ transform: `scaleX(${i === scene ? Math.min(1, elapsed / s.ms) : i < scene ? 1 : 0})` }} />
          </button>
        ))}
      </div>
    </div>
  );
}
