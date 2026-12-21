import { describe, expect, it } from 'vitest';
import { pickStateStages } from './stateStages';

const st = (id: string, name: string, pipelineId = 'p') => ({ id, name, pipelineId });

describe('pickStateStages', () => {
  it('аталышы жок болсо, ирети боюнча', () => {
    expect(pickStateStages([st('a', 'Новый лид'), st('b', 'Связались'), st('c', 'Недозвон')])).toEqual({ first: ['a'], second: ['b'] });
  });
  it('«Необработан» жана «В работе» аты боюнча табылат, ирети маанилүү эмес', () => {
    const r = pickStateStages([st('a', 'НОВЫЙ ЛИД'), st('b', 'Недозвон'), st('c', 'НЕОБРАБОТАН'), st('d', 'Иштелүүдө'), st('e', 'Процесс')]);
    expect(r).toEqual({ first: ['c'], second: ['d'] });
  });
  it('бири гана аталса, экинчиси калгандардан ирети боюнча', () => {
    expect(pickStateStages([st('a', 'Новый лид'), st('b', 'Карала элек'), st('c', 'Связались')])).toEqual({ first: ['b'], second: ['a'] });
    expect(pickStateStages([st('a', 'В работе'), st('b', 'Новый лид')])).toEqual({ first: ['b'], second: ['a'] });
  });
  it('ар бир сатуу жолу өзүнчө', () => {
    expect(pickStateStages([st('a', 'X', 'p1'), st('b', 'Y', 'p2'), st('c', 'В работе', 'p1')])).toEqual({ first: ['a', 'b'], second: ['c'] });
  });
});
