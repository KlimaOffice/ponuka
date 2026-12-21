// moduly*.spec.js bezia priamo nad zdrojmi; app.spec.js testuje zostavenu appku, preto pred nim: node build.js.
module.exports = { testDir: 'tests', workers: 1, timeout: 90000, reporter: 'list' };
