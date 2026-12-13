import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Logo } from '../../components/ui/Sidebar';
import { setLanguage } from '../../i18n';
import './PrivacyPage.css';

const SECTIONS = ['data', 'google', 'use', 'storage', 'sharing', 'rights'] as const;

/** Ачык барак: купуялык саясаты (Google OAuth жарыялоо үчүн талап кылынат) */
export default function PrivacyPage() {
  const { t, i18n } = useTranslation();
  return (
    <div className="privacy-page">
      <header className="privacy-head">
        <Link to="/" aria-label="Paidalan Techno">
          <Logo />
        </Link>
        <div className="row" style={{ gap: 6 }}>
          {(['ky', 'ru'] as const).map((l) => (
            <button key={l} className={`chip ${i18n.language === l ? 'active' : ''}`} onClick={() => setLanguage(l)}>
              {t(`lang.${l}`)}
            </button>
          ))}
        </div>
      </header>
      <article className="privacy-body">
        <h1>{t('privacy.title')}</h1>
        <p className="muted">{t('privacy.updated')}</p>
        <p>{t('privacy.intro')}</p>
        {SECTIONS.map((s) => (
          <section key={s}>
            <h2>{t(`privacy.${s}Title`)}</h2>
            <p>{t(`privacy.${s}Text`)}</p>
          </section>
        ))}
        <p>
          <Link to="/login">{t('auth.title')}</Link>
        </p>
      </article>
    </div>
  );
}
