const {test,expect}=require('@playwright/test');
const {mkdirSync}=require('node:fs');
const path='games/gwanggyo-lake/index.html';
test.use({launchOptions:{args:['--enable-unsafe-swiftshader']}});
// Only replace the transport. Both browsers run the release bundle and the real
// LakeRoom handles each frame with fresh, structured-cloned attachments.
const {customize,visitSpaces}=require('../lake-spaces.cjs');
const {observeActivities,observePair,trackPose}=require('../lake-activities.cjs');
async function lake(browser,baseURL,styled=false){
  const {LakeRoom}=await import('../../workers/lake/worker.mjs');
  globalThis.WebSocketRequestResponsePair=class {};
  const sockets=new Set(),errors=[];
  const room=new LakeRoom({getWebSockets:()=>[...sockets],acceptWebSocket:s=>sockets.add(s),setWebSocketAutoResponse(){}});
  mkdirSync('.harness',{recursive:true});
  async function visit(mobile,name){
    const context=await browser.newContext({baseURL,serviceWorkers:'block',isMobile:mobile,hasTouch:mobile,
      deviceScaleFactor:process.env.CI?.5:1,viewport:mobile?{width:320,height:568}:{width:960,height:620}});
    const page=await context.newPage(),events=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.routeWebSocket('wss://lake.tiny-playground-kr.workers.dev/v1/*',route=>{
      const socket={readyState:1,serializeAttachment(s){this.s=structuredClone(s);},deserializeAttachment(){return structuredClone(this.s);},
        send(data){events.push(JSON.parse(data));route.send(data);},close(code){route.close({code});}};
      route.onMessage(data=>{
        trackPose(page,data);
        if(data==='ping')route.send('pong');
        else room.webSocketMessage(socket,data);
      });
      // A closing page can destroy the intercepted transport before onClose.
      // Mirror the server's close callback exactly once in either case.
      function disconnect(){
        if(!sockets.delete(socket))return;
        socket.readyState=3;room.webSocketClose(socket,1000);
      }
      route.onClose(disconnect);
      page.once('close',disconnect);
      room.enter(socket);
    });
    await page.goto(path);
    if(styled)await customize(page,mobile);
    await page.locator('#nickname').fill(name||(mobile?'별빛수달':'Mango7'));
    if(mobile)await page.tap('#startWalk');
    else await page.keyboard.press('Enter');
    await expect(page.locator('#friends')).toHaveAttribute('data-phase','live',{timeout:20000});
    return Object.assign(page,{events});
  }
  const a=await visit(false),b=await visit(true);
  await expect(a.locator('#near')).toBeVisible();
  return {a,b,errors,visit};
}
const shot=(page,name)=>page.screenshot({path:'.harness/lake-'+name+'.png'});
// Arm a one-shot input before a short-lived control appears. On software
// WebGL, a screenshot or a second browser's action can consume the whole
// response window. Observe the real DOM and send the normal button click.
async function onAppearance(page,selector){
  await page.evaluate(selector=>{
    const observer=new MutationObserver(()=>{
      const button=document.querySelector(selector);
      if(!button||!button.getClientRects().length||button.disabled)return;
      observer.disconnect();
      button.click();
    });
    observer.observe(document.querySelector('main'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
  },selector);
}
test.afterEach(async({browser})=>{
  for(const context of browser.contexts())await context.close();
  delete globalThis.WebSocketRequestResponsePair;
});
test('chat connects a keyboard and a 320px touch screen, respects IME, hiding and re-entry',async({browser,baseURL})=>{
  test.setTimeout(180000);
  const {a,b,errors}=await lake(browser,baseURL);
  await a.keyboard.press('t');
  const input=a.locator('#chatText');
  await expect(input).toBeFocused();
  await a.keyboard.type('wasdfhmp');
  await expect(input).toHaveValue('wasdfhmp');
  await expect(a.locator('#social')).toBeHidden();
  await expect(a.locator('#panel')).toBeHidden();
  await input.fill('카톡 알려 줘');
  await a.keyboard.press('Enter');
  await expect(a.locator('#chatStatus')).toContainText('연락처');
  await input.fill('호수에서 같이 걸을까?');
  await input.dispatchEvent('compositionstart');
  await a.keyboard.press('Enter');
  await input.dispatchEvent('compositionend');
  expect(a.events.some(m=>m.type==='chat')).toBe(false);
  await a.keyboard.press('Enter');
  await expect(b.locator('#unread')).toHaveText('1');
  await expect(b.locator('#nametags b:visible')).toHaveText('호수에서 같이 걸을까?');
  await shot(b,'chat-speech');
  await b.tap('#chatOpen');
  await expect(b.locator('#near')).toBeHidden();
  await expect(b.locator('#unread')).toBeHidden();
  await expect(b.locator('#chatLog')).toContainText('Mango7');
  await b.tap('#quickChat');
  await expect(b.locator('#phrases button')).toHaveCount(16);
  await shot(b,'chat-phrases');
  await b.getByRole('button',{name:'좋아!',exact:true}).tap();
  await expect(a.locator('#chatLog .theirs')).toContainText('좋아!');
  await expect(b.locator('#chatLog .mine')).toContainText('좋아!');
  await shot(b,'chat-touch');
  await shot(a,'chat-keyboard');
  await a.keyboard.press('Escape');
  await expect(a.locator('#world')).toBeFocused();
  await expect(a.locator('#action')).toHaveText('앉아 쉬기');
  await expect(b.locator('#nametags b:visible')).toHaveCount(0,{timeout:10000});
  await b.setViewportSize({width:568,height:320});
  await b.fill('#chatText','운동장도 가자!');
  await b.tap('#chatSend');
  await expect(a.locator('#unread')).toHaveText('1');
  await b.setViewportSize({width:320,height:568});
  await b.locator('#chatLog .theirs button').tap();
  await expect(b.locator('#chatLog .theirs')).toHaveCount(0);
  await a.keyboard.press('t');
  await input.fill('기다릴게');
  await a.keyboard.press('Enter');
  await expect(a.locator('#chatLog')).toContainText('기다릴게');
  expect(b.events.filter(m=>m.type==='chat'&&m.text==='기다릴게')).toHaveLength(0);
  await b.tap('#chatEnabled');
  await expect(b.locator('#chatForm')).toBeHidden();
  await expect(b.locator('#chatLog')).toBeEmpty();
  await a.context().setOffline(true);
  await expect(a.locator('#welcome')).toBeVisible();
  await expect(a.locator('#chatPanel')).toBeHidden();
  await expect(a.locator('#chatLog')).toBeEmpty();
  await a.context().setOffline(false);
  await expect(a.locator('#presence')).toContainText('2명',{timeout:20000});
  await a.keyboard.press('t');
  await input.fill('새 산책');
  await a.keyboard.press('Enter');
  await expect(a.locator('#chatLog')).toContainText('새 산책');
  await expect(a.locator('#chatLog>div')).toHaveCount(1);
  expect(b.events.some(m=>m.type==='chat'&&m.text==='새 산책')).toBe(false);
  await b.tap('#chatEnabled');
  await b.tap('#chatClose');
  await expect(b.locator('#near')).toBeVisible();
  await a.keyboard.press('Escape');
  await a.keyboard.press('Enter');
  await expect(a.locator('#action')).toHaveText('일어나기');
  expect(errors).toEqual([]);
});

test('shared house and schoolyard keep both styles, movement, greetings and room isolation',async({browser,baseURL})=>{
  test.setTimeout(process.env.CI?460000:240000);
  const {a,b,errors}=await lake(browser,baseURL,true);
  await visitSpaces(a,b);
  expect(errors).toEqual([]);
});

test('watch a solo boat, park games, sleeping and furniture activities across re-entry',async({browser,baseURL})=>{
  test.setTimeout(process.env.CI?480000:260000);
  const {a,b,errors}=await lake(browser,baseURL);
  await observeActivities(a,b);
  expect(errors).toEqual([]);
});

test('two raincoats select by touch and F, exchange greetings and hide expressions',async({browser,baseURL})=>{
  test.setTimeout(150000);
  const {a,b,errors}=await lake(browser,baseURL);
  for(const [page,mine,friend] of [[a,'Mango7','별빛수달'],[b,'별빛수달','Mango7']]){
    await expect(page.locator('#nametags [data-self=true]')).toHaveText(mine);
    await expect(page.locator('#nametags [data-self=false]')).toHaveText(friend);
  }
  await shot(b,'before');
  await b.touchscreen.tap(50,320);
  await expect(b.locator('#social')).toBeVisible();
  await shot(b,'select');
  await onAppearance(a,'#reply');
  await b.locator('#expressions button').nth(4).tap();
  await expect.poll(()=>b.events.filter(e=>e.type==='feel').map(e=>e.value),{timeout:15000}).toEqual([4,0]);
  await shot(a,'reply');
  await a.keyboard.press('f');
  await expect(a.locator('#expressions button')).toHaveCount(7);
  await a.locator('#hideFriend').click();
  await expect(a.locator('#range')).toContainText('숨김');
  await expect(a.locator('#nametags [data-self=false]')).toHaveText('산호 비옷');
  await b.locator('#near').tap();
  await b.locator('#expressions button').nth(1).tap();
  await expect.poll(()=>b.events.some(e=>e.type==='unavailable')).toBe(true);
  await b.tap('#friends');await b.tap('#leave');
  await expect(a.locator('#social')).toBeHidden();
  await expect(a.locator('#nametags span')).toHaveCount(1);
  await expect(b.locator('#nametags span')).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function invite(a,b,i){
  await a.keyboard.press('f');
  await a.locator('#more').click();
  await a.locator('#choices button').nth(i).click();
  await expect(b.locator('#accept')).toBeVisible();
  await b.tap('#accept');
  await expect(a.locator(i>=6?'#outing':'#endPair')).toBeVisible();
  const pair=p=>p.events.findLast(e=>e.type==='pair')?.pair;
  await expect.poll(()=>pair(b)?.at).toBe(pair(a).at);
  expect(pair(a).kind).toBe(i);
  return pair(a);
}
test('park games share a hiding place, trick, swapped roles, lunch order and a boat',async({browser,baseURL})=>{
  // The late spectator loads a third WebGL scene while the other two keep
  // rendering the ride. Allow for software rendering on the Linux runner.
  test.setTimeout(process.env.CI?420000:190000);
  const {a,b,errors,visit}=await lake(browser,baseURL);
  await invite(a,b,6);
  await expect(b.locator('#counting')).toBeVisible();
  await a.click('#spot1');await a.click('#confirmSpot');
  await a.click('#spot0');await expect(b.locator('#spot0')).toHaveText('달칵!');
  await b.tap('#spot1');await expect(a.locator('#gameHint')).toContainText('찾았다');
  await b.tap('#swapRole');await a.click('#swapRole');
  await expect(a.locator('#counting')).toBeVisible();
  await b.tap('#spot2');await b.tap('#confirmSpot');await a.click('#spot2');
  await expect(b.locator('#gameHint')).toContainText('찾았다');
  await a.keyboard.press('Escape');await expect(b.locator('#outing')).toBeHidden();
  await a.waitForTimeout(4100);
  await invite(a,b,9);await b.tap('#food1');await a.click('#food1');await a.click('#cell3');
  await a.click('#lid');await expect(b.locator('#cell3')).toHaveAccessibleName('4번 귤');
  await b.tap('#cell3');await expect(a.locator('#cell3')).toBeDisabled();
  await b.tap('#leaveGame');await expect(a.locator('#outing')).toBeHidden();
  await a.waitForTimeout(4100);
  await invite(a,b,8);await a.click('#steer0');await b.tap('#spray');
  for(const p of [a,b])await expect(p.locator('#gameHint')).toContainText('분수 켜짐');
  const c=await visit(false,'노을');
  await observePair(c);
  await b.close();await expect(a.locator('#outing')).toBeHidden({timeout:12000});
  await expect(c.locator('#nametags [data-self=false]')).toHaveAttribute('data-activity','',{timeout:20000});
  expect(errors).toEqual([]);
});
test('two people high five, then agree on a walk and interrupt by keyboard',async({browser,baseURL})=>{
  test.setTimeout(150000);
  const {a,b,errors}=await lake(browser,baseURL);
  const first=await invite(a,b,0);
  await a.waitForTimeout(Math.max(0,first.at+1900-Date.now()));
  await shot(a,'five');
  await expect(b.locator('#invitation')).toBeHidden({timeout:8000});
  await invite(a,b,5);
  await b.tap('#suggest');
  await expect(b.locator('#friendsMap circle')).toHaveAttribute('stroke','#ffdc86');
  await b.locator('#routes button').nth(1).tap();
  await expect(a.locator('#proposal')).toContainText('초등학교');
  await a.locator('#accept').click();
  await expect(b.locator('#proposal')).toHaveText('광교호수초등학교 앞');
  await a.waitForTimeout(1300);
  await shot(a,'walking');
  await a.keyboard.press('ArrowLeft');
  await expect(b.locator('#endPair')).toBeHidden();
  expect(errors).toEqual([]);
});

test('share the six lights, pose and keep a local full HD photograph together',async({browser,baseURL})=>{
  test.setTimeout(200000);
  const {a,b,errors}=await lake(browser,baseURL);
  for(const p of [a,b]){
    await p.keyboard.press('l');
    for(let n=0;n<3;n++)await p.keyboard.press('ArrowRight');
    await expect(p.locator('#shared')).toContainText(p===a?'3 / 6':'6 / 6',{timeout:10000});
    await p.keyboard.press('Escape');
  }
  await expect(a.locator('#ticks')).toHaveText('3 / 6');
  await shot(a,'lights');
  await Promise.all([onAppearance(a,'#pose1'),onAppearance(b,'#pose2')]);
  await invite(a,b,4);
  for(const p of [a,b]){
    await expect.poll(()=>p.events.findLast(e=>e.type==='pair')?.pair.poses,{timeout:15000}).toEqual([1,2]);
  }
  await expect(a.locator('#proposal')).toContainText('찰칵',{timeout:15000});
  await shot(b,'countdown');
  for(const p of [a,b]){
    await expect(p.locator('#download')).toBeVisible({timeout:35000});
    const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);
    const name='.harness/lake-portrait-'+(p===a?'a':'b')+'.png';
    await file.saveAs(name);
    const bytes=require('node:fs').readFileSync(name);
    expect([bytes.readUInt32BE(16),bytes.readUInt32BE(20)]).toEqual([1920,1080]);
  }
  expect(errors).toEqual([]);
});
