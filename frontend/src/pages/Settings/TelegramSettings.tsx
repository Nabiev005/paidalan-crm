import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Plus, RefreshCw, Send, Trash2 } from 'lucide-react';
import { settingsApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../hooks/useToast';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Field } from '../../components/ui/Form';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/format';
import type { TelegramRecipient } from '../../utils/types';

/** Күнүмдүк эсепти Telegram'дан ким алат */
export function TelegramSettings() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { data, error, reload } = useAsync(() => settingsApi.telegram(), []);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<{ name: string; lang: string } | null>(null);
  const [deleting, setDeleting] = useState<TelegramRecipient | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e);
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const add = () =>
    run(async () => {
      await settingsApi.addTelegram(form!);
      setForm(null);
    });
  const check = () =>
    run(async () => {
      const { linked } = await settingsApi.syncTelegram();
      if (linked) toast.success(t('settings.telegram.linked'));
      else toast.info(t('settings.telegram.checkNone'));
    });
  const send = (r: TelegramRecipient) =>
    run(async () => {
      await settingsApi.sendTelegram(r.id);
      toast.success(t('settings.telegram.sent'));
    });
  const remove = () =>
    run(async () => {
      await settingsApi.deleteTelegram(deleting!.id);
      setDeleting(null);
      toast.success(t('common.deleted'));
    });
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('settings.telegram.copied'));
    } catch (e) {
      toast.error(e);
    }
  };

  if (!data) return error ? <EmptyState title={t('settings.telegram.unavailable')} /> : <Skeleton height={44} count={3} />;

  const problem = !data.configured ? 'notConfigured' : data.error === 'telegram.badToken' ? 'badToken' : data.error ? 'unavailable' : null;

  return (
    <section className="card" style={{ maxWidth: 860 }}>
      <div className="card-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px' }}>
          <div className="card-title">{t('settings.telegram.title')}</div>
          <p className="small muted" style={{ marginTop: 4, maxWidth: 560 }}>{t('settings.telegram.hint')}</p>
          {data.bot && <p className="small muted">{t('settings.telegram.bot')}: @{data.bot}</p>}
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setForm({ name: '', lang: i18n.language.startsWith('ru') ? 'ru' : 'ky' })} disabled={!!problem}>
          <Plus size={16} /> {t('settings.telegram.add')}
        </button>
      </div>
      <div className="card-body stack">
        {problem && <p role="alert">{t(`settings.telegram.${problem}`)}</p>}
        {!problem && !data.recipients.length && <EmptyState title={t('settings.telegram.empty')} text={t('settings.telegram.emptyText')} />}
        <ul className="settings-list">
          {data.recipients.map((r) => (
            <li key={r.id} className="tg-row">
              <div className="tg-main">
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <strong>{r.name}</strong>
                  {r.lastError ? (
                    <Badge tone="danger">{t('settings.telegram.failed')}</Badge>
                  ) : (
                    <Badge tone={r.linked ? 'success' : 'warning'}>{t(r.linked ? 'settings.telegram.linked' : 'settings.telegram.waiting')}</Badge>
                  )}
                </div>
                <div className="small muted">
                  {[r.telegramName, t(`lang.${r.lang}`), r.lastSentAt && t('settings.telegram.lastSent', { date: formatDateTime(r.lastSentAt) })].filter(Boolean).join(', ')}
                </div>
              </div>
              {r.linked && (
                <button className="btn btn-secondary btn-sm" onClick={() => send(r)} disabled={busy || !!problem}>
                  <Send size={16} /> {t('settings.telegram.send')}
                </button>
              )}
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setDeleting(r)} aria-label={t('common.delete')}>
                <Trash2 size={16} />
              </button>
              {r.link && (
                <div className="tg-link">
                  <p className="small muted">{t('settings.telegram.steps')}</p>
                  <input className="input" readOnly value={r.link} onFocus={(e) => e.target.select()} aria-label={t('settings.telegram.copy')} />
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => copy(r.link!)}>
                      <Copy size={16} /> {t('settings.telegram.copy')}
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={check} disabled={busy}>
                      <RefreshCw size={16} /> {t('settings.telegram.check')}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={t('settings.telegram.add')}
        width={440}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setForm(null)}>{t('common.cancel')}</button>
            <button className="btn btn-primary" onClick={add} disabled={busy || (form?.name.trim().length ?? 0) < 2}>{t('common.add')}</button>
          </>
        }
      >
        {form && (
          <div className="stack">
            <Field label={t('settings.telegram.name')}>
              <input className="input" autoFocus maxLength={60} value={form.name} placeholder={t('settings.telegram.namePlaceholder')} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label={t('settings.telegram.lang')}>
              <select className="input" value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value })}>
                <option value="ky">{t('lang.ky')}</option>
                <option value="ru">{t('lang.ru')}</option>
              </select>
            </Field>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        danger
        loading={busy}
        title={t('settings.deleteTitle')}
        text={t('settings.telegram.deleteText', { name: deleting?.name })}
        confirmText={t('common.delete')}
      />
    </section>
  );
}
