import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, LogIn, User as UserIcon, AlertCircle, Crown, Briefcase, ClipboardPen } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { errorMessage } from '../../services/api';
import { authApi } from '../../services';
import type { Role } from '../../utils/types';
import { setLanguage } from '../../i18n';
import { Logo } from '../../components/ui/Sidebar';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import './LoginPage.css';

/** Seed'деги демо аккаунттардын жалпы сырсөзү. `disable-demo` иштетилгенде, сервер бош тизме кайтарат жана баскычтар жашырылат. */
const DEMO_PASSWORD = 'Demo2026!';
const ROLE_ICON: Record<Role, typeof Crown> = { ADMIN: Crown, SELLER: Briefcase, REGISTRAR: ClipboardPen };
type DemoAccount = { username: string; name: string; role: Role };

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState<DemoAccount[]>([]);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);

  useEffect(() => {
    authApi.demoAccounts().then(setDemo).catch(() => setDemo([]));
    authApi.config().then((c) => setGoogleClientId(c.googleClientId)).catch(() => setGoogleClientId(null));
  }, []);

  /** Сырсөз же Google менен кирүү — экөө тең бир жерде бүтөт */
  const enter = async (fn: () => Promise<unknown>) => {
    setError('');
    setLoading(true);
    try {
      await fn();
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const doLogin = (u: string, p: string) => enter(() => login(u, p, remember));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    doLogin(username, password);
  };

  return (
    <div className="login-page">
      <div className="login-lang">
        {(['ky', 'ru'] as const).map((l) => (
          <button key={l} className={`chip ${i18n.language === l ? 'active' : ''}`} onClick={() => setLanguage(l)}>
            {t(`lang.${l}`)}
          </button>
        ))}
      </div>
      <form className="card login-card" onSubmit={submit}>
        <div className="login-logo">
          <Logo />
        </div>
        <div>
          <h1>{t('auth.title')}</h1>
          <p className="muted" style={{ marginTop: 4 }}>{t('auth.subtitle')}</p>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {googleClientId && (
          <>
            <GoogleSignInButton
              clientId={googleClientId}
              locale={i18n.language === 'ru' ? 'ru' : 'ky'}
              onCredential={(credential) => enter(() => loginWithGoogle(credential, remember))}
              onError={() => setError(t('auth.googleUnavailable'))}
            />
            <div className="login-divider">
              <span>{t('auth.orPassword')}</span>
            </div>
          </>
        )}

        <label className="field">
          <span className="field-label">{t('auth.username')}</span>
          <div className="input-icon">
            <UserIcon size={18} />
            <input className="input" autoComplete="username" autoFocus={!googleClientId} required value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
        </label>

        <label className="field">
          <span className="field-label">{t('auth.password')}</span>
          <div className="input-icon" style={{ position: 'relative' }}>
            <Lock size={18} />
            <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingRight: 48 }} />
            <button type="button" className="btn btn-ghost btn-icon btn-sm login-eye" onClick={() => setShow(!show)} aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>

        <label className="checkbox">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>{t('auth.remember')}</span>
        </label>

        <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
          <LogIn size={18} />
          {t('auth.submit')}
        </button>
        {demo.length > 0 && (
          <div className="login-demo">
            <div className="login-demo-title">{t('auth.demoTitle')}</div>
            <div className="login-demo-grid">
              {demo.map((a) => {
                const Icon = ROLE_ICON[a.role];
                return (
                  <button key={a.username} type="button" className="login-demo-btn" disabled={loading} onClick={() => doLogin(a.username, DEMO_PASSWORD)}>
                    <Icon size={18} />
                    <span>
                      <strong>{t(`roles.${a.role}`)}</strong>
                      <small>{a.username}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="small muted">{t('auth.demoHint', { password: DEMO_PASSWORD })}</p>
          </div>
        )}
        <p className="small muted" style={{ textAlign: 'center' }}>{t('auth.lockHint')}</p>
        <div className="row small" style={{ justifyContent: 'center', gap: 16 }}>
          <Link to="/guide">{t('landing.navFlow')}</Link>
          <Link to="/privacy">{t('privacy.title')}</Link>
        </div>
      </form>
    </div>
  );
}
