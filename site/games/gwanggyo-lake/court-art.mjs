import {clamp} from './walk.mjs';
import {HOCKEY,GOMOKU,BASKET,size,rink,hoopAt,gaugeAt,flight,band} from './court-rules.mjs';

const ink='#182d46',cream='#fff7da',mint='#68efd8',coral='#ff8873',gold='#ffce60';
const tau=Math.PI*2;
function gradient(c,y,end,...colors){
  const g=c.createLinearGradient(0,y,0,end);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function box(c,x,y,w,h,r,color){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
}
function oval(c,x,y,r,color,h=r){
  c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.fillStyle=color;c.fill();
}
function stroke(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function line(c,color,width,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  stroke(c,color,width);
}
function text(c,str,x,y,n,color){
  c.font='bold '+n+'px "Malgun Gothic",sans-serif';c.fillStyle=color;c.textAlign='center';c.fillText(str,x,y);
}
function shine(c,x,y,r){
  line(c,cream,2,x-r,y,x+r,y);line(c,cream,2,x,y-r,x,y+r);
}
function ball(c,x,y,r,orange,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r/30,r/30);
  oval(c,0,0,30,orange?gradient(c,-30,30,'#ffbd50','#fc722e','#b52b20'):gradient(c,-30,30,'#fffefd','#daeaf1','#9daec2'));
  stroke(c,orange?'#793321':ink,2);c.clip();
  if(orange){
    for(const i of [-1,1]){
      c.beginPath();c.arc(i*42,0,30,0,tau);stroke(c,'#873529',2.4);
    }
    line(c,'#873529',2.4,-30,0,30,0);line(c,'#873529',2.4,0,-30,0,30);
  }else{
    for(let i=0;i<5;i++){
      c.rotate(tau/5);line(c,ink,1.5,0,-8,0,-25);
      c.beginPath();c.moveTo(0,0);c.lineTo(-10,-4);c.lineTo(0,-13);c.lineTo(10,-4);
      c.moveTo(-15,-34);c.lineTo(0,-21);c.lineTo(15,-34);c.fillStyle=ink;c.fill();
    }
  }
  oval(c,-9,-17,8,'#ffffff66',4);c.restore();
}
function striker(c,x,y,r,color){
  oval(c,x,y+4,r,'#07213a88');
  oval(c,x,y,r,color);stroke(c,cream,1.5);
  oval(c,x,y+2,r*.67,'#0c1f4355');
  oval(c,x,y-2,r*.61,color);stroke(c,'#ffffff99',1.5);
  oval(c,x-3,y-6,r*.3,'#ffffff70',r*.16);
}
function stone(c,x,y,r,black){
  oval(c,x+1,y+2,r,'#59381961');
  oval(c,x,y,r,black?gradient(c,y-r,y+r,'#505562','#0b1626','#0b1221'):gradient(c,y-r,y+r,'#fff','#fff9ef','#c5c9d3'));
  stroke(c,black?'#0b172d':'#a68b66',.7);
  oval(c,x-r*.24,y-r*.47,r*.32,black?'#ffffff36':'#ffffffcc',r*.14);
}
function grid(c,left,top,step,n,color){
  const span=(n-1)*step;
  for(let i=0;i<n;i++){
    const a=left+i*step,b=top+i*step;
    line(c,color,1,a,top,a,top+span);line(c,color,1,left,b,left+span,b);
  }
}
export function surface(canvas,w,h){
  canvas.width=w*3;canvas.height=h*3;
  canvas.style.aspectRatio=w+'/'+h;
  const c=canvas.getContext('2d');
  c.scale(3,3);c.lineCap='round';c.lineJoin='round';
  return c;
}
export function tile(canvas,kind){
  const c=surface(canvas,144,84);
  const colors=kind===HOCKEY?['#287d9a','#144368']:kind===GOMOKU?['#ffdda0','#eab66b']:
    kind===BASKET?['#faad71','#fa7062']:['#61cc96','#1e8c73'];
  box(c,0,0,144,84,0,gradient(c,0,84,...colors));
  c.save();c.translate(72,42);c.rotate(-.25);
  if(kind===HOCKEY){
    line(c,'#c2ebff77',2,-90,0,90,0);oval(c,0,0,21,'#fff1');stroke(c,'#c2ebff77',2);
    striker(c,-32,9,17,mint);striker(c,32,-9,17,coral);
    oval(c,0,1,10,ink);oval(c,0,-1,9,gold);
  }else if(kind===GOMOKU){
    grid(c,-96,-96,24,9,'#74452288');
    for(const [x,y,b] of [[-24,0,1],[0,0,1],[24,0,1],[0,-24,0],[24,24,0]])stone(c,x,y,11,b);
  }else{
    oval(c,0,0,48,'#fff1');stroke(c,'#ffffff77',2);line(c,'#ffffff77',2,-90,0,90,0);
    oval(c,0,22,25,'#362c3b44',8);ball(c,0,-3,28,kind===BASKET,-.25);
  }
  c.restore();
  if(kind!==GOMOKU){shine(c,18,21,4);shine(c,122,59,3);}
}

export function drawRink(c,s,side,now){
  const {width:w,height:h,pad,puck,goal}=rink;
  c.save();
  if(side===1){c.translate(w,h);c.rotate(Math.PI);}
  box(c,0,0,w,h,0,gradient(c,0,h,'#274664','#145870','#163f61'));
  for(let y=10;y<h;y+=12)for(let x=6;x<w;x+=12)oval(c,x,y,1,'#d5fffe2b');
  const stripe='#c6f7ff80';
  line(c,stripe,2,0,h/2,w,h/2);
  oval(c,150,h/2,48,'#0d375844');stroke(c,stripe,2);
  oval(c,150,h/2,5,stripe);
  for(const i of [0,1]){
    const y=i?0:h,color=i?coral:mint;
    oval(c,150,y,82,color+'15');stroke(c,color,2);
    line(c,color,10,150-goal/2,y,150+goal/2,y);
    for(const x of [42,258]){
      oval(c,x,i?115:h-115,19,'#ffffff06');stroke(c,stripe,1.5);
      oval(c,x,i?115:h-115,3,stripe);
    }
    const p=s.pads[i];
    striker(c,p.x,p.y,pad,color);
  }
  const {x,y}=s.ball;
  oval(c,x,y+3,puck+2,'#092438aa');oval(c,x,y,puck,gold);stroke(c,cream,2);
  oval(c,x,y,puck*.53,'#fca236');c.restore();
  if(now<s.serve&&s.winner===null)text(c,s.turn?'골!':'준비',150,183,17,cream);
}

export function drawBoard(c,s,cursor){
  box(c,0,0,300,300,0,gradient(c,0,300,'#ffe2a2','#edb66b'));
  for(let i=0;i<300;i+=5)line(c,'#935c2312',.8,0,i,150,i+Math.sin(i),300,i);
  grid(c,10,10,20,size,'#855427');
  for(const x of [70,150,230])for(const y of [70,150,230])oval(c,x,y,2.6,'#714525');
  for(let i=0;i<s.board.length;i++){
    const x=10+i%size*20,y=10+Math.floor(i/size)*20;
    if(s.board[i]!=='0'){
      stone(c,x,y,8.9,(s.board[i]==='1')===(s.first===0));
      if(s.line?.includes(i)){oval(c,x,y,7,'#f7523c66');stroke(c,'#ff5531',2);}
      if(i===s.last)oval(c,x,y,2.8,'#f75340');
    }
    if(i===cursor&&s.winner===null){
      box(c,x-9,y-9,18,18,4,'#00767119');stroke(c,'#00796e',2.3);
    }
  }
}

function school(c){
  box(c,0,0,300,220,0,gradient(c,0,210,'#6bc5f1','#ffedbc'));
  oval(c,251,48,31,'#fff8be55');oval(c,251,48,23,'#fff6b6');
  for(const [x,y] of [[31,40],[198,76],[132,19]]){
    box(c,x-26,y,61,10,5,'#fff9e8');oval(c,x,y,12,'#fff9e8');oval(c,x+13,y,8,'#fff9e8');
  }
  for(const [x,y] of [[0,169],[220,197],[320,155]])oval(c,x,y,106,'#62a6a0',65);
  box(c,10,113,207,75,0,'#eaaf77');box(c,6,110,215,6,2,'#be674a');
  for(let i=0;i<9;i++)for(const y of [124,149]){
    box(c,18+i*22,y,14,17,1,'#fbebc1');box(c,20+i*22,y+2,10,13,0,'#6896ac');
  }
  for(let x=-6;x<=320;x+=21){
    const y=158+Math.cos(x)*7;
    oval(c,x,y,19,'#348572');oval(c,x-4,y-6,15,'#63b478');
  }
  box(c,0,166,300,25,0,'#226c65');
  for(let x=0;x<=300;x+=20)line(c,'#c8edc45c',1,x,153,x,190);
  line(c,'#d8efe08c',2,0,154,300,154);
}
export function drawHoops(c,ms,stage,shot){
  school(c);
  box(c,0,187,300,113,0,gradient(c,187,300,'#d57648','#fca55e'));
  for(let i=0;i<8;i++)line(c,'#bd533950',1,0,188+i*i*2,300,188+i*i*2);
  oval(c,150,205,114,'#bc553a66',30);stroke(c,cream,1.8);
  line(c,cream,2,40,260,97,188,203,188,260,260);
  const x=hoopAt(ms,stage);
  box(c,x-5,68,10,130,3,'#354d68');
  box(c,x-58,28,116,70,7,'#fff5de');stroke(c,ink,3);
  box(c,x-50,36,100,54,3,'#e2f1ef');stroke(c,'#47869d',2);
  box(c,x-21,59,42,26,1,'#fff6db');stroke(c,'#df5039',3);
  oval(c,x,91,26,'#723e2b88',6);stroke(c,'#b5281e',4);
  for(let i=-24;i<24;i+=8){
    line(c,'white',1.6,x+i,94,x+(i+8)*.65,123);
    line(c,'white',1.6,x+i+8,94,x+i*.65,123);
  }
  oval(c,x,122,16,'#ffffff26',3);stroke(c,'white',1.4);
  const t=shot?clamp((ms-shot.ms)/flight,0,1.5):0;
  const bx=shot?150+(shot.x-150)*t:150,by=225-134*t-410*t*(1-t);
  if(t<1.36){
    oval(c,bx,246-46*t,26-9*t,'#71362255',5);
    ball(c,bx,by,25-11*t,true,-.35+5*t);
  }
  c.beginPath();c.ellipse(x,91,26,6,0,0,Math.PI);stroke(c,'#ff5632',4);
  if(shot?.made&&t>=1){shine(c,x-36,78,6);shine(c,x+33,105,4);}
  // The painted band and the shot test use the same normalized interval.
  box(c,8,260,284,34,16,'#102942');
  box(c,20,272,260,10,5,'#ec9871');
  const half=130*band(stage);
  box(c,150-half,266,half*2,22,4,mint);
  line(c,ink,1.3,150,266,150,288);
  const pointer=150+130*gaugeAt(ms,stage);
  box(c,pointer-3,264,6,26,3,cream);stroke(c,'#26394c',1.5);
}
function glove(c,x,y,flip){
  c.save();c.translate(x,y);c.rotate(flip*.36);c.scale(flip,1);
  box(c,-8,8,18,8,2,'#ff9c4b');box(c,-10,-8,21,19,6,'#fff6cf');
  for(let i=0;i<4;i++)box(c,-10+i*5.3,-16+Math.abs(i-1),4.9,15,2.4,'#fff6cf');
  line(c,'#fff6cf',7,6,4,15,-4);line(c,'#ffaf51',3,-6,4,6,4);c.restore();
}
export function drawGoal(c,shot,progress){
  school(c);
  box(c,0,182,300,88,0,gradient(c,182,270,'#257b55','#64ba73'));
  for(let i=0;i<6;i++)line(c,'#21795833',15,i*60,183,i*80-50,270);
  line(c,'#fff9',2,0,190,300,190);oval(c,150,251,120,'#0000',20);stroke(c,'#fff9',2);
  box(c,14,42,272,145,1,'#174a58b3');
  for(let i=14;i<=286;i+=8)line(c,'#fff4',.7,i,42,i,186);
  for(let i=42;i<=186;i+=8)line(c,'#fff4',.7,14,i,286,i);
  line(c,'#36576a',10,12,188,12,39,288,39,288,188);
  line(c,'#fffdf4',7,12,188,12,39,288,39,288,188);
  const target=i=>[60+90*(i%3),78+72*Math.floor(i/3)];
  const t=1-(1-progress)**2;
  if(shot){
    const [x,y]=target(shot.save);
    glove(c,150+(x-150)*t-14,147+(y-147)*t,1);
    glove(c,150+(x-150)*t+14,147+(y-147)*t,-1);
    const [u,v]=target(shot.kick);
    const saved=shot.save===shot.kick;
    ball(c,150+(u-150)*t,230+(v-230)*t-50*t*(1-t)+(saved?18*t:0),21-9*t,false,5*t);
    if(t===1)text(c,saved?'선방!':'골!',150,225,22,cream);
  }else{
    oval(c,150,249,24,'#143d3d66',5);ball(c,150,227,22,false,.16);
  }
}
