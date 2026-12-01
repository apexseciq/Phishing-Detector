/*
  مرسل إيميلات مجاني للموقع عبر Google Apps Script (يرسل من Gmail مالتك).

  الكلمة السرية تنقرا من «إعدادات المشروع ← خصائص النص البرمجي» (Script properties):
    الخاصية: MAIL_APPS_SCRIPT_SECRET     القيمة: نفس الكلمة اللي بـ Render بمتغير MAIL_APPS_SCRIPT_SECRET (24 حرف أو أكثر)
  المسافات بأول الكلمة وآخرها تنتجاهل من الطرفين، لأن اللصق كثير ما يضيف مسافة أو سطر جديد.

  التشخيص: كل طلب من الموقع يظهر بصفحة «عمليات التنفيذ» (Executions) بالقائمة اليسرى، وإذا انرفض يكتب السبب بالضبط.
  الحد: حوالي 100 رسالة باليوم لحساب Gmail العادي (1500 لحساب Google Workspace).
*/

function getSecret_() {
  return String(PropertiesService.getScriptProperties().getProperty('MAIL_APPS_SCRIPT_SECRET') || '').trim();
}

function doPost(e) {
  try {
    const secret = getSecret_();
    if (secret.length < 16) {
      console.error('الخاصية MAIL_APPS_SCRIPT_SECRET غير موجودة أو أقصر من 16 حرف (طولها الحالي ' + secret.length + ')');
      return reply_({ ok: false, error: 'script secret not configured' });
    }
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const got = String(data.secret || '').trim();
    if (got !== secret) {
      console.error('unauthorized: الكلمة اللي وصلت من الموقع طولها ' + got.length + '، والمخزنة هنا طولها ' + secret.length + '. لازم تتطابق حرفاً بحرف.');
      return reply_({ ok: false, error: 'unauthorized' });
    }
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
    console.log('sent OK، المتبقي اليوم: ' + MailApp.getRemainingDailyQuota());
    return reply_({ ok: true, remaining: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    console.error('خطأ: ' + (err && err.message || err));
    return reply_({ ok: false, error: String(err && err.message || err).slice(0, 150) });
  }
}

// اختبار كامل من داخل المحرر: اختار selfTest واضغط «تنفيذ». يمر على نفس مسار الموقع ويرسل رسالة لحسابك،
// وبـ «سجل التنفيذ» تشوف النتيجة. إذا طلع ok:true ووصلتك الرسالة، السكربت سليم 100%.
function selfTest() {
  const secret = getSecret_();
  console.log('طول الكلمة السرية المخزنة: ' + secret.length);
  const me = Session.getEffectiveUser().getEmail();
  const out = doPost({ postData: { contents: JSON.stringify({ secret: secret, to: me, subject: 'تجربة Phishing Detector', text: 'السكربت يشتغل.', html: '<p>السكربت يشتغل.</p>', fromName: 'ApexSec' }) } });
  console.log(out.getContent());
}

// توليد كلمة سرية جديدة وخزنها تلقائياً بخصائص النص البرمجي. شغّلها مرة وحدة، وانسخ الكلمة من السجل لـ Render.
// تشغيلها مرة ثانية يبدل الكلمة، فلازم تحدّث Render من جديد.
function makeSecret() {
  const s = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 32);
  PropertiesService.getScriptProperties().setProperty('MAIL_APPS_SCRIPT_SECRET', s);
  console.log('الكلمة السرية الجديدة (انسخها لـ Render):');
  console.log(s);
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
