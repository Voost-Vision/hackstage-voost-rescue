# Probă locală cu una, două și trei tablete simulate

Este nevoie de Node.js cu Web Crypto global și de JDK 17 prin `JAVA_HOME` sau `PATH`. Rulați comanda din rădăcina proiectului.

```sh
node --test chain/tests/protocol/chain.test.cjs
```

Pe mașina de dezvoltare, în lipsa lui `JAVA_HOME`, proba caută mai întâi JDK-ul local din `~/.local/opt/jdk-17.0.21+9`. Compilarea se face într-un director temporar lângă probă, șters la final. Fiecare scenariu pornește cu terminale, coduri și conexiuni noi. Repetați comanda pentru o nouă rulare. Se așteaptă 15 teste trecute, fără instalare de pachete, SDK Android, rețea sau echipamente.

## Ce urmărește proba

La fiecare lungime, două telefoane trimit alerte fictive distincte de la același reper, Scena Licurici, cu același motiv. Se verifică ambele configurații de intrare în prima tabletă T1. În prima, A, B și dispeceratul au clienți separați pe porturile 0, 1 și 2. În a doua, un singur client cu rol grupat transportă toate cele trei porturi.

1. Dispeceratul primește exact două cazuri. Ambele telefoane află despre primire numai după întoarcerea răspunsurilor.
2. Se deconectează legătura spre T2 sau T3. Pentru o singură tabletă se întrerupe intrarea în T1. Operatorul preia doar A într-o rulare și doar B în alta. În pauză, cererile repetate și o copie a unui răspuns se opresc la legătura întreruptă. Ambele telefoane păstrează doar primirea.
3. La reconectare, aceleași alerte ajung din nou la dispecerat. Rămân două cazuri. Numai telefonul ales află despre preluare. Se verifică inclusiv o confirmare trimisă intenționat pe slotul celuilalt telefon, o copie a preluării și o primire întârziată.
4. O probă separată la fiecare lungime, cu terminale separate, schimbă un caracter Base64 înainte de transport, pe rând în cerere și în răspuns. Terminalele resping pachetele modificate. În alte două transferuri se omite a doua notificare din patru la T2 sau, dacă lipsește T2, la T1. Nu se livrează niciun cadru incomplet.
5. A rămâne fără confirmare validă, iar răspunsul către B este reținut complet. Ceasul avansează la expirarea celor 120 s simulate. Ambele cazuri există la dispecerat, ambele telefoane au primirea neconfirmată. B reia aceeași cerere și primește confirmarea. A acceptă ulterior răspunsul valid întârziat. Niciun caz nu a fost preluat în această probă.

## Cum se citesc traseele

În [proba Java](ChainProbe.java), fiecare tabletă are propriul `BleRelayProtocol`. Între două tablete consecutive se înregistrează un `CentralChannel(Frame.COMBINED)` la serverul următor. Fiecare scriere completă păstrează portul sursă din `sendingPort`. Doar ultima tabletă alege destinația prin `frame.destination(port)`. La întoarcere, serverele trimit mai departe pe portul dat de `receivingPort()`. Se verifică slotul și cei 64 de octeți ai pachetului după fiecare reasamblare.

O traversare înseamnă patru fragmente pentru un cadru complet. `W2` înseamnă scriere spre T2, iar `N2` notificări dinspre T2. `X2` marchează oprirea la legătura deconectată spre T2 și `M2` un cadru incomplet la întoarcerea din T2. [Testul Node.js](chain.test.cjs) verifică ordinea fiecărui traseu și numără traversările efective. Cererea și răspunsul sunt două cadre distincte, fiecare trece prin întregul lanț.

| Tablete | Segmente distincte între tablete | Traseu complet pentru un cadru | Traversări pentru cerere și răspuns | Dintre ele, între tablete |
|---|---|---|---:|---:|
| 1 | 0 | `W1N1` | 4 | 0 |
| 2 | 1 | `W1W2N2N1` | 8 | 4 |
| 3 | 2 | `W1W2W3N3N2N1` | 12 | 8 |

## Limite, surse și contribuții

Se execută [CentralChannel](../../../android/src/CentralChannel.java), [BleRelayProtocol](../../../android/src/BleRelayProtocol.java), [Frame](../../../android/src/Frame.java) și [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) din proiect, inclusiv criptarea și verificarea mesajelor. Versiunea de bază verificată este `19cda99d7df4bcaf97d0faa734271c9017cb35ce`. Se compilează sursele din copia de lucru la fiecare rulare.

Conectarea tabletelor, evenimentele GATT, acțiunea operatorului, pierderile și ceasul sunt simulate. Transferurile se succed sincron în memorie. Proba citește stările terminalelor și ale dispeceratului. Nu pornește gazda APK sau interfața web, nu verifică funcționarea simultană a rolurilor pe Android și nu măsoară latența, distanța sau fiabilitatea radio.

OpenAI Codex a scris în acest proiect proba Java, scenariile Node.js, datele fictive și acest document. S-au folosit [contractul proiectului](../../../docs/TRANSPORT.md), componentele de mai sus și bibliotecile standard. Instrumentele locale verificate sunt Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception) și Node.js 26.14.0 (MIT și licențele componentelor incluse). Nu s-au importat cod, biblioteci sau date din alte surse.
