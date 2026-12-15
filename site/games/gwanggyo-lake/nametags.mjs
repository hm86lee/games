import * as T from '../school-days/vendor/three.module.min.js';
import {clamp} from './walk.mjs';
import {coats,label} from './together.mjs';
import {labels} from './activity.mjs';
import {BOAT} from './outings.mjs';

// Project the same interpolated 3D positions as the renderer. DOM text stays
// legible on narrow displays and is never part of the saved canvas or mirror.
export function nameTags(){
  const layer=document.getElementById('nametags');
  const point=new T.Vector3(),tags=new Map();
  function clear(){
    tags.clear();layer.replaceChildren();
  }
  function draw(view,camera,local,guests){
    const {self,peers}=view.party;
    if(!self||view.watch!=null||view.home?.active?.kind==='toilet'||view.mode==='reflection'||view.mode==='leaves'){
      if(tags.size)clear();
      return;
    }
    const width=layer.clientWidth,height=layer.clientHeight;
    const visible=new Set(),rows=[],now=view.party.now();
    function place(person,model,mine){
      const {actor,avatar,badge,pin,headroom}=model;
      const kind=person.activity?.kind;
      if(!actor.visible||actor.position.distanceTo(local.actor.position)>(kind===BOAT?60:18))return;
      point.copy(actor.position);
      if(kind==='rest'){point.z-=.76;point.y+=.64;}
      else point.y+=actor.scale.y*Math.max(1.89+avatar.position.y+headroom,badge.visible?badge.position.y+.35:0);
      point.project(camera);
      if(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1)return;
      if(pin)pin.visible=false;
      const id=mine?self:person.id;
      visible.add(id);
      let group=tags.get(id);
      if(!group){
        group=document.createElement('div');
        const bubble=document.createElement('b'),tag=document.createElement('span');
        bubble.hidden=true;
        group.append(bubble,tag);
        tag.dataset.self=String(mine);
        group.style.setProperty('--coat',mine?'#ffcb51':coats[id-1]);
        layer.append(group);tags.set(id,group);
      }
      const [bubble,tag]=group.children;
      const line=!person.hidden&&person.speech?.until>now?person.speech.text:'';
      if(bubble.textContent!==line){
        bubble.textContent=line;
        bubble.hidden=!line;
      }
      if(tag.dataset.style!==model.style)tag.dataset.style=model.style;
      const activity=person.hidden?'':labels[kind]||'';
      if(tag.dataset.activity!==activity)tag.dataset.activity=activity;
      let name=mine?view.nick||'나':label(person);
      if(mine&&view.duplicate)name+=' · '+self;
      if(tag.textContent!==name)tag.textContent=name;
      rows.push({tag:group,x:(point.x+1)*width/2,y:(1-point.y)*height/2});
    }
    place(view,local,true);
    for(const [id,peer] of peers){
      const guest=guests.get(id);
      if(guest?.peer===peer)place(peer,guest,false);
    }
    for(const [id,tag] of tags)if(!visible.has(id)){tag.remove();tags.delete(id);}
    // Stack overlapping labels above each other, with a small edge inset.
    const placed=[];
    for(const row of rows.sort((a,b)=>b.y-a.y)){
      const w=row.tag.offsetWidth,h=row.tag.offsetHeight;
      let x=clamp(row.x-w/2,4,width-w-4);
      let y=row.y-h;
      for(const rect of placed){
        if(x>=rect.right+4||x+w<=rect.left-4||y>=rect.bottom+3||y+h<=rect.top-3)continue;
        // A short sideways shift keeps adjacent speakers above their own heads.
        const side=row.x>(rect.left+rect.right)/2?rect.right+4:rect.left-w-4;
        if(placed.length===1&&Math.abs(side-x)<Math.max(30,w*.4)&&side>=4&&side+w<=width-4)x=side;
        else y=rect.top-h-3;
      }
      placed.push({left:x,right:x+w,top:y,bottom:y+h});
      row.tag.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
    }
  }
  return draw;
}
