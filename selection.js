(() => {
  const zeta = 'https://zeta-ai.io';
  const chat = 'https://frame.pingpong.ai';
  const outerPage = window === window.top && location.origin === zeta;
  const embeddedChat = location.origin === chat && location.pathname.startsWith('/v2/')
    && location.ancestorOrigins.length === 1 && location.ancestorOrigins[0] === zeta;
  if (!outerPage && !embeddedChat) return;
  if (globalThis.zetaQaSelectionInstalled) return;
  globalThis.zetaQaSelectionInstalled = true;

  let previous = null;
  const selectedText = () => (window.getSelection()?.toString() ?? '').trim().slice(0, 1800);

  function rememberSelection() {
    const text = selectedText();
    if (text) previous = { href: location.href, text };
  }

  // A click in the webpage starts a fresh selection. Moving focus to the
  // extension panel does not dispatch pointer events here.
  document.addEventListener('pointerdown', () => { previous = null; }, true);
  document.addEventListener('pointerup', rememberSelection, true);
  document.addEventListener('dragstart', rememberSelection, true);
  document.addEventListener('keyup', event => {
    if (event.shiftKey || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a')) {
      rememberSelection();
    } else if (event.key.startsWith('Arrow') || event.key === 'Escape') {
      previous = null;
    }
  }, true);

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return;
    const href = location.href;
    const text = selectedText() || (previous?.href === href ? previous.text : '');
    if (embeddedChat && message?.kind === 'qa-chat-selection' && text) respond({ text });
    if (embeddedChat && message?.kind === 'qa-chat-ready') respond({ ready: true });
    if (outerPage && message?.kind === 'qa-page-selection') {
      const title = document.title.replace(/\s*[-|]\s*(?:제타|zeta)\s*$/i, '').trim();
      const hasChat = [...document.querySelectorAll('iframe[src]')].some(frame => frame.src.startsWith(`${chat}/v2/`));
      respond({ href, title, text, hasChat });
    }
  });
})();
