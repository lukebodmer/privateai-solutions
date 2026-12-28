"""Render one 20 s loop of the office from a snapshot .blend, frames 1-600 at
1920x1080 with a transparent film and a gentle camera drift whose 20 s period
closes the loop. Frame 601 is frame 1, so it is not rendered: the last frame
joins the first.

    OFFICE_FRAMES=/tmp/office_frames blender -b assets/office/snapshots/002/office.blend \
        --python assets/office/render_loop.py

Then encode the PNG frames to the hero's loop (see the README).
"""
import bpy
import math
import os
from mathutils import Vector

scene = bpy.context.scene
fps = 30
out_dir = os.environ.get('OFFICE_FRAMES', '/tmp/office_frames')
only = os.environ.get('OFFICE_ONLY_FRAME')          # render one frame, for a test

scene.render.film_transparent = True
ground = bpy.data.objects.get('Ground')
if ground:
    ground.hide_render = True
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
try:
    scene.eevee.taa_render_samples = int(os.environ.get('OFFICE_SAMPLES', '64'))
except Exception:
    pass
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.fps = fps

cam = scene.camera
cam.data.type = 'ORTHO'
# the room fills about 60% of the 16:9 width and 80% of its height, which
# leaves room for object-fit: cover in the hero's box
cam.data.ortho_scale = 29.1

target = Vector((0.0, 0.0, 1.30))
az0 = math.atan2(-1.0, 1.0)
el0 = math.asin(1.0 / math.sqrt(3.0))
SWEEP = 0.12          # radians, 20 s period so the loop closes
LIFT = 0.012


def place_camera(t):
    yaw = SWEEP * math.sin(math.tau * t / 20.0)
    pitch = LIFT * math.sin(math.tau * t / 20.0 + 0.9)
    az = az0 + yaw
    el = el0 + pitch
    d = Vector((math.cos(el) * math.cos(az),
                math.cos(el) * math.sin(az),
                math.sin(el)))
    cam.location = target + d * 38.0
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()


os.makedirs(out_dir, exist_ok=True)
if only:
    f = int(only)
    scene.frame_set(f)
    place_camera((f - 1) / fps)
    scene.render.filepath = os.path.join(out_dir, f'frame_{f:04d}.png')
    bpy.ops.render.render(write_still=True)
else:
    start = int(os.environ.get('OFFICE_START', '1'))
    end = int(os.environ.get('OFFICE_END', '600'))
    for f in range(start, end + 1):
        scene.frame_set(f)
        place_camera((f - 1) / fps)
        scene.render.filepath = os.path.join(out_dir, f'frame_{f:04d}.png')
        bpy.ops.render.render(write_still=True)
        if f % 30 == 0:
            print(f'rendered {f}', flush=True)
