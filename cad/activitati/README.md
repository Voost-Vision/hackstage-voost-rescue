# Atracții pe hărțile din 2026

[Contururile](contururi.csv) descriu 22 de repere pe fiecare hartă. Cheia este perechea `editie,id`. Același `id` leagă desenele corespondente. În legenda NIBIRU, E indică Hype Play, F parcul de distracții, iar Q patinoarul **cu role**.

| Ediție și sursă oficială | Pixeli nativi | SHA-256 al imaginii consultate |
| --- | --- | --- |
| [nbmap · NIBIRU 2026 v2](https://nibiru.net/harta/harta-oficiala-2026-v2.webp) | 3840 × 2016 | `5f1f619de149cdba6c8ab66f31fe04abe3b1611696e8a0f34c6c469341ca9906` |
| [bpmap · Beach, Please! 2026](https://beachpleaseapp.b-cdn.net/site/camping/festival-map-2026.webp) | 1600 × 1304 | `c0bfe3e15540ec0bdcb39f64c27ad7671b2e0dd5168bad28c1762a6165a4f11a` |

Originea este colțul stâng de sus. `u,v` dau centrul în pixeli spre dreapta și în jos. Lățimea și adâncimea sunt laturile întregi ale dreptunghiului orientat. Unghiul lățimii crește în sens orar de la +u spre +v. La cercurile fără axă distinctă am folosit 0°.

- `parc-carusel` include leagănele extinse. Discul central are aproximativ 64 px pe nbmap și 26 px pe bpmap.
- La tiroliene lățimea unește centrele terminalelor în linie dreaptă, iar adâncimea indică diametrul simbolului de capăt. Pe nbmap am estimat capătul sudic al traseului vestic sub marcajul T.
- Canalele și capetele lor apar separat. Sigla Hype Play și marcajul F acoperă parțial desenul. Gabaritele se pot suprapune și nu dau dimensiuni fizice sau distanțe de siguranță.

## Corespondențe posibile cu `cad/rides/` la `cad/atlas-2026` (`5fe84e7`)

| Reper | Grupuri CAD |
| --- | --- |
| `parc-pista`, `parc-carusel` | `rides-pista` și `rides-masinute`, respectiv `rides-carusel` și `rides-leagane` |
| `hp-cupa` cu `hp-canal-cupa`, `hp-platforma`, `hp-gonflabil` | `rides-cupa`, `rides-platforma`, `rides-gonflabile` |
| `hp-dubla`, `hp-piste`, `hp-rampe` | Ansamblul `rides-rampe` și `rides-piste`. Repartizarea pe culoare rămâne incertă. |
| `hp-cupola`, `hp-incinta-1` și `hp-incinta-2` | Forma sugerează `rides-cupola` și perechea `rides-rodeo`. Funcțiile VR și rodeo nu apar în legendă. |

`parc-disc` ar putea reprezenta `rides-pendul` și `rides-banci`. Poziția relativă față de carusel diferă în model. Am păstrat denumiri descriptive pentru instalațiile neidentificate.

OpenAI Codex (GPT-6.3 Astra) a estimat și verificat vizual dreptunghiurile prin suprapunere, folosind local Python 3.12.3 (PSF-2.0) și Pillow 10.2.0 (HPND). Drepturile asupra hărților rămân la titulari. Imaginile nu sunt redistribuite.
