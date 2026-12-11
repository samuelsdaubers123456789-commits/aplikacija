# Matemātika 360 — aplikācija

Lejupielādējama aplikācija portālam [matematika360.com](https://matematika360.com) — **Windows** (`Matematika360-Setup.exe`) un **Android** (`Matematika360.apk`).

- Aplikācija atver portālu savā logā. Tajā var pieslēgties **tikai ar moderatora kontu** — citiem kontiem lapa rāda aizliegumu.
- Krātuvē ir tikai aplikācijas apvalks: nav paroļu, atslēgu vai lietotāju datu.
- Katru reizi, kad `main` zarā tiek iesūtītas izmaiņas, GitHub Actions automātiski uzbūvē abas versijas un publicē tās sadaļā **Releases**.

Jaunākās versijas:
- Windows: `releases/latest/download/Matematika360-Setup.exe`
- Android: `releases/latest/download/Matematika360.apk`

Lokāli: `npm install`, tad `npm start` (Windows logs) vai `npm run dist:win` (instalētājs mapē `dist/`).
