const storageKey = "lessonCache.v1";
const maxAge = 7 * 24 * 60 * 60 * 1000;
const maxBytes = 512 * 1024;
const encoder = new TextEncoder();

function update(operation) {
  return navigator.locks.request(storageKey, async () => {
    const saved = await chrome.storage.local.get(storageKey);
    const cache = saved[storageKey] ?? { revision: "", entries: [] };
    const write = () => chrome.storage.local.set({[storageKey]: cache});
    return operation(cache, write);
  });
}

export async function loadLesson(config, question, language, replyLanguage, generate) {
  let key, revision;
  try {
    const identity = JSON.stringify([config.provider, config.base, config.model, question, language, replyLanguage]);
    const hash = await crypto.subtle.digest("SHA-256", encoder.encode(identity));
    key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
    const cached = await update((cache) => {
      revision = cache.revision;
      return cache.entries.find(entry => entry.key === key && Date.now() - entry.created < maxAge)?.lesson;
    });
    if (cached) return cached;
  } catch {
    // Storage or hashing availability should never prevent reading a problem.
  }

  const lesson = await generate();
  if (revision === undefined) return lesson;

  await update(async (cache, write) => {
    if (cache.revision !== revision) return;
    const now = Date.now();
    const entry = {key, created: now, lesson};
    if (encoder.encode(JSON.stringify(entry)).byteLength >= maxBytes) return;
    cache.entries = [entry, ...cache.entries.filter(item => item.key !== key && now - item.created < maxAge)].slice(0, 40);
    while (encoder.encode(JSON.stringify(cache)).byteLength > maxBytes) cache.entries.pop();
    await write();
  }).catch(() => {});
  return lesson;
}

export function clearLessonCache() {
  return update(async (cache, write) => {
    cache.entries = [];
    cache.revision = crypto.randomUUID();
    await write();
  });
}
