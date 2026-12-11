// Matemātika 360 — Windows aplikācija (Electron). Atver matematika360.com savā logā.
// Pieeju moderatoriem nodrošina pati lapa: tā atpazīst aplikāciju pēc “Matematika360App” un citiem kontiem rāda aizliegumu.
const { app, BrowserWindow, shell, session, Menu, desktopCapturer } = require("electron");
const path = require("path");

const START = "https://matematika360.com/";
const HOST = "matematika360.com";
const LOGIN_HOSTS = ["accounts.google.com", "login.microsoftonline.com", "login.live.com", "www.facebook.com", "facebook.com"];

const hostOf = (u) => { try { return new URL(u).hostname; } catch (e) { return ""; } };
const isOwn = (u) => { const h = hostOf(u); return h === HOST || h.endsWith("." + HOST); };
const isLogin = (u) => LOGIN_HOSTS.includes(hostOf(u));

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1366, height: 860, minWidth: 380, minHeight: 520,
    title: "Matemātika 360", icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#f4f5f7", autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  const ua = win.webContents.getUserAgent().replace(/\s*Electron\/\S+/, "") + " Matematika360App/" + app.getVersion();
  win.webContents.setUserAgent(ua);

  const ses = session.defaultSession;
  ses.setUserAgent(ua);
  ses.setPermissionRequestHandler((wc, perm, cb, details) => {
    const from = (details && (details.requestingUrl || details.securityOrigin)) || wc.getURL();
    cb(isOwn(from) && ["media", "notifications", "fullscreen", "clipboard-sanitized-write", "display-capture"].includes(perm));
  });
  ses.setPermissionCheckHandler((wc, perm, origin) => isOwn(origin) && ["media", "notifications", "fullscreen", "clipboard-sanitized-write"].includes(perm));
  // ekrāna kopīgošana nodarbībās
  ses.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ["screen"] }).then((s) => cb(s[0] ? { video: s[0] } : {})).catch(() => cb({}));
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isOwn(url) || isLogin(url)) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true } };
    if (/^https?:|^mailto:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (isOwn(url) || isLogin(url) || url.startsWith("file:")) return;
    e.preventDefault();
    if (/^https?:|^mailto:/.test(url)) shell.openExternal(url);
  });
  win.webContents.on("did-fail-load", (e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, "offline.html"));
  });
  win.webContents.on("page-title-updated", (e) => { e.preventDefault(); win.setTitle("Matemātika 360"); });
  win.once("ready-to-show", () => win.show());
  win.loadURL(START);
}

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
