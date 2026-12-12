'use strict';

const $ = selector => document.querySelector(selector);
const devices = ['A', 'B'];
const alerts = new Map();
const historyLog = [];
let selected, connected, clock;

function record(text, id = '') {
  // În exercițiu, un pas durează o secundă fictivă.
  const second = clock++ % 86400;
  const time = [Math.floor(second / 3600), Math.floor(second / 60) % 60, second % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  historyLog.unshift({time, text, id});
  return time;
}

function transmit() {
  let copies = 0;
  for (const id of devices) {
    if (alerts.has(id)) {
      copies++;
    } else {
      const received = record(`Dispeceratul a primit alerta ${id}.`, id);
      alerts.set(id, {received, taken: false, confirmed: false});
      record(`Primire confirmată pe telefonul ${id}.`, id);
    }
  }
  if (copies) record(`${copies} copii ignorate. Rămân ${alerts.size} cazuri distincte.`);
  deliver();
}

function deliver() {
  if (!connected) return;
  for (const [id, item] of alerts) {
    if (item.taken && !item.confirmed) {
      item.confirmed = true;
      record(`Preluare confirmată pe telefonul ${id}.`, id);
    }
  }
}

function reset() {
  selected = 'A';
  connected = true;
  clock = 21 * 3600 + 14 * 60 + 6;
  alerts.clear();
  historyLog.length = 0;
  transmit();
  render('Exercițiu resetat. Ambele telefoane au confirmarea primirii.');
}

$('#accept').addEventListener('click', () => {
  const item = alerts.get(selected);
  if (item.taken) return;
  item.taken = true;
  record(`Operatorul a preluat alerta ${selected}.`, selected);
  deliver();
  render(`Alerta ${selected} a fost preluată. ${confirmation(item, selected)}`);
  $(`[data-select="${selected}"]`).focus({preventScroll: true});
});

$('#switch').addEventListener('click', () => {
  connected = !connected;
  record(connected ? 'Releul s-a reconectat.' : 'Releul s-a întrerupt.');
  if (connected) transmit();
  render(connected ? 'Releu reconectat. Două cazuri distincte. ' + devices.map(id =>
    `Telefon ${id}, ${phoneState(alerts.get(id))}.`).join(' ') : 'Releu întrerupt. Telefoanele păstrează ultima confirmare.');
});

$('#restart').addEventListener('click', reset);

function confirmation(item, id) {
  if (!item.taken) return 'Niciun operator nu a preluat-o încă.';
  return item.confirmed ? `Confirmarea a ajuns la telefonul ${id}.` : `Confirmarea către ${id} așteaptă reconectarea.`;
}

function phoneState(item) {
  return item.confirmed ? 'Preluare confirmată' : 'Primire confirmată';
}

const tick = '<svg aria-hidden="true"><use href="#check"/></svg>';
function render(message) {
  const outstanding = [...alerts.values()].filter(item => !item.taken).length;
  $('#counts').textContent = `${alerts.size} alerte · ${outstanding} de preluat`;
  $('.link').classList.toggle('off', !connected);
  $('#connection').textContent = connected ? 'Releu conectat' : 'Releu întrerupt';
  $('#switch span').textContent = connected ? 'Întrerupe' : 'Reconectează';
  $('#switch use').setAttribute('href', connected ? '#pause' : '#play');

  for (const [id, item] of alerts) {
    const channel = $(`[data-select="${id}"]`);
    channel.setAttribute('aria-pressed', String(id === selected));
    channel.classList.toggle('taken', item.taken);
    const status = item.taken ? 'Preluată' : 'De preluat';
    channel.setAttribute('aria-label', `Selectează alerta ${id}, ${status.toLowerCase()}`);
    channel.querySelector('.state').innerHTML = (item.taken ? tick : '') + status;
    const phone = $(`[data-phone="${id}"]`);
    phone.classList.toggle('confirmed', item.confirmed);
    phone.querySelector('p').textContent = phoneState(item);
    phone.querySelector('.steps').innerHTML = tick + '<i></i>' + (item.confirmed ? tick : '<span class="pending"></span>');
  }
  const item = alerts.get(selected);
  $('#scope').className = selected.toLowerCase();
  $('#channel').textContent = 'Canal ' + selected;
  $('#received').textContent = 'Primită la ' + item.received;
  $('#station-state').textContent = `Alerta ${selected} ${item.taken ? 'preluată' : 'primită'}`;
  $('#return-state').textContent = confirmation(item, selected);
  $('#accept').disabled = item.taken;
  $('#accept span').textContent = item.taken ? 'Preluată' : `Preiau alerta ${selected}`;
  $('#accept use').setAttribute('href', item.taken ? '#ring' : '#person');
  $('#total').textContent = historyLog.length;
  $('#announcement').textContent = message;
  drawWave();
}

function renderJournal() {
  const list = $('#events');
  list.replaceChildren(...historyLog.map(({time, text, id}) => {
    const event = document.createElement('li');
    event.className = id.toLowerCase();
    const stamp = document.createElement('time');
    stamp.textContent = time;
    const detail = document.createElement('span');
    detail.textContent = text;
    event.append(stamp, detail);
    return event;
  }));
  list.scrollTop = 0;
  $('#unique').textContent = `${alerts.size} cazuri distincte`;
  $('#repeat').disabled = !connected;
  $('#repeat').textContent = connected ? 'Retransmite alertele' : 'Releu întrerupt';
}

$('#journal').addEventListener('click', () => {
  renderJournal();
  $('dialog').showModal();
});

$('#repeat').addEventListener('click', () => {
  if (!connected) return;
  transmit();
  render('Copiile au fost ignorate.');
  renderJournal();
});

for (const id of devices) {
  const channel = $(`[data-select="${id}"]`);
  channel.addEventListener('click', () => {
    selected = id;
    render(`Canal ${id}. ${confirmation(alerts.get(id), id)}`);
  });
  const strokes = Array.from({length: 30}, (_, i) => {
    const x = 4 * i + 2;
    const h = 1.2 + 12 * Math.sin(i / 5 + (id === 'A' ? 0 : 1)) ** 2 * (.45 + .55 * Math.cos(i * 2.2) ** 2);
    return `M${x} ${16 - h}v${2 * h}`;
  });
  channel.querySelector('.meter').innerHTML = `<path d="${strokes.join('')}"/>`;
}

// Ilustrația identifică vizual canalul ales. Nu reprezintă un semnal radio măsurat.
function drawWave() {
  const canvas = $('canvas');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const a = selected === 'A';
  const base = h * .55;
  ctx.lineWidth = 1;
  for (let x = w / 2 % 40; x < w; x += 40) {
    ctx.fillStyle = '#ffffff0b';
    ctx.fillRect(x, 0, 1, h);
  }
  for (let y = base % 40; y < h; y += 40) {
    ctx.fillStyle = '#ffffff0b';
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = w / 2 % 160; x < w; x += 160) {
    for (let y = base - 80; y < h - 24; y += 80) {
      ctx.fillStyle = '#ffffff38';
      ctx.fillRect(x - 3, y, 7, 1);
      ctx.fillRect(x, y - 3, 1, 7);
    }
  }
  const color = ctx.createLinearGradient(0, 0, w, 0);
  const tones = a ? ['#a83824', '#ff5327', '#ff9a49', '#ffdf91', '#ff5e2e', '#e45724']
                  : ['#29578a', '#248deb', '#4cc2ff', '#94fffa', '#43abe9', '#386997'];
  tones.forEach((value, i) => color.addColorStop(i / (tones.length - 1), value));
  ctx.strokeStyle = color;
  ctx.globalCompositeOperation = 'lighter';
  for (let line = 0; line <= 60; line++) {
    const p = line / 60;
    ctx.beginPath();
    for (let x = 0; x <= w + 2; x += 2) {
      const u = x / w;
      const t = a ? u : 1 - u;
      const bell = Math.sin(t * Math.PI) ** 1.6;
      const carrier = Math.sin(22 * t - 3.2 * p - 2.2);
      const braid = Math.sin(31 * t + p * 3.8 + (a ? 1 : 0));
      const ripple = Math.sin(48 * t + 6 * p);
      const wave = .59 * carrier + .35 * braid + .06 * ripple;
      const y = base + (.33 * wave + (p - .5) * .10) * h * (bell + .08);
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = line % 10 === 0 ? 1.25 : .85;
    ctx.globalAlpha = line % 10 === 0 ? .8 : .39;
    ctx.stroke();
  }
}

reset();
new ResizeObserver(drawWave).observe($('canvas'));
