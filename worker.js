import { STORAGE_KEY } from './common.js';
import { initialState, reduce } from './model.js';

function configurePanel() {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
}

chrome.runtime.onInstalled.addListener(configurePanel);
chrome.runtime.onStartup.addListener(configurePanel);

async function readState() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return stored[STORAGE_KEY] ?? initialState();
}

let writes = Promise.resolve();

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !['read', 'update'].includes(message?.kind)) return false;

  const operation = writes.then(async () => {
    const before = await readState();
    if (message.kind === 'read') return before;
    const after = reduce(before, message.action);
    await chrome.storage.local.set({ [STORAGE_KEY]: after });
    return after;
  });

  if (message.kind === 'update') writes = operation.catch(() => {});
  operation.then(state => reply({ ok: true, state }), error => reply({ ok: false, message: error.message }));
  return true;
});
