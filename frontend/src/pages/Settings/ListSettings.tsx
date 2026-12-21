import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { settingsApi, type ReorderKind } from '../../services';
import { useReference } from '../../hooks/useReference';
import { useToast } from '../../hooks/useToast';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Field } from '../../components/ui/Form';
import { Badge } from '../../components/ui/Badge';
import { TaskTypeIcon, TASK_ICON_KEYS } from '../../components/client/TaskTypeIcon';
import type { CustomField, FieldType, OpenState, Pipeline, Source, Stage, StageKind, TaskIcon, TaskType } from '../../utils/types';
import { tn } from '../../i18n';

/** Формадагы «Тип этапа»: ачык кадамдын үч түрү жана эки жабык түрү */
type StageType = OpenState | Exclude<StageKind, 'OPEN'>;
const STAGE_TYPES: StageType[] = ['NEW', 'WORK', 'PROCESS', 'WON', 'LOST'];
const typeOf = (s: Pick<Stage, 'kind' | 'openState'>): StageType => (s.kind === 'OPEN' ? s.openState : s.kind);
const kindOf = (type: StageType): { kind: StageKind; openState: OpenState } =>
  type === 'WON' || type === 'LOST' ? { kind: type, openState: 'PROCESS' } : { kind: 'OPEN', openState: type };

const PALETTE = ['#5170FF', '#0EA5E9', '#8B5CF6', '#F59E0B', '#1F7A4D', '#8A2A2A', '#E1306C', '#25D366', '#141A33', '#A3480F', '#27A8C8', '#5D6585'];

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <div className="color-picker">
      {PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          className={`swatch ${value.toLowerCase() === c.toLowerCase() ? 'active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          aria-label={c}
        />
      ))}
      <label className="swatch swatch-custom" title={t('settings.customColor')}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      </label>
    </div>
  );
}

/** Тизменин жалпы көрүнүшү: тартибин жылдыруу, түзөтүү, өчүрүү */
function SortableList<T extends { id: string; isActive: boolean }>({
  kind,
  items,
  render,
  onEdit,
  onDelete,
  onToggle,
}: {
  kind: ReorderKind;
  items: T[];
  render: (item: T) => ReactNode;
  onEdit: (item: T) => void;
  onDelete: (item: T) => void;
  onToggle: (item: T) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { reload } = useReference();

  const move = async (index: number, dir: -1 | 1) => {
    const ids = items.map((i) => i.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await settingsApi.reorder(kind, ids);
      await reload();
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <ul className="settings-list">
      {items.map((item, i) => (
        <li key={item.id} className={item.isActive ? '' : 'inactive'}>
          <div className="settings-order">
            <button className="btn btn-ghost btn-icon btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('settings.moveUp')}>
              <ArrowUp size={16} />
            </button>
            <button className="btn btn-ghost btn-icon btn-sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={t('settings.moveDown')}>
              <ArrowDown size={16} />
            </button>
          </div>
          <div className="grow" style={{ minWidth: 0 }}>
            {render(item)}
          </div>
          <label className="switch" title={item.isActive ? t('settings.active') : t('settings.inactive')}>
            <input type="checkbox" checked={item.isActive} onChange={() => onToggle(item)} />
            <span />
          </label>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onEdit(item)} aria-label={t('common.edit')}>
            <Pencil size={16} />
          </button>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onDelete(item)} aria-label={t('common.delete')}>
            <Trash2 size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function useListActions<T extends { id: string; isActive: boolean }>(api: {
  update: (id: string, body: { isActive: boolean }) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { reload } = useReference();
  const [deleting, setDeleting] = useState<T | null>(null);

  const toggle = async (item: T) => {
    try {
      await api.update(item.id, { isActive: !item.isActive });
      await reload();
    } catch (e) {
      toast.error(e);
    }
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await api.remove(deleting.id);
      toast.success(t('common.deleted'));
      await reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setDeleting(null);
    }
  };
  return { toggle, deleting, setDeleting, confirmDelete };
}

function SectionHead({ title, hint, onAdd, addLabel }: { title: string; hint: string; onAdd: () => void; addLabel: string }) {
  return (
    <div className="card-header" style={{ alignItems: 'flex-start' }}>
      <div>
        <div className="card-title">{title}</div>
        <p className="small muted" style={{ marginTop: 4, maxWidth: 560 }}>{hint}</p>
      </div>
      <button className="btn btn-primary btn-sm" onClick={onAdd}>
        <Plus size={16} /> {addLabel}
      </button>
    </div>
  );
}

function SaveFooter({ onCancel, onSave, saving }: { onCancel: () => void; onSave: () => void; saving: boolean }) {
  const { t } = useTranslation();
  return (
    <>
      <button className="btn btn-secondary" onClick={onCancel}>
        {t('common.cancel')}
      </button>
      <button className="btn btn-primary" onClick={onSave} disabled={saving}>
        {t('common.save')}
      </button>
    </>
  );
}

// ───────────── Этаптар ─────────────

/** Воронкалар: ар биринин өз этаптары жана менюда өз барагы бар */
function PipelinesSettings({ selected, onSelect, autoAdd, onAutoAdded }: { selected: string; onSelect: (id: string) => void; autoAdd?: boolean; onAutoAdded?: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { pipelines, stages, reload } = useReference();
  const actions = useListActions<Pipeline>({ update: settingsApi.updatePipeline, remove: settingsApi.deletePipeline });
  const [editing, setEditing] = useState<Partial<Pipeline> | null>(null);
  const [form, setForm] = useState({ name: '', color: PALETTE[0] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) setForm({ name: editing.name ?? '', color: editing.color ?? PALETTE[0] });
  }, [editing]);

  useEffect(() => {
    if (autoAdd) {
      setEditing({});
      onAutoAdded?.();
    }
  }, [autoAdd, onAutoAdded]);

  const save = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing?.id) await settingsApi.updatePipeline(editing.id, { ...form, name: form.name.trim() });
      else {
        const created = await settingsApi.createPipeline({ ...form, name: form.name.trim() });
        onSelect(created.id);
      }
      toast.success(t('common.saved'));
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <SectionHead title={t('settings.pipelines')} hint={t('settings.pipelinesHint')} onAdd={() => setEditing({})} addLabel={t('settings.addPipeline')} />
      <div className="card-body">
        <SortableList
          kind="pipelines"
          items={pipelines}
          onEdit={setEditing}
          onDelete={actions.setDeleting}
          onToggle={actions.toggle}
          render={(p) => (
            <button type="button" className={`pipeline-pick ${p.id === selected ? 'active' : ''}`} onClick={() => onSelect(p.id)} aria-pressed={p.id === selected}>
              <span className="stage-dot" style={{ background: p.color, width: 12, height: 12 }} />
              <span className="ellipsis" style={{ fontWeight: 600 }}>{tn(p.name)}</span>
              <span className="small muted">{t('settings.stageCount', { count: stages.filter((s) => s.pipelineId === p.id).length })}</span>
            </button>
          )}
        />
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t('settings.editPipeline') : t('settings.addPipeline')} width={480} footer={<SaveFooter onCancel={() => setEditing(null)} onSave={save} saving={saving} />}>
        <div className="stack">
          <Field label={t('settings.name')} hint={editing?.id ? undefined : t('settings.pipelineNewHint')}>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </Field>
          <Field label={t('settings.color')}>
            <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          </Field>
        </div>
      </Modal>
      <ConfirmDialog open={!!actions.deleting} onClose={() => actions.setDeleting(null)} onConfirm={actions.confirmDelete} danger title={t('settings.deleteTitle')} text={t('settings.deletePipelineText', { name: tn(actions.deleting?.name ?? '') })} confirmText={t('common.delete')} />
    </section>
  );
}

export function StagesSettings({ autoAdd, onAutoAdded }: { autoAdd?: boolean; onAutoAdded?: () => void } = {}) {
  const { pipelines } = useReference();
  const [selected, setSelected] = useState('');
  const current = pipelines.find((p) => p.id === selected) ?? pipelines[0];
  return (
    <>
      <PipelinesSettings selected={current?.id ?? ''} onSelect={setSelected} autoAdd={autoAdd} onAutoAdded={onAutoAdded} />
      {current && <PipelineStages pipeline={current} />}
    </>
  );
}

function PipelineStages({ pipeline }: { pipeline: Pipeline }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { stages: allStages, reload } = useReference();
  // Өчүрүлгөн (неактив) этаптар да көрүнүшү керек — stagesOf аларды чыпкалайт
  const stages = allStages.filter((s) => s.pipelineId === pipeline.id);
  const actions = useListActions<Stage>({ update: settingsApi.updateStage, remove: settingsApi.deleteStage });
  const [editing, setEditing] = useState<Partial<Stage> | null>(null);
  const [form, setForm] = useState({ name: '', color: PALETTE[0], type: 'PROCESS' as StageType });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) setForm({ name: editing.name ?? '', color: editing.color ?? PALETTE[0], type: editing.kind ? typeOf(editing as Stage) : 'PROCESS' });
  }, [editing]);

  const save = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const data = { name: form.name.trim(), color: form.color, ...kindOf(form.type) };
      if (editing?.id) await settingsApi.updateStage(editing.id, data);
      else await settingsApi.createStage({ ...data, pipelineId: pipeline.id });
      toast.success(t('common.saved'));
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <SectionHead title={t('settings.stagesOf', { name: tn(pipeline.name) })} hint={t('settings.stagesHint')} onAdd={() => setEditing({})} addLabel={t('settings.addStage')} />
      <div className="card-body">
        <SortableList
          kind="stages"
          items={stages}
          onEdit={setEditing}
          onDelete={actions.setDeleting}
          onToggle={actions.toggle}
          render={(s) => (
            <div className="row" style={{ gap: 10 }}>
              <span className="stage-dot" style={{ background: s.color, width: 12, height: 12 }} />
              <span style={{ fontWeight: 500 }} className="ellipsis">{tn(s.name)}</span>
              <Badge tone={s.kind === 'WON' ? 'success' : s.kind === 'LOST' ? 'danger' : 'neutral'}>{t(`stageKind.${typeOf(s)}`)}</Badge>
            </div>
          )}
        />
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t('settings.editStage') : t('settings.addStage')} width={480} footer={<SaveFooter onCancel={() => setEditing(null)} onSave={save} saving={saving} />}>
        <div className="stack">
          <Field label={t('settings.name')}>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </Field>
          <Field label={t('settings.color')}>
            <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          </Field>
          <Field label={t('settings.stageKind')} hint={t(`stageKindHint.${form.type}`)}>
            <div className="chips">
              {STAGE_TYPES.map((k) => (
                <button key={k} type="button" className={`chip ${form.type === k ? 'active' : ''}`} onClick={() => setForm({ ...form, type: k })}>
                  {t(`stageKind.${k}`)}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Modal>
      <ConfirmDialog open={!!actions.deleting} onClose={() => actions.setDeleting(null)} onConfirm={actions.confirmDelete} danger title={t('settings.deleteTitle')} text={t('settings.deleteStageText', { name: tn(actions.deleting?.name ?? '') })} confirmText={t('common.delete')} />
    </section>
  );
}

// ───────────── Булактар ─────────────

export function SourcesSettings() {
  const { t } = useTranslation();
  const toast = useToast();
  const { sources, reload } = useReference();
  const actions = useListActions<Source>({ update: settingsApi.updateSource, remove: settingsApi.deleteSource });
  const [editing, setEditing] = useState<Partial<Source> | null>(null);
  const [form, setForm] = useState({ name: '', color: PALETTE[0] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) setForm({ name: editing.name ?? '', color: editing.color ?? PALETTE[0] });
  }, [editing]);

  const save = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing?.id) await settingsApi.updateSource(editing.id, { ...form, name: form.name.trim() });
      else await settingsApi.createSource({ ...form, name: form.name.trim() });
      toast.success(t('common.saved'));
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <SectionHead title={t('settings.tabs.sources')} hint={t('settings.sourcesHint')} onAdd={() => setEditing({})} addLabel={t('settings.addSource')} />
      <div className="card-body">
        <SortableList
          kind="sources"
          items={sources}
          onEdit={setEditing}
          onDelete={actions.setDeleting}
          onToggle={actions.toggle}
          render={(s) => (
            <span className="source-tag" style={{ fontSize: 'var(--font-size-md)', fontWeight: 500 }}>
              <span className="source-dot" style={{ background: s.color, width: 12, height: 12 }} />
              {tn(s.name)}
            </span>
          )}
        />
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t('settings.editSource') : t('settings.addSource')} width={480} footer={<SaveFooter onCancel={() => setEditing(null)} onSave={save} saving={saving} />}>
        <div className="stack">
          <Field label={t('settings.name')}>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus placeholder="Instagram, WhatsApp, TikTok..." />
          </Field>
          <Field label={t('settings.color')}>
            <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          </Field>
        </div>
      </Modal>
      <ConfirmDialog open={!!actions.deleting} onClose={() => actions.setDeleting(null)} onConfirm={actions.confirmDelete} danger title={t('settings.deleteTitle')} text={t('settings.deleteSourceText', { name: tn(actions.deleting?.name ?? '') })} confirmText={t('common.delete')} />
    </section>
  );
}

// ───────────── Задача түрлөрү ─────────────

export function TaskTypesSettings() {
  const { t } = useTranslation();
  const toast = useToast();
  const { taskTypes, reload } = useReference();
  const actions = useListActions<TaskType>({ update: settingsApi.updateTaskType, remove: settingsApi.deleteTaskType });
  const [editing, setEditing] = useState<Partial<TaskType> | null>(null);
  const [form, setForm] = useState({ name: '', icon: 'phone' as TaskIcon });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) setForm({ name: editing.name ?? '', icon: editing.icon ?? 'phone' });
  }, [editing]);

  const save = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing?.id) await settingsApi.updateTaskType(editing.id, { ...form, name: form.name.trim() });
      else await settingsApi.createTaskType({ ...form, name: form.name.trim() });
      toast.success(t('common.saved'));
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <SectionHead title={t('settings.tabs.taskTypes')} hint={t('settings.taskTypesHint')} onAdd={() => setEditing({})} addLabel={t('settings.addTaskType')} />
      <div className="card-body">
        <SortableList
          kind="task-types"
          items={taskTypes}
          onEdit={setEditing}
          onDelete={actions.setDeleting}
          onToggle={actions.toggle}
          render={(s) => (
            <span className="row" style={{ gap: 10, fontWeight: 500 }}>
              <TaskTypeIcon icon={s.icon} size={18} />
              {tn(s.name)}
            </span>
          )}
        />
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t('settings.editTaskType') : t('settings.addTaskType')} width={480} footer={<SaveFooter onCancel={() => setEditing(null)} onSave={save} saving={saving} />}>
        <div className="stack">
          <Field label={t('settings.name')}>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </Field>
          <Field label={t('settings.icon')}>
            <div className="chips">
              {TASK_ICON_KEYS.map((icon) => (
                <button key={icon} type="button" className={`chip ${form.icon === icon ? 'active' : ''}`} onClick={() => setForm({ ...form, icon })}>
                  <TaskTypeIcon icon={icon} /> {t(`taskIcon.${icon}`)}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Modal>
      <ConfirmDialog open={!!actions.deleting} onClose={() => actions.setDeleting(null)} onConfirm={actions.confirmDelete} danger title={t('settings.deleteTitle')} text={t('settings.deleteTaskTypeText', { name: tn(actions.deleting?.name ?? '') })} confirmText={t('common.delete')} />
    </section>
  );
}

// ───────────── Кошумча талаалар ─────────────

const FIELD_TYPES: FieldType[] = ['TEXT', 'TEXTAREA', 'NUMBER', 'MONEY', 'SELECT', 'DATE', 'CHECKBOX'];

export function FieldsSettings() {
  const { t } = useTranslation();
  const toast = useToast();
  const { fields, reload } = useReference();
  const [editing, setEditing] = useState<Partial<CustomField> | null>(null);
  const [form, setForm] = useState({ label: '', type: 'TEXT' as FieldType, options: [] as string[], required: false, showInList: false, isActive: true });
  const [optionInput, setOptionInput] = useState('');
  const [saving, setSaving] = useState(false);
  const toFieldBody = (f: CustomField) => ({ label: f.label, type: f.type, options: f.options, required: f.required, showInList: f.showInList });
  const actions = useListActions<CustomField>({
    update: (id, body) => {
      const f = fields.find((x) => x.id === id)!;
      return settingsApi.updateField(id, { ...toFieldBody(f), ...body });
    },
    remove: settingsApi.deleteField,
  });

  useEffect(() => {
    if (editing) {
      setForm({
        label: editing.label ?? '',
        type: editing.type ?? 'TEXT',
        options: editing.options ?? [],
        required: editing.required ?? false,
        showInList: editing.showInList ?? false,
        isActive: editing.isActive ?? true,
      });
      setOptionInput('');
    }
  }, [editing]);

  const addOption = () => {
    const v = optionInput.trim();
    if (v && !form.options.includes(v)) setForm({ ...form, options: [...form.options, v] });
    setOptionInput('');
  };

  const save = async () => {
    if (!form.label.trim()) return;
    if (form.type === 'SELECT' && !form.options.length) return toast.error(t('settings.optionsRequired'));
    setSaving(true);
    try {
      const body = { ...form, label: form.label.trim() };
      if (editing?.id) await settingsApi.updateField(editing.id, body);
      else await settingsApi.createField(body);
      toast.success(t('common.saved'));
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <SectionHead title={t('settings.tabs.fields')} hint={t('settings.fieldsHint')} onAdd={() => setEditing({})} addLabel={t('settings.addField')} />
      <div className="card-body">
        <SortableList
          kind="fields"
          items={fields}
          onEdit={setEditing}
          onDelete={actions.setDeleting}
          onToggle={actions.toggle}
          render={(f) => (
            <div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 500 }}>{tn(f.label)}</span>
                <Badge tone="neutral">{t(`fieldType.${f.type}`)}</Badge>
                {f.required && <Badge tone="warning">{t('settings.required')}</Badge>}
                {f.showInList && <Badge tone="brand">{t('settings.inList')}</Badge>}
              </div>
              {f.type === 'SELECT' && <div className="small muted ellipsis">{f.options.map(tn).join(' · ')}</div>}
            </div>
          )}
        />
        {!fields.length && <p className="muted small">{t('settings.noFields')}</p>}
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t('settings.editField') : t('settings.addField')} width={520} footer={<SaveFooter onCancel={() => setEditing(null)} onSave={save} saving={saving} />}>
        <div className="stack">
          <Field label={t('settings.fieldLabel')}>
            <input className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} autoFocus placeholder={t('settings.fieldLabelPlaceholder')} />
          </Field>
          <Field label={t('settings.fieldType')}>
            <select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as FieldType })}>
              {FIELD_TYPES.map((ft) => (
                <option key={ft} value={ft}>
                  {t(`fieldType.${ft}`)}
                </option>
              ))}
            </select>
          </Field>
          {form.type === 'SELECT' && (
            <Field label={t('settings.options')}>
              <div className="stack-sm">
                <div className="row" style={{ gap: 8 }}>
                  <input
                    className="input"
                    value={optionInput}
                    onChange={(e) => setOptionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addOption();
                      }
                    }}
                    placeholder={t('settings.optionPlaceholder')}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addOption}>
                    <Plus size={16} />
                  </button>
                </div>
                <div className="chips">
                  {form.options.map((o) => (
                    <span key={o} className="chip active">
                      {o}
                      <button type="button" className="chip-remove" onClick={() => setForm({ ...form, options: form.options.filter((x) => x !== o) })} aria-label={t('common.remove')}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </Field>
          )}
          <label className="checkbox">
            <input type="checkbox" checked={form.required} onChange={(e) => setForm({ ...form, required: e.target.checked })} />
            <span>{t('settings.requiredLabel')}</span>
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={form.showInList} onChange={(e) => setForm({ ...form, showInList: e.target.checked })} />
            <span>{t('settings.showInListLabel')}</span>
          </label>
        </div>
      </Modal>
      <ConfirmDialog open={!!actions.deleting} onClose={() => actions.setDeleting(null)} onConfirm={actions.confirmDelete} danger title={t('settings.deleteTitle')} text={t('settings.deleteFieldText', { name: tn(actions.deleting?.label ?? '') })} confirmText={t('common.delete')} />
    </section>
  );
}
