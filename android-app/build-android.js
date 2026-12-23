// Android aplikácia: node build-android.js [debug|release|www]  ->  E:\TMS\dist\TMS-android.apk (debug) a TMS-android-release.apk
// Skopíruje web do www, vloží tms-native.js, zosynchronizuje Capacitor a spustí Gradle. Pred prvým spustením: npm install (v tomto priečinku).
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), www = process.env.TMS_WWW || path.join(__dirname, 'www'), what = process.argv[2] || 'all';
const env = Object.assign({}, process.env, { JAVA_HOME: process.env.TMS_JDK || 'E:\\Android\\jdk', ANDROID_HOME: process.env.TMS_SDK || 'E:\\Android\\sdk', GRADLE_USER_HOME: process.env.TMS_GRADLE || 'E:\\Android\\gradle' });
const run = (cmd, cwd) => execSync(cmd, { cwd: cwd || __dirname, env, stdio: 'inherit' });

// 1. web -> www; index.html (stránka ponuky pre zákazníka) do appky nepatrí, nahradí ho presmerovanie na hub
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
for (const f of fs.readdirSync(root).filter(f => /\.html$|^tms-.*\.(js|css)$|^ikona-.*\.png$|^tms\.webmanifest$/.test(f) && f !== 'index.html')) {
  if (!f.endsWith('.html')) { fs.copyFileSync(path.join(root, f), path.join(www, f)); continue; }
  const s = fs.readFileSync(path.join(root, f), 'utf8'), a = '<script src="tms-config.js"></script>';
  if (s.split(a).length !== 2) throw new Error(f + ': chýba miesto pre tms-native.js');
  fs.writeFileSync(path.join(www, f), s.replace(a, () => '<script src="tms-native.js"></script>' + a));
}
fs.copyFileSync(path.join(__dirname, 'tms-native.js'), path.join(www, 'tms-native.js'));
fs.writeFileSync(path.join(www, 'index.html'), '<!doctype html><meta charset="utf-8"><title>TMS</title><body style="background:#0b0c10"><script>location.replace("hub.html")</script>');
if (what === 'www') process.exit(0);

// 2. zostavenie
run('npx cap sync android');
const variants = what === 'all' ? ['debug', 'release'] : [what], and = path.join(__dirname, 'android'), out = path.join(root, '..', 'dist');
run('.\\gradlew.bat --console=plain ' + variants.map(v => 'assemble' + v[0].toUpperCase() + v.slice(1)).join(' '), and);
fs.mkdirSync(out, { recursive: true });
for (const v of variants) {
  const dir = path.join(and, 'app', 'build', 'outputs', 'apk', v), apk = fs.readdirSync(dir).find(f => f.endsWith('.apk'));
  if (/unsigned/.test(apk)) { console.log('Release APK nie je podpísaný, chýba kľúč (pozri PRACA.md).'); continue; }
  const to = path.join(out, v === 'debug' ? 'TMS-android.apk' : 'TMS-android-release.apk'); fs.copyFileSync(path.join(dir, apk), to);
  console.log('Hotovo: ' + to + ' (' + Math.round(fs.statSync(to).size / 1048576 * 10) / 10 + ' MB)');
}
