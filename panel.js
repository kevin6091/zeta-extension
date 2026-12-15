import { captureAnswer } from './answer.js';
import { downloadMarkdown } from './download.js';
import { announce, button, change, connect, el, empty, field, mount, options, removeButton, row, section, small } from './ui.js';
import { categories, formatAllReports, formatReport, initialState, outcomes, reportFilename } from './model.js';

let state = initialState();
const drafts = new Map();
const name = el('input', { maxLength: 100, placeholder: '예: 안개 낀 역 · 2차 검증' });
const selector = options([['', '회차를 만들어 주세요']]);
const category = options(categories);
const expected = el('textarea', { maxLength: 260, placeholder: '예: 경비원은 열쇠가 어디 있는지 먼저 밝히지 않는다.' });
const checks = el('div', { class: 'stack' });
const controls = el('div', { class: 'stack result' });

const create = button('검증 회차 만들기', async () => {
  const next = await change({ type: 'create', name: name.value }, '검증 회차를 만들었습니다.');
  name.value = '';
  render(next, next.runs[0].id);
}, 'primary');

const add = button('기대 결과 추가', async () => {
  if (!selector.value) throw new Error('검증 회차를 먼저 만드세요.');
  await change({ type: 'add', runId: selector.value, expected: expected.value, category: category.value }, '기대 결과를 추가했습니다.');
  expected.value = '';
}, 'primary');

mount('제타 테스트 플레이에서 기대 결과, 실제 답변, 수정할 항목을 함께 기록하세요.',
  section('검증 회차', field('회차 이름', name), create, field('열어 볼 회차', selector), controls),
  section('검증 항목 만들기', field('검증 영역', category), field('기대 결과', expected), add),
  section('검증 결과', checks),
);

function card(run, test) {
  let draft = drafts.get(test.id);
  const edit = patch => {
    draft = { ...draft, ...patch };
    drafts.set(test.id, draft);
  };
  const label = categories.find(([value]) => value === test.category)[1];
  const result = options(outcomes, draft?.status ?? test.status);
  const observation = el('textarea', { value: draft?.observation ?? test.observation, maxLength: 1000, placeholder: '어떤 조건에서 무엇을 봤나요?' });
  result.addEventListener('change', () => edit({ status: result.value }));
  observation.addEventListener('input', () => edit({ observation: observation.value }));
  const quote = el('div', { class: 'stack result' });
  function showEvidence() {
    const item = draft?.evidence || (!draft?.clearEvidence && test.evidence);
    if (!item) { quote.replaceChildren(); return; }
    const source = item.source?.title || (item.manual ? '직접 추가한 근거' : item.title || '제타 웹');
    quote.replaceChildren(el('blockquote', { class: 'quote' }, item.text.slice(0, 1800)), small(`출처 · ${source}`),
      button('근거 빼기', () => { edit({ evidence: null, clearEvidence: true }); showEvidence(); }, 'quiet'));
  }
  showEvidence();

  const showAddedEvidence = evidence => {
    edit({ evidence, clearEvidence: false });
    showEvidence();
    announce('근거를 담았습니다. 검증 결과를 저장하세요.');
  };
  const capture = button('선택한 답변 담기', async () => {
    showAddedEvidence(await captureAnswer());
  });
  const manualText = el('textarea', { maxLength: 1800, placeholder: '복사한 답변을 붙여넣으세요.' });
  const manual = el('details', {}, el('summary', {}, '답변 직접 붙여넣기'), el('div', { class: 'stack' }, field('답변 원문', manualText),
    button('붙여넣은 답변 담기', () => {
      const text = manualText.value.trim();
      if (!text) throw new Error('답변 원문을 먼저 붙여넣어 주세요.');
      showAddedEvidence({ text, manual: true });
      manualText.value = '';
      manual.open = false;
    })));
  const save = button('결과 저장', async () => {
    const pending = drafts.get(test.id);
    const next = await change({ type: 'record', runId: run.id, id: test.id, status: result.value,
      observation: observation.value, evidence: pending?.evidence, clearEvidence: pending?.clearEvidence }, '검증 결과를 저장했습니다.');
    if (drafts.get(test.id) === pending) drafts.delete(test.id);
    render(next);
  }, 'primary');

  return el('article', { class: 'card' },
    el('div', { class: 'status-line' }, el('span', { class: 'badge' }, label), small(outcomes.find(([value]) => value === test.status)[1])),
    el('h3', {}, test.expected), field('결과', result), field('관찰 기록 (선택)', observation), quote, manual,
    row(capture, save, removeButton('항목 삭제', () => change({ type: 'remove-test', runId: run.id, id: test.id }, '검증 항목을 삭제했습니다.'))),
  );
}

function render(next = state, selected = selector.value) {
  state = next;
  const ids = new Set(state.runs.flatMap(item => item.tests.map(test => test.id)));
  for (const id of drafts.keys()) if (!ids.has(id)) drafts.delete(id);
  const run = state.runs.find(item => item.id === selected) ?? state.runs[0];
  selector.replaceChildren(...(state.runs.length ? state.runs.map(item => el('option', { value: item.id }, item.name))
    : [el('option', { value: '' }, '회차를 만들어 주세요')]));
  if (!run) {
    controls.replaceChildren();
    checks.replaceChildren(empty('회차를 만들고 검증할 기대 결과를 입력하세요.'));
    return;
  }
  selector.value = run.id;
  const complete = run.tests.filter(test => test.status !== 'open').length;
  controls.replaceChildren(small(`${run.tests.length}개 중 ${complete}개 검증 완료`),
    el('progress', { class: 'progress', max: run.tests.length || 1, value: complete, 'aria-label': '검증 진행률' }),
    row(button('선택한 회차 다운로드', () => {
      downloadMarkdown(reportFilename(run), formatReport(run));
      announce('선택한 회차의 Markdown 다운로드를 요청했습니다.');
    }), button('전체 회차 다운로드', () => {
      downloadMarkdown(reportFilename(), formatAllReports(state.runs));
      announce('전체 회차의 Markdown 다운로드를 요청했습니다.');
    }),
      removeButton('회차 삭제', () => change({ type: 'remove-run', runId: run.id }, '검증 회차를 삭제했습니다.'))));
  checks.replaceChildren(...(run.tests.length ? run.tests.map(test => card(run, test)) : [empty('아직 검증 항목이 없습니다.')]));
}

selector.addEventListener('change', () => render());
await connect(render);
