import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('style.css', 'utf8');
const script = fs.readFileSync('script.js', 'utf8');
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g), ...css.matchAll(/url\("?([^"\)]+)"?\)/g)]
  .map(m => m[1]).filter(x => !/^(https?:|data:|#)/.test(x)).map(x => x.split('#')[0]);
for (const ref of refs) assert.ok(fs.existsSync(ref), 'Missing local asset: ' + ref);
const context = { window: {} };
vm.runInNewContext(fs.readFileSync('content.js', 'utf8'), context);
const c = context.window.INVITE;
assert.equal(c.couple.groom, 'Mayur');
assert.equal(c.couple.bride, 'Bhumika');
assert.equal(new Date(c.countdown.to).toISOString(), '2026-12-11T04:30:00.000Z');
assert.ok(!html.includes('id="rsvp"') && !script.includes('rsvp();'), 'RSVP must be removed');
console.log(`PASS: ${refs.length} local asset references, names, IST countdown and RSVP removal.`);
