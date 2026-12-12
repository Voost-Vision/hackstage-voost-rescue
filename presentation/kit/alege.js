"use strict";

// Folosim butoanele proiecției, inclusiv pentru resetarea cronometrului.
function selectScene() {
  const button = location.hash === "#plic" ? 2 : location.hash === "#voci" ? 1 : 0;
  document.querySelector('[data-choice="' + button + '"]').click();
}
selectScene();
addEventListener("hashchange", selectScene);
