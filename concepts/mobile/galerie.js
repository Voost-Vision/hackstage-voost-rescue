// The links also work when a local file cannot load JSON via fetch.
const cards = [...document.querySelectorAll(".cards a")];
const panels = [...document.querySelectorAll(".panels article")];
const tabs = [...document.querySelectorAll(".switcher button")];
const gallery = document.querySelector("#gallery");
const comparison = document.querySelector("#comparison");

// The single-file edition embeds the same pages for restrictive local file viewers.
const portable = document.querySelector("#portable");
const pages = portable && JSON.parse(portable.textContent);
const viewer = document.querySelector("#viewer");
if (pages) {
  for (const card of cards) card.href = "#propunere-" + card.id;
}

function display(frame,card) {
  frame.title = "Voost Rescue Mesh · " + card.querySelector("h2").textContent;
  if (pages) frame.srcdoc = pages[card.id];
  else frame.src = card.href;
}

function loadPanel(index) {
  const panel = panels[index];
  const card = cards[panel.querySelector("select").selectedIndex];
  const name = card.querySelector("h2").textContent;
  display(panel.querySelector("iframe"),card);
  panel.querySelector("a").href = card.href;
  tabs[index].textContent = (index + 1) + " · " + name;
}

panels.forEach((panel,index) => {
  const select = panel.querySelector("select");
  for (const card of cards) select.add(new Option(card.querySelector("h2").textContent,card.id));
  select.selectedIndex = index;
  select.addEventListener("change",() => loadPanel(index));
  tabs[index].addEventListener("click",() => {
    panels.forEach((item,i) => {
      item.classList.toggle("active",i === index);
      tabs[i].setAttribute("aria-pressed",String(i === index));
    });
  });
});

function route() {
  const compare = location.hash === "#compara";
  const current = pages && cards.find(card => card.hash === location.hash);
  gallery.hidden = compare || !!current;
  viewer.hidden = !current;
  document.querySelector("header").hidden = !!current;
  if (current) {
    display(viewer.querySelector("iframe"),current);
    viewer.querySelector("strong").textContent = current.querySelector("h2").textContent;
    viewer.querySelector("a").focus({preventScroll:true});
  } else {
    viewer.querySelector("iframe").removeAttribute("srcdoc");
  }
  comparison.hidden = !compare;
  if (compare) {
    panels.forEach((panel,index) => {
      if (!panel.querySelector("iframe[src],iframe[srcdoc]")) loadPanel(index);
    });
  }
  if (location.hash && !current) (compare ? comparison : gallery).querySelector("h1").focus({preventScroll:true});
  window.scrollTo(0,0);
}

document.querySelector("#compare").hidden = false;
window.addEventListener("hashchange",route);
route();
