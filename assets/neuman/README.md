# Neuman videos

The recordings of Neuman at work on the home page and in the blog. The web
assets live in `public/neuman/`; `src/components/DemoVideo.astro` plays them.

## The home-page reels

The two reels under “Drive the programs you already use” and “Accelerate your
research” are staged demo reels, not screen captures of a live session. Both
are silent, 1920×1080 at 30 fps, hard-cut, with no captions or titles, and
end on a frame worth leaving behind the replay button.

| web asset (`public/neuman/`) | length | what happens |
| --- | --- | --- |
| `drive-programs.{webm,mp4}` + `drive-programs-poster.jpg` | 20.6 s | Neuman full screen, then split-screen as Blender opens and builds a roller bearing; hard cut to the full-screen bearing close-up as it turns; 3D Slicer loads and segments a public brain MRI, contrast and 3D surface; Neuman and LibreOffice Impress split-screen while the dark-themed deck builds live |
| `accelerate-research.{webm,mp4}` + `accelerate-research-poster.jpg` | 17.4 s | Neuman full screen, then split-screen as a browser opens beside it: Learn2Reg 2025 LUMIR leaderboard, the arXiv registration paper and the Springer proceedings load and scroll in step with Neuman's rows; hard cut to the full-screen research visual (MRI registration viewer, registration data, findings, citations) |

Each reel is delivered as `public/neuman/<name>.webm` (AV1), `<name>.mp4`
(H.264, faststart) and `<name>-poster.jpg`. The poster is the last frame or a
representative frame, JPEG quality 82.

The older videos in `public/neuman/` (`admin-demo`, `admin-panel`, `task`,
`task-result`, `blender-demo`) are plain screen captures and predate this reel
pipeline; their raw source recordings sit in this folder.

## How the reels are made

The finished videos are assembled from three kinds of material: the Neuman UI,
real captures of the applications, and (for the research reel) a generated
visual explainer. All working frames, scene pages and scripts are kept outside
the repository, in `~/neuman-scratch/video-v2/` (the drive-programs reel) and
`~/neuman-scratch/video-v3/` (the research reel); only the web assets are
committed.

### Neuman UI

The Neuman side is rendered from the current Neuman 0.6 client shell in
headless Chromium: `ui/site/neuman_pane*.html` carries the client's markup and
CSS from a local copy of the Neuman web client, plus a small scripted renderer
for the demo. The renderer takes a time `t` and produces the session state:
prompt typing in the hero, then the work-run header, thinking rows and tool
rows with the active row highlighted and thinking text streaming in. The
prompts and rows used in the reels are scripted demo content, not a faithful
live session log.

The UI is rendered as a real viewport, so when the split-screen transition
resizes the Neuman pane from full-screen to half-width the client reflows the
way it would in a real window.

### Real application footage

- **Blender 5.2** — a roller bearing is built live in the Blender scene
  (`frames/blender/bl_0000..0179.png`, 1920×1080): rings, balls, brass cage,
  materials and rotation. The build frames are cropped to the split-screen
  pane aspect (1136×1080 from the left edge, so the menu bar and viewport stay
  intact) and the rotation frames (90–179) are shown full-screen as a fixed
  close-up crop (1260×709 centred on the bearing).
- **3D Slicer 5.12** — the real application loads a public brain MRI,
  `MRBrainTumor1` from Slicer's Sample Data (`RegLib_C01_1.nrrd`, Slicer
  Registration Library case C01; a publicly distributed sample case), opens
  the contrast, moves the axial slice and shows a smoothed 3D surface. Frames:
  `frames/slicer/sl_0000..0179.png`, 3840×2160.
  Slicer's SampleData module gives explicit permissive terms for some sample
  sets (for example `MRHead` and `CTLiver`); `MRBrainTumor1` is public sample
  data distributed by Slicer, and the Registration Library repository carries
  Apache-2.0. If a reel needs an explicit dataset licence for commercial
  reuse, verify or swap to `MRHead` or an openly CC-licensed brain MRI.
- **LibreOffice Impress 26.8** — the 4-slide deck is built live in Impress by
  a Basic macro through UNO (`BuildDeck`), then captured under Xvfb. For the
  dark, modern look the capture runs with:
  - `SAL_USE_VCLPLUGIN=gtk3` and `GTK_THEME=Adwaita:dark`
  - `org.openoffice.Office.UI/ColorScheme/CurrentColorScheme` set to
    `COLOR_SCHEME_LIBREOFFICE_DARK` in the throwaway LibreOffice profile
  - the Properties sidebar hidden with `.uno:Sidebar`
  - the window resized to the capture aspect (1920×1080 for full-screen
    shots; 1472×1400 for the split pane) through Xlib, with the zoom set so
    the slide fits (94% in the split pane).
  Frames: `frames/impress_split/imp_*` at 1472×1400 for the split pane,
  1920×1080 for full-screen.

### The split-screen scenes

A split-screen shot is a single 1280×720 HTML page (`split_blender.html`,
`split_impress.html`, `split.html` for the research reel) captured in headless
Chromium at device scale 2 (2560×1440), then downscaled to 1920×1080.

- The page holds an iframe of the Neuman pane on the left and the application
  or browser pane on the right.
- A per-frame `renderFrame(t)` sets the Neuman state and interpolates the
  layout: the Neuman iframe starts full-bleed (0, 0, 1280×720) and, when the
  first app action fires, eases over 0.82 s to the left pane (10, 10, 504×700)
  while the right pane (736×700) slides in from the right edge. There is no
  zoom on either pane; the transition is the pane moving and resizing.
- On the right, the Blender and Impress panes show the cropped real footage
  frame by frame; the research browser pane is a small mock Chromium frame
  (tabs, address bar, loading bar) around real page captures of the Learn2Reg
  leaderboard, the arXiv HTML paper and the Springer proceedings.
- Browser page captures for the research reel are 1020×963 at device scale 1
  and live in `~/neuman-scratch/video-v3/frames/browser_split/`.

### Assembly and encoding

Each reel has a Node `compose_*.mjs` script that walks the timeline clip by
clip, extracts the chosen crop from each source frame with `sharp`, resizes to
1920×1080 and writes numbered JPEG frames. Full-screen shots use whole frames
with no zoom; the one deliberate crop is the Blender close-up. The composited
frames are encoded with ffmpeg:

```bash
# MP4 fallback (H.264, faststart)
ffmpeg -y -framerate 30 -start_number 0 -i render/f_%04d.jpg \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset slow -crf 19 -profile:v high -level 4.1 \
  -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -movflags +faststart -an public/neuman/<name>.mp4

# WebM (AV1)
ffmpeg -y -framerate 30 -start_number 0 -i render/f_%04d.jpg \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libsvtav1 -preset 5 -crf 32 -g 60 -b:v 0 -an \
  public/neuman/<name>.webm

# poster
magick poster.jpg -quality 82 public/neuman/<name>-poster.jpg
```

No audio stream is written. `DemoVideo.astro` expects all three files beside
each other and plays each reel once while it is on screen, with pause, seek,
replay and an expanded view.

## Conventions

- 30 fps, 1920×1080, 16:9; no text overlays; silent.
- Hard cuts between shots; steady framing and no snap zooms.
- Start full screen on Neuman, then split only when the app or browser opens,
  so the viewer sees the click and the reaction together.
- In split view: Neuman left (504 px of the 1280×720 scene) and the app right
  (736 px) with a 20 px gap and 10 px margins, rounded 14 px panes on a dark
  ground.
- Keep the full-screen payoff after the split: the close-up of the bearing on
  Blender, the registration visual on research, the live deck build on Impress.

## Working files

These are outside the repo and not committed:

| reel | working directory | entry points |
| --- | --- | --- |
| drive-programs | `~/neuman-scratch/video-v2/` | `split_blender.html`, `split_impress.html`, `scripts/capture_split_{blender,impress}.mjs`, `scripts/capture_impress_{dark,split}.py`, `scripts/compose_v4.mjs`, `review-v4.html` |
| accelerate-research | `~/neuman-scratch/video-v3/` | `split.html`, `scripts/capture_split_scene.mjs`, `scripts/capture_browser_split.mjs`, `scripts/compose_v4.mjs`, `review-v4.html` |
| research visual page | `~/neuman-scratch/video-v3/artifact/` | `index.html` (the page captured frame by frame for the research payoff) |
