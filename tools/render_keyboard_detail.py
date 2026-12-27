"""Render a high-resolution detail layer registered to the existing typing camera.
Original models, camera movement, geometry, frame sequence, and animation stay unchanged.
Usage: blender -b -t 8 --python tools/render_keyboard_detail.py -- /tmp/keyboard-detail
Then run tools/encode_keyboard_detail.py on that directory.
"""
from pathlib import Path
import sys, json, math
base = Path(__file__).with_name('laptop_typing.py')
output_path = Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv and len(sys.argv)>sys.argv.index('--')+1 else Path('/tmp/keyboard-detail')
# The legacy model's optional arguments are integer frame numbers.
sys.argv = sys.argv[:sys.argv.index('--')] if '--' in sys.argv else sys.argv
exec(compile(base.read_text().split('frames=[typing_setup(i)')[0], str(base), 'exec'))
target = output_path
target.mkdir(parents=True, exist_ok=True)
W, H = 2560, 1620
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.resolution_percentage = 100
scene.cycles.samples = 72
scene.cycles.use_denoising = False
scene.cycles.adaptive_threshold = .07
scene.render.use_border = True
scene.render.use_crop_to_border = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.compression = 65
# Enhance physical key legends without changing key sizes or positions.
for ob in bpy.data.objects:
    if ob.type == 'FONT' and ob.name.startswith('Engraved '):
        ob.data.size *= 1.34 if len(ob.data.body) <= 3 else 1.27
for lab, code in [('◀','ArrowLeft'),('▲','ArrowUp'),('▼','ArrowDown'),('▶','ArrowRight')]:
    x, y, z = keys[code].location
    cu = bpy.data.curves.new('Precise arrow legend', 'FONT')
    cu.body = lab
    cu.size = .035
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    arrow = bpy.data.objects.new('Precision arrow '+lab, cu)
    bpy.context.collection.objects.link(arrow)
    arrow.location = (x, y, .168)
    cu.materials.append(textmat)
matnode = textmat.node_tree.nodes.get('Principled BSDF')
matnode.inputs['Base Color'].default_value = (.8,.83,.87,1)
matnode.inputs['Emission Color'].default_value = (.66,.7,.75,1)
matnode.inputs['Emission Strength'].default_value = .12
metadata = []
for i in range(1, N_TYPING + 1):
    geometry = typing_setup(i)
    points = [p for key in geometry['keys'].values() for p in key]
    x0 = max(0, math.floor((min(x for x,y in points)-.012)*W))
    x1 = min(W, math.ceil((max(x for x,y in points)+.012)*W))
    y0 = max(0, math.floor((min(y for x,y in points)-.009)*H))
    y1 = min(H, math.ceil((max(y for x,y in points)+.015)*H))
    # Small subpixel offset avoids float truncation at exact integer boundaries.
    scene.render.border_min_x = (x0+.01)/W
    scene.render.border_max_x = (x1+.01)/W
    scene.render.border_min_y = (H-y1+.01)/H
    scene.render.border_max_y = (H-y0+.01)/H
    name = f'keyboard-{i:02}'
    scene.render.filepath = str(target / (name+'.png'))
    bpy.ops.render.render(write_still=True)
    metadata.append(dict(pose=i, name=name, x=x0, y=y0, width=x1-x0, height=y1-y0))
    (target/'metadata.json').write_text(json.dumps(dict(width=W,height=H,frames=metadata)))
    print('KEYBOARD DETAIL RENDERED', i, flush=True)
