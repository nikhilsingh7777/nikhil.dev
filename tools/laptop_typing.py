"""Render the separate elevated typing-camera sequence and project real key tops.
Run: blender -b -t 8 --python tools/laptop_typing.py -- [frame numbers]
The first image uses the already rendered fully-open Phase 5 frame.
"""
from pathlib import Path
import sys, json, math, os
source=Path(__file__).with_name('laptop_model.py').read_text()
exec(compile(source.split('frames=[setup(i)')[0],str(Path(__file__).with_name('laptop_model.py')),'exec'))
out=str(Path(__file__).resolve().parents[1]/'dist/assets/typing')
os.makedirs(out,exist_ok=True)
# Preserve the existing keyboard chassis and QWERTY layout. Improve the physical
# arrow cluster: left/right half-height and vertically stacked up/down.
for label in ['◀','▲','▶']:
    ob=bpy.data.objects.get('Key '+label)
    if not ob: continue
    cx,cy,cz=ob.location
    w=ob.dimensions.x
    bpy.data.objects.remove(ob,do_unlink=True)
    if label=='▲':
        for lab,offset in [('▲',.050),('▼',-.050)]:
            cube('Key '+lab,(cx,cy+offset,cz),(w,.077,.018),keymat,.004)
            legend(lab,cx,cy+offset,.168,.026)
    else:
        cube('Key '+label,(cx,cy-.05,cz),(w,.077,.018),keymat,.004)
# Match physical KeyboardEvent.code values to 3D key caps.
row_codes=[
 ['Escape']+[f'F{i}' for i in range(1,13)]+['Power'],
 ['Backquote']+[f'Digit{i}' for i in '1234567890']+['Minus','Equal','Backspace'],
 ['Tab']+[f'Key{i}' for i in 'QWERTYUIOP']+['BracketLeft','BracketRight','Backslash'],
 ['CapsLock']+[f'Key{i}' for i in 'ASDFGHJKL']+['Semicolon','Quote','Enter'],
 ['ShiftLeft']+[f'Key{i}' for i in 'ZXCVBNM']+['Comma','Period','Slash','ShiftRight'],
 ['Fn','ControlLeft','AltLeft','MetaLeft','Space','MetaRight','AltRight','ArrowLeft','ArrowUp','ArrowRight']
]
keys={}
for labels,codes in zip(rows,row_codes):
    for lab,code in zip(labels,codes):
        name='Key '+lab
        if code in ['ShiftRight','MetaRight','AltRight']: name+='.001'
        ob=bpy.data.objects.get(name)
        if ob: keys[code]=ob
keys['ArrowDown']=bpy.data.objects.get('Key ▼')
keys={k:v for k,v in keys.items() if v is not None}
# Same geometry, materials, studio lighting and optical geometry as the opener.
# At preview size 1024×648, 16-sample rendering gives compact assets.
scene.render.resolution_x=1024;scene.render.resolution_y=648
scene.cycles.samples=16
scene.cycles.use_denoising=False
scene.cycles.adaptive_threshold=.17
N_TYPING=12
def typing_setup(i):
    setup(N)
    p=i/N_TYPING
    cam.location=(0,-7.9,1.63+(4.95-1.63)*p)
    target=Vector((0,.03,1.15+.18*p))
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=5.17+.98*p
    bpy.context.view_layer.update()
    def project(v):
        c=world_to_camera_view(scene,cam,v)
        return [round(c.x,7),round(1-c.y,7)]
    quad=[project(hinge.matrix_world@Vector((xx,yy,screenZ-.003))) for xx,yy in [(-panelw/2,screenY-panelh/2),(panelw/2,screenY-panelh/2),(panelw/2,screenY+panelh/2),(-panelw/2,screenY+panelh/2)]]
    key_quads={}
    for code,ob in keys.items():
        x,y,z=ob.location;w,h,d=ob.dimensions
        key_quads[code]=[project(Vector((x+dx*w*.48,y+dy*h*.46,z+d/2))) for dx,dy in [(-1,1),(1,1),(1,-1),(-1,-1)]]
    return {'i':i,'corners':quad,'visibility':1,'keys':key_quads}
frames=[typing_setup(i) for i in range(N_TYPING+1)]
Path(out+'/typing-geometry.json').write_text(json.dumps(frames,separators=(',',':')))
# The phase-V final frame is pixel-identical at t=0.
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
indexes=[int(i) for i in args] if args else list(range(1,N_TYPING+1))
for i in indexes:
    typing_setup(i)
    scene.render.filepath=f'/tmp/nikhil-typing-{i:02}.png'
    bpy.ops.render.render(write_still=True)
    print('TYPING RENDERED',i,flush=True)
