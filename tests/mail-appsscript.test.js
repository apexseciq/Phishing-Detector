'use strict';

/* الإرسال عبر Google Apps Script: الإعداد، الطلب، وقراءة الرد (الخدمة ترجع 200 حتى عند الفشل). */

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../server/config');
const { createMailer } = require('../server/mailer');

const URL_OK = 'https://script.google.com/macros/s/AKfycbx' + 'A'.repeat(40) + '/exec';
const SECRET = 's'.repeat(24);

function withFetch(impl, fn) {
    const original = global.fetch;
    global.fetch = impl;
    return Promise.resolve(fn()).finally(() => { global.fetch = original; });
}

test('الإعداد: رابط Web App صحيح + كلمة سر 16 حرف أو أكثر، وله الأولوية على غيره', () => {
    const c = loadConfig({ MAIL_APPS_SCRIPT_URL: URL_OK, MAIL_APPS_SCRIPT_SECRET: SECRET, BREVO_API_KEY: 'x', MAIL_FROM: 'a@b.com' }).mail;
    assert.equal(c.provider, 'appsscript');
    assert.equal(c.enabled, true);
    for (const bad of ['http://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec', 'https://evil.example/macros/s/abcdefghijklmnopqrstuvwxyz/exec', 'https://script.google.com/macros/s/short/exec', 'https://script.google.com/home']) {
        assert.equal(loadConfig({ MAIL_APPS_SCRIPT_URL: bad, MAIL_APPS_SCRIPT_SECRET: SECRET }).mail.enabled, false, bad);
    }
    assert.equal(loadConfig({ MAIL_APPS_SCRIPT_URL: URL_OK, MAIL_APPS_SCRIPT_SECRET: 'short' }).mail.enabled, false);
});

test('الإرسال: يرسل الطلب بالشكل الصحيح ويقبل ok:true', () => withFetch(async (url, opts) => {
    const body = JSON.parse(opts.body);
    assert.equal(url, URL_OK);
    assert.equal(opts.method, 'POST');
    assert.equal(body.secret, SECRET);
    assert.equal(body.to, 'user@example.com');
    assert.match(body.subject, /123456/);
    assert.match(body.html, /123456/);
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, remaining: 99 }) };
}, async () => {
    const mailer = createMailer(loadConfig({ MAIL_APPS_SCRIPT_URL: URL_OK, MAIL_APPS_SCRIPT_SECRET: SECRET }));
    await mailer.loginCode('user@example.com', '123456');
    assert.equal(mailer.status().lastError, '');
    assert.equal(mailer.status().provider, 'appsscript');
}));

test('الفشل: كلمة سر غلط أو رد غير JSON يطلع سبب واضح بدون ما يكشف كلمة السر', async () => {
    const mailer = createMailer(loadConfig({ MAIL_APPS_SCRIPT_URL: URL_OK, MAIL_APPS_SCRIPT_SECRET: SECRET }));
    await withFetch(async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ ok: false, error: 'unauthorized' }) }), async () => {
        await assert.rejects(mailer.loginCode('user@example.com', '111111'));
        assert.match(mailer.status().lastError, /unauthorized/);
    });
    await withFetch(async () => ({ ok: true, status: 200, text: async () => '<html>Sign in</html>' }), async () => {
        await assert.rejects(mailer.loginCode('user@example.com', '111111'));
        assert.match(mailer.status().lastError, /Web app/);
        assert.doesNotMatch(mailer.status().lastError, new RegExp(SECRET));
    });
    await withFetch(async () => { throw new Error('network'); }, async () => {
        await assert.rejects(mailer.loginCode('user@example.com', '111111'));
        assert.match(mailer.status().lastError, /تعذر الاتصال/);
    });
});
