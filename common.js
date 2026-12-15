export const STORAGE_KEY = 'zeta-extension-v1';
export const ZETA_ORIGIN = 'https://zeta-ai.io';

export function tidy(value, limit) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, limit);
}

export function requiredText(value, limit, message) {
  const text = tidy(value, limit);
  if (!text) throw new Error(message);
  return text;
}

export function zetaUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === ZETA_ORIGIN && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function plotProfile(value) {
  const url = zetaUrl(value);
  const match = url?.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?plots\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\/profile\/?$/i);
  if (!match) return null;
  return { id: match[1].toLowerCase(), href: `${url.origin}${url.pathname.replace(/\/$/, '')}` };
}

export function pickedSource(page) {
  const url = zetaUrl(page?.href);
  if (!url) throw new Error('제타 웹 탭을 연 다음 다시 시도해 주세요.');
  return { title: tidy(page.title, 100) || '제타 웹', path: url.pathname };
}

export function updateById(items, id, transform) {
  if (!items.some(item => item.id === id)) throw new Error('이 항목이 삭제되었습니다.');
  return items.map(item => item.id === id ? transform(item) : item);
}

export function removeById(items, id) {
  return items.filter(item => item.id !== id);
}
