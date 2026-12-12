"use strict";
// Original exercise. The clock drives the edit only. No radio, HTTP or real devices.
const assert = require("node:assert/strict");
const fs = require("node:fs");
process.chdir(__dirname);
require("../../web/mesh.js");
require("../../network/desk.js");

async function rehearsal() {
  let t = 0, pending = [], ipReply;
  const now = () => t * 1000;
  const station = new Station(null, () => {}, async (action, data) => {
    if (data.b) ipReply = data.b;
    return pending.splice(0);
  }, now);
  const [a,b] = station.codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const trace = [];
  function record(time, event) {
    t = time;
    const phone = p => !p.state ? "pregătită" : p.state.taken !== null ? "preluată" :
      p.state.received !== null ? "primită" : "neconfirmată";
    trace.push({t, event, A: phone(a), B: phone(b), cases: station.desk.state.map(
      entry => ({slot: entry.slot, taken: entry.taken !== null}))});
  }
  record(0, "Scena Licurici");
  t=3.5;
  assert(await a.send(1,2));
  record(t,"A fără legătură directă");
  const ble = a.outgoing();
  record(10,"Releu BLE activ");
  assert.equal(station.desk.state.length,0);
  assert.equal(a.state.received,null);
  t=12.8;
  const replyA = await station.desk.receive(0,ble);
  record(t,"A la dispecerat");
  t=13.2;
  assert(await b.send(1,2));
  record(t,"B prin IP");
  t=15.8;
  pending.push({slot:1,ticket:"b",packet:b.outgoing()});
  await station.sync();
  record(t,"B la dispecerat");
  assert.equal(a.state.received,null);
  assert.equal(b.state.received,null);
  assert.equal(await b.confirm(replyA),false);
  t=16.5;
  assert(await a.confirm(replyA));
  record(t,"Primire confirmată pentru A");
  t=18;
  assert(await b.confirm(ipReply));
  record(t,"Primire confirmată pentru A și B");
  t=21.5;
  assert(station.take(station.desk.state.find(c=>c.slot===0)));
  record(t,"Operatorul preia A");
  assert.equal(a.state.taken,null);
  assert.equal(b.state.taken,null);
  t=22.3;
  const taken = await station.desk.receive(0,a.outgoing());
  assert.equal(await b.confirm(taken),false);
  t=24.2;
  assert(await a.confirm(taken));
  assert.equal(await b.confirm(await station.desk.receive(1,b.outgoing())),false);
  record(t,"Preluare confirmată doar pe A");
  assert.equal(station.desk.state.length,2);
  assert.deepEqual([a.state.received,a.state.taken,b.state.received,b.state.taken],
                   [16500,24200,18000,null]);
  assert.deepEqual(station.desk.state.map(c=>c.taken),[21500,null]);
  assert.equal(await a.confirm(replyA),false);
  fs.mkdirSync("build",{recursive:true});
  fs.writeFileSync("build/states.json",JSON.stringify(trace,null,2)+"\n");
  fs.writeFileSync("build/states.txt",trace.map(row => {
    const screen = (value) => ["pregătită","neconfirmată","primită","preluată"].indexOf(value);
    return [row.t,screen(row.A),screen(row.B),row.cases.some(c=>c.taken)?3:row.cases.length].join(" ");
  }).join("\n")+"\n");
  console.log("EXERCIȚIU · SIMULARE 3D",trace.at(-1));
}
rehearsal().catch(e=>{ console.error(e);process.exitCode=1; });
