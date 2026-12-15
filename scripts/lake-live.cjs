// Run explicitly after a release. --preview uses local dist files and the real Worker.
const {chromium,expect}=require('@playwright/test');
const {createPreview}=require('./preview.cjs');
const {once}=require('node:events');
const {mkdirSync}=require('node:fs');
const base='https://hm86lee.github.io/games/';
const {customize,visitSpaces}=require('./lake-spaces.cjs');
const {observeActivities,observePair,trackPose}=require('./lake-activities.cjs');
const spaces=process.argv.includes('--spaces');
const social=process.argv.includes('--social');
const switching=process.argv.includes('--switch');
const preview=process.argv.includes('--preview');

(async()=>{
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL});
  const errors=[];
  let server;
  try{
    if(preview){
      server=createPreview({basePath:'/games/',isRelease:true});
      server.listen(0,'127.0.0.1');
      await once(server,'listening');
    }
    mkdirSync('.harness',{recursive:true});
    async function visit(mobile,width){
      const context=await browser.newContext({
        serviceWorkers:preview?'block':'allow',
        viewport:width?{width,height:Math.round(width*2.22)}:mobile?{width:320,height:568}:{width:1140,height:680},
        isMobile:mobile,hasTouch:mobile
      });
      if(preview)await context.route(base+'**',async route=>{
        const url=new URL(route.request().url());
        const response=await context.request.get('http://127.0.0.1:'+server.address().port+url.pathname);
        await route.fulfill({response});
      });
      const page=await context.newPage(),events=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('websocket',ws=>{
        ws.on('framesent',frame=>trackPose(page,frame.payload));
        ws.on('framereceived',frame=>{
          if(frame.payload!=='pong')events.push(JSON.parse(frame.payload));
        });
        ws.on('socketerror',e=>console.log('socket',String(e).slice(0,150)));
      });
      await page.goto(base+'games/gwanggyo-lake/index.html');
      await page.waitForSelector('#nickname');
      if(spaces)await customize(page,mobile);
      expect(events).toHaveLength(0);
      return {page,events,context};
    }
    const a=switching?await visit(true,360):await visit(false);
    const b=await visit(true,switching?320:undefined);
    const count=(client,room,n)=>expect(client.page.locator('#presence')).toHaveText(room+'번 호수 · '+n+'명',{timeout:20000});
    const shot=(client,name)=>client.page.screenshot({path:'.harness/lake-'+name+'.jpg',quality:90});
    const choose=async room=>{
      await b.page.tap('#friends');
      await b.page.getByRole('button',{name:room+'번 호수',exact:true}).tap();
    };
    if(switching){
      await switchBrowsers(a,b,shot,count);
      expect(errors).toEqual([]);
      return;
    }
    await a.page.selectOption('#startRoom','3');
    await a.page.locator('#nickname').fill('노을토끼');
    await a.page.keyboard.press('Enter');
    await count(a,3,1);
    await b.page.selectOption('#startRoom','3');await shot(b,'rooms');
    await b.page.locator('#nickname').fill('물빛수달');
    await b.page.tap('#startWalk');
    await count(b,3,2);await count(a,3,2);
    await checkNames(a,b);
    console.log('Two independent sessions joined room 3.');
    await shot(a,'together');await shot(b,'touch');
    if(process.argv.includes('--chat')){
      await a.page.keyboard.press('t');
      await a.page.fill('#chatText','호수에서 같이 걸을까?');
      await a.page.keyboard.press('Enter');
      await expect(b.page.locator('#unread')).toHaveText('1');
      await expect(b.page.locator('#nametags b:visible')).toHaveText('호수에서 같이 걸을까?');
      await shot(b,'live-chat-speech');
      await b.page.tap('#chatOpen');
      await expect(b.page.locator('#chatLog')).toContainText('노을토끼');
      await b.page.tap('#quickChat');
      await b.page.getByRole('button',{name:'좋아!',exact:true}).tap();
      await expect(a.page.locator('#chatLog .theirs')).toContainText('좋아!');
      await shot(b,'live-chat-touch');await shot(a,'live-chat-keys');
      await b.page.locator('#chatLog .theirs button').tap();
      await expect(b.page.locator('#chatLog .theirs')).toHaveCount(0);
      await expect(a.page.locator('#nametags b:visible')).toHaveCount(0,{timeout:10000});
      await a.page.fill('#chatText','다음에 또 만나!');
      await a.page.keyboard.press('Enter');
      await expect(a.page.locator('#chatLog')).toContainText('다음에 또 만나!');
      await a.page.keyboard.press('Escape');
      await a.context.setOffline(true);await count(b,3,1);
      expect(b.events.some(e=>e.type==='chat'&&e.text==='다음에 또 만나!')).toBe(false);
      await a.context.setOffline(false);await count(a,3,2);await count(b,3,2);
      await expect(a.page.locator('#chatLog')).toBeEmpty();
      expect(errors).toEqual([]);
      console.log('Chat, bubbles, quick reply, hiding and reconnect verified',preview?'with local release':'on Pages');
      return;
    }
    if(process.argv.includes('--activities')){
      await a.page.keyboard.press('f');await a.page.click('#more');
      await a.page.locator('#choices button').nth(8).click();await b.page.tap('#accept');
      await a.page.click('#steer0');await b.page.tap('#spray');
      const c=await visit(false);
      await c.page.selectOption('#startRoom','3');await c.page.fill('#nickname','노랑오리');
      await c.page.keyboard.press('Enter');await count(c,3,3);
      await observePair(Object.assign(c.page,{events:c.events}));
      await b.page.tap('#leaveGame');
      await expect(c.page.locator('#nametags [data-activity="보트 타기"]')).toHaveCount(0);
      await c.context.close();await count(a,3,2);
      await observeActivities(Object.assign(a.page,{events:a.events}),Object.assign(b.page,{events:b.events}));
      expect(errors).toEqual([]);
      console.log('Spectator activities verified',preview?'with local release':'on Pages');
      return;
    }
    if(spaces){
      await visitSpaces(Object.assign(a.page,{events:a.events}),Object.assign(b.page,{events:b.events}));
      expect(errors).toEqual([]);
      console.log('Shared spaces and styles verified',preview?'with local release':'on Pages');
      return;
    }
    if(process.argv.includes('--games')){
      await checkGames(a,b,shot);
      expect(errors).toEqual([]);
      console.log('All four park games verified',preview?'with local release':'on Pages');
      return;
    }
    if(social){
      await playTogether(a,b,shot,count,choose);
      expect(errors).toEqual([]);
      console.log('Social walk verified',preview?'with local release':'on Pages');
      return;
    }
    await b.page.tap('#hello');
    await expect.poll(()=>a.events.some(x=>x.type==='wave')).toBe(true);
    await expect(a.page.locator('#notice')).toContainText('손을 흔들어요');
    await a.page.keyboard.down('d');
    try{
      await expect.poll(()=>b.events.some(e=>e.type==='pose'&&e.p[0]>90&&e.p[3]===1),{timeout:12000}).toBe(true);
    }finally{await a.page.keyboard.up('d');}
    await expect.poll(()=>b.events.at(-1)?.p?.[3]).toBe(0);
    await b.page.tap('#map');
    await expect(b.page.locator('#friendsMap circle')).toHaveCount(1);
    await b.page.tap('#close');
    await b.page.tap('#action');
    await expect.poll(()=>a.events.at(-1)?.p?.[3]).toBe(2);
    await a.page.keyboard.press('Enter');
    await expect.poll(()=>b.events.at(-1)?.p?.[3]).toBe(2);
    await shot(a,'bench');
    console.log('Motion, greeting, map and seats passed.');
    await choose(2);await count(a,3,1);await count(b,2,1);
    await choose(3);await count(a,3,2);await count(b,3,2);
    await b.page.tap('#lamp');await b.page.tap('#wind');await b.page.tap('#close');
    await b.context.setOffline(true);
    await count(a,3,1);
    await expect(b.page.locator('#joinStatus')).toContainText('인터넷');
    await b.context.setOffline(false);
    await count(a,3,2);await count(b,3,2);
    await expect(b.page.locator('#ticks')).toHaveText('1 / 6');
    await b.page.tap('#friends');await b.page.tap('#leave');
    await count(a,3,1);
    await expect(b.page.locator('#nickname')).toHaveValue('');
    await a.page.close();
    expect(errors).toEqual([]);
    console.log('Room isolation, saved lantern, reconnect and leave passed.');
  }finally{
    await browser.close();
    server?.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

async function checkGames(a,b,shot){
  const left=a.page,right=b.page;
  let last=0;
  async function agree(name){
    const delay=last+4400-Date.now();
    if(delay>0)await left.waitForTimeout(delay);
    await left.keyboard.press('f');
    await left.click('#more',{timeout:8000});
    await left.locator('#choices').getByRole('button',{name,exact:true}).click({timeout:10000});
    last=Date.now();
    await right.tap('#accept',{timeout:12000});
    for(const p of [left,right])await expect(p.locator('#gameTitle')).toHaveText(name,{timeout:12000});
  }
  async function stop(){
    await left.keyboard.press('Escape');
    await expect(right.locator('#outing')).toBeHidden({timeout:10000});
  }
  await agree('숨바꼭질');
  await left.click('#spot2');await left.click('#confirmSpot');
  await expect(right.locator('#spot2')).toBeVisible();
  await left.click('#spot0');await expect(right.locator('#spot0')).toHaveText('달칵!');
  await right.tap('#spot2');await expect(left.locator('#gameHint')).toContainText('찾았다');
  await shot(b,'live-bunny');
  await right.tap('#swapRole');await left.click('#swapRole');
  await expect(left.locator('#counting')).toBeVisible();await stop();
  console.log('Hiding, trick, reveal and role change passed.');
  await agree('도시락 가게');
  await right.tap('#food2');await left.click('#food2');await left.click('#cell1');await left.click('#lid');
  await expect(right.locator('#cell1')).toHaveAccessibleName('2번 쿠키');
  await right.tap('#cell1');await expect(left.locator('#cell1')).toBeDisabled();
  await stop();console.log('Lunch order and delivery passed.');
  await agree('무지개 보트');
  await left.click('#steer0');await right.tap('#spray');
  await expect(right.locator('#gameHint')).toContainText('무지개 아래',{timeout:45000});
  await shot(b,'live-boat');await stop();
  console.log('Boat and fountain passed.');
  await Promise.all([left,right].map(async p=>{
    await p.click('#map');await p.locator('#routes button').nth(1).click();
    await expect(p.locator('#bubbles')).toBeVisible({timeout:70000});
  }));
  await left.waitForTimeout(800);await agree('왕비눗방울');
  await left.keyboard.down('Space');await left.waitForTimeout(900);await left.keyboard.up('Space');
  await expect(right.locator('#gameHint')).toContainText('왕방울을');
  await right.waitForTimeout(700);await shot(b,'live-soap');
  await right.touchscreen.tap(160,235);
  await expect(left.locator('#gameHint')).toContainText('친구가 방울');
  await right.close();
  await expect(left.locator('#outing')).toBeHidden({timeout:20000});
  console.log('Bubble split and live socket departure passed.');
}
async function checkNames(a,b){
  for(const [client,self,other] of [[a,'노을토끼','물빛수달'],[b,'물빛수달','노을토끼']]){
    await expect(client.page.locator('#nametags [data-self=true]')).toHaveText(self);
    await expect(client.page.locator('#nametags [data-self=false]')).toHaveText(other);
  }
}
async function switchBrowsers(a,b,shot,count){
  // Headless Chromium keeps both contexts visible. Only simulate the browser
  // visibility event. Network, worker, timers and rendering remain real.
  const hide=(p,hidden)=>p.page.evaluate(hidden=>{
    Object.defineProperties(document,{
      hidden:{configurable:true,value:hidden},
      visibilityState:{configurable:true,value:hidden?'hidden':'visible'}
    });
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  for(const client of [a,b])await expect(client.page.locator('#startRoom')).toHaveValue('1');
  await shot(b,'switch-entry');
  await a.page.locator('#nickname').fill('노을토끼');
  await a.page.keyboard.press('Enter');
  await count(a,1,1);
  await hide(a,true);
  await b.page.locator('#nickname').fill('물빛수달');
  await shot(b,'switch-nickname');
  await b.page.tap('#startWalk');
  await count(b,1,2);
  await b.page.waitForTimeout(27000);
  await count(b,1,2);
  await expect(b.page.locator('#near')).toBeVisible();
  await shot(b,'switch-kept');
  await hide(b,true);await hide(a,false);
  await count(a,1,2);
  await a.page.waitForTimeout(18000);
  await count(a,1,2);
  await shot(a,'switch-back');
  await hide(b,false);
  await checkNames(a,b);
  await b.page.tap('#hello');
  await expect.poll(()=>a.events.some(e=>e.type==='wave')).toBe(true);
  for(const client of [a,b]){
    expect(client.events.filter(e=>e.type==='hello')).toHaveLength(1);
    expect(client.events.filter(e=>e.type==='leave')).toHaveLength(0);
  }
  await b.page.tap('#friends');await b.page.tap('#leave');
  await count(a,1,1);
  console.log('Nickname entry and labels, two portrait contexts, 27 s + 18 s hidden, same sockets, wave and leave passed.');
}

async function playTogether(a,b,shot,count,choose){
  const desktop=a.page,mobile=b.page;
  const last=(p,type)=>p.events.findLast(e=>e.type===type);
  const input=async i=>{
    await desktop.keyboard.press('f');
    await desktop.click('#more');
    await desktop.locator('#choices button').nth(i).click();
    await expect(mobile.locator('#accept')).toBeVisible({timeout:10000});
  };
  const agree=async i=>{
    await input(i);
    await mobile.tap('#accept');
    await expect(desktop.locator('#endPair')).toBeVisible({timeout:10000});
    const pair=last(a,'pair').pair;
    await expect.poll(()=>last(b,'pair')?.pair.at,{timeout:8000}).toBe(pair.at);
    expect(pair.kind).toBe(i);
    return pair;
  };
  const delay=ms=>desktop.waitForTimeout(ms);
  const done=async()=>expect(desktop.locator('#invitation')).toBeHidden({timeout:15000});
  await expect(mobile.locator('#near')).toBeVisible();
  if(process.argv.includes('--capacity'))await capacity(a,b);
  await mobile.touchscreen.tap(50,320);
  await expect(mobile.locator('#social')).toBeVisible();
  await shot(b,'live-menu');
  await mobile.locator('#expressions button').nth(4).tap();
  await expect(desktop.locator('#reply')).toBeVisible();
  await delay(450);await shot(a,'live-heart');
  await desktop.click('#reply');
  await expect(mobile.locator('#reply')).toBeVisible();
  await input(1);
  await mobile.tap('#decline');await done();
  expect(last(a,'retract').reason).toBe('decline');
  await delay(4050);
  await input(2);await desktop.click('#cancel');
  await expect(mobile.locator('#invitation')).toBeHidden();
  await delay(4050);
  await input(0);await expect(mobile.locator('#invitation')).toBeHidden({timeout:20000});
  await done();
  console.log('Touch selection, heart, reply, decline, cancel and 15 s timeout passed.');
  await agree(0);
  await delay(1990);await shot(a,'live-five');await done();
  await delay(500);
  await agree(2);
  await delay(1940);await shot(a,'live-dance');
  await desktop.keyboard.press('ArrowLeft');
  await expect(mobile.locator('#endPair')).toBeHidden();
  await delay(2200);
  await agree(3);await delay(1700);await shot(a,'live-sit');
  await mobile.tap('#endPair');await done();
  for(const {page} of [a,b]){
    await page.keyboard.press('l');
    for(let i=0;i<3;i++)await page.keyboard.press('ArrowRight');
    await expect(page.locator('#shared')).toContainText(page===desktop?'3 / 6':'6 / 6');
    await page.keyboard.press('Escape');
  }
  await delay(1600);await shot(a,'live-lights');
  await agree(4);
  await desktop.click('#pose1');await mobile.tap('#pose2');
  await expect(mobile.locator('#proposal')).toContainText('찰칵',{timeout:12000});
  await shot(b,'live-countdown');
  for(const {page} of [a,b]){
    const link=page.locator('#download');
    await expect(link).toBeVisible({timeout:20000});
    const [file]=await Promise.all([page.waitForEvent('download'),link.click()]);
    const path='.harness/lake-live-'+(page===desktop?'desktop':'touch')+'.png';
    await file.saveAs(path);
    const png=require('node:fs').readFileSync(path);
    expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([1920,1080]);
    await page.click('#discard');
  }
  console.log('Joint animations, bench, lights and two local full HD photos passed.');
  await done();
  await agree(5);
  await mobile.tap('#suggest');
  await expect(mobile.locator('#friendsMap circle')).toHaveAttribute('stroke','#ffdc86');
  await mobile.locator('#routes button').nth(1).tap();
  await desktop.click('#accept');
  await expect(mobile.locator('#proposal')).toContainText('초등학교');
  await delay(2500);await shot(a,'live-walk');
  await expect(desktop.locator('#place')).toContainText('초등학교',{timeout:30000});
  await delay(1500);await mobile.tap('#endPair');await done();
  await desktop.click('#sound');
  await mobile.tap('#action');await desktop.click('#action');
  await mobile.locator('.keys button').nth(1).tap();
  await expect.poll(()=>last(a,'note')?.value).toBe(1);
  await desktop.locator('.keys button').first().click();
  await expect.poll(()=>last(b,'note')?.value).toBe(0);
  await shot(a,'live-music');
  await desktop.keyboard.press('Escape');await mobile.tap('#close');
  await agree(1);
  await delay(1800);await shot(a,'live-bow');
  await done();await delay(500);
  await agree(5);
  await b.context.setOffline(true);await count(a,3,1);await done();
  await b.context.setOffline(false);await count(a,3,2);
  await expect(mobile.locator('#endPair')).toBeHidden();
  await choose(2);await count(a,3,1);await count(b,2,1);
  const history=a.events.length;
  await mobile.tap('#hello');await delay(900);
  expect(a.events.slice(history).some(e=>e.type==='wave')).toBe(false);
  await choose(3);await count(a,3,2);
  console.log('Shared destination, duet notes, bow, interrupted pair, reconnect and room isolation passed.');
}

// Two rendered clients plus six short-lived sockets in a previously empty room.
// Record traffic visible at the observing client, excluding the join burst.
async function capacity(a,b){
  const room=lastRoom(a);
  const metrics=await a.page.evaluate(async url=>{
    const guests=[];
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    async function join(){
      return new Promise((resolve,reject)=>{
        const ws=new WebSocket(url);
        ws.onclose=e=>e.code===4001?resolve(null):reject(new Error('unexpected close '+e.code));
        ws.onmessage=e=>{
          const hello=JSON.parse(e.data);
          if(hello.type!=='hello')return;
          ws.send('["join",0]');
          const x=125*(hello.id-1);
          ws.send(JSON.stringify([x,Math.round(Math.sqrt(3200**2-x**2)),314,0]));
          guests.push(ws);resolve(ws);
        };
      });
    }
    try{
      for(let i=0;i<6;i++)if(!await join())throw new Error('Room is in use');
      const full=await join()===null;
      await wait(900);
      const dt=[],received={count:0,bytes:0},sent={count:0,bytes:0};
      let running=true,last=performance.now();
      function frame(t){
        if(!running)return;
        if(t>last)dt.push(t-last);
        last=t;requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      guests[0].onmessage=e=>{received.count++;received.bytes+=e.data.length;};
      const start=performance.now();
      for(let n=0;n<18;n++){
        for(const [i,ws] of guests.entries()){
          const x=125*(i+2)+n*3;
          const packet=JSON.stringify([x,Math.round(Math.sqrt(3200**2-x**2)),157,n===17?0:1]);
          sent.count++;sent.bytes+=packet.length;ws.send(packet);
        }
        await wait(180);
      }
      await wait(450);running=false;
      const elapsed=performance.now()-start;
      dt.sort((a,b)=>a-b);
      return {full,elapsed,frames:dt.length,fps:Math.round(dt.length*1000/elapsed),p95ms:dt[Math.floor(dt.length*.95)],sent,received};
    }finally{for(const ws of guests)ws.close();}
  },room);
  console.log('8 connections',JSON.stringify(metrics));
  expect(metrics.full).toBe(true);
  expect(metrics.frames).toBeGreaterThan(0);
  expect(metrics.received.count).toBe(90);
  await expect(a.page.locator('#presence')).toHaveText('3번 호수 · 2명',{timeout:15000});
  await expect(b.page.locator('#presence')).toHaveText('3번 호수 · 2명',{timeout:15000});
}
function lastRoom(client){
  if(client.events.find(e=>e.type==='hello').peers.length)throw new Error('Use an empty room');
  return 'wss://lake.tiny-playground-kr.workers.dev/v1/3';
}
