// Blimp for the desktop. The pages come from the Blimp site, so recording, uploading and
// Studio are the same code as on the web. This file only adds what a browser can't do: a launcher
// that lives in the tray, controls and a camera bubble that float above every app and are left out
// of the video, a picker for screens and windows, and system sound on Windows.
import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  session,
  shell,
  Tray,
} from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

// ─── What went wrong lately, for "Submit logs" ───────────────────────────────────────────────

const MOST_LOG_LINES = 200;
/** @type {string[]} */
const logLines = [];

/** People may post this in public, so it leaves out names, emails, keys and which video it was. */
function withoutPrivate(text) {
  return String(text)
    .replaceAll(app.getPath("home"), "~")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>")
    .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/g, "$1")
    .replace(/\/(v|embed|recordings|teams|join)\/[\w-]+/g, "/$1/…");
}
function note(level, ...parts) {
  const text = parts.map((part) => (part instanceof Error ? part.stack : part)).join(" ");
  const line = `${new Date().toISOString()} ${level} ${withoutPrivate(text)}`;
  logLines.push(line.slice(0, 600));
  if (logLines.length > MOST_LOG_LINES) logLines.shift();
}
const warn = console.warn;
console.warn = (...parts) => {
  note("warning", ...parts);
  warn(...parts);
};
process.on("uncaughtExceptionMonitor", (error) => note("crash", error));
app.on("web-contents-created", (_event, contents) => {
  contents.on("console-message", ({ level, message }) => {
    if (level === "error" || level === "warning") note(level, message);
  });
  contents.on("render-process-gone", (_gone, { reason }) => note("crash", `A page: ${reason}`));
  contents.on("did-fail-load", (_failed, code, description, url) => {
    // -3 is a load that was replaced by another, which is normal.
    if (code !== -3) note("error", `Couldn't load ${url}: ${description}`);
  });
});

/** Where the pages come from. `--url=` or DAILIES_URL point it at a copy running elsewhere. */
const BASE = new URL(
  process.argv.find((arg) => arg.startsWith("--url="))?.slice(6) ??
    process.env.DAILIES_URL ??
    (app.isPackaged ? "https://getblimp.vercel.app" : "http://localhost:3000"),
);
const page = (pathname) => new URL(pathname, BASE).href;
const isOurs = (url) => {
  try {
    return new URL(url).origin === BASE.origin;
  } catch {
    return false;
  }
};

/**
 * Clerk, which runs sign-in, briefly sends the page through its own address to set up the
 * session. That has to happen inside the app, or the app never gets signed in.
 */
const isSignInHop = (url) => {
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      (hostname.endsWith(".accounts.dev") ||
        hostname === `clerk.${BASE.hostname}` ||
        hostname === `accounts.${BASE.hostname}`)
    );
  } catch {
    return false;
  }
};

const PARTITION = "persist:dailies";

// The app was called Dailies first. Its data folder keeps that name, so the sign-in that owns
// every recording made so far, and the saved choices, carry over after the rename.
app.setPath("userData", path.join(app.getPath("appData"), "Dailies"));
const ICON = path.join(here, "icon.png");

/** @type {Record<string, BrowserWindow | null>} */
const windows = {
  launcher: null,
  controls: null,
  camera: null,
  notes: null,
  area: null,
  app: null,
  shared: null,
  focus: null,
};
let tray = null;
let quitting = false;

/** What the next screen capture should be. Set by the launcher just before it starts. */
let pending = { sourceId: null, systemAudio: false };
/** The display that is being recorded, so the controls sit on the right screen. */
let recordedDisplay = null;
let controlStyle = "edge";
const CONTROL_STYLES = ["edge", "notch", "bar"];
let cameraDeviceId = null;
let lastState = { phase: "idle" };
/** "Start this take again" passes through idle, which shouldn't flash the launcher. */
let restarting = false;

const sharedPreferences = {
  preload: path.join(here, "preload.cjs"),
  partition: PARTITION,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
};

function overlayWindow(options) {
  const win = new BrowserWindow({
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    backgroundColor: "#00000000",
    ...options,
    webPreferences: { ...sharedPreferences, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // Leaves the window out of every recording and screenshot, like a desktop recorder's own UI.
  win.setContentProtection(true);
  guard(win);
  return win;
}

/** Web pages open in the normal browser, and email links in the mail app. Nothing else does. */
const isOutsideLink = (url) => url.startsWith("https://") || url.startsWith("mailto:");

/** Keeps every window on our own pages, and sends other links to the normal browser. */
function guard(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url)) openApp(new URL(url).pathname + new URL(url).search);
    else if (isOutsideLink(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (isOurs(url) || isSignInHop(url)) return;
    event.preventDefault();
    if (isOutsideLink(url)) void shell.openExternal(url);
  });
}

// ─── The launcher: picks what to record, and runs the recording itself ───────────────────────

function showLauncher() {
  if (lastState.phase !== "idle") return;
  if (!windows.launcher || windows.launcher.isDestroyed()) {
    const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const width = 360;
    const height = 600;
    windows.launcher = new BrowserWindow({
      width,
      height,
      x: Math.round(workArea.x + workArea.width - width - 24),
      y: Math.round(workArea.y + workArea.height - height - 24),
      frame: false,
      transparent: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      show: false,
      title: "Blimp",
      icon: ICON,
      backgroundColor: "#00000000",
      webPreferences: { ...sharedPreferences, backgroundThrottling: false },
    });
    guard(windows.launcher);
    windows.launcher.on("close", (event) => {
      // It also runs the recording, so closing only hides it.
      if (quitting) return;
      event.preventDefault();
      windows.launcher.hide();
      if (lastState.phase === "idle") {
        hideCamera();
        hideNotes();
      }
    });
    windows.launcher.once("ready-to-show", () => windows.launcher.show());
    void windows.launcher.loadURL(page("/desktop"));
    return;
  }
  windows.launcher.show();
  windows.launcher.focus();
  if (cameraDeviceId) showCamera();
  if (wantsNotes) showNotes();
}

// ─── The controls: a tab on the side, a notch at the top, or a bar at the bottom ─────────────

const CONTROL_SIZES = {
  // Tall enough for the open column of buttons, and wide enough for the label beside it.
  edge: { width: 300, height: 500 },
  notch: { width: 620, height: 170 },
  bar: { width: 820, height: 260 },
};

/**
 * Where the edge tab sits: which side, and how far down the screen its middle is, from 0 to 1.
 * Dragging it changes this, and it's kept for next time.
 */
let edgePlace = { side: "right", y: 0.3 };
const edgeFile = () => path.join(app.getPath("userData"), "controls.json");
function loadEdgePlace() {
  try {
    const saved = JSON.parse(fs.readFileSync(edgeFile(), "utf8"));
    if ((saved.side === "left" || saved.side === "right") && saved.y >= 0 && saved.y <= 1) {
      edgePlace = { side: saved.side, y: saved.y };
    }
  } catch {
    // Not moved yet, so it starts on the right.
  }
}
let edgeSaveTimer = null;
function saveEdgePlace() {
  clearTimeout(edgeSaveTimer);
  edgeSaveTimer = setTimeout(() => {
    fs.promises.writeFile(edgeFile(), JSON.stringify(edgePlace)).catch(() => undefined);
  }, 400);
}

function edgeBounds(display) {
  const { width, height } = CONTROL_SIZES.edge;
  const { bounds, workArea } = display;
  const middle = workArea.y + edgePlace.y * workArea.height;
  return {
    width,
    height,
    x: edgePlace.side === "right" ? bounds.x + bounds.width - width : bounds.x,
    y: Math.round(
      Math.min(Math.max(middle - height / 2, workArea.y), workArea.y + workArea.height - height),
    ),
  };
}

function placeControls(style) {
  const display = recordedDisplay ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  if (style === "edge") return edgeBounds(display);
  const { width, height } = CONTROL_SIZES[style];
  const area = style === "notch" ? display.bounds : display.workArea;
  return {
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: style === "notch" ? area.y : Math.round(area.y + area.height - height),
  };
}

/**
 * Dragging the edge tab: the page turns it into the airship, and its window shrinks to just fit it
 * and follows the pointer anywhere. Let go, and the airship glides to the nearer side, where the
 * window grows back and the page opens it into the tab again.
 */
const SPHERE_WINDOW = 96;
/** The page draws the airship's middle this far in from the window's edge: 96 / 2. */
const SPHERE_INSET = 48;
/** Long enough for the open tab to fold away before its window shrinks around the sphere. */
const SHRINK_AFTER_MS = 220;
/** The glide to the side, on the same curve as the page: cubic-bezier(0.22, 1, 0.36, 1). */
const GLIDE_MS = 420;
const glideCurve = (t) => 1 - (1 - t) ** 5;

let edgeDrag = null;
let glideTimer = null;

function stopGlide() {
  clearTimeout(glideTimer);
  glideTimer = null;
}

function glide(win, to, done) {
  stopGlide();
  const from = win.getBounds();
  const startedAt = Date.now();
  const step = () => {
    if (win.isDestroyed()) return;
    const t = Math.min(1, (Date.now() - startedAt) / GLIDE_MS);
    const along = glideCurve(t);
    win.setBounds({
      x: Math.round(from.x + (to.x - from.x) * along),
      y: Math.round(from.y + (to.y - from.y) * along),
      width: to.width,
      height: to.height,
    });
    if (t < 1) glideTimer = setTimeout(step, 16);
    else {
      glideTimer = null;
      done();
    }
  };
  step();
}

/** The small window around the sphere, keeping the sphere where the big window drew it. */
function shrinkAroundSphere(bounds) {
  const centerX =
    edgePlace.side === "right" ? bounds.x + bounds.width - SPHERE_INSET : bounds.x + SPHERE_INSET;
  return {
    x: Math.round(centerX - SPHERE_WINDOW / 2),
    y: Math.round(bounds.y + bounds.height / 2 - SPHERE_WINDOW / 2),
    width: SPHERE_WINDOW,
    height: SPHERE_WINDOW,
  };
}

/** Follows the pointer while the edge tab is dragged. */
function moveEdge(point) {
  const win = windows.controls;
  if (!win || win.isDestroyed() || win.dailiesStyle !== "edge") return;
  stopGlide();
  if (!edgeDrag) {
    edgeDrag = { from: point, bounds: win.getBounds(), startedAt: Date.now(), isSmall: false };
  }
  if (!edgeDrag.isSmall && Date.now() - edgeDrag.startedAt >= SHRINK_AFTER_MS) {
    const moved = {
      ...edgeDrag.bounds,
      x: edgeDrag.bounds.x + point.x - edgeDrag.from.x,
      y: edgeDrag.bounds.y + point.y - edgeDrag.from.y,
    };
    edgeDrag = { ...edgeDrag, from: point, bounds: shrinkAroundSphere(moved), isSmall: true };
  }
  // The sphere's middle stays on the screen the pointer is on.
  const { bounds: area } = screen.getDisplayNearestPoint(point);
  const { bounds, from } = edgeDrag;
  const half = bounds.width / 2;
  const centerX = Math.min(
    Math.max(bounds.x + half + point.x - from.x, area.x + 22),
    area.x + area.width - 22,
  );
  const centerY = Math.min(
    Math.max(bounds.y + bounds.height / 2 + point.y - from.y, area.y + 22),
    area.y + area.height - 22,
  );
  win.setBounds({
    x: Math.round(centerX - half),
    y: Math.round(centerY - bounds.height / 2),
    width: bounds.width,
    height: bounds.height,
  });
}

/** Let go: picks the nearer side and height, and glides the sphere there. */
function dropEdge(point) {
  const win = windows.controls;
  const drag = edgeDrag;
  edgeDrag = null;
  if (!win || win.isDestroyed() || win.dailiesStyle !== "edge") return;
  const display = screen.getDisplayNearestPoint(point);
  const { bounds, workArea } = display;
  const current = drag?.isSmall ? win.getBounds() : shrinkAroundSphere(win.getBounds());
  win.setBounds(current);
  edgePlace = {
    side: point.x < bounds.x + bounds.width / 2 ? "left" : "right",
    y: Math.min(Math.max((point.y - workArea.y) / workArea.height, 0), 1),
  };
  sendEdge();
  saveEdgePlace();
  const rest = edgeBounds(display);
  const docked = {
    x: edgePlace.side === "right" ? bounds.x + bounds.width - SPHERE_WINDOW : bounds.x,
    y: Math.round(rest.y + rest.height / 2 - SPHERE_WINDOW / 2),
    width: SPHERE_WINDOW,
    height: SPHERE_WINDOW,
  };
  glide(win, docked, () => win.setBounds(rest));
}

/** Tells the edge tab which side it's on, and whether Focus can be or is on. */
function sendEdge() {
  const win = windows.controls;
  if (!win || win.isDestroyed() || win.dailiesStyle !== "edge") return;
  win.webContents.send("desktop:edge", {
    side: edgePlace.side,
    canFocus,
    isFocused: Boolean(windows.focus && !windows.focus.isDestroyed()),
  });
}

function showControls() {
  const style = controlStyle;
  const existing = windows.controls;
  if (existing && !existing.isDestroyed() && existing.dailiesStyle === style) return;
  stopGlide();
  edgeDrag = null;
  existing?.destroy();
  const win = overlayWindow({ ...placeControls(style), focusable: false });
  win.dailiesStyle = style;
  // Clicks pass through the see-through parts until the pointer is over a control.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.once("ready-to-show", () => {
    win.showInactive();
    win.webContents.send("desktop:state", lastState);
    sendEdge();
  });
  void win.loadURL(page(`/desktop/controls?style=${style}`));
  windows.controls = win;
  watchWindows();
  void watchFocusShortcut();
}

function closeControls() {
  stopGlide();
  edgeDrag = null;
  stopFocus();
  stopWatchingWindows();
  stopFocusShortcut();
  windows.controls?.destroy();
  windows.controls = null;
}

// ─── Focus: every window but the one in front blurs, in the video too ────────────────────────

/** get-windows tells which window is in front and where. Loaded once, and only when needed. */
let windowLibrary = null;
const loadWindowLibrary = () =>
  (windowLibrary ??= import("get-windows").catch((error) => {
    console.warn("Focus is off: can't see other windows here.", error);
    return null;
  }));
/** macOS would otherwise ask for permissions that Focus doesn't need. */
const WINDOW_OPTIONS = { accessibilityPermission: false, screenRecordingPermission: false };

const ownProcesses = () => new Set(app.getAppMetrics().map((metric) => metric.pid));

/**
 * A window's place in the same units as the screen module. Windows reports real pixels, and its
 * windows carry invisible borders for resizing, a few pixels outside what you see.
 */
function windowRect(bounds) {
  if (process.platform !== "win32") return bounds;
  const rect = screen.screenToDipRect(null, bounds);
  const border = 7;
  return {
    x: rect.x + border,
    y: rect.y,
    width: Math.max(0, rect.width - border * 2),
    height: Math.max(0, rect.height - border),
  };
}

/** The part of a rectangle on a display, from 0 to 1 across it, or null if hardly any is. */
function onDisplay(rect, display) {
  const { x, y, width, height } = display.bounds;
  const left = Math.max(rect.x, x);
  const top = Math.max(rect.y, y);
  const right = Math.min(rect.x + rect.width, x + width);
  const bottom = Math.min(rect.y + rect.height, y + height);
  if (right - left < 80 || bottom - top < 60) return null;
  return {
    x: (left - x) / width,
    y: (top - y) / height,
    width: (right - left) / width,
    height: (bottom - top) / height,
  };
}

/**
 * Parts of Windows itself that become the window in front when clicked: the desktop, the
 * taskbar, Start, search and the notification panels. Clicking them shouldn't move the hole, and
 * the desktop would take all of the screen and switch the blur off.
 */
const SHELL_APPS = new Set([
  "startmenuexperiencehost.exe",
  "searchhost.exe",
  "searchapp.exe",
  "shellexperiencehost.exe",
  "shellhost.exe",
  "lockapp.exe",
]);
function isShell(window) {
  const app = path.win32.basename(window.owner?.path ?? "").toLowerCase();
  if (SHELL_APPS.has(app)) return true;
  // File Explorer windows have titles; the desktop and the taskbar don't.
  return app === "explorer.exe" && (!window.title || window.title === "Program Manager");
}

/** Focus is offered while a screen is recorded and more than one window is on it. */
let canFocus = false;
let windowWatch = null;

function isRecordingScreen() {
  return (
    Boolean(recordedDisplay) &&
    Boolean(pending.sourceId?.startsWith("screen:")) &&
    (lastState.phase === "recording" || lastState.phase === "paused")
  );
}

async function countWindows() {
  const library = isRecordingScreen() ? await loadWindowLibrary() : null;
  let next = false;
  if (library && recordedDisplay) {
    try {
      const own = ownProcesses();
      const open = await library.openWindows(WINDOW_OPTIONS);
      const shown = open.filter(
        (candidate) =>
          !own.has(candidate.owner?.processId) &&
          !isShell(candidate) &&
          onDisplay(windowRect(candidate.bounds), recordedDisplay),
      );
      next = shown.length > 1;
    } catch {
      next = false;
    }
  }
  if (next !== canFocus) {
    canFocus = next;
    sendEdge();
  }
}

function watchWindows() {
  if (windowWatch || controlStyle !== "edge") return;
  void countWindows();
  windowWatch = setInterval(() => void countWindows(), 1500);
}

function stopWatchingWindows() {
  clearInterval(windowWatch);
  windowWatch = null;
  canFocus = false;
}

let focusWatch = null;
let lastHole = null;
/** The window the hole is cut for, so picking it again with the shortcut turns Focus off. */
let focusedWindowId = null;

async function startFocus() {
  const display = recordedDisplay;
  if (!display || (windows.focus && !windows.focus.isDestroyed())) return;
  const library = await loadWindowLibrary();
  if (!library) return;

  // A small picture of the screen as it is now, blurred later. Blimp's own windows aren't in it.
  const width = 480;
  const height = Math.round((width * display.size.height) / display.size.width);
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width, height },
  });
  const source =
    sources.find((candidate) => candidate.display_id === String(display.id)) ?? sources[0];
  if (!source || source.thumbnail.isEmpty()) return;
  const backdrop = `data:image/jpeg;base64,${source.thumbnail.toJPEG(70).toString("base64")}`;

  const win = overlayWindow({ ...display.bounds, focusable: false });
  // Unlike the rest of Blimp, Focus belongs in the video.
  win.setContentProtection(false);
  win.setIgnoreMouseEvents(true);
  windows.focus = win;
  lastHole = null;
  focusedWindowId = null;
  win.on("closed", () => {
    if (windows.focus === win) windows.focus = null;
  });
  win.webContents.once("did-finish-load", async () => {
    win.webContents.send("desktop:focus-frame", { backdrop, hole: await frontHole(library) });
    win.showInactive();
    // The controls and the camera stay above it.
    windows.controls?.moveTop();
    windows.camera?.moveTop();
    windows.notes?.moveTop();
    sendEdge();
  });
  void win.loadURL(page("/desktop/focus"));

  const every = process.platform === "darwin" ? 250 : 120;
  focusWatch = setInterval(async () => {
    if (win.isDestroyed()) return;
    const hole = await frontHole(library);
    if (hole === undefined || JSON.stringify(hole) === JSON.stringify(lastHole)) return;
    lastHole = hole;
    win.webContents.send("desktop:focus-frame", { hole });
  }, every);
}

/**
 * The window in front, on the recorded display. Undefined when it's one of Blimp's own or part of
 * Windows itself, so the hole stays where it was while the controls or the taskbar are used.
 */
async function frontHole(library) {
  try {
    const front = await library.activeWindow(WINDOW_OPTIONS);
    if (!front) return null;
    if (ownProcesses().has(front.owner?.processId) || isShell(front)) return undefined;
    const hole = recordedDisplay ? onDisplay(windowRect(front.bounds), recordedDisplay) : null;
    if (hole) focusedWindowId = front.id;
    return hole;
  } catch {
    return undefined;
  }
}

function stopFocus() {
  clearInterval(focusWatch);
  focusWatch = null;
  focusedWindowId = null;
  const win = windows.focus;
  windows.focus = null;
  if (win && !win.isDestroyed()) win.destroy();
  sendEdge();
}

/**
 * The Focus shortcut on Windows: hold Win and Shift and click a window. The click goes on to the
 * window and brings it to the front, so Focus turns on around it. Do it again on the same window,
 * or on the desktop, and Focus turns off. It listens only while a screen is being recorded.
 */
let inputHook = null;
let runningHook = null;
const loadInputHook = () =>
  (inputHook ??= import("uiohook-napi")
    .then(({ uIOhook }) => {
      uIOhook.on("mousedown", (event) => {
        // 1 is the left button; metaKey is the Windows key.
        if (event.button === 1 && event.metaKey && event.shiftKey) onFocusClick();
      });
      return uIOhook;
    })
    .catch((error) => {
      console.warn("The Focus shortcut is off: can't listen for clicks here.", error);
      return null;
    }));

async function watchFocusShortcut() {
  if (process.platform !== "win32" || runningHook) return;
  const hook = await loadInputHook();
  if (!hook || runningHook || !windows.controls) return;
  try {
    hook.start();
    runningHook = hook;
  } catch (error) {
    console.warn("The Focus shortcut is off.", error);
  }
}

function stopFocusShortcut() {
  const hook = runningHook;
  runningHook = null;
  try {
    hook?.stop();
  } catch {
    // Already stopped.
  }
}

/** Long enough for Windows to bring the clicked window to the front. */
const PICK_AFTER_MS = 150;

function onFocusClick() {
  if (!isRecordingScreen()) return;
  setTimeout(async () => {
    const library = await loadWindowLibrary();
    if (!library || !recordedDisplay) return;
    let front = null;
    try {
      front = await library.activeWindow(WINDOW_OPTIONS);
    } catch {
      return;
    }
    const isOn = Boolean(windows.focus && !windows.focus.isDestroyed());
    if (!front || ownProcesses().has(front.owner?.processId)) return;
    if (isShell(front)) {
      if (isOn) stopFocus();
      return;
    }
    if (!onDisplay(windowRect(front.bounds), recordedDisplay)) return;
    if (!isOn) void startFocus();
    else if (front.id === focusedWindowId) stopFocus();
    // Another window: Focus follows the front window, so the hole moves there by itself.
  }, PICK_AFTER_MS);
}

// ─── The camera bubble: floats above everything, and is added to the video later ─────────────

const CAMERA_SIZES = { small: 160, medium: 230, large: 320 };
let cameraSize = "medium";

function showCamera() {
  if (!cameraDeviceId) return hideCamera();
  const url = page(`/desktop/camera?device=${encodeURIComponent(cameraDeviceId)}`);
  const win = windows.camera;
  if (win && !win.isDestroyed()) {
    if (win.webContents.getURL() !== url) void win.loadURL(url);
    win.showInactive();
    return;
  }
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const size = CAMERA_SIZES[cameraSize];
  windows.camera = overlayWindow({
    width: size,
    height: size,
    x: workArea.x + 32,
    y: workArea.y + workArea.height - size - 32,
    movable: true,
  });
  windows.camera.once("ready-to-show", () => windows.camera?.showInactive());
  void windows.camera.loadURL(url);
}

function hideCamera() {
  windows.camera?.destroy();
  windows.camera = null;
}

function resizeCamera(size) {
  const win = windows.camera;
  if (!win || win.isDestroyed() || !(size in CAMERA_SIZES)) return;
  cameraSize = size;
  const [x, y] = win.getPosition();
  const [oldSize] = win.getSize();
  const next = CAMERA_SIZES[size];
  // Grows from its bottom-left corner, which is usually the one tucked into a corner.
  win.setBounds({ x, y: y + oldSize - next, width: next, height: next });
}

// ─── Notes: a teleprompter that floats above everything, and is left out of the video ─────────

/** Kept while the window is hidden, so it comes back with the launcher until it's closed. */
let wantsNotes = false;
let notesSaveTimer = null;
const notesFile = () => path.join(app.getPath("userData"), "notes.json");
function savedNotesBounds() {
  try {
    return savedBounds(JSON.parse(fs.readFileSync(notesFile(), "utf8")));
  } catch {
    return {}; // Not opened before.
  }
}

function showNotes() {
  const open = windows.notes;
  if (open && !open.isDestroyed()) return open.show();
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const width = 560;
  const height = 280;
  const win = overlayWindow({
    width,
    height,
    // Under the camera of most laptops, so reading looks like looking at it.
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: workArea.y + 8,
    ...savedNotesBounds(),
    title: "Blimp",
    movable: true,
  });
  windows.notes = win;
  const save = () => {
    clearTimeout(notesSaveTimer);
    if (win.isDestroyed()) return;
    const bounds = win.getBounds();
    notesSaveTimer = setTimeout(() => {
      fs.promises.writeFile(notesFile(), JSON.stringify({ bounds })).catch(() => undefined);
    }, 400);
  };
  win.on("move", save);
  win.on("resize", save);
  // Closed by hand. Hiding destroys it instead, which doesn't come through here.
  win.on("close", () => (wantsNotes = false));
  win.on("closed", () => {
    if (windows.notes === win) windows.notes = null;
    sendNotes();
  });
  win.once("ready-to-show", () => {
    win.show();
    sendNotes();
  });
  void win.loadURL(page("/desktop/notes"));
}

function hideNotes() {
  windows.notes?.destroy();
}

/** Tells the launcher's button whether the notes are open. */
function sendNotes() {
  const { launcher, notes } = windows;
  if (launcher && !launcher.isDestroyed()) launcher.webContents.send("desktop:notes", !!notes);
}

// ─── Instant mode's "link copied" card, where the controls were ──────────────────────────────

function showShared(recordingId) {
  windows.shared?.destroy();
  const display = recordedDisplay ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const width = 480;
  const height = 84;
  const area = controlStyle === "notch" ? display.bounds : display.workArea;
  const win = overlayWindow({
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: controlStyle === "notch" ? area.y + 12 : Math.round(area.y + area.height - height - 20),
    focusable: false,
  });
  win.once("ready-to-show", () => win.showInactive());
  win.on("closed", () => {
    if (windows.shared === win) windows.shared = null;
  });
  void win.loadURL(page(`/desktop/shared?id=${encodeURIComponent(recordingId)}`));
  windows.shared = win;
}

// ─── Area: drag a box over the screen ────────────────────────────────────────────────────────

let areaRequest = null;

function pickArea() {
  areaRequest?.resolve(null);
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return new Promise((resolve) => {
    areaRequest = { resolve, display };
    windows.launcher?.hide();
    const win = overlayWindow({ ...display.bounds, focusable: true });
    win.setContentProtection(false);
    win.once("ready-to-show", () => {
      win.show();
      win.focus();
    });
    win.on("closed", () => {
      if (windows.area === win) windows.area = null;
      finishArea(null);
    });
    void win.loadURL(page("/desktop/area"));
    windows.area = win;
  });
}

async function finishArea(crop) {
  const request = areaRequest;
  if (!request) return;
  areaRequest = null;
  windows.area?.destroy();
  windows.area = null;
  windows.launcher?.show();
  if (!crop) return request.resolve(null);
  const sources = await desktopCapturer.getSources({ types: ["screen"] });
  const source =
    sources.find((candidate) => candidate.display_id === String(request.display.id)) ?? sources[0];
  request.resolve(source ? { sourceId: source.id, crop } : null);
}

// ─── Screenshots: a still of a screen, a window or an area, at full size ─────────────────────

/** Long enough for the launcher to fade off the screen before the picture is taken. */
const HIDE_MS = 350;

const isCrop = (crop) =>
  crop &&
  [crop.x, crop.y, crop.width, crop.height].every((value) => Number.isFinite(value)) &&
  crop.x >= 0 &&
  crop.y >= 0 &&
  crop.width > 0 &&
  crop.height > 0 &&
  crop.x + crop.width <= 1.001 &&
  crop.y + crop.height <= 1.001;

async function capture(choice) {
  const sourceId = typeof choice?.sourceId === "string" ? choice.sourceId : null;
  const crop = isCrop(choice?.crop) ? choice.crop : null;
  const isWindow = sourceId?.startsWith("window:") ?? false;
  // Blimp stays out of its own screenshots.
  windows.launcher?.hide();
  hideCamera();
  await new Promise((resolve) => setTimeout(resolve, HIDE_MS));
  try {
    // Big enough that the largest screen keeps every pixel. Smaller ones simply fit inside.
    const largest = screen.getAllDisplays().reduce(
      (size, display) => ({
        width: Math.max(size.width, Math.round(display.size.width * display.scaleFactor)),
        height: Math.max(size.height, Math.round(display.size.height * display.scaleFactor)),
      }),
      { width: 0, height: 0 },
    );
    const sources = await desktopCapturer.getSources({
      types: [isWindow ? "window" : "screen"],
      thumbnailSize: largest,
    });
    const source =
      sources.find((candidate) => candidate.id === sourceId) ??
      (isWindow ? null : sources.find((candidate) => candidate.id.startsWith("screen:")));
    if (!source || source.thumbnail.isEmpty()) return null;
    let image = source.thumbnail;
    if (crop) {
      const { width, height } = image.getSize();
      const x = Math.round(crop.x * width);
      const y = Math.round(crop.y * height);
      image = image.crop({
        x,
        y,
        width: Math.max(1, Math.min(width - x, Math.round(crop.width * width))),
        height: Math.max(1, Math.min(height - y, Math.round(crop.height * height))),
      });
    }
    return image.toPNG();
  } finally {
    // It says "saving" while the picture uploads, then opens the editor.
    showLauncher();
  }
}

// ─── Studio and the library, in a normal window ──────────────────────────────────────────────

/** A closed window stays ready this long, so opening it again is instant. */
const KEEP_CLOSED_MS = 30 * 60_000;
/** After quitting, the window comes back where it was, unless that was long ago. */
const COME_BACK_MS = 24 * 60 * 60_000;
let letGoTimer = null;

const windowFile = () => path.join(app.getPath("userData"), "window.json");
function savedWindow() {
  try {
    return JSON.parse(fs.readFileSync(windowFile(), "utf8"));
  } catch {
    return null; // Never opened before.
  }
}
/** Written at once, because the app may be about to quit. */
function saveWindow(win) {
  const url = win.webContents.getURL();
  const { pathname, search } = isOurs(url) ? new URL(url) : { pathname: "/library", search: "" };
  const saved = {
    path: pathname + search,
    bounds: win.getNormalBounds(),
    isMaximized: win.isMaximized(),
    wasOpen: win.isVisible(),
    at: Date.now(),
  };
  try {
    fs.writeFileSync(windowFile(), JSON.stringify(saved));
  } catch {
    // It opens in the usual place next time.
  }
}

/** The window's last place, if that's still on a screen. */
function savedBounds(saved) {
  const { x, y, width, height } = saved?.bounds ?? {};
  if (![x, y, width, height].every(Number.isInteger)) return {};
  const { workArea } = screen.getDisplayMatching({ x, y, width, height });
  const isOnScreen =
    x + width > workArea.x + 80 &&
    x < workArea.x + workArea.width - 80 &&
    y >= workArea.y - 10 &&
    y < workArea.y + workArea.height - 80;
  return isOnScreen ? { x, y, width, height } : { width, height };
}

/** Closing hides the window with its page still loaded, and lets it go after a while. */
function closeApp(event) {
  const win = windows.app;
  if (quitting) return saveWindow(win);
  // Recording in the page itself shouldn't carry on out of sight.
  const isRecordPage = win.webContents.getURL().startsWith(page("/record"));
  if (!win.isVisible() || isRecordPage) return;
  event.preventDefault();
  win.webContents
    .executeJavaScript('for (const video of document.querySelectorAll("video")) video.pause()')
    .catch(() => undefined);
  win.hide();
  saveWindow(win);
  clearTimeout(letGoTimer);
  letGoTimer = setTimeout(() => {
    if (!win.isDestroyed() && !win.isVisible()) win.close();
  }, KEEP_CLOSED_MS);
}

function showApp(win) {
  clearTimeout(letGoTimer);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Opening Blimp again brings back what was open, beside the launcher. */
function comeBack() {
  const win = windows.app;
  if (win && !win.isDestroyed()) return showApp(win);
  const saved = savedWindow();
  const isRecent = saved?.wasOpen && Date.now() - saved.at < COME_BACK_MS;
  if (isRecent && /^\/(v|library|teams|settings)\b/.test(saved.path)) openApp(saved.path);
}

function openApp(pathname) {
  const url = page(pathname);
  const win = windows.app;
  if (win && !win.isDestroyed()) {
    if (win.webContents.getURL() !== url) void win.loadURL(url);
    showApp(win);
    return;
  }
  const saved = savedWindow();
  windows.app = new BrowserWindow({
    width: 1360,
    height: 860,
    ...savedBounds(saved),
    minWidth: 760,
    minHeight: 560,
    title: "Blimp",
    icon: ICON,
    autoHideMenuBar: true,
    backgroundColor: "#f6f4fb",
    webPreferences: sharedPreferences,
  });
  guard(windows.app);
  windows.app.on("close", closeApp);
  if (saved?.isMaximized) windows.app.maximize();
  void windows.app.loadURL(url);
}

// ─── Messages from the pages ─────────────────────────────────────────────────────────────────

/** Only our own pages may talk to this process. */
function handle(channel, listener) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isOurs(event.senderFrame?.url ?? "")) throw new Error("Not allowed");
    return listener(event, ...args);
  });
}
function on(channel, listener) {
  ipcMain.on(channel, (event, ...args) => {
    if (!isOurs(event.senderFrame?.url ?? "")) return;
    listener(event, ...args);
  });
}

handle("desktop:sources", async () => {
  const sources = await desktopCapturer.getSources({
    types: ["screen", "window"],
    thumbnailSize: { width: 320, height: 200 },
    fetchWindowIcons: true,
  });
  const ownTitles = new Set(["Blimp"]);
  return sources
    .filter((source) => !(source.id.startsWith("window:") && ownTitles.has(source.name)))
    .map((source) => ({
      id: source.id,
      name: source.name,
      kind: source.id.startsWith("screen:") ? "screen" : "window",
      thumbnail: source.thumbnail.isEmpty() ? null : source.thumbnail.toDataURL(),
      icon: source.appIcon && !source.appIcon.isEmpty() ? source.appIcon.toDataURL() : null,
    }));
});

handle("desktop:prepare", (_event, choice) => {
  pending = {
    sourceId: typeof choice?.sourceId === "string" ? choice.sourceId : null,
    systemAudio: Boolean(choice?.systemAudio),
  };
  controlStyle = CONTROL_STYLES.includes(choice?.controlStyle) ? choice.controlStyle : "bar";
});

handle("desktop:pick-area", () => pickArea());
/** How often to look where a recorded window is. Looking is slow, and windows rarely move. */
const LOOK_EVERY_MS = 400;
let followed = { sourceId: null, bounds: null, lookedAt: 0, isLooking: false };

/** Where the recorded window is now. Looks again in the background once the answer gets old. */
function recordedWindowBounds() {
  const { sourceId } = pending;
  if (followed.sourceId !== sourceId) {
    followed = { sourceId, bounds: null, lookedAt: 0, isLooking: false };
  }
  const current = followed;
  if (!current.isLooking && Date.now() - current.lookedAt > LOOK_EVERY_MS) {
    current.isLooking = true;
    // Ids are the system's own window handles, which one side may read as negative.
    const id = Number(sourceId.split(":")[1]) >>> 0;
    void (async () => {
      const library = await loadWindowLibrary();
      const open = (await library?.openWindows(WINDOW_OPTIONS)) ?? [];
      const found = open.find((candidate) => candidate.id >>> 0 === id);
      current.bounds = found ? windowRect(found.bounds) : null;
    })()
      .catch(() => (current.bounds = null))
      .finally(() => {
        current.lookedAt = Date.now();
        current.isLooking = false;
      });
  }
  return current.bounds;
}

/**
 * Where the pointer is on what's being recorded, from 0 to 1 across it, for Studio's zooms that
 * follow it. Null when there's nothing to measure against, or it's nowhere near.
 */
handle("desktop:cursor", () => {
  if (!recordedDisplay || !pending.sourceId) return null;
  const bounds = pending.sourceId.startsWith("window:")
    ? recordedWindowBounds()
    : recordedDisplay.bounds;
  if (!bounds?.width || !bounds.height) return null;
  const point = screen.getCursorScreenPoint();
  const x = (point.x - bounds.x) / bounds.width;
  const y = (point.y - bounds.y) / bounds.height;
  // The site keeps points up to one width or height outside.
  return x < -1 || x > 2 || y < -1 || y > 2 ? null : { x, y };
});
handle("desktop:capture", (_event, choice) => capture(choice));
on("desktop:area-done", (_event, crop) => {
  const valid =
    crop &&
    [crop.x, crop.y, crop.width, crop.height].every((value) => Number.isFinite(value)) &&
    crop.width > 0.02 &&
    crop.height > 0.02;
  void finishArea(valid ? crop : null);
});

on("desktop:camera", (_event, deviceId) => {
  cameraDeviceId = typeof deviceId === "string" && deviceId ? deviceId : null;
  if (cameraDeviceId && (windows.launcher?.isVisible() || lastState.phase !== "idle")) showCamera();
  else hideCamera();
});
on("desktop:camera-size", (_event, size) => resizeCamera(size));

/** The launcher reports every step of a recording. The windows follow it. */
on("desktop:state", (_event, state) => {
  if (!state || typeof state.phase !== "string") return;
  const before = lastState.phase;
  const wasIdle = before === "idle";
  lastState = state;
  if (state.phase === "idle") {
    closeControls();
    if (wasIdle || restarting) {
      // Nothing to do, or a new take is about to begin.
    } else if (before === "saving") {
      // Saved: Studio opens with the new video, so the launcher and its windows step aside.
      hideCamera();
      hideNotes();
    } else {
      showLauncher();
    }
  } else {
    if (state.phase === "countdown" || state.phase === "recording") restarting = false;
    if (wasIdle && !restarting) {
      windows.launcher?.hide();
      if (cameraDeviceId) showCamera();
    }
    showControls();
  }
  if (state.phase !== "recording" && state.phase !== "paused") stopFocus();
  windows.controls?.webContents.send("desktop:state", state);
  // The notes roll while it's recording, and wait while it's paused.
  windows.notes?.webContents.send("desktop:state", state);
  tray?.setToolTip(state.phase === "recording" ? "Blimp: recording" : "Blimp");
});

/** Pause, stop and the rest, pressed in the floating controls and carried out by the launcher. */
on("desktop:command", (_event, command) => {
  if (command === "restart") restarting = true;
  if (command === "style:notch" || command === "style:bar") {
    controlStyle = command.slice(6);
    showControls();
  }
  windows.launcher?.webContents.send("desktop:command", command);
});

on("desktop:move-controls", (_event, point) => {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
  const at = { x: Math.round(point.x), y: Math.round(point.y) };
  if (point.done) dropEdge(at);
  else moveEdge(at);
});

on("desktop:focus", (_event, isOn) => {
  if (!isOn) return stopFocus();
  if (isRecordingScreen()) void startFocus();
});

on("desktop:interactive", (event, interactive) => {
  BrowserWindow.fromWebContents(event.sender)?.setIgnoreMouseEvents(!interactive, {
    forward: true,
  });
});

/** See-through windows can't be sized by their edges, so the notes have a corner to pull. */
on("desktop:size-notes", (_event, size) => {
  const win = windows.notes;
  if (!win || !Number.isFinite(size?.width) || !Number.isFinite(size?.height)) return;
  const { x, y } = win.getBounds();
  const { workArea } = screen.getDisplayMatching(win.getBounds());
  const within = (value, least, most) => Math.round(Math.min(most, Math.max(least, value)));
  win.setBounds({
    x,
    y,
    width: within(size.width, 380, workArea.width),
    height: within(size.height, 180, workArea.height),
  });
});

on("desktop:toggle-notes", () => {
  const isOpen = Boolean(windows.notes);
  wantsNotes = !isOpen;
  if (isOpen) hideNotes();
  else showNotes();
});

/** Which Blimp this is, on what, and what went wrong lately. Shown before anyone sends it. */
handle("desktop:report", () => ({
  version: app.getVersion(),
  system: `${process.platform} ${os.release()} ${process.arch}, Electron ${process.versions.electron}`,
  logs: logLines,
}));

// Signing in and connecting Google happen in the normal browser, where Google allows it.
on("desktop:browser", (_event, url) => {
  if (typeof url === "string" && isOurs(url)) void shell.openExternal(url);
});

// "Record a video" in the app's menu opens the recorder, as the tray does.
on("desktop:record", () => showLauncher());

on("desktop:open", (_event, pathname) => {
  if (typeof pathname === "string" && pathname.startsWith("/") && !pathname.startsWith("//")) {
    openApp(pathname);
  }
});

on("desktop:shared", (_event, recordingId) => {
  if (typeof recordingId === "string" && /^[\w-]{12}$/.test(recordingId)) showShared(recordingId);
});

// The floating controls never take focus, and browsers only allow copying in a focused page.
on("desktop:copy", (_event, text) => {
  if (typeof text === "string" && text.length < 2000) clipboard.writeText(text);
});

on("desktop:hide", (event) => BrowserWindow.fromWebContents(event.sender)?.close());
on("desktop:quit", () => app.quit());

// ─── Start up ────────────────────────────────────────────────────────────────────────────────

function allowMediaFromOurPages(ses) {
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const allowed = ["media", "display-capture", "clipboard-sanitized-write", "clipboard-read"];
    callback(isOurs(details.requestingUrl ?? webContents.getURL()) && allowed.includes(permission));
  });
  ses.setPermissionCheckHandler((_webContents, permission, origin) => {
    return (
      isOurs(origin) &&
      ["media", "clipboard-sanitized-write", "clipboard-read"].includes(permission)
    );
  });

  // getDisplayMedia shows no picker here: the launcher has already chosen.
  ses.setDisplayMediaRequestHandler(async (request, callback) => {
    if (!isOurs(request.frame?.url ?? request.securityOrigin ?? "")) return callback(null);
    const sources = await desktopCapturer.getSources({ types: ["screen", "window"] });
    const source =
      sources.find((candidate) => candidate.id === pending.sourceId) ??
      sources.find((candidate) => candidate.id.startsWith("screen:"));
    if (!source) return callback(null);
    const display = screen
      .getAllDisplays()
      .find((candidate) => String(candidate.id) === source.display_id);
    recordedDisplay = display ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    callback({
      video: source,
      // Only Windows can hand over the computer's own sound.
      ...(pending.systemAudio && request.audioRequested && process.platform === "win32"
        ? { audio: "loopback" }
        : {}),
    });
  });
}

function makeTray() {
  const image = nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
  tray = new Tray(image);
  tray.setToolTip("Blimp");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "New recording", click: showLauncher },
      { label: "Library", click: () => openApp("/library") },
      { type: "separator" },
      { label: "Quit Blimp", click: () => app.quit() },
    ]),
  );
  tray.on("click", showLauncher);
}

// For tests: a made-up camera and microphone, with no permission prompts.
if (process.argv.includes("--fake-media")) {
  app.commandLine.appendSwitch("use-fake-device-for-media-stream");
  app.commandLine.appendSwitch("use-fake-ui-for-media-stream");
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    comeBack();
    showLauncher();
  });
  app.on("before-quit", () => {
    quitting = true;
    stopFocusShortcut();
  });
  // The app lives in the tray, so closing every window doesn't quit it.
  app.on("window-all-closed", () => {});

  app.whenReady().then(() => {
    app.setAppUserModelId("app.dailies.desktop");
    allowMediaFromOurPages(session.fromPartition(PARTITION));
    loadEdgePlace();
    makeTray();
    comeBack();
    showLauncher();
  });
}
