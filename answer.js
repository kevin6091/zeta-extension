import { zetaUrl } from './common.js';

export async function captureAnswer() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined || !zetaUrl(tab.url)) {
    throw new Error('같은 Chrome 창의 제타 탭에서 답변을 선택해 주세요.');
  }

  const readPage = () => chrome.tabs.sendMessage(tab.id, { kind: 'qa-page-selection' }, { frameId: 0 });
  let page = await readPage().catch(() => null);
  if (!page) {
    // Pages already open during an extension update may not have the script yet.
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['selection.js'] });
      page = await readPage();
    } catch {
      throw new Error('제타 화면을 새로고침한 뒤 다시 선택하거나, 답변을 직접 붙여넣어 주세요.');
    }
  }
  if (!zetaUrl(page?.href) || page.href !== tab.url) {
    throw new Error('제타 페이지가 바뀌었습니다. 현재 페이지에서 답변을 다시 선택해 주세요.');
  }

  let selection = page;
  if (page.hasChat) {
    const askChat = kind => chrome.tabs.sendMessage(tab.id, { kind }).catch(() => null);
    selection = await askChat('qa-chat-selection');
    if (!selection && !await askChat('qa-chat-ready')) {
      throw new Error('제타 채팅 영역에 연결하지 못했습니다. 이 탭을 새로고침한 뒤 다시 시도해 주세요.');
    }
  }
  if ((await chrome.tabs.get(tab.id)).url !== page.href) {
    throw new Error('제타 페이지가 바뀌었습니다. 현재 페이지에서 답변을 다시 선택해 주세요.');
  }
  if (!selection?.text) {
    throw new Error('제타 답변을 드래그한 뒤 이 버튼을 눌러 주세요. 필요하면 직접 붙여넣을 수도 있습니다.');
  }
  return { href: page.href, title: page.title, text: selection.text };
}
