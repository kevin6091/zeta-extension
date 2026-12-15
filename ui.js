import { STORAGE_KEY } from './common.js';

export function el(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') element.className = value;
    else if (key in element) element[key] = value;
    else element.setAttribute(key, value);
  }
  element.append(...children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false));
  return element;
}

export function button(label, run, kind = 'secondary') {
  const node = el('button', { type: 'button', class: `button ${kind}` }, label);
  node.addEventListener('click', async () => {
    node.disabled = true;
    try {
      await run();
    } catch (error) {
      announce(error.message, true);
    } finally {
      node.disabled = false;
    }
  });
  return node;
}

let fieldSequence = 0;
export function field(label, input) {
  const id = `field-name-${++fieldSequence}`;
  input.setAttribute('aria-labelledby', id);
  return el('label', { class: 'field' }, el('span', { id }, label), input);
}

export function options(entries, current) {
  const select = el('select');
  for (const [value, label] of entries) select.append(el('option', { value }, label));
  select.value = current ?? entries[0][0];
  return select;
}

export function checkbox(label, checked = false) {
  const input = el('input', { type: 'checkbox', checked });
  return { input, row: el('label', { class: 'choice' }, input, label) };
}

export function section(title, ...children) {
  return el('section', { class: 'surface' }, el('h2', {}, title), children);
}

export const row = (...children) => el('div', { class: 'actions' }, children);
export const empty = text => el('p', { class: 'empty' }, text);
export const small = text => el('p', { class: 'muted' }, text);

export function announce(text, error = false) {
  const status = document.querySelector('#status');
  status.textContent = text;
  status.classList.toggle('error', error);
}

export function mount(description, ...children) {
  document.querySelector('#description').textContent = description;
  document.querySelector('main').append(...children);
}

export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    throw new Error('복사 권한을 사용할 수 없습니다. 표시된 문장을 선택해 복사해 주세요.');
  }
  announce('클립보드에 복사했습니다.');
}

export async function getState(kind = 'read', action) {
  const result = await chrome.runtime.sendMessage({ kind, action });
  if (!result?.ok) throw new Error(result?.message || '저장 공간에 연결하지 못했습니다. 패널을 다시 열어 주세요.');
  return result.state;
}

export async function connect(render) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[STORAGE_KEY]?.newValue) render(changes[STORAGE_KEY].newValue);
  });
  try {
    render(await getState());
  } catch (error) {
    announce(error.message, true);
  }
}

export async function change(action, message) {
  const state = await getState('update', action);
  if (message) announce(message);
  return state;
}

export function removeButton(label, run) {
  const group = el('span', { class: 'actions' });
  const trigger = button(label, () => {
    group.replaceChildren(el('span', { class: 'muted' }, '삭제할까요?'), confirm, cancel);
    cancel.focus();
  }, 'quiet');
  const confirm = button('삭제 확인', run, 'quiet');
  const cancel = button('취소', () => {
    group.replaceChildren(trigger);
    trigger.focus();
  }, 'quiet');
  group.append(trigger);
  return group;
}
