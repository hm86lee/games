import {outfits} from './home-play.mjs';
import {clamp} from './walk.mjs';

// Positions use the short side so portrait and landscape have the same targets.
export function soapFilm(field,view,send,burst){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.id='film';canvas.tabIndex=0;
  canvas.setAttribute('aria-label','방울을 누르거나 쓸어 터뜨려요. 방향키로 선택하고 Enter로 터뜨려요.');
  field.append(canvas);
  const coat='#'+outfits[view.outfit()][1].toString(16).padStart(6,'0');
  let spots=[],chosen=-1,blowing,swiping=false,lastPop=-1,lastPress=-Infinity;
  const now=view.party.now;
  function circle(x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  }
  function bubble(x,y,r,selected){
    const hue=ctx.createLinearGradient(x-r,y-r,x+r,y+r);
    ['#ffeaa8','#9cfff9','#ffffff','#ff9ad5','#91cfff'].forEach((c,i)=>hue.addColorStop(i/4,c));
    const shine=ctx.createRadialGradient(x,y,0,x,y,r);
    shine.addColorStop(0,'#fff9fc18');shine.addColorStop(.68,'#c4fcff35');shine.addColorStop(1,'#8ee4ffc4');
    circle(x,y,r,shine);
    ctx.strokeStyle=selected?'#ffe176':hue;ctx.lineWidth=selected?5:2.6;ctx.stroke();
    if(r>52){
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI);ctx.scale(r,r);ctx.globalAlpha=.75;
      circle(0,-.21,.35,coat);circle(0,-.164,.257,'#ffddbf');
      circle(-.095,-.153,.023,'#493a32');circle(.095,-.153,.023,'#493a32');
      ctx.fillStyle=coat;ctx.beginPath();ctx.moveTo(-.18,.07);ctx.lineTo(.18,.07);
      ctx.lineTo(.304,.49);ctx.lineTo(-.304,.49);ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle='#fff9';ctx.lineWidth=r*.075;ctx.lineCap='round';
    ctx.beginPath();ctx.arc(x,y,r*.84,3.75,4.41);ctx.stroke();
    circle(x-.69*r,y-.255*r,.082*r,'white');
    ctx.strokeStyle='#ffcef7be';ctx.beginPath();ctx.arc(x,y,r*.85,.62,1.41);ctx.stroke();
  }
  const strength=()=>clamp((now()-blowing)/1150,0,1);
  function draw(s){
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    const u=Math.min(w,h*.86),cx=w/2,cy=h*.45;
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    const t=now();
    spots=[];
    if(blowing!=null)bubble(cx,cy+u*.12,(.065+strength()*.224)*u,false);
    else if(s.size){
      const big=s.size===2&&!(s.popped&32);
      const age=Math.max(0,t-(s.split??s.at))/1000;
      const f=view.reduced?1:Math.min(1,age*1.8);
      for(let i=big?5:0;i<(big?6:5);i++){
        if(s.popped&(1<<i))continue;
        const phase=view.reduced?0:Math.min(3,age);
        const x=cx+(big?.08*Math.sin(phase):((i-2)*.183*f))*u;
        const y=cy+u*(.14-.21*f+(big?0:(i%2?.14:-.08)*f)+.026*Math.cos(phase*2+i));
        const r=big?u*.264:Math.min(69,Math.max(23,u*.086));
        spots.push({i,x,y,r});bubble(x,y,r,chosen===i);
      }
      if(!view.reduced&&t-s.burstAt<340){
        const p=(t-s.burstAt)/340;
        for(let j=0;j<18;j++){
          const a=j*Math.PI/9;
          circle(cx+((s.last===5?0:(s.last-2)*.183)+Math.sin(a)*p*.25)*u,cy+Math.cos(a)*p*u*.24,4*(1-p),'#feffc6');
        }
      }
    }
  }
  function pop(i){
    if(i!=null&&(!view.pair||view.side!==view.game.lead)&&(lastPop!==i||now()-lastPress>230)){
      lastPop=i;lastPress=now();
      chosen=-1;spots=spots.filter(b=>b.i!==i);burst(i);
    }
  }
  function hit(e){
    const x=e.clientX,y=e.clientY;
    const item=spots.find(b=>Math.hypot(x-b.x,y-b.y)<=b.r+6);
    if(item)pop(item.i);
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    swiping=true;canvas.setPointerCapture(e.pointerId);hit(e);
  };
  canvas.onpointermove=e=>{if(swiping&&e.isPrimary)hit(e);};
  canvas.onpointerup=canvas.onpointercancel=()=>{swiping=false;};
  return {draw,
    start(){if(blowing==null&&(!view.pair||view.game.lead===view.side))blowing=now();},
    cancel(){blowing=null;swiping=false;},
    release(){if(blowing!=null){send(strength()>.48?2:1);blowing=null;chosen=-1;}},
    key(key){
      if(!spots.length)return;
      if(key==='Enter')pop(chosen<0?spots[0].i:chosen);
      else{
        const pos=spots.findIndex(b=>b.i===chosen);
        chosen=spots[pos<0?0:(pos+spots.length+(['ArrowLeft','ArrowUp'].includes(key)?-1:1))%spots.length].i;
        canvas.focus();
      }
    }
  };
}
