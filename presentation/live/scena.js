"use strict";

const $ = id => document.getElementById(id);
const dialog = document.querySelector("dialog");
const tabs = Array.from(document.querySelectorAll("[data-choice]"));
const standardTimes = ["0–8", "8–18", "18–26", "26–36", "36–44", "44–60"];
const proposals = [
  {
    name: "Votul", picture: "", title: ["Cine vede", "preluarea?"],
    intro: "Două alerte de la Scena Licurici.<br>Un singur caz preluat.",
    question: ["Câți văd", "preluarea?"],
    action: "Pumnul închis pentru zero. Un deget pentru unul, două pentru amândoi.",
    times: ["0–8", "8–18", "18–24", "24–35", "35–48", "48–60"],
    say: [
      "Exercițiu. La Scena Licurici suntem doi. Întâi trimit eu, apoi tu. Ține o mână liberă pentru vot.",
      "A trimite. A, B și stația împart ecranul Motorola. Pornim releul separat și îi stingem ecranul.",
      "Alerta lui A a ajuns la stație. Oprim releul.",
      "Preiau A. Acum trimite și B. Câți participanți văd preluarea? Zero, unu sau doi?",
      "Zero. A vede primirea. B încă nu știe dacă alerta a ajuns. Repornim releul.",
      "Legătura revine. Ce scrie acum la B? Numai A vede preluarea. B vede primirea. Două cazuri, unul preluat. Asta nu confirmă sosirea ajutorului."
    ],
    cue: [
      "Invită pe cineva să voteze de pe loc.",
      "Trimite A cu releul oprit. Pornește releul, stinge ecranul și așteaptă primirea la A și un caz la stație.",
      "Arată primirea lui A. Oprește releul, verifică pauza. Preia numai A și trimite B din același reper.",
      "Lasă trei secunde pentru vot. Nu înregistra răspunsuri.",
      "Arată pe rând A și B. Repornește releul și stinge-i ecranul.",
      "Roagă voluntarul să citească B."
    ]
  },
  {
    name: "Două voci", picture: "#voci", title: ["Ce poți", "spune sigur?"],
    intro: "Eu sunt A. Tu ești B.<br>Citim doar ce apare la fiecare.",
    question: ["S-a schimbat", "replica?"],
    action: "A citește primul. B răspunde cu ce vede la propriul rol.",
    say: [
      "Exercițiu. Eu sunt A, tu ești B. Suntem la Scena Licurici. Fiecare citește numai ce scrie în dreptul lui.",
      "Trimitem amândoi. A, B și stația împart ecranul Motorola. Mesajele trec prin Sunmi, cu ecranul stins.",
      "A spune «Primire confirmată». B, e rândul tău.",
      "Legătura cade. La stație preiau doar A. Încep eu, apoi tu. S-a schimbat vreuna dintre replici?",
      "Eu văd încă «Primire confirmată». Ce scrie la B?",
      "Ne reconectăm. A spune «Preluare confirmată». B? La stație sunt tot două cazuri. Preluarea nu confirmă sosirea ajutorului."
    ],
    cue: ["Alege un coleg pentru B. Stați de o parte și de alta a proiecției.", "", "B citește «Primire confirmată».", "Rămâneți o clipă în tăcere.", "B repetă «Primire confirmată».", "Lasă loc replicii lui B după întrebare."]
  },
  {
    name: "Plicul", picture: "#plic", title: ["Deschidem", "plicul?"],
    intro: "Un plic pentru A. O legătură întreruptă.<br>Când poate A să afle vestea?",
    question: ["Îl dăm", "acum?"],
    action: "Operatorul a preluat doar cazul A. Legătura este încă întreruptă.",
    times: ["0–6", "6–16", "16–32", "32–36", "36–52", "52–60"],
    say: [
      "Exercițiu. De aici până aici e o palmă. Ia să vedeți cât durează.",
      "A și B trimit câte o alertă de la Arcul de Mentă. Aici, pe Motorola, vedeți și stația.",
      "Alertele trec prin Sunmi, pe Bluetooth LE, fără asociere. Ecranul lui e stins. Ruta IP e oprită. Au ajuns amândouă. Încă n-am preluat niciuna. Întrerup legătura.",
      "Am preluat A.",
      "La A scrie încă «Primire confirmată». Și la B. Refac legătura.",
      "Acum știe și A. B vede doar primirea. Două cazuri, unul preluat. Preluarea nu înseamnă că vine ajutor."
    ],
    cue: [
      "O palmă pentru A, una pentru B. Trasează drumul cu degetul.",
      "Ține plicul cu adresa în jos.",
      "Arată Sunmi V2. La secunda 25 începe pauza.",
      "Întoarce plicul. Oprește-l la un deget de palma A. Taci două secunde.",
      "Lasă plicul la tine. La secunda 42 refă legătura.",
      "Doar dacă rezultatul corespunde, dă plicul lui A și arată biletul."
    ]
  }
];

function moveAt(index) {
  const moves = [
    choice === 0 ? "Ordinea urmează proba BLE documentată. Avansează numai după verificarea stărilor." : "Ordine propusă, verificată doar în simulator. Dacă ai și dispozitivele, verifică stările înainte să avansezi.",
    choice === 0 ? "" : "Cu IP oprit, trimite A și B din același reper fictiv. Treci mai departe când ambele roluri confirmă primirea și stația are două cazuri.",
    choice === 0 ? "" : "Arată cele două primiri. Întrerupe legătura BLE și verifică pauza. La stație preia numai A.",
    choice === 2 ? "" : "Ține legătura întreruptă. Întreabă publicul înainte să arăți ce a rămas pe ecran.",
    (choice === 1 ? "Refă legătura. " : "") + "După reconectare, verifică A, B și totalul la stație înainte de ultimul pas. Dacă răspunsul lipsește, apasă L.",
    "iPhone și mulțimea sunt doar simulări. Nu deduce acoperirea unui festival."
  ];
  return moves[index];
}
let choice = 0;
let step = 0;
let waiting = false;

// Timpul de vorbire și pașii proiecției sunt independenți.
let elapsed = 0;
let started = null;
let interval;
function syncClock() {
  const ms = elapsed + (started === null ? 0 : performance.now() - started);
  if (ms >= 60000) {
    elapsed = 60000;
    started = null;
    clearInterval(interval);
  }
  const timer = $("clock").querySelector("span");
  timer.hidden = started === null && elapsed === 0;
  timer.textContent = ms >= 60000 ? "1:00" : "0:" + String(Math.floor(ms / 1000)).padStart(2, "0");
  $("clock").setAttribute("aria-pressed", String(started !== null));
  $("clock").classList.toggle("end", ms >= 60000);
}
function timerPress() {
  if (started === null) {
    if (elapsed === 60000) elapsed = 0;
    started = performance.now();
    interval = setInterval(syncClock, 200);
  } else {
    elapsed += performance.now() - started;
    started = null;
    clearInterval(interval);
  }
  syncClock();
}
function resetTimer() {
  started = null;
  elapsed = 0;
  clearInterval(interval);
  syncClock();
}

function evidence() {
  // Acestea sunt cartoane de scenă. Datele nu vin de la un dispozitiv.
  const taken = step === 5;
  const single = choice === 0 && !taken;
  const stateB = !single ? "Primire<br>confirmată" : step === 2 ? "Încă nu<br>a trimis" : "Livrare<br>neconfirmată";
  const count = single ? "1 caz" : "2 cazuri";
  const station = step === 2 ? "0 preluate" : "1 preluat · A";
  return `<section class="proof" aria-label="Stările din simulare">
    <div class="role ${taken ? "taken" : ""}"><b>A</b><strong>${taken ? "Preluare" : "Primire"}<br>confirmată</strong></div>
    <div class="role"><b>B</b><strong>${stateB}</strong></div>
    <div class="desk">Stația <strong>${count} · ${station}</strong></div>
    </section>`;
}
function question() {
  if (choice === 0) return `<div class="vote" aria-label="Vot cu zero, unu sau două degete"><b>0</b><b>1</b><b>2</b></div>`;
  return `<img src="licurici.svg${proposals[choice].picture}" alt="">`;
}
function show() {
  const p = proposals[choice];
  const moments = p.times || standardTimes;
  const frames = [
    ["Festival fictiv", p.title, p.intro, `<img src="licurici.svg${p.picture}" alt="A și B la festivalul imaginar, în fața scenei.">`],
    ["Bluetooth LE · Fără asociere", ["Două alerte.", "Un releu."], "Un singur ecran Motorola pentru A, B și stație. Releul Sunmi V2 este separat.", '<img src="traseu.svg" alt="Alertele și confirmările trec prin Sunmi V2, între rolurile de pe Motorola.">', "În probă, ecranul releului a fost stins și ruta IP dezactivată."],
    choice === 0
      ? ["La dispecerat", ["Alerta lui A", "a ajuns."], "A vede «Primire confirmată». Operatorul încă nu a preluat cazul.", evidence()]
      : ["La dispecerat", ["Au ajuns", "amândouă."], "Stația a primit două alerte. Operatorul încă nu a preluat niciun caz.", evidence()],
    ["Legătură întreruptă", p.question, p.action, question(), ["Operatorul a preluat A. B a trimis în pauză.", "Operatorul a preluat doar cazul A.", ""][choice]],
    ["În timpul pauzei", choice === 1 ? ["Aceleași", "replici."] : choice === 2 ? ["Plicul", "așteaptă."] : ["Nici A,", "nici B."], choice === 0
      ? "Doar stația știe de preluare. B încă nu știe dacă alerta a ajuns."
      : "Doar stația știe de preluare. A și B văd încă doar primirea.", evidence()],
    ["După reconectare", ["Doar A vede", "preluarea."], "B are doar primirea confirmată. Preluarea nu confirmă sosirea ajutorului.", evidence(), "iPhone și mulțimea au fost doar simulate."]
  ];
  const pending = ["Fără răspuns nou", ["Ne oprim", "aici."], "Citim ultima confirmare de la fiecare rol. Nu știm mai mult.", '<img src="traseu.svg" alt="Schema celor două dispozitive din exercițiu.">', "Sosirea ajutorului nu este confirmată."];
  const [label, title, lead, art, extra] = waiting ? pending : frames[step];
  $("scene").className = waiting ? "waiting" : "frame-" + step;
  $("scene").innerHTML = `<div class="copy">
      <div class="label">${label}</div>
      <h1>${title[0]}<br><em>${title[1]}</em></h1>
      <p class="lead">${lead}</p>
      ${extra ? '<p class="aside">' + extra + '</p>' : ''}
    </div><div class="art">${art}</div>`;
  tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === choice)));
  $("lack").textContent = waiting ? "Revenire" : "Lipsă răspuns";
  $("counter").textContent = waiting ? "Pauză" : (step + 1) + " / " + moments.length;
  Array.from($("track").children).forEach((el, i) => el.classList.toggle("on", i <= step));
  $("prev").disabled = step === 0 || waiting;
  $("next").querySelector("span").textContent = waiting ? "Înapoi" : step === 5 ? "Reia" : step === 0 ? "Începe" : "Continuă";
  $("next").querySelector("use").setAttribute("href", waiting || step === 5 ? "#again" : "#arrow");
  $("heading").textContent = p.name + " · " + (waiting ? "Fără răspuns" : moments[step] + " s");
  $("say").textContent = "„" + (waiting ? "Ne oprim la ce scrie pe ecran. Nu avem o confirmare nouă." : p.say[step]) + "”";
  $("move").textContent = waiting ? "Nu arăta rezultatul așteptat drept fapt. L revine la pasul lăsat în pauză." : (p.cue[step] + " " + moveAt(step)).trim();
}
function reset(index = choice) {
  choice = index;
  step = 0;
  waiting = false;
  resetTimer();
  show();
}
function shift(by) {
  if (waiting || step + by < 0 || step + by >= standardTimes.length) return;
  step += by;
  show();
}
function pause() {
  waiting = !waiting;
  show();
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("full").title = "Ecran complet indisponibil. Folosește comanda browserului.";
  }
}
function toggleNotes() {
  if (dialog.open) dialog.close();
  else dialog.showModal();
}
document.addEventListener("fullscreenchange", () => $("full").setAttribute("aria-pressed", String(!!document.fullscreenElement)));
tabs.forEach((button, i) => button.onclick = () => reset(i));
$("clock").onclick = timerPress;
$("full").onclick = fullscreen;
$("notes").onclick = $("close").onclick = toggleNotes;
$("lack").onclick = () => { dialog.close(); pause(); };
$("next").onclick = () => waiting ? pause() : step === 5 ? reset() : shift(1);
$("prev").onclick = () => shift(-1);
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === "n" || key === "?") return toggleNotes();
  if (dialog.open) return;
  const actions = {
    arrowright: () => shift(1), pagedown: () => shift(1), " ": () => shift(1),
    arrowleft: () => shift(-1), pageup: () => shift(-1), home: () => reset(),
    r: () => reset(), l: pause, f: fullscreen, t: timerPress, 0: resetTimer,
    1: () => reset(0), 2: () => reset(1), 3: () => reset(2)
  };
  if (Object.hasOwn(actions, key)) {
    event.preventDefault();
    actions[key]();
  }
});
show();
