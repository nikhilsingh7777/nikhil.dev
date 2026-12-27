import bpy, math, os, json, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU';scene.cycles.samples=36;scene.cycles.use_denoising=False;scene.cycles.adaptive_threshold=.12;scene.cycles.sample_clamp_indirect=1.8;scene.cycles.max_bounces=3;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2;scene.cycles.transmission_bounces=1
scene.eevee.taa_render_samples=32
scene.render.resolution_x=1280;scene.render.resolution_y=810;scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.world.color=(.20,.20,.20)
# Studio physically based metal and glass.
def mat(name,col,metal=0,rough=.35):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*col,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
 return m
metal=mat('Space gray microbead anodized aluminum',(.22,.25,.27),.55,.36)
edge=mat('Diamond-cut aluminum rim',(.24,.27,.29),.60,.32)
dark=mat('Precision black insulating polymer',(.011,.016,.022),.20,.33)
keymat=mat('Matte charcoal keys',(.017,.021,.025),.03,.51)
padmat=mat('Trackpad glass',(.21,.24,.26),.34,.39)
blackglass=mat('Glossy display glass',(.002,.003,.005),.15,.13)
screenmat=mat('Display panel',(.008,.010,.013),.03,.29)
logo=mat('Polished reflective inlay',(.055,.065,.074),.65,.27)
textmat=mat('Key legends',(.6,.66,.73),.04,.5)
rubber=mat('Elastomer feet',(.018,.02,.025),.0,.7)

def cube(name,loc,scale,material,bev=.015,parent=None):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if bev:
  mod=o.modifiers.new('Precision chamfer','BEVEL');mod.width=bev;mod.segments=4
  mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True;mod.weight=50
 for p in o.data.polygons:p.use_smooth=True
 o.data.materials.append(material)
 if parent:o.parent=parent;o.location=loc
 return o

W=3.64;D=2.54
# One tapered milled aluminum enclosure, 4.1–16.1mm proportional.
def wedge():
 pts=[]
 for cx,cy,start in [(W/2-.08,D/2-.08,0),(-W/2+.08,D/2-.08,90),(-W/2+.08,-D/2+.08,180),(W/2-.08,-D/2+.08,270)]:
  for j in range(9):
   a=math.radians(start+j*90/8);pts.append((cx+.08*math.cos(a),cy+.08*math.sin(a)))
 n=len(pts);verts=[(x,y,.145) for x,y in pts]+[(x,y,.105-.100*(y+D/2)/D) for x,y in pts]
 faces=[tuple(range(n)),tuple(reversed(range(n,n*2)))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)]
 mesh=bpy.data.meshes.new('Milled wedge');mesh.from_pydata(verts,[],faces);mesh.update()
 ob=bpy.data.objects.new('Tapered one-piece aluminum chassis',mesh);bpy.context.collection.objects.link(ob);mesh.materials.append(metal)
 mod=ob.modifiers.new('Milled edge','BEVEL');mod.width=.012;mod.segments=4
 mod=ob.modifiers.new('Normals','WEIGHTED_NORMAL');mod.keep_sharp=True
 for po in mesh.polygons:po.use_smooth=True
wedge()
cube('Finger recess',(0,-D/2+.003,.141),(.48,.018,.009),dark,.004)
for x in [-1.4,1.4]:
 for y in [-.9,.94]:
  z=.105-.100*(y+D/2)/D
  cube('Recessed rubber foot',(x,y,z),(.21,.21,.012),rubber,.005)
cube('Flush hinge barrel',(0,1.19,.150),(3.48,.087,.057),dark,.018)
for y in [.70,.93]:
 cube('USB C socket',(-W/2+.002,y,.071),(.013,.157,.040),dark,.012)
cube('Headphone socket',(W/2-.001,.79,.081),(.014,.045,.045),dark,.012)
cube('Keyboard inset',(0,.29,.146),(2.91,1.27,.005),dark,.021)
for side in [-1,1]:
 for i in range(5):
  for j in range(27):
   cube('Fine speaker perforation',(side*(1.50+i*.047),-.31+j*.043,.145),(.010,.010,.003),dark,.003)
# Key geometry and legends, actual dimensions
rows=[
 ['esc','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12','◉'],
 ['~','1','2','3','4','5','6','7','8','9','0','-','=','delete'],
 ['tab','Q','W','E','R','T','Y','U','I','O','P','[',']','\\'],
 ['caps','A','S','D','F','G','H','J','K','L',';','\'','return'],
 ['shift','Z','X','C','V','B','N','M',',','.','/','shift'],
 ['fn','control','option','command','space','command','option','◀','▲','▶']
]
weights=[[1.25]+[1]*12+[1.25],[1]*13+[1.55],[1.35]+[1]*12+[1.2],[1.5]+[1]*11+[1.65],[1.8]+[1]*10+[1.85],[1,1.1,1.1,1.35,5.6,1.35,1.1,.7,.7,.7]]
# put legends on real individual rounded keys
def legend(txt,x,y,z,size=.049):
 if txt in ['space','◉','◀','▲','▶']:return
 cu=bpy.data.curves.new('Legend','FONT');cu.body=txt;cu.size=size;cu.align_x='CENTER';cu.align_y='CENTER'
 o=bpy.data.objects.new('Engraved '+txt,cu);bpy.context.collection.objects.link(o);o.location=(x,y,z);cu.materials.append(textmat)
for r,(labels,ws) in enumerate(zip(rows,weights)):
 y=.84-r*.205; total=sum(ws);sp=2.84/total;x0=-1.42
 for label,weight in zip(labels,ws):
  w=weight*sp;cx=x0+w/2;x0+=w
  ky=.13 if r==0 else .178
  cube('Key '+label,(cx,y,.157),(w-.014,ky,.018),keymat,.006)
  legend(label,cx,y,.168,.038 if len(label)>3 else .048)
cube('Trackpad hairline',(0,-.82,.146),(1.65,.685,.003),dark,.025)
cube('Flush trackpad glass',(0,-.82,.148),(1.631,.666,.004),padmat,.022)
hinge=bpy.data.objects.new('Lid hinge pivot',None);bpy.context.collection.objects.link(hinge);hinge.location=(0,1.222,.196)
L=2.46;LW=3.62
cube('Thin aluminum lid',(0,-L/2,0),(LW,L,.046),metal,.020,hinge)
cube('Black bezel and display glass',(0,-L/2,-.023),(LW-.026,L-.027,.009),blackglass,.004,hinge)
panelw=3.38;panelh=2.1125;screenY=-L/2-.008;screenZ=-.030
cube('Display active matrix',(0,screenY,screenZ),(panelw,panelh,.004),screenmat,.003,hinge)
cube('Centered webcam',(0,-L+.087,-.028),(.025,.025,.004),dark,.009,hinge)
# Logo: a polished familiar bitten-apple silhouette using a filled Bezier contour and leaf.
def logo_shape(name,pts,z):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='2D';cu.resolution_u=18;cu.fill_mode='BOTH'
 spl=cu.splines.new('BEZIER');spl.bezier_points.add(len(pts)-1)
 for bp,(x,y) in zip(spl.bezier_points,pts):
  bp.co=(x,y,0);bp.handle_left_type='AUTO';bp.handle_right_type='AUTO'
 spl.use_cyclic_u=True
 ob=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(ob);ob.parent=hinge;ob.location=(0,-L/2,z);cu.materials.append(logo)
 return ob
# Apple-like product emblem, carefully contoured with the characteristic bite and leaf.
logo_shape('Polished bitten apple body',[(-.005,.092),(-.082,.12),(-.152,.092),(-.185,.024),(-.178,-.059),(-.141,-.135),(-.087,-.181),(-.02,-.162),(.044,-.181),(.103,-.153),(.148,-.088),(.165,-.044),(.113,-.005),(.109,.054),(.143,.092),(.083,.122),(.031,.108)],.0235)
logo_shape('Polished apple leaf',[(.001,.13),(.018,.188),(.067,.225),(.103,.231),(.085,.177),(.046,.143)],.0235)
# Studio lights large softboxes for physically plausible reflections.
def area(name,loc,power,color,size,target=(0,0,.7),shape='DISK',sizey=3):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape=shape;o.data.size=size
 if shape=='RECTANGLE':o.data.size_y=sizey
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('Broad neutral overhead softbox',(0,-1,6),730,(.95,.97,1),5.1)
area('Vertical front softbox',(-4,-6,4.3),620,(.84,.92,1),4,'',) if False else None
area('Vertical front softbox',(-4,-6,4.3),620,(.84,.92,1),4)
area('Warm right rim',(4,2.5,3.4),720,(1,.91,.78),3.3)
area('Silver edge strip',(0,4.5,5),690,(.91,.96,1),4.4)
area('Front bevel bounce',(1,-5,1),160,(.98,.96,.95),2.2)
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=5.20
# Coordinate screen corners in local space; projected to CSS homography on the website.
out='/tmp/laptop-frames-v3';os.makedirs(out,exist_ok=True)
N=44
if '--' in sys.argv:
 args=sys.argv[sys.argv.index('--')+1:]
 indexes=[int(i) for i in args] if args else list(range(N+1))
else:indexes=list(range(N+1))
def setup(i):
 p=i/N
 # genuine 0° closed to 100° open; camera slowly lowers to frontal.
 v=p*p*(3-2*p);hinge.rotation_euler=(math.radians(-100)*v,0,0)
 # device initially angled slightly down to show the metal cover and lid logo;
 # ending in front elevation with a subtly visible top deck.
 z=3.75*(1-v)+1.63*v
 y=-7.9; x=.055*(1-v)
 cam.location=(x,y,z);target=Vector((0,.03,.48+(v*.67)))
 cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
 cam.data.ortho_scale=5.30-(.13*v)
 bpy.context.view_layer.update()
 # Top edge local y is farthest from hinge, bottom is nearest. Video overlay corners.
 coords=[]
 for xx,yy in [(-panelw/2,screenY-panelh/2),(panelw/2,screenY-panelh/2),(panelw/2,screenY+panelh/2),(-panelw/2,screenY+panelh/2)]:
  world=hinge.matrix_world@Vector((xx,yy,screenZ-.003))
  c=world_to_camera_view(scene,cam,world);coords.append([round(c.x,6),round(1-c.y,6)])
 normal=hinge.matrix_world.to_3x3()@Vector((0,0,-1))
 dir=(cam.location-(hinge.matrix_world@Vector((0,screenY,screenZ)))).normalized()
 visible=normal.dot(dir)
 return {'i':i,'corners':coords,'visibility':round(visible,4)}
frames=[setup(i) for i in range(N+1)]
open(out+'/corners.json','w').write(json.dumps(frames))
for i in indexes:
 setup(i);scene.render.filepath=out+f'/laptop-{i:03}.png'
 bpy.ops.render.render(write_still=True)
 print('RENDERED',i,flush=True)
