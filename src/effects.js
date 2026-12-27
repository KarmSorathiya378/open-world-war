import * as T from 'three'
import {V} from './environment.js'
import {height,distance} from './land.js'
export function effects(scene,settings){
 let audio
 const unlock=()=>{
  if(!settings.sound)return
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume()
 }
 function sound(type,vol=1){
  if(!settings.sound||!audio)return
  const [hz,life,v]=({step:[85,.22,.14],servo:[94,2.9,.06],craft:[710,.17,.065],burst:[46,.49,.21],blast:[120,.34,.25],gun:[161,.11,.13]})[type]
  const t=audio.currentTime
  const src=audio.createOscillator(),amp=audio.createGain()
  src.type=type==='servo'?'triangle':'sine'
  src.frequency.setValueAtTime(hz,t);src.frequency.exponentialRampToValueAtTime(type==='craft'?980:hz*.25,t+life)
  amp.gain.setValueAtTime(v*vol,t);amp.gain.exponentialRampToValueAtTime(.0001,t+life)
  src.connect(amp).connect(audio.destination);src.start(t);src.stop(t+life)
  if(type==='craft')return
  const size=Math.floor(audio.sampleRate*life)
  const buf=audio.createBuffer(1,size,audio.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<size;i++)data[i]=Math.random()*2-1
  const noise=audio.createBufferSource(),filter=audio.createBiquadFilter()
  filter.frequency.value=hz*9;noise.buffer=buf;noise.connect(filter).connect(amp);noise.start(t)
 }
 const particles=[],rounds=[]
 const cv=document.createElement('canvas');cv.width=cv.height=64
 const ctx=cv.getContext('2d'),gr=ctx.createRadialGradient(32,32,0,32,32,32)
 gr.addColorStop(0,'white');gr.addColorStop(.46,'rgba(255,255,255,.62)');gr.addColorStop(1,'transparent')
 ctx.fillStyle=gr;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(cv)
 function puff(pos,velocity,color,life,size,alpha,glow=false){
  if(particles.length>170)return
  const m=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending}))
  m.position.copy(pos);scene.add(m);particles.push({m,velocity,life,size,alpha,t:0,glow})
 }
 function smoke(pos,dark=false){puff(pos,V(-.85+Math.random()*.6,1.12,.16),dark?0x241e1b:0xdad5cc,3.65,2.5,.47)}
 function step(pos){
  sound('step');puff(pos,V(0,.54,0),0xc8975a,.73,2.8,.62)
 }
 function blast(b,p){
  const pos=V(b.x,b.y,b.z),v=V(b.vx,b.vy,b.vz).normalize()
  sound(b.kind===1?'gun':'blast',Math.min(1,15/(distance(p,b)+1)))
  pos.addScaledVector(v,3)
  puff(pos,v,0xffc136,.2,b.kind===1?2:5,1,true)
  puff(pos,v,0x876f60,.84,2,.59)
 }
 function burst(b,p,big=false){
  const pos=V(b.x,b.y,b.z),s=big?4:b.kind===1?.42:1
  sound('burst',Math.min(1,20/(distance(p,b)+1)))
  puff(pos,V(0,1,0),0xff9922,.35,8*s,1,true)
  for(let i=0;i<(big?16:5);i++){
   const v=V(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(s*4)
   puff(pos,v,0x50453a,1.26,3*s,.7)
   puff(pos,v.clone().multiplyScalar(4),0xff981f,.37,.92*s,1,true)
  }
 }
 const geo=new T.SphereGeometry(.16,6,4),mat=new T.MeshBasicMaterial({color:0xffde60})
 function update(dt,w){
  for(let i=particles.length-1;i>=0;i--){
   const f=particles[i];f.t+=dt
   if(f.t>=f.life){scene.remove(f.m);f.m.material.dispose();particles.splice(i,1);continue}
   const u=f.t/f.life
   f.m.position.addScaledVector(f.velocity,dt);f.m.scale.setScalar(f.size*(f.glow?1-u:.24+u))
   f.m.material.opacity=f.alpha*(1-u)
  }
  for(let i=0;i<Math.max(rounds.length,w.shots.length);i++){
   const b=w.shots[i]
   if(!rounds[i]){const m=new T.Mesh(geo,mat);rounds.push(m);scene.add(m)}
   const m=rounds[i];m.visible=!!b
   if(!b)continue
   m.position.set(b.x,b.y,b.z);m.lookAt(b.x+b.vx,b.y+b.vy,b.z+b.vz);m.scale.z=b.kind===1?9:4
   if(b.kind===2)puff(m.position,V(0,.4,0),0xe3d6c7,.45,1,.64)
  }
 }
 return {unlock,sound,step,smoke,blast,burst,update}
}
