"use strict";

const bar = document.querySelector("header");
const button = document.getElementById("meniu");
const entries = [...document.querySelectorAll("nav a")];
const sections = entries.map(link => document.querySelector(link.hash));

function expand(open) {
  bar.classList.toggle("expanded", open);
  button.setAttribute("aria-expanded", String(open));
}
button.hidden = false;
bar.classList.add("ready");
button.addEventListener("click", () => expand(!bar.classList.contains("expanded")));
document.addEventListener("click", event => {
  if (!button.contains(event.target)) expand(false);
});
bar.addEventListener("focusout", event => {
  if (!bar.contains(event.relatedTarget)) expand(false);
});
bar.addEventListener("keydown", event => {
  if (event.key === "Escape" && bar.classList.contains("expanded")) {
    expand(false);
    button.focus();
  }
});

// Ultima secțiune poate fi mai scurtă decât fereastra.
function highlight() {
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
  const index = end ? sections.length - 1 : sections.findLastIndex(section => section.getBoundingClientRect().top <= 100);
  entries.forEach((link, i) => {
    if (i === index) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
addEventListener("scroll", highlight, { passive: true });
addEventListener("resize", highlight);
highlight();
