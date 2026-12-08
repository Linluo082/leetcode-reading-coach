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
    const digest = async value => {
      const hash = await crypto.subtle.digest("SHA-256", encoder.encode(JSON.stringify(value)));
      return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
    };
    const {slug, title, statement} = question;
    const model = [config.provider, config.base, config.model];
    key = await digest([model, slug || title, statement.replace(/\s+/g, " ").trim(), language, replyLanguage]);
    const legacyKey = await digest([...model, {title, statement}, language, replyLanguage]);
    const cached = await update(async (cache, write) => {
      revision = cache.revision;
      const entry = cache.entries.find(item =>
        (item.key === key || item.key === legacyKey) && Date.now() - item.created < maxAge);
      if (entry?.key === legacyKey) {
        entry.key = key;
        await write().catch(() => {});
      }
      return entry?.lesson;
    });
    if (cached) return {bundle: cached, cached: true};
  } catch {
    // Storage or hashing availability should never prevent reading a problem.
  }

  const lesson = await generate();
  if (revision === undefined) return {bundle: lesson, cached: false};

  await update(async (cache, write) => {
    if (cache.revision !== revision) return;
    const now = Date.now();
    const entry = {key, created: now, lesson};
    if (encoder.encode(JSON.stringify(entry)).byteLength >= maxBytes) return;
    cache.entries = [entry, ...cache.entries.filter(item => item.key !== key && now - item.created < maxAge)].slice(0, 40);
    while (encoder.encode(JSON.stringify(cache)).byteLength > maxBytes) cache.entries.pop();
    await write();
  }).catch(() => {});
  return {bundle: lesson, cached: false};
}

export function clearLessonCache() {
  return update(async (cache, write) => {
    cache.entries = [];
    cache.revision = crypto.randomUUID();
    await write();
  });
}
