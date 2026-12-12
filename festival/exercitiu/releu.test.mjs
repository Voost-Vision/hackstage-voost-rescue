import test from 'node:test';
import assert from 'node:assert/strict';
import {Exercise,route,sample,stepLength,distance,inside,maxCases} from './releu.js';

const p=(x,z=0)=>({x,z});
const a=p(0),b=p(1),relay=p(20);
const make=()=>new Exercise([{id:'M1',...p(40)},{id:'S1',...p(70)}]);
const send=(e,origin=a,options={})=>e.send(origin,[a,relay,p(48)],{delay:500,support:false,...options});

test('Selecție spațială, distanțe și releu obligatoriu',()=>{
  assert.equal(route(a,[],[p(10)]),null);
  assert.equal(route(a,[a],[p(10)]),null);
  assert.equal(route(a,[p(30)],[p(10)]),null);
  assert.deepEqual(sample([a,b,p(300)],false),[{...a,kind:'public'}]);
  const path=route(a,[relay,p(20,5),p(45)],[{...p(60),id:'S1'},{...p(43),id:'M1'}]);
  assert.equal(path.id,'M1');
  assert.equal(path.path.length,3);
  assert.equal(path.path[1].z,0);
});
test('Releele fictive de sprijin leagă inclusiv colțurile planului',()=>{
  for(const x of [-260,260])for(const z of [-200,200]){
    const c=make().send(p(x,z),[]);
    assert(c.route.path.every((v,i,path)=>inside(v)&&(!i||distance(path[i-1],v)<=stepLength)));
  }
});
test('Două telefoane din aceeași zonă, confirmare selectivă după reconectare, în ambele sensuri',()=>{
  for(const i of [0,1]){
    const e=make(),cases=[send(e),send(e,b)];
    const c=cases[i],other=cases[1-i];
    assert.equal(e.take(c),false);
    e.advance(999);assert.equal(c.received,null);
    e.advance(2500);assert.equal(c.received,1000);assert.equal(c.receipt,2000);
    e.setLink(false);e.advance(4700);assert.ok(e.take(c));assert.equal(e.take(c),false);
    e.advance(7500);assert.equal(c.confirmed,null);
    e.setLink(true);e.advance(9999);
    assert.equal(c.confirmed,8500);assert.equal(other.confirmed,null);
    assert.equal(e.report().cases[i].reaction,3700);
    assert.equal(e.cases.length,2);
  }
});
test('Timpul de transport se oprește în pauză, ceasul observației continuă',()=>{
  const e=make(),c=send(e);
  e.advance(300);e.setLink(false);e.advance(5000);e.advance(1000);
  assert.equal(c.forward,300);assert.equal(c.received,null);
  assert.equal(e.report().cases[0].observedFor,5000);
  e.setLink(true);e.advance(8000);
  assert.equal(c.received,5700);assert.equal(c.receipt,6700);
  assert.equal(e.report().cases[0].toConfirmation,null);
});
test('Fără relee sau fără stație nu apar confirmări, nici după mult timp',()=>{
  const e=make();
  e.toggle('M1');e.toggle('S1');
  const c=send(e),d=e.send(a,[],{support:false});
  e.advance(60000);assert.equal(c.received,null);assert.equal(c.route,null);
  e.toggle('S1');e.advance(64000);
  assert.equal(c.route.id,'S1');assert.equal(c.received,61500);
  assert.equal(d.received,null);assert.equal(d.reason,'Fără lanț de relee');
});
test('Redirecționare înainte de primire, stație fixă respectată, fără duplicare',()=>{
  const e=make(),c=send(e),d=send(e,b,{target:'M1'});
  e.advance(350);e.toggle('M1');
  assert.equal(c.route.id,'S1');assert.equal(c.forward,0);assert.equal(d.route,null);
  e.advance(2000);e.toggle('M1');e.toggle('S1');
  assert.equal(c.received,1850);assert.equal(e.take(c),false);
  e.advance(5000);assert.equal(c.receipt,null);
  assert.equal(d.received,3000);assert.equal(c.route.id,'S1');
  e.toggle('S1');e.advance(7000);
  assert.equal(c.receipt,6350);assert.equal(e.cases.length,2);
});
test('Operatorul poate prelua înaintea confirmării primirii, alocarea nu implică sosire',()=>{
  const e=make(),c=send(e);
  assert.equal(e.assign(c,'M1'),false);
  e.advance(1200);assert.ok(e.take(c));
  assert.equal(c.receipt,null);
  e.toggle('S1');assert.equal(e.assign(c,'S1'),false);
  assert.ok(e.assign(c,'M1'));assert.equal(e.assign(c,'M1'),false);
  e.advance(10000);assert.equal(c.receipt,2000);assert.equal(c.confirmed,2200);
  assert.deepEqual(c.teams,[{id:'M1',at:1200}]);
});
test('Mutare, validare, resetare și independență între probe',()=>{
  const e=make();
  assert.equal(e.move('S1',a),true);assert.equal(e.move('S1',p(41)),false);
  assert.equal(e.send(p(NaN),[]),undefined);assert.equal(send(e,a,{target:'X'}),undefined);
  assert.equal(e.move('S1',p(-300)),false);
  for(let i=0;i<maxCases;i++)send(e,a,{target:'M1'});
  assert.equal(e.move('M1',p(125)),false);
  assert.equal(send(e),undefined);assert.ok(!('nodes' in e.report().cases[0]));
  const old=e.cases[0];e.advance(3400);e.reset();
  assert.equal(e.take(old),false);assert.equal(e.cases.length,0);
  assert.equal(send(e).id,'A');
});
