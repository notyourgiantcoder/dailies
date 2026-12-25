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

**One link that's ready when you stop, and still editable after you've sent it.** Move your face,
change the background or cut a word, and the same link updates. Nothing to export.

<img src=".github/assets/home.jpg" alt="Blimp's home page: Record now, fix it later." width="100%">

## Download

<p>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-Setup.exe"><img src="https://img.shields.io/badge/Windows-Download-a9e43f?style=for-the-badge&logo=windows11&logoColor=15161a&labelColor=ffffff" alt="Download for Windows" height="36"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-arm64.dmg"><img src="https://img.shields.io/badge/Mac%20(Apple%20silicon)-Download-a9e43f?style=for-the-badge&logo=apple&logoColor=15161a&labelColor=ffffff" alt="Download for Mac with Apple silicon" height="36"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-mac-x64.dmg"><img src="https://img.shields.io/badge/Mac%20(Intel)-Download-a9e43f?style=for-the-badge&logo=apple&logoColor=15161a&labelColor=ffffff" alt="Download for Mac with Intel" height="36"></a>
  <a href="https://github.com/notyourgiantcoder/dailies/releases/latest/download/Blimp-linux.AppImage"><img src="https://img.shields.io/badge/Linux-Download-a9e43f?style=for-the-badge&logo=linux&logoColor=15161a&labelColor=ffffff" alt="Download for Linux" height="36"></a>
</p>

Open it, sign in and press **Start recording**. Free videos run up to 5 minutes and are kept for 7
days. Connect your own storage to keep them.

The app isn't signed yet, so your computer asks you to confirm it the first time. No install? Use
[the browser recorder](https://getblimp.vercel.app/record).

### Let your coding agent set it up

Paste this into Claude Code, Cursor or Codex.

<details>
<summary><b>Show the prompt</b></summary>

```text
Install and open Blimp, a free screen recorder, on this computer. Don't clone the repo or install Node: just download the ready-made app. Share links run through https://getblimp.vercel.app, so they work for anyone. When it opens, I sign in with my browser. Free videos run up to 5 minutes and are kept for 7 days. To keep them longer I can connect an S3-compatible bucket (Amazon S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO): if I ask, help me make one and a key that can only reach it.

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
5. Tell me in a few lines how to use it: pick Display, Window, Area or Camera; pick Instant (stop and the link is copied), Studio (an editor opens to polish it) or Screenshot (snap a still and mark it up); use the bar at the bottom for Effects (blur or replace my room, filters), Notes (a teleprompter that rolls my script and, on Windows, stays out of the video) and Public or Private (who can open the link); press Start recording, and the controls sit in a small tab on the edge of the screen (bring the pointer near to open it, drag it to move it; Settings can switch it to a top notch or a bottom bar). On macOS, say I'll be asked to allow Screen Recording, Camera and Microphone in System Settings, and may need to restart Blimp after allowing Screen Recording.
6. Offer to connect yourself so you can edit my videos when I ask. I make a key at https://getblimp.vercel.app/settings/agents and run the command it shows me. Don't ask me to paste the key into this chat.

If a download fails because no release exists yet, stop and tell me, rather than building from source.
```

</details>

## The desktop app

<img src=".github/assets/desktop-app.jpg" alt="The launcher, and the edge tab closed, open, and dragged as an airship" width="100%">

Pick a display, a window, an area or just your camera. Then pick a mode:

| Mode           | What happens                          |
| -------------- | ------------------------------------- |
| **Instant**    | Stop, and the link is already copied. |
| **Studio**     | Stop, and the editor opens.           |
| **Screenshot** | Snap a still, then mark it up.        |

Before you press record, the bar at the bottom of the launcher has:

- **Effects:** blur or replace your room, add a filter, or touch up. You see it live.
- **Notes:** a see-through teleprompter near your camera. Paste your script and it rolls by itself.
- **Public or Private:** who can open the link.

While you record, the controls sit on the edge of the screen and stay out of the video. **Focus**
blurs everything but the window you're talking about.

## Edit

<img src=".github/assets/edit.jpg" alt="Studio, with the script beside the video and the timeline below" width="100%">

- **By script:** delete a word and it's cut from the video.
- **On a timeline:** split, trim, speed up, zoom, and change the layout.
- **Following your cursor:** Studio takes zoom in where it stops and glide along with it.
- **On your camera:** blur, a new room, filters and touch-up, for the whole video or one part of it.
- **In one click:** remove pauses and filler words.
- **Make it yours:** backgrounds, subtitles, arrows, text and blur.

## Ask AI, or your own agent

<img src=".github/assets/ai.jpg" alt="Ask AI has cut the ums, and an agent connected over MCP has changed the layout and background" width="100%">

- **Ask AI:** say "cut the ums and add subtitles". You see what changed and can undo it.
- **Your own agent:** Blimp is an MCP server, so Claude Code and Cursor can edit your videos. Make a
  key in **Settings → AI agents**.
- **Notes:** a title, summary, chapters and transcript, written for you.

## Share

<img src=".github/assets/share.jpg" alt="The page a viewer sees: the video, chapters, a comment and reactions" width="100%">

- **No account needed** to watch, comment or react on a public link.
- **Private links** open only for you, your team and people you invite.
- **Live:** new comments and invites show up in seconds, with no reload.
- **Teams** get a shared library.
- **Export** an MP4 or GIF when you need a file.
- **Your storage:** an S3-compatible bucket, or Google Drive on a copy you host.

## How it works

<img src=".github/assets/architecture.png" alt="Architecture. The desktop app, browser and viewer all open Blimp's pages, which hold the recorder, player and Studio. Video uploads straight to storage and plays straight from it. Edits, comments, speech and AI requests go to the Blimp server, a Next.js app on Vercel with an API, AI and an MCP server that outside agents connect to. The server uses Redis for records, Groq for AI and Clerk for sign-in." width="100%">

1. **Record.** The screen and camera are saved as separate files, uploaded in parts as you talk. A
   backup stays on your computer until they're safe.
2. **Edit.** An edit is a short list of settings. The recording is never changed.
3. **Watch.** The player draws the edit over the original files, live. That's why a sent link can
   still change.
4. **Ask.** Ask AI and outside agents use the same edit actions, so both can do the same things.

| Folder                      | Job                                                 |
| --------------------------- | --------------------------------------------------- |
| `desktop`                   | The Electron app: tray, windows and screen picking  |
| `src/recorder`              | Capture, upload, backup and crash rescue            |
| `src/render`                | Draws every frame, for playing, editing and exports |
| `src/components`            | The pages: player, Studio, library and launcher     |
| `src/server`, `src/app/api` | Rules, sign-in, storage, AI and MCP                 |
| `src/lib`                   | Shared types and maths                              |

## Run your own

### On your computer

```bash
npm install
npm run dev        # the site, at http://localhost:3000
npm run desktop    # the desktop app, pointed at it
```

No keys needed. Everything is kept in a local `.data` folder. Use Chrome or Edge.

### On Vercel

1. Import the repo into Vercel.
2. Under **Storage**, add **Upstash for Redis** (the free plan is enough).
3. Add these variables (also in [`.env.example`](.env.example)) and redeploy.

| Variable                                                                                               | What it's for                                 |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`                                                | Sign-in, with [Clerk](https://clerk.com)      |
| `BLIMP_SECRET_KEY`                                                                                     | Any long random string. Protects storage keys |
| `GROQ_API_KEY`                                                                                         | Optional. AI, on Groq's free plan             |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                                             | Optional. Google Drive                        |
| `BLIMP_FREE_ENDPOINT`, `BLIMP_FREE_BUCKET`, `BLIMP_FREE_ACCESS_KEY_ID`, `BLIMP_FREE_SECRET_ACCESS_KEY` | Optional. A bucket for free videos            |

### Releasing the desktop app

Push a tag, and GitHub builds and publishes it for Windows, macOS and Linux.

```bash
npm --prefix desktop version 0.2.0 --no-git-tag-version   # the version must match the tag
git commit -am "Desktop 0.2.0" && git tag v0.2.0 && git push --follow-tags
```

## Tests

```bash
npm test            # time, layout, sound and upload maths
npm run test:e2e    # the whole flow in real Chrome, against a running app
```

## Known limits

- Zoom that follows the cursor needs a desktop recording. Single windows need app 0.1.7 or later.
- Blur and camera backgrounds on a shared video are drawn by the player. The original file keeps what
  was filmed, so export the video if something must stay private.
- The teleprompter stays out of the video on Windows. Linux can't hide it, and newer versions of macOS
  may not either.
- Recordings stop at 10 minutes, or 5 on free storage.
- Google Drive isn't switched on at getblimp.vercel.app yet.
- The Focus shortcut (**Win + Shift + click**) is Windows only.
- The desktop app isn't signed yet.

## License

[MIT](LICENSE) for the code. The people and landscapes in the demos are stock from
[Mixkit](https://mixkit.co), under its own license.

## Credits

Built in two days as a rebuild of Loom by [@notyourgiantcoder](https://github.com/notyourgiantcoder).
[Cap](https://github.com/CapSoftware/Cap), Loom and Tella were studied, but none of their code or
artwork is used.
