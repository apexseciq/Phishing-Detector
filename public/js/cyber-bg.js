/*
  خلفية «الشبكة المحمية» المتحركة (زينة فقط، ما تأثر على أي وظيفة).

  نقاط شبكة تتحرك ببطء وبينها خطوط اتصال، وحزم بيانات مضيئة تمشي على الخطوط.
  كل كم ثانية نقطة «تنصاب» (حمرة وتنبض)، وبعدها تطلع منها حلقة درع فيروزية وترجع آمنة:
  تهديد انكشف وانصد، وهذي فكرة الموقع كلها.

  الأداء والراحة:
  - رسم 30 إطار بالثانية كحد أقصى، ونقاط أقل بالشاشات الصغيرة، ودقة محدودة (DPR ≤ 1.5).
  - يوكف إذا التبويب مخفي، ويوكف تماماً بوضع «راحة العين» (يرسم صورة ثابتة وحدة).
  - خلف كل المحتوى (z-index سالب) وما يستقبل أي ضغطة.
*/
(function () {
    'use strict';

    const FRAME_MS = 1000 / 30;
    let canvas, ctx, W = 0, H = 0, dpr = 1;
    let nodes = [], packets = [], threats = [];
    let colors = { accent: [53, 224, 200], danger: [255, 92, 108], light: false };
    let running = false, raf = 0, last = 0, lastPacket = 0, lastThreat = 0;

    const rand = (a, b) => a + Math.random() * (b - a);
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

    function parseColor(value, fallback) {
        const v = String(value || '').trim();
        const hex = /^#([0-9a-f]{6})$/i.exec(v);
        if (hex) return [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16));
        const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(v);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : fallback;
    }

    function readColors() {
        const cs = getComputedStyle(document.body);
        colors = {
            accent: parseColor(cs.getPropertyValue('--accent-blue'), colors.accent),
            danger: parseColor(cs.getPropertyValue('--accent-red'), colors.danger),
            light: document.body.getAttribute('data-theme') === 'light'
        };
    }

    function linkDistance() {
        return Math.max(110, Math.min(175, W / 8));
    }

    function seed() {
        const count = Math.max(16, Math.min(64, Math.round((W * H) / 24000)));
        const old = nodes;
        nodes = [];
        for (let i = 0; i < count; i++) {
            const prev = old[i];
            nodes.push({
                x: prev ? Math.min(prev.x, W) : rand(0, W),
                y: prev ? Math.min(prev.y, H) : rand(0, H),
                vx: prev ? prev.vx : rand(-0.18, 0.18),
                vy: prev ? prev.vy : rand(-0.14, 0.14),
                r: prev ? prev.r : rand(1.1, 2.2),
                hub: prev ? prev.hub : Math.random() < 0.12
            });
        }
        packets = [];
        threats = [];
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        seed();
        if (!running) drawStatic();
    }

    function neighbours(a, max) {
        const out = [];
        for (const b of nodes) {
            if (b === a) continue;
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < max) out.push(b);
        }
        return out;
    }

    function spawnPacket(now) {
        const max = linkDistance();
        for (let tries = 0; tries < 6; tries++) {
            const a = nodes[(Math.random() * nodes.length) | 0];
            const near = neighbours(a, max);
            if (!near.length) continue;
            const b = near[(Math.random() * near.length) | 0];
            packets.push({ a, b, start: now, dur: rand(1100, 2000) });
            return;
        }
    }

    function spawnThreat(now) {
        // نختار نقطة بعيدة عن وسط الشاشة حتى الحركة ما تشتت عن المحتوى
        for (let tries = 0; tries < 8; tries++) {
            const n = nodes[(Math.random() * nodes.length) | 0];
            const cx = Math.abs(n.x - W / 2) / (W / 2), cy = Math.abs(n.y - H * 0.45) / (H / 2);
            if (Math.max(cx, cy) < 0.45 || threats.some(t => t.node === n)) continue;
            threats.push({ node: n, start: now });
            return;
        }
    }

    function draw(now, animate) {
        ctx.clearRect(0, 0, W, H);
        const max = linkDistance();
        const lineAlpha = colors.light ? 0.26 : 0.34;
        const infected = new Set(threats.filter(t => now - t.start < 1300).map(t => t.node));

        // الخطوط
        ctx.lineWidth = 1;
        for (let i = 0; i < nodes.length; i++) {
            const a = nodes[i];
            for (let j = i + 1; j < nodes.length; j++) {
                const b = nodes[j];
                const dx = a.x - b.x, dy = a.y - b.y;
                const d = Math.sqrt(dx * dx + dy * dy);
                if (d > max) continue;
                const alpha = (1 - d / max) * lineAlpha;
                const red = infected.has(a) || infected.has(b);
                ctx.strokeStyle = red ? rgba(colors.danger, alpha * 1.6) : rgba(colors.accent, alpha);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
        }

        // حزم البيانات
        if (animate) {
            packets = packets.filter(p => now - p.start < p.dur);
            for (const p of packets) {
                const t = (now - p.start) / p.dur;
                const x = p.a.x + (p.b.x - p.a.x) * t, y = p.a.y + (p.b.y - p.a.y) * t;
                const tx = p.a.x + (p.b.x - p.a.x) * Math.max(0, t - 0.18), ty = p.a.y + (p.b.y - p.a.y) * Math.max(0, t - 0.18);
                const trail = ctx.createLinearGradient(tx, ty, x, y);
                trail.addColorStop(0, rgba(colors.accent, 0));
                trail.addColorStop(1, rgba(colors.accent, colors.light ? 0.7 : 0.9));
                ctx.strokeStyle = trail;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(x, y);
                ctx.stroke();
                ctx.fillStyle = rgba(colors.accent, 0.95);
                ctx.beginPath();
                ctx.arc(x, y, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // النقاط
        for (const n of nodes) {
            const red = infected.has(n);
            ctx.fillStyle = red ? rgba(colors.danger, 0.95) : rgba(colors.accent, colors.light ? 0.55 : 0.7);
            ctx.beginPath();
            ctx.arc(n.x, n.y, n.hub ? n.r + 1.2 : n.r, 0, Math.PI * 2);
            ctx.fill();
            if (n.hub) {
                ctx.strokeStyle = rgba(red ? colors.danger : colors.accent, 0.3);
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(n.x, n.y, n.r + 6, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        // التهديدات: نبض أحمر ثم حلقة درع فيروزية
        if (animate) {
            threats = threats.filter(t => now - t.start < 2800);
            for (const t of threats) {
                const age = now - t.start;
                const { x, y } = t.node;
                if (age < 1300) {
                    for (let k = 0; k < 2; k++) {
                        const ph = ((age / 650) + k * 0.5) % 1;
                        ctx.strokeStyle = rgba(colors.danger, (1 - ph) * 0.55);
                        ctx.lineWidth = 1.5;
                        ctx.beginPath();
                        ctx.arc(x, y, 4 + ph * 22, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                } else {
                    const ph = Math.min(1, (age - 1300) / 1500);
                    const r = 6 + ph * 34;
                    ctx.strokeStyle = rgba(colors.accent, (1 - ph) * 0.7);
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    for (let s = 0; s < 6; s++) {        // حلقة سداسية (درع)
                        const ang = Math.PI / 6 + s * Math.PI / 3;
                        const px = x + r * Math.cos(ang), py = y + r * Math.sin(ang);
                        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        }
    }

    function step(now) {
        raf = requestAnimationFrame(step);
        if (now - last < FRAME_MS) return;
        const dt = Math.min(3, (now - last) / 16.7);
        last = now;
        for (const n of nodes) {
            n.x += n.vx * dt;
            n.y += n.vy * dt;
            if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
            if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
        }
        if (now - lastPacket > 260 && packets.length < 14) { spawnPacket(now); lastPacket = now; }
        if (now - lastThreat > 4200 && threats.length < 2) { spawnThreat(now); lastThreat = now; }
        draw(now, true);
    }

    function drawStatic() {
        if (ctx) draw(performance.now(), false);
    }

    function start() {
        if (running || document.hidden || document.documentElement.classList.contains('calm')) return;
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(step);
    }

    function stop() {
        running = false;
        cancelAnimationFrame(raf);
        packets = [];
        threats = [];
        drawStatic();
    }

    function init() {
        if (!document.body || canvas) return;
        canvas = document.createElement('canvas');
        canvas.className = 'cyber-bg';
        canvas.setAttribute('aria-hidden', 'true');
        ctx = canvas.getContext('2d');
        if (!ctx) return;
        document.body.prepend(canvas);
        readColors();
        resize();
        let timer;
        window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(resize, 150); });
        document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
        window.addEventListener('pd:motion', e => (e.detail && e.detail.calm ? stop() : start()));
        new MutationObserver(() => { readColors(); if (!running) drawStatic(); }).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
        start();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
