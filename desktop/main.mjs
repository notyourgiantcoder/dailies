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
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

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
  area: null,
  app: null,
  shared: null,
};
let tray = null;
let quitting = false;

/** What the next screen capture should be. Set by the launcher just before it starts. */
let pending = { sourceId: null, systemAudio: false };
/** The display that is being recorded, so the controls sit on the right screen. */
let recordedDisplay = null;
let controlStyle = "bar";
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

/** Keeps every window on our own pages, and sends other links to the normal browser. */
function guard(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url)) openApp(new URL(url).pathname + new URL(url).search);
    else if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (isOurs(url) || isSignInHop(url)) return;
    event.preventDefault();
    if (url.startsWith("https://")) void shell.openExternal(url);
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
      if (lastState.phase === "idle") hideCamera();
    });
    windows.launcher.once("ready-to-show", () => windows.launcher.show());
    void windows.launcher.loadURL(page("/desktop"));
    return;
  }
  windows.launcher.show();
  windows.launcher.focus();
  if (cameraDeviceId) showCamera();
}

// ─── The controls: a notch at the top of the screen or a bar at the bottom ───────────────────

const CONTROL_SIZES = { notch: { width: 620, height: 170 }, bar: { width: 820, height: 260 } };

function placeControls(style) {
  const display = recordedDisplay ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { width, height } = CONTROL_SIZES[style];
  const area = style === "notch" ? display.bounds : display.workArea;
  return {
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: style === "notch" ? area.y : Math.round(area.y + area.height - height),
  };
}

function showControls() {
  const style = controlStyle;
  const existing = windows.controls;
  if (existing && !existing.isDestroyed() && existing.dailiesStyle === style) return;
  existing?.destroy();
  const win = overlayWindow({ ...placeControls(style), focusable: false });
  win.dailiesStyle = style;
  // Clicks pass through the see-through parts until the pointer is over a control.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.once("ready-to-show", () => {
    win.showInactive();
    win.webContents.send("desktop:state", lastState);
  });
  void win.loadURL(page(`/desktop/controls?style=${style}`));
  windows.controls = win;
}

function closeControls() {
  windows.controls?.destroy();
  windows.controls = null;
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

function openApp(pathname) {
  const url = page(pathname);
  const win = windows.app;
  if (win && !win.isDestroyed()) {
    void win.loadURL(url);
    win.show();
    win.focus();
    return;
  }
  windows.app = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 760,
    minHeight: 560,
    title: "Blimp",
    icon: ICON,
    autoHideMenuBar: true,
    backgroundColor: "#f6f4fb",
    webPreferences: sharedPreferences,
  });
  guard(windows.app);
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
  controlStyle = choice?.controlStyle === "notch" ? "notch" : "bar";
});

handle("desktop:pick-area", () => pickArea());
/**
 * Where the pointer is on the display being recorded, from 0 to 1 across it, for Studio's auto
 * zoom. A window moves about, so its recordings get none.
 */
handle("desktop:cursor", () => {
  if (!recordedDisplay || pending.sourceId?.startsWith("window:")) return null;
  const point = screen.getCursorScreenPoint();
  const { x, y, width, height } = recordedDisplay.bounds;
  return { x: (point.x - x) / width, y: (point.y - y) / height };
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
      // Saved: Studio opens with the new video, so the launcher and bubble step aside.
      hideCamera();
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
  windows.controls?.webContents.send("desktop:state", state);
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

on("desktop:interactive", (event, interactive) => {
  BrowserWindow.fromWebContents(event.sender)?.setIgnoreMouseEvents(!interactive, {
    forward: true,
  });
});

// Signing in and connecting Google happen in the normal browser, where Google allows it.
on("desktop:browser", (_event, url) => {
  if (typeof url === "string" && isOurs(url)) void shell.openExternal(url);
});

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
  app.on("second-instance", showLauncher);
  app.on("before-quit", () => {
    quitting = true;
  });
  // The app lives in the tray, so closing every window doesn't quit it.
  app.on("window-all-closed", () => {});

  app.whenReady().then(() => {
    app.setAppUserModelId("app.dailies.desktop");
    allowMediaFromOurPages(session.fromPartition(PARTITION));
    makeTray();
    showLauncher();
  });
}
