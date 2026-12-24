<div align="center">

<a href="https://getblimp.vercel.app"><img src=".github/assets/banner.jpg" alt="Blimp. Record now, fix it later." width="100%"></a>

<h3>The open-source screen recorder that lets you fix the video after you've sent the link.</h3>

<p>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest"><img src="https://img.shields.io/github/v/release/notyourgiantcoder/dailies?label=release&color=a9e43f&labelColor=15161a" alt="Latest release"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases"><img src="https://img.shields.io/github/downloads/notyourgiantcoder/dailies/total?label=downloads&color=a9e43f&labelColor=15161a" alt="Downloads"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/actions/workflows/desktop.yml"><img src="https://img.shields.io/github/actions/workflow/status/notyourgiantcoder/dailies/desktop.yml?label=desktop%20build&labelColor=15161a" alt="Desktop build"></a>
  <img src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-15161a?logo=electron&logoColor=a9e43f" alt="Windows, macOS and Linux">
</p>

<p>
  <a href="https://getblimp.vercel.app"><b>Website</b></a> ·
  <a href="#download"><b>Download</b></a> ·
  <a href="#let-your-coding-agent-set-it-up"><b>Set up with an agent</b></a> ·
  <a href="#run-your-own"><b>Run your own</b></a> ·
  <a href="https://github.com/notyourgiantcoder/dailies/issues/new/choose"><b>Report a problem</b></a>
</p>

</div>

<br>

Most recorders make you choose: a quick link to a raw video, or a polished video after an export.
**Blimp does both on one link.** The screen and the camera are saved as separate files, and your
edits are saved as a short list of settings that the player draws live. Nothing is exported for
the link, so moving your face, changing the background or zooming in updates a link you've already
sent.

The name comes from film sets, where a blimp is the quiet case around a camera.

<img src=".github/assets/home.jpg" alt="Blimp's home page: Record now, fix it later." width="100%">

## Download

<p>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-Setup.exe"><img src="https://img.shields.io/badge/Windows-Download-a9e43f?style=for-the-badge&logo=windows11&logoColor=15161a&labelColor=ffffff" alt="Download for Windows" height="36"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-arm64.dmg"><img src="https://img.shields.io/badge/Mac%20(Apple%20silicon)-Download-a9e43f?style=for-the-badge&logo=apple&logoColor=15161a&labelColor=ffffff" alt="Download for Mac with Apple silicon" height="36"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-x64.dmg"><img src="https://img.shields.io/badge/Mac%20(Intel)-Download-a9e43f?style=for-the-badge&logo=apple&logoColor=15161a&labelColor=ffffff" alt="Download for Mac with Intel" height="36"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-linux.AppImage"><img src="https://img.shields.io/badge/Linux-Download-a9e43f?style=for-the-badge&logo=linux&logoColor=15161a&labelColor=ffffff" alt="Download for Linux" height="36"></a>
</p>

Open it, sign in and press **Start recording**. You can record straight away: free videos (up to 5
minutes each) and screenshots are kept for 7 days. Connect your Google Drive or a storage bucket
to keep them, and the free ones move there by themselves.

The app isn't signed yet, so Windows and macOS ask you to confirm it the first time. You can also
record in the browser at [getblimp.vercel.app/record](https://getblimp.vercel.app/record), though
the desktop app does more.

### Let your coding agent set it up

Paste this into Claude Code, Cursor, Codex or any agent that can run commands. It downloads the
right version, installs it and opens it.

<details>
<summary><b>Show the prompt</b></summary>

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
5. Tell me in a few lines how to use it: pick Display, Window, Area or Camera; pick Instant (stop and the link is copied), Studio (an editor opens to polish it) or Screenshot (snap a still and mark it up); press Start recording, and the controls sit in a small tab on the edge of the screen (bring the pointer near to open it, drag it to move it; Settings can switch it to a top notch or a bottom bar). On macOS, say I'll be asked to allow Screen Recording, Camera and Microphone in System Settings, and may need to restart Blimp after allowing Screen Recording.

If a download fails because no release exists yet, stop and tell me, rather than building from source.
```

</details>

## The desktop app

<img src=".github/assets/desktop-app.jpg" alt="The launcher, and the edge tab closed, open, and dragged as an airship" width="100%">

A small launcher lives in the corner of your screen and in the tray. Pick what to record (a
display, one window, an area you drag out, or just your camera) and how:

| Mode           | What happens                                                                |
| -------------- | --------------------------------------------------------------------------- |
| **Instant**    | Stop, and the link is already on your clipboard.                            |
| **Studio**     | Stop, and the editor opens so you can polish it, before or after you share. |
| **Screenshot** | Snap a screen, a window or an area, then mark it up.                        |

While you record, the controls sit in a small tab on the edge of the screen and stay out of the
video. Bring the pointer near and it pinches off into a column of buttons: pause, stop, start
again, delete, copy the link and Focus. Drag it anywhere and it flies as Blimp's airship. Settings
can swap it for a notch at the top of the screen or a bar at the bottom.

**Focus** blurs everything but the window you're talking about, in the video too. Turn it on from
the tab, or on Windows hold **Win + Shift** and click any window.

## Everything else

<img src=".github/assets/instant-link.jpg" alt="Stop talking. The link's already there." width="100%">

- **The link exists before you say a word.** The video uploads while you record, so it's ready to
  watch the moment you stop. If the app crashes, the recording is offered back when you return.
- **Restyle in Studio:** wallpapers, colours, gradients or your own picture, plus padding, corners,
  shadow, window frames, crop and six shapes from wide to vertical. Save a look and reuse it.
- **Edit on a timeline:** split, cut and speed up; zoom in by hand, or let auto zoom find the places
  your pointer rested; layouts that bring your face forward for a moment; arrows, shapes, text,
  highlights, blur and pixelate. Everything can be undone.
- **Edit by script:** every word is written out. Delete a sentence and it's cut from the video. Tap a
  word to correct it or add your own text, and the subtitles follow.
  Pauses, dead air and filler words go in one click.
- **AI notes:** a better title, a summary, chapters, a clickable transcript, and subtitles in four
  styles, made after each recording.
- **Ask AI:** say "cut the ums and make it vertical" and it's done, with a list of what changed and
  an undo.
- **Your own AI agent:** Blimp is an MCP server, so Claude Code, Cursor and others can find and edit
  your videos. Make a key in **Settings → AI agents**.
- **Screenshots:** arrows, lines, boxes, circles, pen, highlighter, text, numbered steps, blur,
  pixelate and spotlight, with the same backgrounds as videos. People you share with only get the
  flattened picture, so blurred parts can't be recovered.
- **Share anywhere:** links unfold with a picture of the video in Slack and other chat apps, there's
  an embed for docs, and viewers can comment at a moment or react without an account.
- **Teams:** a shared library that everyone in the team can open and edit, joined with an invite
  link.
- **Export** an MP4 or GIF, made on your own computer, when you need the file.
- **Your videos, your storage:** your own Google Drive or S3-compatible bucket (Amazon S3,
  Cloudflare R2, Backblaze B2, Wasabi, MinIO). They upload straight from your computer.

<img src=".github/assets/features.jpg" alt="The rest of the kit" width="100%">

## Run your own

### On your computer

```bash
npm install
npm run dev        # the site, at http://localhost:3000
npm run desktop    # the desktop app, pointed at it
```

That's all. With no keys set, sign-in uses temporary Clerk keys and everything is kept in a local
`.data` folder. In the browser, use Chrome or Edge for the full experience.

`npm run desktop:win` builds `desktop/dist/win-unpacked/Blimp.exe`. A built app loads the hosted
site, so deploy first, or start it with `--url=http://localhost:3000` (or set `DAILIES_URL`).

### On Vercel

1. Import the repo into Vercel.
2. Under **Storage**, add **Upstash for Redis** (the free plan is plenty) and connect it. It keeps
   Blimp's records: videos, owners, comments, accounts and teams.
3. Add the environment variables below (they're also in [`.env.example`](.env.example)), then
   redeploy.

| Variable                                                                                               | What it's for                                                                                             |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`                                                | Signing in, through [Clerk](https://clerk.com).                                                           |
| `BLIMP_SECRET_KEY`                                                                                     | Any long random string. Seals people's storage keys and tokens.                                           |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                                             | Optional. Lets people pick Google Drive.                                                                  |
| `GROQ_API_KEY`                                                                                         | Optional. Turns on AI notes and Ask AI, on Groq's free plan.                                              |
| `AI_GATEWAY_API_KEY`                                                                                   | Optional. AI notes through Vercel AI Gateway, when there's no Groq key.                                   |
| `BLIMP_FREE_ENDPOINT`, `BLIMP_FREE_BUCKET`, `BLIMP_FREE_ACCESS_KEY_ID`, `BLIMP_FREE_SECRET_ACCESS_KEY` | Optional. A bucket of Blimp's own (Backblaze B2 works well) for free videos and screenshots, kept 7 days. |

Without a free bucket, or with `BLIMP_FREE_VIDEOS=off`, people connect storage before their first
recording. A **private** Vercel Blob store also works as the free space, but its free plan allows
10,000 operations a month and pauses the store once they run out, which is why records live in
Redis.

### Releasing the desktop app

Push a tag and GitHub builds the app for Windows, macOS and Linux and publishes it as a release:

```bash
npm --prefix desktop version 0.2.0 --no-git-tag-version   # the version must match the tag
git commit -am "Desktop 0.2.0" && git tag v0.2.0 && git push --follow-tags
```

The files keep the same names in every release, so the download links above always fetch the
newest.

## How it works

```
screen ─ MediaRecorder ─┬─ 5 MB parts ─ signed URL ─ your storage ─┐
                        └─ IndexedDB backup                        ├─ two synced <video>s + edits = one canvas
camera ─ MediaRecorder ─┬─ 5 MB parts ─ signed URL ─ your storage ─┘
                        └─ IndexedDB backup
```

| Folder                   | Job                                                           |
| ------------------------ | ------------------------------------------------------------- |
| `src/recorder`           | Capture, recording, live upload, backup and rescue. No UI.    |
| `src/render`             | Draws any moment onto a canvas, and makes MP4, GIF and PNG    |
| `src/components/player`  | Plays two files as one video, skipping cuts                   |
| `src/components/editor`  | Changes the edits, for videos and screenshots alike           |
| `src/components/desktop` | The desktop app's windows, served by the site                 |
| `src/server`             | Rules, plus swappable storage (Drive, buckets, Blob) and data |
| `src/lib`                | Types and pure maths shared by all of the above               |
| `desktop`                | The Electron shell: tray, floating windows, screen picking    |

<details>
<summary><b>Decisions worth explaining</b></summary>

- **Separate files instead of one merged video.** Merging on a canvas is the usual approach, but it
  fixes the camera in place forever, and browsers slow canvases down in background tabs.
- **One renderer for everything.** `render/scene.ts` draws the player, both editors, screenshots
  and exports. What you see while editing is what people get, because it is the same code.
- **Edits are pinned to the original video.** Zooms and marks are saved against the original's
  time and picture, so cutting, cropping or zooming never knocks them off what they point at.
- **A screenshot is a recording of one still.** It reuses the same links, storage, editor and
  rules.
- **The screen's clock leads.** The camera is nudged up to 8% faster or slower to match it, and
  only jumps when it is far out. See `playback.ts`.
- **Uploads can be replayed.** The same recording always splits into the same parts, so a rescue
  simply uploads over the top of the interrupted attempt. See `part-buffer.ts` and `rescue.ts`.
- **MP4 first, WebM as a fallback.** Safari can then play what Chrome recorded.
- **A link's picture is dropped the moment you edit.** The browser then draws and uploads a new
  one. In between there is no picture, which is better than one showing what you just blurred.
- **Your storage holds the videos.** Blimp's own records are only titles, edits, comments and who
  owns what, so they fit in a small Redis.

</details>

## Tests

```bash
npm test            # time, layout, sound and upload maths
npm run test:e2e    # the whole flow in real Chrome, against a running app
```

## Known limits

- Auto zoom needs a display or area recorded in the desktop app. For a single
  window or a browser recording, add zooms by hand or ask AI. There are no cursor effects yet.
- Blur on a shared video covers it in the player, but the original file is still behind the link.
  Export the video when something must stay private. Screenshots don't have this problem.
- Google Drive isn't switched on at getblimp.vercel.app yet, so connect a storage bucket there. On
  your own copy, it works once you add the two Google keys above.
- A recording saved to Google Drive can't be rescued after a crash mid-upload, as bucket ones can.
- The Focus shortcut is Windows only for now. On macOS it would need an extra permission.
- The desktop app isn't signed, so Windows SmartScreen and macOS Gatekeeper ask before it opens.

## License

The code is under the [MIT license](LICENSE). The stock people and landscapes in the demos come from
[Mixkit](https://mixkit.co) and keep their own license.

## Credits

[Cap](https://github.com/CapSoftware/Cap), Loom and Tella were studied for how screen recorders are
built and what they offer. No code or artwork from them is used here. Built in two days as a
rebuild of Loom by [@notyourgiantcoder](https://github.com/notyourgiantcoder).

<img src=".github/assets/footer.jpg" alt="" width="100%">
