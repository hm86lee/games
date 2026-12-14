import * as T from '../school-days/vendor/three.module.min.js';
import {texture,glow} from './park.mjs';
import {slabs,walls,thickness,furnishings} from './plan.mjs';
import {stations} from './home-play.mjs';
import {homeEffects} from './home-effects.mjs';
import {BOX} from './outings.mjs';

const tau=2*Math.PI;
const oak=0xb8744e,walnut=0x774531,cream=0xffecd0,porcelain=0xfffaf2,teal=0x346063;

// A quiet evening sky behind the cutaway, with the lake below the roofline.
function windowSky(period){
  return texture(1536,1024,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    const hex=value=>'#'+value.toString(16).padStart(6,'0');
    [hex(period.top),hex(period.sky),hex(period.horizon),hex(period.horizon),hex(period.sky),hex(period.top)].forEach((color,i)=>
      sky.addColorStop([0,.29,.51,.61,.69,1][i],color));
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const rand=i=>Math.abs(Math.sin(i*73.2)*157)%1;
    for(let i=1;i<150*period.stars;i++){
      const x=rand(i)*w,y=rand(i+219)*h*.51,s=i%7?1:3;
      c.fillStyle='#ffefd2aa';
      c.fillRect(x-s,y,s*2,1);c.fillRect(x,y-s,1,s*2);
    }
    for(let j=0;j<3;j++){
      c.fillStyle=['#b37e91','#865f80','#545175'][j];
      c.beginPath();c.moveTo(0,h*.68);
      for(let x=0;x<=w;x+=6)c.lineTo(x,h*(.55+j*.035)+28*Math.sin(x*.007+j*4)+14*Math.cos(x*.016+j)+rand(x)*4);
      c.lineTo(w,h*.68);c.fill();
    }
    for(let i=0;i<74;i++){
      const x=rand(i+100)*w,y=678-rand(i+300)*92;
      c.fillStyle=i%2?'#655272':'#4d4a6b';c.fillRect(x,y,36,688-y);
      for(let j=0;j<40;j++)if(rand(i*j+5)>.67&&y+Math.floor(j/4)*9<680){
        c.fillStyle='#ffc481';c.fillRect(x+4+j%4*8,y+6+Math.floor(j/4)*9,4,3);
      }
    }
    for(let i=0;i<560;i++){
      c.fillStyle=i%3?'#ffd5ae25':'#fcaffc1a';
      c.fillRect(w*rand(i),688+rand(i+13)*310,4+rand(i+85)*43,1+rand(i+72)*3);
    }
    const shade=c.createRadialGradient(w/2,h*.64,30,w/2,h*.6,w*.48);
    shade.addColorStop(0,'#241930cc');shade.addColorStop(1,'#24193000');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
  });
}

function floorMap(){
  return texture(2048,1440,c=>{
    c.scale(128,128);
    for(let i=0;i<44;i++){
      for(let j=-1;j<=9;j++){
        const x=j*1.94+(i%3)*.65,z=i*.26;
        c.fillStyle=['#efbd87','#f7ca94','#f3c692','#f3c18a'][(i*17+j*j+3*j+7)%4];
        c.fillRect(x,z,1.95,.27);
        c.strokeStyle='#a95e372e';c.lineWidth=.009;c.strokeRect(x,z,1.94,.26);
        c.fillStyle='#fffada42';c.fillRect(x,z+.018,1.94,.009);
      }
    }
    function tile(l,t,w,d,color){
      c.save();c.beginPath();c.rect(l,t,w,d);c.clip();
      c.fillStyle=color;c.fillRect(l,t,w,d);
      c.lineWidth=.016;c.strokeStyle='#ffffff83';
      for(let x=l;x<l+w;x+=.43)for(let z=t;z<t+d;z+=.43)c.strokeRect(x,z,.43,.43);
      c.restore();
    }
    tile(0,1.6,2,5.7,'#e9c9ad');tile(2,2.65,1.6,3,'#90c4c6');
    tile(9.6,1.65,1.85,2.55,'#91bcc2');tile(9.6,0,2.2,1.65,'#b9c4a8');
    tile(3.3,7.2,2.6,4,'#ccccc5');
    function rug(x,z,w,d,color,trim){
      c.fillStyle=color;c.beginPath();c.roundRect(x-w/2,z-d/2,w,d,.22);c.fill();
      c.lineWidth=.038;c.strokeStyle=trim;
      c.beginPath();c.roundRect(x-w/2+.1,z-d/2+.1,w-.2,d-.2,.15);c.stroke();
      for(let i=-2;i<=2;i++)for(const s of [-1,1]){
        c.save();c.translate(x+i*w*.15,z+s*(d*.5-.24));c.rotate(Math.PI/4);
        c.fillStyle=trim;c.fillRect(-.04,-.04,.08,.08);c.restore();
      }
    }
    rug(1,5.13,1.55,1.26,'#537e83','#fae7b1');
    rug(13,8.08,4.16,3.12,'#68a9a7','#eee7c3');
    rug(14.15,3.75,3.02,2.78,'#eaa478','#ffe8b3');
    rug(5.07,4.02,2.2,2.38,'#ffdb99','#fff4dc');
    rug(7.28,9.2,.86,2.8,'#c66d54','#ffdb96');
    // Bake contact shadows onto the floor once, including at shared wall ends.
    c.shadowColor='#48233da6';c.fillStyle='#673c3966';
    for(const [x,z,u,v] of walls){
      c.shadowBlur=36;c.fillRect(Math.min(x,u)-.065,Math.min(z,v)-.065,Math.abs(x-u)+.13,Math.abs(z-v)+.13);
    }
    for(const [,x,z,w,d] of furnishings){
      c.shadowBlur=25;c.beginPath();c.roundRect(x-w/2,z-d/2,w,d,.09);c.fill();
    }
  });
}

// A bevel shared by soft furnishings, mouldings and painted wood.
function cushion(){
  const g=new T.BoxGeometry(1,1,1,3,3,3);
  const {position,normal}=g.attributes,v=new T.Vector3(),base=new T.Vector3();
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i);
    base.copy(v).clampScalar(-1/6,1/6);
    v.sub(base).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
    base.multiplyScalar(2.46).addScaledVector(v,.09);
    position.setXYZ(i,base.x,base.y,base.z);
  }
  return g;
}

export function apartment(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,90);
  let backgroundPeriod;
  const sun=new T.DirectionalLight(0xffdfb4,2.1);
  sun.position.set(0,16,12);sun.target.position.set(8,0,5);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:42});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00022;sun.shadow.normalBias=.018;
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  scene.add(sun,sun.target,new T.HemisphereLight(0xfff4f5,0xf0c2cf,1.94));

  const cube=new T.BoxGeometry(),round=cushion(),sphere=new T.SphereGeometry(.5,16,12);
  const drum=new T.CylinderGeometry(.5,.5,1,24),cone=new T.CylinderGeometry(.32,.5,1,24);
  // Keep foreground walls and tall furniture in separate batches for close-ups.
  const layers={base:new Map(),dress:new Map(),garden:new Map(),wash:new Map()};
  const dummy=new T.Object3D();
  let batches=layers.base;
  function add(g,color,x,y,z,w,h,d,ry=0,rx=0,rz=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
    if(!batches.has(g))batches.set(g,[]);
    batches.get(g).push([dummy.matrix.clone(),new T.Color(color)]);
  }
  const box=(...a)=>add(cube,...a),soft=(...a)=>add(round,...a);
  const ball=(...a)=>add(sphere,...a),cyl=(...a)=>add(drum,...a);
  function panel(map,x,y,z,w,h,ry=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    mesh.position.set(x,y,z);mesh.rotation.y=ry;scene.add(mesh);
  }
  const floor=new T.MeshLambertMaterial({map:floorMap()});
  for(const [l,t,r,b] of slabs){
    const w=r-l,d=b-t,x=(l+r)/2,z=(t+b)/2;
    box(walnut,x,-.245,z,w,.39,d);
    box(oak,x,-.08,z,w,.14,d);
    const g=new T.PlaneGeometry(w,d);
    g.rotateX(-Math.PI/2);g.translate(x,0,z);
    const {position,uv}=g.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/16,1-position.getZ(i)/11.25);
    const m=new T.Mesh(g,floor);m.receiveShadow=true;scene.add(m);
  }
  for(const [x,z,u,v,h] of walls){
    if(z===1.65&&v===z)batches=x===13?layers.dress:layers.garden;
    if(x===11.45&&z===1.65)batches=layers.garden;
    if(x===u&&(x===2||x===9.6&&z===1.65))batches=layers.wash;
    const w=Math.abs(u-x)+thickness,d=Math.abs(v-z)+thickness;
    const a=(x+u)/2,b=(z+v)/2;
    box(cream,a,h/2,b,w,h,d);
    box(0xc08762,a,.065,b,w+.025,.13,d+.025);
    box(0x945e47,a,h,b,w+.035,.075,d+.035);
    box(0xeab17a,a,h+.045,b,w+.04,.018,d+.04);
    batches=layers.base;
  }
  const skyline=texture(1536,192,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#8e8fd5');g.addColorStop(.59,'#ffc699');g.addColorStop(1,'#ffb779');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#ffeab1';c.beginPath();c.arc(333,78,36,0,tau);c.fill();
    for(let j=0;j<2;j++)for(let x=0;x<w;x++){
      c.fillStyle=j?'#74698a':'#ab85a0';
      c.fillRect(x,137+j*29+Math.sin(x*.02+j)*18+Math.cos(x*.038)*6,1,87);
    }
    for(let i=0;i<64;i++){
      const y=137+Math.sin(i*2)*23+Math.cos(i*.67)*19;
      c.fillStyle='#60597d';c.fillRect(i*24,y,21,96);
      c.fillStyle='#ffda93';
      for(let j=0;j<24;j++)if((i*j)%5<2)c.fillRect(i*24+3+j%3*6,y+6+Math.floor(j/3)*10,3,4);
    }
  });
  function windowBay(x,z,w,color,bay){
    const view=skyline.clone();view.repeat.x=1/3;view.offset.x=bay/3;
    panel(view,x,1.05,z+.076,w,1.24);
    for(const a of [-1,0,1])box(porcelain,x+a*w/2,1.05,z+.104,.053,1.32,.06);
    for(const y of [.4,1.7])box(porcelain,x,y,z+.12,w+.15,.095,.13);
    for(const s of [-1,1])for(let i=0;i<3;i++){
      soft(color,x+s*(w/2+.05-i*.085),1.06,z+.165+i%2*.04,.115,1.44,.14);
    }
  }
  windowBay(5.1,2,2.34,0xec996e,0);windowBay(8.08,2,2.3,0x77b8ae,1);
  windowBay(10.7,0,1.66,0xefaf77,2);
  for(const [l,r,z] of [[.48,2.83,10.4],[9.33,15.68,10.4],[4.3,5.42,11.2]]){
    for(let x=l;x<r;x+=.73)box(0x945c4a,x,.48,z,.05,.3,.05);
    box(cream,(l+r)/2,.625,z,r-l,.07,.08);
  }
  // Front door, brass handle, side light and a tiny framed print in the entry.
  box(oak,.085,.83,5.14,.08,1.66,1.46);
  soft(0x337574,.14,.79,5.14,.063,1.58,1.24);
  box(0x285357,.18,.9,5.14,.035,.65,.75);
  box(0xffbb53,.2,.87,5.58,.06,.08,.24);
  ball(0xffcc72,.21,1.48,4.13,.23,.31,.25);
  glow(scene,.33,1.5,4.13,1.45,0xffcb73);
  const print=texture(384,256,c=>{
    c.fillStyle='#fdecbd';c.fillRect(0,0,384,256);
    for(const [x,y,r,color] of [[269,80,48,'#ee795a'],[60,313,196,'#478e89'],[265,330,174,'#8db989'],[122,350,166,'#3e687a']]){
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
    }
  });
  box(oak,.105,1.19,3.08,.065,.86,1.14);
  panel(print,.143,1.19,3.08,1.02,.72,Math.PI/2);
  const plaque=texture(512,176,(c,w,h)=>{
    c.fillStyle='#285057';c.fillRect(0,0,w,h);
    c.fillStyle='#fff1cf';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 116px "Malgun Gothic",sans-serif';c.fillText('솜이네',w/2,h*.55);
    for(const x of [39,w-39]){
      c.fillStyle='#ffbd60';c.beginPath();c.arc(x,h/2,10,0,tau);c.fill();
    }
  });
  soft(oak,2.34,1.17,1.73,1.93,.87,.14);
  panel(plaque,2.34,1.17,1.806,1.79,.72);

  function plant(x,y,z,s){
    cyl(0xbf684f,x,y+.23*s,z,.55*s,.46*s,.55*s);
    cyl(0xeb9063,x,y+.44*s,z,.62*s,.1*s,.62*s);
    cyl(walnut,x,y+.5*s,z,.53*s,.02*s,.53*s);
    for(let i=0;i<11;i++){
      const a=i*2.4,r=(.32-i*.022)*s;
      ball([0x397956,0x80b55d,0x44916c][i%3],x+r*Math.sin(a),y+(.65+.05*i)*s,z+r*Math.cos(a),
        .26*s,.13*s,.68*s,a,-.24-i*.102);
    }
  }
  function light(x,y,z,s){
    cyl(oak,x,y+.035,z,.42*s,.07,.42*s);
    cyl(0xb47940,x,y+.35*s,z,.072*s,.65*s,.072*s);
    add(cone,0xffc05d,x,y+.72*s,z,.52*s,.34*s,.52*s);
    glow(scene,x,y+.64*s,z,1.75*s,0xffad4b,.86);
  }
  function bunny(x,y,z,s){
    const fur=0xffeddd;
    const part=(c,a,b,d,w,h,l,tilt=0)=>ball(c,x+a*s,y+b*s,z+d*s,w*s,h*s,l*s,0,0,tilt);
    part(fur,0,.2,0,.42,.42,.34);
    part(fur,0,.51,0,.55,.47,.43);
    for(const dir of [-1,1]){
      part(fur,dir*.13,.81,0,.15,.42,.14,-dir*.21);
      part(0xf6a890,dir*.13,.84,.058,.08,.27,.042,-dir*.21);
      part(0x4b323b,dir*.107,.54,.201,.054,.061,.041);
      part(fur,dir*.14,.1,.125,.17,.17,.18);
    }
    part(0xe08171,0,.465,.217,.054,.04,.03);
    part(0xef8758,0,.314,.126,.43,.08,.14);
  }
  const books=[0x589193,0xf8bc63,0xa44e45,0x6a6f89,0xacc979,cream];
  for(const [kind,x,z,w,d,color] of furnishings){
    const back=z-d/2,front=z+d/2;
    if(kind==='bed'&&w>1.8)batches=layers.dress;
    if(kind==='tub'&&x>9)batches=layers.garden;
    switch(kind){
      case 'bed':{
        soft(oak,x,.17,z,w,.34,d);
        soft(walnut,x,.46,back+.08,w,.91,.14);
        soft(porcelain,x,.41,z,w-.045,.24,d-.12);
        soft(color,x,.545,z+.35,w+.026,.185,d-.65);
        soft(cream,x,.62,back+.77,w+.04,.118,.25);
        for(const i of w>1.8?[-.5,.5]:[0])soft(porcelain,x+i,.615,back+.417,.84,.22,.44,0,.13);
        for(const i of [-1,0,1])soft(cream,x,.644,front-.32+i*.067,w,.018,.022);
        if(color===0xef887c)bunny(x+.35,.625,z,.65);
        break;
      }
      case 'side':
        soft(oak,x,.29,z,w,.56,d);soft(cream,x,.44,front,w-.06,.19,.04);
        ball(walnut,x,.44,front+.046,.07,.07,.07);
        light(x,.57,z,.64);break;
      case 'cabinet':case 'closet':{
        const h=kind==='closet'?1.55:.87;
        box(oak,x,h/2,z,w,h,d);
        const n=kind==='closet'?4:2;
        for(let i=0;i<n;i++){
          const cx=x-w/2+w/n*(i+.5);
          soft(cream,cx,h/2,front,w/n-.024,h-.08,.06);
          box(walnut,cx+(i%2?-1:1)*w/n*.31,h*.52,front+.047,.034,.19,.04);
        }
        if(kind==='cabinet')plant(x,h,z,.4);break;
      }
      case 'plant':case 'pot':plant(x,0,z,w*1.22);break;
      case 'lamp':light(x,0,z,1.6);break;
      case 'tub':
        soft(porcelain,x,.225,z,w,.45,d);
        soft(0x5badae,x,.451,z,w-.13,.024,d-.13);
        soft(0x99e1de,x,.465,z,w-.19,.02,d-.19);
        box(teal,x,.57,back+.06,.074,.26,.064);
        box(teal,x,.697,back+.14,.074,.055,.2);
        for(let i=0;i<4;i++)ball(porcelain,x+.23+.06*i,.49,z+Math.sin(i*2)*.106,.11,.09,.11);
        break;
      case 'basin':
        soft(teal,x,.275,z,w,.55,d);soft(porcelain,x,.6,z,w+.035,.16,d);
        ball(0x9fc6bf,x,.671,z,.29,.038,.46);
        box(teal,x-.15,.79,z,.05,.25,.045);
        box(teal,x-.014,.9,z,.31,.05,.05);
        cyl(0xe88160,x-.12,.74,z+.18,.1,.15,.1);
        box(cream,x-.12,.835,z+.18,.095,.045,.04);break;
      case 'toilet':
        soft(porcelain,x-w/2+.095,.38,z,.19,.76,d);
        cyl(teal,x-w/2+.095,.77,z,.066,.02,.066);
        ball(porcelain,x+.045,.18,z,w*.65,.4,d*.76);
        ball(porcelain,x+.069,.32,z,w*.84,.2,d);
        ball(0xa6ced0,x+.082,.397,z,w*.58,.045,d*.7);
        break;
      case 'desk':
        for(const s of [-1,1])box(oak,x+s*(w/2-.13),.35,z,.13,.7,d-.08);
        soft(oak,x,.745,z,w,.105,d);soft(cream,x,.825,z+.12,.63,.039,.39);
        for(let i=0;i<3;i++)box(books[i],x+.21,.853,z+.02+i*.096,.28,.01,.02,-.13);
        cyl(teal,x+.77,.914,z,.19,.23,.19);
        for(let i=0;i<4;i++)box(books[i],x+.71+i*.041,1.08,z,.032,.28,.032,0,0,.27-.144*i);
        plant(x-.78,.8,z,.47);break;
      case 'chair':case 'stool':
        cyl(oak,x,.25,z,.094,.5,.094);cyl(oak,x,.037,z,.443,.07,.443);
        cyl(kind==='chair'?0xdf7653:0xe5a052,x,.46,z,w,.15,d);
        if(kind==='chair')soft(0xe97f56,x,.74,front-.06,w,.59,.125);
        break;
      case 'shelf':
        box(walnut,x+w/2-.04,.56,z,.09,1.12,d);
        for(let i=0;i<3;i++){
          box(oak,x,.06+i*.52,z,w,.074,d);
          if(i<2)for(let j=0;j<11;j++){
            const h=.26+(i+j*7)%3*.058;
            box(books[(i*5+j)%6],x,.1+i*.52+h/2,back+.145+j*.129,.39,h,.11);
          }
        }
        bunny(x,1.13,z+.32,.6);plant(x,1.13,z-.39,.4);break;
      case 'washer':
        soft(porcelain,x,.49,z,w,.98,d);
        cyl(teal,x,.425,front,.63,.12,.63,0,Math.PI/2);
        cyl(0x81b2b9,x,.425,front+.067,.43,.024,.43,0,Math.PI/2);
        box(teal,x+.15,.86,front,.32,.071,.03);break;
      case 'fridge':
        soft(teal,x,.75,z,w,1.5,d);
        for(const [y,h] of [[.35,.57],[1.07,.8]]){
          soft(0x96b4b6,x+w/2,y,z,.055,h,d-.04);
          box(cream,x+w/2+.045,y,front-.16,.055,h*.64,.055);
        }
        break;
      case 'counter':case 'island':{
        box(teal,x,.37,z,w,.74,d);soft(cream,x,.79,z,w+.1,.1,d+.1);
        for(let i=0;i<4;i++){
          soft(kind==='counter'?0x518587:oak,x+w/2,.4,back+(i+.5)*d/4,.05,.62,d/4-.032);
          box(cream,x+w/2+.04,.6,back+(i+.5)*d/4,.035,.035,.19);
        }
        if(kind==='counter'){
          soft(0x65848b,x,.85,z,.57,.028,.84);soft(0x93a9a5,x,.87,z,.43,.019,.71);
          box(teal,x-.26,.99,z,.05,.33,.05);box(teal,x-.16,1.15,z,.23,.055,.06);
          plant(x,.84,back+.33,.45);
        }else{
          for(const s of [9.18,10.02]){
            soft(0x608e8a,x,.851,s,.67,.018,.66);
            cyl(porcelain,x+.05,.875,s,.46,.044,.46);
            cyl(0xffd69a,x+.05,.901,s,.34,.016,.34);
            cyl(0xdc8059,x-.19,.956,s+.218,.146,.19,.146);
            cyl(cream,x-.19,1.052,s+.218,.12,.012,.12);
          }
          cyl(oak,x,.87,z-.77,.5,.063,.5);
          for(let i=0;i<4;i++)ball(i%2?0xf07647:0xffaf36,x+Math.cos(i*1.58)*.129,1,z-.77+Math.sin(i*1.58)*.13,.2,.2,.2);
        }
        break;
      }
      case 'sofa':
        soft(0xc05d45,x,.265,z,w,.45,d);
        soft(0xdc7651,x,.635,back+.175,w,.96,.36);
        for(let j=-1;j<=1;j++){
          soft(0xff9961,x+j,.51,z+.14,.983,.29,.98);
          soft(0xf18754,x+j,.861,back+.33,.99,.63,.31,0,-.14);
        }
        for(const s of [-1,1]){
          soft(0xe3734e,x+s*1.62,.557,z,.32,.7,d);
          soft(s===1?0x397979:0xffce65,x+s*1.18,.9,z,.56,.56,.31,-s*.3,-.18,-s*.25);
        }
        bunny(x-.36,.65,z+.14,.82);
        break;
      case 'table':
        for(const s of [-1,1])box(walnut,x+.57*s,.221,z,.136,.44,.62);
        soft(oak,x,.47,z,w,.131,d);soft(cream,x,.528,z,w-.043,.038,d-.04);
        soft(0x508087,x-.33,.591,z,.54,.085,.66,.22);
        box(cream,x-.33,.636,z,.4,.012,.05,.22);
        cyl(porcelain,x+.44,.579,z-.1,.38,.061,.38);
        cyl(0xd57551,x+.44,.696,z-.1,.232,.2,.232);
        cyl(walnut,x+.44,.799,z-.1,.19,.01,.19);break;
      case 'tv':
        soft(oak,x,.23,z,w,.46,d);
        for(const dir of [-1,1])box(0x302739,x+dir*.75,.52,z,.13,.13,.29);
        soft(0x302739,x,1.18,z,2.34,1.32,.135);
        box(0x3f4d64,x,1.18,z-.069,2.2,1.21,.012);
        ball(0xff9361,x-.98,.546,z-.075,.046,.028,.026);
        break;
    }
    batches=layers.base;
  }

  const mat=new T.MeshLambertMaterial(),cutaways={};
  for(const [kind,layer] of Object.entries(layers)){
    const parent=cutaways[kind]=new T.Group();scene.add(parent);
    for(const [geometry,group] of layer){
      const mesh=new T.InstancedMesh(geometry,mat,group.length);
      group.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint);});
      mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
    }
  }
  const marker=new T.Mesh(new T.RingGeometry(.235,.29,36),new T.MeshBasicMaterial({color:0xfff3af}));
  marker.rotation.x=-Math.PI/2;
  const halo=new T.Mesh(new T.RingGeometry(.39,.432,48),new T.MeshBasicMaterial({color:0xfff8c1}));
  halo.rotation.x=-Math.PI/2;scene.add(marker,halo);
  const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0);
  const targets=[];
  for(const [kind,x,z,w,d] of furnishings){
    const action=stations.find(s=>s.cx===x&&s.cz===z)||
      stations.find(s=>kind==='tv'&&s.kind==='tv'||kind==='stool'&&s.kind==='snack'||kind==='plant'&&z<1&&s.kind==='garden');
    if(!action)continue;
    function target(w,h,d){
      targets.push([action,new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h,z+d/2))]);
    }
    if(kind==='tv'){
      target(2.34,1.84,.135);
      target(w,.46,d);
    }else target(w,kind==='stool'?.535:action.height,d);
  }
  function floorPoint(u,v){
    ray.setFromCamera({x:u,y:v},camera);
    let best=Infinity,picked;
    const hit=new T.Vector3();
    for(const [action,box] of targets){
      if(!ray.ray.intersectBox(box,hit))continue;
      const distance=ray.ray.origin.distanceToSquared(hit);
      if(distance<best){best=distance;picked=action;}
    }
    if(picked)return picked;
    const {x,z}=ray.ray.intersectPlane(ground,new T.Vector3());
    if(x>=0&&z>=0&&x<=16&&z<=11.2)return {x,z};
  }
  let local,watching;
  function seats(active,self,peers){
    const occupants=new Map(),slots=new Map();
    function add(station,id){
      if(station==null)return;
      if(!occupants.has(station))occupants.set(station,[]);
      occupants.get(station).push(id);
    }
    add(active?.id,self);
    for(const [id,peer] of peers)add(peer.activity?.station,id);
    for(const ids of occupants.values())if(ids.length>1){
      ids.sort((a,b)=>a-b).forEach((id,i)=>slots.set(id,{i,n:ids.length}));
    }
    return slots;
  }
  function visitor(guest,activity,now,reduced,slot){
    const station=stations[activity?.station];
    if(!station||station.kind==='toilet')return;
    const lunch=activity.kind===BOX&&station.kind==='snack';
    if(station.kind!==activity.kind&&!lunch)return;
    const active={...station,index:activity.index,elapsed:lunch?0:Math.max(0,(now-activity.at)/1000)};
    if(active.kind==='tv')watching=active;
    guest.indoor??=homeEffects(scene,guest,round,true);
    guest.indoor.pose({p:guest.peer,face:guest.peer.face,active},reduced,null,slot);
  }
  function draw(renderer,aspect,home,player,reduced,period,slot){
    if(backgroundPeriod!==period){
      scene.background?.dispose();
      scene.background=windowSky(period);
      backgroundPeriod=period;
    }
    const {p,route,closeUp}=home;
    local??=homeEffects(scene,player,round);
    const shot=local.pose(home,reduced,watching,slot);
    watching=null;
    for(const kind in cutaways)cutaways[kind].visible=kind!==home.active?.kind;
    halo.visible=!shot;
    halo.position.set(p.x,.02,p.z);
    marker.visible=!!route.length;
    if(marker.visible)marker.position.set(route.at(-1).x,.03,route.at(-1).z);
    // Keep the front windows above the controls in short landscape views.
    const framing=12.1/Math.max(.57,1-124/renderer.domElement.clientHeight);
    const h=shot?Math.max(shot[2]*(renderer.domElement.clientHeight<460?1.32:1),shot[3]/aspect):
      closeUp?Math.max(7.2,6.6/aspect):Math.max(15.2,19.35/aspect,framing);
    const focus=shot?new T.Vector3(...shot[0]):closeUp?new T.Vector3(p.x,.52,p.z):new T.Vector3(8,.58,5.72);
    camera.top=h/2;camera.bottom=-h/2;camera.right=aspect*h/2;camera.left=-camera.right;
    if(shot)camera.position.set(...shot[1]).setLength(30);
    else camera.position.set(5.8,25,19.1);
    camera.position.add(focus);camera.lookAt(focus);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    renderer.shadowMap.enabled=true;
    renderer.render(scene,camera);
  }
  return {scene,camera,draw,floorPoint,visitor,seats};
}
