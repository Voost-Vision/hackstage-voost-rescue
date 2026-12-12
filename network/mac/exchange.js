"use strict";

// Servit în același răspuns cu board.js și screen.js. O cerere expirată
// nu poate actualiza afișajul sau repeta o comandă de preluare.
async function exchange(state) {
  const controller = new AbortController();
  const timeout = 1400;
  const deadline = performance.now() + timeout;
  let timer;
  // Întrerupem și așteptarea, chiar dacă fetch sau citirea JSON nu răspunde
  // la anulare. Numai rezultatul primit la timp poate declanșa o preluare.
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(Error());
      controller.abort();
    }, timeout);
  });
  async function request() {
    const headers = { "Content-Type": "application/json", "X-Voost-Format": "geo-1" };
    if (location.pathname === "/harta") headers["X-Voost-View"] = "harta";
    const response = await fetch("/screen", {
      method: "POST", headers,
      body: JSON.stringify(state), signal: controller.signal
    });
    if (!response.ok || controller.signal.aborted) throw Error();
    return response.json();
  }
  try {
    const result = await Promise.race([request(), expired]);
    if (performance.now() >= deadline) throw Error();
    return result;
  } finally {
    clearTimeout(timer);
  }
}
