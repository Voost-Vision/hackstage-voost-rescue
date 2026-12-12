# Pupitru de semnal

Propunere de dispecerat pentru Voost Rescue Mesh. Exercițiu offline, cu două telefoane simulate în aceeași pagină. Deschide [pupitrul](index.html) direct din fișiere sau alege-l din [galerie](../index.html).

## Demonstrație de un minut

1. Observă cele două alerte de la Podul de Ecou, reper inventat. Ambele telefoane afișează „Primire confirmată”.
2. Apasă **Întrerupe**, apoi selectează **Alerta B**. Se schimbă canalul activ. Ambele cazuri așteaptă încă un operator.
3. Apasă **Preiau alerta B**. Dispeceratul arată că B a fost preluată. Cele două telefoane afișează în continuare doar primirea.
4. Apasă **Reconectează**. Doar telefonul B trece la „Preluare confirmată”. Rămân două cazuri.
5. În **Istoric**, urmărește separat preluarea și confirmarea ei. Apasă **Retransmite alertele** pentru a verifica încă o dată cum sunt tratate copiile. Închide istoricul cu butonul din dreapta sus sau cu Escape.
6. Apasă **Resetează** și repetă pentru A. Poți folosi Tab pentru deplasare și Enter sau Spațiu pentru activare.

## Ce arată proba

Fiecare canal identifică o singură alertă. Același reper poate apărea în ambele. Preluarea cere o acțiune explicită pe canalul selectat. Dacă releul e întrerupt, confirmarea ajunge la telefonul corespunzător abia la reconectare. Preluarea nu indică sosirea unei echipe.

Cele două alerte sunt deja primite la deschidere. Starea rămâne doar în memoria paginii și se pierde la reîncărcare. Ora din istoric avansează cu o secundă fictivă pe eveniment. Curbele colorate sunt ilustrații ale canalelor. Toate transmisiile și telefoanele sunt simulate. Nu se măsoară latența, puterea semnalului sau acoperirea Bluetooth.

## Verificare și contribuții

[Proba automată](proba.cjs) verifică ambele alegeri, reconectări și copii repetate, resetarea în așteptarea confirmării și preluarea de la tastatură. Instrucțiunile de rulare sunt în [ghidul galeriei](../README.md).

OpenAI Codex (Astra 6.3) a creat interfața, desenele SVG și Canvas, logica simulării, datele fictive, textele, testul și documentația aici, pornind de la scenariul echipei și cele două decizii din proiect. Pagina folosește doar HTML, CSS, JavaScript și fonturi disponibile pe calculator. Proba folosește Node.js 26.14.0, Playwright Core 1.65.2 din proiectul Microsoft Playwright (Apache-2.0) și Google Chrome 158.0.8127.107 instalat local. Aceste instrumente rămân separate de aplicație.
