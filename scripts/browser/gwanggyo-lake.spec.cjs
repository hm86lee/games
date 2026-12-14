const {test,expect}=require('@playwright/test');
const path='games/gwanggyo-lake/index.html';
const saveKey='gwanggyo-lake.v1';
const previous=require('./gwanggyo-lake-b54ad27.json');
test.use({
  launchOptions:{args:['--enable-unsafe-swiftshader']},
  // Keep CSS dimensions while reducing raster work on the software renderer.
  ...(process.env.CI && {deviceScaleFactor:.5})
});
const entry=async page=>expect(page.locator('#nickname')).toBeVisible({timeout:30000});
const ready=async page=>expect(page.locator('#friends')).toHaveAttribute('data-phase','live',{timeout:30000});
async function start(page){
  await entry(page);
  await page.fill('#nickname','물결별');
  await page.keyboard.press('Enter');
  await ready(page);
}
async function mockRoom(page){
  await page.routeWebSocket('wss://lake.tiny-playground-kr.workers.dev/v1/*',socket=>{
    socket.onMessage(data=>{if(data==='ping')socket.send('pong');});
    socket.send(JSON.stringify({type:'hello',id:1,peers:[]}));
  });
}
async function read(page) {
  return page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
}

test('start by keyboard, wind, sit, save a photo and rejoin after opening offline',async({page,context})=>{
  test.setTimeout(90000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await mockRoom(page);
  await page.goto('./');
  await page.getByRole('link',{name:/광교호수공원/}).click();
  await entry(page);
  await expect(page.locator('#nickname')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await expect(page.locator('#nickError')).toBeVisible();
  await expect(page.locator('main')).toBeHidden();
  await start(page);
  await page.keyboard.press('l');
  for(let i=0;i<6;i++)await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tip')).toContainText('금빛 길');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await expect(page.locator('#action')).toHaveText('일어나기');
  const download=page.waitForEvent('download');
  await page.locator('#photo').click();
  const file=await download;
  expect(file.suggestedFilename()).toMatch(/광교호수공원.*\.png/);
  expect(await file.failure()).toBeNull();
  await page.keyboard.press('Escape');
  await page.keyboard.down('d');
  await expect(page.locator('#place')).toHaveText('원천호수 산책길',{timeout:18000});
  await page.keyboard.up('d');
  await page.keyboard.press('m');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('#action')).toHaveText('앉아 쉬기',{timeout:15000});
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);
  await page.reload();
  await entry(page);
  await expect(page.locator('#nickname')).toHaveValue('');
  await page.fill('#nickname','하늘별');await page.keyboard.press('Enter');
  await expect(page.locator('#joinStatus')).toContainText('인터넷');
  await page.keyboard.press('Escape');
  await expect(page.locator('main')).toBeHidden();
  await context.setOffline(false);
  await ready(page);
  await expect(page.locator('#ticks')).toHaveText('6 / 6');
  await page.keyboard.press('l');
  await page.keyboard.press('Enter');
  expect(await read(page)).toMatchObject({ticks:1,lit:true});
  await page.keyboard.press('Escape');
  await page.locator('main').getByRole('link',{name:'작은 놀이터로'}).click();
  await expect(page.locator('h1')).toContainText('오늘은');
  expect(errors).toEqual([]);
});

test('keyboard visit from Hillstate keeps the lake room and returns to the same deck',async({page})=>{
  test.setTimeout(process.env.CI?180000:105000);
  const errors=[],joins=[],poses=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.routeWebSocket('wss://lake.tiny-playground-kr.workers.dev/v1/*',socket=>{
    joins.push(socket.url());
    socket.onMessage(data=>{
      if(data==='ping')return socket.send('pong');
      const p=JSON.parse(data);
      if(Number.isInteger(p[0]))poses.push(p);
    });
    socket.send(JSON.stringify({type:'hello',id:1,sid:'solo',now:Date.now(),peers:[]}));
  });
  await page.goto(path);await entry(page);
  const press=key=>page.keyboard.press(key);
  const visit=page.getByRole('button',{name:'솜이네 놀러가기'});
  await expect(visit).toBeHidden();
  expect(joins).toHaveLength(0);
  await page.fill('#nickname','노을');
  await press('Enter');
  await expect(page.locator('#presence')).toHaveText('1번 호수 · 1명');
  await press('v');await expect(page.locator('#location')).toHaveText('광교호수공원');
  const chooseFourth=async()=>{
    await press('m');
    for(let i=0;i<4;i++)await press('Tab');
    await press('Enter');
  };
  await chooseFourth();
  await expect(visit).toBeVisible({timeout:process.env.CI?100000:55000});
  await expect(page.locator('#action')).toHaveText('물빛 만지기');
  await expect.poll(()=>poses.at(-1)?.[3]).toBe(0);
  const before=poses.at(-1);
  await press('v');
  await expect(page.locator('#location')).toHaveText('솜이네 집');
  await expect(page.locator('#place')).toHaveText('현관');
  await expect(page.locator('#friends')).toBeDisabled();
  await expect.poll(()=>poses.at(-1)?.[4]).toBe(1);
  await press('p');await press('l');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await chooseFourth();
  await expect(page.locator('#place')).toHaveText('솜이 방',{timeout:20000});
  await press('Enter');
  await expect(page.locator('#playEnd')).toHaveText('일어나기',{timeout:15000});
  await press('Escape');
  await expect(page.locator('#activities')).toContainText('침대에 눕기');
  await expect(page.locator('#location')).toHaveText('솜이네 집');
  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#place')).toHaveText('복도',{timeout:12000});
  await page.keyboard.up('ArrowDown');
  await press('z');await expect(page.locator('#zoom')).toHaveText('집 전체 보기');
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  expect(joins).toHaveLength(1);
  await press('Escape');
  await expect(page.locator('#place')).toHaveText('힐스테이트 광교 수변길');
  await expect(page.locator('#presence')).toHaveText('1번 호수 · 1명');
  expect(joins).toHaveLength(1);
  await expect.poll(()=>poses.at(-1)).toEqual(before);
  expect(poses.filter(p=>p[4]===1).some(p=>p[3]===1)).toBe(true);
  await expect(visit).toBeVisible();
  await press('Enter');
  await expect(page.locator('#reflection')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('lake at 320px',()=>{
  test.use({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  test('KST sky updates during a visit and a saved profile reopens with its unlocked coat',async({page})=>{
    test.setTimeout(90000);
    await mockRoom(page);
    await page.clock.setFixedTime(new Date('2026-12-13T15:00:00Z'));
    await page.goto(path);await entry(page);
    const skies=new Set();
    for(const [i,name] of ['새벽','아침','낮','저녁','밤'].entries()){
      await page.clock.setFixedTime(new Date(Date.UTC(2026,11,14,[0,5,10,17,20][i]-9)));
      await expect(page.locator('#world')).toHaveAttribute('data-period',name);
      await expect(page.locator('#timeLabel')).toContainText(name);
      const photo=await page.screenshot({path:'.harness/lake-sky-'+i+'.jpg'});
      skies.add(photo.toString('base64'));
    }
    expect(skies.size).toBe(5);
    await page.evaluate(()=>{
      localStorage.setItem('gwanggyo-lake.house.v1','{"v":1,"outfit":3,"water":3}');
    });
    await page.reload();await entry(page);await page.tap('#customize');
    await expect(page.locator('#outfit')).toHaveValue('3');
    await page.selectOption('#hair','3');await page.selectOption('#face','2');await page.selectOption('#hat','1');
    await page.tap('#doneStyle');await start(page);
    await expect(page.locator('#nametags [data-self=true]')).toHaveAttribute('data-style','3.2.3.1');
    await page.reload();await start(page);
    await expect(page.locator('#nametags [data-self=true]')).toHaveAttribute('data-style','3.2.3.1');
  });
  test('requires a nickname, joins room one, recovers and offers other rooms when full',async({page})=>{
    test.setTimeout(150000);
    const sent=[];
    let joins=0,connection;
    await page.routeWebSocket('wss://lake.tiny-playground-kr.workers.dev/v1/*',socket=>{
      joins++;connection=socket;
      if(socket.url().endsWith('/2')){
        socket.close({code:4001,reason:'full'});
        return;
      }
      socket.onMessage(data=>{
        if(data==='ping')socket.send('pong');
        else sent.push(data);
      });
      socket.send(JSON.stringify({type:'hello',id:1,peers:[{id:2,p:[125,3198,314,0]}]}));
    });
    await page.goto(path);await entry(page);
    await expect(page.locator('#nickname')).toHaveValue('');
    await expect(page.locator('#startRoom')).toHaveValue('1');
    await page.touchscreen.tap(4,5);
    await page.keyboard.press('Escape');
    await expect(page.locator('#welcome')).toBeVisible();
    await expect(page.locator('main')).toBeHidden();
    expect(joins).toBe(0);
    await page.tap('#another');
    await expect(page.locator('#nickname')).not.toHaveValue('');
    await page.fill('#nickname','01012345');
    await page.tap('#startWalk');
    await expect(page.locator('#nickError')).toBeVisible();
    expect(joins).toBe(0);
    await page.fill('#nickname','호수별7');
    await page.tap('#startWalk');
    await expect(page.locator('#presence')).toHaveText('1번 호수 · 2명');
    await page.tap('#hello');
    await expect.poll(()=>sent.includes('wave')).toBe(true);
    await page.keyboard.press('m');
    await expect(page.locator('#friendsMap circle')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.tap('#action');
    await expect.poll(()=>sent.includes('[0,3200,314,2]')).toBe(true);
    await connection.close({code:1011});
    await expect.poll(()=>joins,{timeout:10000}).toBe(2);
    await expect(page.locator('#presence')).toHaveText('1번 호수 · 2명');
    await expect(page.locator('#nametags [data-self="true"]')).toHaveText('호수별7');
    await page.keyboard.press('p');
    await page.locator('#rooms button').nth(1).tap();
    await expect(page.locator('#nickError')).toContainText('가득');
    await expect(page.locator('#nickname')).toHaveValue('호수별7');
    await expect(page.locator('main')).toBeHidden();
    await page.selectOption('#startRoom','3');await page.tap('#startWalk');
    await expect(page.locator('#presence')).toHaveText('3번 호수 · 2명');
    await page.tap('#friends');await page.tap('#leave');
    await entry(page);
    await expect(page.locator('#nickname')).toHaveValue('');
    await expect(page.locator('#startRoom')).toHaveValue('1');
    await expect(page.locator('#nametags span')).toHaveCount(0);
    await expect(page.locator('main')).toBeHidden();
    await expect(page.locator('#ticks')).toHaveText('0 / 6');
    expect(await read(page)).toBeNull();
  });
  test('tap and swipe, visit all stops, cancel a walk and restore sound and progress',async({page,context})=>{
    test.setTimeout(process.env.CI ? 300000 : 165000);
    await mockRoom(page);
    await page.goto(path);await start(page);
    await page.tap('#sound');
    await page.tap('#lamp');
    await page.tap('#wind');
    const handle=await page.locator('#wind').boundingBox();
    const cdp=await context.newCDPSession(page);
    const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:handle.y+30}]:[]});
    await touch('touchStart',80);
    await touch('touchMove',160);
    await touch('touchEnd');
    await expect(page.locator('#count')).toContainText('4 / 6');
    await page.tap('#close');
    await page.reload();await start(page);
    await expect(page.locator('#ticks')).toHaveText('4 / 6');
    await expect(page.locator('#sound')).toHaveAttribute('aria-label','소리 끄기');
    await page.tap('#sound');
    await page.tap('#lamp');
    await page.tap('#wind');await page.tap('#wind');
    await page.tap('#close');
    await page.tap('#action');
    await page.setViewportSize({width:568,height:320});
    await expect(page.locator('#action')).toHaveText('일어나기');
    await page.tap('#action');
    await page.setViewportSize({width:320,height:568});
    const go=async i=>{
      await page.tap('#map');
      await page.locator('#routes button').nth(i).tap();
    };
    await go(1);await page.tap('#action');
    await expect(page.locator('#action')).not.toHaveText('멈추기');
    for(const [i,name] of [[1,'나뭇잎 연주'],[2,'오리에게 인사'],[3,'물빛 만지기'],[0,'앉아 쉬기']]){
      await go(i);
      await expect(page.locator('#action')).toHaveText(name,{timeout:process.env.CI ? 85000 : 42000});
      const animal=['오리','까치','뱀','고라니'][i];
      await expect(page.locator('#watch')).toHaveText(animal+' 보기');
      await page.tap('#watch');
      await expect(page.locator('#watch')).toHaveAttribute('aria-pressed','true');
      await page.screenshot({path:'.harness/lake-animal-'+i+'.jpg'});
      await page.keyboard.press('Escape');
      await expect(page.locator('#watch')).toHaveAttribute('aria-pressed','false');
      if(i===3){
        await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
        const prior=await read(page);
        await page.getByRole('button',{name:'솜이네 놀러가기'}).tap();
        await context.setOffline(true);
        await expect(page.locator('#place')).toHaveText('현관');
        await expect(page.locator('#lamp')).toBeHidden();
        // The open part of the rug next to the coffee table in the 320px cutaway.
        await page.touchscreen.tap(204,336);
        await expect(page.locator('#place')).toHaveText('거실',{timeout:25000});
        await page.tap('#zoom');
        await page.getByRole('button',{name:'방 찾아가기'}).tap();
        await page.getByRole('button',{name:'솜이 방'}).tap();
        await expect(page.locator('#place')).toHaveText('솜이 방',{timeout:25000});
        await page.setViewportSize({width:568,height:320});
        await page.tap('#zoom');
        await page.setViewportSize({width:320,height:568});
        await page.tap('#backToLake');
        await expect(page.locator('#joinStatus')).toContainText('인터넷');
        await context.setOffline(false);await ready(page);
        await expect(page.locator('#place')).toHaveText('힐스테이트 광교 수변길');
        await expect(page.locator('#action')).toHaveText(name);
        expect(await read(page)).toEqual(prior);
      }else await expect(page.locator('#visit')).toBeHidden();
      await page.tap('#action');
      if(i===1){
        await page.locator('.keys button').first().tap();
        await page.tap('#auto');
        await expect(page.locator('#auto')).toHaveAttribute('aria-pressed','true');
        await page.tap('#close');
      }else if(i===2)await expect(page.locator('#notice')).toContainText('오리');
      else if(i===3){
        // The 480 ms pulse can finish before tap() returns on a slow GPU.
        const ripple=page.locator('#ripples button').nth(4);
        await ripple.evaluate(button=>{
          window.rippleStates=[];
          const observer=new MutationObserver(()=>{
            const lit=button.classList.contains('play');
            window.rippleStates.push(lit);
            if(!lit)observer.disconnect();
          });
          observer.observe(button,{attributes:true,attributeFilter:['class']});
        });
        await ripple.tap();
        await expect.poll(()=>page.evaluate(()=>window.rippleStates)).toEqual([true,false]);
        await page.tap('#close');
      }
    }
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await context.setOffline(true);
    await page.reload();await entry(page);
    await expect(page.locator('main')).toBeHidden();
    expect(await read(page)).toMatchObject({ticks:6,lit:true,sound:false});
  });

  test('park games on the deck and school path support touch, keys, photos and a return',async({page})=>{
    test.setTimeout(160000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await mockRoom(page);await page.goto(path);await start(page);
    const tap=id=>page.tap('#'+id,{timeout:18000});
    const shot=name=>page.screenshot({path:'.harness/play-'+name+'.png'});
    await shot('entry');await tap('findBun');await shot('hide');
    await tap('spot0');await expect(page.locator('#spot0')).toBeDisabled();
    await tap('spot2');await expect(page.locator('#gameHint')).toContainText('찾았다');
    await shot('bunny');
    await Promise.all([page.waitForEvent('download',{timeout:30000}),tap('snap')]);
    await tap('again');await tap('peek');await page.keyboard.press('Escape');
    await tap('picnic');await tap('food2');await tap('cell0');await tap('cell2');
    await tap('food0');await tap('cell4');await shot('tray');await tap('lid');await tap('openLunch');
    await tap('cell4');await expect(page.locator('#cell4')).toBeDisabled();
    await tap('refill');await expect(page.locator('#cell4')).toBeEnabled();
    await tap('leaveGame');await tap('sail');await tap('steer0');await tap('spray');
    await shot('boat');
    await expect(page.locator('#gameHint')).toContainText('무지개 아래',{timeout:40000});
    await shot('rainbow');await tap('leaveGame');
    await tap('map');await page.locator('#routes button').nth(1).tap();
    await page.tap('#bubbles',{timeout:85000});
    await page.keyboard.down('Space');await page.waitForTimeout(800);await page.keyboard.up('Space');
    await expect(page.locator('#gameHint')).toContainText('왕방울을');
    await shot('soap');
    await page.keyboard.press('ArrowLeft');await page.keyboard.press('Enter');
    await expect(page.locator('#gameHint')).toContainText('쓸거나');
    await tap('leaveGame');await expect(page.locator('#action')).toHaveText('나뭇잎 연주');
    expect(errors).toEqual([]);
  });
  test('Somi’s house lets visitors play offline, grow flowers and keep a new outfit',async({page,context})=>{
    test.setTimeout(process.env.CI?360000:240000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await mockRoom(page);
    await page.goto(path);await entry(page);
    await page.evaluate(async old=>{
      localStorage.setItem('gwanggyo-lake.v1',JSON.stringify(old));
      await navigator.serviceWorker.ready;
    },previous);
    await page.reload();await start(page);
    const tap=id=>page.tap('#'+id);
    const choose=name=>page.getByRole('button',{name,exact:true}).tap({timeout:35000});
    const playing=page.locator('#playing');
    async function play(room,label){
      if(room){
        await tap('map');await choose(room);
        await expect(page.locator('#place')).toHaveText(room,{timeout:40000});
      }
      await choose(label);
      await expect(playing).toBeVisible({timeout:30000});
    }
    await tap('map');await page.locator('#routes button').nth(3).tap();
    await page.locator('#visit').tap({timeout:110000});
    await context.setOffline(true);
    // Direct tap on the coral bed in the full cutaway.
    await page.touchscreen.tap(114,246);
    await expect(page.locator('#playEnd')).toHaveText('일어나기',{timeout:35000});
    await expect(page.locator('#place')).toHaveText('솜이 방');
    await tap('playEnd');
    await play('공용 욕실','볼일 보기');
    await expect(page.locator('#photo')).toBeHidden();
    await choose('물 내리기');
    await play(null,'손 씻기');
    await choose('문지르기');await choose('헹구기');
    await expect(playing).toContainText('깨끗');
    await choose('다 씻었어요');
    await play('주방','간식 먹기');
    await choose('다른 간식');await choose('한 입 더');
    await expect(playing).toContainText('딸기');
    await tap('packLunch');await tap('food2');await tap('cell0');await tap('food0');await tap('cell4');
    await tap('lid');await tap('leaveGame');
    await expect(playing).toContainText('딸기');
    await tap('playEnd');
    await play('거실','TV 보기');
    await choose('다음 채널');await expect(playing).toContainText('달나라');
    await choose('TV 끄기');
    await play('발코니','꽃 키우기');
    for(let i=0;i<3;i++)await choose('물 주기');
    await expect(playing).toContainText('토끼 옷');
    await tap('playEnd');
    await play('드레스룸','옷 갈아입기');
    for(let i=0;i<3;i++)await choose('다음 옷');
    await expect(playing).toHaveText('벚꽃 토끼');
    await choose('이 옷 입기');
    await context.setOffline(false);await tap('backToLake');await ready(page);
    await expect(page.locator('#action')).toHaveText('물빛 만지기');
    // The old release saved the right outfit but still drew a yellow coat.
    // Sample the middle of the hood in the 320px portrait camera.
    async function pinkHood(){
      const shot=await page.screenshot({clip:{x:140,y:276,width:40,height:36}});
      return page.evaluate(async png=>{
        const img=new Image();
        img.src='data:image/png;base64,'+png;
        await img.decode();
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.drawImage(img,0,0,1,1);
        const [r,g,b]=ctx.getImageData(0,0,1,1).data;
        return r>b+30&&b>g+8;
      },shot.toString('base64'));
    }
    await expect.poll(pinkHood).toBe(true);
    await context.setOffline(true);await page.reload();await entry(page);
    await context.setOffline(false);await start(page);
    await expect.poll(pinkHood).toBe(true);
    await tap('picnic');await tap('openLunch');
    await expect(page.locator('#cell0')).toHaveAccessibleName('1번 쿠키');
    await expect(page.locator('#cell4')).toHaveAccessibleName('5번 딸기');
    await tap('leaveGame');
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('gwanggyo-lake.house.v1')))).toEqual({v:1,outfit:3,water:3});
    expect(await read(page)).toEqual(previous);
    expect(errors).toEqual([]);
  });
  test('reads previous partial save, recovers invalid values and preserves future formats',async({page})=>{
    test.setTimeout(65000);
    await mockRoom(page);
    await page.goto(path);await entry(page);
    const load=async raw=>{
      await page.evaluate(([key,text])=>localStorage.setItem(key,text),[saveKey,raw]);
      await page.reload();await start(page);
    };
    await load(JSON.stringify(previous));
    await expect(page.locator('#ticks')).toHaveText('2 / 6');
    await page.tap('#lamp');await page.tap('#wind');
    expect(await read(page)).toMatchObject({ticks:3,lit:true});
    await load('{bad');
    await expect(page.locator('#ticks')).toHaveText('0 / 6');
    await load('{"version":9,"secret":42}');
    await page.tap('#lamp');await page.tap('#wind');
    expect(await read(page)).toEqual({version:9,secret:42});
  });
});
