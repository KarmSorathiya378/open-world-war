import * as T from 'three'
import {height,road,ease,noise,rng,clamp} from './land.js'

export const V=(x,y,z)=>new T.Vector3(x,y,z)
const color=hex=>new T.Color(hex)
const loader=new T.TextureLoader()
function load(file){
 const t=loader.load('./'+file+'.jpg')
 t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 return t
}
export const maps={grass:load('aerial_grass_rock'),dirt:load('dirt_aerial_02'),stone:load('rock_wall_08'),roof:load('red_slate_roof_tiles_01'),wood:load('brown_planks_04'),sky:load('sky')}
function ground(scene){
 const geo=new T.PlaneGeometry(1050,1050,640,640).rotateX(-Math.PI/2)
 const pos=geo.attributes.position,colors=[],uv=geo.attributes.uv
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),y=height(x,z)
  pos.setY(i,y);uv.setXY(i,x,z)
  const d=Math.abs(x-road(z)),forest=noise(.029*x+11,.029*z),v=noise(x*.093,z*.093)
  const path=1-ease(2.7,5.6,d+v*1.25)
  const c=color('#b2ad49').lerp(color('#649643'),forest).lerp(color('#3b7134'),v*.55)
  c.multiplyScalar(.55+.5*noise(x/14,z/14)+.16*v)
  c.lerp(color('#c59d73'),Math.max(path,1-ease(.25,2.3,y)))
  colors.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 const mat=new T.MeshLambertMaterial({vertexColors:true,map:maps.grass})
 mat.onBeforeCompile=s=>{
  s.uniforms.dirt={value:maps.dirt};s.uniforms.stone={value:maps.stone}
  s.fragmentShader='uniform sampler2D dirt, stone;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 st=vMapUv;
    vec3 grass=texture2D(map,st*.099).rgb;
    vec3 earth=texture2D(dirt,st*.083).rgb;
    vec3 stoneCol=texture2D(stone,st*.07).rgb;
    float path = smoothstep(.48,.84,vColor.r/(vColor.g+.01)-.43+grass.r*.85);
    float rocky = smoothstep(.15,.37,1.-(inverseTransformDirection(normalize(vNormal),viewMatrix).y)+earth.r*.7);
    diffuseColor.rgb*=mix(vec3(.23+grass.g*5.3+texture2D(map,st*.37).r*1.7), vec3(.27+earth.r*3.15),path);
    `).replace('#include <color_fragment>',`
    diffuseColor.rgb*=vColor.rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,stoneCol*2.2,rocky);
    `)
 }
 const g=new T.Mesh(geo,mat);g.receiveShadow=true;scene.add(g)
 return g
}
function ranges(scene){
 const n=780,k=94,verts=[],colors=[],indices=[]
 for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
  const a=i*Math.PI*2/n,r=405+j*6,x=Math.sin(a)*r,z=Math.cos(a)*r
  const ridged=f=>1-Math.abs(2*noise(x/f+8,z/f)-1)
  const base=48+140*ridged(211)+73*noise(x/80,z/84)
  const scale=ease(0,24,j)
  const y=-16+scale*(base*(.36+.58*ridged(79)) +ridged(21)*21+ridged(10)*7+Math.sin(a*18)*17) *(.48+j/k*.41)
  verts.push(x,y,z)
  const tint=color(0x455865).lerp(color(0x948b7a),ridged(36)).lerp(color(0xeaf4ff),ease(88,122,y+ridged(24)*31+ridged(9)*12))
  colors.push(...tint.toArray())
  if(i<n&&j<k){const h=i+(n+1)*j;indices.push(h,h+n+1,h+1,h+1,h+n+1,h+n+2)}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals()
 const mountains=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
 scene.add(mountains)
}
function water(scene){
 const material=new T.ShaderMaterial({uniforms:{time:{value:0},sky:{value:maps.sky}},vertexShader:`
 varying vec3 w;
 void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}
 `,fragmentShader:`
 uniform float time;uniform sampler2D sky;varying vec3 w;
 void main(){
 vec2 uv=w.xz;
 float wave=sin(uv.x*1.3+uv.y*3.+sin(uv.x*12.+uv.y*4.)+time)*.04+sin(uv.x*3.-uv.y*4.-time)*.032+sin(uv.x*6.+uv.y*13.+time*1.6)*.013;
 vec3 v=normalize(w-cameraPosition);
 vec3 n=normalize(vec3(wave,1.,wave*1.7));
 vec3 r=reflect(v,n);
 vec3 hue=texture2D(sky,vec2(atan(r.z,r.x)/6.283+.5,.5+asin(r.y)/3.14159)).rgb;
 float f=pow(1.-max(0.,dot(-v,n)),4.);
 vec3 c=mix(vec3(.014,.164,.18),hue*vec3(.53,.83,1.),f*.77);
 c+=vec3(1.,.87,.6)*pow(max(dot(r,normalize(vec3(-.7,.26,-.6))),0.),400.);
 c=mix(c,vec3(.53,.70,.8),smoothstep(60.,410.,distance(w,cameraPosition)));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`})
 const mesh=new T.Mesh(new T.PlaneGeometry(990,990).rotateX(-Math.PI/2),material)
 scene.add(mesh);return material.uniforms.time
}
// Build a cutout spruce from tiers of asymmetric, individually shaded boughs.
function spruce(seed){
 const r=rng(seed),canvas=document.createElement('canvas');canvas.width=384;canvas.height=768
 const c=canvas.getContext('2d')
 c.fillStyle='#65513c';c.beginPath();c.moveTo(192,0);c.lineTo(201,768);c.lineTo(182,768);c.fill()
 for(let j=0;j<58;j++){
  const t=1-j/59, y=t*644+10
  for(let s=0;s<6;s++){
   const angle=r()*6.28,dx=Math.cos(angle)*(28+t*161)*(.5+r()*.5),dy=17+t*62*r()+Math.sin(angle)*21
   const b=.45+r()*.33+(.28-.26*t)+Math.cos(angle)*.13
   for(let a=0;a<42;a++){
    const k=a/42,xx=192+dx*k,yy=y+dy*k-Math.pow(k,5)*25
    const width=(5+18*t)*(1-k*.44)
    const shade=b*(.63+r()*.57+.16*k)
    c.fillStyle=`rgb(${shade*89},${shade*118},${shade*74})`
    c.beginPath();c.moveTo(xx,yy-width*.53)
    c.lineTo(xx+(r()-.45)*width*2.5,yy+width*(.34+r()*1.34))
    c.lineTo(xx+width*(r()-.5),yy);c.fill()
   }
  }
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 return map
}
function plants(scene){
 const r=rng(224),trees=[[],[],[]],rocks=[],bushes=[]
 const dummy=new T.Object3D()
 for(let i=0;i<10700;i++){
  const x=(r()-.5)*890,z=(r()-.5)*890,y=height(x,z)
  const d=Math.abs(x-road(z))
  if(y<.2||d<5.4||Math.hypot(x,z)<18||Math.hypot(x,z)>540)continue
  if(Math.abs(x)<21&&z>0&&z<35)continue
  const patch=noise(x/52+3,z/52-6)+.33*noise(x/12,z/12)
  if(r()<.21){rocks.push([x,y,z,(.28+r()**3*3.1)*(y>18?1.9:1)])}
  else if(patch>.62&&r()<.87&&!(x<0&&x>-70&&z<0&&z>-50)){
   const h=(4+10*r())*(.64+.35*patch)
   trees[i%3].push([x,y,z,h])
  }else if(r()<.29)bushes.push([x,y,z,.35+r()*.9])
 }
 for(const [x,z,h] of [[-17,-8,12],[-19,-14,8],[-24,-12,13],[13,-18,11],[19,-13,15],[7,-24,9],[17,11,13],[-28,2,9],[-35,-44,13],[-38,-40,17],[6,-54,12]])trees[0].push([x,height(x,z),z,h])
 for(let i=0;i<3;i++){
  const list=trees[i]
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(.54,1).translate(0,.5,0),new T.MeshLambertMaterial({map:spruce(i+100),side:T.DoubleSide,alphaTest:.42}),list.length*3)
  // Upward normals keep the cards equally lit regardless of viewing angle.
  const normals=mesh.geometry.attributes.normal
  for(let j=0;j<normals.count;j++)normals.setXYZ(j,0,1,0)
  list.forEach(([x,y,z,h],idx)=>{
   const a=r()*3,c=color('#839e96').lerp(color('#dddf9c'),r()).multiplyScalar(.94+r()*.48)
   for(let j=0;j<3;j++){
    dummy.position.set(x,y-h*.07,z);dummy.scale.setScalar(h);dummy.rotation.set(0,a+j*Math.PI/3,0);dummy.updateMatrix()
    mesh.setMatrixAt(idx*3+j,dummy.matrix);mesh.setColorAt(idx*3+j,c)
   }
  })
  mesh.castShadow=true;scene.add(mesh)
 }
 for(let i=0;i<2100;i++){
  const x=(r()-.5)*106,z=(r()-.5)*108,y=height(x,z)
  if(y>.2&&Math.abs(x-road(z))>1.1)rocks.push([x,y,z,.035+.24*r()**4])
 }
 for(const [list,isRock] of [[rocks,true],[bushes,false]]){
  const mat=new T.MeshLambertMaterial({flatShading:true,map:isRock?maps.stone:null})
  const mesh=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),mat,list.length)
  list.forEach(([x,y,z,h],i)=>{
   dummy.position.set(x,y,z);dummy.scale.set(h,h*(.45+.64*r()),h*.8)
   dummy.rotation.set(r(),r()*6,r());dummy.updateMatrix()
   mesh.setMatrixAt(i,dummy.matrix)
   mesh.setColorAt(i,isRock?color(0xffffff).multiplyScalar(1.4+r()*2.8):color(0x536629).lerp(color(0x94a441),r()))
  })
  mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
 }
}

function meadow(scene){
 const geometry=new T.BufferGeometry(),pos=[],col=[],r=rng(651)
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const time={value:0}
 material.onBeforeCompile=s=>{
  s.uniforms.time=time
  s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=vec3(position);
    transformed.x+=.047*sin(position.x*.5+position.z*.8+time*2.)*color.r;
  `)
 }
 const mesh=new T.Mesh(geometry,material)
 mesh.receiveShadow=true;scene.add(mesh)
 let cx=Infinity,cz=Infinity
 function place(x,z){
  if(Math.hypot(cx-x,cz-z)<18)return
  cx=x;cz=z;pos.length=0;col.length=0
  for(let i=0;i<17500;i++){
   const a=x+110*(r()-.5),b=z+110*(r()-.5),h=height(a,b),d=Math.abs(a-road(b))
   if(h<.28||d<2.8+r()*1.8)continue
   const patch=noise(a*.35,b*.35),len=(.12+r()*.35)*(.52+patch)
   const tint=color(0xe4cc58).lerp(color(0x88b234),noise(a/12+3,b/12)).multiplyScalar(.55+r()*.7)
   const flower=r()<.10&&patch>.42?color([0xffd037,0xfff5d4,0xfffcdf,0xf7c434,0xc8a3ff][Math.floor(r()*5)]).multiplyScalar(1.7):null
   for(let j=0;j<6;j++){
    const f=a+r()*.48-.24,g=b+r()*.48-.24,l=len*(.48+r()),u=r()*6.28,dx=.04*Math.cos(u),dz=.04*Math.sin(u)
    pos.push(f-dx,h-.066,g-dz, f+dx,h-.066,g+dz, f+dz*3,h+l,g+dx*2)
    col.push(tint.r*.24,tint.g*.26,tint.b*.32,tint.r*.32,tint.g*.32,tint.b*.32,tint.r,tint.g,tint.b)
    if(flower&&j<2){
     const k=f+dz*3,m=g+dx*2,y=h+l
     pos.push(k-.065,y,m,k+.07,y+.04,m,k,y+.09,m-.04,k,y+.11,m-.065,k-.04,y+.01,m,k+.05,y+.05,m+.08)
     for(let c=0;c<6;c++)col.push(flower.r,flower.g,flower.b)
    }
   }
  }
  geometry.dispose()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('color',new T.Float32BufferAttribute(col,3))
  const normals=new Float32Array(pos.length)
  for(let i=1;i<normals.length;i+=3)normals[i]=1
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3));geometry.computeBoundingSphere()
 }
 return {mesh,time,place}
}
function village(scene){
 const dummy=new T.Object3D(),mills=[]
 const items=[]
 function beam(x,y,z,w,h,d,a=0,c=0x624534,rot=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,a,rot);dummy.updateMatrix()
  items.push([dummy.matrix.clone(),color(c)])
 }
 for(const [X,Z] of [[-36,-86],[22,-124],[115,83],[-162,135],[85,-240]]){
  const y=height(X,Z)
  if(y<.5)continue
  const mill=new T.Mesh(new T.CylinderGeometry(2,3.5,11,12),new T.MeshLambertMaterial({color:0xf5ebc4}))
  mill.position.set(X,y+4.5,Z);scene.add(mill);mill.castShadow=true
  const roof=new T.Mesh(new T.ConeGeometry(3.2,4,12),new T.MeshLambertMaterial({color:0x9a4530}))
  roof.position.set(X,y+12,Z);scene.add(roof)
  const rotor=new T.Group();rotor.position.set(X,y+8,Z+2.9);scene.add(rotor);mills.push(rotor)
  for(let i=0;i<4;i++){
   const arm=new T.Group();arm.rotation.z=i*Math.PI/2;rotor.add(arm)
   const spar=new T.Mesh(new T.BoxGeometry(.23,7,.18),new T.MeshLambertMaterial({color:0x593729}));spar.position.y=3.5;arm.add(spar)
   const canvas=new T.Mesh(new T.BoxGeometry(1.3,5,.1),new T.MeshLambertMaterial({color:0xffedbb}));canvas.position.set(.7,4.4,0);arm.add(canvas)
  }
  for(const [dx,dz] of [[9,6],[13,-9],[-11,-8]]){
   const x=X+dx,z=Z+dz,h=height(x,z)
   if(h<.4)continue
   beam(x,h+1,z,6,4.8,7,0,0xc39267)
   for(const s of [-1,1]){
    beam(x+s*1.65,h+4.3,z,4.2,.4,8,0,0xa6462c,-s*.56)
    beam(x+s*1.6,h+2,z+3.54,.95,1.3,.16,0,0xffd463)
   }
  }
 }
 for(let i=-120;i<121;i++){
  const z=i*3
  if(Math.sin(z*.085)>.13||Math.abs(z)<8)continue
  const x=road(z)+6.5,y=height(x,z),x2=road(z+3)+6.5,y2=height(x2,z+3)
  beam(x,y+.54,z,.2,1.55,.21)
  for(const h of [.55,1.09])beam((x+x2)/2,(y+y2)/2+h,z+1.5,.16,.18,Math.hypot(3,x-x2)+.2,Math.atan2(x2-x,3),0x946644)
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),items.length)
 items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
 return mills
}
export function landscape(scene){
 const sky=new T.Mesh(new T.SphereGeometry(1360,48,36),new T.MeshBasicMaterial({map:maps.sky,side:T.BackSide,fog:false}))
 sky.rotation.y=2.2;scene.add(sky)
 scene.fog=new T.FogExp2(0xaccfe5,.0022)
 const hemi=new T.HemisphereLight(0xc1dcff,0xccab92,1.42)
 const sun=new T.DirectionalLight(0xffe0ac,2.75)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:2,far:220})
 sun.shadow.normalBias=.036;sun.shadow.bias=-.00023;sun.shadow.radius=2
 scene.add(hemi,sun,sun.target)
 const groundMesh=ground(scene)
 ranges(scene);plants(scene)
 const waves=water(scene),grass=meadow(scene),mills=village(scene)
 return {groundMesh,update(p,t,settings){
  sun.position.set(p.x-58,66,p.z+58);sun.target.position.set(p.x,0,p.z)
  sky.position.set(p.x,-30,p.z);waves.value=grass.time.value=t
  grass.mesh.visible=settings.quality!==0
  if(grass.mesh.visible)grass.place(p.x,p.z)
  for(const m of mills)m.rotation.z=t*.35
  const late=settings.sunset
  sun.color.set(late?0xff9f58:0xffe0ac);sun.position.y=late?25:66
  hemi.intensity=late?1.05:1.42;hemi.color.set(late?0xd1bdfe:0xc1dcff)
  scene.fog.color.set(late?0xf5b090:0xb8d6e7);sky.material.color.set(late?0xffad88:0xffffff)
 }}
}
