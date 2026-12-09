# HTML Video & Reels Studio

Standalone browser-based tools for turning HTML, images, and video into social
media content. These are separate from the Premiere Pro CEP panels.

![HTML Video & Reels Studio interface](./assets/html-video-studio.png)

## Included tools

- [HTML to Video](./html-to-video/index.html) - paste or load HTML, preview it,
  and capture it as a video.
- [Instagram Reels Explainer](./instagram-reels-explainer/index.html) -
  create and preview explainer-style Reels and motion graphics.
- [VideoGraph Studio PRO](./videograph-studio/index.html) - arrange photos and
  video clips on a timeline, then export a video.
- [VideoGraph Studio Premiere panel](./premiere-panel/README.md) - install the
  VideoGraph editor inside Premiere Pro and export either an editable sequence
  or a rendered video clip to the Premiere timeline.
- [Original HTML-to-video ZIP](./convert-html-to-video.zip) - the supplied
  archive is included alongside its extracted `index.html`.

## Run locally

Use a current version of Chrome or Edge. From the repository root, start a
local server:

```powershell
python -m http.server 8000
```

Then open one of these pages:

- `http://localhost:8000/html-to-video/`
- `http://localhost:8000/instagram-reels-explainer/`
- `http://localhost:8000/videograph-studio/`

## Network and API-key notes

- The Reels explainer loads Tailwind CSS and fonts from public CDNs.
- Its optional text-to-speech feature sends the entered text to ElevenLabs.
  The page stores the user-provided ElevenLabs key in browser `localStorage`;
  do not enter a key on a shared computer, and clear the browser's local data
  when finished.
- The supplied VideoGraph Studio HTML includes a Cloudflare browser challenge
  and analytics snippet at the end of the file.
- No API keys have been added to this repository.

See the [MIT license](./LICENSE).
