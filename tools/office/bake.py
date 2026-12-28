"""Render orthographic light maps and oak grain with Blender Cycles."""

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


def new_scene(samples, quality=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = quality
    scene.view_settings.view_transform = 'Standard'
    return scene


def render(scene, path, width, height, scale):
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = scale
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def diffuse(name, color):
    material = bpy.data.materials.new(name)
    tree = material.node_tree
    shader = tree.nodes.new('ShaderNodeBsdfDiffuse')
    shader.inputs['Color'].default_value = (*color, 1)
    tree.links.new(shader.outputs[0], tree.nodes['Material Output'].inputs['Surface'])
    return material


def link(scene, name, data):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


def batch_mesh(batch):
    """Expand Three.js instances in world space and switch from Y-up to Z-up."""
    positions = batch['pos']
    points = [Vector(positions[i:i + 3]) for i in range(0, len(positions), 3)]
    indices = batch['idx'] or list(range(len(points)))
    # Match the lowered partitions in the game's overview.
    height = 0.55 if batch['wall'] else 1
    vertices, faces = [], []
    for values in batch['transforms']:
        matrix = Matrix([values[i:i + 4] for i in range(0, 16, 4)]).transposed()
        base = len(vertices)
        for point in points:
            x, y, z = matrix @ point
            vertices.append((x, -z, y * height))
        for i in range(0, len(indices), 3):
            a, b, c = indices[i:i + 3]
            faces.append((base + a, base + b, base + c))
    mesh = bpy.data.meshes.new(batch['name'])
    mesh.from_pydata(vertices, [], faces)
    return mesh


def lamp(scene, name, location, direction, color, energy, size=None):
    light = bpy.data.lights.new(name, 'AREA' if size else 'SUN')
    obj = link(scene, name, light)
    obj.location = location
    obj.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler()
    light.energy = energy
    light.color = color
    if size:
        light.shape = 'RECTANGLE'
        light.size, light.size_y = size
    else:
        light.angle = 0.074


def office(batches, walls=False):
    scene = new_scene(40 if walls else 36)
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 3
    scene.cycles.sample_clamp_indirect = 4
    scene.world = bpy.data.worlds.new('Diffuse sky')
    scene.world.color = (0.35, 0.43, 0.55)
    plaster = diffuse('White paint', (0.75, 0.73, 0.70))
    furniture = diffuse('Furniture', (0.54, 0.52, 0.48))
    oak = diffuse('Oak', (0.64, 0.41, 0.22))
    receiver = diffuse('Illumination receiver', (0.47, 0.47, 0.47))

    # Hidden objects still cast shadows and bounce light onto visible surfaces.
    tops = []
    for batch in batches:
        obj = link(scene, batch['name'], batch_mesh(batch))
        obj.visible_camera = False
        mat = plaster if batch['wall'] else furniture
        obj.data.materials.append(oak if batch['wood'] else mat)
        if batch['name'] == 'ExtrudeGeometry' or batch['wood']:
            tops.append(obj)
    bpy.ops.mesh.primitive_plane_add(size=15)
    ground = bpy.context.object
    ground.visible_camera = not walls
    ground.data.materials.append(receiver)

    def wall(x, y, z, width, depth, height, visible=False):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
        block = bpy.context.object
        block.scale = (width, depth, height)
        block.visible_camera = visible
        block.data.materials.append(plaster)

    # The game paints windows on solid walls. Leave real openings for sunlight.
    for side in (1, -1):
        wall(0, side * 6.45, 1.43, 10.6, 0.10, 2.86, visible=walls)
        wall(side * 5.25, 0, 0.45, 0.1, 12.8, 0.9)
        wall(side * 5.25, 0, 2.495, 0.1, 12.8, 0.73)
        for i in range(-2, 3):
            wall(side * 5.25, i * 3.2, 1.51, 0.11, 1.15, 1.24)
        for y in (-4.8, -1.6, 1.6, 4.8):
            lamp(scene, 'Window', (side * 5.19, y, 1.52), (-side, 0, 0),
                 (0.78, 0.89, 1), 14 if side < 0 else 6, (1.92, 1.18))
            for sign in (-1, 1):
                wall(side * 5.25, y + sign * 0.35, 1.51, 0.09, 0.072, 1.24)
    wall(0, 0, 2.95, 10.6, 13, 0.12)
    lamp(scene, 'Soft ceiling', (0, 0, 2.85), (0, 0, -1), (1, 0.955, 0.86), 244, (9.6, 12.4))
    lamp(scene, 'Morning', (-9, 2, 6), (1, -0.41, -0.51), (1, 0.87, 0.66), 7.2)
    scene.camera = link(scene, 'Light field', bpy.data.cameras.new('Ortho'))
    if walls:
        # Frame, door and baseboard occlusion on the two end walls.
        for side in (-1, 1):
            wall(0, side * 6.339, 2.704, 10.4, 0.103, 0.294)
            wall(0, side * 6.346, 0.105, 10.3, 0.11, 0.21)
            wall(-1.92 if side == 1 else 0.12, side * 6.328, 1.12, 1.215, 0.145, 2.24)
            for i in range(-2, 3):
                wall(side * 5.154, i * 3.2, 1.34, 0.17, 0.174, 2.68)
            for y in (-4.8, -1.6, 1.6, 4.8):
                wall(side * 5.102, y, 0.824, 0.238, 2.32, 0.056)
    return scene, tops, receiver


def light_maps(output):
    batches = json.loads((output / 'geometry.json').read_text())
    scene, tops, receiver = office(batches)
    scene.camera.location = (0, 0, 8)
    render(scene, output / 'floor.jpg', 832, 1024, 12.8)
    for top in tops:
        top.visible_camera = True
        top.data.materials[0] = receiver
    render(scene, output / 'desks.jpg', 832, 1024, 12.8)

    scene, _, _ = office(batches, walls=True)
    scene.camera.location = (0, 0, 1.43)
    for filename, angle in [('front.jpg', 0), ('rear.jpg', math.pi)]:
        scene.camera.rotation_euler = (math.pi / 2, 0, angle)
        render(scene, output / filename, 640, 176, 10.4)


def oak_grain(output):
    scene = new_scene(4, quality=91)
    scene.cycles.use_denoising = False
    bpy.ops.object.camera_add(location=(0, 0, 4))
    scene.camera = bpy.context.object
    bpy.ops.mesh.primitive_plane_add(size=2)
    material = bpy.data.materials.new('Honey oak')
    bpy.context.object.data.materials.append(material)
    tree = material.node_tree
    connect = tree.links.new

    def scale(value, factors):
        node = tree.nodes.new('ShaderNodeVectorMath')
        node.operation = 'MULTIPLY'
        connect(value, node.inputs[0])
        node.inputs[1].default_value = factors
        return node.outputs[0]

    def add(a, b):
        node = tree.nodes.new('ShaderNodeVectorMath')
        node.operation = 'ADD'
        connect(a, node.inputs[0])
        connect(b, node.inputs[1])
        return node.outputs[0]

    def noise(coords, detail, distortion):
        node = tree.nodes.new('ShaderNodeTexNoise')
        connect(coords, node.inputs['Vector'])
        node.inputs['Scale'].default_value = 1
        node.inputs['Detail'].default_value = detail
        node.inputs['Roughness'].default_value = 0.54
        node.inputs['Distortion'].default_value = distortion
        return node.outputs[0]

    uv = tree.nodes.new('ShaderNodeTexCoord').outputs['Generated']
    warp = noise(scale(uv, (14, 3, 1)), 3, 0.12)
    grain = add(uv, scale(warp, (0.029, 0.01, 0)))
    broad = noise(scale(grain, (102, 5, 1)), 3, 0.29)
    fine = noise(scale(grain, (460, 27, 1)), 2, 0.14)
    pores = noise(scale(uv, (980, 78, 1)), 2, 0.26)
    bands = add(scale(broad, (0.42,) * 3), scale(fine, (0.32,) * 3))
    mix = add(bands, scale(pores, (0.26,) * 3))
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    connect(mix, ramp.inputs[0])
    colors = ramp.color_ramp.elements
    colors[0].position = 0.33
    colors[0].color = (0.29, 0.114, 0.045, 1)
    colors[1].position = 0.66
    colors[1].color = (0.77, 0.48, 0.239, 1)
    colors.new(0.492).color = (0.57, 0.305, 0.134, 1)
    emission = tree.nodes.new('ShaderNodeEmission')
    connect(ramp.outputs[0], emission.inputs[0])
    connect(emission.outputs[0], tree.nodes['Material Output'].inputs['Surface'])
    render(scene, output / 'oak.jpg', 640, 1536, 2)


if __name__ == '__main__':
    directory = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
    light_maps(directory)
    oak_grain(directory)
