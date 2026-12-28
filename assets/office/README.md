# The office

The isometric office that stands for Neuman's home: a cut-away floor with an
open work pod, a glazed conference room, a shared office, a coffee point, a
lounge and Neuman's own server cabinet — and the dashed lines that leave every
screen, rise to the ceiling and come down into Neuman.

## What is here

| file | what it is |
| --- | --- |
| `build_lib.py` | the working generator: every part, material and light, as code |
| `office.blend` | the working scene (studio look, camera, lights, ground), built from `build_lib.py` |
| `render_loop.py` | renders one 20 s transparent loop from a snapshot `.blend` as PNG frames |
| `renders/` | working stills: 2000 px renders on the light ground `#f3f5f8` and on `#1e232b`, plus a 1600 px render with an alpha channel |
| `snapshots/` | frozen iterations, one folder each — see *Snapshots* below |

The web assets live in `public/office/`: the home page hero plays the
prerendered 20 s loop `office-loop.webm` (alpha) with `office-loop.mp4` as the
background-composited fallback and `office-poster.webp` for reduced motion and
first paint; `office.glb` stays for the rotatable viewer in the blog post. The
hero component is `src/components/OfficeScene.astro`.

## Rebuilding

Open Blender, then run this from its Python console (or paste it into a
`blender` exec call):

```python
import sys, importlib
sys.path.insert(0, '/path/to/assets/office')
import build_lib; importlib.reload(build_lib)
build_lib.build('light')          # wipes the file and makes the scene
build_lib.set_look('dark')        # same scene, lit for the dark background
```

`build()` is destructive: it empties the .blend first. The script is the source
of truth, so change it rather than moving vertices by hand.

The same without opening a window, from the repository root:

```bash
blender -b --factory-startup --python-expr "import sys; sys.path.insert(0, 'assets/office'); import build_lib; build_lib.build('light'); import bpy; bpy.ops.wm.save_as_mainfile(filepath='assets/office/office.blend')"
```

## Iterations and snapshots

The office is developed in iterations. Each stretch of work that ends with
"this is good" is frozen as a snapshot: a complete, self-contained copy of
the generator and the scene it builds. The snapshots are kept so that the
office's evolution can later be rendered as an animation through them in
order (a slow turn of one office, a quick spin to the next, and so on), which
will be prerendered to a video/webm for the site rather than put in the live
GLB. Until that site work happens, the front page shows the latest snapshot's
`public/office/office.glb`.

```
assets/office/
  README.md
  build_lib.py        the working generator: every part, material and light
  office.blend        the working scene, built from build_lib.py
  renders/            working stills (not kept per snapshot)
  snapshots/
    001/
      build_lib.py    frozen copy of the generator
      office.blend    the scene built from that copy
    002/
      build_lib.py
      office.blend
```

- Snapshots live in `snapshots/NNN/`, numbered from `001`. Each holds exactly
  two files: `build_lib.py` and the `office.blend` built from it.
- Snapshot folders are read-only. To continue from one, copy its files out
  into the working `build_lib.py` and `office.blend` rather than editing it.
- Reopen any snapshot by opening its `office.blend`, or rebuild it from its
  own `build_lib.py` with the headless command above pointed at that folder.
  Every snapshot is self-contained: no script reads the working copy or
  another snapshot.
- Renders are not stored per snapshot: they are reproducible from the scene.
- To take a snapshot: copy `build_lib.py` into the new folder, build the
  `.blend` there, and add a row to the table below.

| snapshot | date | what changed |
| --- | --- | --- |
| `001` | 2026-12-28 | The office as first published: work pod, conference room, private office, coffee point, lounge, Neuman's cabinet and the lines into it. |
| `002` | 2026-12-28 | Shared two-person office replaces the private office; glass fronts aligned and partition centred between the doors; conference pair face each other and gesture, laptop turned to them; coffee guy checks his watch facing the counter; pod rug and desk details, entrance coat pegs, open glass doors, frosted bands, merged network lines, Neuman status bar. |

## Publishing the web assets

### The hero loop (video)

The home page hero plays a prerendered 20 s loop at 1920×1080, with alpha and
a gentle camera drift whose period matches the animation so the loop closes:

```bash
OFFICE_FRAMES=/tmp/office_frames blender -b assets/office/snapshots/002/office.blend \
  --python assets/office/render_loop.py
```

That renders frames 1–600 (frame 601 is frame 1, so it is not rendered; the
last frame joins the first). Encode the frames:

```bash
# alpha WebM for Chrome/Firefox
ffmpeg -y -framerate 30 -start_number 1 -i /tmp/office_frames/frame_%04d.png \
  -frames:v 600 -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 44 \
  -auto-alt-ref 0 -row-mt 1 -cpu-used 2 -g 60 \
  public/office/office-loop.webm

# MP4 on the hero's background for browsers without VP9 alpha
ffmpeg -y -framerate 30 -start_number 1 -i /tmp/office_frames/frame_%04d.png \
  -f lavfi -i color=c=0x1e232b:s=1920x1080:r=30 \
  -filter_complex "[1:v][0:v]overlay=shortest=1,format=yuv420p" -frames:v 600 \
  -c:v libx264 -preset slow -crf 28 -movflags +faststart \
  public/office/office-loop.mp4

# poster for reduced motion and first paint
ffmpeg -y -i /tmp/office_frames/frame_0001.png -vf scale=1400:-1 \
  -c:v libwebp -quality 82 public/office/office-poster.webp
```

### The model (blog viewer)

The rotatable viewer in the blog post loads `public/office/office.glb`,
exported from the working scene with the mesh and control nodes only: every
mesh object except `Ground`, plus the person pivot empties, with the
animations included (0–20 s clips). The lights, camera and studio ground stay
in the Blender scene. Clips are named after the object they animate.

## The plan

- **12.8 × 10.4 m**, walls 3.3 m high on +Y (back) and -X (left); the camera
  sees the two cut sides. True isometric: an orthographic camera on (1, -1, 1).
- **Server wall** (back left): Neuman's cabinet alone — one rack's worth of
  computer, turned so its face looks into the room, with the `neuman` plaque,
  a window in the freed wall and a tall plant beside it. No row of stacks:
  local AI fits in one box.
- **Conference room** (back right): a glass front with a door standing fully
  open into the room, a shared board on the partition it shares with the
  office, a 2.6 × 1.1 m table with a speakerphone, four chairs, two people
  sitting opposite each other, a laptop open towards them with its own line to
  Neuman, a low credenza under the wide window, and plants.
- **Shared office** (back centre, 3.85 × 3.15 m): glass front on the same line
  as the conference room's, its door at the right end standing fully open into
  the room; the partition between the two rooms stands centred between their
  doors. Two people share it: one desk against the back wall under the wide
  window, one against the shared partition beside the window, clear of the
  door swing. A shared planning board on the left wall with a low bookcase
  under it, and a tall plant in the front corner.
- **Work pod** (centre): a round rug anchors four desks around a 1.25 m
  planter, keyboards on every desk, coffee on two, each person facing the
  middle. Every desk has a notebook and pen; the empty desk has headphones
  and one has a desk lamp. One of the four has got up: the chair is empty and
  he is on the sofa, arms down, one ankle crossed onto the other knee.
- **Coffee point** (left wall): a longer counter, a toaster turned to face the
  room, a coffee pot and cups, a bowl of apples and oranges between them, the
  menu board, a small bin at the counter's end, and the person at the counter,
  facing the coffee, his free arm hinged at the elbow so he can check the watch
  on his wrist.
- **Lounge** (front right): rug, sofa facing the room with a throw and cushions,
  two armchairs turned in, coffee table, console, floor lamp and plants.
- **Entrance** (left wall, front): the door and mat, with coat pegs carrying
  two coats and an umbrella stand beside them.
- **Glass fronts**: the office and conference fronts carry a frosted privacy
  band, and both doors stand fully open into their rooms.
- **Windows**: a ribbon clerestory along the left wall, a window beside the
  door, one by Neuman, and wide windows in the office and conference.

## The lines

Every screen has a port. A dashed frost line rises from the centre of the top
of its monitor — or from the conference laptop — to just below the wall top,
joins a shared ceiling bus and runs to Neuman's cabinet. The two shared-office
monitors and the conference laptop share one back-wall run, which then goes on
to Neuman. Collinear segments are merged before the dashes are laid down, so a
shared run is one dotted line and never two sets of dashes on top of each
other. Every line finally meets above the cabinet and comes down as a single
drop. The bus starts exactly at the last screen's port, so no line ends in a
stub. `Net_Lines` is the dotted network, `Neuman_Glyph` the glider inlaid on
Neuman's top where the bundle lands. On the rack face, `Neuman_Status` is a
short green activity bar whose length pulses with the work.

## The animation

`build_animation()` keys the scene on a 30 fps clock, frames 1–601 (20 s).
Frame 601 is frame 1, so the loop joins without a cut.

- **Idle** — every person sways a degree or two on a slow sine, with a smaller
  lean out of phase, so nobody stands frozen.
- **Typing** — the forearms of the five desk workers are separate objects
  (`Person_*_ArmL/R`), each on an empty at its elbow (`…_Pivot`) parented to
  its person; the pivots rock about 5° on a 1.25 s cycle, left and right out of
  phase.
- **Talking** — the conference pair, sitting opposite each other, gesture with
  their forearms: each lifts and opens outward in paced speech-like beats,
  with pauses and the two out of phase, while their bodies carry a little
  conversational sway.
- **The sofa leg** — `Person_Couch_Leg` taps at the hip, 1.25 s a bounce.
- **The watch check** — `Person_Coffee_ArmL_Pivot` folds the free forearm up
  across the chest, holds while he reads the watch at the wrist, and drops
  back to his side, once per loop, with a slight forward lean of the body.
- **Neuman's status bar** — `Neuman_Status` lengthens and shortens on the rack
  face in an uneven slow pulse.
- **The lines** — seven `Pulse_*` spheres run their route from port to cabinet
  in 10 s, staggered, pulsing in size. Each fades out as it reaches the
  cabinet, stays hidden through the wrap, and fades back in at its own port,
  so it never streaks across the room. The dashes themselves pulse through
  their material in the browser.

The GLB carries one clip per animated object — glTF splits it that way — all
20 s. `OfficeScene.astro` plays every clip on one mixer, sweeps the camera
±9° on a 40 s arc, and drives the line materials' emission. `OfficeViewer.astro`
is the same model as a figure in the Blender blog post, where the reader turns
it with the pointer and zooms with the wheel or a two-finger pinch.

## Conventions

- Metres, Z up, the floor at z = 0 and the room centred on the origin.
- Exported with +Y up, so glTF's y = the floor and the room's front is +Z.
- Objects are joined into a few named meshes (`Work_Pod`, `Conference`,
  `Office_Room`, `Server_Racks`, `Net_Lines`, …) so a viewer can find and
  animate them by name.
- Glass is alpha-blended (`glass`, alpha 0.26) and marked `alphaMode: BLEND`
  in the GLB.

## Colours

Everything is the site's Nord ladder (`tailwind.config.mjs`): Snow Storm for
the shell and desks, Polar Night for the racks and chair frames, frost for the
screens, LEDs, the work light and the data lines, aurora green for the plants,
one amber cushion, one amber throw and one amber shirt for warmth. The windows
are sky blue (`sky`, #81a1c1), which reads as daylight without inventing an
exterior.

Skin and hair are the only colours outside Nord — desaturated warm neutrals,
so the room has people in it rather than mannequins in blue-grey. The figures
are box-built on purpose: heads, torsos, limbs and hair as bevelled boxes with
two dark eyes, in the low-poly style of the reference sheet.
