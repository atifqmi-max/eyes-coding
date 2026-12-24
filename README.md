Hello

# ASCII Eyes — Coding at its Peak

A web version of the Python (OpenCV + Pygame) ASCII eyes effect:
a video is sampled frame by frame and rebuilt live from thousands of
ASCII characters that scatter, then spring into place to form blinking,
moving eyes on a black background.

Built with plain **HTML, CSS and JavaScript** — no library, no build step.
It runs on any static web hosting (GitHub Pages, Cloudflare Pages, Netlify, …).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Black stage, yellow title, glass controls, mobile layout |
| `script.js` | ASCII particle engine |
| `video.mp4` | **You upload this** — the close-up eyes video (see below) |

## Add your video

1. Take a close-up video of eyes blinking / looking around
   (the tighter the crop on the eyes, the better it looks).
2. Rename it to exactly **`video.mp4`**.
3. Upload it into this repository, in the same folder as `index.html`.
4. Refresh the page — the video now plays automatically as ASCII.

Until `video.mp4` is uploaded, the page shows built-in demo eyes,
so it is never blank.

## Run it

- **GitHub Pages:** repository **Settings → Pages → Branch: `main` / (root) → Save**.
  The site appears at `https://atifqmi-max.github.io/eyes-coding/`
- **Any other hosting:** upload `index.html`, `style.css`, `script.js`
  and `video.mp4` together, keeping them in the same folder.
- **Locally:** open `index.html`, or serve the folder
  (for example `python -m http.server`) so `video.mp4` can load.

## Extras on the page

- **Upload Video** button and drag-and-drop: preview any video instantly.
- **Replay Scatter:** characters explode and rebuild the eyes again.
- **Pause / Fullscreen** buttons.
- Move the mouse or a finger through the eyes to scatter the code.
