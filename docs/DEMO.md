# Voost Rescue Mesh · ghid de demonstrație

[Prezentarea proiectului](../README.md) · [Probă locală fără echipamente](#încearcă-offline-într-un-minut) · [Configurare](#pe-telefon-și-la-stație)

**Exercițiu cu alerte fictive.** Aplicația nu contactează serviciile de urgență. Pe Android, cu permisiunea de localizare acordată, SOS-ul individual prin Bluetooth poate transmite automat coordonatele reale ale telefonului. Ele rămân în cazul salvat la stație până la resetare. Pentru o demonstrație cu date fictive folosește [simulatorul](#încearcă-offline-într-un-minut).

## Demonstrație prin Bluetooth cu un MacBook

La prima utilizare, [configurează rolurile și codurile](#pe-telefon-și-la-stație).

Pregătește o dată [harta stradală offline](../network/mac/README.md#pregătirea-hărții) și actualizează stația înaintea telefonului. Deschide [harta SOS în Chrome](../network/mac/README.md) pe același Mac cu stația. Pe o singură Sunmi alege **Automat → Capăt → Mac BLE** și ține-o lângă operator. Pe celelalte alege **Automat → Releu → Dispecerat**. Poți inversa ordinea lor. [Pornește releele](../chain/README.md#demonstrație-prin-bluetooth-cu-un-macbook) și verifică **Releu conectat** pe Mac. Pe telefonul configurat alege **Bluetooth** și traseul automat. În modul avion reactivează Bluetooth pe fiecare aparat. Stația și telefonul nu au nevoie de internet pentru această probă.

1. Pe Android, ține apăsat [**SOS** două secunde](adr/0005-un-singur-sos.md). Cu tastatura poți apăsa Enter pe **SOS**, apoi **Trimite SOS**. Încercarea începe imediat ce închei gestul. La prima utilizare, Android poate cere acces la dispozitivele din apropiere pentru Bluetooth, apoi permisiunea de localizare în timpul utilizării. În interior, poziția poate întârzia sau poate fi imprecisă.
2. Ține aplicația în prim-plan. Pe POS-urile traversate, verde înseamnă mesaj și albastru răspuns. În Chrome verifică numărul cazului și apasă **Preiau cazul**. Pe telefon verifică **Alertă primită** și apoi **Alertă preluată**. Dacă operatorul a preluat imediat, poți vedea direct preluarea.
3. Pe același caz verifică [punctul și precizia](adr/0004-sos-cu-locatie.md). Dacă punctul a venit mai târziu, apare **Poziție după SOS** și întârzierea. Dacă poziția lipsește la SOS, telefonul o caută cel mult 30 s. Ține aplicația deschisă pentru ca [punctul deja pregătit](adr/0006-punctul-la-reconectare.md) să poată fi trimis până la două minute de la SOS, inclusiv după preluare. Confirmarea preluării nu dovedește și primirea punctului. Dacă telefonul nu a obținut o poziție sau răspunsul întârzie, citește rezultatul separat în jurnalul de pe telefon.
4. Pentru o nouă demonstrație apasă **Altă probă**. După simpla primire, **Înapoi la SOS** suspendă încercările de pe telefon și lasă cazul pe Mac. Poți reveni la el înainte să trimiți o alertă nouă. Trecerea în fundal sau la altă probă încheie definitiv completarea cu poziția.

În [probele fizice](PROBE.md#dispecerat-mac-prin-bluetooth) am observat atât confirmări, cât și o întrerupere prelungită în care tableta indica greșit că stația era conectată. Verifică și Mac-ul înainte de demonstrație. Dacă un caz rămâne neconfirmat, **Reia aceeași alertă** după revenirea legăturii.

## Încearcă offline într-un minut

În Chrome, deschide [web/index.html](../web/index.html) direct din copia locală a proiectului. Pe mobil, alege **Simulare locală** în aplicație. Sub marcajul **Simulare** găsești două telefoane, releul și dispeceratul pe același ecran. Mesajele circulă în memorie, fără internet sau Bluetooth.

| Timp | Ce faci | Ce verifici |
| --- | --- | --- |
| 0–15 s | Lasă releul oprit. Alege **Deschide Orbită · A**. La **Arcul de Mentă**, ține apăsat **SOS** două secunde. | A arată **Aștept confirmarea**. |
| 15–30 s | Apasă **Înapoi la probă**, apoi **Deschide Orbită · B**. La același reper alege **Trimite în doi pași** și **Trimite alerta SOS**. Revino la probă. | Ambele telefoane așteaptă. Dispeceratul are zero cazuri. |
| 30–40 s | Apasă **Pornește releul**. Lasă telefoanele să reîncerce singure. | Apar două cazuri și **Primire confirmată** pe ambele telefoane. |
| 40–50 s | Apasă **Oprește releul**, apoi doar **Preiau cazul A** la dispecerat. | Operatorul vede preluarea. Pe ambele telefoane rămâne doar primirea. |
| 50–60 s | Pornește iar releul. Verifică separat A și B în Orbită. | Pe A vezi **Alertă preluată**, pe B **Alertă primită**. La dispecerat rămân **2 cazuri · 1 preluat**. |

**Dacă nu vine răspunsul**, ține aplicația deschisă și caută un releu activ. Telefonul reîncearcă timp de 120 s. Poți apăsa mai devreme **Oprește încercarea**. Dacă vezi **Fără confirmare**, încă nu știi dacă alerta a ajuns. Oprirea nu retrage un caz deja primit. Notează durata. Când revine legătura, apasă **Reia aceeași alertă**. Se păstrează identificatorul și ora inițială.

**Pentru o rundă nouă în simulare**, revino la panou, apasă **Resetare** și confirmă ștergerea. Repetă proba cu B preluat. Doar B trebuie să vadă preluarea.

## Pe telefon și la stație

- **[Android](../android/README.md)** · Rulează `android/build.sh` și instalează **Voost · Exercițiu**. Pe primul Android (12+) alege **Probă cu două dispozitive**, pe al doilea **Releu**. A, B și operatorul împart primul ecran. Alerta și confirmarea trec prin al doilea aparat.
- **[iPhone](../ios/README.md)** · În Xcode deschide `ios/Voost.xcodeproj`, alege schema **Voost**, destinația iOS 16+ și **Run**. Proba A/B a trecut în iOS Simulator cu transport simulat. Bluetooth pe iPhone fizic rămâne de verificat.
- **[Stație pe calculator](../network/README.md)** · Din rădăcina proiectului rulează `python3 network/server.py`. Ține deschisă consola la `http://127.0.0.1:8788/`. În Chrome cu Web Bluetooth, apasă **Conectează releul** după pornirea lui. Pentru Wi-Fi privat folosește [opțiunea `--lan`](../network/README.md#wi-fi-privat-și-https-opționale) și portul 8787 pe telefoane.

**La prima configurare cu roluri separate**, alege o singură stație, pe calculator sau pe un telefon în rolul **Dispecerat**. Pe A și pe B alege **Participant**, introdu doar codul propriu de 16 cifre de la stație și apasă **Continuă**. Voluntarul alege **Releu**, fără coduri.

Pentru traseul offline, activează Bluetooth fără asociere, acordă permisiunile și alege **Doar Bluetooth** pe aparatele cu adresă salvată. Oprește celelalte retransmiteri dacă folosești un singur releu. Repetă proba cu aplicațiile participanților și consola în prim-plan. La final, oprește încercările. Confirmă **Resetare** la stația IP cât timp rulează serviciul. Pe fiecare mobil alege **Resetare** și **Șterge**. Redistribuie codurile noi.

În [proba cu A și B pe aparate distincte](PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator), A a transmis prin Bluetooth către B. B a trimis ambele alerte prin HTTP pe USB la calculator. Doar A a văzut preluarea.

Pentru probele în sală, [Voost · Lanț](../chain/README.md) oferă ordine fixă și alegerea automată a vecinului pe tablete de test. Modul automat a fost încercat în sală. [Jurnalele POS](../chain/timing/README.md) permit confruntarea cadrelor între tablete. [Seriile individuale](RAZA-SERII.md) păstrează distanța declarată și ultima corecție. [Diagnosticul opțional prin Motorola](../chain/wireless/README.md) are propria probă Wi-Fi, separată de transmisia alertei.

[Ce rămâne de verificat](ROADMAP.md) · [Contract de transport](TRANSPORT.md) · [Probe locale A/B](../tests/OFFLINE.md)
