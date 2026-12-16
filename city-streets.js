import * as T from "./assets/vendor/three-0.160.0.mjs";

// Artistic street sets. Coordinates and buildings are composed for this camera route.
const cities = [
  {sky:0x393651, wall:[0x595368,0x423f53,0x697079], accent:0xff5868, trim:0xffce83, street:0x353546},
  {sky:0xe5a179, wall:[0xc99c6e,0xc97f63,0x87a39b], accent:0xe45140, trim:0xffcf60, street:0x78665e},
  {sky:0xb9c9c8, wall:[0xb99c78,0xc7b498,0xb5a485], accent:0x846b57, trim:0xe4cfaa, street:0x968572},
  {sky:0x9cc8da, wall:[0xf2d7a8,0xdabf9a,0x93bab0], accent:0xf6ad35, trim:0xffe0a1, street:0x887f75},
  {sky:0xeabfc5, wall:[0xf0c2c0,0x9fd3cd,0xf4d7a3], accent:0x58bcb5, trim:0xffded8, street:0x94878a},
  {sky:0x9ecbd6, wall:[0xd6c2a9,0xcda691,0xe0d1b3], accent:0x568e9a, trim:0xf0d6aa, street:0x948d7d}
];
const V = (x,y,z) => new T.Vector3(x,y,z);
const route = new T.CatmullRomCurve3([[0,12],[0,0],[0,-16],[2,-23],[9,-27],[24,-27],[31,-32],[32,-44],[32,-55],[27,-62],[10,-63],[2,-69],[0,-80],[0,-93]].map(([x,z])=>V(x,0,z)));
const shapes = {
  box:new T.BoxGeometry(), cylinder:new T.CylinderGeometry(.5,.5,1,12),
  cone:new T.ConeGeometry(.5,1,8), ball:new T.SphereGeometry(.5,12,8)
};
function buildCity(index) {
  const c=cities[index], group=new T.Group(), batches=new Map(), dummy=new T.Object3D();
  function part(shape,x,y,z,w,h,d,color,rx=0,ry=0,rz=0) {
    dummy.position.set(x,y,z); dummy.rotation.set(rx,ry,rz); dummy.scale.set(w,h,d); dummy.updateMatrix();
    if (!batches.has(shape)) batches.set(shape,[]);
    batches.get(shape).push([dummy.matrix.clone(),color]);
  }
  const box=(...args)=>part("box",...args), cyl=(...args)=>part("cylinder",...args);
  function beam(a,b,width,color) {
    const axis=b.clone().sub(a);
    dummy.position.copy(a).lerp(b,.5); dummy.quaternion.setFromUnitVectors(V(0,1,0),axis.clone().normalize());
    dummy.scale.set(width,axis.length(),width);dummy.updateMatrix();batches.get("box").push([dummy.matrix.clone(),color]);
  }
  const sampled=route.getSpacedPoints(120);
  const distance=(x,z)=>Math.min(...sampled.map(p=>Math.hypot(x-p.x,z-p.z)));
  box(12,-.46,-40,370,.8,360,c.wall[1]);
  // Overlapping paving slabs follow the bends, including the sidewalks and lane paint.
  sampled.forEach((p,i)=>{
    const dir=route.getTangentAt(i/120),yaw=Math.atan2(dir.x,dir.z);
    box(p.x,-.026,p.z,11,.05,2.5,c.street,0,yaw);
    if(i%5===0)box(p.x,.009,p.z,.09,.012,1.05,c.trim,0,yaw);
  });
  function palm(x,z) {
    cyl(x,3,z,.35,6,.35,0x796047,0,0,-.07);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a);
      const tip=V(x+dx*2.7,5.45,z+dz*2.7), crown=V(x+.2,6.05,z), mid=V(x+dx*1.35,6.55,z+dz*1.35);
      beam(crown,mid,.22,0x567853);beam(mid,tip,.32,0x50744b);
    }
  }
  for(let ix=-5;ix<=8;ix++)for(let iz=-15;iz<=4;iz++){
    const x=ix*7.6,z=iz*7.6,dist=distance(x,z);
    if(dist<12 || (index===5 && x>40) || Math.hypot(x-17,z+42)<12)continue;
    const seed=Math.abs(ix*73+iz*43),h=(index===0?9:4)+(seed%7)*(index===0?1.65:.65);
    const w=6.4,d=6.1;
    box(x,h/2,z,w,h,d,c.wall[seed%3]);box(x,h+.12,z,w+.3,.24,d+.3,c.trim);
    for(let y=1.7;y<h-.3;y+=2.05)for(const side of [-1,1]){
      for(const offset of [-1.8,0,1.8]){
        const glass=index===0 && (seed+Math.floor(y)+offset)%3<1?c.trim:0x44565b;
        box(x+offset,y,z+side*(d/2+.02),1,1,.09,glass);
        box(x+side*(w/2+.02),y,z+offset,.09,1,1,glass);
      }
    }
    if(dist>20)continue;
    if(index===0){ box(x+2.9,h*.65,z+3.35,.9,3.6,.55,c.accent);
      for(let k=0;k<4;k++)box(x+2.9,h*.65-1.2+k*.75,z+3.65,.46,.12,.06,c.trim);
    } else if(index===1){box(x,2.55,z+3.6,6,.18,2,c.accent,.15);for(const k of [-2,2])cyl(x+k,1.2,z+4.2,.1,2.4,.1,c.trim);
    } else if(index===4){for(let k=0;k<3;k++)box(x,h-.5-k*.4,z+3.14,6.6,.12,.2,c.accent);}
  }
  for(let i=4;i<118;i+=6){
    const t=i/120,p=sampled[i],dir=route.getTangentAt(t),sign=i%12===4?1:-1;
    const x=p.x+dir.z*6.5*sign,z=p.z-dir.x*6.5*sign;
    if(distance(x,z)<5)continue;
    if(index>=3)palm(x,z);
    else {cyl(x,2.7,z,.17,5.4,.17,0x454741);part("ball",x,5.55,z,index===0?.8:.55,.78,.55,c.trim);}
  }
  // A different roadside landmark anchors the inside of the first turn.
  const x=17,z=-42;
  if(index===0){ // steel observation tower
    for(const dx of [-1,1])for(const dz of [-1,1])beam(V(x+4*dx,0,z+4*dz),V(x+.65*dx,17,z+.65*dz),.5,c.accent);
    for(const y of [4,8,13]){const size=8-y*.4;box(x,y,z,size,.5,size,c.trim);}
    cyl(x,16,z,4,1.8,4,c.accent);part("cone",x,21,z,1.6,9,1.6,c.trim);
  }else if(index===1){for(let j=0;j<5;j++) {box(x,j*2+.8,z,8-j,1.6,8-j,c.wall[0]);part("cone",x,j*2+2,z,12-j*1.6,2,12-j*1.6,c.trim,0,Math.PI/4);}cyl(x,12,z,.28,4,.28,c.trim);
  }else if(index===2){box(x,2,z,11,4,5,c.wall[0]);for(const dx of [-5,5]){cyl(x+dx,4,z,4,8,4,c.wall[1]);part("cone",x+dx,9,z,4.6,2.5,4.6,c.accent);}for(let j=-4;j<5;j+=2)box(x+j,4.45,z,1,.9,5,c.wall[0]);
  }else if(index===3){for(let j=0;j<12;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12;beam(V(x+8*Math.cos(a),1+8*Math.sin(a),z),V(x+8*Math.cos(b),1+8*Math.sin(b),z),.8,c.accent);}box(x,2,z,19,.65,4,c.trim);
  }else if(index===4){for(let j=0;j<3;j++)box(x,4+j*2,z,10-j*2,8+j,6-j,c.wall[j]);for(const dx of [-1,0,1])box(x+dx,8,z+3.2,.26,13,.3,c.accent);
  }else{box(65,.015,-43,45,.1,140,0x498f9c);for(let j=0;j<4;j++){const bz=z+j*9;box(45,.45,bz,2.6,.8,5,c.trim);cyl(45,4,bz,.09,8,.09,c.wall[1]);beam(V(45,7.8,bz),V(45,1,bz+2),.12,c.trim);}palm(x,z);}
  const mat=new T.MeshStandardMaterial({roughness:.85});
  for(const [shape,parts] of batches){const mesh=new T.InstancedMesh(shapes[shape],mat,parts.length);parts.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(color));});group.add(mesh);}
  return group;
}
export function createStreets(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1,.12,160), sets=[];
  scene.add(new T.HemisphereLight(0xfff1dd,0x8892a0,1.9));
  const sun=new T.DirectionalLight(0xffdec2,2.1);sun.position.set(-32,55,16);scene.add(sun);
  let current=-1,w=0,h=0;
  return function render(position){
    const i=Math.min(5,Math.floor(position)),t=Math.min(.999,position-i);
    if(i!==current){if(current>=0)sets[current].visible=false;
      if(!sets[i]){sets[i]=buildCity(i);scene.add(sets[i]);}
      sets[i].visible=true;current=i;scene.background=new T.Color(cities[i].sky);scene.fog=new T.FogExp2(cities[i].sky,.018);}
    if(w!==canvas.clientWidth||h!==canvas.clientHeight){w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    const p=route.getPointAt(t),ahead=route.getTangentAt(Math.min(.999,t+.018));
    camera.position.set(p.x,2.2,p.z);camera.lookAt(p.x+ahead.x*8,2.45,p.z+ahead.z*8);
    renderer.render(scene,camera);
  };
}
