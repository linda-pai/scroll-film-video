"""
Renders the film: one plaster courtyard, one fixed viewpoint, dawn to dusk.

Everything is modelled in code, so there is no .blend file and no licence to track.

    blender -b -P scripts/render-film.py -- --out renders/landscape
    blender -b -P scripts/render-film.py -- --out renders/portrait --portrait
    blender -b -P scripts/render-film.py -- --out /tmp/check --frames 1,144,288 --scale 50

Axes: x is right (east), y is away from the camera (north), z is up. In metres.
The main wall faces the camera, so the sun crosses the frame from right to left
and every shadow on the wall sweeps the other way.
"""

import argparse
import math
import random
import sys

import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("--out", required=True)
parser.add_argument("--portrait", action="store_true")
parser.add_argument("--frames", help="comma-separated stills instead of the whole film")
parser.add_argument("--scale", type=int, default=100, help="resolution percentage")
parser.add_argument("--path-traced", action="store_true", help="path traced: slower, softer bounce light")
parser.add_argument("--samples", type=int, default=20)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])

FPS = 24
FRAMES = 288  # 12 seconds
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ── Helpers ──────────────────────────────────────────────────────────────────

def plaster(name, colour, roughness=0.9, bump=0.25, scale=5.0, mottling=0.12):
    """A hand-trowelled surface: slight colour drift plus a shallow bump."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness

    coords = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale / 6
    noise.inputs["Detail"].default_value = 6
    links.new(coords.outputs["Object"], noise.inputs["Vector"])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[0].color = (*[c * (1 - mottling) for c in colour], 1)
    ramp.color_ramp.elements[1].color = (*[min(1, c * (1 + mottling)) for c in colour], 1)
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = scale
    grain.inputs["Detail"].default_value = 4
    links.new(coords.outputs["Object"], grain.inputs["Vector"])
    bump_node = nodes.new("ShaderNodeBump")
    bump_node.inputs["Strength"].default_value = bump
    bump_node.inputs["Distance"].default_value = 0.02
    links.new(grain.outputs["Fac"], bump_node.inputs["Height"])
    links.new(bump_node.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def mesh_object(name, verts, faces, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def box(name, lo, hi, mat, bevel=0.015):
    """An axis-aligned box between two corners, edges softened to catch light."""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    verts = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh_object(name, verts, faces, mat)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    return obj


# ── The courtyard ────────────────────────────────────────────────────────────

ROSE = plaster("rose plaster", (0.50, 0.135, 0.085))
OCHRE = plaster("ochre plaster", (0.62, 0.29, 0.06))
STONE = plaster("volcanic stone", (0.115, 0.095, 0.095), roughness=0.55, bump=0.15, scale=9)
PALE = plaster("pale stone", (0.62, 0.52, 0.43), bump=0.1, scale=12, mottling=0.06)
CLAY = plaster("clay", (0.25, 0.09, 0.05))

WALL_H = 5.6

# Main wall, in pieces around a tall doorway (x 2.6 to 3.9, 2.7 m high).
box("wall left", (-9, 0, 0), (2.6, 0.5, WALL_H), ROSE, 0)
box("wall right", (3.9, 0, 0), (14, 0.5, WALL_H), ROSE, 0)
box("wall lintel", (2.6, 0, 2.7), (3.9, 0.5, WALL_H), ROSE, 0)

# Room behind the doorway. Dark all day, lit at dusk.
box("room back", (0.5, 3.4, 0), (6, 3.6, 3.2), OCHRE, 0)
box("room left", (0.5, 0.5, 0), (0.7, 3.4, 3.2), OCHRE, 0)
box("room right", (5.8, 0.5, 0), (6, 3.4, 3.2), OCHRE, 0)
box("room roof", (0.5, 0.5, 3.2), (6, 3.6, 3.4), OCHRE, 0)

# West wall, with a square opening that throws a panel of evening sun.
WX0, WX1 = -7.6, -7.1
box("west near", (WX0, -11, 0), (WX1, -4.6, 4.4), OCHRE, 0)
box("west far", (WX0, -2.9, 0), (WX1, 0, 4.4), OCHRE, 0)
box("west sill", (WX0, -4.6, 0), (WX1, -2.9, 0.9), OCHRE, 0)
box("west head", (WX0, -4.6, 2.9), (WX1, -2.9, 4.4), OCHRE, 0)

box("floor", (-40, -40, -0.3), (40, 6, 0), STONE, 0)

# Cantilevered stair: each tread is a slab let into the wall. Its shadow is
# the sundial of the film.
for i in range(13):
    x = -2.6 + i * 0.40
    z = 0.42 + i * 0.33
    # The stair passes above the doorway's head, so nobody ducks.
    box(f"tread {i}", (x, -1.25, z), (x + 0.44, 0.02, z + 0.09), PALE)

# A low bench along the foot of the wall, for scale.
box("bench", (-6.4, -0.62, 0.38), (-3.5, 0.02, 0.50), PALE)


# ── The tree ─────────────────────────────────────────────────────────────────

def tree(origin):
    """Recursive branches, then small leaves scattered around the twig ends."""
    verts, faces, tips = [], [], []

    def limb(start, direction, length, radius, depth):
        end = start + direction * length
        side = direction.orthogonal().normalized()
        other = direction.cross(side)
        base = len(verts)
        for centre, r in ((start, radius), (end, radius * 0.68)):
            for k in range(7):
                a = k * math.tau / 7
                verts.append(centre + (side * math.cos(a) + other * math.sin(a)) * r)
        for k in range(7):
            n = (k + 1) % 7
            faces.append((base + k, base + n, base + 7 + n, base + 7 + k))
        if depth <= 2:
            tips.extend(start.lerp(end, t) for t in (0.5, 1.0))
        if depth == 0:
            return
        for _ in range(3 if depth > 1 else 4):
            wobble = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.25, 0.8)))
            limb(end, (direction + wobble * 0.75).normalized(), length * random.uniform(0.62, 0.82), radius * 0.62, depth - 1)

    limb(Vector(origin), Vector((-0.10, 0.03, 1)).normalized(), 1.35, 0.085, 5)
    bark = plaster("bark", (0.10, 0.065, 0.05), bump=0.6, scale=20)
    mesh_object("branches", verts, faces, bark)

    leaf_verts, leaf_faces = [], []
    for tip in tips:
        for _ in range(9):
            centre = tip + Vector([random.gauss(0, 0.13) for _ in range(3)])
            along = Vector([random.uniform(-1, 1) for _ in range(3)]).normalized()
            across = along.orthogonal().normalized()
            n = len(leaf_verts)
            leaf_verts += [centre - along * 0.05, centre + across * 0.014, centre + along * 0.05, centre - across * 0.014]
            leaf_faces.append((n, n + 1, n + 2, n + 3))
    leaf = plaster("leaf", (0.085, 0.115, 0.045), roughness=0.6, bump=0)
    mesh_object("leaves", leaf_verts, leaf_faces, leaf)


tree((6.3, -2.9, 0.45))

# Its planter: a plain clay drum.
bpy.ops.mesh.primitive_cylinder_add(radius=0.55, depth=0.6, location=(6.3, -2.9, 0.3), vertices=64)
bpy.context.object.data.materials.append(CLAY)


# ── Light: one day in 288 frames ─────────────────────────────────────────────

def keyed(owner, path, keys, index=-1):
    """Set (day position 0..1, value) keyframes on a property."""
    for t, value in keys:
        if index >= 0:
            getattr(owner, path)[index] = value
        else:
            setattr(owner, path, value)
        owner.keyframe_insert(path, index=index, frame=1 + t * (FRAMES - 1))


sun_data = bpy.data.lights.new("sun", "SUN")
sun_data.angle = math.radians(0.6)
sun = bpy.data.objects.new("sun", sun_data)
scene.collection.objects.link(sun)
sun.rotation_mode = "QUATERNION"

# The arc is computed, not keyed, so the shadows never speed up or hesitate.
previous = None
for f in range(1, FRAMES + 1, 3):
    t = (f - 1) / (FRAMES - 1)
    azimuth = math.radians(78 - 156 * t)  # + is east (right), - is west
    elevation = math.radians(4 + 56 * math.sin(math.pi * min(1, t * 1.02 + 0.02)) ** 1.15)
    to_sun = Vector((
        math.cos(elevation) * math.sin(azimuth),
        -math.cos(elevation) * math.cos(azimuth),
        math.sin(elevation),
    ))
    q = to_sun.to_track_quat("Z", "Y")
    if previous and previous.dot(q) < 0:
        q.negate()  # keep neighbouring keys on the same side, or it spins
    previous = q.copy()
    sun.rotation_quaternion = q
    sun.keyframe_insert("rotation_quaternion", frame=f)

keyed(sun_data, "energy", [(0, 0.9), (0.08, 2.3), (0.25, 3.0), (0.5, 3.1), (0.75, 3.0), (0.88, 2.5), (0.95, 0.7), (1, 0.0)])
keyed(sun_data, "color", [
    (0, (1, 0.50, 0.30)), (0.12, (1, 0.72, 0.48)), (0.3, (1, 0.92, 0.80)), (0.6, (1, 0.93, 0.82)),
    (0.8, (1, 0.70, 0.42)), (0.92, (1, 0.42, 0.18)), (1, (1, 0.35, 0.15)),
])

# Sky: a two-colour gradient, horizon to zenith, keyed through the day.
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
nodes, links = world.node_tree.nodes, world.node_tree.links
background = nodes["Background"]
coords = nodes.new("ShaderNodeTexCoord")
split = nodes.new("ShaderNodeSeparateXYZ")
ramp = nodes.new("ShaderNodeValToRGB")
links.new(coords.outputs["Generated"], split.inputs["Vector"])
links.new(split.outputs["Z"], ramp.inputs["Fac"])
links.new(ramp.outputs["Color"], background.inputs["Color"])
horizon, zenith = ramp.color_ramp.elements
horizon.position, zenith.position = 0.08, 0.60
keyed(horizon, "color", [
    (0, (0.50, 0.30, 0.34, 1)), (0.15, (0.62, 0.62, 0.68, 1)), (0.4, (0.34, 0.55, 0.80, 1)),
    (0.7, (0.42, 0.55, 0.72, 1)), (0.86, (0.85, 0.45, 0.25, 1)), (1, (0.20, 0.10, 0.20, 1)),
])
keyed(zenith, "color", [
    (0, (0.10, 0.12, 0.26, 1)), (0.2, (0.16, 0.30, 0.56, 1)), (0.5, (0.07, 0.22, 0.55, 1)),
    (0.8, (0.14, 0.24, 0.48, 1)), (1, (0.015, 0.02, 0.07, 1)),
])
keyed(background.inputs["Strength"], "default_value", [(0, 0.50), (0.2, 0.65), (0.5, 0.65), (0.8, 0.55), (0.93, 0.45), (1, 0.55)])

# Someone comes home: the lamp behind the doorway.
lamp_data = bpy.data.lights.new("lamp", "AREA")
lamp_data.size = 1.2
lamp_data.color = (1, 0.62, 0.30)
lamp = bpy.data.objects.new("lamp", lamp_data)
lamp.location = (3.3, 1.9, 3.1)
scene.collection.objects.link(lamp)
keyed(lamp_data, "energy", [(0, 0), (0.84, 0), (0.94, 110), (1, 150)])


# ── Camera: a slow push, slow enough to feel like standing still ─────────────

camera_data = bpy.data.cameras.new("camera")
camera = bpy.data.objects.new("camera", camera_data)
scene.collection.objects.link(camera)
scene.camera = camera
target = bpy.data.objects.new("target", None)
scene.collection.objects.link(target)
track = camera.constraints.new("TRACK_TO")
track.target = target
track.track_axis, track.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"

if args.portrait:
    camera_data.sensor_fit = "VERTICAL"
    camera_data.sensor_height = 36
    camera_data.lens = 38
    keyed(camera, "location", [(0, (0.4, -13.6, 1.7)), (1, (2.2, -11.6, 2.0))])
    keyed(target, "location", [(0, (1.0, 0, 2.35)), (1, (2.1, 0, 2.25))])
else:
    camera_data.lens = 30
    keyed(camera, "location", [(0, (-1.4, -13.2, 1.7)), (1, (0.4, -10.8, 2.1))])
    keyed(target, "location", [(0, (-0.3, 0, 2.55)), (1, (0.7, 0, 2.45))])


# ── Render settings ──────────────────────────────────────────────────────────

scene.frame_start, scene.frame_end = 1, FRAMES
scene.render.fps = FPS
scene.render.resolution_x, scene.render.resolution_y = (720, 1280) if args.portrait else (1920, 1080)
scene.render.resolution_percentage = args.scale
if args.path_traced:
    scene.render.engine = "CYCLES"
else:
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = args.samples
    scene.eevee.use_raytracing = True
    scene.eevee.use_shadows = True
scene.render.use_persistent_data = True  # nothing moves but light and camera
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.cycles.denoising_use_gpu = True
scene.cycles.max_bounces = 5
scene.cycles.seed = 1  # fixed noise pattern: steadier between frames, smaller files
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.35
scene.render.image_settings.file_format = "PNG"

prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene.cycles.device = "GPU"
except TypeError:
    print("No Metal GPU, rendering on the CPU")

if args.frames:
    for frame in (int(f) for f in args.frames.split(",")):
        scene.frame_set(frame)
        scene.render.filepath = f"{args.out}/frame_{frame:04d}"
        bpy.ops.render.render(write_still=True)
else:
    scene.render.use_overwrite = False  # safe to stop and resume
    scene.render.filepath = f"{args.out}/frame_"
    bpy.ops.render.render(animation=True)
