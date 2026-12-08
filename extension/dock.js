(() => {
  const slug = () => location.pathname.match(/^\/problems\/([^/]+)/)?.[1];
  const token = crypto.randomUUID();
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;z-index:2147483646";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>
    *{box-sizing:border-box}section{display:grid;justify-items:stretch;gap:6px}
    header{display:flex;align-items:center;gap:8px;background:#262626;color:white;border-radius:22px;padding:4px;box-shadow:0 4px 20px #17171733;font:600 13px system-ui}
    button{font:inherit;color:inherit;cursor:pointer;background:transparent;border:0}
    #grip{touch-action:none;cursor:grab;min-width:38px;height:36px;border-radius:30px;font-size:17px}
    #grip:focus-visible,button:focus-visible{outline:2px solid #ffa116}
    #bar{display:flex;align-items:center;gap:8px;flex:1;padding-right:8px}b{flex:1}
    label{display:flex;align-items:center;gap:3px;font-weight:400}input{accent-color:#ffa116}
    iframe{display:block;width:min(var(--coach-width, 400px),calc(100vw - 16px));height:min(var(--coach-height, 480px),calc(100vh - 100px));border:1px solid #dedbd6;border-radius:16px;background:white;box-shadow:0 10px 40px #17171733}
    header{cursor:grab;touch-action:none;user-select:none}
    label{cursor:pointer}
    #panel{position:relative;z-index:0}#edges{position:absolute;inset:0;z-index:3;pointer-events:none}
    section{position:relative}
    .resize{position:absolute;pointer-events:auto;padding:0;touch-action:none}
    .resize[data-edge="n"],.resize[data-edge="s"]{left:10px;right:10px;height:6px;cursor:ns-resize}
    .resize[data-edge="w"],.resize[data-edge="e"]{top:10px;bottom:10px;width:6px;cursor:ew-resize}
    .resize[data-edge="nw"],.resize[data-edge="ne"],.resize[data-edge="sw"],.resize[data-edge="se"]{width:11px;height:11px}
    .resize[data-edge^="n"]{top:-4px}
    .resize[data-edge^="s"]{bottom:-4px}
    .resize[data-edge$="w"]{left:-4px}
    .resize[data-edge$="e"]{right:-4px}
    .resize[data-edge="nw"],.resize[data-edge="se"]{cursor:nwse-resize}
    .resize[data-edge="ne"],.resize[data-edge="sw"]{cursor:nesw-resize}
    header b{color:#ffbc55}
    [hidden]{display:none!important}</style>
    <section><header><button id="grip" title="打开读题助手，可自由拖动" aria-label="读题助手" aria-expanded="false">读</button><div id="bar" hidden><b>读题助手</b><label><input type="checkbox">自动读取</label><button id="close" aria-label="收起">−</button></div></header><div id="panel" hidden></div><div id="edges" hidden></div></section>`;
  const section = root.querySelector("section");
  const grip = root.querySelector("#grip");
  const bar = root.querySelector("#bar");
  const header = root.querySelector("header");
  const panel = root.querySelector("#panel");
  const edges = root.querySelector("#edges");
  for (const edge of ["n", "s", "w", "e", "nw", "ne", "sw", "se"]) {
    const handle = document.createElement("button");
    handle.className = "resize";
    handle.dataset.edge = edge;
    handle.tabIndex = edge === "se" ? 0 : -1;
    if (edge !== "se") handle.setAttribute("aria-hidden", "true");
    edges.append(handle);
  }
  const resize = edges.querySelector('[data-edge="se"]');
  const toggle = root.querySelector("input");
  let position = { side: "right", y: .35 };
  let size = {width:400, height:480};
  let sizing;
  let enabled = true;
  let frame, drag, suppressClick = false, current, snapshot, previousStatement;
  const tip = document.createElement("button");
  tip.textContent = "解释这段";
  tip.hidden = true;
  tip.style.cssText = "position:fixed;z-index:2;background:#262626;color:white;border:0;border-radius:18px;padding:7px 12px;font:600 13px system-ui;box-shadow:0 3px 12px #1235";
  root.append(tip);
  let chosen, pending;
  function hideTip() {
    tip.hidden = true;
    chosen = undefined;
  }
  function offer(event) {
    const area = event.target.closest?.('[data-track-load="code_editor"], .monaco-editor');
    if (!enabled || !area || !slug()) return hideTip();
    const selection = editorContent("selection");
    if (!selection.code.trim()) return hideTip();
    const range = document.getSelection();
    const rect = range?.rangeCount && !range.isCollapsed && area.contains(range.focusNode)
      ? range.getRangeAt(0).getBoundingClientRect() : area.getBoundingClientRect();
    const pointer = event.type === "pointerup";
    const x = pointer ? event.clientX : rect.left;
    const y = pointer ? event.clientY : rect.bottom;
    chosen = { ...selection, slug:slug() };
    tip.style.left = Math.max(4, Math.min(innerWidth-84, x+6))+"px";
    tip.style.top = Math.max(4, Math.min(innerHeight-40, y+8))+"px";
    tip.hidden = false;
  }
  document.addEventListener("pointerup", event => {
    if (!event.composedPath().includes(host)) offer(event);
  });
  document.addEventListener("keyup", event => {
    if (event.key === "Escape") hideTip();
    else if (event.target !== host) offer(event);
  });
  document.addEventListener("scroll", hideTip, true);
  tip.onpointerdown = event => event.preventDefault();
  tip.onclick = event => {
    if (!event.isTrusted || chosen?.slug !== slug()) return;
    pending = chosen;
    hideTip();
    expand(true);
  };
  function applySize() {
    host.style.setProperty("--coach-width", size.width + "px");
    host.style.setProperty("--coach-height", size.height + "px");
    place();
  }
  function place() {
    if (drag) return;
    const horizontalRoom = Math.max(0, innerWidth - host.offsetWidth - 16);
    const verticalRoom = Math.max(0, innerHeight - host.offsetHeight - 16);
    const clamp = (value, room) => Math.min(room, Math.max(0, value));
    const left = position.left ?? (position.side === "left" ? 0 : horizontalRoom);
    const top = position.top ?? verticalRoom * position.y;
    host.style.left = (8 + clamp(left, horizontalRoom)) + "px";
    host.style.top = (8 + clamp(top, verticalRoom)) + "px";
  }
  function sync() {
    const next = slug();
    host.style.display = enabled && next ? "block" : "none";
    if (!enabled) return;
    if (next !== current) {
      hideTip();
      pending = undefined;
      previousStatement = snapshot?.statement;
      current = next;
      snapshot = undefined;
      frame?.remove();
      frame = undefined;
      if (next && (toggle.checked || !bar.hidden)) expand(true);
    }
    if (current && toggle.checked && !snapshot) capture();
  }
  function capture() {
    const page = readPage();
    if (page.statement && page.statement !== previousStatement) snapshot = page;
    return snapshot;
  }
  const recovery = document.createElement("div");
  recovery.hidden = true;
  recovery.style.cssText = "padding:10px;background:white;border-radius:10px;color:#262626;font:14px system-ui";
  recovery.append("面板未响应 ");
  const retry = document.createElement("button");
  retry.textContent = "重新打开";
  recovery.append(retry);
  section.append(recovery);
  let lastRead = 0;
  retry.onclick = () => {
    frame?.remove();
    mount();
    place();
  };
  let english = false;
  function updateLanguage(value) {
    english = value === "en";
    const name = english ? "Reading coach" : "读题助手";
    bar.querySelector("b").textContent = name;
    bar.querySelector("label").lastChild.textContent = english ? "Auto-read" : "自动读取";
    grip.title = english ? "Open reading coach or drag to move" : "打开读题助手，可自由拖动";
    grip.setAttribute("aria-label", name);
    if (bar.hidden) grip.textContent = english ? "Read" : "读";
    root.querySelector("#close").setAttribute("aria-label", english ? "Collapse" : "收起");
    resize.title = english ? "Resize panel. Use arrow keys to adjust." : "拖动调整大小，也可使用方向键";
    resize.setAttribute("aria-label", resize.title);
    tip.textContent = english ? "Explain selection" : "解释这段";
    recovery.firstChild.textContent = english ? "Panel unresponsive " : "面板未响应 ";
    retry.textContent = english ? "Reopen" : "重新打开";
    if (frame) frame.title = name;
  }
  function mount() {
    lastRead = Date.now();
    recovery.hidden = true;
    frame = document.createElement("iframe");
    frame.title = english ? "Reading coach" : "力扣读题助手";
    frame.src = chrome.runtime.getURL("popup.html#") + token;
    panel.prepend(frame);
  }
  function expand(open) {
    bar.hidden = panel.hidden = edges.hidden = !open;
    grip.textContent = open ? "⠿" : (english ? "Read" : "读");
    grip.setAttribute("aria-expanded", String(open));
    if (open && !frame) mount();
    if (!open) recovery.hidden = true;
    else lastRead = Date.now();
    place();
  }
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg.token !== token) return;
    if (msg.type === "dock.editor") {
      if (msg.slug !== slug()) return reply(null);
      return reply(editorContent(msg.kind));
    }
    if (msg.type !== "dock.read") return;
    sync();
    lastRead = Date.now();
    recovery.hidden = true;
    const selectionRequest = pending;
    pending = undefined;
    reply({ selectionRequest, slug: current, origin: location.origin, hasSelection: !!editorContent("selection").code.trim(), auto: toggle.checked, selected: readPage(true), page: msg.manual ? capture() : snapshot });
  });
  function resizeTo(width, height) {
    const limit = (value, min, max) => Math.min(Math.max(1, max), Math.max(min, value));
    size = {width: limit(width, 280, innerWidth - 16), height: limit(height, 220, innerHeight - 100)};
    applySize();
  }
  const saveSize = () => chrome.storage.local.set({dockSize: size});
  edges.onpointerdown = event => {
    const edge = event.target.dataset.edge;
    if (event.button !== 0 || !frame || !edge) return;
    const rect = host.getBoundingClientRect();
    sizing = {
      edge, rect, x: event.clientX, y: event.clientY,
      width: frame.offsetWidth, height: frame.offsetHeight
    };
    panel.style.pointerEvents = "none";
    event.target.setPointerCapture(event.pointerId);
  };
  edges.onpointermove = event => {
    if (!sizing) return;
    const {edge, rect, x, y, width, height} = sizing;
    const west = edge.includes("w");
    const north = edge.includes("n");
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const maxWidth = Math.min(innerWidth - 16, width + (west ? rect.left - 8 : innerWidth - rect.right - 8));
    const maxHeight = Math.min(innerHeight - 100, height + (north ? rect.top - 8 : innerHeight - rect.bottom - 8));
    const nextWidth = west || edge.includes("e")
      ? Math.min(maxWidth, Math.max(280, width + (west ? -dx : dx))) : width;
    const nextHeight = north || edge.includes("s")
      ? Math.min(maxHeight, Math.max(220, height + (north ? -dy : dy))) : height;
    position = {left: rect.left - 8 + (west ? width - nextWidth : 0),
      top: rect.top - 8 + (north ? height - nextHeight : 0)};
    resizeTo(nextWidth, nextHeight);
  };
  edges.onpointerup = edges.onpointercancel = edges.onlostpointercapture = () => {
    if (!sizing) return;
    sizing = undefined;
    panel.style.pointerEvents = "";
    chrome.storage.local.set({dockSize: size, dockPosition: position});
  };
  resize.onkeydown = event => {
    if (!frame) return;
    const delta = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]}[event.key];
    if (!delta) return;
    event.preventDefault();
    resizeTo(frame.offsetWidth + delta[0], frame.offsetHeight + delta[1]);
    saveSize();
  };
  header.onpointerdown = e => {
    if (e.button !== 0 || e.target.closest("label, #close")) return;
    suppressClick = false;
    drag = { x:e.clientX, y:e.clientY, top:host.offsetTop, left:host.offsetLeft };
    e.target.setPointerCapture(e.pointerId);
  };
  header.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!suppressClick && Math.hypot(dx,dy) < 5) return;
    suppressClick = true;
    host.style.left = Math.max(8, Math.min(innerWidth-host.offsetWidth-8, drag.left+dx))+"px";
    host.style.top = Math.max(8, Math.min(innerHeight-host.offsetHeight-8, drag.top+dy))+"px";
  };
  header.onpointerup = header.onpointercancel = header.onlostpointercapture = () => {
    if (drag && suppressClick) {
      position = {left: host.offsetLeft - 8, top: host.offsetTop - 8};
      chrome.storage.local.set({ dockPosition: position });
    }
    drag = null;
    place();
  };
  grip.onclick = () => { if (!suppressClick) expand(bar.hidden); suppressClick = false; };
  root.querySelector("#close").onclick = () => expand(false);
  toggle.onchange = () => { snapshot = undefined; chrome.storage.local.set({ dockAuto:toggle.checked }); sync(); };
  const siteLanguage = coachSiteLanguage(location.origin);
  const languageKey = "replyLanguage." + siteLanguage;
  chrome.storage.onChanged.addListener(changes => {
    if (changes[languageKey]) updateLanguage(changes[languageKey].newValue || siteLanguage);
    if (changes.dockEnabled) {
      enabled = changes.dockEnabled.newValue !== false;
      if (!enabled) {
        hideTip();
        pending = undefined;
        expand(false);
        frame?.remove();
        frame = undefined;
        snapshot = undefined;
        previousStatement = undefined;
        current = undefined;
      }
      sync();
    }
    if (changes.dockAuto) { toggle.checked = changes.dockAuto.newValue !== false; snapshot = undefined; sync(); }
    if (changes.dockPosition && !drag) { position = changes.dockPosition.newValue || position; place(); }
  });
  chrome.storage.local.get(["dockEnabled","dockAuto","dockPosition","dockSize",languageKey]).then(saved => {
    updateLanguage(saved[languageKey] || siteLanguage);
    enabled = saved.dockEnabled !== false;
    toggle.checked = saved.dockAuto !== false;
    position = saved.dockPosition || position;
    trackFailedSubmissions(slug);
    document.documentElement.append(host);
    size = saved.dockSize || size;
    sync(); applySize();
    window.addEventListener("resize", place);
    setInterval(() => {
      if (document.hidden) return;
      sync();
      if (frame && !bar.hidden && Date.now() - lastRead > 10000) recovery.hidden = false;
    }, 1000);
  });
})();
