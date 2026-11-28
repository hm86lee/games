const traits = {
  courage: { label: '용기', icon: '🧭' },
  kindness: { label: '다정함', icon: '💛' },
  curiosity: { label: '호기심', icon: '🔎' },
  craft: { label: '손재주', icon: '🧵' },
};

const activities = {
  stroll: { label: '꽃길 산책', icon: '🌼', energy: -1, changes: { courage: 2 }, note: '꽃길을 따라 처음 가 보는 언덕에 올랐어요.' },
  explore: { label: '숲속 탐험', icon: '🌲', from: 4, energy: -2, changes: { courage: 3, curiosity: 1 }, note: '나무뿌리 아래에서 토끼만 지나갈 수 있는 샛길을 찾았어요.' },
  play: { label: '친구와 숨바꼭질', icon: '🐿️', energy: -1, changes: { kindness: 2 }, note: '다람쥐 친구와 풀숲에서 서로를 찾아다녔어요.' },
  picnic: { label: '소풍 도시락', icon: '🧺', from: 4, energy: -2, changes: { kindness: 3, craft: 1 }, note: '친구들 몫까지 작은 간식 꾸러미를 만들었어요.' },
  observe: { label: '잎사귀 관찰', icon: '🔍', energy: -1, changes: { curiosity: 2 }, note: '잎맥이 잎사귀마다 다른 모양이라는 걸 발견했어요.' },
  stars: { label: '별 지도 그리기', icon: '🌟', from: 7, energy: -2, changes: { curiosity: 3, courage: 1 }, note: '별 세 개를 이어서 토끼 귀 모양을 그렸어요.' },
  make: { label: '종이 접기', icon: '🎨', energy: -1, changes: { craft: 2 }, note: '종이를 접어 작은 배 한 척을 완성했어요.' },
  sew: { label: '헝겊 인형 만들기', icon: '🧸', from: 7, energy: -2, changes: { craft: 3, kindness: 1 }, note: '헝겊 조각을 이어 부드러운 친구를 만들었어요.' },
  rest: { label: '간식 먹고 낮잠', icon: '🌙', energy: 3, changes: {}, note: '간식을 먹고 푹 자니 기운이 났어요.' },
};

const gardenEvents = {
  footprints: {
    week: 1, icon: '🐾', title: '문 앞의 작은 발자국', prompt: '첫날 아침, 문 앞에 작은 발자국이 이어져 있어요. 어디로 갔을까요?',
    choices: [
      { id: 'follow', label: '발자국을 따라가요', changes: { courage: 3 }, outcome: '발자국 끝에서 언덕으로 올라가는 작은 길을 찾았어요.' },
      { id: 'invite', label: '새 친구에게 쪽지를 남겨요', changes: { kindness: 3 }, outcome: '「같이 놀자!」라고 쓴 쪽지를 문 앞에 두었어요.' },
      { id: 'draw', label: '발자국 모양을 그려요', changes: { curiosity: 3 }, outcome: '앞발과 뒷발 모양이 다르다는 것을 알아챘어요.' },
    ],
  },
  seed: {
    from: 2, until: 4, trait: 'curiosity', icon: '🌱', title: '이름 모를 씨앗', prompt: '화단 옆에서 반짝이는 씨앗 하나를 발견했어요. 무엇을 해 볼까요?',
    choices: [
      { id: 'plant', label: '화분에 심고 기다려요', changes: { curiosity: 2, kindness: 1 }, outcome: '햇살이 잘 드는 창가에 화분을 놓았어요.' },
      { id: 'show', label: '정원사 두더지에게 보여 줘요', changes: { kindness: 3 }, outcome: '두더지가 씨앗을 받아 들고 다음에 꽃밭을 구경 오라고 했어요.' },
    ],
  },
  paper: {
    from: 2, until: 4, trait: 'craft', icon: '🗺️', title: '바람에 날아온 종이', prompt: '생울타리에 빈 종이 한 장이 걸렸어요. 이걸로 무엇을 만들까요?',
    choices: [
      { id: 'map', label: '정원 지도를 그려요', changes: { curiosity: 2, craft: 1 }, outcome: '지도에 연못과 버드나무를 표시했어요. 언덕 너머만 아직 비어 있어요.' },
      { id: 'boat', label: '종이배를 접어 띄워요', changes: { craft: 3 }, outcome: '색연필로 돛을 꾸민 종이배가 개울을 따라 천천히 떠갔어요.' },
    ],
  },
  puddle: {
    from: 2, until: 4, trait: 'courage', icon: '💧', title: '커다란 물웅덩이', prompt: '밤에 비가 와서 정원 길에 물웅덩이가 생겼어요. 건너편에 친구가 보여요.',
    choices: [
      { id: 'hop', label: '돌을 밟고 건너요', changes: { courage: 3 }, outcome: '발끝이 조금 젖었지만 돌을 하나씩 밟아 건넜어요.' },
      { id: 'bridge', label: '친구와 나뭇가지 다리를 놓아요', changes: { craft: 2, kindness: 1 }, outcome: '다음에 오는 친구도 건널 수 있게 나뭇가지를 가지런히 놓았어요.' },
    ],
  },
  sparrow: {
    from: 2, until: 4, trait: 'kindness', icon: '🐦', title: '참새의 떨어진 둥지', prompt: '울타리 아래에 작은 둥지가 떨어져 있어요. 참새는 주위를 빙빙 돌고 있어요.',
    choices: [
      { id: 'help', label: '두더지를 불러 함께 옮겨요', changes: { kindness: 3 }, outcome: '둥지를 낮은 가지에 올려놓자 참새가 그 위로 날아왔어요.' },
      { id: 'weave', label: '마른 풀로 둥지 받침을 만들어요', changes: { craft: 3 }, outcome: '풀을 동그랗게 엮어 바람에 흔들리지 않는 받침을 만들었어요.' },
    ],
  },
  shells: {
    from: 2, until: 5, trait: 'curiosity', icon: '🐚', title: '개울의 작은 보물', prompt: '개울가에 돌멩이 사이로 줄무늬 빈 껍데기가 반짝여요.',
    choices: [
      { id: 'notice', label: '무늬의 차이를 적어 봐요', changes: { curiosity: 3 }, outcome: '소용돌이무늬와 물결무늬를 그림 수첩에 남겼어요.' },
      { id: 'picture', label: '돌과 조개로 그림을 만들어요', changes: { craft: 2, curiosity: 1 }, outcome: '물가에 작은 달 모양을 만들었어요. 햇빛에 반짝반짝 빛나요.' },
    ],
  },
  invitation: {
    week: 5, icon: '💌', title: '한여름 초대장', prompt: '수달이 한여름 모임에 초대했어요. 친구들이 각자 준비할 일을 고르고 있어요.',
    choices: [
      { id: 'welcome', label: '처음 온 친구들을 맞이해요', changes: { kindness: 3 }, outcome: '혼자 서 있던 친구에게 먼저 인사했더니 함께 앉게 됐어요.' },
      { id: 'scout', label: '그늘이 좋은 자리를 찾아요', changes: { courage: 2, curiosity: 1 }, outcome: '개울 너머의 시원한 버드나무를 찾아 친구들을 데려왔어요.' },
      { id: 'flags', label: '모임에 걸 깃발을 만들어요', changes: { craft: 3 }, outcome: '잎사귀를 본뜬 깃발 덕분에 모임 자리를 쉽게 찾을 수 있었어요.' },
    ],
  },
  pond: {
    from: 6, until: 8, trait: 'courage', icon: '🪷', title: '연못 건너의 하얀 꽃', prompt: '연못 건너에 처음 보는 하얀 꽃이 폈어요. 물가에는 징검돌과 그늘길이 있어요.',
    choices: [
      { id: 'steps', label: '징검돌로 건너가요', requires: { courage: 6 }, changes: { courage: 4 }, outcome: '마지막 돌을 힘껏 건너니 하얀 꽃에 나비가 쉬고 있었어요.' },
      { id: 'around', label: '그늘길을 따라 걸어요', changes: { curiosity: 3 }, outcome: '돌아가는 길에 꽃뿐 아니라 두 종류의 잠자리도 만났어요.' },
    ],
  },
  bell: {
    from: 6, until: 8, trait: 'kindness', icon: '🔔', title: '풀숲에서 딸랑', prompt: '풀숲에서 딸랑 소리가 나요. 낙엽 아래에 파란 방울이 숨어 있었어요.',
    choices: [
      { id: 'return', label: '주인을 찾는 쪽지를 걸어요', changes: { kindness: 3 }, outcome: '방울에 풀잎 끈을 걸어 마을 게시판에 보관했어요.' },
      { id: 'listen', label: '바람 소리와 견주어 봐요', changes: { curiosity: 3 }, outcome: '방울과 잎사귀가 어떻게 다른 소리를 내는지 알아봤어요.' },
    ],
  },
  kite: {
    from: 6, until: 8, trait: 'craft', icon: '🪁', title: '찢어진 연', prompt: '토끼 형제가 종이 연이 찢어져 속상해해요. 어디부터 도와줄까요?',
    choices: [
      { id: 'repair', label: '함께 연을 고쳐요', changes: { craft: 3, kindness: 1 }, outcome: '천 조각으로 연을 기웠어요. 바람이 부는 날 함께 날리기로 했어요.' },
      { id: 'teach', label: '다른 놀이를 함께 해요', changes: { kindness: 3 }, outcome: '연 대신 그림자 밟기 놀이를 시작했더니 다 같이 웃었어요.' },
    ],
  },
  fireflies: {
    from: 6, until: 8, trait: 'curiosity', icon: '✨', title: '반딧불이의 밤', prompt: '해가 지자 개울가의 풀잎 사이가 반짝이기 시작했어요.',
    choices: [
      { id: 'count', label: '가만히 앉아 불빛을 세어요', changes: { curiosity: 3 }, outcome: '반딧불이 불빛이 가끔 서로 답하듯 깜빡였어요.' },
      { id: 'invite', label: '친구를 조용히 불러와요', changes: { kindness: 3 }, outcome: '친구와 말없이 앉아 불빛이 멀어질 때까지 바라봤어요.' },
      { id: 'sketch', label: '깜빡이는 순서를 그림으로 남겨요', requires: { curiosity: 8 }, changes: { curiosity: 4, craft: 1 }, outcome: '빛이 켜지고 꺼진 자리를 점으로 찍어 작은 밤 지도를 만들었어요.' },
    ],
  },
  harvest: {
    from: 6, until: 9, trait: 'kindness', icon: '🫐', title: '블루베리가 익었어요', prompt: '함께 돌본 덤불에 블루베리가 가득 열렸어요. 어떻게 나눌까요?',
    choices: [
      { id: 'share', label: '친구들 몫을 챙겨 줘요', changes: { kindness: 3 }, outcome: '오늘 못 나온 친구 몫을 작은 바구니에 담아 두었어요.' },
      { id: 'sort', label: '잎 접시와 작은 바구니를 만들어요', changes: { craft: 3 }, outcome: '잎을 접은 접시 위에 블루베리를 한 줌씩 담았어요.' },
    ],
  },
  shade: {
    from: 6, until: 8, trait: 'courage', icon: '☀️', title: '볕이 뜨거운 오후', prompt: '햇볕이 뜨거워 놀이터에 아무도 없어요. 시원하게 만날 방법이 있을까요?',
    choices: [
      { id: 'search', label: '나무 사이 그늘길을 찾아요', changes: { courage: 3 }, outcome: '작은 느티나무 숲이 낮에도 시원하다는 걸 발견했어요.' },
      { id: 'make', label: '친구들과 천으로 그늘을 만들어요', changes: { craft: 2, kindness: 1 }, outcome: '울타리에 천을 걸자 그 아래 기분 좋은 그늘이 생겼어요.' },
    ],
  },
  market: {
    week: 9, icon: '🍎', title: '가을 정원 장터', prompt: '어른 토끼가 된 첫날, 장터가 열렸어요. 토끼에게 맞는 일을 골라 봐요.',
    choices: [
      { id: 'tour', label: '숨은 정원 길을 안내해요', changes: { courage: 2, curiosity: 2 }, outcome: '친구들이 처음 보는 연못 뒷길을 함께 걸었어요.' },
      { id: 'stall', label: '손으로 만든 물건을 나눠요', changes: { craft: 3, kindness: 1 }, outcome: '잎사귀 책갈피를 받은 친구들이 다음에 같이 만들자고 했어요.' },
      { id: 'table', label: '모두 앉을 수 있는 자리를 마련해요', changes: { kindness: 4 }, outcome: '자리가 부족한 친구들을 불러 모두 함께 점심을 먹었어요.' },
    ],
  },
  lantern: {
    from: 10, until: 11, trait: 'craft', icon: '🏮', title: '달빛 등불', prompt: '해가 빨리 져서 밤길이 어두워요. 친구들은 꼬마 등불을 만들고 있어요.',
    choices: [
      { id: 'shape', label: '별 모양 등불을 접어요', requires: { craft: 10 }, changes: { craft: 4 }, outcome: '접은 종이 사이로 별 모양 빛이 새어 나왔어요.' },
      { id: 'path', label: '완성된 등불을 길가에 놓아요', changes: { kindness: 3 }, outcome: '등불을 낮은 곳에 놓아 작은 친구들도 길을 찾을 수 있었어요.' },
    ],
  },
  wind: {
    from: 10, until: 11, trait: 'courage', icon: '🍂', title: '바람이 부는 언덕', prompt: '바람이 낙엽을 소용돌이처럼 돌리고 있어요. 언덕 위에는 숲 전체가 보인대요.',
    choices: [
      { id: 'climb', label: '바람이 잦을 때 천천히 올라요', changes: { courage: 3 }, outcome: '언덕 꼭대기에서 정원의 탁 트인 가을 풍경을 봤어요.' },
      { id: 'learn', label: '낙엽이 어디로 가는지 살펴봐요', changes: { curiosity: 3 }, outcome: '바람이 불어오는 쪽을 잎사귀 움직임으로 알아냈어요.' },
    ],
  },
  postcard: {
    from: 10, until: 11, trait: 'kindness', icon: '✉️', title: '멀리 사는 친구의 편지', prompt: '봄에 이사 간 고슴도치에게 편지가 왔어요. 정원 소식이 궁금하대요.',
    choices: [
      { id: 'write', label: '함께했던 일을 떠올려 답장해요', changes: { kindness: 3 }, outcome: '고슴도치와 놀았던 날을 편지에 적어 보냈어요.' },
      { id: 'print', label: '낙엽으로 그림엽서를 만들어요', changes: { craft: 3 }, outcome: '주황색 낙엽을 찍어 정원의 가을을 한 장에 담았어요.' },
      { id: 'gather', label: '친구들의 안부를 모아 편지를 써요', requires: { kindness: 12 }, changes: { kindness: 4, craft: 1 }, outcome: '한 줄씩 모은 안부를 잎사귀 모양 편지에 담아 보냈어요.' },
    ],
  },
  sky: {
    from: 10, until: 11, trait: 'curiosity', icon: '☁️', title: '가을 구름 수첩', prompt: '파란 하늘에 토끼 귀를 닮은 구름이 떠 있어요. 구름이 금방 다른 모양으로 변하네요.',
    choices: [
      { id: 'record', label: '변하는 구름을 차례로 그려요', changes: { curiosity: 3 }, outcome: '토끼 귀가 새의 날개, 다시 긴 고래 꼬리로 바뀌었어요.' },
      { id: 'story', label: '친구에게 구름 이야기를 들려줘요', changes: { kindness: 2, curiosity: 1 }, outcome: '친구가 들려준 고래 이야기까지 수첩에 적었어요.' },
    ],
  },
  sprout: {
    from: 6, until: 8, after: 'seed/plant', icon: '🌻', title: '창가에 핀 첫 꽃', prompt: '봄에 심었던 씨앗에서 드디어 노란 꽃이 피었어요!',
    choices: [
      { id: 'give', label: '친구들에게 꽃을 보여 줘요', changes: { kindness: 3 }, outcome: '친구들이 차례로 찾아와 꽃을 보고 작은 이름을 붙여 줬어요.' },
      { id: 'watch', label: '꽃에 찾아오는 손님을 관찰해요', changes: { curiosity: 4 }, outcome: '햇살이 드는 시간마다 다른 곤충들이 꽃을 찾아왔어요.' },
    ],
  },
  mapTrail: {
    from: 6, until: 11, after: 'paper/map', icon: '⛰️', title: '지도 속 빈자리', prompt: '봄에 그린 지도의 빈자리에 있던 언덕을 찾아왔어요. 그 뒤로 길이 이어져 있어요.',
    choices: [
      { id: 'explore', label: '새 길을 따라가요', changes: { courage: 3, curiosity: 1 }, outcome: '나무 사이로 나 있는 전망대를 찾아 지도에 채워 넣었어요.' },
      { id: 'mark', label: '친구들도 찾을 표지판을 만들어요', changes: { craft: 3, kindness: 1 }, outcome: '새 길 입구에 작은 나무 표지판을 세워 두었어요.' },
    ],
  },
  newFriend: {
    from: 3, until: 4, after: 'footprints/invite', icon: '🦔', title: '쪽지에 답이 왔어요', prompt: '첫날 남겨 둔 쪽지에 답이 왔어요. 발자국의 주인은 수줍은 고슴도치였어요.',
    choices: [
      { id: 'meet', label: '고슴도치와 나란히 산책해요', changes: { kindness: 4 }, outcome: '말없이 걷다가 같은 꽃 앞에 멈춰 서서 둘 다 웃었어요.' },
      { id: 'gift', label: '손수 만든 책갈피를 선물해요', changes: { craft: 3 }, outcome: '고슴도치가 책갈피에 가장 좋아하는 꽃잎을 끼워 두었어요.' },
    ],
  },
  bellFriend: {
    from: 10, until: 11, after: 'bell/return', icon: '🎵', title: '파란 방울의 주인', prompt: '게시판에 걸어 둔 방울을 보고 오소리가 찾아왔어요. 길을 알려 주는 자기 방울이래요.',
    choices: [
      { id: 'tour', label: '오소리와 정원을 돌아봐요', changes: { kindness: 3, courage: 1 }, outcome: '오소리가 처음 가 본 길에서 방울을 흔들어 즐겁게 인사했어요.' },
      { id: 'strap', label: '잃어버리지 않게 새 끈을 달아요', changes: { craft: 4 }, outcome: '단단한 끈을 매어 주니 이제 어디서든 방울 소리를 낼 수 있어요.' },
    ],
  },
  kiteFlight: {
    from: 10, until: 11, after: 'kite/repair', icon: '🪁', title: '다시 하늘로', prompt: '여름에 고친 연을 들고 토끼 형제가 돌아왔어요. 오늘은 바람이 딱 좋아요.',
    choices: [
      { id: 'launch', label: '언덕에서 연을 먼저 띄워 봐요', changes: { courage: 4 }, outcome: '함께 고친 연이 하늘을 가로질러 새들보다 높이 날았어요.' },
      { id: 'takeTurns', label: '모두 한 번씩 연을 잡게 해요', changes: { kindness: 4 }, outcome: '아직 연을 못 잡아 본 가장 작은 친구에게도 차례가 돌아왔어요.' },
    ],
  },
  festival: {
    week: 12, icon: '🌕', title: '달빛 잔치의 마지막 부탁', prompt: '함께 보낸 계절을 기념하는 잔치가 열렸어요. 토끼는 무엇으로 오늘을 기억하고 싶을까요?',
    choices: [
      { id: 'road', label: '달이 잘 보이는 곳으로 친구들을 이끌어요', changes: { courage: 4 }, outcome: '토끼가 앞장서자 친구들이 언덕에 올라 둥근 달을 함께 봤어요.' },
      { id: 'thanks', label: '함께한 친구들에게 고마움을 전해요', changes: { kindness: 4 }, outcome: '친구들과 처음 만났던 이야기를 하나씩 나누었어요.' },
      { id: 'book', label: '올해 발견한 것들로 책을 엮어요', changes: { curiosity: 4 }, outcome: '별과 꽃, 잎과 발자국을 그린 수첩을 친구들과 읽었어요.' },
      { id: 'gift', label: '친구마다 다른 선물을 만들어요', changes: { craft: 4 }, outcome: '토끼가 기억하는 친구들의 좋아하는 것들을 모아 선물을 만들었어요.' },
    ],
  },
};

const endings = {
  courage: { icon: '🧭', title: '언덕길 탐험가', description: '낯선 길을 만날 때마다 한 걸음씩 걸어 봤어요. 이제 토끼는 새 길을 찾으면 발자국을 따라 친구들을 데려가요.', hint: '용기를 키워요.' },
  kindness: { icon: '🧺', title: '정원의 다정한 주인', description: '토끼는 친구들이 언제든 찾아와 쉴 수 있는 작은 쉼터를 열었어요. 울타리에는 항상 빈 의자 하나가 있어요.', hint: '다정함을 키워요.' },
  curiosity: { icon: '🔭', title: '풀잎 기록가', description: '작은 발자국부터 밤하늘까지 궁금해한 토끼는 정원의 계절을 그림책에 담았어요. 책을 펼치면 새로 발견할 것이 가득해요.', hint: '호기심을 키워요.' },
  craft: { icon: '🪡', title: '버드나무 공방지기', description: '손끝으로 무언가 만드는 것을 좋아한 토끼는 버드나무 밑에 공방을 열었어요. 동네 친구들이 낡은 물건을 들고 찾아와요.', hint: '손재주를 키워요.' },
  trail: { icon: '🗺️', title: '별길 지도 제작자', description: '용기와 호기심이 함께 자란 토끼는 달빛이 비치는 길까지 지도에 그렸어요. 친구들은 그 지도를 펼쳐 함께 첫 밤 산책을 떠나요.', hint: '용기와 호기심을 비슷하게 키워요.' },
  repair: { icon: '🧶', title: '숲속 수리 공방', description: '친구를 돕기 좋아하고 손재주도 좋은 토끼는 고장 난 연과 장난감을 고쳐 줘요. 공방에는 함께 만들 자리도 언제나 남아 있어요.', hint: '다정함과 손재주를 비슷하게 키워요.' },
  allRound: { icon: '🎉', title: '정원 축제 기획자', description: '길 찾기, 관찰, 손으로 만들기, 친구 맞이하기를 두루 즐긴 토끼는 모두가 자리를 찾을 수 있는 정원 축제를 열어요.', hint: '네 가지 능력을 골고루 키워요.' },
};
