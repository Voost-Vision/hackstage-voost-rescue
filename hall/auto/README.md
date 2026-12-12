# Pe unde trece alerta?

**EXERCIȚIU · SIMULARE** · Deschide [index.html](index.html) direct în Chrome, cu JavaScript activ. Poți copia doar acest fișier. Funcționează fără server, internet sau Bluetooth. Toate aparatele și mesajele din desen sunt fictive.

## O demonstrație de un minut

1. Apasă **Resetează**. În **Automat** vezi Motorola → 2 → 1 → 3. Sunmi 3 poartă marcajul **CAPĂT**. Alege **Ordine fixă**. Telefonul ar trebui să intre prin 1, iar 2 ar trebui să comunice cu 3. Lipsesc ambele legături. Încearcă așezarea **1 → 2 → 3**.
2. Revino la **Automat** și alege **2 → 3 → 1**. Acum Sunmi 1 e capătul. Sunmi 3 anunță un drum prin 1, iar 2 îl poate alege pe 3. Sub comenzi găsești explicația pentru fiecare aparat. Poți alege explicit alt capăt.
3. Oprește legătura **3–1**. Activează scurtătura **2–1**. Desenul arată acum Motorola → 2 → 1. Apasă din nou pe scurtătură pentru a o scoate, apoi refă **3–1**.
4. În **Ecou**, apasă **Pornește**. Privește întoarcerea cererii și apoi a răspunsului. Folosește **Pauză**, săgeata înapoi și **Pas înainte** pentru a verifica un singur segment. Pe telefon, butonul **Vezi M → …** te readuce la desen.
5. Alege **Dispecerat IP**, avansează cu **Pas înainte** și urmărește pasul dintre Sunmi 1 și calculator. Bifează **Întrerupe răspunsul stației** și pornește din nou. Stația primește cererea în exemplu, dar participantul rămâne fără confirmare. Din lipsa răspunsului, el nu poate deduce dacă alerta a ajuns.

Fiecare schimbare a montajului începe o simulare nouă la pasul zero. **Resetează** readuce așezarea inițială și golește notele. Reîncărcarea paginii are același efect.

## Cum se citește desenul

**M** este Motorola. Fiecare dintre cele șase așezări pune alte etichete pe aceleași trei poziții. Comutatoarele păstrează legăturile dintre poziții. Linia punctată gri e disponibilă, dar rămâne în afara căii ilustrate. O cruce marchează o întrerupere. O scurtătură oprită dispare din desen. Săgeata evidențiată arată sensul pasului curent.

- În **Ordine fixă**, lanțul cerut este întotdeauna Motorola → 1 → 2 → 3. O scurtătură poate reface o pereche obligatorie.
- În **Automat**, 1, 2 și 3 sunt etichete. Fiecare așezare propune ultima tabletă drept capăt. Poți schimba rolul fără să muți tabletele. Capătul anunță primul o cale. O altă tabletă poate anunța la rândul ei doar după ce găsește un vecin cu drum până la capăt. Două tablete izolate de capăt nu își pot valida reciproc o cale. Telefonul poate folosi și o legătură directă spre capăt.
- În desen, alegem o cale cu cele mai puține legături active, la egalitate prin primul vecin de la stânga. Presupunem legături bidirecționale stabile și aceeași destinație pe toate tabletele. După o modificare refacem alegerea de la zero. În teren contează și semnalul, ordinea descoperirii și conexiunile deja stabilite. O confirmare nu identifică traseul real.

### Ce face capătul

| Probă | Unde ajunge cererea | Cum revine confirmarea primirii | Exemplu cu trei tablete pe cale |
| --- | --- | --- | --- |
| Ecou | Capătul întoarce cererea prin relee la stația de probă de pe același Motorola. Calculatorul rămâne în afara traseului. | Stația emite un mesaj distinct care merge până la capăt și înapoi la participant. | 6 traversări BLE pentru cerere și 6 pentru răspuns |
| Dispecerat IP | Capătul trimite cererea prin IP la stația de pe calculator. | Stația răspunde prin IP capătului, apoi mesajul revine prin relee la telefon. | 3 traversări BLE și 1 IP pe fiecare sens |

În aplicația **Voost · Lanț** 0.5, pentru ecou corespund **Măsoară** la capăt și **Retur de probă** pe relee. Pentru stația separată corespund **USB** sau **Rețea** la capăt și **Dispecerat** pe relee. Ghidul ilustrează rolurile. Nu configurează aparate.

**Limite.** Timpii redării sunt aleși pentru citire. Distanțele în metri sunt note facultative de la Motorola la fiecare tabletă. Nu intră în calcul și nu sunt salvate pe disc de ghid. Nu estimăm acoperirea, semnalul sau durata livrării. Pagina nu reproduce scanarea radio, cozile, autentificarea, reîncercările sau preluarea de către un operator. Primirea și preluarea sunt stări distincte.

## Probe locale din 12 decembrie 2026

Din rădăcina proiectului, cu Node.js și Chrome locale, rulează cele două comenzi.

```sh
node --test hall/auto/*.test.mjs
node --test --test-name-pattern='Simulare locală|Produs complet în simulare' tests/ui/simulator.test.mjs tests/ui/range.test.mjs
```

Pe fișierele ghidului din `f44fd7b` au trecut **8 probe**. [Modelul](model.test.mjs) verifică 1.536 de configurații prin enumerarea independentă a drumurilor posibile. Pentru fiecare dintre cele 6 așezări și 64 de seturi de legături, verifică cele 3 capete automate și ordinea fixă. Verifică separat egalitățile, cererea și răspunsul, inclusiv răspunsul oprit.

[Probele de interfață](browser.test.mjs) deschid fișierul local la 320 × 640 și 1366 × 768 px. Verifică cele șase așezări, marcajul permanent, dimensiunile comenzilor, capătul, întreruperea, scurtătura, refacerea, notele și resetarea. La 320 px verifică fiecare pas în ambele probe. La 390 × 844 px verifică redarea, pauza, repetarea și oprirea la schimbarea configurației. O probă separată urmărește punctul animat în ambele sensuri pe scurtătură.

**Proba comună A/B a produsului** a trecut separat în [simulatorul local](../../web/index.html) din `424c90c`, în toate cele 3 teste selectate. Cu A preluat în pauză, ambele telefoane au păstrat primirea până la reconectare. La revenire doar A a văzut preluarea. În runda cu B preluat, A a rămas la primire și doar B a văzut preluarea, inclusiv după reîncărcare. În ambele alegeri au rămas două cazuri, unul preluat. Am folosit ecrane și transport simulate, fără aparate fizice sau stație IP reală.

## Surse, licențe și contribuții AI

Cerințele experimentului vin de la echipa lui Radu. Terminologia și scenariile urmează [glosarul](../../GLOSSARY.md), [deciziile de produs](../../docs/adr/), [promptul](../../docs/PROMPT.md), [proba cu ecou](../../docs/RAZA-LANT.md), [alegerea vecinului](../../chain/tests/auto-central/README.md) și [returul pe ramură](../../chain/tests/auto-server/README.md) din baza `424c90c`. Denumirile rolurilor corespund [ghidului Sunmi](../../chain/README.md) în versiunea `ca48247` a proiectului.

OpenAI Codex (GPT-6.3 Astra) a scris aici interfața, desenul SVG, simularea, datele fictive, testele noi și această documentație. Ghidul folosește HTML, CSS, JavaScript, SVG și fontul sistemului, fără biblioteci, resurse grafice ori date externe. Probele folosesc [controlul Chrome al proiectului](../../tests/ui/chrome.mjs) și [scenariile A/B existente](../../tests/OFFLINE.md). Uneltele locale au fost Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome). Nu sunt redistribuite.
