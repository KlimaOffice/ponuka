1) Nainštaluj Node.js (LTS) z nodejs.org a Claude Code: npm install -g @anthropic-ai/claude-code
2) Rozbaľ tento zip, napr. do C:\TMS
3) Získaj Electron zdroje z nainštalovanej appky:
   - najdi app.asar: C:\Users\<ty>\AppData\Local\Programs\<názov appky>\resources\app.asar
   - v priečinku TMS spusti: npx @electron/asar extract "<cesta>\app.asar" electron
   (v electron\ bude main.js, package.json, html a js súbory)
4) cd C:\TMS ; claude
5) Prvá správa pre Claude: "Prečítaj CLAUDE.md. Poskladaj projekt: html a tms-* súbory v hlavnom priečinku sú najnovšie, electron\ je starší obal. Zosúlaď ich, nastav build (electron-packager + NSIS inštalátor), spusti testy a zbuduj inštalátor."
