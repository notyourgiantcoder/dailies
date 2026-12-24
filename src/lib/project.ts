/** Where Blimp lives in public: the code, the desktop downloads and the hosted site. */
export const REPO_URL = "https://github.com/notyourgiantcoder/dailies";
export const SITE_URL = "https://getblimp.vercel.app";

const latest = `${REPO_URL}/releases/latest/download`;

/** File names stay the same in every release, so these links always fetch the newest one. */
export const DOWNLOADS = {
  windows: `${latest}/Blimp-Setup.exe`,
  macArm: `${latest}/Blimp-mac-arm64.dmg`,
  macIntel: `${latest}/Blimp-mac-x64.dmg`,
  linux: `${latest}/Blimp-linux.AppImage`,
};

/**
 * Pasted into a coding agent (Claude Code, Cursor, Codex…) to install and open the desktop app
 * with no setup. Videos go to the hosted site, so links work for anyone. The README repeats it
 * word for word, and a test keeps the two the same.
 */
export const AGENT_PROMPT = `Install and open Blimp, a free screen recorder, on this computer. Don't clone the repo or install Node: just download the ready-made app. Share links run through ${SITE_URL}, so they work for anyone. When it opens, I sign in with my browser and choose where my videos are kept: my Google Drive, or an S3-compatible bucket (Amazon S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO). If I want a bucket, help me make one and a key that can only reach it.

1. Work out my operating system and processor (Windows, macOS on Apple silicon or Intel, or Linux).
2. Download the matching file from the latest release of ${REPO_URL}:
   - Windows: ${DOWNLOADS.windows}
   - macOS, Apple silicon: ${DOWNLOADS.macArm}
   - macOS, Intel: ${DOWNLOADS.macIntel}
   - Linux: ${DOWNLOADS.linux}
3. Install it:
   - Windows (PowerShell): run Unblock-File on the download, then Start-Process it with the argument /S and -Wait. It installs for me only, into %LOCALAPPDATA%\\Programs\\Blimp, with no admin rights. Then start %LOCALAPPDATA%\\Programs\\Blimp\\Blimp.exe.
   - macOS: mount the .dmg with hdiutil, copy Blimp.app to /Applications (or ~/Applications if that fails), then detach it. The app isn't signed by Apple, so run xattr -cr on the copied app, then codesign --force --deep --sign - on it, then open it with open -a.
   - Linux: move the AppImage to ~/Applications, make it executable, and start it in the background.
4. Check it started: a Blimp process is running, and its small launcher window is in the corner of my screen (it also lives in the tray or menu bar).
5. Tell me in a few lines how to use it: pick Display, Window, Area or Camera; pick Instant (stop and the link is copied), Studio (an editor opens to polish it) or Screenshot (snap a still and mark it up); press Start recording, and the controls sit in a small tab on the edge of the screen (bring the pointer near to open it, drag it to move it; Settings can switch it to a top notch or a bottom bar). On macOS, say I'll be asked to allow Screen Recording, Camera and Microphone in System Settings, and may need to restart Blimp after allowing Screen Recording.

If a download fails because no release exists yet, stop and tell me, rather than building from source.`;
