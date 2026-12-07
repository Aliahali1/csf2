/* محرك المؤثرات الصوتية (Web Audio API) — لا ملفات صوت */
(function () {
  const CSF = (window.CSF = window.CSF || {});
  let ctx = null;
  let muted = localStorage.getItem('csf2.muted') === '1';
  const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(freq, t0, dur, type, vol) {
    const c = ac(); if (!c || muted) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    const s = c.currentTime + (t0 || 0);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol || 0.18, s + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g).connect(c.destination); o.start(s); o.stop(s + dur + 0.02);
  }
  /* ملفات صوت اختيارية في المجلد sounds/ (مثل مؤثرات mixkit المجانية). إن لم توجد تُستخدم أصوات مولّدة قصيرة. */
  const FILES = { alert: 'sounds/alert.mp3', success: 'sounds/success.mp3', achievement: 'sounds/achievement.mp3', levelup: 'sounds/levelup.mp3' };
  const ready = {};
  Object.entries(FILES).forEach(([k, src]) => { try { const a = new Audio(); a.preload = 'auto'; a.volume = 0.45; a.addEventListener('canplaythrough', () => { ready[k] = a; }, { once: true }); a.addEventListener('error', () => { ready[k] = null; }, { once: true }); a.src = src; } catch (e) { } });
  function file(k) { const a = ready[k]; if (!a || muted) return !!a; try { const c = a.cloneNode(); c.volume = 0.45; c.play().catch(() => {}); return true; } catch (e) { return false; } }
  CSF.sfx = {
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('csf2.muted', muted ? '1' : '0'); return muted; },
    unlockAudio() { ac(); },
    /* تكتكة هادئة ومتسارعة خلال الثانيتين */
    tick(total) { const n = 6; for (let i = 0; i < n; i++) { const t = (total / 1000) * (1 - Math.pow(1 - i / n, 1.4)); tone(1500, t, 0.04, 'square', 0.04); } },
    /* النجاح: إجابة صحيحة */
    success() { if (file('success')) return; [659, 988].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.15)); },
    /* التنبيه: إجابة تحتاج مراجعة، أو دور طالبة */
    soft() { if (file('alert')) return; tone(440, 0, 0.12, 'sine', 0.1); tone(392, 0.11, 0.18, 'sine', 0.09); },
    alert() { if (file('alert')) return; tone(880, 0, 0.08, 'sine', 0.08); tone(880, 0.12, 0.08, 'sine', 0.08); },
    /* الانتقال إلى مستوى جديد: فتح منطقة */
    unlock() { if (file('levelup')) return; [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.18, 'triangle', 0.13)); },
    /* الإنجاز: إنهاء مرحلة أو كسب وسام */
    badge() { if (file('achievement')) return; [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.1, 0.35, 'sine', 0.12)); },
    /* طبلة تشويق خلال انتظار الخيارات (أسلوب برامج المسابقات) */
    drum(total) { const n = 10; for (let i = 0; i < n; i++) { const t = (total / 1000) * (i / n); tone(90 + i * 4, t, 0.09, 'triangle', 0.05 + i * 0.006); } },
    /* تصفيق قصير من ضوضاء متقطعة */
    applause() { const c = ac(); if (!c || muted) return; const len = 1.2, buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate, clap = (Math.sin(t * 2 * Math.PI * 14 + Math.sin(t * 37)) > 0.6 ? 1 : 0.25); d[i] = (Math.random() * 2 - 1) * clap * Math.pow(1 - t / len, 1.5); }
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7; g.gain.value = 0.12; src.buffer = buf; src.connect(f).connect(g).connect(c.destination); src.start(); },
    click() { tone(880, 0, 0.05, 'sine', 0.06); }
  };
})();
