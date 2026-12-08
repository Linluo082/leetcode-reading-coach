import { clearLessonCache } from "./lesson-cache.js";

const dock = document.querySelector("#show-dock");
const auto = document.querySelector("#auto-read");
const status = document.querySelector("#menu-status");
const model = document.querySelector("#model-settings");
const clear = document.querySelector("#clear-cache");
const english = !navigator.language.startsWith("zh");

if (english) {
  document.documentElement.lang = "en";
  document.title = document.querySelector("#menu-title").textContent = "Reading Coach Settings";
  document.querySelector("#dock-label").textContent = "Show panel on problem pages";
  document.querySelector("#auto-label").textContent = "Read problems automatically";
  model.textContent = "Model settings";
  clear.textContent = "Clear lesson cache";
}

function render(saved) {
  dock.checked = saved.dockEnabled !== false;
  auto.checked = saved.dockAuto !== false;
  dock.disabled = false;
  auto.disabled = !dock.checked;
}

function showError() {
  status.hidden = false;
  status.textContent = english ? "Could not update settings. Please try again." : "设置更新失败，请重试。";
}

const keys = ["dockEnabled", "dockAuto"];
const load = () => chrome.storage.local.get(keys).then(render);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && keys.some(key => key in changes)) load().catch(showError);
});
for (const [input, key] of [[dock, "dockEnabled"], [auto, "dockAuto"]]) {
  input.addEventListener("change", async () => {
    status.hidden = true;
    try {
      await chrome.storage.local.set({[key]: input.checked});
    } catch {
      showError();
    } finally {
      await load().catch(showError);
    }
  });
}
model.addEventListener("click", () => chrome.runtime.openOptionsPage().catch(showError));
load().catch(showError);

clear.addEventListener("click", async () => {
  clear.disabled = true;
  status.hidden = true;
  try {
    await clearLessonCache();
    status.textContent = english ? "Lesson cache cleared." : "讲解缓存已清理。";
    status.hidden = false;
  } catch {
    showError();
  } finally {
    clear.disabled = false;
  }
});
