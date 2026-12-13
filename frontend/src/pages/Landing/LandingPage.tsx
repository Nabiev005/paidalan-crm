import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  ClipboardPen,
  Clock,
  Crown,
  GripVertical,
  LogIn,
  Phone,
  Plus,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { setLanguage } from '../../i18n';
import { Logo } from '../../components/ui/Sidebar';
import './LandingPage.css';

/** Воронканын этаптары (seed'деги демейки этаптар менен бирдей түстөр) */
const STAGES = [
  { key: 'stage1', color: '#5170FF', cards: ['Айбек Н.', 'Жылдыз К.', 'Руслан Э.'] },
  { key: 'stage2', color: '#0EA5E9', cards: ['Нургүл А.', 'Тимур С.'] },
  { key: 'stage3', color: '#8B5CF6', cards: ['Динара С.', 'Эрлан М.'] },
  { key: 'stage4', color: '#F59E0B', cards: ['Бакыт Ж.'] },
  { key: 'stage5', color: '#1F7A4D', cards: ['Асель Т.'] },
] as const;

/** Мышканы ээрчип, 3D тактаны бир аз буруп турат (reduced-motion күйүк болсо — жок) */
function useTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        el.style.setProperty('--tilt-z', `${x * 10}deg`);
        el.style.setProperty('--tilt-x', `${y * -8}deg`);
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);
  return ref;
}

function Board3D() {
  const { t } = useTranslation();
  const tiltRef = useTilt<HTMLDivElement>();
  return (
    <div className="lp-scene" ref={tiltRef} role="img" aria-label={t('landing.boardHint')}>
      <div className="lp-board">
        <div className="lp-floor" />
        {STAGES.map((s, i) => (
          <div key={s.key} className={`lp-col ${i === STAGES.length - 1 ? 'won' : ''}`} style={{ '--c': s.color, '--i': i } as React.CSSProperties}>
            <div className="lp-slab lp-slab-3" />
            <div className="lp-slab lp-slab-2" />
            <div className="lp-slab lp-slab-1">
              <div className="lp-col-head">
                <span className="lp-dot" />
                <span className="lp-col-name">{t(`landing.${s.key}`)}</span>
              </div>
              {s.cards.map((name, k) => (
                <div key={name} className="lp-card" style={{ '--k': k } as React.CSSProperties}>
                  <span>{name}</span>
                  <i />
                </div>
              ))}
            </div>
          </div>
        ))}
        {/* Воронка боюнча жылып бара жаткан кардар */}
        <div className="lp-traveler">
          <div className="lp-traveler-card">
            <strong>Азамат Т.</strong>
            <span>MacBook Air M2</span>
            <span className="lp-src">Instagram</span>
          </div>
          <div className="lp-sale">+64 900 сом</div>
        </div>
      </div>
    </div>
  );
}

function StepMock({ step }: { step: number }) {
  const { t } = useTranslation();
  switch (step) {
    case 1:
      return (
        <div className="lp-mock">
          <div className="lp-field">
            <span>{t('landing.mockName')}</span>
            <div className="lp-input">Азамат Токтосунов</div>
          </div>
          <div className="lp-field">
            <span>{t('landing.mockPhone')}</span>
            <div className="lp-input num">+996 700 123 456</div>
          </div>
          <div className="lp-field">
            <span>{t('landing.mockSource')}</span>
            <div className="lp-chips">
              <span className="lp-chip on" style={{ '--c': '#E1306C' } as React.CSSProperties}>
                Instagram
              </span>
              <span className="lp-chip" style={{ '--c': '#25D366' } as React.CSSProperties}>
                WhatsApp
              </span>
              <span className="lp-chip" style={{ '--c': '#141A33' } as React.CSSProperties}>
                TikTok
              </span>
            </div>
          </div>
        </div>
      );
    case 2:
      return (
        <div className="lp-mock lp-mock-row">
          <span className="lp-ico green">
            <UserPlus size={16} />
          </span>
          <div className="lp-grow">
            <strong>{t('landing.mockAssigned')}</strong>
            <span className="lp-muted">Азамат Токтосунов</span>
          </div>
          <span className="lp-muted num">14:32</span>
        </div>
      );
    case 3:
      return (
        <div className="lp-mock lp-mock-list">
          <div className="lp-mock-row">
            <span className="lp-ico red">
              <AlarmClock size={16} />
            </span>
            <div className="lp-grow">
              <strong>{t('landing.mockTask2')}</strong>
              <span className="lp-red">{t('landing.mockOverdue')}</span>
            </div>
          </div>
          <div className="lp-mock-row">
            <span className="lp-ico amber">
              <Phone size={16} />
            </span>
            <div className="lp-grow">
              <strong>{t('landing.mockTask1')}</strong>
              <span className="lp-muted">
                <Clock size={12} /> {t('landing.mockToday')}
              </span>
            </div>
          </div>
        </div>
      );
    case 4:
      return (
        <div className="lp-mock lp-steps">
          {STAGES.slice(0, 4).map((s, i) => (
            <span key={s.key} className={`lp-stage ${i === 2 ? 'current' : i < 2 ? 'done' : ''}`} style={{ '--c': s.color } as React.CSSProperties}>
              {i < 2 && <Check size={12} />}
              {t(`landing.${s.key}`)}
            </span>
          ))}
        </div>
      );
    default:
      return (
        <div className="lp-mock lp-mock-row">
          <span className="lp-ico green">
            <Check size={16} />
          </span>
          <div className="lp-grow">
            <strong>MacBook Air M2 13"</strong>
            <span className="lp-muted">{t('landing.mockPayment')}</span>
          </div>
          <strong className="num">64 900 сом</strong>
        </div>
      );
  }
}

const ROLES = [
  { key: 'ADMIN', icon: Crown, text: 'roleAdminText', where: 'roleAdminWhere' },
  { key: 'SELLER', icon: Briefcase, text: 'roleSellerText', where: 'roleSellerWhere' },
  { key: 'REGISTRAR', icon: ClipboardPen, text: 'roleRegistrarText', where: 'roleRegistrarWhere' },
] as const;

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const enter = user ? { to: '/', label: t('landing.backToApp') } : { to: '/login', label: t('landing.heroCta') };

  return (
    <div className="lp">
      <header className="lp-nav">
        <Link to="/guide" className="lp-logo" aria-label={t('app.name')}>
          <Logo compact />
        </Link>
        <nav className="lp-links" aria-label={t('landing.guide')}>
          <a href="#flow">{t('landing.navFlow')}</a>
          <a href="#roles">{t('landing.navRoles')}</a>
          <a href="#admin">{t('landing.navAdmin')}</a>
        </nav>
        <div className="lp-nav-end">
          <div className="lp-lang" role="group" aria-label={t('nav.language')}>
            {(['ky', 'ru'] as const).map((l) => (
              <button key={l} className={i18n.language === l ? 'on' : ''} onClick={() => setLanguage(l)}>
                {l === 'ky' ? 'KG' : 'RU'}
              </button>
            ))}
          </div>
          <Link to={enter.to} className="btn btn-primary btn-sm">
            <LogIn size={16} /> {user ? t('landing.backToApp') : t('landing.login')}
          </Link>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-text">
          <h1>{t('landing.heroTitle')}</h1>
          <p>{t('landing.heroLead')}</p>
          <div className="lp-actions">
            <Link to={enter.to} className="btn btn-primary lp-btn-lg">
              {enter.label}
            </Link>
            <a href="#flow" className="btn btn-secondary lp-btn-lg">
              {t('landing.heroSecondary')}
            </a>
          </div>
        </div>
        <Board3D />
      </section>

      <section className="lp-section" id="flow">
        <div className="lp-flow">
          <div className="lp-flow-head">
            <h2>{t('landing.flowTitle')}</h2>
            <p>{t('landing.flowLead')}</p>
          </div>
          <ol className="lp-flow-steps">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n} className="lp-step">
                <span className="lp-step-num num">{n}</span>
                <div className="lp-step-text">
                  <h3>{t(`landing.step${n}Title`)}</h3>
                  <p>{t(`landing.step${n}Text`)}</p>
                </div>
                <StepMock step={n} />
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-section lp-roles-wrap" id="roles">
        <h2>{t('landing.rolesTitle')}</h2>
        <p className="lp-lead">{t('landing.rolesLead')}</p>
        <div className="lp-roles">
          {ROLES.map((r) => (
            <div key={r.key} className="lp-role">
              <span className="lp-role-icon">
                <r.icon size={22} />
              </span>
              <h3>{t(`roles.${r.key}`)}</h3>
              <p>{t(`landing.${r.text}`)}</p>
              <p className="lp-where">{t(`landing.${r.where}`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section lp-admin" id="admin">
        <div className="lp-admin-text">
          <h2>{t('landing.adminTitle')}</h2>
          <p>{t('landing.adminText')}</p>
          <ul>
            {[1, 2, 3, 4].map((n) => (
              <li key={n}>
                <Check size={18} />
                {t(`landing.admin${n}`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="lp-settings" aria-hidden="true">
          <div className="lp-settings-head">
            <strong>{t('landing.mockStages')}</strong>
            <span className="lp-add">
              <Plus size={14} /> {t('landing.mockAddStage')}
            </span>
          </div>
          {STAGES.map((s) => (
            <div key={s.key} className="lp-settings-row">
              <GripVertical size={16} className="lp-muted-ico" />
              <span className="lp-swatch" style={{ background: s.color }} />
              <span className="lp-grow">{t(`landing.${s.key}`)}</span>
              <ArrowUp size={15} className="lp-muted-ico" />
              <ArrowDown size={15} className="lp-muted-ico" />
            </div>
          ))}
        </div>
      </section>

      <section className="lp-final">
        <img src="/favicon.png" alt="" width={72} height={72} />
        <h2>{t('landing.finalTitle')}</h2>
        <p>{t('landing.finalText')}</p>
        <Link to={enter.to} className="btn lp-btn-white lp-btn-lg">
          {enter.label}
        </Link>
      </section>

      <footer className="lp-footer">{t('landing.footer')}</footer>
    </div>
  );
}
