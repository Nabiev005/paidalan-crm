import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from './ui/Modal';
import { Field } from './ui/Form';
import { authApi } from '../services';
import { fieldErrors, tokenStore } from '../services/api';
import { useToast } from '../hooks/useToast';

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrent('');
      setNext('');
      setErrors({});
    }
  }, [open]);

  const submit = async () => {
    setSaving(true);
    setErrors({});
    try {
      const r = await authApi.changePassword(current, next);
      // Башка түзмөктөрдөгү сессиялар жабылат, бул жерде жаңы токен менен улантабыз
      tokenStore.set(r.accessToken, r.refreshToken);
      toast.success(t('settings.passwordChanged'));
      onClose();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={440}
      title={t('settings.changePassword')}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !current || next.length < 8}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label={t('settings.currentPassword')}>
          <input className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} autoFocus />
        </Field>
        <Field label={t('settings.newPassword')} error={errors.newPassword} hint={t('settings.passwordHint')}>
          <input className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
