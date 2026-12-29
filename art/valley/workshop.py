"""Blender source for the Kestrel and the riverside village.
Build from the repository root. Design coordinates use metres, Y up, bow toward -Z.
"""
import bpy
from mathutils import Vector as V
from math import sin, cos, pi, tau, sqrt
from pathlib import Path
from random import Random

HERE = Path(__file__).resolve().parent
OUT = HERE / 'exports'
OUT.mkdir(exist_ok=True)
rng = Random(92)
rand, pick = rng.uniform, rng.choice
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
materials = {}
def material(name, rough=.73, metallic=0, texture=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    graph = mat.node_tree
    shader = graph.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metallic
    if texture:
        paint = graph.nodes.new('ShaderNodeTexImage')
        paint.image = bpy.data.images.load(str(HERE / texture))
        graph.links.new(paint.outputs[0],shader.inputs[0])
    materials[name]=mat
    return name

wood=material('Raked cedar',.79,0,'cedar.png')
stone=material('Pigment',.84)
metal=material('Burnished',.36,.58)
light=material('Lamplight',.42)
leaf=material('Leaf',.9)
slate=material('Enamel',.48,.14)
oak='a45531'
dark='482b2c'
cedars=['a35330','be6a37','ac5425','93442a','dc8443']
ink='203140'
bronze='ba6a36'
gold='f3b458'
brass='ce8541'
jade='157374'
cream='ffdb91'
scarlet='bc3a2a'
iron='283845'
patina='307a78'
sun='ffb942'
sides=(-1,1)
up=V((0,1,0))
X=V((1,0,0))
Z=V((0,0,1))
def rgb(c,w=1):
    if not isinstance(c,str):return tuple(i*w for i in c)
    return tuple((int(c[i:i+2],16)/255.)**2.2*w for i in (0,2,4))
def begin(name):
    global verts, faces, uvs, colors, slots, ids, smooth, label
    verts=[];faces=[];uvs=[];colors=[];slots=[];ids=[];smooth=[];label=name

def vertex(p,c):
    verts.append((p[0],-p[2],p[1]))
    colors.append((*rgb(c),1.))
    return len(verts)-1

def face(vs,mat,uv=None,round=False):
    faces.append(vs)
    uvs.extend(uv or [(verts[i][0]+verts[i][1]*.27,verts[i][2]+verts[i][1]*.43) for i in vs])
    if mat not in slots:slots.append(mat)
    ids.append(slots.index(mat));smooth.append(round)

def finish():
    m=bpy.data.meshes.new(label)
    m.from_pydata(verts,[],faces)
    for mat in slots:m.materials.append(materials[mat])
    m.polygons.foreach_set('material_index',ids)
    m.polygons.foreach_set('use_smooth',smooth)
    m.uv_layers.new(name='Brush')
    m.uv_layers.active.data.foreach_set('uv',[a for uv in uvs for a in uv])
    tint=m.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='POINT')
    tint.data.foreach_set('color',[a for c in colors for a in c])
    m.color_attributes.active_color_index=0
    m.update()
    ob=bpy.data.objects.new(label,m)
    bpy.context.collection.objects.link(ob)
    print(label,len(verts),'vertices')
    return ob

# Loft skewed shoulders and inset end caps. The grain follows the length of each beam.
def loft(path,section,col,mat,axis=None,round=False,scale=1):
    points=[V(p[0]) for p in path]
    n=len(section)
    base=rand(0,.91)
    for i,(p,w,d,a) in enumerate(path):
        tangent=(points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        hint=axis if axis is not None else (X if abs(tangent.dot(X))<.86 else Z)
        v=tangent.cross(hint).normalized()
        u=v.cross(tangent).normalized()
        row=[vertex(V(p)+u*(x*w)+v*(y*d),rgb(col,a*f)) for x,y,f in section]
        if i==0:face(row[::-1],mat)
        else:
            lo=base+(i-1)*scale/(len(points)-1)
            hi=base+i*scale/(len(points)-1)
            for k in range(n):
                j=(k+1)%n
                b=(k%2)*.8
                face([prev[k],prev[j],row[j],row[k]],mat,[(lo,b),(lo,.83-b),(hi,.83-b),(hi,b)],round)
        prev=row
    face(row,mat)

def beam(p,q,w,d,col=oak,mat=wood,bevel=.13,axis=None):
    p=V(p);q=V(q)
    h=(q-p).normalized()*min(.42*(q-p).length,min(w,d)*bevel*.58)
    k=1-bevel
    section=[(-k,-1,.91),(k,-1,1),(1,-k,1.06),(1,k,.99),(k,1,1.18),(-k,1,1),(-1,k,1),(-1,-k,.84)]
    loft([(p,w*.445,d*.445,.7),(p+h,w*.5,d*.5,1.04),(q-h,w*.5,d*.5,1),(q,w*.445,d*.445,1.13)],section,col,mat,axis,False,1.5)
def box(p,dim,c=oak,mat=wood):
    axis=max(range(3),key=lambda i:dim[i])
    a=V((X,up,Z)[axis])
    b=V(p);idx=[i for i in range(3) if i!=axis]
    beam(b-a*dim[axis]/2,b+a*dim[axis]/2,dim[idx[0]],dim[idx[1]],c,mat,axis=(X,up,Z)[idx[0]])
def circle(n):
    return [(cos(i*tau/n),sin(i*tau/n),1) for i in range(n)]
def tube(points,r,c,mat=metal,n=8):
    sizes=r if isinstance(r,list) else [r]*len(points)
    loft([(p,v,v,.86 if i==0 else 1) for i,(p,v) in enumerate(zip(points,sizes))],circle(n),c,mat,round=True)
def rod(a,b,r,c=gold,m=metal,n=10):tube([a,b],r,c,m,n)
def turned(x,y,z,profile,c,m=metal,n=16):
    loft([((x,y+h,z),r,r,v) for h,r,v in profile],circle(n),c,m,round=True)
def hoop(p,r,w,c=gold,normal=Z,n=24):
    v=normal.cross(X if abs(normal.x)<.9 else up).normalized()
    u=v.cross(normal)
    tube([V(p)+r*(cos(tau*i/n)*u+sin(tau*i/n)*v) for i in range(n+1)],w,c,metal,6)
def blob(p,size,col,m=stone,n=9,h=5,noise=0,soft=True):
    x,y,z=p;w,d,l=size
    shape=[(cos(i*tau/n)*(1+rand(-noise,noise)),sin(i*tau/n)*(1+rand(-noise,noise)),rand(.87,1.11)) for i in range(n)]
    prof=[]
    for i in range(h+1):
        a=pi*(i/h-.5)
        k=max(.045,cos(a))*rand(1-noise*.47,1+noise*.47)
        prof.append(((x+noise*w*.42*sin(a),y+sin(a)*d,z),w*k,l*k,.79+.34*sin(a)))
    loft(prof,shape,col,m,round=soft)
def badge(x,y,z,r):
    rod((x,y,z-.06),(x,y,z),r,ink,slate,32)
    hoop((x,y,z),r,.07*r,gold)
    hoop((x,y,z+.01),r*.83,.022*r,brass)
    for i in range(8):
        a=tau*i/8
        length=(.78 if i%2==0 else .52)*r
        o=V((x,y,z+.025))
        u=V((cos(a),sin(a),0));v=V((-sin(a),cos(a),0))
        for s in sides:
            face([vertex(o,cream),vertex(o+length*u,cream),vertex(o+r*.17*(u+v*s),gold if s>0 else bronze)],metal)
    blob((x,y,z+.06),(r*.145,r*.145,.05),gold,metal)
def lamp(x,y,z,s):
    turned(x,y,z,[(a*s,r*s,1) for a,r in [(0,.12),(.04,.15),(.1,.14),(.32,.17),(.4,.12)]],sun,light,8)
    for h,r in [(0,.16),(.08,.15),(.33,.18),(.38,.19)]:
        rod((x,y+s*h,z),(x,y+s*(h+.035),z),s*r,ink,metal)
    for i in range(4):
        a=pi*i*.5+.7
        rod((x+.134*s*cos(a),y+.05*s,z+.134*s*sin(a)),(x+.163*s*cos(a),y+.37*s,z+.163*s*sin(a)),.014*s,brass)
    turned(x,y,z,[(.39*s,.19*s,.75),(.47*s,.067*s,1.2),(.5*s,.057*s,1)],brass)
    hoop((x,y+s*.53,z),.064*s,.013*s)
def save():
    bpy.context.scene.frame_set(1)
    bpy.ops.file.pack_all()
    for name in ['kingfisher','pathfinder']:
        for obj in bpy.context.scene.objects:
            obj.select_set((obj.name in ('Pathfinder','Courier'))==(name=='pathfinder'))
        bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,use_selection=True,export_apply=False,export_animations=name=='pathfinder',export_vertex_color='ACTIVE',export_image_format='AUTO')

    # Export in game-local space first, then lay out the editable assets for review.
    objects = bpy.context.scene.objects
    hero = objects['Kestrel']
    hero.select_set(True)
    bpy.context.view_layer.objects.active=hero
    row = 1
    for ob in objects:
        ob.select_set(ob == hero)
        if ob.parent or ob.name in ('Kestrel', 'Helm', 'Gauntlets'):
            continue
        if ob.name=='Crossing':
            ob.location=(32,22,0)
            continue
        ob.location=((row%6)*14,-(row//6)*14,0)
        row+=1
    for name in ('Helm', 'Gauntlets'):
        objects[name].location=objects['Wheelhouse'].location+V((0,1.649,1.13))
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'Stonepine.blend'),compress=True)
