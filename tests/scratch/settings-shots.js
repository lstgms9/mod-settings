// settings-shots.js — close-ups of every Settings tab (Account, Privacy + its 2FA method chooser, Backups), PC + 390, on gamoid.io as
// Blockhead with every write blocked in this browser (the 2FA switch only opens the chooser; nothing is sent). Also lists each tab's
// left edges, text sizes and inline font-sizes, for the alignment pass (Damon 12-14: "it's all over the place").
//   [LOCAL=1: this tree's styles.css / index.html / app.js] node settings-shots.js <tag: before|after>   -> /home/damon/platform/test-results/settings-<tag>/
'use strict';
const fs = require('fs'), path = require('path');
const { gpuLaunch } = require('/home/damon/platform/admin/test-lib/gl-profile.js');
const TAG = process.argv[2] || 'now', OUT = '/home/damon/platform/test-results/settings-' + TAG;
const env = fs.readFileSync('/home/damon/.env', 'utf8'), v = (k) => (new RegExp('^' + k + "='?([^'\\n]*)'?", 'm').exec(env) || [])[1];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const br = await gpuLaunch({ headless: true }); const report = [];
  for (const [name, vp] of [['pc', { viewport: { width: 1600, height: 950 } }], ['390', { viewport: { width: 390, height: 1500 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }]]) {
    const ctx = await br.newContext(vp);
    await ctx.request.post('https://gamoid.io/_gate/login', { data: { pass: v('GATE_CODE_GAMOID') } });
    if (process.env.LOCAL) await ctx.route(/\/_m\/settings\/(styles\.css|index\.html|app\.js)/, (r) => { const f = path.join(__dirname, '..', '..', 'public', /(styles\.css|index\.html|app\.js)/.exec(r.request().url())[1]); return r.fulfill({ status: 200, contentType: /css$/.test(f) ? 'text/css' : /js$/.test(f) ? 'application/javascript' : 'text/html', body: fs.readFileSync(f) }); });   // this tree's files
    const p = await ctx.newPage();
    await p.goto('https://gamoid.io/'); await p.waitForFunction(() => window.platform && platform.ui && platform.ui.botFetch, null, { timeout: 30000 });
    await p.evaluate(([e, pw]) => platform.ui.botFetch('/api/auth/client-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: pw }) }), [v('BLOCKHEAD_LOGIN_EMAIL'), v('BLOCKHEAD_LOGIN_PASS')]);
    await ctx.route('**/*', (r) => r.request().method() === 'GET' ? r.fallback() : r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));   // no writes after sign-in
    await p.goto('https://gamoid.io/settings', { waitUntil: 'load' });
    await p.waitForSelector('.stg-nav-item', { timeout: 30000 });
    for (const sec of ['account', 'privacy', 'backups']) {
      await p.evaluate((s) => { const n = document.querySelector('.stg-nav-item[data-section="' + s + '"]'); n && n.click(); }, sec);
      await p.waitForFunction((s) => { const el = document.querySelector('#sec-' + s); return el && el.classList.contains('active') && el.getBoundingClientRect().height > 50; }, sec === 'account' ? 'danger' : sec, { timeout: 15000 });
      await p.evaluate(() => document.fonts.ready);
      const shots = [[sec, null]];
      if (sec === 'privacy') shots.push(['privacy-2fa', async () => { await p.click('#tfaToggle'); await p.waitForSelector('#tfaPanel.visible', { timeout: 5000 }); }]);
      if (sec === 'privacy') shots.push(['privacy-2fa-email', async () => { await p.click('#tfa-email'); await p.click('#sendEmailCodeBtn'); await p.waitForSelector('#emailVerifyBtn', { state: 'visible', timeout: 5000 }); }]);   // the send is blocked here: no mail
      for (const [nm, act] of shots) {
        if (act) await act();
        await p.screenshot({ path: path.join(OUT, name + '-' + nm + '.png'), fullPage: true });
        if (/^privacy-2fa/.test(nm)) { const b = await p.$('#tfaPanel'); if (b) await b.screenshot({ path: path.join(OUT, name + '-' + nm + '-closeup.png') }); }
      }
      report.push(name + ' ' + sec + ': ' + JSON.stringify(await p.evaluate(() => {
        const root = document.querySelector('#settings-app') || document.body, out = { inlineFs: [], left: {}, sizes: {} };
        root.querySelectorAll('*').forEach((el) => {
          const r = el.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') return;
          if (el.style && el.style.fontSize) out.inlineFs.push((el.className || el.tagName) + '=' + el.style.fontSize);
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) return;
          const fs = getComputedStyle(el).fontSize, k = String(el.className || el.tagName).split(' ')[0];
          (out.sizes[k] = out.sizes[k] || new Set()).add(fs); out.left[Math.round(r.left)] = (out.left[Math.round(r.left)] || 0) + 1;
        });
        Object.keys(out.sizes).forEach((k) => out.sizes[k] = [...out.sizes[k]].join('/'));
        return out;
      })));
    }
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'report.txt'), report.join('\n') + '\n'); console.log(report.join('\n').slice(0, 6000)); console.log(OUT); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
