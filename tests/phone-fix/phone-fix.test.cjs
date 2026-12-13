"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { compile } = require("./android.cjs");
require("../../web/mesh.js");

function fixture(output) {
  return JSON.parse(output, (_, value) => value?.fixture === 1
    ? {lat:10, lon:-20, accuracy:value.accuracy, ageMs:value.ageMs} : value);
}

test("Participant Android cu servicii și WebView simulate", async t => {
  const run = compile(t);
  for (const api of ["23", "25", "26", "33"]) {
    await t.test("API " + api + " · " + (Number(api) < 26 ? "clientul inițial" :
      "o singură revenire automată la pagina locală"), () => run(api, "renderer"));
  }
  const scenarios = {
    rendererFix:"închiderea gestului, citirii și completării la pierderea paginii",
    rendererDialog:"pagina dispare în primul dialog Bluetooth sau de locație, în ambele ordini",
    rendererRadio:"o singură sesiune după revenire, fără evenimente BLE, IP sau apeluri vechi",
    interval:"a doua poziție după doar 100 ms",
    busy:"punct primit cu 1 ms înainte de SOS, interfață ocupată",
    cache:"memoria Android se actualizează în timpul gestului",
    age:"punctul expiră în timpul următoarei apăsări",
    window:"acordul expiră în timpul următoarei apăsări",
    single:"răspuns imediat în lipsa actualizărilor continue",
    networkHold:"doar o actualizare de rețea la 1 ms înainte de SOS",
    networkSingle:"doar o cerere punctuală de rețea după SOS",
    singleDuration:"doar o cerere punctuală la 7,5 s după SOS",
    singleRetry:"răspuns nul sau măsurat la SOS, apoi punct nou doar la cerere",
    restored:"furnizorul dezactivat revine după SOS",
    failed:"toate cererile eșuează temporar, apoi revine GPS",
    worker:"SOS-ul pleacă înaintea lucrului cu furnizorii, oprire în timp ce aceștia așteaptă",
    pendingStart:"o singură pornire când confirmarea accesibilă precede firul de lucru",
    pendingFollow:"fără cereri noi între trimitere și activarea completării",
    changedPermission:"permisiunea trece de la aproximativă la precisă și înapoi înaintea citirii",
    outage:"furnizorul revine în ultima secundă și jumătate, înainte de expirare",
    queuedOutage:"răspunsurile vechi sunt ignorate din clipa dezactivării furnizorului",
    budget:"cereri limitate în 30 s, fără reînnoirea abonamentelor funcționale",
    retryLimits:"citire la 29 999 ms după preluare, retransmitere la 30 000 și 119 999 ms, oprire la 120 000 ms",
    unreadLimits:"fără citire la 30 000 ms, inclusiv cu punct pregătit ori notificare în așteptare",
    revokeAfterRead:"retragere în coada interfeței după citire, cu SOS-ul inițial independent",
    queuedSession:"o completare în așteptare nu trece în alt SOS cu același token",
    dialogAfterRead:"dialog BLE după citire, revenire, acord pierdut, oprire scurtă a localizării, fundal și expirare",
    revokeDuringRetry:"acord retras, localizare dezactivată, oprire, pagină, rol sau pauză înainte de reîncercare",
    again:"a doua probă după pauză, anulare, retragerea permisiunii",
    consent:"dialog la limită, răspuns întârziat după SOS fără punct",
    blocked:"niciun acces la simpla navigare, reluare ori apel fără gest",
    hold:"apăsare de 2 s, anulare, pregătire manuală și A/B în ambele variante",
    first:"primul punct nou, inclusiv după preluare, o singură dată",
    accessible:"confirmare accesibilă imediată și punct înainte de activarea BLE",
    permission:"permisiune după SOS, pauză, refuz și ieșire în fundal în timpul dialogului",
    bluetooth:"locație autorizată, primul dialog Bluetooth, punct după revenire",
    early:"punct la 1 ms după SOS, înainte de primul dialog Bluetooth",
    twoDialogs:"Bluetooth și locație pe rând, refuz și reîncercare în timpul dialogului",
    bluetoothLimits:"oprire, termen, acord retras, gest invalid și retransmitere în pauză",
    revoke:"oprire inclusiv după citire, schimbări de context și termen monotonic",
    edge:"gest peste limita pregătirii și răspuns întârziat de la proba anterioară"
  };
  for (const api of ["31", "33"]) {
    for (const [scenario, label] of Object.entries(scenarios)) {
      await t.test("API " + api + " · " + label, async t => {
        const output = run(api, scenario);
        if (["first", "bluetooth", "early", "networkSingle", "singleDuration", "singleRetry",
          "restored", "failed"].includes(scenario)) {
          const fixes = fixture(output);
          for (const chosen of [0, 1]) {
            const fix = scenario === "first" ? fixes : fixes[chosen];
            await t.test("completare după preluarea " + "AB"[chosen], () => checkLateExchange(chosen, fix));
          }
          return;
        }
        if (!["busy", "hold", "networkHold"].includes(scenario)) return;
        const fixes = fixture(output);
        assert.deepEqual(fixes, [{lat:10, lon:-20, accuracy:25, ageMs:1}, null]);
        for (const chosen of [0, 1]) await checkExchange(chosen, fixes);
      });
    }
  }
  await t.test("A cu poziție combinată la 30 s, B fără punct", async t => {
    const fixes = fixture(run());
    assert.deepEqual(fixes, [{lat:10, lon:-20, accuracy:25, ageMs:30000}, null]);
    for (const chosen of [0, 1]) {
      await t.test("preluare doar " + "AB"[chosen], () => checkExchange(chosen, fixes));
    }
  });
});

for (const chosen of [0, 1]) {
  test("SOS fără punct, preluare doar " + "AB"[chosen] + " în pauza legăturii simulate", async () => {
    await checkExchange(chosen);
  });
}

async function checkLateExchange(chosen, fix) {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  const selected = phones[chosen], other = phones[1-chosen];
  for (const phone of phones) {
    assert.ok(await phone.sendGeo(0, null, {allowLateGeo:phone === selected}));
    assert.ok(await phone.confirm(await desk.receive(phone.slot, phone.outgoing())));
  }
  assert.ok(desk.take(selected.state.id, chosen));
  const taken = await desk.receive(chosen, selected.outgoing());
  assert.equal(await other.confirm(taken), false);
  assert.ok(await selected.confirm(taken));
  assert.equal(selected.outgoing(), null);
  assert.ok(await selected.addLateGeo(fix));
  const packet = selected.outgoing();
  await desk.receive(chosen, packet); // Lose the first receipt.
  assert.equal(selected.outgoing(), packet);
  const reply = await desk.receive(chosen, packet);
  assert.equal(await other.confirm(reply), false);
  assert.ok(await selected.confirm(reply));
  assert.equal(selected.outgoing(), null);
  assert.notEqual(selected.state.lateGeoConfirmed, null);
  assert.equal(desk.state.length, 2);
  for (const phone of phones) {
    const entry = desk.state.find(row => row.slot === phone.slot);
    assert.equal(entry.geo, null);
    assert.equal(!!entry.lateGeo, phone === selected);
    assert.equal(entry.taken !== null, phone === selected);
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken !== null, phone === selected);
    if (entry.lateGeo) {
      assert.equal(entry.lateGeo.accuracy, 25.1);
      assert.equal(entry.lateGeo.ageMs, fix.ageMs);
    }
  }
}

async function checkExchange(chosen, fixes) {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  const exchange = async () => {
    for (const phone of phones) {
      const reply = await desk.receive(phone.slot, phone.outgoing());
      assert.ok(reply);
      assert.equal(await phones[1-phone.slot].confirm(reply), false);
      await phone.confirm(reply);
    }
  };
  for (const phone of phones) {
    const sent = fixes ? await phone.sendGeo(0, fixes[phone.slot]) : await phone.send(0, 0, null);
    assert.equal(sent, true);
  }
  await exchange();
  if (fixes) {
    assert.deepEqual(desk.state.find(entry => entry.slot === 0).geo, {...fixes[0], accuracy:25.1});
    assert.equal(desk.state.find(entry => entry.slot === 1).geo, null);
  }
  assert.equal(desk.take(phones[chosen].state.id, chosen), true);
  for (const phone of phones) {
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken, null);
  }
  await exchange();
  assert.equal(desk.state.length, 2);
  assert.equal(desk.state.filter(entry => entry.taken !== null).length, 1);
  for (const phone of phones) {
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken !== null, phone.slot === chosen);
  }
}
