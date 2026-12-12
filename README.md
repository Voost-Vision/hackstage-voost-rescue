# Voost Rescue Mesh

HACKSTAGE 2026 · Voost Vision · **Activ din 12 decembrie 2026**

**Responsabil de proiect** — Radu

Releu Bluetooth pentru alerte SOS la festival, în zone fără semnal mobil.

## [Rămân cu tine · cele două filme pentru juriu](film/multime/README.md)

Cum ceri ajutor fără să-ți lași prietenul singur? [Primul film](film/multime/README.md#voost-rescue-mesh) urmărește alerta prin mulțime și confirmarea până la telefon. [Al doilea](film/multime/README.md#voost-rescue-mesh-și-voost-x) arată și gestul Voost X. Fiecare durează 60 de secunde. Variantele extinse au 64,5 și 84 de secunde. După mărturia din 2025 urmează o situație fictivă în [decorul 3D estimativ al festivalului](festival/README.md). Drona apare doar în simularea cu Voost X. [Sursele și contribuțiile filmelor](film/multime/README.md#surse-și-contribuții) includ datele decorului, animația și muzica realizate cu OpenAI Codex, vocile și efectele ElevenLabs și licențele componentelor.

## Scenariu de demo

Un participant trimite o alertă de probă. Un telefon din apropiere o transmite prin Bluetooth către dispecerat. Participantul vede separat când a ajuns alerta și când a preluat-o un operator.

Folosim doar alerte fictive, fără legătură cu serviciile de urgență.

## Lucru în echipă

Voost Rescue Mesh și [Voost X](https://github.com/Voost-Vision/hackstage-voost-x) sunt singurele proiecte active. Fiecare responsabil își coordonează agenții și validează propria demonstrație.

[Reguli de lucru](AGENTS.md) · [Glosar](GLOSSARY.md) · [Prompt de lucru](docs/PROMPT.md) · [Decizii de produs](docs/adr/)

### Decizii de produs

- [Cum cer ajutor dacă telefonul meu nu are semnal?](docs/adr/0002-alerta-fara-semnal.md)
- [Când pot spune că un om mi-a preluat alerta?](docs/adr/0001-primire-si-preluare.md)

### Pașii propuși până la demo

1. Trimiteți o alertă fără legătură directă cu stația. Porniți releul și urmăriți confirmarea primirii pe telefonul participantului.
2. Opriți releul după primire. Operatorul preia cazul. La reconectare, același participant află ce s-a întâmplat.
3. Arătați și o încercare fără răspuns. Precizați ce a mers pe telefoane și ce a fost simulat.

## Evaluare și contribuții

[Metoda de măsurare și verificarea evaluatorului](bench/README.md). Exemplele verifică modul de calcul. Performanța produsului se raportează după o probă pe o versiune identificată.

Echipa a stabilit scenariul și deciziile de produs. OpenAI Codex a asistat la redactarea documentației și a generat evaluatorul și testele sale. Acestea folosesc biblioteca standard Python și exemple fictive create pentru exercițiu. Până la această etapă nu s-au folosit seturi externe de date pentru evaluare.
