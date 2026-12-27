"""Render the outer-shell refinement at the same original opening camera poses.
The original Blender model, its animated transforms, and existing frames are
retained. Only the temporary render's material finish and sample count change.
Usage: blender -b -t 8 --python-exit-code 1 --python tools/render_shell_detail.py -- /tmp/nikhil-shell [frame numbers]
"""
from pathlib import Path
import math, sys
source = Path(__file__).with_name('laptop_model.py')
options = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
target = Path(options[0]) if options else Path('/tmp/nikhil-shell')
frames_to_render = [int(i) for i in options[1:]] or list(range(16))
target.mkdir(parents=True, exist_ok=True)
# The original scene accepts integer frame arguments, so isolate our own CLI.
sys.argv = sys.argv[:sys.argv.index('--')] if '--' in sys.argv else sys.argv
exec(compile(source.read_text().split('frames=[setup(i)')[0], str(source), 'exec'))
scene.render.resolution_x = 1536
scene.render.resolution_y = 972
scene.render.resolution_percentage = 100
scene.cycles.samples = 88
scene.cycles.adaptive_threshold = .075
scene.render.use_border = True
scene.render.use_crop_to_border = False
scene.render.image_settings.compression = 60

# Keep the same aluminum enclosure geometry, but make the lid a separate
# material so that the unchanged open and typing scenes match as before.
lid = bpy.data.objects.get('Thin aluminum lid')
lid_finish = metal.copy()
lid_finish.name = 'Fine satin bead-blasted aluminium — outer lid'
lid.data.materials[0] = lid_finish
def bsdf(material):
    return material.node_tree.nodes.get('Principled BSDF')
def mix(a, b, amount):
    return tuple((1-amount)*x+amount*y for x,y in zip(a,b))
# Microscopic, non-directional variation in roughness — no added geometry.
nodes = lid_finish.node_tree.nodes
links = lid_finish.node_tree.links
tex = nodes.new('ShaderNodeTexNoise')
tex.inputs['Scale'].default_value=165
tex.inputs['Detail'].default_value=2.0
ramp = nodes.new('ShaderNodeMapRange')
ramp.inputs['From Min'].default_value=0
ramp.inputs['From Max'].default_value=1
links.new(tex.outputs['Fac'],ramp.inputs['Value'])
links.new(ramp.outputs['Result'],bsdf(lid_finish).inputs['Roughness'])
def finish(i):
    # Ease the chassis back to its original exact material as the lid opens.
    t=max(0,min(1,(i-6)/9))
    fade=1-(t*t*(3-2*t))
    bsdf(metal).inputs['Base Color'].default_value=mix((.22,.25,.27,1),(.19,.216,.24,1),fade)
    bsdf(metal).inputs['Metallic'].default_value=.55+.13*fade
    bsdf(metal).inputs['Roughness'].default_value=.36-.045*fade
    bsdf(edge).inputs['Metallic'].default_value=.60+.12*fade
    bsdf(edge).inputs['Roughness'].default_value=.32-.055*fade
    bsdf(lid_finish).inputs['Base Color'].default_value=mix((.22,.25,.27,1),(.18,.205,.226,1),fade)
    bsdf(lid_finish).inputs['Metallic'].default_value=.55+.19*fade
    ramp.inputs['To Min'].default_value=.36-.085*fade
    ramp.inputs['To Max'].default_value=.36-.035*fade
    bsdf(logo).inputs['Base Color'].default_value=mix((.055,.065,.074,1),(.04,.047,.055,1),fade)
    bsdf(logo).inputs['Metallic'].default_value=.65+.14*fade
    bsdf(logo).inputs['Roughness'].default_value=.27-.08*fade

def render_bounds():
    # Every part of the original laptop stays inside the rendered region.
    points=[]
    for ob in bpy.context.scene.objects:
        if ob.type not in {'MESH','CURVE','FONT'}:continue
        for corner in ob.bound_box:
            points.append(world_to_camera_view(scene,cam,ob.matrix_world@Vector(corner)))
    margin=.035
    scene.render.border_min_x=max(0,min(p.x for p in points)-margin)
    scene.render.border_max_x=min(1,max(p.x for p in points)+margin)
    scene.render.border_min_y=max(0,min(p.y for p in points)-margin)
    scene.render.border_max_y=min(1,max(p.y for p in points)+margin)
for i in frames_to_render:
    setup(i)
    finish(i)
    bpy.context.view_layer.update()
    render_bounds()
    scene.render.filepath=str(target/f'shell-{i:03}.png')
    bpy.ops.render.render(write_still=True)
    print('SHELL DETAIL RENDERED',i,flush=True)
