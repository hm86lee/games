import * as T from '../school-days/vendor/three.module.min.js';
import { deck, point, places, towers } from './walk.mjs';

const tau=2*Math.PI;
export const meadow=1.76;
const up=new T.Vector3(0,1,0);
export function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
const soft=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'white');
  g.addColorStop(.23,'#ffffff83');
  g.addColorStop(1,'#ffffff00');
  c.fillStyle=g;
  c.fillRect(0,0,128,128);
});
export function glow(parent,x,y,z,size,color,opacity=.7) {
  const s=new T.Sprite(new T.SpriteMaterial({map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color,opacity}));
  s.position.set(x,y,z);
  s.scale.setScalar(size);
  parent.add(s);
  return s;
}
export function shadow(parent,w,d) {
  const m=new T.Mesh(new T.PlaneGeometry(w,d), new T.MeshBasicMaterial({color:0x220f2e,map:soft,transparent:true,depthWrite:false,opacity:.79}));
  m.rotation.x=-Math.PI/2;
  m.position.y=.012;
  parent.add(m);
  return m;
}

export function park(scene) {
  let seed=164;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  // Batch the thousands of static details by shape, preserving per-instance tint.
  const batches=new Map();
  const dummy=new T.Object3D();
  const cube=new T.BoxGeometry(), crown=new T.DodecahedronGeometry(1,0);
  const pole=new T.CylinderGeometry(.5,.57,1,8), blade=new T.ConeGeometry(.5,1,4);
  function stamp(geo,color,x,y,z,w,h,d,ry=0,rx=0,rz=0) {
    dummy.position.set(x,y,z);
    dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    if(!batches.has(geo)) batches.set(geo,[]);
    batches.get(geo).push([dummy.matrix.clone(),color]);
  }
  const box=(...args)=>stamp(cube,...args);
  const blob=(...args)=>stamp(crown,...args);
  function stick(a,b,width,color) {
    const v=b.clone().sub(a);
    dummy.position.lerpVectors(a,b,.5);
    dummy.scale.set(width,v.length(),width);
    dummy.quaternion.setFromUnitVectors(up,v.normalize());
    dummy.updateMatrix();
    if(!batches.has(pole)) batches.set(pole,[]);
    batches.get(pole).push([dummy.matrix.clone(),color]);
  }
  function panel(parent,map,w,h,x,y,z,ry=0) {
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    m.position.set(x,y,z);
    m.rotation.y=ry;
    parent.add(m);
    return m;
  }
  function ring(r1,r2,y,material,segments=192) {
    const g=new T.RingGeometry(r1,r2,segments);
    const m=new T.Mesh(g,material);
    m.rotation.x=-Math.PI/2;
    m.position.y=y;
    scene.add(m);
    return m;
  }
  // Distant layered ridges.
  for(let layer=0;layer<3;layer++){
    const vertices=[],colors=[],r=84+layer*37;
    const color=new T.Color([0x36425a,0x63597a,0x986783][layer]);
    for(let i=0;i<=220;i++){
      const a=i*tau/220;
      const {x,z}=point(a,r);
      const h=4+layer*3+Math.sin(7*a+layer)*2+Math.sin(17*a)*.88+rand()*1.5;
      vertices.push(x,-1,z,x,h,z);
      colors.push(...color.clone().multiplyScalar(.53).toArray(),...color.toArray());
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const ids=[];
    for(let j=0;j<440;j+=2)ids.push(j,j+1,j+2,j+1,j+3,j+2);
    geo.setIndex(ids);
    scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  }
  ring(34,90,.62,new T.MeshLambertMaterial({color:0x778852}));
  const wood=texture(512,1024,(c,w,h)=>{
    for(let i=0;i<16;i++){
      c.fillStyle=pick(['#ad6f50','#bc7855','#c5835d','#af6947','#c87f5b']);
      c.fillRect(0,i*64,w,64);
      for(let k=0;k<170;k++){
        c.fillStyle=pick(['#4824430e','#ffd5a31b']);
        c.fillRect(rand()*w,i*64+rand()*64,rand()*80,rand()*2);
      }
      c.fillStyle='#663f3b';
      c.fillRect(0,i*64,w,2);
      c.fillStyle='#ebac78';
      c.fillRect(0,i*64+2,w,1);
      for(const x of [25,487,250,263]){c.fillStyle='#674635';c.fillRect(x,i*64+26,2,3);}
    }
  });
  wood.wrapT=T.RepeatWrapping;
  const walk=ring(29.15,34.85,deck,new T.MeshLambertMaterial({map:wood}));
  const uv=walk.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,i<193?0:1,i%193/192*44);
  for(const r of [29.23,34.77,32])ring(r-.026,r+.026,deck+.004,new T.MeshLambertMaterial({color:0x824231}));
  function rail(r,y,w,h,n,color) {
    for(let i=0;i<n;i++) {
      const a=tau*(i+.5)/n,{x,z}=point(a,r*Math.cos(Math.PI/n));
      box(color,x,y,z,2*r*Math.sin(Math.PI/n)+.012,h,w,a);
    }
  }
  rail(29.24,.39,.16,.91,100,0x734640);
  rail(29.35,deck+.83,.115,.089,84,0x9a5634);
  for(const h of [.26,.51])rail(29.35,deck+h,.028,.028,84,0x474755);
  const lightMat=new T.MeshBasicMaterial({color:0xffdc8f});
  const markers=[];
  for(let i=0;i<84;i++){
    const a=tau*i/84,{x,z}=point(a,29.35);
    box(0x363744,x,deck+.435,z,.09,.87,.095,a);
    if(i%3!==0)continue;
    box(0x513634,x,deck+.464,z,.215,.93,.215,a);
    box(0x402f36,x,deck+1.14,z,.26,.075,.26,a);
    const light=new T.Mesh(cube,lightMat);
    light.position.set(x,deck+1.012,z);
    light.scale.set(.173,.207,.173);
    light.rotation.y=a;
    scene.add(light);
    const halo=glow(scene,x,deck+1.01,z,1.25,0xff9e3e);
    if(i<=15 || i>=69) {
      light.material=lightMat.clone();
      markers.push({light,halo,n:Math.min(i,84-i)/3+1});
    }
  }

  // Architectural surfaces use authored repeating window and cornice details.
  function windows(cols,rows,school=false){
    return texture(cols*64,rows*32,(c,w,h)=>{
      c.fillStyle=school?'#efd6ae':'#e2cbbe';c.fillRect(0,0,w,h);
      for(let i=0;i<cols;i++){
        for(let j=0;j<rows;j++){
          const x=i*64,y=j*32;
          c.fillStyle=school?'#744f54':i%3?'#343953':'#41506b';
          c.fillRect(x+1,y,61,32);
          const bright=rand()<.37;
          c.fillStyle=bright?pick(['#ffdb88','#fff0c4','#f99c55']):pick(['#686789','#39496a','#535b7d','#8a7886']);
          c.fillRect(x+4,y+4,55,21);
          c.fillStyle='#302d4866';
          c.fillRect(x+4,y+4,55,4);
          for(let v=1;v<4;v++)c.fillRect(x+v*15,y+4,1,21);
          if(bright){c.fillStyle='#fff8c3';c.fillRect(x+14,y+8,35,2);}
          c.fillStyle=school?'#f9d9bb':'#b6a8ac';
          c.fillRect(x,y+27,64,school?5:1);
        }
      }
    });
  }
  function building(x,z,yaw,width,height,depth,wall,map) {
    function at(color,u,y,v,w,h,d) {
      box(color,x+u*Math.cos(yaw)+v*Math.sin(yaw),.62+y,z-u*Math.sin(yaw)+v*Math.cos(yaw),w,h,d,yaw);
    }
    at(wall,0,height/2,0,width,height,depth);
    for(const sign of [-1,1]){
      const v=sign*(depth/2+.012);
      panel(scene,map,width*.89,height*.94,x+v*Math.sin(yaw),.62+height*.49,z+v*Math.cos(yaw),yaw+(sign===1?0:Math.PI));
      const u=sign*(width/2+.012);
      panel(scene,map,depth*.7,height*.94,x+u*Math.cos(yaw),.62+height*.49,z-u*Math.sin(yaw),yaw+sign*Math.PI/2);
    }
    return at;
  }
  for(const [i,a] of towers.entries()){
    const {x,z}=point(a,43+(i%2)*1.7);
    const h=[17.5,20.5,22.5,23,20,17][i];
    const f=building(x,z,-.44,4.86,h,4.63,0xffe3cf,windows(6,Math.round(h*1.34)));
    for(let s=-1;s<=1;s++)f(0xe4d5c9,s*1.76,h*.5,2.36,.16,h,.31);
    f(0x4d4b60,0,h,0,4.96,.29,4.74);
    f(0xe7d6ce,0,h+.48,0,4.43,.75,4.35);
    f(0xffe7c7,0,h+.92,0,4.99,.17,4.76);
    f(0x5a5666,0,h+.5,2.19,3.6,.46,.05);
  }
  for(let i=0;i<12;i++){
    const a=1.95+i*.087,{x,z}=point(a,37.2);
    const f=building(x,z,a-Math.PI,3.18,2.84,2.8,0xb99a87,windows(3,2,true));
    f(0xffd4a0,0,2.84,0,3.29,.16,3.1);
    f(pick([0x995248,0x325866,0xd8a359]),0,1.47,1.68,3.12,.13,.64);
  }
  const schoolAngle=-2.41, yaw=schoolAngle+Math.PI;
  const school=point(schoolAngle,41.4);
  const f=building(school.x,school.z,yaw,23,7.25,5.7,0xc67e61,windows(12,4,true));
  f(0xffd3a8,0,7.29,0,23.35,.24,6.1);
  for(let i=-1;i<=1;i++){
    f(0xac5843,i*10.37,3.66,3,1.37,7.42,.88);
    f(0xfcd5a8,i*10.37,7.45,3,1.47,.16,1.1);
  }
  for(let i=-2;i<=2;i++){
    if(i!==0)f(i%2?0xebad49:0x479a94,i*3.69,3.32,2.94,.37,6.6,.19);
  }
  f(0xffe4b5,0,7,3.3,14.1,2.14,.72);
  f(0xf1bc7d,0,2,3.56,6.4,.27,2.25);
  f(0x396275,0,.94,3.53,4,1.88,.18);
  const sign=texture(1024,144,(c,w,h)=>{
    c.fillStyle='#ffe6bd';c.fillRect(0,0,w,h);
    c.fillStyle='#263554';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 104px "Malgun Gothic", sans-serif';c.fillText('광교호수초등학교',w/2,h*.53);
  });
  panel(scene,sign,13.5,1.9,school.x+3.68*Math.sin(yaw),7.62,school.z+3.68*Math.cos(yaw),yaw);

  function tree(x,z,s,willow=false) {
    const pink=rand()<.18&&!willow;
    const pallet=willow?[0x698646,0x728e41,0xa2a745]:pink?[0xf29085,0xee7366,0xf9bda4]:pick([
      [0x205149,0x33705a,0x428460],[0x627d43,0x9d9c48,0xc1af4e],[0x216053,0x588341,0x98ac52]]);
    const base=new T.Vector3(x,.49,z);
    const tip=new T.Vector3(x+.33*s,3.2*s+.65,z);
    stick(base,tip,s*.31,0x562f32);
    for(let i=0;i<6;i++){
      const a=i*2.4;
      const r=i===5?0:s*(.85+rand()*.66);
      const branch=new T.Vector3(x+r*Math.cos(a),tip.y+s*(i===5?1.34:rand()*.89-.44),z+r*Math.sin(a));
      stick(base.clone().lerp(tip,.54),branch,s*.136,0x66372a);
      blob(pallet[i%3],branch.x,branch.y,branch.z,s*1.43,s*(.91+rand()*.48),s*1.42,a);
      if(willow)for(let j=0;j<17;j++){
        const h=1+rand()*1.97;
        blob(pick(pallet),branch.x+Math.sin(j)*s,branch.y-h*.52,branch.z+Math.cos(j)*s,.19,h*.79,.18,a,.12);
      }
    }
  }
  for(let i=0;i<170;i++){
    const a=rand()*tau,{x,z}=point(a,48+rand()*22);
    tree(x,z,1+rand()*1.3);
  }
  for(let i=0;i<60;i++){
    const a=(i+.4)*tau/60,{x,z}=point(a,35.9+rand()*.87);
    if(Math.abs(a-meadow)<.135||a>1.87 && a<2.98 || a>3.51&&a<4.27)continue;
    const willow=Math.abs(a-Math.PI)<.17;
    tree(willow?x*1.055:x,willow?z*1.055:z,1.05+rand()*.47,willow);
  }
  for(let i=0;i<500;i++){
    const a=rand()*tau;
    if(Math.abs(a-meadow)<.113)continue;
    const {x,z}=point(a,35.3+rand()*1.42);
    blob(pick([0x315e54,0x518351,0x89a552]),x,.91,z,1,rand()*.72+.25,.82,a);
    if(i%2)for(let j=0;j<5;j++)
      blob(pick([0xfbb257,0xff9976,0xffe3c2]),x+rand()-.5,1.32+rand()*.19,z+rand()-.5,.087,.094,.09,a);
  }
  for(let i=0;i<65;i++){
    const a=rand()*tau;if(a<.18||a>6.15)continue;
    const {x,z}=point(a,28.56+rand()*.55);
    blob(0x635664,x,.01,z,.72,.52,.95,a);
    for(let j=0;j<18;j++){
      stamp(blade,pick([0xae873b,0x9d993f,0x609055]),x+rand()-.5,.51,z+rand()-.5,.091,1+rand()*.8,.11,a,rand()-.5);
    }
  }
  for(let i=0;i<26;i++){
    const a=(i+.5)*tau/26,{x,z}=point(a,34.65);
    if(Math.abs(a-meadow)<.11)continue;
    box(0x29343e,x,2.45,z,.104,3.34,.104);
    box(0x302e3b,x,4.46,z,.48,.08,.48);
    const light=new T.Mesh(cube,lightMat);
    light.scale.set(.31,.5,.31);
    light.position.set(x,4.19,z);
    scene.add(light);
    glow(scene,x,4.19,z,2.5,0xffac58);
  }
  // Bench faces the lake.
  for(const s of [-1,1]){
    box(0x342e37,-2.75+s*.97,deck+.256,31,.108,.51,.51);
    box(0x342e37,-2.75+s*.97,deck+.69,31.27,.095,.89,.086);
  }
  for(let i=0;i<3;i++){
    box(0x9b4728,-2.75,deck+.49,30.79+.2*i,2.54,.084,.18);
    box(0xad562b,-2.75,deck+.701+.164*i,31.31,2.55,.134,.066);
  }
  const under=shadow(scene,4.8,1.94);
  under.position.set(-2.75,deck+.009,31);
  // Small instruments at the school path.
  for(let i=-1;i<=1;i++){
    const a=places[1].angle+i*.026,{x,z}=point(a,29.66);
    box(0x713f38,x,deck+.44,z,.099,.88,.099);
    blob([0x65d1ae,0xffb446,0xfc8469][i+1],x,deck+1,z,.32,.12,.42,a,.36);
  }
  const mat=new T.MeshLambertMaterial();
  for(const [geo,parts] of batches){
    // Cull whole nearby tree crowns before the camera's clipping plane
    // can leave disconnected triangles floating in the sunset.
    const material=geo===crown||geo===pole?mat.clone():mat;
    if(material!==mat)material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        if(instanceMatrix[3].y>1.82 && distance(instanceMatrix[3].xz,cameraPosition.xz)<5.4)
          gl_Position=vec4(2.,2.,2.,1.);
      `);
    };
    const inst=new T.InstancedMesh(geo,material,parts.length);
    parts.forEach(([matrix,c],i)=>{
      inst.setMatrixAt(i,matrix);
      inst.setColorAt(i,new T.Color(c));
    });
    scene.add(inst);
  }
  return {markers,walk};
}
