/*
  مرسل إيميلات مجاني للموقع عبر Google Apps Script (يرسل من Gmail مالتك).
  انسخ هذا الكود كله إلى script.google.com ← مشروع جديد ← الرمز.gs، وبدّل SECRET بكلمة سرية طويلة.
  الشرح الكامل بـ README، القسم 5.5.

  الحد: حوالي 100 رسالة باليوم لحساب Gmail العادي (1500 لحساب Google Workspace).
*/

const SECRET = 'اكتب-هنا-كلمة-سرية-طويلة-24-حرف-او-اكثر';

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!SECRET || SECRET.length < 16 || data.secret !== SECRET) return reply_({ ok: false, error: 'unauthorized' });
    const to = String(data.to || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return reply_({ ok: false, error: 'bad recipient' });
    if (MailApp.getRemainingDailyQuota() < 1) return reply_({ ok: false, error: 'daily quota reached' });
    MailApp.sendEmail({
      to: to,
      subject: String(data.subject || '').slice(0, 200),
      body: String(data.text || '').slice(0, 20000),
      htmlBody: String(data.html || '').slice(0, 50000),
      name: String(data.fromName || 'Phishing Detector').slice(0, 60)
    });
    return reply_({ ok: true, remaining: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    return reply_({ ok: false, error: String(err && err.message || err).slice(0, 150) });
  }
}

// للتجربة من داخل المحرر: اختار testSend واضغط «تنفيذ». يرسل رسالة لنفس حسابك.
function testSend() {
  MailApp.sendEmail(Session.getActiveUser().getEmail(), 'تجربة Phishing Detector', 'إذا وصلتك هاي الرسالة، السكربت يشتغل.');
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
