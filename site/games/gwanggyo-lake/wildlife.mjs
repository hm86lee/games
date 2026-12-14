import * as T from '../school-days/vendor/three.module.min.js';
import {point,places,deck} from './walk.mjs';
import {shadow,meadow} from './park.mjs';

export const wildlifeNames=['오리','까치','뱀','고라니'];
const sphere=new T.SphereGeometry(1,12,9);
const colors=new Map();
function oval(parent,color,x,y,z,w,h,d){
  if(!colors.has(color))colors.set(color,new T.MeshLambertMaterial({color}));
  const m=new T.Mesh(sphere,colors.get(color));
  m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);
  return m;
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}

export function wildlife(scene){
  const ink=0x182234,cream=0xfff3d4;
  const bird=group(scene),wings=[];
  oval(bird,cream,0,.24,0,.171,.18,.34);
  oval(bird,ink,0,.376,.196,.167,.175,.184);
  oval(bird,ink,0,.355,.422,.048,.046,.137);
  oval(bird,0x1e465d,0,.235,-.485,.094,.05,.454).rotation.x=.13;
  const deer=group(scene),neck=group(deer,0,1,.383),legs=[];
  shadow(deer,1.42,2.55);
  oval(deer,0xb9713c,0,.86,0,.318,.362,.639);
  oval(deer,cream,0,.733,.033,.28,.267,.538);
  oval(deer,cream,0,.929,-.557,.103,.142,.114);
  oval(neck,0xc48045,0,.187,.066,.193,.395,.199).rotation.x=.38;
  oval(neck,0xd29152,0,.513,.173,.217,.222,.254);
  oval(neck,0xffdfa6,0,.435,.382,.137,.104,.148);
  oval(neck,ink,0,.487,.492,.08,.052,.056);
  const snake=group(scene),head=group(snake);
  const segments=Array.from({length:20},(_,i)=>oval(snake,i%4<2?0x4e9049:0x97bc43,0,0,0,1,1,1));
  oval(head,0x76b84d,0,0,0,.144,.121,.17);
  oval(head,0xf4e499,0,-.045,.059,.126,.074,.128);
  const tongue=oval(head,0xff6a78,0,-.063,.206,.018,.014,.088);
  for(const s of [-1,1]){
    oval(bird,cream,s*.134,.418,.267,.033,.039,.03);
    oval(bird,ink,s*.148,.421,.283,.022,.025,.024);
    const wing=group(bird,s*.112,.289,0);wings.push(wing);
    oval(wing,0x164163,s*.218,0,-.047,.31,.059,.238);
    oval(wing,cream,s*.324,.018,.017,.099,.056,.197);
    for(let j=0;j<3;j++)oval(wing,ink,s*(.498-j*.051),0,.093-j*.117,.224,.034,.077).rotation.y=s*j*.21;
    oval(neck,0xb6724b,s*.176,.752,.105,.094,.229,.074).rotation.z=-s*.44;
    oval(neck,0xf4bd9e,s*.18,.772,.154,.052,.166,.037).rotation.z=-s*.44;
    oval(neck,ink,s*.164,.538,.313,.039,.055,.042);
    oval(neck,0xffffff,s*.173,.555,.347,.01,.014,.013);
    for(const d of [-1,1]){
      const thigh=group(deer,s*.161,.878,d*.363);
      oval(thigh,0xbb7642,0,-.18,0,.103,.274,.147);
      const shin=group(thigh,0,-.36,0);
      oval(shin,0xbf8958,0,-.207,0,.052,.27,.056);
      oval(shin,ink,0,-.464,.024,.063,.057,.089);
      legs.push({thigh,shin,phase:s*d});
    }
    oval(head,ink,s*.089,.04,.118,.03,.042,.031);
    oval(head,cream,s*.088,.053,.144,.011,.015,.01);
  }
  const base=(i,r)=>point(places[i].angle,r);
  const school=base(1,29.36),grass=point(meadow,37.12),edge=base(2,33.82);
  function update(t){
    const flap=.72*Math.sin(t*11);
    wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*flap);
    bird.position.set(school.x+Math.sin(t*.61)*3,deck+2.04+Math.cos(t*1.22)*.38,school.z+Math.cos(t*.61)*1.64);
    bird.rotation.y=Math.atan2(3*Math.cos(t*.61),-1.64*Math.sin(t*.61));
    bird.rotation.z=.14*Math.sin(t*.61);
    deer.position.set(grass.x+.68*Math.cos(t*.54),.623,grass.z+2.04*Math.sin(t*.54));
    deer.rotation.y=Math.atan2(-.68*Math.sin(t*.54),2.04*Math.cos(t*.54));
    neck.rotation.x=.21+.31*Math.sin(t*1.37);
    neck.rotation.y=.51*Math.sin(t*.78);
    for(const {thigh,shin,phase} of legs){
      thigh.rotation.x=.38*phase*Math.sin(t*5.4)*Math.abs(Math.cos(t*.54));
      shin.rotation.x=.38*Math.max(0,phase*Math.cos(t*5.4));
    }
    snake.position.set(edge.x+1.65*Math.sin(t*.5),deck,edge.z);
    snake.rotation.y=Math.atan2(1.65*Math.cos(t*.5),.33*Math.sin(t*.5));
    head.position.set(.143*Math.sin(t*3.4),.203+.034*Math.sin(t*3),.74);
    head.rotation.y=.34*Math.sin(t*3.4);
    tongue.scale.z=.077+.055*Math.sin(t*11);
    segments.forEach((m,i)=>{
      const r=.086*(1-(i/20)**3);
      m.scale.set(r,r,.081);
      m.position.set(.143*Math.sin(t*3.4-i*.45),r+.098*Math.max(0,1-i*.39),.676-i*.076);
    });
  }
  return {update,actors:[null,bird,snake,deer]};
}
