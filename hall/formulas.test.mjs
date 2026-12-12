import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

// Run the actual inline calculator. No second implementation in a test bundle.
const html = await readFile(new URL("index.html", import.meta.url), "utf8");
const source = html.match(/<script id="geometry">([\s\S]+?)<\/script>/)[1];
const { plan, grid, emptyArea, distance } = runInNewContext(source + "\ngeometry");
const hall = {
  L: 320, W: 120, range: 25, margin: 20, mode: "B", floor: false, stock: 6,
  phone: { x: 32, y: 60 }, desk: { x: 288, y: 60 },
};
const run = changes => plan({ ...hall, ...changes });
const near = (x, y, d = 1e-8) => assert.ok(Math.abs(x - y) < d, `${x} față de ${y}`);

test("A depinde de tableta locală, indiferent de distanța până la operator", () => {
  for (const desk of [hall.phone, { x: 1000, y: 1000 }]) {
    const p = run({ L: 1000, W: 1000, mode: "A", range: 1, desk });
    assert.equal(p.need, 1);
    assert.equal(p.active, 1);
    assert.equal(p.connected, true);
    assert.equal(p.nearest.dist, 0);
  }
  for (const opts of [{stock: 0}, {cut: 1}]) {
    assert.equal(run({ mode: "A", ...opts }).connected, false);
  }
});

test("B numără ambele raze, marginile, stocul, o cădere și golul total", () => {
  const p = run({});
  assert.equal(p.r, 20);
  assert.equal(p.need, 8);
  assert.equal(p.gapLength, 80);
  assert.equal(p.step, 40);
  assert.equal(run({ margin: 0 }).need, 7);
  assert.equal(run({ L: 320.1 }).need, 9);
  assert.equal(run({ stock: 0 }).gapLength, 320);
  assert.equal(run({ stock: 9 }).gapLength, 0);
  assert.equal(run({ stock: 9, cut: 2 }).gapLength, 40);
  assert.equal(run({ phone: { x: 240, y: 60 } }).connected, true);
  assert.equal(run({ phone: { x: 240.1, y: 60 } }).connected, false);
  assert.equal(run({ cut: 1 }).connected, false);
  assert.equal(run({ cut: 2 }).gaps.length, 2);
});

test("B unește intervalele suprapuse și taie discurile deplasate la ax", () => {
  const off = { 1: { x: 20, y: 72 } };
  near(run({ stock: 8, edits: off }).gapLength, 8); // chord 2 × 16
  const overlap = { 1: { x: 60, y: 60 } };
  near(run({ stock: 8, edits: overlap }).gapLength, 40);
  near(run({ stock: 8, edits: { 4: { x: 10, y: 80 } } }).gapLength, 40);
  assert.equal(run({ L: 1, W: 1, range: 500 }).need, 1);
});

test("Grila aleasă acoperă fiecare colț și nu admite o grilă dreptunghiulară mai mică", () => {
  for (const L of [1, 23.2, 60, 120, 310, 320]) {
    for (const W of [1, 26, 80, 120]) {
      for (const r of [7.6, 20, 50, 100]) {
        const { cols, rows } = grid(L,W,r);
        assert.ok(Math.hypot(L/cols, W/rows) <= 2*r + 1e-9);
        for (let n = 1; n < cols*rows; n++) {
          const m = Math.floor((cols*rows-1)/n);
          assert.ok(Math.hypot(L/n, W/m) > 2*r - 1e-10);
        }
      }
    }
  }
  const p = run({ floor: true, stock: 50 });
  assert.equal(p.need, 50);
  assert.equal(p.area, 0);
  assert.equal(run({ floor: true, stock: 0 }).area, hall.L*hall.W);
  assert.ok(run({ floor: true, stock: 50, cut: 2 }).area > 0);
});

test("Arie liberă estimată pentru un disc, un sfert de disc și o suprapunere", () => {
  const mid = { x: 50, y: 50 };
  for (const nodes of [[mid], [mid, mid]]) {
    near(emptyArea(nodes,100,100,20), 10000-400*Math.PI, .3);
  }
  near(emptyArea([{x:0,y:0}],100,100,20), 10000-100*Math.PI, .3);
});

test("C folosește un singur pas util, capetele incluse și nicio dublare a razei", () => {
  const c = { mode: "C", phone: { x: 0, y: 0 }, desk: { x: 60, y: 80 } };
  const chain = run(c);
  assert.equal(chain.D, 100);
  assert.equal(chain.need, 6);
  assert.equal(chain.connected, true);
  assert.equal(run({ ...c, stock: 5 }).connected, false);
  assert.equal(run({ ...c, cut: 3 }).connected, false);
  assert.equal(run({ ...c, cut: 6 }).connected, false);
  assert.equal(run({ ...c, desk: c.phone }).need, 1);
  assert.equal(run({ ...c, desk: { x: .1, y: 0 } }).need, 2);
  assert.equal(run({ ...c, desk: { x: 100.1, y: 0 } }).need, 7);
  const extreme = run({ ...c, L: 1000, W: 1000, range: 1, margin: 75, desk: {x: 1000, y: 1000} });
  for (let i=1; i<extreme.need; i++) {
    assert.ok(distance(extreme.spot(i),extreme.spot(i+1)) <= extreme.r+1e-9);
  }
});

test("Grile dense, fără milioane de elemente. Verifică și cel mai apropiat punct după cădere", () => {
  const large = run({ floor: true, L: 1000, W: 1000, range: 1, margin: 75, stock: 10000000 });
  assert.ok(large.need >= 8000000);
  assert.equal(large.nodes.length, 0);
  assert.ok(large.connected);
  for (const stock of [0,1,2,145,1111,5000]) {
    for (const cut of [0,1,120,stock]) {
      const p=run({ floor:true, range:3, margin:30, stock, cut });
      assert.ok(p.dense);
      assert.equal(p.blocks.reduce((sum,z)=>sum+z.cols*z.rows,0),p.active);
      let min=Infinity;
      for(let i=1;i<=p.count;i++) if(i!==cut) min=Math.min(min,distance(hall.phone,p.spot(i)));
      if(min===Infinity) assert.equal(p.nearest,null);
      else near(min,p.nearest.dist);
    }
  }
});
