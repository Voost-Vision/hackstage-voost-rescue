# Exercițiu · Simulare · Verificarea livrării din 12 decembrie 2026

Versiunea galeriei din ambele arhive este `6d732187a8f5dcd263fc3021825c6f8a57011106`. Cele patru integrări Git păstrează commiturile originale ale autorilor.

| Ramura locală | Vârful verificat și integrat |
| --- | --- |
| creative/sos-panorama | `d4e1fec3c641d1e618029c4f979dfd143be60046` |
| creative/sos-detaliu | `5fd79a8317b066c11058624ab86cab6a55688fac` |
| creative/sos-simultan | `b9b2a956e08a2d31ea2ef2d6da6110b033a06481` |

| Fișier | Octeți | SHA-256 |
| --- | ---: | --- |
| [Voost-SOS-mic.zip](Voost-SOS-mic.zip) | 554525 | `02fee274ee504a39e06f2273cc53e1ba1e0f0abc377ecf1982299f12f989def4` |
| [Voost-SOS.zip](Voost-SOS.zip) | 4408147 | `f953eb1543c8b6764fbdaf76ebf167051a9a1d2102e42133f2e43ea0c156b470` |

Am verificat integritatea arhivelor și am comparat fiecare fișier extras cu conținutul arhivei. Toate fișierele comune în afară de PNG-uri sunt identice octet cu octet. Versiunea mică include doar cele trei capturi din galerie, redimensionate la împachetare. Toate cele șase capturi originale sunt în versiunea completă.

Am rulat [proba comună](verifica.mjs) pe galerie, apoi pe fiecare arhivă extrasă separat, pornind din pagina de la rădăcina dosarului Voost-SOS. În Chrome pe Linux, cu rețeaua oprită, am verificat galeria la șapte lățimi între 320 și 1440 de pixeli, schimbarea încadrării, săgețile, Esc și deschiderea celor trei simulări. Paginile nu au inițiat cereri externe.

În fiecare copie, cele șase runde de la 1440 × 900 au dat [rezultatele așteptate](README.md#verificări-și-limite). Cât releul a fost oprit, A și B au rămas la primire. După reconectare, numai telefonul ales a primit preluarea. Dispeceratul a păstrat două cazuri, unul preluat. Raportarea simulată a schimbat ultima poziție fără să schimbe reperul inițial.

Au trecut și probele de logică și de interfață ale celor trei autori pe versiunile de mai sus. În Panoramă am verificat separat punctul inițial fictiv al lui A și zona lui B, fără coordonate. Toate acestea sunt probe locale, fără MacBook fizic, GPS, Bluetooth sau trafic între dispozitive.
