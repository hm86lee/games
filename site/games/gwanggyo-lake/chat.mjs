import {space} from './profile.mjs';
import {coats,label} from './together.mjs';
import {chatErrors,chatLimit,checkChat,phrases} from './chat-rules.mjs';

const $=id=>document.getElementById(id);
const hint='공개 채팅이에요. 실명과 연락처는 빼 주세요.';
export function chatUI(view,halt,social){
  const party=view.party,open=$('chatOpen'),panel=$('chatPanel'),input=$('chatText');
  const log=$('chatLog'),quick=$('phrases'),toggle=$('quickChat'),unread=$('unread');
  const status=$('chatStatus'),enabled=$('chatEnabled');
  const find=sid=>[...party.peers.values()].find(p=>p.sid===sid);
  const available=()=>party.chatReady&&view.home?.active?.kind!=='toilet';
  let pending,composing=false;

  function tell(text=hint,error=false){
    status.textContent=text;
    status.classList.toggle('error',error);
  }
  function count(){
    const n=log.querySelectorAll('[data-unread]').length;
    unread.hidden=!n;
    unread.textContent=n?String(n):'';
  }
  function showPhrases(on){
    quick.hidden=!on;
    log.hidden=on;
    toggle.textContent=on?'대화 보기':'빠른 말';
    toggle.setAttribute('aria-expanded',String(on));
    if(on)quick.scrollTop=0;
    else{
      for(const row of log.children)delete row.dataset.unread;
      count();
      log.scrollTop=log.scrollHeight;
    }
  }
  function empty(){
    pending=null;
    input.value='';
    log.replaceChildren();
    view.speech=null;
    for(const peer of party.peers.values())peer.speech=null;
    showPhrases(false);
    tell();
  }
  function close(){
    if(!panel.open)return;
    composing=false;
    panel.close();
    $('world').focus({preventScroll:true});
  }
  function show(keyboard){
    if(!available()||panel.open||view.game||view.mode)return;
    halt();social.dismiss();
    $('chatTitle').textContent=['공원 채팅','집 채팅','운동장 채팅'][space(view)];
    enabled.checked=!view.chatOff;
    $('chatForm').hidden=!!view.chatOff;
    tell(view.chatOff?'채팅을 켜면 새 대화부터 보여요.':hint);
    panel.showModal();
    showPhrases(false);
    if(keyboard&&!view.chatOff)input.focus();
  }
  open.onclick=()=>show(false);
  $('chatClose').onclick=close;
  panel.oncancel=e=>{e.preventDefault();if(!composing)close();};
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  };
  enabled.onchange=()=>{
    view.chatOff=$('startChatOff').checked=!enabled.checked;
    party.send('listen',+enabled.checked);
    empty();
    $('chatForm').hidden=view.chatOff;
    if(view.chatOff)tell('채팅을 껐어요. 대화와 말풍선이 사라져요.');
  };
  function send(value){
    if(pending||composing)return;
    const {error,text}=checkChat(value);
    if(error)return tell(chatErrors[error],true);
    const payload=typeof value==='string'?text:value;
    if(!available()||view.chatOff||!party.send('chat',payload,space(view)))return tell(chatErrors.unavailable,true);
    pending={value};
    tell('보내는 중…');
  }
  toggle.onclick=()=>{showPhrases(quick.hidden);tell();};
  phrases.forEach((text,i)=>{
    const button=document.createElement('button');
    button.textContent=text;
    button.onclick=()=>send(i);
    quick.append(button);
  });
  input.onfocus=()=>{if(!quick.hidden)showPhrases(false);};
  input.addEventListener('compositionstart',()=>{composing=true;});
  input.addEventListener('compositionend',()=>{composing=false;});
  input.onkeydown=e=>{
    if(e.key==='Enter'&&(e.repeat||e.isComposing||composing||e.keyCode===229))e.preventDefault();
  };
  input.oninput=()=>{
    const n=[...input.value.normalize('NFC')].length;
    tell(n?'연락처는 빼 주세요.　'+n+' / '+chatLimit:hint,n>chatLimit);
  };
  $('chatForm').onsubmit=e=>{
    e.preventDefault();
    send(input.value);
  };

  function receive(msg){
    if(view.chatOff||!available()||msg.space!==space(view))return;
    const mine=msg.sid===party.sid,person=mine?view:find(msg.sid);
    if(!person||person.hidden||person.private||typeof msg.text!=='string'||checkChat(msg.text).text!==msg.text)return;
    if(mine){
      if(pending?.value===input.value)input.value='';
      pending=null;
      if(!quick.hidden){showPhrases(false);toggle.focus();}
      tell();
    }
    person.speech={text:msg.text,until:msg.now+4000};
    const row=document.createElement('div'),name=document.createElement('strong'),body=document.createElement('div');
    row.dataset.sid=msg.sid;
    row.className=mine?'mine':'theirs';
    name.textContent=mine?'나':label(person);
    body.textContent=msg.text;
    row.style.setProperty('--coat',mine?'#ffcf79':coats[person.id-1]);
    row.append(name,body);
    if(!mine){
      const hide=document.createElement('button');
      hide.textContent='숨김';
      hide.setAttribute('aria-label',label(person)+' 채팅과 요청 숨기기');
      hide.onclick=()=>{
        if(find(msg.sid)===person)social.hide(person,true);
        else forget(msg.sid);
        tell('이 친구의 대화를 숨겼어요.');
      };
      row.append(hide);
      if(!panel.open||!quick.hidden)row.dataset.unread='';
    }
    const follow=mine||log.scrollHeight-log.scrollTop-log.clientHeight<20;
    log.append(row);
    if(log.childElementCount>30)log.firstElementChild.remove();
    if(follow)log.scrollTop=log.scrollHeight;
    count();
  }
  function forget(sid){
    const peer=find(sid);
    if(peer)peer.speech=null;
    for(const row of [...log.children])if(row.dataset.sid===sid)row.remove();
    count();
  }
  function event(msg){
    if(msg.type==='clear'){close();empty();}
    if(msg.type==='ask'||msg.type==='pair'&&msg.pair.ids.includes(party.sid))close();
    if(msg.type==='hidden')forget(msg.sid);
    if(msg.type==='chat')receive(msg);
    if(msg.type==='chatError'&&pending){
      pending=null;
      tell(chatErrors[msg.error]||chatErrors.unavailable,true);
    }
  }
  function sync(){
    const hidden=!available();
    if(open.hidden!==hidden){
      open.hidden=hidden;
      if(hidden){close();empty();}
    }
  }
  return {show,sync,event,get open(){return panel.open;}};
}
