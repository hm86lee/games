const {expect}=require('@playwright/test');

async function customize(page,mobile){
  if(mobile)await page.tap('#customize');
  else{await page.focus('#customize');await page.keyboard.press('Enter');}
  const values=mobile?[1,2,1,5]:[2,1,2,2];
  for(const [i,name] of ['hair','face','outfit','hat'].entries()){
    await page.selectOption('#'+name,String(values[i]));
  }
  await page.screenshot({path:'.harness/lake-style-'+(mobile?'touch':'keys')+'.jpg'});
  if(mobile)await page.tap('#doneStyle');else await page.keyboard.press('Escape');
}

// Shared between intercepted LakeRoom tests and the public Worker smoke test.
async function visitSpaces(a,b){
  const both=[a,b];
  const count=async(page,n)=>expect(page.locator('#presence')).toContainText(' · '+n+'명',{timeout:20000});
  const mine='#nametags [data-self=true]',peer='#nametags [data-self=false]';
  const style=(p,s,v)=>expect(p.locator(s)).toHaveAttribute('data-style',v,{timeout:20000});
  const match=async (coat=1)=>{
    const blue='2.1.2.2',green='1.2.'+coat+'.5';
    await Promise.all([style(a,mine,blue),style(b,peer,blue),style(b,mine,green),style(a,peer,green)]);
  };
  const shot=(p,name)=>p.screenshot({path:'.harness/lake-spaces-'+name+'.jpg',quality:90});
  async function go(i){
    await Promise.all(both.map(async page=>{
      await page.click('#map');await page.locator('#routes button').nth(i).click();
      await expect(page.locator(i===3?'#visit':'#toYard')).toBeVisible({timeout:150000});
    }));
  }
  await match();
  await go(1);
  await b.tap('#watch');await shot(b,'magpie');await b.tap('#watch');
  await a.keyboard.press('v');await count(b,1);await expect(b.locator(peer)).toHaveCount(0);
  await a.keyboard.press('t');await a.fill('#chatText','여기는 운동장!');
  await a.keyboard.press('Enter');await expect(a.locator('#chatLog')).toContainText('여기는 운동장!');
  await a.keyboard.press('Escape');
  expect(b.events.some(e=>e.type==='chat'&&e.text==='여기는 운동장!')).toBe(false);
  await b.tap('#toYard');await count(a,2);await match();
  await b.tap('#chatOpen');await expect(b.locator('#chatLog')).toBeEmpty();
  await b.fill('#chatText','같이 달리자!');await b.tap('#chatSend');
  await expect(a.locator('#chatLog')).toContainText('같이 달리자!');
  await b.tap('#chatClose');
  await shot(a,'yard');await shot(b,'track');
  await b.tap('#yardView');await shot(b,'wide');
  await b.touchscreen.tap(185,270);
  await expect.poll(()=>a.events.some(e=>e.type==='pose'&&e.p[3]===1&&Math.abs(e.p[1])<=700&&Math.abs(e.p[0])<=1100),{timeout:20000}).toBe(true);
  await a.keyboard.press('h');await expect.poll(()=>b.events.some(e=>e.type==='wave')).toBe(true);
  await b.tap('#fromYard');await count(a,1);
  await a.keyboard.press('Escape');await count(b,2);
  for(const page of both)await expect(page.locator('#chatLog')).toBeEmpty();
  await expect(b.locator('#action')).toHaveText('나뭇잎 연주');
  await go(3);
  await a.keyboard.press('v');await count(b,1);
  await b.tap('#visit');await count(a,2);await match();
  await a.keyboard.press('t');await a.fill('#chatText','우리 집에 온 걸 환영해!');
  await a.keyboard.press('Enter');await expect(b.locator('#chatLog')).toContainText('환영해!');
  await a.keyboard.press('Escape');
  await shot(b,'home');await b.tap('#zoom');await shot(b,'foyer');
  await a.keyboard.press('f');await a.locator('#expressions button').nth(4).click();
  await expect(b.locator('#reply')).toBeVisible({timeout:12000});
  await b.tap('#zoom');
  async function activity(room,label){
    await b.tap('#map');await b.getByRole('button',{name:room,exact:true}).tap();
    await b.getByRole('button',{name:label,exact:true}).tap({timeout:50000});
    await expect(b.locator('#playing')).toBeVisible({timeout:40000});
  }
  await activity('공용 욕실','볼일 보기');
  await expect(a.locator(peer)).toHaveCount(0);
  await expect(b.locator('#chatOpen')).toBeHidden();
  await expect(b.locator('#chatLog')).toBeEmpty();
  await b.tap('#playEnd');await match();
  await expect(b.locator('#chatOpen')).toBeVisible();
  await activity('드레스룸','옷 갈아입기');
  await b.tap('#playNext');await style(a,peer,'1.2.2.5');
  await b.tap('#playEnd');await match(2);
  await b.context().setOffline(true);await count(a,1);
  await expect(b.locator('#location')).toHaveText('솜이네 집');
  await b.context().setOffline(false);await count(a,2);await match(2);
  await a.keyboard.press('Escape');await count(b,1);
  await b.tap('#backToLake');await count(a,2);
  await expect(b.locator('#action')).toHaveText('물빛 만지기');
  await expect.poll(()=>a.events.some(e=>e.type==='pose'&&e.p[0]>2000&&e.style?.join('.')==='1.2.2.5')).toBe(true);
  await shot(b,'return');
}
module.exports={customize,visitSpaces};
