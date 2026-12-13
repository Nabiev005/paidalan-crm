import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';

/** Түзөтүү режиминин тилкеси: сактоо, жокко чыгаруу, демейкиге кайтаруу */
export function EditBar({ onSave, onCancel, onReset, saving, children }: { onSave: () => void; onCancel: () => void; onReset?: () => void; saving?: boolean; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="edit-bar" role="region" aria-label={t('widget.editMode')}>
      <span className="grow">{children ?? t('widget.editHint')}</span>
      {onReset && (
        <button className="btn btn-secondary btn-sm" onClick={onReset} disabled={saving}>
          <RotateCcw size={15} /> {t('widget.reset')}
        </button>
      )}
      <button className="btn btn-secondary btn-sm" onClick={onCancel} disabled={saving}>
        {t('common.cancel')}
      </button>
      <button className="btn btn-primary btn-sm" onClick={onSave} disabled={saving}>
        {t('common.save')}
      </button>
    </div>
  );
}
