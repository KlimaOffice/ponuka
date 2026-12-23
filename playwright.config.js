// moduly*.spec.js bezia priamo nad zdrojmi; app.spec.js testuje zostavenu appku, preto pred nim: node build.js.
// retries: testovaci Chromium pri strankach file:// asi v 0,3 % prechodov precita z localStorage starsiu hodnotu (http 0 z 2 274, Electron 0 z 2 155). Zopakovany test sa vypise ako "flaky".
module.exports = { testDir: 'tests', workers: 1, timeout: 90000, retries: 1, reporter: 'list' };
