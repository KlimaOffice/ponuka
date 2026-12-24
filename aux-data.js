// Z aux-models.json vytvorí tms-aux-data.js (stránka otvorená zo súboru JSON načítať nevie). Po každej zmene údajov: node aux-data.js
const fs = require('fs'), path = require('path');
fs.writeFileSync(path.join(__dirname, 'tms-aux-data.js'), '/* Vytvorené z aux-models.json (node aux-data.js), needitovať. */\nwindow.AUX_MODELS=' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, 'aux-models.json'), 'utf8'))) + ';\n');
