// Shared by the room and the form. A nickname is a label, never a session key.
export function nickname(value){
  if(typeof value!=='string'||value.length>32)return '';
  const name=value.normalize('NFC').trim();
  if(!/^[가-힣A-Za-z]{1,8}[0-9]{0,2}$/.test(name)||name.length>8)return '';
  if(/운영자|관리자|전화|연락처|카톡|카카오톡|인스타|디엠|주소|학교|시발|씨발|병신|개새끼|섹스|admin|staff|fuck|shit|sex|kakao|insta/i.test(name))return '';
  return name;
}

export function suggestion(){
  const pick=values=>values[Math.floor(Math.random()*values.length)];
  return pick(['노을','달빛','봄날','햇살','별빛','새벽','물결','민트','구름','초록'])+
    pick(['토끼','오리','수달','고래','다람쥐','여우','나비','새싹','참새','고양이']);
}
