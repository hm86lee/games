const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=import('../site/games/gwanggyo-lake/walk.mjs');

test('lantern keeps completed light and partial progress independently',async()=>{
  const {wind,readState}=await rules;
  let state=readState(null);
  for(let i=1;i<=5;i++) state=wind(state);
  assert.equal(state.lit,false);
  state=wind(state);
  assert.equal(state.ticks,6);
  assert.equal(state.lit,true);
  state=wind(readState(JSON.stringify(state)));
  assert.equal(state.ticks,1);
  assert.equal(state.lit,true);
  assert.equal(readState('{"version":1,"ticks":2,"lit":true,"sound":false}').ticks,2);
  assert.equal(readState('broken').ticks,0);
  assert.equal(readState('{"version":1,"ticks":12}').ticks,0);
  assert.equal(readState('{"version":12}').locked,true);
});

test('a swipe never adds an extra tap and pointer cancellation releases the handle',async()=>{
  const {pullGesture}=await rules;
  const g=pullGesture();
  g.start(12);
  assert.equal(g.drag(67),2);
  assert.equal(g.drag(91),1);
  assert.equal(g.finish(),false);
  g.start(77);assert.equal(g.finish(true),false);
  assert.equal(g.drag(2),0);
  g.start(20);assert.equal(g.finish(),true);assert.equal(g.finish(),false);
});

test('both directions, the wrap around the willow and bench clearance keep feet on deck',async()=>{
  const {move,point,nextStep,places,nearby}=await rules;
  for (const goal of [places[1],places[3]]) {
    let p={x:-2.75,z:29.97};
    for(let i=0;i<1000 && nearby(p)!==places.indexOf(goal);i++){
      p=nextStep(p,point(goal.angle),.12).result;
    }
    assert.equal(nearby(p),places.indexOf(goal));
  }
  assert.equal(Math.hypot(...Object.values(move(point(0),0,-15))),29.7);
  for(const start of places)for(const [i,end] of places.entries()){
    let p=point(start.angle);
    const goal=point(end.angle);
    let arrived=false;
    for(let j=0;j<1200;j++){
      const step=nextStep(p,goal,.111);
      p=step.result;
      assert.ok(Math.abs(Math.hypot(p.x,p.z)-32)<2.31);
      assert.ok(Math.abs(p.x+2.75)>=1.55 || Math.abs(p.z-31)>=.77);
      if(step.arrived){arrived=true;break;}
    }
    assert.ok(arrived);
    assert.equal(nearby(p),i);
  }
});
