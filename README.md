# Voost Rescue Mesh

HACKSTAGE 2026 · Voost Vision · **Activ din 12 decembrie 2026**

**Responsabil de proiect** — Radu

La festival, fără semnal mobil, poți trimite o alertă prin Bluetooth. Telefonul unui voluntar din apropiere o transmite la dispecerat și îți aduce răspunsul.

- **Alertă primită** înseamnă că mesajul a ajuns la dispecerat.
- **Alertă preluată** înseamnă că un operator și-a asumat cazul. Sosirea unei echipe rămâne neconfirmată.

**Este un exercițiu.** Folosește doar date fictive. Aplicația nu contactează serviciile de urgență.

[Atlasul CAD Beach, Please! × NIBIRU](cad/README.md) permite compararea decorului cu documentațiile publicate pentru Costinești. În [studioul CAD 3D](https://voost-rescue-cad.ioan-cristian427.workers.dev/) apasă **▶** pentru turul de 56 de secunde. Alege **Hartă** pentru străzi, satelit sau desenul organizatorului și **Atlas CAD** pentru măsurători. Pozițiile sunt estimative.

## Încearcă offline într-un minut

În Chrome, deschide [web/index.html](web/index.html) direct din copia locală a proiectului. Pe mobil, alege **Simulare locală** în aplicație. Sub marcajul **Simulare** găsești două telefoane, releul și dispeceratul pe același ecran. Mesajele circulă în memorie, fără internet sau Bluetooth.

| Timp | Ce faci | Ce verifici |
| --- | --- | --- |
| 0–15 s | Lasă releul oprit. Alege **Deschide Orbită · A**. La **Arcul de Mentă**, ține apăsat **SOS** două secunde. | A arată **Aștept confirmarea**. |
| 15–30 s | Apasă **Înapoi la probă**, apoi **Deschide Orbită · B**. La același reper alege **Trimite în doi pași** și **Trimite alerta SOS**. Revino la probă. | Ambele telefoane așteaptă. Dispeceratul are zero cazuri. |
| 30–40 s | Apasă **Pornește releul**. Lasă telefoanele să reîncerce singure. | Apar două cazuri și **Primire confirmată** pe ambele telefoane. |
| 40–50 s | Apasă **Oprește releul**, apoi doar **Preiau cazul A** la dispecerat. | Operatorul vede preluarea. Pe ambele telefoane rămâne doar primirea. |
| 50–60 s | Pornește iar releul. Verifică separat A și B în Orbită. | Pe A vezi **Alertă preluată**, pe B **Alertă primită**. La dispecerat rămân **2 cazuri · 1 preluat**. |

**Dacă nu vine răspunsul**, ține aplicația deschisă și caută un releu activ. Telefonul reîncearcă timp de 120 s. Poți apăsa mai devreme **Oprește încercarea**. Dacă vezi **Fără confirmare**, încă nu știi dacă alerta a ajuns. Oprirea nu retrage un caz deja primit. Notează durata. Când revine legătura, apasă **Reia aceeași alertă**. Se păstrează identificatorul și ora inițială.

**Pentru o rundă nouă**, revino la panou, apasă **Resetare** și confirmă ștergerea. Repetă proba cu B preluat. Doar B trebuie să vadă preluarea.

## Pe telefon și la stație

- **[Android](android/README.md)** · Rulează `android/build.sh` și instalează **Voost · Exercițiu**. Pe primul Android (12+) alege **Probă cu două dispozitive**, pe al doilea **Releu**. A, B și operatorul împart primul ecran. Alerta și confirmarea trec prin al doilea aparat.
- **[iPhone](ios/README.md)** · În Xcode deschide `ios/Voost.xcodeproj`, alege schema **Voost**, destinația iOS 16+ și **Run**. Proba A/B a trecut în iOS Simulator cu transport simulat. Bluetooth pe iPhone fizic rămâne de verificat.
- **[Stație pe calculator](network/README.md)** · Din rădăcina proiectului rulează `python3 network/server.py`. Ține deschisă consola la `http://127.0.0.1:8788/`. În Chrome cu Web Bluetooth, apasă **Conectează releul** după pornirea lui. Pentru Wi-Fi privat folosește [opțiunea `--lan`](network/README.md#wi-fi-privat-și-https-opționale) și portul 8787 pe telefoane.

**Cu roluri separate**, alege o singură stație, pe calculator sau pe un telefon în rolul **Dispecerat**. Pe A și pe B alege **Participant**, introdu doar codul propriu de 16 cifre de la stație și apasă **Continuă**. Voluntarul alege **Releu**, fără coduri.

Pentru traseul offline, activează Bluetooth fără asociere, acordă permisiunile și alege **Doar Bluetooth** pe aparatele cu adresă salvată. Oprește celelalte retransmiteri. Repetă proba cu aplicațiile participanților și consola în prim-plan. La final, oprește încercările. Confirmă **Resetare** la stația IP cât timp rulează serviciul. Pe fiecare mobil alege **Resetare** și **Șterge**. Redistribuie codurile noi.

În [proba cu A și B pe aparate distincte](docs/PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator), A a transmis prin Bluetooth către B. B a trimis ambele alerte prin HTTP pe USB la calculator. Doar A a văzut preluarea.

Pentru probele în sală, [Voost · Lanț](chain/README.md) oferă ordine fixă și alegerea automată a vecinului pe tablete de test. Modul automat este în probă locală. [Seriile individuale](docs/RAZA-SERII.md) păstrează distanța declarată și ultima corecție. [Diagnosticul opțional prin Motorola](chain/wireless/README.md) are propria probă Wi-Fi, separată de transmisia alertei.

[Ce rămâne de verificat](docs/ROADMAP.md) · [Contract de transport](docs/TRANSPORT.md) · [Probe locale A/B](tests/OFFLINE.md)

## Lucru în echipă

Voost Rescue Mesh și [Voost X](https://github.com/Voost-Vision/hackstage-voost-x) sunt singurele proiecte active. Fiecare responsabil își coordonează agenții și validează propria demonstrație.

[Reguli de lucru](AGENTS.md) · [Glosar](GLOSSARY.md) · [Prompt de lucru](docs/PROMPT.md) · [Alerta fără semnal](docs/adr/0002-alerta-fara-semnal.md) · [Primire și preluare](docs/adr/0001-primire-si-preluare.md)

## Surse, licențe și contribuții AI

Echipa a stabilit scenariul și deciziile de produs. OpenAI Codex (GPT-6.3 Astra) a contribuit la implementare, interfețe, simulări, teste, documentație, grafică, animație și muzică. [Terminalele Mesh](web/mesh.js) folosesc Web Crypto și date fictive create în proiect, fără GPS.

<details>
<summary>Inventare de componente, surse și licențe</summary>

- [Orbită](docs/ORBITA-ACCES.md#surse-și-contribuții), [clientul Android](android/CENTRAL.md#surse-și-contribuții), [releul BLE](android/BLE.md#surse-și-contribuții), [lanțul Sunmi](chain/README.md) și [aplicația iOS](ios/README.md#surse-și-contribuții) folosesc API-urile browserului, Android SDK 33 și Apple SDK pentru iOS 16+.
- [Stația IP](network/README.md#surse-și-contribuții) a fost testată cu biblioteca standard Python 3.12.3 (PSF License Version 2) și OpenSSL 3.0.13 (Apache-2.0) pentru TLS. Vezi și [consola exclusiv BLE](desktop/README.md#surse-și-contribuții), [laboratorul de mulțime](lab/README.md#limite-și-surse), [fișa de teren](hall/README.md#surse-și-contribuții) și [instrumentele de test](tests/OFFLINE.md#surse-și-contribuții).
- Propunerile pentru [participant](concepts/mobile/README.md#surse-și-limite) și [operator](concepts/operator/README.md#surse-și-contribuții), [galeria](presentation/kit/README.md#surse-și-contribuții), [prezentarea live](presentation/live/README.md#proveniență-și-contribuții), [filmul probei fizice](film/proba/SURSE.md), [Atlas](film/atlas/README.md#surse-versiuni-licențe-și-contribuții) și [Cinema](film/cinema/README.md#proveniență-și-contribuții) au inventare separate.
- [Atlasul CAD](cad/README.md#surse-licențe-și-contribuții) folosește datele [documentațiilor publice](cad/project/README.md), hărțile ilustrate, OpenStreetMap și Copernicus. Include analize și reconstrucții realizate în proiect cu OpenAI Codex, Open CASCADE, ezdxf și Three.js. [Studioul CAD și suprapunerea](cad/publicare/README.md) folosesc aceeași geometrie, regia din acest depozit și fundaluri opționale de la furnizori.
- [Studioul 3D](festival/README.md#origine-licențe-și-ai) folosește Three.js 0.180.0 (MIT). [Sursele decorului](festival/SURSE.md) includ observații din filmări publice, ESA WorldCover 2021 v200 (CC BY 4.0), Copernicus Sentinel și repere OpenStreetMap (ODbL 1.0).

</details>

[Metoda de măsurare și verificarea evaluatorului](bench/README.md). OpenAI Codex a generat evaluatorul și testele sale cu biblioteca standard Python și exemple fictive create pentru exercițiu. Performanța produsului se raportează după o probă pe o versiune identificată.
