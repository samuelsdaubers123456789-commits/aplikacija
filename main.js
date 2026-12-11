// Matemātika 360 — Windows aplikācija (Electron) ar cilnēm. Atver matematika360.com; lapa atpazīst aplikāciju pēc “Matematika360App”.
const { app, BaseWindow, WebContentsView, shell, session, Menu, ipcMain, desktopCapturer } = require("electron");
const path = require("path"), fs = require("fs");

const START = "https://matematika360.com/";
const HOST = "matematika360.com";
const LOGIN_HOSTS = ["accounts.google.com", "login.microsoftonline.com", "login.live.com", "www.facebook.com", "facebook.com"];
const BAR_H = 40;
const hostOf = (u) => { try { return new URL(u).hostname; } catch (e) { return ""; } };
const isOwn = (u) => { const h = hostOf(u); return h === HOST || h.endsWith("." + HOST); };
const isLogin = (u) => LOGIN_HOSTS.includes(hostOf(u));

// ātrākai darbībai
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("disable-renderer-backgrounding");

if (!app.requestSingleInstanceLock()) { app.quit(); }

const STATE = () => path.join(app.getPath("userData"), "cilnes.json");
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE(), "utf8")); } catch (e) { return null; } };
let saveT = null;
const saveState = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { const b = win && !win.isDestroyed() ? win.getNormalBounds() : null; fs.writeFileSync(STATE(), JSON.stringify({ bounds: b, max: win && win.isMaximized(), tabs: tabs.map((t) => t.url).filter(isOwn).slice(0, 12), active: tabs.findIndex((t) => t.id === activeId) })); } catch (e) {} }, 400); };

let win = null, bar = null, UA = "";
let tabs = [], activeId = 0, nextId = 1;

function sendTabs() {
  if (!bar || bar.webContents.isDestroyed()) return;
  bar.webContents.send("tabs", { active: activeId, tabs: tabs.map((t) => ({ id: t.id, title: t.title, loading: t.loading, canBack: t.view.webContents.navigationHistory.canGoBack() })) });
}
function layout() {
  if (!win || win.isDestroyed()) return;
  const b = win.getContentBounds();
  bar.setBounds({ x: 0, y: 0, width: b.width, height: BAR_H });
  for (const t of tabs) {
    if (t.id === activeId) { t.view.setBounds({ x: 0, y: BAR_H, width: b.width, height: Math.max(0, b.height - BAR_H) }); t.view.setVisible(true); }
    else t.view.setVisible(false);
  }
}
function activate(id) {
  const t = tabs.find((x) => x.id === id); if (!t) return;
  activeId = id; layout(); t.view.webContents.focus(); sendTabs(); saveState();
}
function closeTab(id) {
  const i = tabs.findIndex((x) => x.id === id); if (i < 0) return;
  const t = tabs[i];
  if (tabs.length === 1) { t.view.webContents.loadURL(START); return; }
  win.contentView.removeChildView(t.view);
  t.view.webContents.close();
  tabs.splice(i, 1);
  if (activeId === id) activate(tabs[Math.min(i, tabs.length - 1)].id); else { sendTabs(); saveState(); }
}
function keys(wc) {
  wc.on("before-input-event", (e, inp) => {
    if (inp.type !== "keyDown") return;
    const c = inp.control || inp.meta, k = (inp.key || "").toLowerCase();
    let done = true;
    if (c && k === "t") newTab(START, true);
    else if (c && k === "w") closeTab(activeId);
    else if (c && k === "tab") { const i = tabs.findIndex((x) => x.id === activeId); const n = tabs.length; activate(tabs[(i + (inp.shift ? n - 1 : 1)) % n].id); }
    else if (c && /^[1-9]$/.test(k)) { const t = k === "9" ? tabs[tabs.length - 1] : tabs[+k - 1]; if (t) activate(t.id); }
    else if (k === "f5" || (c && k === "r")) { const t = tabs.find((x) => x.id === activeId); if (t) t.view.webContents.reload(); }
    else if (inp.alt && k === "arrowleft") { const t = tabs.find((x) => x.id === activeId); if (t && t.view.webContents.navigationHistory.canGoBack()) t.view.webContents.navigationHistory.goBack(); }
    else if (k === "f11") win.setFullScreen(!win.isFullScreen());
    else done = false;
    if (done) e.preventDefault();
  });
}
function newTab(url, focus) {
  const view = new WebContentsView({ webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, v8CacheOptions: "bypassHeatCheck" } });
  view.setBackgroundColor("#f4f5f7");
  const t = { id: nextId++, view, title: "Matemātika 360", url: url || START, loading: true };
  tabs.push(t);
  win.contentView.addChildView(view);
  const wc = view.webContents;
  wc.setUserAgent(UA);
  keys(wc);
  wc.setWindowOpenHandler(({ url: u, disposition }) => {
    if (isLogin(u)) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, width: 520, height: 680 } };
    if (isOwn(u)) { newTab(u, disposition !== "background-tab"); return { action: "deny" }; }
    if (/^https?:|^mailto:/.test(u)) shell.openExternal(u);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, u) => {
    if (isOwn(u) || isLogin(u) || u.startsWith("file:")) return;
    e.preventDefault(); if (/^https?:|^mailto:/.test(u)) shell.openExternal(u);
  });
  wc.on("page-title-updated", (e, title) => { t.title = String(title || "").replace(/\s*·\s*Matemātika360\s*$/, "") || "Matemātika 360"; sendTabs(); });
  wc.on("did-start-loading", () => { t.loading = true; sendTabs(); });
  wc.on("did-stop-loading", () => { t.loading = false; sendTabs(); });
  wc.on("did-navigate", (e, u) => { t.url = u; saveState(); sendTabs(); });
  wc.on("did-navigate-in-page", (e, u) => { t.url = u; saveState(); sendTabs(); });
  wc.on("did-fail-load", (e, code, desc, u, isMain) => { if (isMain && code !== -3) wc.loadFile(path.join(__dirname, "offline.html")); });
  wc.loadURL(t.url);
  if (focus !== false || !activeId) activate(t.id); else { layout(); sendTabs(); }
  return t;
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const st = readState() || {};
  const bd = st.bounds || { width: 1366, height: 860 };
  win = new BaseWindow({ ...bd, minWidth: 420, minHeight: 520, title: "Matemātika 360", icon: path.join(__dirname, "build", "icon.png"), backgroundColor: "#f4f5f7", autoHideMenuBar: true });
  if (st.max) win.maximize();

  UA = session.defaultSession.getUserAgent().replace(/\s*Electron\/\S+/, "").replace(/\s*matematika360-app\/\S+/i, "") + " Matematika360App/" + app.getVersion();
  const ses = session.defaultSession;
  ses.setUserAgent(UA);
  ses.setPermissionRequestHandler((wc, perm, cb, details) => {
    const from = (details && (details.requestingUrl || details.securityOrigin)) || wc.getURL();
    cb(isOwn(from) && ["media", "notifications", "fullscreen", "clipboard-sanitized-write", "display-capture"].includes(perm));
  });
  ses.setPermissionCheckHandler((wc, perm, origin) => isOwn(origin) && ["media", "notifications", "fullscreen", "clipboard-sanitized-write"].includes(perm));
  ses.setDisplayMediaRequestHandler((req, cb) => { desktopCapturer.getSources({ types: ["screen"] }).then((s) => cb(s[0] ? { video: s[0] } : {})).catch(() => cb({})); });

  bar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, "bar-preload.js"), contextIsolation: true, sandbox: true } });
  bar.setBackgroundColor("#ffffff");
  win.contentView.addChildView(bar);
  bar.webContents.loadFile(path.join(__dirname, "tabs.html"));
  keys(bar.webContents);
  bar.webContents.on("did-finish-load", sendTabs);

  const saved = (st.tabs || []).filter(isOwn);
  if (saved.length) { saved.forEach((u, i) => newTab(u, i === (st.active >= 0 ? st.active : 0))); if (!activeId) activate(tabs[0].id); }
  else newTab(START, true);

  win.on("resize", () => { layout(); saveState(); });
  win.on("move", saveState);
  win.on("maximize", layout); win.on("unmaximize", layout);
  win.on("enter-full-screen", layout); win.on("leave-full-screen", layout);
  win.on("close", () => { clearTimeout(saveT); try { fs.writeFileSync(STATE(), JSON.stringify({ bounds: win.getNormalBounds(), max: win.isMaximized(), tabs: tabs.map((t) => t.url).filter(isOwn).slice(0, 12), active: tabs.findIndex((t) => t.id === activeId) })); } catch (e) {} });
  win.on("closed", () => { win = null; app.quit(); });
  layout();

  if (process.env.M360_SHOT) setTimeout(async () => {
    try { const img = await (tabs.find((x) => x.id === activeId).view.webContents.capturePage()); fs.writeFileSync(process.env.M360_SHOT, img.toPNG()); const bi = await bar.webContents.capturePage(); fs.writeFileSync(process.env.M360_SHOT.replace(/\.png$/, "_bar.png"), bi.toPNG()); fs.writeFileSync(process.env.M360_SHOT.replace(/\.png$/, ".json"), JSON.stringify({ tabs: tabs.map((x) => ({ title: x.title, url: x.view.webContents.getURL() })), ua: tabs[0].view.webContents.getUserAgent(), img: img.getSize(), bar: bi.getSize() })); } catch (e) { fs.writeFileSync(process.env.M360_SHOT + ".err", String(e && e.stack)); }
    app.quit();
  }, +(process.env.M360_SHOT_MS || 9000));
}

ipcMain.on("tab", (e, m) => {
  if (!m) return;
  if (m.op === "new") newTab(START, true);
  else if (m.op === "close") closeTab(m.id);
  else if (m.op === "go") activate(m.id);
  else if (m.op === "back") { const t = tabs.find((x) => x.id === activeId); if (t && t.view.webContents.navigationHistory.canGoBack()) t.view.webContents.navigationHistory.goBack(); }
  else if (m.op === "reload") { const t = tabs.find((x) => x.id === activeId); if (t) t.view.webContents.reload(); }
  else if (m.op === "home") { const t = tabs.find((x) => x.id === activeId); if (t) t.view.webContents.loadURL(START); }
});
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
