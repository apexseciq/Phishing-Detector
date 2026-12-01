/*
  «راحة العين»: زر يوقف كل الحركات بالموقع أو يرجعها.

  - اختيار المستخدم ينحفظ بالمتصفح (pd_calm = 1 أو 0).
  - إذا ما اختار بعد: نتبع إعداد «تقليل الحركة» بجهازه.
  - الحالة تنكتب كـ class على <html> (calm)، وكل ملفات التصميم والخلفية المتحركة تقرا منها.
  يُحمّل بـ <head> حتى الصفحة ما تتحرك لحظة وبعدين توكف.
*/
(function () {
    'use strict';

    const root = document.documentElement;
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    function stored() {
        try { return localStorage.getItem('pd_calm'); } catch { return null; }
    }

    function isCalm() {
        const s = stored();
        if (s === '1') return true;
        if (s === '0') return false;
        return Boolean(mq && mq.matches);
    }

    function apply() {
        const calm = isCalm();
        root.classList.add('motion-ready');
        root.classList.toggle('calm', calm);
        document.querySelectorAll('[data-calm-toggle]').forEach(btn => {
            btn.setAttribute('aria-pressed', String(calm));
            btn.classList.toggle('on', calm);
            const icon = btn.querySelector('i');
            if (icon) icon.className = calm ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
        });
        window.dispatchEvent(new CustomEvent('pd:motion', { detail: { calm } }));
    }

    apply();
    if (mq && mq.addEventListener) mq.addEventListener('change', apply);

    document.addEventListener('DOMContentLoaded', () => {
        apply();
        document.addEventListener('click', event => {
            const btn = event.target.closest('[data-calm-toggle]');
            if (!btn) return;
            const next = !root.classList.contains('calm');
            try { localStorage.setItem('pd_calm', next ? '1' : '0'); } catch { /* اختياري */ }
            apply();
        });
    });

    window.PDMotion = { isCalm: () => root.classList.contains('calm') };
})();
