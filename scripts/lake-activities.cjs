const {expect}=require('@playwright/test');

// Run the same walkthrough against an intercepted LakeRoom and the public room.
const shot=(p,name)=>p.screenshot({path:'.harness/lake-observe-'+name+'.jpg',quality:92});
const tag='#nametags [data-self=false]';
const wait={timeout:20000};
const see=(page,label)=>expect(page.locator(tag)).toHaveAttribute('data-activity',label,wait);
const last=p=>p.events.findLast(e=>e.type==='pose')?.activity;
function trackPose(page,data){
  if(data==='ping'||data==='wave')return;
  const packet=JSON.parse(data);
  if(Number.isInteger(packet[0]))page.lastPose=packet;
}
async function observeActivities(a,b){
  await b.tap('#sail');
  await see(a,'보트 타기');
  // The label and its speech bubble move together. Check the visible position.
  const position=()=>a.locator(tag).boundingBox();
  const start=await position();
  expect(start).not.toBeNull();
  await b.tap('#steer0');await b.tap('#spray');
  await expect.poll(()=>[last(a)?.lane,last(a)?.jet],wait).toEqual([-1,1]);
  await expect.poll(async()=>{
    const box=await position();
    return box?Math.hypot(box.x-start.x,box.y-start.y):0;
  },wait).toBeGreaterThan(2);
  await shot(a,'boat');
  await a.keyboard.press('m');
  const dot=a.locator('#friendsMap circle');
  const x=await dot.getAttribute('cx');
  await expect(dot).not.toHaveAttribute('cx',x,wait);
  await a.keyboard.press('Escape');
  await b.tap('#leaveGame');await see(a,'');
  await shot(a,'dock');
  for(const [button,label] of [['findBun','숨바꼭질'],['picnic','도시락']]){
    await b.tap('#'+button);await see(a,label);
    expect(last(a)).toEqual({kind:button==='findBun'?6:9});
    await b.tap('#leaveGame');await see(a,'');
  }
  await a.keyboard.press('l');await see(b,'랜턴 감기');
  await a.keyboard.press('Escape');await see(b,'');
  await Promise.all([a,b].map(async page=>{
    await page.click('#map');await page.locator('#routes button').nth(3).click();
    await expect(page.locator('#visit')).toBeVisible({timeout:130000});
  }));
  async function activity(room,label){
    await b.tap('#map');await b.getByRole('button',{name:room,exact:true}).tap();
    await b.getByRole('button',{name:label,exact:true}).tap({timeout:50000});
    await expect(b.locator('#playing')).toBeVisible({timeout:40000});
  }
  await b.tap('#visit');await activity('솜이 방','침대에 눕기');
  // The local controls appear before the next throttled pose. Enter only
  // after the bedroom activity has been sent, to exercise the initial roster.
  await expect.poll(()=>b.lastPose?.[4]===1&&Array.isArray(b.lastPose[9]),wait).toBe(true);
  await expect(a.locator(tag)).toHaveCount(0);
  await a.keyboard.press('v');await see(a,'쿨쿨');
  expect(a.events.findLast(e=>e.type==='space').peers[0].activity.kind).toBe('rest');
  await a.keyboard.press('m');
  await a.getByRole('button',{name:'솜이 방',exact:true}).click();
  await expect(a.locator('#place')).toHaveText('솜이 방',{timeout:50000});
  await a.keyboard.press('z');await see(a,'쿨쿨');
  await shot(a,'bed');
  await b.context().setOffline(true);
  await expect(a.locator(tag)).toHaveCount(0,wait);
  await shot(a,'empty');
  await b.context().setOffline(false);await see(a,'쿨쿨');
  await a.keyboard.press('Enter');
  await expect(a.locator('#playEnd')).toHaveText('일어나기',wait);
  await see(a,'쿨쿨');await see(b,'쿨쿨');
  await shot(a,'two-on-bed');await a.keyboard.press('Escape');
  await b.tap('#playEnd');await see(a,'');
  await shot(a,'awake');await a.keyboard.press('z');
  for(const [room,label] of [['거실','TV 보기'],['주방','간식 먹기'],['공용 욕실','손 씻기'],['발코니','꽃 키우기']]){
    await activity(room,label);
    await see(a,room==='발코니'?'꽃 가꾸기':label);
    await b.tap(room==='주방'?'#playOther':'#playNext');
    if(room!=='발코니')await expect.poll(()=>last(a)?.index,wait).toBe(1);
    await shot(a,room);
    if(room==='주방'){
      await b.tap('#packLunch');await see(a,'도시락');
      await b.tap('#leaveGame');await see(a,label);
    }
    await b.tap('#playEnd');await see(a,'');
  }
  await activity('공용 욕실','볼일 보기');
  await expect(a.locator(tag)).toHaveCount(0,wait);
  expect(a.events.findLast(e=>e.type==='pose').p).toEqual([0,0,0,3]);
  expect(last(a)).toBeUndefined();
  await b.tap('#playEnd');await see(a,'');
  await a.keyboard.press('Escape');await b.tap('#backToLake');
  await expect(a.locator('#presence')).toContainText('2명',wait);
}

async function observePair(page){
  await expect(page.locator(tag+'[data-activity="보트 타기"]')).toHaveCount(2,wait);
  const riders=page.events.find(e=>e.type==='hello').peers.map(p=>p.activity);
  expect(riders.map(a=>a.seat).sort()).toEqual([-1,1]);
  expect(riders[0].at).toBe(riders[1].at);
  await shot(page,'pair');
}
module.exports={observeActivities,observePair,trackPose};
