// Both ends use the same phrase numbers. Append new phrases without reordering.
export const phrases=[
  '안녕!', '같이 놀자!', '여기로 와!', '고마워!',
  '좋아!', '다음에 하자', '잠깐만 기다려 줘', '따라와!',
  '보트 탈까?', '숨바꼭질하자!', '비눗방울 불자!', '소풍 가자!',
  '집에 가자!', '운동장에 가자!', '사진 찍자!', '또 만나!'
];
export const chatLimit=40,chatInterval=2000,repeatInterval=10000;
export const chatErrors={
  length:'한 번에 1~40자로 적어 주세요.',
  contact:'연락처, 주소, 링크는 보낼 수 없어요.',
  words:'친구에게 다정한 말로 바꿔 주세요.',
  symbols:'한글, 영문, 간단한 기호로 적어 주세요.',
  wait:'한 번 보내고 2초만 기다려 주세요.',
  repeat:'같은 말은 잠시 뒤에 보내 주세요.',
  unavailable:'지금은 채팅을 보낼 수 없어요.'
};

export function checkChat(value){
  if(Number.isInteger(value))value=phrases[value];
  if(typeof value!=='string'||value.length>160)return {error:'length'};
  const text=value.normalize('NFC').trim().replace(/ +/g,' ');
  if(!text||[...text].length>chatLimit)return {error:'length'};
  const folded=text.normalize('NFKC').toLowerCase();
  const key=folded.replace(/[^가-힣ᄀ-ᇿa-z0-9]/gu,'');
  if(/[@/:\\]|[a-z0-9가-힣]\s*\.\s*(?:[a-z]{2}|한국)/.test(folded)||
    (folded.match(/\d/g)||[]).length>2||
    /https?|www|전화|연락처|번호|주소|이메일|카톡|카카오톡|오픈톡|인스타|디엠|디스코드|텔레그램|kakao|insta|discord|telegram|[공영일이삼사오육칠팔구]{6}/.test(key))return {error:'contact'};
  if(/시발|씨발|ᄉᄇ|ᄇᄉ|씹|병신|개새|개색|꺼져|죽어|섹스|야동|자살해|fuck|shit|bitch|sex/.test(key))return {error:'words'};
  if(!/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 .,!?'~^()…♡♥❤★☆\p{Emoji_Presentation}]+$/u.test(text))return {error:'symbols'};
  return {text,key:key||text};
}
