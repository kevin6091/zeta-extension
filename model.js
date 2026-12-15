import { pickedSource, removeById, requiredText, tidy, updateById } from './common.js';

export const outcomes = [['open', '검증 전'], ['pass', '통과'], ['fix', '수정 필요']];
export const categories = [['character', '말투·캐릭터'], ['lore', '세계관·연속성'], ['player', '플레이어 선택'], ['plugin', '플러그인'], ['other', '기타']];
export const initialState = () => ({ runs: [] });

export function reduce(state, action) {
  switch (action.type) {
    case 'create': {
      const name = requiredText(action.name, 100, '검증 회차 이름을 입력해 주세요.');
      if (state.runs.length >= 30) throw new Error('검증 회차는 최대 30개까지 보관할 수 있습니다.');
      const run = { id: crypto.randomUUID(), name, tests: [] };
      return { runs: [run, ...state.runs] };
    }
    case 'add': return { runs: updateById(state.runs, action.runId, run => {
      if (run.tests.length >= 30) throw new Error('한 회차에 최대 30개 항목을 담을 수 있습니다.');
      if (!categories.some(([value]) => value === action.category)) throw new Error('검증 항목 종류를 선택해 주세요.');
      const expected = requiredText(action.expected, 260, '기대 결과를 입력해 주세요.');
      const test = { id: crypto.randomUUID(), category: action.category, expected, status: 'open', observation: '', evidence: null };
      return { ...run, tests: [...run.tests, test] };
    }) };
    case 'record': {
      if (!outcomes.some(([value]) => value === action.status)) throw new Error('검증 결과를 선택해 주세요.');
      const observation = tidy(action.observation, 1000);
      return { runs: updateById(state.runs, action.runId, run => ({
        ...run, tests: updateById(run.tests, action.id, test => {
          const evidence = action.evidence ? {
            text: requiredText(action.evidence.text, 1800, '근거 문장이 비어 있습니다.'),
            source: action.evidence.manual ? { title: '직접 추가한 근거', path: '' } : pickedSource(action.evidence),
          } : action.clearEvidence ? null : test.evidence;
          if (action.status === 'fix' && !evidence && !observation) throw new Error('수정이 필요한 이유나 선택한 근거를 남겨 주세요.');
          return { ...test, status: action.status, observation, evidence };
        }),
      })) };
    }
    case 'remove-test': return { runs: updateById(state.runs, action.runId, run => ({ ...run, tests: removeById(run.tests, action.id) })) };
    case 'remove-run': return { runs: removeById(state.runs, action.runId) };
    default: throw new Error('지원하지 않는 동작입니다.');
  }
}

const label = (list, value) => list.find(([key]) => key === value)?.[1] ?? value;
const quote = text => text.split('\n').map(line => `> ${line}`).join('\n');
const heading = text => text.replace(/\s+/g, ' ').replace(/[\\`*_{}\[\]<>#!|~]/g, '\\$&');

function formatCounts(tests) {
  const counts = outcomes.map(([key, name]) => `${name} ${tests.filter(test => test.status === key).length}개`);
  return `검증 항목 ${tests.length}개 · ${counts.join(' · ')}`;
}

function runSections(run, level) {
  const marker = '#'.repeat(level);
  const sections = run.tests.map(test => [
    `${marker}# ${label(categories, test.category)} · ${label(outcomes, test.status)}`,
    `기대 결과\n${quote(test.expected)}`,
    test.observation && `관찰\n${quote(test.observation)}`,
    test.evidence && `답변 근거 (${heading(test.evidence.source.title)})\n${quote(test.evidence.text)}`,
  ].filter(Boolean).join('\n\n'));
  return [`${marker} ${heading(run.name)}`, formatCounts(run.tests), ...sections];
}

export function formatReport(run) {
  return `${runSections(run, 1).join('\n\n')}\n`;
}

export function formatAllReports(runs) {
  const allTests = runs.flatMap(run => run.tests);
  const sections = ['# 플롯 QA 전체 회차 기록', `검증 회차 ${runs.length}개\n\n${formatCounts(allTests)}`,
    ...runs.flatMap(run => runSections(run, 2))];
  return `${sections.join('\n\n')}\n`;
}

export function reportFilename(run) {
  if (!run) return '플롯-QA_전체-회차.md';
  const name = run.name.replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim().replace(/\s+/g, '-');
  const slug = Array.from(name).slice(0, 72).join('').replace(/^[.-]+|[.-]+$/g, '');
  return `플롯-QA_${slug || '검증-회차'}.md`;
}
