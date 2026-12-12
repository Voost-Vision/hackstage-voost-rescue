# Harta festivalului · Voost Rescue Mesh

**EXERCIȚIU · SIMULARE** pentru dispecerat. Deschide [index.html](index.html) direct de pe disc, prin `file://`, cu fișierele din acest director alături. Funcționează fără server, instalare sau internet. Linkul „Galerie” duce la `../index.html` când propunerile sunt reunite.

## Demonstrație de un minut

1. Observă cele două alerte A și B de la Podul Iris. Ambele au ajuns deja la dispecerat. Fiecare telefon afișează „Primită la dispecerat”.
2. Apasă marcajul B sau primul rând al fișei B. Harta mărește podul și evidențiază fișa, fără să preia cazul. Apasă din nou pentru a reveni.
3. Alege **Întrerupe releul**, apoi **Preia alerta B**. La dispecerat, B apare preluată și confirmarea așteaptă. Ambele telefoane afișează în continuare doar primirea.
4. Alege **Reconectează**. Releul retransmite cele două alerte. Rămân două cazuri. Telefonul B arată „Preluată de operator”, iar A rămâne la „Primită la dispecerat”. Preluarea nu înseamnă că o echipă va sosi.
5. Alege **Resetează** (săgeata circulară din bara de sus) și repetă pentru A. Cu releul conectat, telefonul ales primește imediat confirmarea.

Poți trage harta cu mouse-ul sau cu degetul, selecta numele unui reper și schimba scara cu **+** și **−**. Butonul din dreapta lor sau tasta **Esc** readuce planul complet fără să modifice alertele.

## Ce simulează pagina

Două persoane distincte raportează din aceeași zonă. Marcajele sunt distanțate pe desen pentru a le putea alege separat. Dispeceratul păstrează un caz pentru fiecare identificator, inclusiv la retransmitere. Telefonul citește propria ultimă confirmare. Când legătura revine, dispeceratul răspunde fiecărei copii cu starea curentă a cazului ei.

Totul rulează în memoria unei singure pagini. Reîncărcarea și resetarea refac situația inițială. Proba începe după primire și simulează întreruperea și revenirea unui singur releu. Nu testează trimiterea inițială fără semnal, expirarea, Bluetooth, latența, acoperirea sau telefoane fizice. Nu cere poziția, nu colectează date personale și nu contactează servicii de urgență.

## Probă reproductibilă

Din acest director, cu Node.js și Google Chrome instalate local, rulează

```sh
node --test proba.mjs
```

Dacă executabilul se numește altfel, indică-l prin variabila de mediu `CHROME`. Testul folosește un profil temporar, comunică prin conducte locale și dezactivează rețeaua paginii. Nu instalează pachete.

Probat cu Node.js 26.14.0 și Google Chrome 158.0.8127.107 pe Linux. Ferestrele de 1440 × 900 și 1280 × 720 folosesc clicuri, iar cele de 1024 × 768 și 768 × 1024 folosesc atingeri simulate. Proba verifică vizibilitatea reperelor, selectarea fără preluare, mărirea și revenirea, preluarea individuală cu și fără legătură, reconectări repetate, păstrarea primei confirmări când a doua întârzie și resetarea cu două confirmări în așteptare.

## Origine și contribuții

Cerințele provin de la responsabilul proiectului prin coordonatorul direcției operator și din documentele acestui repo (`README.md`, `GLOSSARY.md`, `docs/PROMPT.md`, deciziile 0001 și 0002). OpenAI Codex (Astra 6.3) a conceput și implementat aici interfața, ilustrația SVG, pictogramele, simularea, textele, testul și acest ghid. A rulat probele locale și a verificat vizual interfața.

Insula Vela, reperele, persoanele, pozițiile grafice, identificatorii A și B și orele 21:14:08 și 21:14:26 sunt fictive. Pagina folosește HTML, CSS, JavaScript, SVG și fonturile disponibile pe sistem. Testul folosește biblioteca standard Node.js și interfața de automatizare a browserului local. Nu sunt incluse biblioteci, fonturi, hărți, imagini, date ori alte componente de la terți care să necesite redistribuirea unei licențe.
