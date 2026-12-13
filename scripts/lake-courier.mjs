import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { writeFile } from 'node:fs/promises';

globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then(bytes=>{ this.result=bytes; this.onloadend(); }); }
};
const yellow=0xffb82d, gold=0xdf7d18, navy=0x263856, skin=0xffc493, leather=0x914325;
function joint(parent,name,x=0,y=0,z=0) {
  const g=new T.Group();
  g.name=name;
  parent?.add(g);
  g.position.set(x,y,z);
  return g;
}
const materials=new Map();
function piece(parent,geo,color,x,y,z) {
  if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.84}));
  const mesh=new T.Mesh(geo,materials.get(color));
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function oval(g,c,x,y,z,a,b,d) {
  const m=piece(g,new T.SphereGeometry(1,18,12),c,x,y,z);
  m.scale.set(a,b,d);
  return m;
}
function box(g,c,x,y,z,a,b,d,r=.02) {
  return piece(g,new RoundedBoxGeometry(a,b,d,1,r),c,x,y,z);
}
function tube(g,c,x,y,z,a,b,h) {
  return piece(g,new T.CylinderGeometry(a,b,h,24),c,x,y,z);
}
const root=joint(null,'Courier'), body=joint(root,'Torso',0,.54);
tube(body,yellow,0,.245,0,.191,.323,.52).scale.z=.79;
tube(body,gold,0,-.006,0,.32,.317,.025).scale.z=.79;
oval(body,yellow,0,.475,0,.255,.115,.21);
box(body,gold,0,.235,.205,.022,.47,.028).rotation.x=-.19;
for(let i=0;i<3;i++) oval(body,0xffec99,.037,.14+i*.12,.234-i*.024,.017,.017,.017);
const head=joint(body,'Head',0,.804);
oval(head,yellow,0,.012,-.055,.447,.443,.43);
oval(head,gold,0,-.03,.171,.411,.379,.253);
oval(head,0x543027,0,-.043,.206,.394,.352,.247);
oval(head,skin,0,-.073,.244,.341,.29,.231);
for(const s of [-1,1]) {
  oval(head,0x38272e,s*.124,-.08,.462,.022,.036,.014);
  oval(head,0xf58b66,s*.205,-.139,.419,.046,.021,.014).rotation.y=s*.45;
  oval(head,0x543027,s*.294,.033,.349,.054,.142,.049).rotation.z=s*.26;
}
for(let i=-2;i<=2;i++) oval(head,0x543027,i*.108,.144,.391-.015*i*i,.074,.08,.05).rotation.z=-.5;
piece(head,new T.TorusGeometry(.044,.009,6,12,Math.PI),0x983e34,0,-.143,.47).rotation.z=Math.PI;
oval(head,0xffca44,0,.205,.245,.423,.12,.305).rotation.x=.18;
oval(head,gold,0,.443,-.071,.053,.028,.053);
// Slanted cross-body strap and mailbag with envelope flap.
box(body,leather,-.014,.268,-.213,.069,.667,.054).rotation.z=-.66;
box(body,leather,.158,.48,-.066,.067,.114,.276).rotation.z=-.56;
const bag=joint(body,'Bag',-.168,.12,-.26);
bag.rotation.z=-.16;
box(bag,0x672f25,0,0,0,.397,.316,.136,.046);
box(bag,leather,0,.044,-.04,.417,.213,.122,.043);
box(bag,0xffedbe,0,.043,-.108,.224,.136,.016,.008);
for(const s of [-1,1]) box(bag,0xcc9264,s*.052,.069,-.12,.129,.009,.007).rotation.z=s*.58;
oval(bag,0xd75439,0,.031,-.125,.024,.024,.008);
for(const s of [-1,1]) {
  const side=s===1?'Right':'Left';
  const leg=joint(root,side+'Leg',s*.133,.55,0);
  tube(leg,navy,0,-.148,0,.088,.078,.319);
  const shin=joint(leg,side+'Shin',0,-.272,0);
  tube(shin,0x24545b,0,-.135,0,.108,.092,.218);
  tube(shin,0x437878,0,-.043,0,.116,.115,.04);
  box(shin,0x214751,0,-.195,.039,.209,.141,.313,.06);
  box(shin,navy,0,-.255,.039,.221,.047,.32,.023);
  const arm=joint(body,side+'Arm',s*.224,.417,0);
  arm.rotation.z=s*.37;
  oval(arm,yellow,0,-.144,0,.108,.224,.128);
  tube(arm,gold,0,-.306,0,.103,.1,.056);
  oval(arm,skin,0,-.365,0,.076,.097,.08);
}
const lamp=joint(root,'Lantern',.414,.575,.08);
const brass=0x733623;
piece(lamp,new T.TorusGeometry(.105,.012,6,20),brass,0,-.095,0);
tube(lamp,brass,0,-.171,0,.061,.134,.066);
tube(lamp,brass,0,-.443,0,.144,.13,.064);
const glass=oval(lamp,0xffcd77,0,-.313,0,.11,.156,.11);
glass.material.emissive.setHex(0xff9a25);
for(let i=0;i<4;i++)tube(lamp,brass,Math.sin(i*Math.PI/2)*.115,-.31,Math.cos(i*Math.PI/2)*.115,.009,.009,.235);
const glb=await new GLTFExporter().parseAsync(root,{binary:true,trs:true});
await writeFile(new URL('../site/games/gwanggyo-lake/courier.glb',import.meta.url),Buffer.from(glb));
