const fs = require('fs'), path = require('path');
const { gpuLaunch } = require('/home/damon/platform/admin/test-lib/gl-profile.js');
const env = fs.readFileSync('/home/damon/.env', 'utf8'), v = (k) => (new RegExp('^' + k + "='?([^'\\n]*)'?", 'm').exec(env) || [])[1];
const PUB = '/home/damon/platform/modules/mod-settings/public';
(async () => {
  const br = await gpuLaunch({ headless: true }), ctx = await br.newContext({ viewport: { width: 1600, height: 950 } });
  await ctx.request.post('https://gamoid.io/_gate/login', { data: { pass: v('GATE_CODE_GAMOID') } });
  await ctx.route(/\/_m\/settings\/(styles\.css|index\.html|app\.js)/, (r) => { const f = path.join(PUB, /(styles\.css|index\.html|app\.js)/.exec(r.request().url())[1]); return r.fulfill({ status: 200, contentType: /css$/.test(f) ? 'text/css' : /js$/.test(f) ? 'application/javascript' : 'text/html', body: fs.readFileSync(f) }); });
  const p = await ctx.newPage(); p.on('request', (q) => { if (/settings/.test(q.url())) console.log('REQ', q.url().slice(0, 140)); });
  await p.goto('https://gamoid.io/'); await p.waitForFunction(() => window.platform && platform.ui && platform.ui.botFetch);
  await p.evaluate(([e, pw]) => platform.ui.botFetch('/api/auth/client-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: pw }) }), [v('BLOCKHEAD_LOGIN_EMAIL'), v('BLOCKHEAD_LOGIN_PASS')]);
  await ctx.route('**/*', (r) => r.request().method() === 'GET' ? r.fallback() : r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await p.goto('https://gamoid.io/settings'); await p.waitForSelector('.stg-nav-item');
  await p.click('.stg-nav-item[data-section="privacy"]'); await p.click('#tfaToggle'); await p.click('#tfa-email'); await p.click('#sendEmailCodeBtn'); await p.waitForSelector('#emailVerifyBtn', { state: 'visible' });
  console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#tfa-totp, #tfa-email, .stg-tfa-acts, .stg-tfa-acts > *')].map((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.id || e.className, Math.round(r.left), Math.round(r.top), Math.round(r.width), c.display, c.marginLeft, c.marginTop, c.flex, c.width, c.transform]; }))));
  await br.close();
})();
