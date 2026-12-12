# Pot afla amândoi că alerta a ajuns când releul e lent?

**Experiment local, integral simulat.** La 375 ms pe fragment, cu A înainte de B și preluarea lui B la 30 s, ambele persoane află primirea la 7,5 și 12 s. Numai B află preluarea, la 39 s. Cu ordinea și selecția inversate, numai A află preluarea. În ambele ordine, referința pierde confirmarea celui de-al doilea participant chiar dacă așteptăm golirea cozii.

**Aș păstra varianta în laborator.** O întrerupere la 126 s poate anula o confirmare pe care produsul o livrase deja în proba pereche. Mai jos sunt toate cele patru probe în care prototipul a pierdut preluarea.

## Reproducere și demonstrație

Din rădăcina proiectului, cu Node.js cu Web Crypto global și JDK 17, rulează proba scurtă, suita completă sau o pereche cu raportul detaliat.

```sh
node --test --test-name-pattern='saturație la 375 ms' chain/tests/fairness/fairness.test.cjs
node --test chain/tests/fairness/fairness.test.cjs
FAIRNESS_JSON=1 node --test --test-name-pattern='întrerupere după expirare' chain/tests/fairness/fairness.test.cjs
```

În proba scurtă, citește timpii în ordinea telefoanelor A/B chiar și când B emite primul. Compară `product` cu `tail` și urmărește litera de lângă „operator”. Semnul „—” indică o confirmare absentă la final. Pentru resetare repetă comanda. Fiecare rulare creează terminale, coduri fictive și o JVM noi. Compilarea se face într-un director temporar aici, șters la final. Se caută JDK în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi pe `PATH`.

Controlul separat se reproduce cu `node --test chain/tests/burst/burst.test.cjs`. Au trecut cele 24 de teste de referință și cele 44 de aici, dintre care 42 de comparații pereche și două verificări izolate ale cozii. Testele trec și atunci când reproduc fidel un eșec așteptat.

| În aceleași 42 de scenarii | Produs | Prototip |
|---|---:|---:|
| Ambele telefoane află primirea până la golire | 30 | 42 |
| Ambele primiri și preluarea corectă până la 120 s | 8 | 26 |
| Ambele primiri și preluarea corectă până la golire | 17 | 38 |
| Preluare pe telefonul greșit sau cazuri dublate | 0 | 0 |

Sunt cazuri alese pentru a încerca limitele, inclusiv perechi în oglindă. Numărătorile includ și lipsa unei alerte la dispecerat. În două probe ale produsului, operatorul nici nu a avut al doilea caz de preluat. Rezultatele nu estimează o probabilitate de succes în teren.

## Ce face releul

[Prototipul](tail.cjs) decide înainte de `Central.send`. Compară numai portul, slotul și egalitatea șirurilor cifrate. Nu primește chei, identificatorul cazului, starea operatorului sau ora expirării. Fiecare cadru trimis consumă o ofertă reală. Niciun răspuns nu este reunit cu altul.

1. Prima cerere pleacă imediat dacă încape. Și prima repetare poate pleca imediat dacă mai este loc și nicio copie identică nu așteaptă în client. Astfel o primă pierdere se poate reface repede.
2. Pentru fiecare slot păstrăm până la două repetări recente. Când sosește următoarea, cea mai veche dintre cele două pleacă dacă există loc și nicio copie identică în client. Altfel o reunim cu celelalte. Împreună cu scrierea în curs și coada clientului, cel mult opt cadre așteaptă transmiterea. La capacitate, o cerere distinctă sau un răspuns poate recupera un loc dintr-o pereche rezervată. Dacă nu există o pereche, oferta este refuzată.
3. După 2 s fără o repetare pe acel slot, eliberăm copiile păstrate. Când ambele temporizări expiră odată, fiecare slot are un tur înainte de a doua copie. Cei 2 s includ o marjă de 0,5 s peste ritmul de 1,5 s al telefoanelor. O copie poate aduce o stare mai recentă, a doua poate compensa pierderea primului răspuns.
4. Schimbarea pachetului pe același slot separă cererile. La deconectare aruncăm coada, rezervele și istoricul comparațiilor. Alte cereri pot veni numai de la terminale.

Acest buget limitează cadrele de transmis. Separat, releul păstrează o referință la ultimul pachet cifrat și informații de temporizare pentru fiecare slot activ. Egalitatea și ritmul repetărilor sunt observabile. Un interval de liniște poate urma și după oprirea voluntară ori după confirmare. Copiile acceptate se pot transmite în continuare. Costul în memorie, baterie și timp de procesor pe aparat rămâne necunoscut.

## Cost și timpi măsurați

Timpii sunt secunde simulate de la trimiterea comună la 0. În prima serie, A emite înainte de B, operatorul încearcă să preia numai B la 30 s, iar răspunsul întârzie 3,75 s înainte de a fi oferit releului. Scrierile sunt cadre complete, în ambele sensuri. Vârful include rezerva. Refuzurile de aici sunt oferte la capacitate, separat de copiile reunite.

| ms/fragment | Variantă | Vârf total / în client | Scrieri | Reunite | Refuzuri | Primire pe A / B | Preluare pe B | Final |
|---:|---|---:|---:|---:|---:|---|---:|---:|
| 60 | produs | 2 / 2 | 206 | 0 | 0 | 4,23 / 4,47 | 34,47 | 122,73 |
| 60 | prototip | 6 / 2 | 206 | 0 | 0 | 4,23 / 4,47 | 34,47 | 124,97 |
| 125 | produs | 8 / 8 | 196 | 0 | 11 | 4,75 / 6,25 | 37,75 | 123,25 |
| 125 | prototip | 8 / 5 | 188 | 9 | 0 | 4,75 / 5,25 | 34,5 | 125,75 |
| 375 | produs | 8 / 8 | 97 | 0 | 148 | 13,5 / 18 | — | 145,5 |
| 375 | prototip | 8 / 6 | 88 | 62 | 0 | 7,5 / 12 | 39 | 132 |

La 375 ms, dispeceratul primește A la 1,5 s și B la 3 s în ambele variante. În produs, ultima cerere B ajunge la 16,5 s. Următoarele 75 sunt refuzate. Se scriu 80/5 cereri A/B și 11/1 răspunsuri. Prototipul scrie 34/10 cereri și 34/10 răspunsuri. Preluarea ajunge la B la 9 s după acțiunea operatorului. Totalul scade de la 388 la 352 de fragmente. B încetează să repete după confirmare, astfel că numărul ofertelor diferă între variante.

Am repetat în ambele ordine la 374, 375 și 376 ms. În produs, prima cerere are simultan 8, 8 și 7 exemplare în coada plină. A doua persoană pierde preluarea în toate cele șase cazuri. În prototip o află la 44,892, 39 și 40,596 s. Când operatorul alege prima persoană la 375 ms, aceasta află la 132 s în produs și la 43,5 s în prototip.

**Flux rapid.** La 60 ms fără întârzierea suplimentară, ambele variante livrează primirea la 0,72/0,96 s și preluarea B la 30,96 s, cu 202 scrieri. Dacă operatorul preia la 2 s, prototipul întârzie confirmarea de la 3,96 la 6,96 s și crește costul de la 166 la 170 de scrieri. Când întârziem primul răspuns pentru fiecare cu încă 45 s, primirea veche sosită după preluare nu șterge preluarea.

### Congestie, pierderi și revenire

În tabel, 375 ms pe fragment, preluarea celei de-a doua persoane la 30 s. Fiecare triplet arată primirea pe primul și pe al doilea telefon, apoi preluarea pe al doilea. Am inversat și ordinea și telefonul selectat. Pierderile introduse sunt la destinație, după scriere. „Primele răspunsuri” înseamnă primul răspuns de primire pentru fiecare și primul cu preluarea, dacă ajunge până la destinație.

| Schimbare | Produs | Prototip | Final produs / prototip |
|---|---|---|---|
| Nouă exemplare ale primei cereri înaintea celeilalte | 132 / — / — | 9 / 12 / 43,5 | 145,5 / 132 |
| Fără întârziere suplimentară | 7,5 / 12 / — | 6 / 7,5 / 39 | 142,5 / 129 |
| Întârziere 12,5 s | 132 / — / — | 18 / 21 / 58,5 | 154,5 / 140 |
| Prima cerere pierdută pentru fiecare | 19,5 / — / — | 12 / 15 / 40,5 | 145,5 / 132 |
| Primele răspunsuri pierdute | 132 / — / — | 13,5 / 16,5 / 45 | 145,5 / 132 |
| Legătură căzută între 24,75 și 34,5 s | 13,5 / 18 / 52,5 | 7,5 / 12 / 46,5 | 145,5 / 130,5 |

În pauză rămân vizibile doar primirile. Se abandonează un fragment deja scris dintr-un cadru incomplet, iar câte șase oferte de la fiecare telefon nu au legătură. La revenire, verificăm înregistrarea pe noul GATT, ignorarea evenimentelor vechi de scriere și deconectare și coada goală. Confirmarea vine după o cerere nouă. Prototipul consumă 321 de fragmente, produsul 361, inclusiv fragmentul abandonat.

La 125 ms cu primele răspunsuri pierdute și A preluat, produsul livrează primirile la 6,75/8,25 s și preluarea la 40,25 s. Prototipul le livrează la 6,25/7,75 s și 38 s.

### Preluare aproape de expirare

Mai jos sunt cele trei contraexemple din [burst](../burst/README.md) reluate cu ambele ordini, apoi pierderi la destinație. Selecția indică poziția în ordinea de emitere. La 120 s, prototipul are ambele primiri și încă nicio confirmare de preluare în aceste probe. La 1.000 ms întârzierea este de 7,5 s, iar clientul prototipului ajunge efectiv la opt cadre.

| ms/fragment | Preluare la dispecerat | Primele răspunsuri pierdute | Preluare pe telefon, produs / prototip | Retur după acțiune, prototip | Final produs / prototip |
|---:|---|---|---|---:|---|
| 125 | prima la 119 | nu | 125,25 / 125 | 6 | 126,75 / 127,75 |
| 150 | prima la 119,9 | nu | 125,55 / 126,9 | 7 | 127,5 / 128,7 |
| 100 | a doua la 119,9 | nu | 125,5 / 126,35 | 6,45 | 125,5 / 127,15 |
| 60 | a doua la 119,9 | da | — / 125,45 | 5,55 | 122,97 / 125,45 |
| 375 | a doua la 119,9 | da | — / 138 | 18,1 | 145,5 / 141 |
| 1.000 | a doua la 119,9 | da | — / 168 | 48,1 | 184 / 176 |

## Unde lipsește preluarea

În toate cele patru cazuri A/B prototipul păstrează doar primirile pe ambele telefoane. Dispeceratul are preluarea înregistrată. Nu există o transmitere automată la `Desk.take()`. Pentru a afla schimbarea, o cerere trebuie să ajungă după acțiune, iar răspunsul să ajungă la telefon.

- **Regresie la 150 ms.** A este preluat la 119,9 s. Când legătura cade la 126 s, produsul a livrat la 125,55 s. În prototip s-ar fi livrat la 126,9 s cu legătura deschisă. Reconectarea la 135 s găsește telefoanele cu repetările oprite. Observația se încheie atunci.
- **Prea puține repetări la revenire.** La 60 ms, pauza durează de la 108,25 la 117 s. Ultimele două cereri B pleacă imediat, ultima ajunge la 118,98 s. Preluarea de la 119,9 s lipsește în ambele variante la finalul de la 122,97 s.
- **Preluare după ultima cerere.** La 60 ms, ultima cerere B ajunge la 121,46 s în prototip. Operatorul preia la 122 s. Nici produsul la 122,97 s, nici prototipul la 125,45 s nu livrează vestea.
- **Toate răspunsurile de preluare pierdute.** La 375 ms, B este preluat la 119,9 s. Prototipul pierde toate cele trei răspunsuri cu preluarea până la 141 s. Produsul nu mai aduce o cerere B după preluare și termină la 145,5 s.

## Ce verifică simularea

[Laboratorul](lab.cjs) folosește un singur ceas și aceleași terminale ca [proba de referință](../burst/burst.test.cjs). Două alerte fictive de la același reper pornesc la zero. Apelăm `Phone.outgoing()` la 1,5 s în ordinea indicată, până la confirmarea preluării sau la 120 s. Ultima repetare posibilă este la 118,5 s. Legătura grupată rămâne activă până la golire, în afara pauzelor indicate. După o pauză ofertele reîncep la următorul pas de 1,5 s. În probele cu revenire în fereastra activă, aceasta coincide cu pasul.

Pe traseul în ecou, coada T1 → T2 deservește cererile și răspunsurile. [Legătura Java](Link.java) execută câte patru scrieri pe cadru și întoarce imediat cele patru notificări de la T2. La egalitate tratăm schimbarea conexiunii, apoi operatorul, scrierea, expirarea rezervei, telefoanele și răspunsurile întârziate. Verificăm ordinea și conținutul cifrat după transport, destinația, slotul, identitatea fiecărui caz, acțiunea unică și starea ambelor telefoane după fiecare răspuns livrat. Cele două verificări izolate folosesc simboluri pentru pachete, fără transport.

Cu `FAIRNESS_JSON=1`, perechile sunt în ordinea A/B, în ms. `received` este primirea la stație, `takeAt` momentul planificat, `takenAt` acțiunea reușită, iar `returnMs` timpul de la acțiune la confirmare. `deadline.states` și `final` conțin [primire, preluare] pe telefon la 120 s și la `end`. Lipsa dovezii apare ca `null`. Pentru fiecare sens și slot verificăm `offers = merged + refused + queueFull + offline + cleared + writes`. `drops` însumează refuzurile celor două cozi, ofertele fără conexiune și cadrele aruncate la cădere. `lost` este inclus în scrierile încheiate. Răspunsurile încă întârziate la deconectare sunt numărate separat în `pause.before.delayed`. `fragments` include scrierile parțiale abandonate, fără înregistrarea GATT și notificările de retur.

**Limite.** Timpul pe fragment și întârzierile sunt impuse. Simulăm Android API 25, evenimentele GATT, traseul până la T1, întoarcerea spre terminale și operatorul. Nu am rulat serviciul Android, interfața sau echipamente fizice. Rămâne de verificat pe două telefoane și relee BLE dacă legătura rămâne deschisă după 120 s, cum variază ritmul copiilor și ce vede fiecare persoană după o reconectare reală. Nu deducem acoperire sau performanță în teren.

## Surse și contribuții

Baza locală este `bb1c137a8d0ab1f6c98a4e075e325e760084613b`, cu [burst](../burst/README.md) din `a1e2e74`. Am folosit [contractul de transport](../../../docs/TRANSPORT.md), [terminalele și criptarea](../../../web/mesh.js), [ritmul aplicației](../../../web/app.js), [Central](../../../android/src/Central.java), [CentralChannel](../../../android/src/CentralChannel.java), [BleRelayProtocol](../../../android/src/BleRelayProtocol.java), [Frame](../../../android/src/Frame.java), [Radio](../../../android/src/Radio.java), [RelayChoice](../../../android/src/RelayChoice.java) și [dublurile Android](../../../tests/RelayChoiceAndroid.cjs) din acest proiect.

Radu a stabilit cerințele. OpenAI Codex a conceput prototipul, a scris aici conexiunea simulată, scenariile, [testele](fairness.test.cjs) și ghidul și a rulat probele. Datele sunt fictive, generate local. Am folosit numai bibliotecile standard din Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception). Fără alte pachete, surse externe de cod sau seturi de date.
