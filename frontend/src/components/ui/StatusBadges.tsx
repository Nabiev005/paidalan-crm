import { tint } from '../../utils/format';
import { tn } from '../../i18n';

/** Админ тандаган түс менен этаптын белгиси */
export function StageBadge({ stage }: { stage: { name: string; color: string } }) {
  return (
    <span className="badge" style={{ background: tint(stage.color, 0.14), color: 'var(--color-text)' }}>
      <span className="stage-dot" style={{ background: stage.color }} />
      {tn(stage.name)}
    </span>
  );
}

/** Кардар кайдан келгени */
export function SourceBadge({ source }: { source: { name: string; color: string } | null }) {
  if (!source) return <span className="muted">—</span>;
  return (
    <span className="source-tag">
      <span className="source-dot" style={{ background: source.color }} />
      {tn(source.name)}
    </span>
  );
}
