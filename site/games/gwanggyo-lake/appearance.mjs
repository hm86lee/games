import * as T from '../school-days/vendor/three.module.min.js';
import {outfits} from './home-play.mjs';

const sphere=new T.SphereGeometry(1,16,12);
const rim=new T.TorusGeometry(.082,.012,6,28);
const tints=new Map();
function detail(parent,color,x,y,z,w,h,d,tilt=0,geometry=sphere){
  if(!tints.has(color))tints.set(color,new T.MeshLambertMaterial({color}));
  const part=new T.Mesh(geometry,tints.get(color));
  part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.z=tilt;
  parent.add(part);
  return part;
}
function groups(head,n){
  return Array.from({length:n},()=>{const group=new T.Group();head.add(group);return group;});
}

// Leave the original fringe, eyes and coat in place for the default courier.
export function appearance(head,fabrics,legacyColor){
  const fringe=head.children.filter(p=>p.material?.color.getHex()===0x543027&&p.position.y>0);
  const hair=groups(head,4),faces=groups(head,4),caps=groups(head,5);
  const ink=0x37253a;
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      detail(hair[1],0x783622,s*(.342+i*.046),-.105-i*.106,.264,.083,.102,.087,s*.31);
      detail(faces[3],0x994634,s*(.164+i*.034),-.126-(i%2)*.025,.448-i*.011,.011,.01,.012);
    }
    detail(hair[1],0xff5158,s*.453,-.384,.26,.082,.038,.073,s*.38);
    detail(hair[1],0x873b28,s*.14,.097,.412,.185,.066,.067,s*.41);
    detail(hair[3],ink,s*.305,-.066,.335,.084,.226,.08,-s*.1);
    detail(faces[2],ink,s*.122,-.083,.484,1,1,1,0,rim);
    detail(faces[1],ink,s*.124,-.08,.472,.95,.91,.9,0,new T.TorusGeometry(.038,.012,6,16,Math.PI));
    detail(caps[1],0x87ce44,s*.112,.52,0,.165,.07,.09,s*.63);
    detail(caps[2],0x5362a9,s*.3,.348,0,.148,.148,.09);
    detail(caps[2],0xffc297,s*.3,.348,.064,.093,.093,.047);
    detail(caps[3],0xff95a9,s*.165,.561,0,.107,.285,.087,-s*.25);
    detail(caps[3],0xffead5,s*.173,.605,.06,.059,.186,.046,-s*.25);
    detail(caps[4],0xe32c49,.25+s*.116,.361+s*.048,.207,.139,.098,.073,.37);
  }
  detail(caps[4],0xffb453,.25,.361,.26,.065,.067,.065);
  detail(faces[2],ink,0,-.076,.488,.046,.011,.012);
  for(let i=-3;i<=3;i++){
    const edge=Math.abs(i);
    detail(hair[2],i%2?0x9a502c:0xb46232,i*.099,.096-.011*edge,.427-.013*i*i,.093,.105,.077);
    detail(hair[3],ink,i*.083,.11,.424-.012*i*i,.063,.09,.058);
  }
  let current;
  return (style)=>{
    const key=style?.join('.')||'legacy';
    if(current===key)return;
    current=key;
    const [cut,expression,outfit,hat]=style||[0,0,0,1];
    const accessory=hat===0?outfit:hat-1;
    for(const [i,mat] of fabrics){
      mat.color.setHex(outfits[outfit][i]);
      if(!style&&legacyColor)mat.color.set(legacyColor).multiplyScalar(i===3?.53:1);
    }
    for(const part of fringe)part.visible=cut===0;
    hair.forEach((group,i)=>group.visible=i===cut);
    faces.forEach((group,i)=>group.visible=i===expression);
    caps.forEach((group,i)=>group.visible=i===accessory);
    return {headroom:[0,.19,.06,.4,.1][accessory],expression,key};
  };
}
