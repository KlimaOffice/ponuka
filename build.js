// Build: node build.js  ->  dist/TMS-Setup-<verzia>.exe
// Web subory sa beru z hlavneho priecinka, Electron obal z electron/. Verzia: electron/package.json.
const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');
const appDir = path.join(dist, 'app');
const { version } = require('./electron/package.json');
const electronVersion = require('electron/package.json').version;
const makensis = 'C:\\Program Files (x86)\\NSIS\\makensis.exe';

(async () => {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(appDir, { recursive: true });

  for (const f of fs.readdirSync(root)) if (/\.html$|^tms-.*\.(js|css)$|^ikona-192\.png$|^tms\.webmanifest$/.test(f)) fs.copyFileSync(path.join(root, f), path.join(appDir, f));
  for (const f of ['main.js', 'preload.js', 'package.json', 'icon.png', 'leaflet'])
    fs.cpSync(path.join(root, 'electron', f), path.join(appDir, f), { recursive: true });
  execSync('npm install --omit=dev --no-audit --no-fund', { cwd: appDir, stdio: 'inherit' });

  const { default: pngToIco } = await import('png-to-ico');
  const ico = path.join(dist, 'icon.ico');
  fs.writeFileSync(ico, await pngToIco(path.join(root, 'electron', 'icon.png')));

  const { packager } = await import('@electron/packager');
  const [out] = await packager({
    dir: appDir, out: dist, name: 'Klima Office', platform: 'win32', arch: 'x64',
    electronVersion, asar: true, icon: ico, overwrite: true,
    win32metadata: { CompanyName: 'Klima Office' }
  });

  execFileSync(makensis, ['/INPUTCHARSET', 'UTF8', '/V2', '/DVERSION=' + version, '/DSRC=' + out, '/DICON=' + ico,
    '/DOUTFILE=' + path.join(dist, `TMS-Setup-${version}.exe`), path.join(root, 'installer.nsi')], { stdio: 'inherit' });
  console.log(`Hotovo: dist\\TMS-Setup-${version}.exe`);
})().catch(e => { console.error(e); process.exit(1); });
