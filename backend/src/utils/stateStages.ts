import { translateName } from '../i18n/names';

export interface OpenStage {
  id: string;
  pipelineId: string;
  name: string;
}

const named = (s: OpenStage, ru: string) => translateName('ru', s.name).trim().toLowerCase() === ru;

/**
 * Ар бир сатуу жолунан «Необработан» жана «В работе» кадамдарын табат.
 * Ушундай аталган кадам болсо, ошол алынат; болбосо, ирети боюнча: биринчиси жана экинчиси.
 * `stages` ачык кадамдар, ирети боюнча.
 */
export function pickStateStages(stages: OpenStage[]): { first: string[]; second: string[] } {
  const byPipeline = new Map<string, OpenStage[]>();
  for (const s of stages) byPipeline.set(s.pipelineId, [...(byPipeline.get(s.pipelineId) ?? []), s]);
  const first: string[] = [];
  const second: string[] = [];
  for (const list of byPipeline.values()) {
    const newNamed = list.find((s) => named(s, 'необработан'));
    const workNamed = list.find((s) => s !== newNamed && named(s, 'в работе'));
    const nw = newNamed ?? list.find((s) => s !== workNamed);
    const work = workNamed ?? list.find((s) => s !== nw);
    if (nw) first.push(nw.id);
    if (work) second.push(work.id);
  }
  return { first, second };
}
