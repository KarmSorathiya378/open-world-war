"""Tailor the existing mechanic into the Kestrel's pathfinder, with a rest action.
Preserve joint pivots so hand and boot targets can still be solved on a moving deck.
"""
import json
pattern=json.loads((HERE/'pattern.json').read_text())
rig=pattern['rig']
def local(p):return V((p[0],-p[2],p[1]))
begin('Pathfinder')
weights=[]
for i in range(len(pattern['position'])//3):
    p=pattern['position'][i*3:i*3+3]
    c=pattern['color'][i*3:i*3+3]
    if c[1]>c[0]*1.35 and c[1]>.03:
        c=(c[0]*.78,c[1]*1.24,c[2]*1.46)
    vertex(p,c)
    weights.append([(int(pattern['skinIndex'][i*4+j]),pattern['skinWeight'][i*4+j]) for j in range(2) if pattern['skinWeight'][i*4+j]>0])
for i in range(0,len(pattern['indices']),3):
    face(pattern['indices'][i:i+3],stone,round=True)
def attach(name):
    i=next(i for i,b in enumerate(rig) if b['name']==name)
    weights.extend([[(i,1.)]]*(len(verts)-len(weights)))
def plait(x,y,z,c,r):
    for k in range(8):
        blob((x+.008*sin(k*1.8),y-k*.022,z+.01*cos(k*1.8)),(r,.025,r*.88),c,stone,7,4,.11)
    rod((x,y-.145,z),(x,y-.17,z),r*1.072,'c89737',stone)

# Weathered helmet band and long split feather.
hoop((0,1.695,.012),.151,.014,'c47a31',up)
tube([(.119,1.645,.082),(.171,1.769,.13),(.225,1.88,.196),(.228,1.951,.23)],[.009,.009,.007,.002],cream,stone)
for i in range(10):
    t=i*.1
    origin=V((.126+t*.108,1.695+t*.242,.103+t*.121))
    for s in sides:
        end=origin+V((s*.054*sin(pi*(t+.074)),.053,.024))
        face([vertex(origin,'9b271b'),vertex(end,'ffb331' if i>6 else 'fa5422'),vertex(origin+V((.011,.032,.017)),'ef5937')],stone)
plait(-.13,1.62,.093,'6e3022',.022)
plait(.121,1.62,.103,'854a2c',.024)
attach('Head')
# Draped, panelled shoulder cape and its gold piping.
section=circle(32)
prof=[(1.384,.247,.163),(1.398,.24,.155),(1.428,.209,.158),(1.474,.18,.159),(1.511,.152,.135)]
loft([((0,h,.003),w,r,t) for (h,w,r),t in zip(prof,(.66,1.1,.94,1.28,.95))],section,'ba3321',stone,round=True)
for s in sides:
    tube([(s*.128,1.478,.108),(s*.221,1.419,.089),(s*.261,1.376,.046)],.009,'fc9b52',stone)
    for i in range(7):
        rod((s*.088,1.105+i*.019,.348),(s*.087,1.114+i*.019,.348),.0028,cream,stone,5)
    tube([(s*.178,1.096,.311),(s*.186,1.132,.337),(s*.186,1.286,.304)],.007,'efc380',stone,6)
rod((-.177,1.41,.283),(.18,1.41,.283),.057,'a54129',stone,14)
for s in sides:rod((s*.101,1.41,.283),(s*.13,1.41,.283),.06,'583725',stone)
# Embroidered eight-point wind rose on the satchel.
for i in range(8):
    a=i*pi/4
    p=V((0,1.308,.384))
    f=V((sin(a),cos(a),0))
    r=V((cos(a),-sin(a),0))
    face([vertex(p-r*.012,cream),vertex(p+f*(.058 if i%2==0 else .032),gold),vertex(p+r*.012,brass)],stone)
attach('Spine')
for sign,side in [(-1,'L'),(1,'R')]:
    x=sign*.232
    loft([((x,h,0),r,r*1.04,f) for h,r,f in [(1.349,.098,.52),(1.358,.103,.9),(1.378,.104,1.24),(1.433,.101,.9),(1.483,.083,1.22),(1.508,.046,1.42)]],circle(14),'994126',stone,round=True)
    rod((x,1.35,0),(x,1.366,0),.106,brass,stone)
    attach('UpperArm.'+side)
    for y in (.247,.282):
        rod((sign*.103,y,0),(sign*.103,y+.021,0),.086,'8d5633',stone)
    attach('Shin.'+side)
ob=finish()
# Align the local bone axes to the exported Y-up pose. All rotations are additive
# to the same identity bind orientation used by the two-bone IK solver.
arm=bpy.data.armatures.new('Courier joints')
skeleton=bpy.data.objects.new('Courier',arm)
bpy.context.collection.objects.link(skeleton)
bpy.context.view_layer.objects.active=skeleton
skeleton.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for definition in rig:
    bone=arm.edit_bones.new(definition['name'])
    bone.head=local(definition['position'])
    bone.tail=bone.head+V((0,0,.064))
    if definition['parent']:bone.parent=arm.edit_bones[definition['parent']]
bpy.ops.object.mode_set(mode='OBJECT')
groups=[ob.vertex_groups.new(name=d['name']) for d in rig]
for i,pairs in enumerate(weights):
    for j,w in pairs:groups[j].add([i],w,'REPLACE')
ob.parent=skeleton
mod=ob.modifiers.new('Courier skin','ARMATURE')
mod.object=skeleton
# The lookout looks across the river, then shifts weight before turning back.
bpy.context.scene.render.fps=24
bpy.context.scene.frame_end=97
for i,nod,yaw,lean in [(1,0,0,0),(19,.013,.05,.016),(38,.055,.299,-.032),(53,.017,.245,-.021),(71,-.037,-.116,.027),(87,-.014,-.057,.008),(97,0,0,0)]:
    for name,pose in [('Head',(nod,yaw,-lean)),('Spine',(-nod*.33,yaw*.24,lean)),('Scarf',(nod*1.56,-yaw*.5,lean*1.58))]:
        bone=skeleton.pose.bones[name]
        bone.rotation_mode='XYZ'
        bone.rotation_euler=pose
        bone.keyframe_insert('rotation_euler',frame=i)
skeleton.animation_data.action.name='Lookout'
bpy.context.scene.frame_set(1)
