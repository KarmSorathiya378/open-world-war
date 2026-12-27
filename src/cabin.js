import * as T from 'three'
import { group, kit } from './rig.js'
import { V, maps } from './environment.js'
import { scale, deck } from './game.js'
import { clamp, mix } from './land.js'

const brass=0xc89142, gold=0xffcb6c,iron=0x21312f,oak=0x773b21,walnut=0x412317, ivory=0xffe3a8
function hoop(parent,x,y,z,r,width,color){
 const mesh=new T.Mesh(new T.TorusGeometry(r,width,8,48),new T.MeshStandardMaterial({color,metalness:.36,roughness:.35}))
 mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
function wheelhouse(g,size){
 const k=kit(),{box,cyl,ball}=k,a=2.18*size,b=2.31*size
 const plank=maps.wood.clone()
 plank.repeat.set(2,4)
 const floor=new T.Mesh(new T.BoxGeometry(2*a,.13,2*b),new T.MeshLambertMaterial({map:plank,color:0xe8bc92}))
 floor.position.y=-.065;floor.receiveShadow=true;g.add(floor)
 box(walnut,0,3.12,0,a*2,.1,b*2)
 for(let n=0;n<13;n++)box(n%2?0x74432c:0x653a28,0,3.04,(n-6)*b/6,2*a,.12,b/6-.018)
 for(const s of [-1,1]){
  for(const f of [-1,1]){
   box(walnut,a*s,1.54,b*f,.18,3.1,.19)
   box(oak,(a-.37)*s,2.64,b*f,.14,1.12,.22,0,0,-.79*s)
   for(const y of [.22,2.72])box(brass,a*s,y,b*f,.21,.08,.24)
  }
  // Side walls with working windows and exposed frames
  for(const h of [.44,2.81]){
   box(oak,s*a,h,0,.11,h<1?.88:.64,b*2)
   box(oak,0,h,s*b,a*2,h<1?.88:.64,.11)
  }
  for(const h of [.12,.83,2.46,2.94]){
   box(walnut,s*a,h,0,.19,.14,b*2)
   box(walnut,0,h,s*b,a*2,.14,.19)
   box(brass,0,h+.065,s*b,a*2,.02,.22)
   box(brass,s*a,h+.065,0,.22,.02,b*2)
  }
  for(const dx of [-.75,-.38,.38,.75])box(walnut,a*dx,1.64,b*s,.085,1.64,.14)
  for(const dz of [-.7,0,.7]){
   box(walnut,a*s,1.55,b*dz,.16,3,.15)
   box(walnut,0,2.92,b*dz,a*2,.19,.15)
  }
  // Hang lamps from the ceiling.
  for(const f of [-1,1]){
   const x=s*(a-.55),z=f*(b-.43)
   cyl(iron,x,2.69,z,.04,.76)
   cyl(0xffca69,x,2.29,z,.19,.33,'y','glow')
   for(const h of [2.08,2.48])cyl(brass,x,h,z,.32,.08)
   for(const dx of [-.103,.103])cyl(iron,x+dx,2.3,z,.017,.42)
  }
  // Port and starboard gunner consoles
  const x=(a-.31)*s,z=-.73*size
  box(iron,x,.48,z,.62,.96,1.34)
  box(brass,x,.98,z,.68,.06,1.38)
  box(iron,x,1.03,z,.6,.09,1.29)
  cyl(brass,x,1.17,z,.072,.28);ball(0xad3927,x,1.33,z,.14)
  for(let j=0;j<4;j++)cyl(j===0?0x86efb1:gold,x,1.1,z-.52+.08*j,.049,.05,'y','glow')
  for(let j=0;j<5;j++)cyl(iron,x+s*.22,1.34,z+.23+.064*j,.053,.6)
  // Bulkhead in front of the storage end of the cabin.
  box(walnut,1.19*s*size,2.58,.6*size,.16,1.16,.15)
  box(brass,1.19*s*size,2.01,.6*size,.18,.065,.18)
  box(walnut,s*(a-.51),1.49,b-.08,1.12,2.1,.17)
  for(const y of [.45,1.06,1.67,2.28])box(oak,s*(a-.52),y,b-.42,1.23,.078,.78)
 }
 box(iron,0,.031,0,2.16,.04,b*1.48)
 box(brass,0,.056,0,2.08,.018,b*1.46)
 box(0x743126,0,.069,0,1.98,.015,b*1.41)
 for(let i=-2;i<=2;i++)box(0xc5894e,0,.085,i*.54,.32,.014,.32,0,.785)
 // Aft gun station and storage
 box(iron,0,.55,b-.32,1.2,1.06,.64)
 box(brass,0,1.08,b-.32,1.25,.06,.71)
 cyl(brass,0,1.23,b-.31,.08,.34);ball(0xff5534,0,1.4,b-.3,.15)
 for(const s of [-1,1]){
  const x=s*(a-.45),z=1.39*size
  cyl(s>0?oak:iron,x,.56,z,.84,1.12)
  for(const h of [.12,.36,.9,1.09])cyl(brass,x,h,z,.89,.05)
  cyl(walnut,x,1.12,z,.81,.06)
 }
 for(let i=0;i<9;i++){
  const x=(i%3-1)*.2,z=(Math.floor(i/3)-1)*.2
  ball(i%3?0xbb3821:0x97b141,a-.45+x,1.22,1.39*size+z,.195,.17,.18)
  cyl(brass,-a+.45+x,1.34,1.39*size+z,.139,.39)
  ball(iron,-a+.45+x,1.55,1.39*size+z,.133,.18,.133)
 }
 for(let i=0;i<15;i++){
  const x=a-.13-(i%5)*.21,y=.67+.61*Math.floor(i/5)
  cyl(i%2?0x2c6351:0x985232,x,y,b-.41,.16,.34)
  cyl(gold,x,y+.195,b-.41,.084,.09)
  cyl(ivory,x,y+.014,b-.41,.165,.09)
  ball(iron,-x,y-.03,b-.41,.19)
 }
 // Riveted dashboard and gauges
 const wz=-1.55*size
 box(walnut,0,.43,wz-.38,2.66,.78,.68)
 box(0x24504d,0,.68,wz-.29,2.59,.62,.58)
 box(oak,0,1.02,wz-.28,2.79,.125,.78)
 for(const s of [-1,1]){
  for(const x of [.69,1.035]){
   cyl(iron,s*x,1.195,wz-.14,.332,.22,'z')
   cyl(brass,s*x,1.195,wz-.012,.30,.08,'z')
   cyl(0xffedba,s*x,1.195,wz+.04,.246,.035,'z','glow')
   for(let j=-5;j<=5;j++)box(iron,x*s+Math.sin(j*.45)*.094,1.195+Math.cos(j*.45)*.094,wz+.064,.008,.026,.01,0,0,-j*.45)
   box(0x7b251c,x*s+.02*s,1.225,wz+.08,.016,.104,.014,0,0,-.56*s)
  }
 }
 cyl(iron,0,1.13,wz,.31,.46,'z')
 k.finish(g)
 const wheel=group(g,0,1.13,wz+.18)
 hoop(wheel,0,0,0,.408,.043,oak);hoop(wheel,0,0,.031,.407,.013,brass)
 const parts=kit()
 for(let i=0;i<8;i++){
  const r=i*Math.PI/4
  parts.box(0x844b26,.29*Math.sin(r),.29*Math.cos(r),0,.043,.54,.051,0,0,-r)
  parts.ball(gold,.388*Math.sin(r),.388*Math.cos(r),.022,.062)
  parts.ball(oak,.555*Math.sin(r),.555*Math.cos(r),0,.073)
 }
 parts.cyl(brass,0,0,0,.232,.14,'z');parts.cyl(walnut,0,0,.083,.17,.06,'z');parts.cyl(gold,0,0,.127,.093,.05,'z')
 parts.finish(wheel)
 return wheel
}

function pilot(parent,id){
 const body=group(parent),k=kit(),coat=[0x264b52,0x824538,0x586841,0x3e5777][(id-1)%4],skin=0xbd7750
 k.ball(coat,0,1.13,0,.57,.79,.379)
 k.cyl(coat,0,.945,0,.45,.246)
 k.cyl(walnut,0,1.01,0,.46,.079)
 k.cyl(skin,0,1.48,0,.171,.25)
 k.ball(skin,0,1.626,0,.333,.398,.35)
 k.ball(0x37251f,0,1.684,.05,.383,.39,.316)
 k.ball(0x37251f,0,1.535,.123,.212,.26,.183)
 k.cyl(iron,0,1.75,0,.46,.05)
 k.cyl(coat,0,1.818,0,.394,.125)
 k.cyl(brass,0,1.79,0,.411,.043)
 k.cyl(0x984426,0,1.432,0,.391,.093)
 k.box(oak,0,1.201,.188,.362,.41,.127)
 k.box(brass,0,1.232,.268,.281,.047,.035)
 const limbs=[]
 for(const s of [-1,1]){
  k.ball(iron,s*.066,1.644,-.157,.034)
  k.box(0x603720,.16*s,1.23,.13,.063,.45,.084,0,0,-.21*s)
  const arm=group(body,.271*s,1.357,0),leg=group(body,.121*s,.893,0),a=kit(),l=kit()
  a.ball(coat,0,-.205,0,.187,.555,.19)
  a.cyl(coat,0,-.494,0,.143,.291)
  a.cyl(brass,0,-.585,0,.149,.038)
  a.ball(skin,0,-.7,0,.14,.196,.17);a.finish(arm)
  l.cyl(0x383638,0,-.28,0,.199,.646)
  l.cyl(walnut,0,-.658,0,.187,.39)
  l.box(0x2a1c16,0,-.795,-.046,.18,.157,.291)
  l.finish(leg);limbs.push({arm,leg,s})
 }
 k.finish(body)
 return {body,limbs}
}
export class Cabin{
 constructor(scene){
  this.root=group(scene);this.rooms=new Map();this.people=new Map()
  this.light=new T.PointLight(0xffc48c,12,8,1.65)
  this.light.position.set(0,2.58,0);this.root.add(this.light)
  this.root.visible=false
 }
 show(camera,p,people,me,view,angle,pitch,time,dt){
  const g=this.root,sz=scale(p),walk=me.seat==='walk',third=view==='person'
  g.visible=true
  if(!this.rooms.has(p.size)){
   const room=group(g)
   this.rooms.set(p.size,{room,wheel:wheelhouse(room,sz)})
  }
  for(const [id,v] of this.rooms)v.room.visible=id===p.size
  const wheel=this.rooms.get(p.size).wheel
  wheel.rotation.z=mix(wheel.rotation.z,-p.turn*1.21,1-Math.exp(-dt*7))
  const sway=Math.min(1,Math.abs(p.vel)*.25)
  g.position.set(p.x,deck(p)+.23+.047*sway*Math.sin(time*5),p.z)
  g.rotation.set(0,-p.yaw,-.018*p.turn,'YXZ')
  for(const actor of this.people.values())actor.body.visible=false
  for(const u of people){
   if(!this.people.has(u.id))this.people.set(u.id,pilot(g,u.id))
   const model=this.people.get(u.id)
   model.body.visible=u.id!==me.id||third
   model.body.position.set(u.x*sz,.077,u.z*sz)
   model.body.rotation.y=u.id===me.id?-angle:-u.look
   for(const {arm,leg,s} of model.limbs){
    const stride=u.walking?Math.sin(time*10)*s:0
    leg.rotation.x=.54*stride
    arm.rotation.x=u.seat==='walk'?-.46*stride:u.seat==='helm'?1.38+s*wheel.rotation.z*.24:1.06
   }
  }
  g.updateMatrixWorld()
  const x=me.x*sz,z=me.z*sz
  const facing=V(Math.sin(angle),0,-Math.cos(angle))
  let eye,aim
  if(third){
   const back=facing.clone().multiplyScalar(-1)
   const d=Math.min(2.29,(2.13*sz-Math.sign(back.x)*x)/Math.max(.001,Math.abs(back.x)),(2.21*sz-Math.sign(back.z)*z)/Math.max(.001,Math.abs(back.z)))
   eye=V(x,2.37,z).addScaledVector(back,d)
   aim=V(x,1.08+pitch,z).addScaledVector(facing,.93)
   if(d<.8)this.people.get(me.id).body.visible=false
  }else{
   eye=V(x,walk?1.72:1.66,z)
   aim=eye.clone().add(facing);aim.y+=Math.tan(clamp(pitch-(walk?0:.144),-.95,.85))
  }
  camera.fov=third?71:79
  camera.position.copy(g.localToWorld(eye))
  camera.lookAt(g.localToWorld(aim));camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
}
