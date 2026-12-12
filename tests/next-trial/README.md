# O altă probă pe telefonul deja configurat

Din rădăcina proiectului, cu Node.js și Google Chrome instalate local, rulează

```sh
node --test tests/next-trial/next-trial.test.mjs
```

Dacă Chrome are alt nume, setează `CHROME` la calea executabilului. O verificare eșuată produce cod de ieșire nenul. [Driverul Chrome](../ui/chrome.mjs) comunică prin fluxurile procesului. Îl copiem fără modificări sub `build/` în acest director, unde creează profilurile temporare. La final le ștergem împreună cu copia.

## Ce verifică cele șapte probe

Deschidem [pagina aplicației](../../web/index.html) la aceeași origine ca în WebView, `https://mesh.invalid/`. Driverul Chrome răspunde din cele opt fișiere locale, fără acces la rețea. La prima navigare punem în stocarea locală rolul și codurile fictive. A are o adresă de stație fictivă și un ecran de 360 × 720 px CSS. B are doar Bluetooth și 412 × 840 px CSS. La reîncărcare pagina folosește exclusiv ce a păstrat.

1. **Oprire fără răspuns.** A ține apăsat SOS, apoi oprește încercarea. „Altă probă” rămâne ascuns inclusiv la redeschidere.
2. **Doar A preluat.** Două telefoane și dispeceratul folosesc profiluri separate. Ambele telefoane intră direct în Orbită și trimit de la același reper. Operatorul preia doar A. B rămâne la „Alertă primită” inclusiv când îi livrăm răspunsul pentru A. Un răspuns deteriorat lasă și A la primire. După răspunsul autentic verificăm dacă „Altă probă” încape integral pe ecran și îi atingem centrul fără derulare.
3. **Doar B preluat.** Inversăm rolurile și repetăm tot scenariul. În ambele variante telefonul ales revine direct la SOS de trei ori. Verificăm absența ecranului de configurare, ruta transmisă punții și lipsa activărilor și pachetelor înainte de SOS. După prima revenire reîncărcăm telefonul și stația și așteptăm pe telefon 1,6 s pentru a acoperi intervalul de repetare. Folosim trimiterea în doi pași și apăsarea lungă. Redăm prima preluare înainte și după primirea cererilor următoare. Repetăm cererile la stație și verificăm fiecare fișă. La final trebuie să existe patru cazuri distincte, trei preluate pe telefonul ales și unul rămas la primire pe celălalt.
4. **Simulare locală.** Pornim releul din panou și preluăm A. În Orbită verificăm că lipsește opțiunea „Altă probă” și că putem reveni la panou.
5. **Probă cu două dispozitive.** În modul Android cu rolurile grupate, preluăm B cu releul simulat. Verificăm că nici aici nu apare „Altă probă”.

6. **Înapoi la SOS în așteptarea preluării.** Pe ecranul de 320 × 640, cu traseu de test de trei POS-uri, B a primit confirmarea primirii. Revine la SOS fără reînscriere și fără retransmitere. Se restabilește modul automat și se poate citi starea anterioară după reîncărcare. Prima primire nu confirmă un SOS nou.
7. **Înapoi la SOS după oprire.** Repetăm cu încercarea oprită manual înainte de revenire. Atât pe telefon cât și la dispecerat verificăm că noua alertă este distinctă.

## Rezultate din 12 decembrie 2026

Pe `23e99104e383b96db5666b802c1c4e02e837464f` au trecut trei probe din cinci. Ambele variante cu telefoane separate au ajuns la prima preluare selectivă. Telefonul ales afișa „Alertă preluată”, celălalt „Alertă primită”. Lipsea butonul `#nextTrial`. Pașii de după apăsare au rămas neexecutați pe această versiune.

Pe versiunea de integrare `8fbfafc` trec toate cele cinci probe, inclusiv apăsarea fără derulare, relansarea, câte trei runde pe fiecare slot și ignorarea preluării din prima rundă la cererea următoare.

În integrarea 0.6 trec toate cele șapte probe în Chrome local, inclusiv revenirea de la prima confirmare. Se păstrează diferența între oprirea locală și un caz deja primit.

## Limite, surse și contribuții

- [Probele](next-trial.test.mjs) folosesc interfața, stocarea, Web Crypto și [terminalele Mesh](../../web/mesh.js) ale proiectului. Dispeceratul emite confirmarea după acțiunea din interfața sa. Puntea Android, legătura, trecerea pachetelor și atingerile sunt simulate conform [contractului de transport](../../docs/TRANSPORT.md). Adresa configurată este doar un șir în puntea simulată. Nu pornim un server și nu accesăm stații sau dispozitive.
- Reîncărcarea verifică persistența în profilul Chrome. Probele nu măsoară comportamentul unui Motorola fizic, WebView, radioul, ruta IP reală sau repornirea aplicației Android.
- OpenAI Codex (GPT-6.3 Astra) a scris aici probele, puntea, datele fictive și ghidul pe baza cerinței pentru Motorola, a [scenariului](../../docs/PROMPT.md) și a [deciziilor de produs](../../docs/adr/). Fără seturi de date externe sau pachete npm.
- Instrumente locale folosite fără redistribuire — Node.js 26.14.0 și biblioteca standard (MIT și licențele componentelor incluse), Google Chrome 158.0.8127.107 (licența Google Chrome).
