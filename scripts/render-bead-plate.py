"""Optional hero plate for the Butterfly @ Work catalogue.

A macro shot of iridescent glass beads on a warm cream surface, soft pink/gold/lilac
studio light, shallow depth of field.

NOTE: this needs a real GPU/display context. On a headless CPU-only box, Cycles will grind
for ~30 minutes and EEVEE exits without writing a file. The site does not depend on it - the
catalogue hero uses public/images/catalogue/bead-plate.jpg (a montage of the owner's real
product photos). Run this on a machine with a GPU if you want a 3D plate instead:

    blender -b -P scripts/render-bead-plate.py
"""
import bpy
import math
import random

random.seed(7)

# ---------------------------------------------------------------- clean slate
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- world
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.96, 0.88, 0.86, 1.0)
bg.inputs["Strength"].default_value = 0.55

# ---------------------------------------------------------------- materials
def glass(name, tint, ior, rough, disp):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*tint, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["IOR"].default_value = ior
    b.inputs["Transmission Weight"].default_value = 1.0
    if "Dispersion" in b.inputs:
        b.inputs["Dispersion"].default_value = disp
    m.use_screen_refraction = True
    return m


def metal(name, tint, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*tint, 1.0)
    b.inputs["Metallic"].default_value = 1.0
    b.inputs["Roughness"].default_value = rough
    return m


glasses = [
    glass("GlassRose", (0.93, 0.42, 0.52), 1.55, 0.03, 2.2),
    glass("GlassLilac", (0.62, 0.45, 0.86), 1.58, 0.04, 2.4),
    glass("GlassPeach", (0.98, 0.66, 0.55), 1.52, 0.03, 1.8),
    glass("GlassSage", (0.48, 0.66, 0.55), 1.56, 0.05, 2.0),
    glass("GlassGold", (0.95, 0.74, 0.36), 1.60, 0.02, 2.6),
]
gold = metal("Gold", (0.92, 0.68, 0.30), 0.14)

# surface: warm cream with a faint sheen
surf = bpy.data.materials.new("Surface")
surf.use_nodes = True
sb = surf.node_tree.nodes["Principled BSDF"]
sb.inputs["Base Color"].default_value = (0.97, 0.93, 0.89, 1.0)
sb.inputs["Roughness"].default_value = 0.42

# ---------------------------------------------------------------- ground
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
ground = bpy.context.object
ground.data.materials.append(surf)

# ---------------------------------------------------------------- beads
beads = []
for i in range(46):
    # cluster loosely along a diagonal with a little scatter
    t = i / 45.0
    x = (t - 0.5) * 15.0 + random.uniform(-1.6, 1.6)
    y = (t - 0.5) * 6.0 + random.uniform(-2.4, 2.4)
    radius = random.choice([0.42, 0.5, 0.58, 0.68, 0.82])
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=48, ring_count=28, radius=radius, location=(x, y, radius * 0.98)
    )
    ob = bpy.context.object
    ob.name = f"Bead{i:02d}"
    if i % 9 == 4:
        ob.data.materials.append(gold)
    else:
        ob.data.materials.append(glasses[i % len(glasses)])
    ob.rotation_euler = (random.uniform(0, 6.28), random.uniform(0, 6.28), 0)
    beads.append(ob)

# ---------------------------------------------------------------- butterfly wing forms
# Two thin lens shapes standing out of the bead field: reads as glass wings catching light.
def wing(name, scale, loc, rot):
    mesh = bpy.data.meshes.new(name)
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1.0, location=loc)
    w = bpy.context.object
    w.name = name
    w.scale = (scale[0], scale[1], scale[2])
    w.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.modifier_add(type="SUBSURF")
    w.modifiers[-1].levels = 2
    w.data.materials.append(glasses[0] if name.endswith("L") else glasses[1])
    bpy.data.meshes.remove(mesh)
    return w


lw = wing("WingL", (2.6, 1.5, 0.10), (-2.2, 1.2, 2.6), (math.radians(78), 0, math.radians(22)))
rw = wing("WingR", (2.6, 1.5, 0.10), (2.4, 1.4, 2.7), (math.radians(-78), 0, math.radians(-22)))

# body: slim gold capsule
bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=2.6, location=(0.1, 1.3, 2.6))
body = bpy.context.object
body.rotation_euler = (math.radians(90), 0, 0)
body.data.materials.append(gold)

# ---------------------------------------------------------------- camera
bpy.ops.object.camera_add(location=(0.0, -16.5, 10.5))
cam = bpy.context.object
cam.data.lens = 92
cam.data.sensor_width = 36
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 15.2
cam.data.dof.aperture_fstop = 2.0
# aim at centre of the bead field
tgt = bpy.data.objects.new("Target", None)
scene.collection.objects.link(tgt)
tgt.location = (0.2, 1.0, 1.3)
c = cam.constraints.new(type="TRACK_TO")
c.target = tgt
c.track_axis = "TRACK_NEGATIVE_Z"
c.up_axis = "UP_Y"
scene.camera = cam

# ---------------------------------------------------------------- lights
def area(name, loc, size, energy, color):
    bpy.ops.object.light_add(type="AREA", location=loc)
    L = bpy.context.object
    L.name = name
    L.data.size = size
    L.data.energy = energy
    L.data.color = color
    t = L.constraints.new(type="TRACK_TO")
    t.target = tgt
    t.track_axis = "TRACK_NEGATIVE_Z"
    t.up_axis = "UP_Y"
    return L


area("Key", (-8, -10, 14), 9, 2600, (1.0, 0.86, 0.80))
area("Rim", (11, 6, 11), 7, 1800, (1.0, 0.72, 0.62))
area("Fill", (2, -14, 6), 12, 700, (0.78, 0.76, 1.0))
area("Top", (0, 2, 18), 10, 900, (1.0, 0.95, 0.92))

# ---------------------------------------------------------------- render
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 160
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 24
scene.cycles.transmission_bounces = 24
scene.cycles.glossy_bounces = 16
scene.cycles.caustics_reflective = True
scene.cycles.caustics_refractive = True
scene.render.resolution_x = 2400
scene.render.resolution_y = 1500
scene.render.film_transparent = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = "assets/generated/bead-plate.png"

import os
os.makedirs("assets/generated", exist_ok=True)
bpy.ops.render.render(write_still=True)
print("DONE bead-plate")
