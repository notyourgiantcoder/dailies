# Blimp

Record your screen or take a screenshot, share the link, and restyle it afterwards.

Most recorders make you choose: a quick link to a raw video, or a polished video after an export.
Blimp does both on one link. The screen and camera are saved as separate files, and edits are saved
as a small list of settings that the player draws live. The link never needs an export, so moving
your face or changing the background updates a link you've already sent.

The name comes from film sets, where a blimp is the quiet case around a camera.

## Get Blimp

Recording happens in the desktop app, which records any app. Links and editing live at
https://getblimp.vercel.app. Download it for
[Windows](https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-Setup.exe) ·
[Mac, Apple silicon](https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-arm64.dmg) ·
[Mac, Intel](https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-x64.dmg) ·
[Linux](https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-linux.AppImage).
It isn't signed yet, so your computer asks you to confirm it the first time.

### Let your coding agent set it up

Paste this into Claude Code, Cursor, Codex or any agent that can run commands. It downloads the
right version, installs it and opens it. Then you sign in and choose your Google Drive or a
bucket for the videos. Links run through the hosted site, so they work for anyone.

```text
Install and open Blimp, a free screen recorder, on this computer. Don't clone the repo or install Node: just download the ready-made app. Share links run through https://getblimp.vercel.app, so they work for anyone. When it opens, I sign in with my browser and choose where my videos are kept: my Google Drive, or an S3-compatible bucket (Amazon S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO). If I want a bucket, help me make one and a key that can only reach it.

1. Work out my operating system and processor (Windows, macOS on Apple silicon or Intel, or Linux).
2. Download the matching file from the latest release of https://github.com/notyourgiantcoder/dailies:
   - Windows: https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-Setup.exe
   - macOS, Apple silicon: https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-arm64.dmg
   - macOS, Intel: https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-x64.dmg
   - Linux: https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-linux.AppImage
3. Install it:
   - Windows (PowerShell): run Unblock-File on the download, then Start-Process it with the argument /S and -Wait. It installs for me only, into %LOCALAPPDATA%\Programs\Blimp, with no admin rights. Then start %LOCALAPPDATA%\Programs\Blimp\Blimp.exe.
   - macOS: mount the .dmg with hdiutil, copy Blimp.app to /Applications (or ~/Applications if that fails), then detach it. The app isn't signed by Apple, so run xattr -cr on the copied app, then codesign --force --deep --sign - on it, then open it with open -a.
   - Linux: move the AppImage to ~/Applications, make it executable, and start it in the background.
4. Check it started: a Blimp process is running, and its small launcher window is in the corner of my screen (it also lives in the tray or menu bar).
5. Tell me in a few lines how to use it: pick Display, Window, Area or Camera; pick Instant (stop and the link is copied), Studio (an editor opens to polish it) or Screenshot (snap a still and mark it up); press Start recording, and the controls sit in a small tab on the edge of the screen (hover it to open it, drag it to move it; Settings can switch it to a top notch or a bottom bar). On macOS, say I'll be asked to allow Screen Recording, Camera and Microphone in System Settings, and may need to restart Blimp after allowing Screen Recording.

If a download fails because no release exists yet, stop and tell me, rather than building from source.
```

## Run it

```bash
npm install
npm run dev
```

That's all. With no keys set, videos and data go to a local `.data` folder. Use Chrome or Edge for
the full experience.

### The desktop app

The web recorder lives in a tab. The desktop app records any app, the way a native recorder does:
a small launcher in the tray, and controls and a camera bubble that float above every window and
are left out of the video.

```bash
npm run dev                 # the site, which the app's windows load
npm run desktop             # opens the app against http://localhost:3000
npm run desktop:win         # makes desktop/dist/win-unpacked/Blimp.exe
```

The built app loads the hosted site, so deploy first. To point it somewhere else, start it with
`--url=http://localhost:3000` or set `DAILIES_URL`.

### AI notes

After each recording, AI writes a title, a summary, chapters and a transcript you can click
through. On Vercel it works once [AI Gateway](https://vercel.com/docs/ai-gateway) is enabled for
the project. On your own computer, put an AI Gateway key in `.env.local` as `AI_GATEWAY_API_KEY`.
Without one, recording works as before and no notes are made.

## What it does

- **Record** the screen, camera and microphone, together or separately, with pause and a mic meter
- **Pick your controls:** a notch at the top of the screen, or a classic bar at the bottom. Macs start
  with the notch and everything else with the bar, and both work everywhere
- **Share early:** the link exists before the first frame, and the video uploads while you record
- **Restyle in Studio:** wallpapers, colours, gradients or your own picture, plus padding, corners,
  shadow, border, window frames, crop and six shapes from wide to vertical
- **Edit on a timeline:** split, cut and speed up clips; zooms; scenes that change the layout for a
  moment; arrows, shapes, text, highlights, blur and pixelate. Everything can be undone
- **Take screenshots** of a screen, a window or an area from the desktop app, then mark them up:
  arrows, lines, boxes, circles, pen, highlighter, text, numbered steps, blur, pixelate and
  spotlight, with the same crop and backgrounds as videos
- **Export** an MP4 or GIF, made on your own computer, when you need the file
- **Save looks** and reuse them on the next video
- **Recover:** if the tab crashes, the recording is offered back when you return
- **Comment** at a moment in the video, no account needed
- **Record from the desktop:** a display, one window, an area you drag out, or just the camera, with
  system sound on Windows. The notch or the bar floats above every app and stays out of the video
- **AI notes:** a better title, a summary, chapters and a clickable transcript, made after each take
- **Send a link that looks like something:** chat apps show a picture of the video, with your edits

## How it works

```
screen ─ MediaRecorder ─┬─ 5 MB parts ─ signed URL ─ storage ─┐
                        └─ IndexedDB backup                   ├─ two synced <video>s + edit = one canvas
camera ─ MediaRecorder ─┬─ 5 MB parts ─ signed URL ─ storage ─┘
                        └─ IndexedDB backup
```

| Folder                   | Job                                                          |
| ------------------------ | ------------------------------------------------------------ |
| `src/recorder`           | Capture, recording, live upload, backup and rescue. No UI.   |
| `src/render`             | Draws any moment onto a canvas, and makes MP4, GIF and PNG   |
| `src/components/player`  | Plays two files as one video, skipping cuts                  |
| `src/components/editor`  | Changes the edits, for videos and screenshots alike          |
| `src/server`             | Rules, plus swappable storage and data (Vercel Blob or disk) |
| `src/lib`                | Types and pure maths shared by all of the above              |
| `src/components/desktop` | The desktop app's windows, served by the site                |
| `desktop`                | The Electron shell: tray, floating windows, screen picking   |

### Decisions worth explaining

- **Separate files instead of one merged video.** Merging on a canvas is the usual approach, but it
  fixes the camera in place forever, and browsers slow canvases down in background tabs.
- **One renderer for everything.** `render/scene.ts` draws the player, both editors, screenshots and
  exports. What you see while editing is what people get, because it is the same code.
- **Edits are pinned to the original video.** Zooms and marks are saved against the original's time
  and picture, so cutting, cropping or zooming never knocks them off what they point at.
- **A screenshot is a recording of one still.** It reuses the same links, storage, editor and rules.
  People you share with only get the flattened picture, so blurred parts can't be recovered.
- **The screen's clock leads.** The camera is nudged up to 8% faster or slower to match it, and only
  jumps when it is far out. See `playback.ts`.
- **Uploads can be replayed.** The same recording always splits into the same parts, so a rescue
  simply uploads over the top of the interrupted attempt. See `part-buffer.ts` and `rescue.ts`.
- **MP4 first, WebM as a fallback.** Safari can then play what Chrome recorded.
- **A link's picture is dropped the moment you edit.** The browser then draws and uploads a new one.
  In between there is no picture, which is better than one showing what you just blurred.
- **No accounts.** A random id in an HTTP-only cookie marks what's yours. Clearing cookies means
  losing the ability to edit, which is the price of recording within seconds of arriving.

## Deploy

1. Import the repo into Vercel.
2. Under **Storage**, add **Upstash for Redis** (the free plan is plenty) and connect it to the
   project. It keeps Blimp's records: videos, owners, comments, accounts and teams.
3. Add these environment variables:
   - Clerk's keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`), for signing in.
   - `BLIMP_SECRET_KEY`, any long random string. It seals people's storage keys and Drive tokens.
   - Optional: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, so people can pick Google Drive.
   - Optional: `AI_GATEWAY_API_KEY`, for titles, chapters and scripts.
4. Redeploy.

The videos themselves go to each person's own Google Drive or bucket, straight from their
computer. Optionally, give Blimp a space of its own for free videos and app screenshots, made
before someone connects storage and kept for 7 days: an S3-compatible bucket such as Backblaze B2
(`BLIMP_FREE_ENDPOINT`, `BLIMP_FREE_BUCKET`, `BLIMP_FREE_ACCESS_KEY_ID`,
`BLIMP_FREE_SECRET_ACCESS_KEY`), or else a **private** Blob store. Without either, or with
`BLIMP_FREE_VIDEOS=off`, recording and screenshots ask for storage first. Blob's free plan allows
10,000 operations a month and pauses the store for 30 days once they run out, which is why the
records live in Redis.

## Release the desktop app

Push a tag and GitHub builds the app for Windows, macOS and Linux and publishes it as a release:

```bash
npm --prefix desktop version 0.2.0 --no-git-tag-version   # the version must match the tag
git commit -am "Desktop 0.2.0" && git tag v0.2.0 && git push --follow-tags
```

The files keep the same names in every release, so the download links above and the agent prompt
always fetch the newest. The app loads the hosted site, set in `desktop/main.mjs`.

## Tests

```bash
npm test            # time, layout, sound and upload maths
npm run test:e2e    # the whole flow in real Chrome, against a running app
```

## Known limits

- Zooms are placed by hand. A website can't see clicks in other apps.
- Blur on a shared video covers it in the player, but the original file is still behind the link.
  Export the video when something must stay private. Screenshots don't have this problem.
- There are no cursor effects or automatic zooms yet. Subtitles and editing by script need AI notes.
- Recording happens only in the desktop app, signed in, with storage connected. Videos go to each
  person's own Google Drive or bucket; Blimp's Blob store keeps only titles, edits and comments.
- A recording saved to Google Drive can't be rescued after a crash mid-upload, as bucket ones can.
- The desktop app isn't signed, so Windows SmartScreen and macOS Gatekeeper ask before it opens.

## Credits

[Cap](https://github.com/CapSoftware/Cap) and Loom were studied for how screen recorders are
structured, and Cap's feature list guided the editor. No code or artwork from either is used here.
