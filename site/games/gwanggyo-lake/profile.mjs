export const hairNames=['밤색 앞머리','양 갈래 땋기','곱슬머리','검은 단발'];
export const faceNames=['미소','눈웃음','동그란 안경','주근깨'];
export const hats=['옷과 세트','없음','새싹','곰 귀','토끼 귀','빨간 리본'];
export const styleKey='gwanggyo-lake.style.v1';
export const PARK=0,HOME=1,YARD=2;
export const space=view=>view.home?HOME:view.yard?YARD:PARK;
export const fieldWidth=11,fieldDepth=7;
export function validStyle(style){
  const limits=[hairNames.length,faceNames.length,4,hats.length];
  return Array.isArray(style)&&style.length===limits.length&&style.every((n,i)=>Number.isInteger(n)&&n>=0&&n<limits[i]);
}
export function readStyle(raw,outfit){
  const fresh=[0,0,outfit,0];
  if(raw==null)return {style:fresh};
  try{
    const {v,hair,face,hat}=JSON.parse(raw);
    const style=[hair,face,outfit,hat];
    if(v===1&&validStyle(style))return {style};
  }catch{}
  return {style:fresh,locked:true};
}

// Styles in the lake and at home share the existing wardrobe and flower unlock.
export function dressUp(view,play,outfits,$,frame){
  const {prefs}=play;
  let saved;
  try{saved=readStyle(localStorage.getItem(styleKey),prefs.outfit);}
  catch{saved={...readStyle(null,prefs.outfit),locked:true};}
  const style=saved.style;
  let dirty=false;
  view.style=()=>{style[2]=prefs.outfit;return style;};
  const inputs=['hair','face','outfit','hat'].map($);
  function refresh(){
    const choices=[hairNames,faceNames,outfits.slice(0,prefs.water===3?4:3).map(o=>o[0]),hats];
    view.style();
    inputs.forEach((el,i)=>{
      el.replaceChildren(...choices[i].map((name,n)=>new Option(name,n)));
      el.value=String(style[i]);
      el.onchange=()=>{
        style[i]=Number(el.value);
        dirty=true;
        prefs.outfit=style[2];
        view.changed=true;
      };
    });
  }
  function toggle(open){
    $('identityForm').hidden=open;
    $('wardrobe').hidden=!open;
    $('welcomeTitle').textContent=open?'내 캐릭터':'광교호수공원';
    if(open)refresh();
    frame();
    (open?inputs[0]:$('nickname')).focus();
  }
  $('customize').onclick=()=>toggle(true);
  $('doneStyle').onclick=()=>toggle(false);
  refresh();
  return ()=>{
    if(!$('wardrobe').hidden){toggle(false);return false;}
    if(!dirty)return true;
    dirty=false;play.save();
    try{
      if(!saved.locked&&!readStyle(localStorage.getItem(styleKey),prefs.outfit).locked){
        const [hair,face,,hat]=style;
        localStorage.setItem(styleKey,JSON.stringify({v:1,hair,face,hat}));
      }
    }catch{saved.locked=true;}
    return true;
  };
}
