"use strict";

(() => {
  const find = selector => document.querySelector(selector);
  const cases = find("#cases");
  const totals = find("#totals");
  const desk = find(".desk");
  const links = find("aside");
  const reset = find("#reset");

  // Mutăm nodurile existente, păstrând acțiunile și stările consolei.
  const notice = document.createElement("span");
  notice.className = "notice";
  notice.append(...find("footer").childNodes);
  find("footer").remove();
  find(".labels").before(notice);
  find(".headline").append(totals);
  totals.setAttribute("role", "status");
  desk.before(links);
  find(".radio").after(find("#status"));
  find("main").append(find("aside > .fine"), reset);

  // Consola reconstruiește lista în ordinea primirii. Ordinea de citire și
  // tabulare trebuie să urmeze aceeași ordine cu cea de pe ecran.
  const observer = new MutationObserver(present);
  // Fișele încă deschise pot fi refolosite între două actualizări.
  // Mutăm unicul marcaj împreună cu ultima alertă.
  const latest = document.createElement("span");
  latest.className = "latest";
  latest.textContent = "Ultima alertă";
  let count;
  function present() {
    observer.disconnect();
    const cards = [...cases.querySelectorAll(".case")];
    if (cards.length) {
      // In BLE mode the console already places open cases first, newest
      // first within each group. Keep that order for keyboard navigation.
      if (location.hash !== "#bluetooth") cases.replaceChildren(...cards.reverse());
      const card = cards.find(c => c.dataset.latest === "true") || cards[0];
      card.querySelector(".row").append(latest);
      if (count !== undefined && cards.length > count) window.scrollTo(0, 0);
    } else latest.remove();
    count = cards.length;
    observer.observe(cases, { childList: true });
  }
  present();
})();
