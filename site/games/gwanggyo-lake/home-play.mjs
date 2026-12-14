import {furnishings,rooms,roomAt} from './plan.mjs';

// The walking target stays on the floor. Only the close-up pose goes on furniture.
export const stations=[];
function station(kind,label,item,x,z,height){
  const [,cx,cz,w,d]=item;
  stations.push({id:stations.length,kind,label,room:roomAt({x:cx,z:cz}),goal:{x,z},cx,cz,w,d,height});
}
for(const item of furnishings){
  const [kind,x,z,w]=item;
  switch(kind){
    case 'bed':{
      // Stand up in the aisle that leads back to the bedroom door.
      const [,aisle]=rooms.find(([name])=>name===roomAt({x,z}));
      station('rest','침대에 눕기',item,w>1.8?x-w/2-.39:aisle,z+.43,.72);
      break;
    }
    case 'sofa':station('tv','TV 보기',item,x+.39,7.56,1.02);break;
    case 'island':station('snack','간식 먹기',item,9.53,8.44,.91);break;
    case 'closet':station('dress','옷 갈아입기',item,14.48,1.18,1.55);break;
    case 'basin':station('wash','손 씻기',item,x+.57,z,.8);break;
    case 'toilet':station('toilet','볼일 보기',item,x+.65,z,.54);break;
    case 'pot':station('garden','꽃 키우기',item,11.56,.93,.88);break;
  }
}
export const atRoom=name=>stations.filter(s=>s.room===name);
export const homeKey='gwanggyo-lake.house.v1';
export const outfits=[
  ['개나리 노랑',0xffb82d,0xffca44,0xdf7d18],
  ['새싹 초록',0x46b899,0xace279,0x1b6c63],
  ['밤하늘 곰돌이',0x5362a9,0x8897f6,0x393763],
  ['벚꽃 토끼',0xf580a1,0xffb1bc,0xaf416a]
];
export function readHome(raw){
  const fresh={v:1,outfit:0,water:0};
  if(raw==null)return fresh;
  try{
    const {v,outfit,water}=JSON.parse(raw);
    if(v===1&&Number.isInteger(water)&&water>=0&&water<=3&&
      Number.isInteger(outfit)&&outfit>=0&&outfit<(water===3?4:3))return {v,outfit,water};
  }catch{}
  return {...fresh,locked:true};
}

const channels=['산호초 수족관','달나라 여행','오리 가족의 소풍'];
const snacks=['초코칩 쿠키','딸기','귤'];
const hints={rest:'침대',tv:'TV',snack:'식탁',dress:'옷장',wash:'세면대',toilet:'화장실',garden:'꽃 키우기'};
export const roomHint=name=>atRoom(name).map(s=>hints[s.kind]).join(' · ');

export function homePlay(view,$,sound,notice,goInside,svg){
  let prefs;
  try{prefs=readHome(localStorage.getItem(homeKey));}catch{prefs={...readHome(null),locked:true};}
  function save(){
    try{
      if(!prefs.locked&&!readHome(localStorage.getItem(homeKey)).locked){
        localStorage.setItem(homeKey,JSON.stringify(prefs));
        return;
      }
    }catch{}
    prefs.locked=true;
    notice('이 탭에서만 옷과 꽃을 기억할게요.');
  }
  const choices=$('activities'),status=$('playing'),next=$('playNext'),other=$('playOther'),end=$('playEnd');
  function refresh(){
    const h=view.home,a=h?.active;
    choices.replaceChildren();
    if(h&&!a&&!h.pending){
      for(const s of atRoom(roomAt(h.p))){
        const b=document.createElement('button');
        b.innerHTML=svg(s.kind)+s.label;
        b.onclick=()=>goInside(s.goal,s);
        choices.append(b);
      }
    }
    choices.hidden=!choices.childElementCount;
    $('packLunch').hidden=!(a?.kind==='snack'||h&&!a&&!h.pending&&atRoom(roomAt(h.p)).some(s=>s.kind==='snack'));
    $('zoom').hidden=$('backToLake').hidden=!h||!!a;
    $('photo').hidden=a?.kind==='toilet';
    status.hidden=end.hidden=!a;
    next.hidden=other.hidden=true;
    if(!a)return;
    const {kind,index}=a;
    function controls(title,finish,primary,secondary){
      status.textContent=title;
      end.textContent=finish;
      next.hidden=!primary;other.hidden=!secondary;
      next.textContent=primary||'';other.textContent=secondary||'';
      end.classList.toggle('gold',!primary);
    }
    switch(kind){
      case 'rest':controls('포근한 이불 속에서 쿨쿨…','일어나기');break;
      case 'tv':controls('채널 '+(index+1)+' · '+channels[index],'TV 끄기','다음 채널');break;
      case 'snack':controls(snacks[index]+' 냠냠!','다 먹었어요','한 입 더','다른 간식');break;
      case 'dress':controls(outfits[prefs.outfit][0]+(prefs.water<3?' · 꽃을 피우면 토끼 옷이 열려요!':''),'이 옷 입기','다음 옷');break;
      case 'wash':controls(['비누로 거품을 만들어요','손바닥과 손등을 골고루!','뽀득뽀득, 깨끗해졌어요!'][index],
        index===2?'다 씻었어요':'그만하기',['문지르기','헹구기'][index]);break;
      case 'toilet':controls('사용 중 · 문을 닫았어요','나가기','물 내리기');break;
      case 'garden':controls(prefs.water===3?'활짝 피었어요! 옷장에서 토끼 옷을 입어 봐요.':
        '꽃에 물 주기  '+prefs.water+' / 3  ·  선물은 토끼 옷!','돌아가기',prefs.water<3?'물 주기':'꽃 색 바꾸기');break;
    }
  }
  function finish(message=''){
    const h=view.home;
    h.active=h.pending=null;h.route=[];
    notice(message);refresh();$('world').focus();
  }
  function advance(changeSnack=false){
    const a=view.home.active;
    if(!a)return;
    a.elapsed=0;a.step=(a.step+1)%256;
    switch(a.kind){
      case 'toilet':
        sound.tone(392,.25);sound.tone(262,.48,.13);
        finish('물을 내렸어요. 이제 손을 씻어 볼까요?');return;
      case 'tv':a.index=(a.index+1)%channels.length;break;
      case 'snack':if(changeSnack)a.index=(a.index+1)%snacks.length;break;
      case 'dress':
        prefs.outfit=(prefs.outfit+1)%(prefs.water===3?4:3);save();break;
      case 'wash':a.index++;break;
      case 'garden':
        if(prefs.water<3){
          prefs.water++;save();
          if(prefs.water===3){sound.tone(988,.4,.14);sound.tone(1319,.55,.28);}
        }else view.home.petals=(view.home.petals+1)%3;
        break;
    }
    sound.tone(523+88*(a.index+prefs.water),.22);
    refresh();$('world').focus();
  }
  next.onclick=()=>advance();
  other.onclick=()=>advance(true);
  end.onclick=()=>finish();
  function tick(dt){
    const h=view.home;
    if(h.active){h.active.elapsed+=dt;return;}
    if(!h.pending||h.route.length)return;
    h.active={...h.pending,index:0,elapsed:0,step:0};
    h.pending=null;view.walking=false;
    notice('');refresh();sound.tone(659,.25);
  }
  function enter(){
    const h=view.home;
    if(h.active)(next.hidden?end:next).click();
    else choices.firstElementChild?.click();
  }
  return {refresh,finish,tick,enter,prefs,save};
}
