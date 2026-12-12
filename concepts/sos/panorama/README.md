# Panoramă SOS · Dispecerat Voost Rescue Mesh

**Exercițiu cu date fictive.** Deschide [index.html](index.html) direct din copia locală a proiectului, într-un browser cu Web Crypto. Păstrează structura proiectului, inclusiv [Mesh](../../../web/mesh.js) și [stația](../../../network/desk.js). Pagina funcționează fără internet, instalare sau server. Nu apelează serviciile de urgență.

[Harta la pornire, 1600 × 960](panorama.png) · [Cele două telefoane după reconectare, 1366 × 768](confirmare.png)

## Ce vede operatorul

Selectează **SOS A** sau **SOS B** pe hartă ori în lista din stânga. Poți folosi și Tab și Enter. Fișa de jos arată motivul, ora primirii la dispecerat, reperul declarat și ultima poziție raportată pentru cazul ales. Folosește **+**, **−** și butonul de încadrare din dreapta pentru detaliu și revenire la panoramă.

- **Roșu** marchează locul inițial. La A, punctul fix este la 26 m est de Arcul de Mentă, cu precizia fictivă ±4 m și o vechime de 5 s la trimitere. La B, conturul cuprinde tot Podul Indigo, singurul reper declarat. Eticheta mare identifică selecția.
- **Albastru** marchează cea mai nouă măsurare primită pentru cazul selectat. Vechimea pornește de la ora măsurării. Precizia apare în metri dacă a fost declarată. La 60 s marcajul devine ocru și scrie **Poziție veche**. Acest prag este o alegere pentru demonstrație.
- **Fără poziție** elimină doar rapoartele simulate ulterioare. A păstrează coordonatele inițiale, iar B păstrează zona. Harta este ilustrativă. Cercurile ajută la găsirea marcajelor și nu reprezintă distanțe la scară.

## Probă de un minut

| Timp orientativ | Acțiune | Ce verifici |
| --- | --- | --- |
| 0–10 s | Selectează B la Podul Indigo, apoi A la Arcul de Mentă. Deschide **Simulare**. | B are numai reperul. A are și o poziție pe Aleea Felinarelor, măsurată la 21:14:37. Ambele telefoane afișează **Alertă primită**. |
| 10–20 s | Alege **Poziție nouă**, apoi **Mesaj întârziat**. | Poziția se mută la Fântâna Azur. Mesajul mai vechi este ignorat. SOS A rămâne la 21:14:08, la Arcul de Mentă. |
| 20–35 s | Apasă **Oprește releul**, apoi **Preiau cazul A**. | Dispeceratul consemnează preluarea. A și B afișează încă **Alertă primită**. |
| 35–45 s | Apasă **Pornește releul**, apoi **Repetă SOS**. | A arată **Alertă preluată**, B rămâne la **Alertă primită**. Există tot două cazuri. Preluarea confirmă asumarea cazului de către operator. Sosirea unei echipe rămâne necunoscută. |
| 45–60 s | Alege **Date vechi · +1 min**, apoi **Fără poziție**. | Vezi întâi avertismentul de vechime. Apoi dispar doar rapoartele simulate pentru A, inclusiv cele în așteptare. Reperul SOS rămâne vizibil. |

**Resetare** în panoul Simulare sau reîncărcarea paginii creează o rundă nouă. Inversează proba, preluând doar B. Pentru o poziție livrată cu întârziere, oprește releul, cere **Poziție nouă** și repornește releul. Compară orele măsurării și primirii din panou. Esc închide panoul și păstrează runda.

## Ce este simulat

- Există două telefoane în memorie, cu câte un SOS deja primit la început. Stația folosește identificatorul și slotul din Mesh. Preluarea, confirmările verificate de telefoane, expirarea și deduplicarea trec prin codul proiectului. Nu există Bluetooth, IP, GPS, persistare sau dispozitive fizice în această probă.
- [Protocolul](../../../docs/TRANSPORT.md) păstrează alerta inițială la retransmitere. A trimite coordonatele fictive (29, 16) cu profilul 1 din grila Mesh. Stația le decodifică, iar desenul aplică decalajul față de centrul (16, 16) al reperului. B trimite profilul 0, fără coordonate. Ora trimiterii este citită din telefonul simulat. Rapoartele ulterioare sunt date separate de demonstrație, create local la comandă. Produsul nu oferă aici urmărire în timp real.
- Ceasul comun avansează la acțiuni. Intervalele sunt fictive. O copie sau o măsurare mai veche nu actualizează ora ultimei poziții. După expirarea celor 120 s de încercări, selectează cazul preluat și apasă **Reia alerta** pentru a verifica răspunsul pe același telefon. Aceasta este o comandă de simulare a telefonului.
- Interfața a fost verificată în Chromium local la 1024 × 680, 1280 × 720, 1366 × 768, 1440 × 900 și 1920 × 1080. Este proiectată pentru laptop și monitor. Telefoanele fizice, ecranele înguste și alte browsere rămân neverificate.

## Verificare reproductibilă

Din acest director, rulează `node --test exercise.test.cjs` pentru [probele de comportament](exercise.test.cjs). Pentru [proba interfeței](interface.test.cjs), cu `playwright-core` și Chromium deja instalate local, rulează `node interface.test.cjs`. Pe HP Forge, dacă biblioteca nu este în calea implicită, folosește comanda de mai jos. Opțiunea `--png` regenerează cele două capturi.

```sh
NODE_PATH="$HOME/.local/share/browser-tools/node_modules" node interface.test.cjs --png
```

În proba offline din 12 decembrie 2026, ambele runde au păstrat două cazuri. În pauză ambele telefoane au rămas la primire. După reconectare, runda A a confirmat preluarea doar pe A, iar runda B doar pe B. Proba a verificat și răspunsul adresat celuilalt telefon, mesajele întârziate, expirarea și reluarea. Browserul a raportat zero cereri externe și zero erori ale paginii.

## Surse, versiuni, licențe și AI

- Proiectul Voost Rescue Mesh la `a6b4d30091a4ff09fe66a4e3983013e5159dcb4b` furnizează [Mesh.Phone și Mesh.Desk](../../../web/mesh.js), [Station](../../../network/desk.js), cele trei repere inițiale, motivele și [sensul confirmărilor](../../../docs/adr/0001-primire-si-preluare.md). Fișierele comune sunt încărcate local, fără modificări. Proiectul nu declară o licență separată de redistribuire pentru aceste fișiere.
- [Harta SVG](map.js), simbolurile, [starea exercițiului](exercise.js), [interfața](view.js), [stilurile](style.css), celelalte repere, orele, pozițiile și preciziile fictive au fost create în acest director. Fără hărți, fonturi, pictograme sau biblioteci externe distribuite cu pagina. Browserul alege dintre fonturile instalate.
- Numai pentru testare și captură s-au folosit Node.js 26.14.0 (MIT și licențele componentelor incluse), Microsoft Playwright Core 1.63.0 (Apache-2.0) și Chromium Headless Shell 153.0.8010.12 (BSD-3-Clause și licențele componentelor incluse), instalate local.
- Radu a cerut direcția panoramică și criteriile de evaluare. OpenAI Codex (GPT-6.3 Astra) a proiectat și implementat această variantă, a desenat harta în cod, a creat datele, testele și documentația și a rulat probele și capturile locale.
