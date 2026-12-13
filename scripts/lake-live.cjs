// Run explicitly after a release. --preview uses local dist files and the real Worker.
const {chromium,expect}=require('@playwright/test');
const {createPreview}=require('./preview.cjs');
const {once}=require('node:events');
const {mkdirSync}=require('node:fs');
const base='https://hm86lee.github.io/games/';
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
    async function visit(mobile){
      const context=await browser.newContext({
        serviceWorkers:preview?'block':'allow',
        viewport:mobile?{width:320,height:568}:{width:1140,height:680},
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
        ws.on('framereceived',frame=>{
          if(frame.payload!=='pong')events.push(JSON.parse(frame.payload));
        });
        ws.on('socketerror',e=>console.log('socket',String(e).slice(0,150)));
      });
      await page.goto(base+'games/gwanggyo-lake/index.html');
      await page.waitForSelector('#friends');
      expect(events).toHaveLength(0);
      return {page,events,context};
    }
    const a=await visit(false),b=await visit(true);
    const count=(client,room,n)=>expect(client.page.locator('#presence')).toHaveText(room+'번 호수 · '+n+'명',{timeout:20000});
    const shot=(client,name)=>client.page.screenshot({path:'.harness/lake-'+name+'.jpg',quality:90});
    const choose=async room=>{
      await b.page.tap('#friends');
      await b.page.getByRole('button',{name:room+'번 호수',exact:true}).tap();
    };
    await a.page.keyboard.press('p');
    await a.page.keyboard.press('Tab');
    await a.page.keyboard.press('Tab');
    await a.page.keyboard.press('Tab');
    await a.page.keyboard.press('Enter');
    await count(a,3,1);
    await b.page.tap('#friends');await shot(b,'rooms');
    await b.page.getByRole('button',{name:'3번 호수',exact:true}).tap();
    await count(b,3,2);await count(a,3,2);
    console.log('Two independent sessions joined room 3.');
    await shot(a,'together');await shot(b,'touch');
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
    await b.context.setOffline(true);
    await count(a,3,1);
    await b.page.tap('#lamp');await b.page.tap('#wind');await b.page.tap('#close');
    await b.context.setOffline(false);
    await count(a,3,2);await count(b,3,2);
    await expect(b.page.locator('#ticks')).toHaveText('1 / 6');
    await b.page.tap('#friends');await b.page.tap('#leave');
    await count(a,3,1);
    await expect(b.page.locator('#presence')).toHaveText('함께 걷기');
    await a.page.close();
    expect(errors).toEqual([]);
    console.log('Room isolation, offline lantern, reconnect and leave passed.');
  }finally{
    await browser.close();
    server?.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
