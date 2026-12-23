# Dailies

Record your screen, share the link, and restyle the video afterwards.

Most recorders make you choose: a quick link to a raw video, or a polished video after an export.
Dailies does both on one link. The screen and camera are saved as separate files, and edits are saved
as a small list of settings that the player applies live. Nothing is ever re-encoded, so moving
your face or changing the backdrop updates a link you've already sent.

The name comes from film crews, who review the day's raw footage together each evening.

## Run it

```bash
npm install
npm run dev
```

That's all. With no keys set, videos and data go to a local `.data` folder. Use Chrome or Edge for
the full experience.

## What it does

- **Record** the screen, camera and microphone, together or separately, with pause and a mic meter
- **Pick your controls:** a notch at the top of the screen, or a classic bar at the bottom. Macs start
  with the notch and everything else with the bar, and both work everywhere
- **Share early:** the link exists before the first frame, and the video uploads while you record
- **Restyle in Studio:** backdrops, layouts, camera position, shape and size, zooms, and trim
- **Recover:** if the tab crashes, the recording is offered back when you return
- **Comment** at a moment in the video, no account needed

## How it works

```
screen ─ MediaRecorder ─┬─ 5 MB parts ─ signed URL ─ storage ─┐
                        └─ IndexedDB backup                   ├─ two synced <video>s + edit settings
camera ─ MediaRecorder ─┬─ 5 MB parts ─ signed URL ─ storage ─┘
                        └─ IndexedDB backup
```

| Folder                  | Job                                                          |
| ----------------------- | ------------------------------------------------------------ |
| `src/recorder`          | Capture, recording, live upload, backup and rescue. No UI.   |
| `src/components/player` | Plays two files as one video and draws the edits             |
| `src/components/studio` | Changes the edits                                            |
| `src/server`            | Rules, plus swappable storage and data (Vercel Blob or disk) |
| `src/lib`               | Types and pure maths shared by all of the above              |

### Decisions worth explaining

- **Separate files instead of one merged video.** Merging on a canvas is the usual approach, but it
  fixes the camera in place forever, and browsers slow canvases down in background tabs.
- **The screen's clock leads.** The camera is nudged up to 8% faster or slower to match it, and only
  jumps when it is far out. See `playback.ts`.
- **Uploads can be replayed.** The same recording always splits into the same parts, so a rescue
  simply uploads over the top of the interrupted attempt. See `part-buffer.ts` and `rescue.ts`.
- **MP4 first, WebM as a fallback.** Safari can then play what Chrome recorded.
- **No accounts.** A random id in an HTTP-only cookie marks what's yours. Clearing cookies means
  losing the ability to edit, which is the price of recording within seconds of arriving.

## Deploy

1. Import the repo into Vercel.
2. Under **Storage**, create a **private** Blob store and connect it to the project.
3. Redeploy.

Blob holds the videos and a small JSON file for each recording, so there is nothing else to set up.
Uploads go straight from the browser to Blob, and videos play through signed links that expire.

Recordings stop at 10 minutes, and new ones are refused at 650 MB. That keeps the project inside
Vercel's free 1 GB, which locks for 30 days if it's passed. Change `MAX_DURATION_MS` and
`FULL_AT_BYTES` on a paid plan.

## Tests

```bash
npm test            # time, zoom and upload maths
npm run test:e2e    # the whole flow in real Chrome, against a running app
```

## Known limits

- Zooms are placed by hand. A website can't see clicks in other apps.
- Phones can record the camera only, because mobile browsers can't share the screen.
- There's no file export or captions yet.
- Recording is open to anyone who visits. Add rate limiting before sharing it widely.

## Credits

[Cap](https://github.com/CapSoftware/Cap) and Loom were studied for how screen recorders are
structured. No code from either is used here.
