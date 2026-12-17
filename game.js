/* Bounce —— 原生 Canvas + Web Audio，无依赖 */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const hmod = (h) => ((h % 360) + 360) % 360;
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  const stage = $('#stage');
  const canvas = $('#c');
  const ctx = canvas.getContext('2d', { alpha: false });

  const SUBSTEPS = 6;
  const MAX_LEVEL = 20;                    // 破圈 / 成长 / 消除 各 20 关
  const LEVEL_MODES = ['rings', 'grow', 'pop'];
  const MAX_BALLS = 100;
  const MAX_BALLS_SLEEP = 40;
  const MAX_PARTICLES = 500;
  const BREATH_IN = 4, BREATH_OUT = 6; // 呼吸引导：吸 4 秒 / 呼 6 秒
  const POP_HUES = [345, 48, 140, 200, 275, 22]; // 消除模式的球色

  const store = {
    get(k, d) { try { const v = localStorage.getItem('bounce.' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem('bounce.' + k, JSON.stringify(v)); } catch (_) {} },
  };

  /* ====================================================================
   * 多语言
   * ==================================================================== */
  const I18N = {
    zh: {
      score: '得分', best: '最佳', balls: '球数', level: '关卡',
      rings: '破圈', grow: '成长', split: '分裂', pop: '消除',
      hintPop: '点击彩球连锁消除 · 同色相撞也会消失',
      boom: '爆破！', ballCount: '球数量',
      finalLevel: '最终关！', endTitle: '全部 20 关通关！', time: '用时',
      endAll: '三个模式全部通关，你太厉害了！', endNext: '还有其他模式等你挑战', playAgain: '再玩一次', otherMode: '换个模式',
      params: '参数', defaults: '恢复默认', gravity: '重力', elasticity: '弹性', speed: '球速',
      language: '语言', sleepTimer: '睡眠定时', off: '关', ambience: '环境音',
      howto: '怎么玩？',
      sub: '解压弹跳球 · 放松与助眠', tap: '点击开始', tip: '建议关闭静音开关以听到音效',
      hintRings: '← 拖动旋转圆环 · 甩动加速 · 吃星星 →',
      hintGrow: '点击让小球弹起 · 撞金色区域加速成长',
      hintSplit: '点击投放新球 · 收集星星',
      levelStart: (n) => `第 ${n} 关`, levelClear: (n) => `第 ${n} 关 通过！`, timeBonus: (n) => `速度奖励 +${n}`,
      round: (n) => `第 ${n} 轮`, filled: '填满啦！', splitStart: '分裂狂潮', paused: '已暂停',
      newBest: '新纪录！', combo: '连击',
      sleepOn: '助眠模式 · 慢下来', sleepOff: '助眠模式已关闭', inhale: '吸 气', exhale: '呼 气',
      goodnight: '晚安 🌙', tapWake: '轻点唤醒',
      slow: '时间减缓', wide: '缺口变宽', burst: '+5 球', growUp: '急速成长',
      milestone: (n) => `${n} 个球！`, timerSet: (n) => `${n} 分钟后渐渐停止`, timerOff: '定时已关闭',
    },
    en: {
      score: 'SCORE', best: 'BEST', balls: 'BALLS', level: 'LEVEL',
      rings: 'Break', grow: 'Grow', split: 'Split', pop: 'Pop',
      hintPop: 'Tap a ball to chain-pop its colour · same colours that collide vanish',
      boom: 'Boom!', ballCount: 'Ball count',
      finalLevel: 'Final level!', endTitle: 'All 20 levels cleared!', time: 'TIME',
      endAll: 'Every mode conquered. Amazing!', endNext: 'More modes are waiting for you', playAgain: 'Play again', otherMode: 'Try another mode',
      params: 'Settings', defaults: 'Reset', gravity: 'Gravity', elasticity: 'Bounce', speed: 'Speed',
      language: 'Language', sleepTimer: 'Sleep timer', off: 'Off', ambience: 'Ambience',
      howto: 'How to play?',
      sub: 'Bouncing Ball · Relax & Sleep', tap: 'Tap to Start', tip: 'Turn off silent mode to hear sounds',
      hintRings: '← Drag to spin rings · Flick to speed up · Grab stars →',
      hintGrow: 'Tap to bounce · Hit the gold zone to grow faster',
      hintSplit: 'Tap to drop balls · Collect stars',
      levelStart: (n) => `Level ${n}`, levelClear: (n) => `Level ${n} cleared!`, timeBonus: (n) => `Speed bonus +${n}`,
      round: (n) => `Round ${n}`, filled: 'Filled!', splitStart: 'Split Frenzy', paused: 'Paused',
      newBest: 'New best!', combo: 'COMBO',
      sleepOn: 'Sleep mode · slow down', sleepOff: 'Sleep mode off', inhale: 'BREATHE IN', exhale: 'BREATHE OUT',
      goodnight: 'Good night 🌙', tapWake: 'Tap to wake',
      slow: 'Slow motion', wide: 'Wider gap', burst: '+5 balls', growUp: 'Growth boost',
      milestone: (n) => `${n} balls!`, timerSet: (n) => `Fading out in ${n} min`, timerOff: 'Timer off',
    },
    de: {
      score: 'PUNKTE', best: 'REKORD', balls: 'BÄLLE', level: 'LEVEL',
      rings: 'Ausbruch', grow: 'Wachsen', split: 'Teilen', pop: 'Platzen',
      hintPop: 'Tippe einen Ball an für eine Kettenreaktion · gleiche Farben verschwinden beim Zusammenstoß',
      boom: 'Bumm!', ballCount: 'Ballanzahl',
      finalLevel: 'Finales Level!', endTitle: 'Alle 20 Level geschafft!', time: 'ZEIT',
      endAll: 'Alle Modi gemeistert. Unglaublich!', endNext: 'Weitere Modi warten auf dich', playAgain: 'Nochmal spielen', otherMode: 'Anderer Modus',
      params: 'Einstellungen', defaults: 'Zurücksetzen', gravity: 'Schwerkraft', elasticity: 'Sprungkraft', speed: 'Tempo',
      language: 'Sprache', sleepTimer: 'Schlaf-Timer', off: 'Aus', ambience: 'Klangteppich',
      howto: 'Wie spielt man?',
      sub: 'Hüpfende Bälle · Entspannen & Einschlafen', tap: 'Tippen zum Starten', tip: 'Stummmodus ausschalten, um Töne zu hören',
      hintRings: '← Ziehen dreht die Ringe · Wischen beschleunigt · Sterne sammeln →',
      hintGrow: 'Tippen lässt den Ball springen · Goldene Zone = schneller wachsen',
      hintSplit: 'Tippen setzt neue Bälle · Sterne sammeln',
      levelStart: (n) => `Level ${n}`, levelClear: (n) => `Level ${n} geschafft!`, timeBonus: (n) => `Tempobonus +${n}`,
      round: (n) => `Runde ${n}`, filled: 'Voll!', splitStart: 'Teilungsrausch', paused: 'Pausiert',
      newBest: 'Neuer Rekord!', combo: 'COMBO',
      sleepOn: 'Schlafmodus · zur Ruhe kommen', sleepOff: 'Schlafmodus aus', inhale: 'EINATMEN', exhale: 'AUSATMEN',
      goodnight: 'Gute Nacht 🌙', tapWake: 'Tippen zum Aufwecken',
      slow: 'Zeitlupe', wide: 'Breitere Lücke', burst: '+5 Bälle', growUp: 'Wachstumsschub',
      milestone: (n) => `${n} Bälle!`, timerSet: (n) => `Ausblenden in ${n} Min.`, timerOff: 'Timer aus',
    },
  };

  function detectLang() {
    const n = (navigator.language || 'en').toLowerCase();
    return n.startsWith('zh') ? 'zh' : n.startsWith('de') ? 'de' : 'en';
  }
  let lang = store.get('lang', null) || detectLang();
  if (!I18N[lang]) lang = 'en';

  function t(key, ...args) {
    const v = I18N[lang][key] ?? I18N.en[key] ?? key;
    return typeof v === 'function' ? v(...args) : v;
  }

  function applyLang(l) {
    lang = l;
    store.set('lang', l);
    document.documentElement.lang = { zh: 'zh-CN', en: 'en', de: 'de' }[l];
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === l));
    updateCombo(false);
    if (state.R) showHint();
  }

  /* ====================================================================
   * 状态
   * ==================================================================== */
  const DEFAULTS = { gravity: 1, elasticity: 1, speed: 1, balls: 1 };
  const settings = { ...DEFAULTS };

  const state = {
    mode: 'rings',
    started: false,
    paused: false,
    muted: false,
    sleep: store.get('sleep', false),
    ambience: store.get('ambience', true),
    night: false,
    sleepEnd: 0,           // 睡眠定时结束时间戳（ms），0 = 关闭
    sleepMin: 0,
    breathT: 0,
    score: 0,
    level: 1,
    best: { rings: 0, grow: 0, split: 0, pop: 0, ...store.get('best', {}) },
    bestAnnounced: false,
    combo: 0,
    comboTimer: 0,
    balls: [],
    rings: [],
    stars: [],
    starTimer: 3,
    particles: [],
    hits: [],
    ripples: [],
    floats: [],
    fw: [],
    zone: null,
    slowT: 0,
    levelTime: 0,
    milestone: 0,
    W: 0, H: 0, cx: 0, cy: 0, R: 0,
    ringBallR: 0,
    playerSpin: 0,
    dragging: false,
    transition: 0,
    onEnd: null,
    arenaGrad: null,
    sleepGrad: null,
    clock: 0,
    waves: [],
    shards: [],
    dust: [],
    shake: 0,
    flash: 0,
    flashHue: 0,
    hold: 0,
    popQueue: [],
    popActive: false,
    runTime: 0,
    endingOpen: false,
    endFw: 0,
    cleared: store.get('cleared', {}),
  };

  // 颜色：助眠模式下统一映射为低饱和、偏冷的蓝紫色调
  function col(h, s, l, a = 1) {
    if (state.sleep) { h = 205 + hmod(h) * 0.22; s *= 0.5; l *= 0.8; }
    return `hsla(${hmod(h) | 0},${s | 0}%,${l | 0}%,${a})`;
  }

  const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // 预渲染的辉光贴图（按色相缓存），用 drawImage 叠加，比实时渐变快得多
  const glowCache = new Map();
  function glowSprite(hue) {
    const h = (Math.round(hmod(hue) / 10) * 10) % 360;
    const key = (state.sleep ? 's' : 'n') + h;
    let c = glowCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, col(h, 100, 92, 1));
      gr.addColorStop(0.18, col(h, 100, 70, 0.85));
      gr.addColorStop(0.45, col(h, 100, 55, 0.28));
      gr.addColorStop(1, col(h, 100, 50, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      glowCache.set(key, c);
    }
    return c;
  }
  function glow(x, y, rad, hue, a) {
    if (a <= 0.01 || rad <= 0.5) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(glowSprite(hue), x - rad, y - rad, rad * 2, rad * 2);
    ctx.globalAlpha = 1;
  }

  // 背景：星云底图（尺寸变化或切换助眠时重绘一次）
  const bgCanvas = document.createElement('canvas');
  const bgx = bgCanvas.getContext('2d');
  function paintBackground() {
    const { W, H } = state;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    bgCanvas.width = Math.max(1, Math.round(W * dpr));
    bgCanvas.height = Math.max(1, Math.round(H * dpr));
    bgx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bgx.fillStyle = '#000';
    bgx.fillRect(0, 0, W, H);
    const blobs = state.sleep
      ? [[0.2, 0.15, 230, 0.12], [0.85, 0.8, 255, 0.1], [0.5, 0.5, 215, 0.06]]
      : [[0.12, 0.08, 305, 0.2], [0.92, 0.88, 195, 0.18], [0.88, 0.12, 260, 0.14], [0.1, 0.9, 170, 0.1]];
    for (const [fx, fy, h, a] of blobs) {
      const x = fx * W, y = fy * H, r = Math.max(W, H) * 0.65;
      const g = bgx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `hsla(${h},85%,${state.sleep ? 32 : 45}%,${a})`);
      g.addColorStop(1, 'hsla(0,0%,0%,0)');
      bgx.fillStyle = g;
      bgx.fillRect(0, 0, W, H);
    }
  }

  /* ====================================================================
   * 音频
   * ==================================================================== */
  const CANON = [78, 76, 74, 73, 71, 69, 71, 73, 74, 73, 71, 69, 67, 66, 67, 64,
                 62, 66, 69, 67, 66, 62, 66, 64, 62, 59, 62, 69, 67, 71, 69, 67];
  const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86];
  const PENTA_LOW = [45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72];

  const Sound = {
    ctx: null, master: null, bus: null, dry: null, wet: null, amb: null,
    voices: 0, lastHit: 0, canonIdx: 0, pentaIdx: 5, lowIdx: 6, fade: 1,

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
        const c = (this.ctx = new AC());
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.knee.value = 12;
        comp.ratio.value = 8;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;
        this.master = c.createGain();
        this.master.gain.value = 0;
        this.master.connect(comp);
        comp.connect(c.destination);
        // 所有音符 → bus → (干声 + 混响) → master
        this.bus = c.createGain();
        this.dry = c.createGain();
        this.wet = c.createGain();
        const verb = c.createConvolver();
        verb.buffer = this.impulse(3.2);
        this.bus.connect(this.dry); this.dry.connect(this.master);
        this.bus.connect(verb); verb.connect(this.wet); this.wet.connect(this.master);
        this.applyMix(true);
        this.syncAmbient();
      }
      if (this.ctx.state !== 'running') this.ctx.resume();
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
    },

    ensure() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); },

    impulse(sec) {
      const c = this.ctx, len = Math.floor(c.sampleRate * sec);
      const b = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      return b;
    },

    applyMix(instant = false) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime, tc = instant ? 0.01 : 0.4;
      const vol = state.muted ? 0 : (state.sleep ? 0.55 : 0.7) * this.fade;
      this.master.gain.setTargetAtTime(vol, now, instant ? 0.01 : 0.15);
      this.wet.gain.setTargetAtTime(state.sleep ? 0.8 : 0.18, now, tc);
      this.dry.gain.setTargetAtTime(state.sleep ? 0.5 : 1, now, tc);
    },

    setFade(f) {
      if (f === this.fade || (Math.abs(f - this.fade) < 0.02 && f !== 0 && f !== 1)) return;
      this.fade = f;
      this.applyMix();
    },

    ready() { return this.ctx && this.ctx.state === 'running' && !state.muted; },

    // soft=true：助眠音色（纯正弦、慢起音、长尾）；否则为马林巴
    tone(midi, vel = 1, when = 0, decay = 0.9, soft = false) {
      if (!this.ready() || this.voices > 28) return;
      const c = this.ctx;
      const t = c.currentTime + when;
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      const out = c.createGain();
      out.connect(this.bus);
      const oscs = [];
      const osc = (type, freq, gain, dec) => {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        if (gain == null) { o.connect(out); } else {
          const g = c.createGain();
          g.gain.setValueAtTime(gain, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
          o.connect(g); g.connect(out);
        }
        oscs.push(o);
      };
      osc('sine', f);
      if (soft) {
        osc('sine', f * 2, 0.1, 0.8);
      } else {
        osc('sine', f * 3.97, 0.35, 0.07);
        osc('triangle', f * 2, 0.12, 0.25);
      }
      const peak = (soft ? 0.2 : 0.32) * clamp(vel, 0.1, 1);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(peak, t + (soft ? 0.03 : 0.004));
      out.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      const end = t + decay + 0.05;
      oscs.forEach((o) => { o.start(t); o.stop(end); });
      this.voices++;
      oscs[0].onended = () => { this.voices--; out.disconnect(); };
    },

    nextNote() {
      if (state.sleep) {
        this.lowIdx = clamp(this.lowIdx + Math.round(rand(-1.4, 1.4)), 0, PENTA_LOW.length - 1);
        return PENTA_LOW[this.lowIdx];
      }
      if (state.mode === 'split') {
        this.pentaIdx = clamp(this.pentaIdx + Math.round(rand(-2.4, 2.4)), 0, PENTA.length - 1);
        return PENTA[this.pentaIdx];
      }
      return CANON[this.canonIdx++ % CANON.length];
    },

    hit(strength) {
      if (!this.ready()) return;
      const now = this.ctx.currentTime;
      const gap = state.sleep ? 0.24 : state.mode === 'pop' ? 0.09 : state.balls.length > 20 ? 0.05 : 0.025;
      if (now - this.lastHit < gap) return;
      this.lastHit = now;
      if (state.sleep) this.tone(this.nextNote(), 0.3 + strength * 0.4, 0, 2.8, true);
      else this.tone(this.nextNote(), 0.35 + strength * 0.65);
    },

    chord(base) {
      if (state.sleep) [0, 7, 12, 16].forEach((s, i) => this.tone(base - 12 + s, 0.5, i * 0.16, 3, true));
      else [0, 4, 7, 12].forEach((s, i) => this.tone(base + s, 0.8, i * 0.05, 1.1));
    },

    fanfare() {
      if (state.sleep) [0, 4, 7, 11, 14].forEach((s, i) => this.tone(55 + s, 0.45, i * 0.25, 3.5, true));
      else [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone(72 + s, 0.7, i * 0.08, 1.2));
    },

    // 泡泡破裂：下滑的正弦“啵” + 推进一个旋律音
    pop() {
      if (!this.ready()) return;
      const c = this.ctx, t = c.currentTime;
      if (t - (this.lastPop || 0) < 0.035) return;
      this.lastPop = t;
      const o = c.createOscillator();
      o.type = 'sine';
      const f0 = state.sleep ? 420 : rand(650, 1100);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.35, t + 0.12);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(state.sleep ? 0.1 : 0.28, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); g.connect(this.bus);
      o.start(t); o.stop(t + 0.2);
      if (state.sleep) this.tone(this.nextNote(), 0.3, 0.02, 2.2, true);
      else this.tone(this.nextNote(), 0.55, 0.01, 0.8);
    },

    chime() {
      if (state.sleep) { this.tone(76, 0.35, 0, 2, true); this.tone(83, 0.3, 0.12, 2.2, true); }
      else { this.tone(88, 0.5, 0, 0.5); this.tone(95, 0.45, 0.07, 0.7); }
    },

    // 环境音：柔和持续和弦 pad + 褐噪声“海浪”
    startAmbient() {
      if (!this.ctx || this.amb) return;
      const c = this.ctx, now = c.currentTime;
      const out = c.createGain();
      out.gain.value = 0;
      out.gain.setTargetAtTime(1, now, 2.5);
      out.connect(this.master);
      const nodes = [];

      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      const pad = c.createGain();
      pad.gain.value = 0.03;
      pad.connect(lp); lp.connect(out);
      [50, 57, 62, 64, 69].forEach((m, i) => {
        [-6, 6].forEach((det) => {
          const o = c.createOscillator();
          o.type = i % 2 ? 'sine' : 'triangle';
          o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
          o.detune.value = det;
          o.connect(pad);
          o.start();
          nodes.push(o);
        });
      });
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoG = c.createGain();
      lfoG.gain.value = 0.014;
      lfo.connect(lfoG); lfoG.connect(pad.gain);
      lfo.start();
      nodes.push(lfo);

      const len = c.sampleRate * 8;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      const edge = Math.floor(c.sampleRate * 0.05);
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        const env = Math.min(1, i / edge, (len - 1 - i) / edge);
        d[i] = last * 3.5 * env;
      }
      const ns = c.createBufferSource();
      ns.buffer = buf;
      ns.loop = true;
      const nlp = c.createBiquadFilter();
      nlp.type = 'lowpass';
      nlp.frequency.value = 450;
      const ng = c.createGain();
      ng.gain.value = 0.1;
      const wave = c.createOscillator();
      wave.frequency.value = 0.09;
      const waveG = c.createGain();
      waveG.gain.value = 0.07;
      wave.connect(waveG); waveG.connect(ng.gain);
      ns.connect(nlp); nlp.connect(ng); ng.connect(out);
      ns.start(); wave.start();
      nodes.push(ns, wave);

      this.amb = { out, nodes };
    },

    stopAmbient() {
      if (!this.amb) return;
      const { out, nodes } = this.amb;
      this.amb = null;
      out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.8);
      setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch (_) {} }); out.disconnect(); }, 4000);
    },

    syncAmbient() {
      if (state.sleep && state.ambience) this.startAmbient();
      else this.stopAmbient();
    },
  };

  /* ====================================================================
   * 世界构建
   * ==================================================================== */
  function makeBall(x, y, vx, vy, r, hue) {
    return { x, y, vx, vy, r, hue, trail: [], dead: false, born: 0, sq: 0, sqv: 0, sqA: 0, wob: 0 };
  }

  function randomVel(scale = 1) {
    const a = rand(0, TAU);
    const s = state.R * 1.3 * scale;
    return [Math.cos(a) * s, Math.sin(a) * s];
  }

  // 按“球数量”倍率换算出的球数（四舍五入，至少 1）
  function ballMult(base, max) { return clamp(Math.round(base * settings.balls), 1, max); }
  // 分裂模式上限：默认 100（助眠 40），随倍率变化，最多 200（助眠 80）
  function maxBalls() {
    return state.sleep
      ? clamp(Math.round(MAX_BALLS_SLEEP * settings.balls), 20, 80)
      : clamp(Math.round(MAX_BALLS * settings.balls), 50, 200);
  }

  function buildRings() {
    const { R, level: L } = state;
    const n = 3 + Math.floor(((L - 1) * 7) / (MAX_LEVEL - 1)); // 3 → 10 层
    const rMin = R * 0.26, rMax = R * 0.9;
    const spacing = n > 1 ? (rMax - rMin) / (n - 1) : R;
    const ballR = Math.min(R * 0.04, spacing * 0.28);
    const w = Math.max(3, R * 0.014);
    const baseSpin = 0.5 + 0.1 * (L - 1);              // 0.5 → 2.4
    const baseGap = 0.95 - 0.028 * (L - 1);             // 0.95 → 0.42
    state.ringBallR = ballR;
    state.rings = [];
    for (let i = 0; i < n; i++) {
      const r = rMin + spacing * i;
      // 关卡变化：L3 起出现“往返摆动”环，L5 起出现“忽快忽慢”环
      let kind = 'normal';
      if (L >= 3 && i % 3 === 1) kind = 'flip';
      else if (L >= 6 && i % 3 === 2) kind = 'wave';
      state.rings.push({
        r, w, kind,
        rot: rand(0, TAU),
        spin: (i % 2 ? -1 : 1) * baseSpin * rand(0.75, 1.25),
        gap: Math.max(baseGap, (ballR * 3.2) / r),
        hue: hmod(180 + i * (300 / n)),
        t: rand(0, 10),
        intro: 0, introT: -i * 0.07 - 0.1,   // 关卡开始时圆环依次弹入
        broken: false, fade: 0, flash: 0,
      });
    }
  }

  function startMode(resetProgress = true) {
    if (resetProgress) {
      state.score = 0; state.level = 1; state.bestAnnounced = false;
      state.startBest = state.best[state.mode] || 0;
      state.runTime = 0;
    }
    hideEnding();
    Object.assign(state, {
      balls: [], rings: [], stars: [], particles: [], hits: [], ripples: [], floats: [], fw: [],
      transition: 0, onEnd: null, playerSpin: 0, slowT: 0, levelTime: 0, zone: null,
      starTimer: rand(2.5, 4), combo: 0, comboTimer: 0,
      waves: [], shards: [], shake: 0, flash: 0, hold: 0.55, popQueue: [], popActive: false,
    });
    if (resetProgress) state.milestone = 0;
    const { cx, cy, R } = state;

    if (state.mode === 'rings') {
      buildRings();
      const n = ballMult(1, 5); // 球数量 ×2 → 2 个球同时闯关
      for (let i = 0; i < n; i++) {
        const [vx] = randomVel();
        const off = n > 1 ? state.ringBallR * 2.5 : 0;
        const th = (i / n) * TAU;
        state.balls.push(makeBall(cx + Math.cos(th) * off, cy + Math.sin(th) * off, vx * 0.6, -R * rand(0.8, 1.1), state.ringBallR, hmod(320 + i * 55)));
      }
    } else if (state.mode === 'grow') {
      state.balls.push(makeBall(cx, cy - R * 0.3, rand(-0.8, 0.8) * R, 0, R * 0.05, rand(0, 360)));
      state.zone = { a: rand(0, TAU), span: Math.max(0.36, 0.75 - 0.02 * (state.level - 1)), t: 0 };
    } else if (state.mode === 'pop') {
      buildPopLevel();
    } else {
      const n = ballMult(1, 10);
      for (let i = 0; i < n; i++) {
        const [vx, vy] = randomVel();
        state.balls.push(makeBall(cx, cy, vx, vy, R * 0.028, rand(0, 360)));
      }
    }
    if (state.started) {
      const m = state.mode;
      if (m !== 'split' && state.level === MAX_LEVEL) toast(t('finalLevel'), 1400);
      else toast(m === 'grow' ? t('round', state.level) : m === 'split' ? t('splitStart') : t('levelStart', state.level), 1100);
    }
    updateCombo(false);
    showHint();
    updateHUD();
  }

  /* ====================================================================
   * 得分 / 连击 / 纪录
   * ==================================================================== */
  function addScore(base, x, y, hue = 48, useCombo = true) {
    let pts = base;
    if (useCombo) {
      state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
      state.comboTimer = 2.5;
      pts = base * Math.min(state.combo, 8);
      updateCombo(true);
    }
    state.score += pts;
    if (x != null) state.floats.push({ x, y, text: '+' + pts, life: 1, hue });
    checkBest();
  }

  function checkBest() {
    const m = state.mode;
    if (state.score > state.best[m]) {
      const hadBest = state.startBest > 0; // 本局开始前已有纪录，才提示“新纪录”
      state.best[m] = state.score;
      store.set('best', state.best);
      if (hadBest && !state.bestAnnounced) {
        state.bestAnnounced = true;
        setTimeout(() => toast(t('newBest'), 1300), 400);
      }
    }
  }

  const comboEl = $('#combo');
  function updateCombo(pop) {
    if (state.combo >= 2) {
      comboEl.textContent = `${t('combo')} ×${Math.min(state.combo, 8)}`;
      comboEl.classList.add('show');
      if (pop) { comboEl.classList.remove('pop'); void comboEl.offsetWidth; comboEl.classList.add('pop'); }
    } else {
      comboEl.classList.remove('show');
    }
  }

  /* ====================================================================
   * 物理
   * ==================================================================== */
  function wallCollide(b, rad) {
    const { cx, cy } = state;
    const dx = b.x - cx, dy = b.y - cy;
    const d = Math.hypot(dx, dy);
    const lim = rad - b.r;
    if (lim <= 0) { b.x = cx; b.y = cy; return 0; }
    if (d <= lim || d === 0) return 0;
    const nx = dx / d, ny = dy / d;
    b.x = cx + nx * lim;
    b.y = cy + ny * lim;
    const vn = b.vx * nx + b.vy * ny;
    if (vn <= 0) return 0;
    const k = 1 + settings.elasticity;
    b.vx -= k * vn * nx;
    b.vy -= k * vn * ny;
    return vn;
  }

  function ringCollide(b, ring) {
    const { cx, cy } = state;
    const dx = b.x - cx, dy = b.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > ring.r) { breakRing(ring); return; }
    const inner = ring.r - ring.w / 2;
    if (d + b.r <= inner || d === 0) return;
    let rel = (Math.atan2(dy, dx) - ring.rot) % TAU;
    if (rel < 0) rel += TAU;
    const m = Math.asin(Math.min(1, b.r / ring.r)) * 0.6;
    if (rel > m && rel < ring.gap - m) return;
    const nx = dx / d, ny = dy / d;
    const lim = inner - b.r;
    b.x = cx + nx * lim;
    b.y = cy + ny * lim;
    const vn = b.vx * nx + b.vy * ny;
    if (vn <= 0) return;
    const k = 1 + settings.elasticity;
    b.vx -= k * vn * nx;
    b.vy -= k * vn * ny;
    ring.flash = 1;
    onHit(b, vn, inner, ring);
  }

  function step(h) {
    const g = settings.gravity * state.R * 1.6 * (state.sleep ? 0.7 : 1) * (state.mode === 'pop' ? 0.35 : 1);
    const active = state.mode === 'rings' ? state.rings.find((r) => !r.broken) : null;
    const balls = state.balls;
    const n = balls.length;
    for (let i = 0; i < n; i++) {
      const b = balls[i];
      if (b.dead) continue;
      b.vy += g * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      if (active && !active.broken) ringCollide(b, active);
      const vn = wallCollide(b, state.R);
      if (vn > 0) onHit(b, vn, state.R, null);
    }
    if (state.mode === 'pop') collidePairs();
  }

  /* ====================================================================
   * 消除模式
   * ==================================================================== */
  function buildPopLevel() {
    const { cx, cy, R, level: L } = state;
    const n = clamp(Math.round((20 + Math.round(2.2 * (L - 1))) * settings.balls), 6, 150); // 20 → 62
    const colors = Math.min(3 + Math.floor((L - 1) / 5), POP_HUES.length);                // 3 → 6 色
    const r = R * clamp(0.085 - n * 0.0009, 0.042, 0.07);
    const place = (rad) => {
      let x = cx, y = cy;
      for (let k = 0; k < 40; k++) {
        const th = rand(0, TAU), d = Math.sqrt(Math.random()) * (R - rad * 1.2);
        x = cx + Math.cos(th) * d; y = cy + Math.sin(th) * d;
        if (state.balls.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + rad + 2)) break;
      }
      return [x, y];
    };
    for (let i = 0; i < n; i++) {
      const [x, y] = place(r);
      const [vx, vy] = randomVel(0.7);
      const c = i % colors;
      const b = makeBall(x, y, vx, vy, r, POP_HUES[c]);
      b.color = c;
      state.balls.push(b);
    }
    state.popActive = true;
  }

  // 球与球碰撞（只在消除模式）：同色且撞得够用力 → 一起消失
  function collidePairs() {
    const bs = state.balls, n = bs.length, R = state.R;
    const e = Math.min(settings.elasticity, 1);
    for (let i = 0; i < n; i++) {
      const a = bs[i];
      if (a.dead) continue;
      for (let j = i + 1; j < n; j++) {
        const b = bs[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = rr - d;
        const ma = a.r * a.r, mb = b.r * b.r, tot = ma + mb;
        a.x -= nx * overlap * (mb / tot); a.y -= ny * overlap * (mb / tot);
        b.x += nx * overlap * (ma / tot); b.y += ny * overlap * (ma / tot);
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv >= 0) continue;
        const jm = (-(1 + e) * rv) / (1 / ma + 1 / mb);
        a.vx -= (jm / ma) * nx; a.vy -= (jm / ma) * ny;
        b.vx += (jm / mb) * nx; b.vy += (jm / mb) * ny;
        const str = clamp(-rv / (R * 2), 0, 1);
        const ang = Math.atan2(ny, nx);
        a.sq = b.sq = 0.06 + 0.2 * str; a.sqv = b.sqv = 0;
        a.sqA = ang; b.sqA = ang + Math.PI;
        if (a.color === b.color && -rv > R * 0.45 && Math.random() < 0.3 - 0.01 * (state.level - 1)) {
          popBall(a); popBall(b);
        }
      }
    }
  }

  function popBall(b) {
    if (b.dead) return;
    b.dead = true;
    burst(b.x, b.y, b.hue, state.sleep ? 8 : 16);
    addWave(b.x, b.y, b.r * 0.8, b.r * 3, b.hue, 0.45, 3);
    Sound.pop();
    addScore(5, b.x, b.y, b.hue);
  }

  // 点中一个球：它和相连的同色球依次连锁爆开
  function chainPop(start) {
    const seen = new Set([start]);
    let frontier = [start], depth = 0;
    while (frontier.length) {
      const next = [];
      for (const a of frontier) {
        state.popQueue.push({ b: a, t: depth * 0.07 });
        for (const o of state.balls) {
          if (seen.has(o) || o.dead || o.color !== start.color) continue;
          if (Math.hypot(o.x - a.x, o.y - a.y) < (a.r + o.r) * 1.6) { seen.add(o); next.push(o); }
        }
      }
      frontier = next;
      depth++;
    }
    if (seen.size >= 4) doShake(Math.min(2 + seen.size * 0.4, 7));
  }

  /* ====================================================================
   * 关卡推进 / 通关结局
   * ==================================================================== */
  function nextLevel() {
    if (state.level >= MAX_LEVEL) { showEnding(); return; }
    state.level++;
    startMode(false);
  }

  const endingEl = $('#ending');
  function fmtTime(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function showEnding() {
    const m = state.mode;
    state.cleared[m] = true;
    store.set('cleared', state.cleared);
    updatePillMarks();
    $('#end-title').textContent = t('endTitle');
    $('#end-mode').textContent = `${t(m)} · ${MAX_LEVEL}/${MAX_LEVEL}`;
    $('#end-score').textContent = state.score;
    $('#end-best').textContent = state.best[m] || state.score;
    $('#end-time').textContent = fmtTime(state.runTime);
    $$('[data-badge]').forEach((b) => {
      b.textContent = '★ ' + t(b.dataset.badge);
      b.classList.toggle('on', !!state.cleared[b.dataset.badge]);
    });
    const allDone = LEVEL_MODES.every((mm) => state.cleared[mm]);
    $('#end-msg').textContent = t(allDone ? 'endAll' : 'endNext');
    $('#end-again').textContent = t('playAgain');
    $('#end-other').textContent = t('otherMode');
    const fx = $('#end-fx');
    fx.textContent = '';
    ['🎉', '✨', '⭐', '🏆', '🎊', '💫', '✨', '🎉', '⭐', '🎊', '💫', '🏆'].forEach((emo, i) => {
      const sp = document.createElement('span');
      sp.textContent = emo;
      sp.style.left = `${3 + i * 8 + rand(-2, 2)}%`;
      sp.style.animationDelay = `${rand(0, 2).toFixed(2)}s`;
      sp.style.fontSize = `${rand(20, 34) | 0}px`;
      fx.append(sp);
    });
    endingEl.classList.add('show');
    endingEl.setAttribute('aria-hidden', 'false');
    state.endingOpen = true;
    state.endFw = 0.2;
    Sound.fanfare();
    setTimeout(() => Sound.chord(72), 1000);
  }

  function hideEnding() {
    if (!state.endingOpen) return;
    state.endingOpen = false;
    endingEl.classList.remove('show');
    endingEl.setAttribute('aria-hidden', 'true');
  }

  function updatePillMarks() {
    $$('.pill').forEach((p) => p.classList.toggle('done', !!state.cleared[p.dataset.mode]));
  }

  $('#end-again').addEventListener('click', () => { Sound.unlock(); startMode(true); });
  $('#end-other').addEventListener('click', () => {
    Sound.unlock();
    const i = LEVEL_MODES.indexOf(state.mode);
    const order = [1, 2, 3].map((k) => LEVEL_MODES[(i + k) % LEVEL_MODES.length]);
    setMode(order.find((mm) => !state.cleared[mm]) || order[0]);
  });

  function popCleared() {
    const { cx, cy, R } = state;
    state.popActive = false;
    Sound.fanfare();
    scheduleFireworks(state.sleep ? 1 : 4);
    doFlash(50, 0.7);
    doShake(8);
    addWave(cx, cy, R * 0.1, R * 1.2, 50, 0.9, 6);
    toast(t('levelClear', state.level), 1800);
    state.transition = 2.4;
    state.onEnd = nextLevel;
  }

  function onHit(b, vn, rad, ring) {
    const { cx, cy, R } = state;
    const sp = Math.hypot(b.vx, b.vy);
    const minV = R * (state.sleep ? 0.6 : 0.85), maxV = R * 3.6;
    if (sp > 0 && sp < minV) { b.vx *= minV / sp; b.vy *= minV / sp; }
    else if (sp > maxV) { b.vx *= maxV / sp; b.vy *= maxV / sp; }
    if (vn < R * 0.12) return;

    const a = Math.atan2(b.y - cy, b.x - cx);
    const hue = ring ? ring.hue : b.hue;
    if (state.hits.length > 60) state.hits.shift();
    state.hits.push({ a, rad, hue, life: 1 });
    const nSpark = state.sleep ? 2 : state.balls.length > 30 ? 2 : 7;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    const str = clamp(vn / (R * 2.2), 0, 1);
    sparks(px, py, a, hue, nSpark);
    Sound.hit(str);
    // 果冻挤压 + 冲击波 + 轻微震屏
    b.sq = 0.1 + 0.25 * str;
    b.sqv = 0;
    b.sqA = a;
    b.wob = Math.max(b.wob, 0.03 + 0.05 * str);
    if (str > 0.3 && state.balls.length < 12) addWave(px, py, b.r * 0.6, b.r * 3.5, hue, 0.45, 2.5);
    if (str > 0.55 && state.balls.length < 4) doShake(2.5 * str);

    if (state.mode === 'grow') grow(b, ring ? null : a);
    else if (state.mode === 'split') split(b);
  }

  function grow(b, hitAngle) {
    const { R, cx, cy } = state;
    if (b.dead || state.transition) return;
    state.score++;
    let steps = 1;
    const z = state.zone;
    if (z && hitAngle != null && Math.abs(angDiff(hitAngle, z.a)) < z.span / 2) {
      // 撞中金色区域：成长 ×3 + 连击得分，区域移位
      steps = 3;
      addScore(10, cx + Math.cos(hitAngle) * R * 0.85, cy + Math.sin(hitAngle) * R * 0.85, 48);
      Sound.chime();
      burst(cx + Math.cos(hitAngle) * R, cy + Math.sin(hitAngle) * R, 48, 14);
      let na = z.a;
      while (Math.abs(angDiff(na, z.a)) < 1.2) na = rand(0, TAU);
      z.a = na;
      z.t = 0;
    }
    checkBest();
    b.hue = hmod(b.hue + 14 * steps);
    growBy(b, R * 0.013 * steps * (1 - 0.02 * (state.level - 1))); // 越往后长得越慢
  }

  function growBy(b, amount) {
    const R = state.R;
    b.r = Math.min(b.r + amount, R);
    if (b.r < R * 0.955 || state.transition) return;
    b.dead = true;
    burst(state.cx, state.cy, b.hue, 0, b.r);
    addWave(state.cx, state.cy, b.r * 0.9, R * 1.5, b.hue, 1.1, 8);
    doFlash(b.hue, 1);
    doShake(12);
    scheduleFireworks(state.sleep ? 2 : 6);
    Sound.fanfare();
    toast(t('filled') + (state.sleep ? '' : ' 🎆'), 2000);
    state.transition = 2.8;
    state.onEnd = nextLevel;
  }

  function split(b) {
    state.score++;
    checkBest();
    if (state.balls.length < maxBalls() && Math.random() < 0.28) {
      addBall(b.x, b.y, b.vx, b.vy, b.r, hmod(b.hue + rand(25, 70)), true);
    }
  }

  function addBall(x, y, vx, vy, r, hue, rotate) {
    if (rotate) {
      const ang = rand(0.35, 1.1) * (Math.random() < 0.5 ? -1 : 1);
      const c = Math.cos(ang), s = Math.sin(ang);
      [vx, vy] = [vx * c - vy * s, vx * s + vy * c];
    }
    if (state.balls.length >= maxBalls()) state.balls.shift();
    state.balls.push(makeBall(x, y, vx, vy, r, hue));
    // 里程碑
    const n = state.balls.length;
    const next = (state.milestone + 1) * 25;
    if (n >= next && next <= maxBalls()) {
      state.milestone++;
      if (!state.sleep) { toast(t('milestone', next), 1100); Sound.fanfare(); }
      addScore(next, state.cx, state.cy - state.R * 0.3, 280, false);
    }
  }

  function breakRing(ring) {
    const { cx, cy, R } = state;
    ring.broken = true;
    ring.fade = 0;
    shatterRing(ring);
    addWave(cx, cy, ring.r, ring.r * 1.25, ring.hue, 0.6, ring.w * 2);
    doShake(4);
    doFlash(ring.hue, 0.25);
    const a = Math.atan2(state.balls[0] ? state.balls[0].y - cy : -1, state.balls[0] ? state.balls[0].x - cx : 0);
    addScore(10 * state.level, cx + Math.cos(a) * ring.r, cy + Math.sin(a) * ring.r, ring.hue);
    const n = state.sleep ? 10 : 24;
    for (let i = 0; i < n; i++) {
      const th = rand(0, TAU);
      const s = rand(R * 0.1, R * 0.6) * (state.sleep ? 0.5 : 1);
      addParticle({
        x: cx + Math.cos(th) * ring.r, y: cy + Math.sin(th) * ring.r,
        vx: Math.cos(th) * s - Math.sin(th) * ring.spin * ring.r * 0.5,
        vy: Math.sin(th) * s + Math.cos(th) * ring.spin * ring.r * 0.5,
        life: rand(0.5, 1), max: 1, hue: ring.hue, size: rand(1.5, 3), g: 0.3,
      });
    }
    const idx = state.rings.indexOf(ring);
    Sound.chord(62 + (idx % 5) * 2 + Math.min(state.level, 6));

    if (state.rings.every((r) => r.broken)) {
      // 速度奖励：低于标准用时的每秒 +10 分
      const par = 8 + 3 * state.rings.length;
      const bonus = Math.max(0, Math.round(par - state.levelTime)) * 10;
      if (bonus > 0) addScore(bonus, null, null, 48, false);
      toast(t('levelClear', state.level) + (bonus > 0 ? '\n' + t('timeBonus', bonus) : ''), 1700);
      Sound.fanfare();
      scheduleFireworks(state.sleep ? 1 : 3);
      doFlash(ring.hue, 0.8);
      doShake(8);
      addWave(cx, cy, R * 0.15, R * 1.15, ring.hue, 0.9, 6);
      state.transition = 2.1;
      state.onEnd = nextLevel;
    }
  }

  /* ====================================================================
   * 星星 & 道具
   * ==================================================================== */
  const STAR_HUE = { star: 48, slow: 190, wide: 320, grow: 130, burst: 280, bomb: 15 };

  function spawnStar() {
    const { cx, cy, R, mode } = state;
    let maxR = R * 0.82;
    if (mode === 'rings') {
      const a = state.rings.find((r) => !r.broken);
      if (a) maxR = a.r - a.w - state.ringBallR * 2.5;
    }
    const sr = R * 0.035;
    if (maxR < sr * 2) return;
    const roll = Math.random();
    let type = 'star';
    if (mode === 'rings') type = roll < 0.6 ? 'star' : roll < 0.8 ? 'slow' : 'wide';
    else if (mode === 'grow') type = roll < 0.7 ? 'star' : 'grow';
    else if (mode === 'pop') type = roll < 0.55 ? 'star' : 'bomb';
    else type = roll < 0.7 ? 'star' : 'burst';
    for (let k = 0; k < 10; k++) {
      const th = rand(0, TAU), d = Math.sqrt(Math.random()) * (maxR - sr);
      const x = cx + Math.cos(th) * d, y = cy + Math.sin(th) * d;
      if (state.balls.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + sr * 4)) {
        state.stars.push({ x, y, r: sr, type, phase: rand(0, 6), life: 12, born: 0 });
        return;
      }
    }
  }

  function collectStar(s, b) {
    const { R } = state;
    const hue = STAR_HUE[s.type];
    burst(s.x, s.y, hue, 18);
    addWave(s.x, s.y, s.r, s.r * 5, hue, 0.5, 3);
    Sound.chime();
    switch (s.type) {
      case 'star':
        addScore(25, s.x, s.y, hue);
        break;
      case 'slow':
        state.slowT = 5;
        toast(t('slow'), 900);
        addScore(10, s.x, s.y, hue);
        break;
      case 'wide': {
        const a = state.rings.find((r) => !r.broken);
        if (a) a.gap = Math.min(a.gap * 1.5, TAU * 0.4);
        toast(t('wide'), 900);
        addScore(10, s.x, s.y, hue);
        break;
      }
      case 'grow':
        toast(t('growUp'), 900);
        addScore(15, s.x, s.y, hue);
        growBy(b, R * 0.06);
        break;
      case 'bomb':
        toast(t('boom'), 900);
        addScore(15, s.x, s.y, hue);
        doShake(7);
        doFlash(hue, 0.35);
        addWave(s.x, s.y, s.r, R * 0.38, hue, 0.6, 6);
        for (const o of state.balls) {
          const d = Math.hypot(o.x - s.x, o.y - s.y);
          if (!o.dead && d < R * 0.34) state.popQueue.push({ b: o, t: d / (R * 1.4) });
        }
        break;
      case 'burst':
        toast(t('burst'), 900);
        addScore(15, s.x, s.y, hue);
        for (let i = 0; i < 5; i++) {
          const [vx, vy] = randomVel();
          addBall(s.x, s.y, vx, vy, R * 0.028, hmod(hue + i * 25), false);
        }
        break;
    }
  }

  function updateStars(dt) {
    state.starTimer -= dt;
    const cap = state.mode === 'split' ? 3 : 2;
    if (state.starTimer <= 0 && !state.transition) {
      if (state.stars.length < cap) spawnStar();
      state.starTimer = rand(4, 7) * (state.sleep ? 1.6 : 1);
    }
    for (const s of state.stars) {
      s.phase += dt;
      s.born = Math.min(1, s.born + dt * 3);
      s.life -= dt;
      if (s.life <= 0) continue;
      for (const b of state.balls) {
        if (!b.dead && Math.hypot(b.x - s.x, b.y - s.y) < b.r + s.r) {
          s.life = 0;
          collectStar(s, b);
          break;
        }
      }
    }
    state.stars = state.stars.filter((s) => s.life > 0);
  }

  /* ====================================================================
   * 粒子 / 特效
   * ==================================================================== */
  function addParticle(p) {
    if (state.particles.length >= MAX_PARTICLES) state.particles.shift();
    state.particles.push(p);
  }

  function addWave(x, y, r0, r1, hue, max = 0.6, w = 3) {
    if (state.waves.length > 40) state.waves.shift();
    state.waves.push({ x, y, r0, r1, hue, max, w, t: 0 });
  }

  function doShake(a) { if (!state.sleep && !reduceMotion) state.shake = Math.max(state.shake, a); }
  function doFlash(hue, a) { if (!state.sleep) { state.flash = Math.max(state.flash, a); state.flashHue = hue; } }

  // 圆环碎裂成弧形碎片，向外飞散并旋转
  function shatterRing(ring) {
    const n = state.sleep ? 8 : 14;
    const a0 = ring.rot + ring.gap, span = (TAU - ring.gap) / n;
    const k = state.sleep ? 0.4 : 1;
    for (let i = 0; i < n; i++) {
      const s0 = a0 + i * span;
      state.shards.push({
        a0: s0, a1: s0 + span * 0.86, r: ring.r, w: ring.w, hue: ring.hue,
        d: 0, v: rand(0.25, 0.7) * state.R * k, fall: 0, fv: 0,
        rot: 0, rv: rand(-4, 4) * k, life: 1,
      });
    }
  }

  function sparks(x, y, a, hue, n) {
    const R = state.R;
    for (let i = 0; i < n; i++) {
      const th = a + Math.PI + rand(-1.1, 1.1);
      const s = rand(R * 0.2, R * 0.9) * (state.sleep ? 0.4 : 1);
      addParticle({ x, y, vx: Math.cos(th) * s, vy: Math.sin(th) * s, life: rand(0.25, 0.55), max: 0.55, hue: hmod(hue + rand(-20, 20)), size: rand(1, 2.4), g: 0.2 });
    }
  }

  // 从一点（或一个圆周 rad）向外爆开
  function burst(x, y, hue, n, rad = 0) {
    const R = state.R;
    if (!n) n = state.sleep ? 40 : 90;
    const k = state.sleep ? 0.45 : 1;
    for (let i = 0; i < n; i++) {
      const th = rand(0, TAU);
      const s = rand(R * 0.2, rad ? R * 1.2 : R * 0.6) * k;
      addParticle({
        x: x + Math.cos(th) * rad, y: y + Math.sin(th) * rad,
        vx: Math.cos(th) * s, vy: Math.sin(th) * s,
        life: rand(0.6, 1.3), max: 1.3, hue: hmod(hue + rand(-30, 30)), size: rand(1.5, 3.5), g: 0.4,
      });
    }
  }

  function firework(x, y, hue) {
    const R = state.R;
    const n = state.sleep ? 28 : 64;
    const k = state.sleep ? 0.45 : 1;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU + rand(-0.05, 0.05);
      const s = rand(R * 0.25, R * 0.75) * k;
      addParticle({ x, y, vx: Math.cos(th) * s, vy: Math.sin(th) * s, life: rand(1, 1.6) * (state.sleep ? 1.5 : 1), max: 2.4, hue: hmod(hue + rand(-25, 25)), size: rand(1.8, 3.2), g: state.sleep ? 0.1 : 0.35, drag: 0.985 });
    }
    addWave(x, y, 2, R * 0.25, hue, 0.6, 2);
    if (!state.sleep) Sound.tone(84 + Math.floor(rand(0, 5)) * 2, 0.35, 0, 0.6);
  }

  function scheduleFireworks(count) {
    const { cx, cy, R } = state;
    for (let i = 0; i < count; i++) {
      state.fw.push({ t: i * (state.sleep ? 0.6 : 0.28), x: cx + rand(-0.5, 0.5) * R, y: cy + rand(-0.55, 0.25) * R, hue: rand(0, 360) });
    }
  }

  /* ====================================================================
   * 更新
   * ==================================================================== */
  function update(dt) {
    const timeScale = settings.speed * (state.sleep ? 0.55 : 1);
    const sdt = dt * timeScale;

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; updateCombo(false); }
    }
    if (state.slowT > 0) state.slowT -= dt;

    if (state.mode === 'rings') {
      if (!state.transition) state.levelTime += dt;
      if (!state.dragging) state.playerSpin *= Math.exp(-1.6 * dt);
      const mul = (state.slowT > 0 ? 0.3 : 1) * (state.sleep ? 0.5 : 1);
      for (const r of state.rings) {
        r.t += dt;
        r.introT += dt;
        r.intro = r.introT <= 0 ? 0 : easeOutBack(clamp(r.introT / 0.55, 0, 1));
        let spin = r.spin;
        if (r.kind === 'flip') spin *= Math.cos(r.t * 0.9);
        else if (r.kind === 'wave') spin *= 1 + 0.9 * Math.sin(r.t * 1.7);
        if (!state.dragging) r.rot += (spin * mul + state.playerSpin) * dt;
        r.flash = Math.max(0, r.flash - dt * 4);
        if (r.broken) r.fade = Math.max(0, r.fade - dt * 2.5);
      }
    }
    if (state.zone) state.zone.t += dt;

    if (state.hold > 0) {
      state.hold -= dt; // 开局短暂停顿，等小球和圆环入场动画
    } else {
      const sub = timeScale > 1.3 ? 8 : SUBSTEPS;
      const h = sdt / sub;
      for (let s = 0; s < sub; s++) step(h);
    }

    updateStars(sdt);

    const balls = state.balls;
    const base = balls.length > 40 ? 4 : balls.length > 12 ? 7 : 12;
    const tl = state.sleep ? base + 6 : base;
    for (const b of balls) {
      b.trail.push({ x: b.x, y: b.y });
      while (b.trail.length > tl) b.trail.shift();
      if (b.born < 1) b.born = Math.min(1, b.born + dt * 3.5);
      if (b.sq !== 0 || b.sqv !== 0) { // 阻尼弹簧 → 果冻回弹
        b.sqv += (-650 * b.sq - 14 * b.sqv) * dt;
        b.sq += b.sqv * dt;
        if (Math.abs(b.sq) < 0.003 && Math.abs(b.sqv) < 0.05) { b.sq = 0; b.sqv = 0; }
      }
      b.wob *= Math.exp(-2.5 * dt);
    }
    if (state.popQueue.length) {
      for (const q of state.popQueue) { q.t -= dt; if (q.t <= 0) popBall(q.b); }
      state.popQueue = state.popQueue.filter((q) => q.t > 0);
    }
    if (balls.some((b) => b.dead)) state.balls = balls.filter((b) => !b.dead);
    if (state.mode === 'pop' && state.popActive && state.balls.length === 0) popCleared();
    state.runTime += dt;
    if (state.endingOpen) {
      state.endFw -= dt;
      if (state.endFw <= 0) { scheduleFireworks(state.sleep ? 1 : 2); state.endFw = state.sleep ? 2 : 0.9; }
    }

    const g = settings.gravity * state.R * 1.6;
    const ps = state.particles;
    let j = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      const drag = p.drag || 0.96;
      p.vx *= drag; p.vy *= drag;
      p.vy += g * (p.g || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      ps[j++] = p;
    }
    ps.length = j;

    for (const ht of state.hits) ht.life -= dt * (state.sleep ? 1.2 : 2.5);
    state.hits = state.hits.filter((ht) => ht.life > 0);
    for (const rp of state.ripples) rp.life -= dt * 2;
    state.ripples = state.ripples.filter((rp) => rp.life > 0);
    for (const f of state.floats) { f.life -= dt * 1.2; f.y -= state.R * 0.15 * dt; }
    state.floats = state.floats.filter((f) => f.life > 0);

    for (const wv of state.waves) wv.t += dt;
    state.waves = state.waves.filter((wv) => wv.t < wv.max);
    const sg = state.R * 0.4;
    for (const s of state.shards) {
      s.d += s.v * dt;
      s.v *= Math.exp(-2.5 * dt);
      s.fv += sg * dt;
      s.fall += s.fv * dt;
      s.rot += s.rv * dt;
      s.life -= dt * (state.sleep ? 0.7 : 1.1);
    }
    state.shards = state.shards.filter((s) => s.life > 0);
    for (const d of state.dust) d.a += d.sp * dt;

    for (const f of state.fw) {
      f.t -= dt;
      if (f.t <= 0) firework(f.x, f.y, f.hue);
    }
    state.fw = state.fw.filter((f) => f.t > 0);

    if (state.transition > 0) {
      state.transition -= dt;
      if (state.transition <= 0) {
        state.transition = 0;
        const fn = state.onEnd;
        state.onEnd = null;
        if (fn) fn();
      }
    }
    updateHUD();
  }

  // 与暂停无关、按真实时间推进：呼吸引导 + 睡眠定时
  const breathEl = $('#breath');
  let breathPhase = '';
  function realtime(dt) {
    state.clock += dt;
    state.shake *= Math.exp(-10 * dt);
    state.flash = Math.max(0, state.flash - dt * 2.2);
    state.breathT = (state.breathT + dt) % (BREATH_IN + BREATH_OUT);
    const ph = state.breathT < BREATH_IN ? 'inhale' : 'exhale';
    if (ph !== breathPhase) { breathPhase = ph; breathEl.textContent = t(ph); }

    if (state.sleepEnd) {
      const left = (state.sleepEnd - Date.now()) / 1000;
      timerLeftEl.textContent = left > 0 ? `⏾ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : '';
      Sound.setFade(clamp(left / 60, 0, 1)); // 最后 60 秒渐弱
      if (left <= 0) enterNight();
    }
  }

  // 0..1 的呼吸曲线（缓入缓出）
  function breathValue() {
    const x = state.breathT;
    const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));
    return x < BREATH_IN ? ease(x / BREATH_IN) : 1 - ease((x - BREATH_IN) / BREATH_OUT);
  }

  /* ====================================================================
   * 渲染
   * ==================================================================== */
  function drawRing(r, active) {
    const { cx, cy } = state;
    if (r.intro <= 0) return;
    let alpha = clamp(r.introT / 0.3, 0, 1), rad = r.r * r.intro;
    if (r.broken) {
      if (r.fade <= 0) return;
      alpha *= r.fade;
      rad = r.r * (1 + (1 - r.fade) * 0.12);
    }
    const a0 = r.rot + r.gap, a1 = r.rot + TAU;
    const glowW = r.kind === 'wave' ? r.w * (3.4 + Math.sin(r.t * 1.7) * 1.5) : r.w * 3.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = col(r.hue, 100, 60, (active ? 0.3 + 0.12 * Math.sin(state.clock * 5) : 0.12) * alpha + r.flash * 0.35);
    ctx.lineWidth = glowW;
    ctx.beginPath(); ctx.arc(cx, cy, rad, a0, a1); ctx.stroke();
    ctx.strokeStyle = col(r.hue, 100, 68 + r.flash * 22, alpha * (active ? 1 : 0.6));
    ctx.lineWidth = r.w;
    ctx.beginPath(); ctx.arc(cx, cy, rad, a0, a1); ctx.stroke();
    if (r.kind === 'flip') { // 双线标记“往返摆动”环
      ctx.lineWidth = Math.max(1, r.w * 0.35);
      ctx.strokeStyle = col(r.hue, 100, 75, alpha * 0.7);
      ctx.beginPath(); ctx.arc(cx, cy, rad - r.w * 1.6, a0 + 0.05, a1 - 0.05); ctx.stroke();
    }
    // 当前要突破的圆环：缺口两端发光，提示“出口”
    if (active && !r.broken) {
      for (const ea of [a0, a1]) glow(cx + Math.cos(ea) * rad, cy + Math.sin(ea) * rad, r.w * 4.5, r.hue, 0.9 * alpha);
    }
  }

  // 霓虹球体：果冻挤压 + 大球表面波动 + 高光
  function drawBall(b) {
    const r = b.r * (b.born < 1 ? Math.max(0, easeOutBack(b.born)) : 1);
    if (r <= 0.3) return;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.sqA);
    const sq = clamp(b.sq, -0.35, 0.35);
    ctx.scale(1 - sq, 1 + sq * 0.7);
    const ca = Math.cos(-b.sqA), sa = Math.sin(-b.sqA);
    const lx = (-0.35 * ca + 0.35 * sa) * r, ly = (-0.35 * sa - 0.35 * ca) * r; // 世界坐标左上方的高光
    const g = ctx.createRadialGradient(lx, ly, r * 0.05, 0, 0, r);
    g.addColorStop(0, col(b.hue + 30, 100, 92));
    g.addColorStop(0.45, col(b.hue, 100, 62));
    g.addColorStop(1, col(b.hue - 35, 100, 38));
    ctx.fillStyle = g;
    ctx.beginPath();
    if (r > 14 && b.wob > 0.003) {
      const N = 44, tt = state.clock;
      for (let i = 0; i <= N; i++) {
        const th = (i / N) * TAU;
        const rr = r * (1 + b.wob * Math.sin(5 * th + tt * 9) + b.wob * 0.5 * Math.sin(3 * th - tt * 6));
        ctx.lineTo(Math.cos(th) * rr, Math.sin(th) * rr);
      }
      ctx.closePath();
    } else {
      ctx.arc(0, 0, r, 0, TAU);
    }
    ctx.fill();
    if (r > 6) {
      ctx.strokeStyle = col(b.hue + 60, 100, 85, 0.35);
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.stroke();
    }
    if (r > 4) {
      ctx.fillStyle = `rgba(255,255,255,${state.sleep ? 0.25 : 0.55})`;
      ctx.beginPath();
      ctx.ellipse(lx * 0.85, ly * 0.85, r * 0.22, r * 0.12, Math.atan2(ly, lx) + Math.PI / 2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStar(s) {
    const a = clamp(Math.min(s.life, s.born), 0, 1);
    const hue = STAR_HUE[s.type];
    const r = s.r * (1 + 0.12 * Math.sin(s.phase * 5)) * (0.4 + 0.6 * s.born);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = col(hue, 100, 60, 0.16 * a);
    ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(s.phase * 0.8);
    ctx.fillStyle = ctx.strokeStyle = col(hue, 100, 70, a);
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (s.type === 'star') {
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? r * 0.45 : r;
        const th = (i / 10) * TAU - Math.PI / 2;
        ctx.lineTo(Math.cos(th) * rr, Math.sin(th) * rr);
      }
      ctx.closePath(); ctx.fill();
    } else if (s.type === 'slow') {
      for (let i = 0; i < 3; i++) {
        const th = (i / 3) * Math.PI;
        ctx.moveTo(Math.cos(th) * r, Math.sin(th) * r);
        ctx.lineTo(-Math.cos(th) * r, -Math.sin(th) * r);
      }
      ctx.stroke();
    } else if (s.type === 'wide') {
      ctx.arc(0, 0, r * 0.8, 0.7, TAU - 0.7); ctx.stroke();
    } else if (s.type === 'bomb') {
      ctx.arc(0, 0, r * 0.55, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const th = (i / 8) * TAU;
        ctx.moveTo(Math.cos(th) * r * 0.72, Math.sin(th) * r * 0.72);
        ctx.lineTo(Math.cos(th) * r * 1.08, Math.sin(th) * r * 1.08);
      }
      ctx.stroke();
    } else if (s.type === 'grow') {
      ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    } else {
      for (let i = 0; i < 5; i++) {
        const th = (i / 5) * TAU;
        ctx.moveTo(Math.cos(th) * r * 0.7 + r * 0.28, Math.sin(th) * r * 0.7);
        ctx.arc(Math.cos(th) * r * 0.7, Math.sin(th) * r * 0.7, r * 0.28, 0, TAU);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    const { W, H, cx, cy, R } = state;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(bgCanvas, 0, 0, W, H);

    // 缓慢旋转、闪烁的星尘
    for (const d of state.dust) {
      const x = cx + Math.cos(d.a) * d.d, y = cy + Math.sin(d.a) * d.d;
      const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(state.clock * d.tw + d.ph));
      ctx.fillStyle = `rgba(210,215,255,${tw * d.al})`;
      ctx.fillRect(x, y, d.s, d.s);
    }

    ctx.save();
    if (state.shake > 0.3) ctx.translate(rand(-1, 1) * state.shake, rand(-1, 1) * state.shake);

    // 舞台底色
    ctx.fillStyle = state.sleep ? state.sleepGrad : state.arenaGrad;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();

    ctx.globalCompositeOperation = 'lighter';

    // 旋转的彩虹霓虹边框（连击越高越亮）
    const comboBoost = state.sleep ? 0 : Math.min(state.combo, 8) / 8;
    let rim;
    if (ctx.createConicGradient) {
      rim = ctx.createConicGradient(state.clock * 0.35, cx, cy);
      const hs = state.sleep ? [220, 250, 205, 240, 220] : [320, 260, 200, 170, 280, 320];
      hs.forEach((h, i) => rim.addColorStop(i / (hs.length - 1), col(h, 100, 60, 1)));
    } else {
      rim = col(260, 100, 60, 1);
    }
    ctx.strokeStyle = rim;
    ctx.globalAlpha = (state.sleep ? 0.1 : 0.16) + comboBoost * 0.3;
    ctx.lineWidth = 12 + comboBoost * 12;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.globalAlpha = state.sleep ? 0.4 : 0.75;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (state.sleep) {
      const bv = breathValue();
      ctx.strokeStyle = `rgba(140,160,255,${0.05 + 0.16 * bv})`;
      ctx.lineWidth = 3 + 14 * bv;
      ctx.beginPath(); ctx.arc(cx, cy, R + 3 + 8 * bv, 0, TAU); ctx.stroke();
    }

    // 成长模式：金色目标区
    if (state.zone) {
      const z = state.zone;
      const pulse = 0.6 + 0.4 * Math.sin(state.clock * 4);
      const pop = Math.min(1, z.t * 3);
      ctx.lineCap = 'round';
      ctx.strokeStyle = col(48, 100, 60, 0.25 * pulse * pop);
      ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(cx, cy, R, z.a - z.span / 2, z.a + z.span / 2); ctx.stroke();
      ctx.strokeStyle = col(44, 100, 56, 0.95 * pop);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, R, z.a - z.span / 2, z.a + z.span / 2); ctx.stroke();
    }

    ctx.lineCap = 'round';
    for (const ht of state.hits) {
      const span = 0.16 + (1 - ht.life) * 0.22;
      ctx.strokeStyle = col(ht.hue, 100, 60, ht.life * (state.sleep ? 0.5 : 0.9));
      ctx.lineWidth = 2 + 7 * ht.life;
      ctx.beginPath(); ctx.arc(cx, cy, ht.rad, ht.a - span, ht.a + span); ctx.stroke();
    }

    const activeRing = state.rings.find((r) => !r.broken);
    for (const r of state.rings) drawRing(r, r === activeRing);

    // 圆环碎片
    ctx.lineCap = 'round';
    for (const s of state.shards) {
      const mid = (s.a0 + s.a1) / 2;
      const mx = cx + Math.cos(mid) * s.r, my = cy + Math.sin(mid) * s.r;
      ctx.save();
      ctx.translate(mx + Math.cos(mid) * s.d, my + Math.sin(mid) * s.d + s.fall);
      ctx.rotate(s.rot);
      ctx.translate(-mx, -my);
      ctx.strokeStyle = col(s.hue, 100, 60, 0.3 * s.life);
      ctx.lineWidth = s.w * 3.5;
      ctx.beginPath(); ctx.arc(cx, cy, s.r, s.a0, s.a1); ctx.stroke();
      ctx.strokeStyle = col(s.hue, 100, 82, s.life);
      ctx.lineWidth = s.w;
      ctx.stroke();
      ctx.restore();
    }

    // 冲击波
    for (const wv of state.waves) {
      const k = wv.t / wv.max, e = 1 - Math.pow(1 - k, 3);
      ctx.strokeStyle = col(wv.hue, 100, 70, (1 - k) * (state.sleep ? 0.35 : 0.85));
      ctx.lineWidth = wv.w * (1 - k) + 0.5;
      ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.r0 + (wv.r1 - wv.r0) * e, 0, TAU); ctx.stroke();
    }

    for (const rp of state.ripples) {
      ctx.strokeStyle = `rgba(255,255,255,${rp.life * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, (1 - rp.life) * R * 0.18 + 4, 0, TAU); ctx.stroke();
    }

    // 发光拖尾 + 球体辉光
    const many = state.balls.length > 40;
    for (const b of state.balls) {
      const tr = b.trail, n = tr.length;
      for (let i = 0; i < n - 1; i++) {
        const k = (i + 1) / n;
        glow(tr[i].x, tr[i].y, b.r * (0.7 + 1.1 * k), b.hue, k * (many ? 0.25 : 0.42) * b.born);
      }
      glow(b.x, b.y, b.r + Math.min(b.r * 1.6, R * 0.18), b.hue, (state.sleep ? 0.45 : 0.85) * b.born);
    }

    // 粒子：辉光点 + 速度拖影
    ctx.lineCap = 'round';
    for (const p of state.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      glow(p.x, p.y, p.size * 3.2, p.hue, a);
      const sp = Math.abs(p.vx) + Math.abs(p.vy);
      if (sp > R * 0.4) {
        ctx.strokeStyle = col(p.hue, 100, 80, a);
        ctx.lineWidth = p.size * 0.7;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
      }
    }

    ctx.globalCompositeOperation = 'source-over';

    for (const s of state.stars) drawStar(s);

    for (const b of state.balls) drawBall(b);

    // 飘字
    if (state.floats.length) {
      ctx.font = `800 ${Math.round(R * 0.07)}px -apple-system, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const f of state.floats) {
        const pop = 1 + 0.6 * Math.max(0, (f.life - 0.82) / 0.18); // 出现时弹一下
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(pop, pop);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = col(f.hue, 100, 60, clamp(f.life, 0, 1) * 0.5);
        ctx.fillText(f.text, 0, 1.5);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = col(f.hue, 100, 82, clamp(f.life, 0, 1));
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }
    }

    // 全屏闪光
    if (state.flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = col(state.flashHue, 100, 60, state.flash * 0.3);
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // 睡眠定时最后一分钟：画面渐暗
    if (state.sleepEnd && Sound.fade < 1) {
      ctx.fillStyle = `rgba(0,0,0,${(1 - Sound.fade) * 0.92})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ====================================================================
   * 尺寸 / Retina
   * ==================================================================== */
  function resize() {
    const rect = stage.getBoundingClientRect();
    const W = Math.max(1, rect.width), H = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const R = Math.max(10, Math.min(W * 0.45, H * 0.47));
    const cx = W / 2, cy = H / 2;
    if (state.R) {
      const k = R / state.R;
      const ox = state.cx, oy = state.cy;
      const map = (o) => { o.x = cx + (o.x - ox) * k; o.y = cy + (o.y - oy) * k; };
      for (const b of state.balls) { map(b); b.vx *= k; b.vy *= k; b.r *= k; b.trail = []; }
      for (const s of state.stars) { map(s); s.r *= k; }
      for (const r of state.rings) { r.r *= k; r.w *= k; }
      for (const ht of state.hits) ht.rad *= k;
      state.ringBallR *= k;
      state.particles = [];
      state.ripples = [];
      state.floats = [];
      state.waves = [];
      state.shards = [];
    }
    Object.assign(state, { W, H, cx, cy, R });

    const ag = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    ag.addColorStop(0, 'rgba(60,80,170,0.10)');
    ag.addColorStop(0.75, 'rgba(30,25,70,0.08)');
    ag.addColorStop(1, 'rgba(140,80,255,0.14)');
    state.arenaGrad = ag;
    const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    sg.addColorStop(0, 'rgba(30,40,80,0.14)');
    sg.addColorStop(1, 'rgba(50,50,100,0.10)');
    state.sleepGrad = sg;
    const far = Math.hypot(W, H) * 0.55;
    state.dust = Array.from({ length: 70 }, () => ({
      a: rand(0, TAU), d: Math.sqrt(Math.random()) * far, s: rand(0.6, 1.8),
      tw: rand(0.5, 2.5), ph: rand(0, TAU), al: rand(0.25, 0.8), sp: rand(0.004, 0.015),
    }));
    paintBackground();
    render();
  }

  /* ====================================================================
   * UI
   * ==================================================================== */
  const hudEls = { score: $('#score'), best: $('#best'), balls: $('#balls'), level: $('#level') };
  const hudLast = {};
  function updateHUD() {
    const vals = { score: state.score, best: state.best[state.mode] || 0, balls: state.balls.length, level: state.mode === 'split' ? '∞' : `${state.level}/${MAX_LEVEL}` };
    for (const k in vals) {
      if (hudLast[k] !== vals[k]) {
        hudLast[k] = vals[k];
        hudEls[k].textContent = vals[k];
        if (k === 'score' && vals[k] > 0) {
          const now = performance.now();
          if (now - lastBump > 180) {
            lastBump = now;
            const el = hudEls.score;
            el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
          }
        }
      }
    }
  }
  let lastBump = 0;

  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(text, ms = 1400) {
    toastEl.textContent = text;
    toastEl.classList.remove('show');
    void toastEl.offsetWidth; // 重新触发入场动画
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    if (ms > 0) toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  const HINT_KEY = { rings: 'hintRings', grow: 'hintGrow', split: 'hintSplit', pop: 'hintPop' };
  const hintEl = $('#hint');
  let hintTimer = 0;
  function showHint() {
    hintEl.textContent = t(HINT_KEY[state.mode]);
    hintEl.classList.remove('hide');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.add('hide'), 6000);
  }

  function setPaused(p, silent = false) {
    state.paused = p;
    $('#btn-pause').classList.toggle('paused', p);
    if (p && !silent) toast(t('paused'), 0);
    else if (!p) toastEl.classList.remove('show');
  }

  function setMode(m) {
    if (m === state.mode) return;
    state.mode = m;
    const pills = $$('.pill');
    pills.forEach((p) => p.classList.toggle('active', p.dataset.mode === m));
    $('#modes').style.setProperty('--i', pills.findIndex((p) => p.dataset.mode === m));
    if (state.paused) setPaused(false);
    startMode(true);
  }

  function setSleep(on, announce = true) {
    state.sleep = on;
    store.set('sleep', on);
    document.body.classList.toggle('sleep', on);
    $('#btn-sleep').classList.toggle('on', on);
    breathPhase = '';
    if (state.W) paintBackground();
    if (on && state.mode === 'split' && state.balls.length > maxBalls()) state.balls.splice(0, state.balls.length - maxBalls());
    Sound.applyMix();
    Sound.syncAmbient();
    if (announce) toast(t(on ? 'sleepOn' : 'sleepOff'), 1600);
  }

  const timerLeftEl = $('#timer-left');
  function setTimer(min) {
    state.sleepMin = min;
    state.sleepEnd = min ? Date.now() + min * 60000 : 0;
    $$('[data-timer]').forEach((b) => b.classList.toggle('active', +b.dataset.timer === min));
    if (!min) { timerLeftEl.textContent = ''; Sound.setFade(1); }
    toast(min ? t('timerSet', min) : t('timerOff'), 1400);
    if (min && !state.sleep) setSleep(true, false);
  }

  const nightEl = $('#night');
  function enterNight() {
    state.sleepEnd = 0;
    state.night = true;
    timerLeftEl.textContent = '';
    $$('[data-timer]').forEach((b) => b.classList.toggle('active', +b.dataset.timer === 0));
    nightEl.classList.add('show');
    setPaused(true, true);
    Sound.setFade(0);
    setTimeout(() => { if (state.night && Sound.ctx) Sound.ctx.suspend(); }, 3000);
  }

  nightEl.addEventListener('click', () => {
    state.night = false;
    nightEl.classList.remove('show');
    Sound.unlock();
    Sound.setFade(1);
    setPaused(false);
  });

  $$('.pill').forEach((p) => p.addEventListener('click', () => setMode(p.dataset.mode)));
  $('#btn-pause').addEventListener('click', () => setPaused(!state.paused));
  $('#btn-restart').addEventListener('click', () => { if (state.paused) setPaused(false); startMode(true); });
  $('#btn-mute').addEventListener('click', (e) => {
    state.muted = !state.muted;
    e.currentTarget.classList.toggle('muted', state.muted);
    Sound.unlock();
    Sound.applyMix();
  });
  $('#btn-sleep').addEventListener('click', () => { Sound.unlock(); setSleep(!state.sleep); });

  const drawer = $('#drawer');
  $('#btn-settings').addEventListener('click', (e) => {
    const open = !drawer.classList.contains('open');
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    e.currentTarget.classList.toggle('on', open);
  });

  $$('[data-lang]').forEach((b) => {
    const pick = (e) => { e.stopPropagation(); applyLang(b.dataset.lang); };
    b.addEventListener('click', pick);
    b.addEventListener('touchend', (e) => e.stopPropagation());
  });
  $$('[data-timer]').forEach((b) => b.addEventListener('click', () => setTimer(+b.dataset.timer)));

  const ambBtn = $('#btn-amb');
  ambBtn.classList.toggle('on', state.ambience);
  ambBtn.addEventListener('click', () => {
    state.ambience = !state.ambience;
    store.set('ambience', state.ambience);
    ambBtn.classList.toggle('on', state.ambience);
    Sound.unlock();
    Sound.syncAmbient();
  });

  const sliders = $$('[data-setting]');
  function syncSlider(inp) {
    const key = inp.dataset.setting;
    settings[key] = parseFloat(inp.value);
    $(`#v-${key}`).textContent = key === 'balls' ? `×${settings[key]}` : settings[key].toFixed(2);
  }
  // 球数量变化后：重建当前关卡（保留分数和关卡数；成长模式只有一个球，不受影响）
  function rebuildForBalls() {
    if (state.started && state.mode !== 'grow' && !state.transition) startMode(false);
  }
  sliders.forEach((inp) => {
    inp.addEventListener('input', () => syncSlider(inp));
    if (inp.dataset.setting === 'balls') inp.addEventListener('change', rebuildForBalls);
    syncSlider(inp);
  });
  $('#btn-defaults').addEventListener('click', () => {
    const changed = settings.balls !== DEFAULTS.balls;
    sliders.forEach((inp) => { inp.value = DEFAULTS[inp.dataset.setting]; syncSlider(inp); });
    if (changed) rebuildForBalls();
  });

  /* ---------- 舞台触控：拖动/甩动/点击 ---------- */
  let ptr = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!state.started || e.target.closest('button')) return;
    Sound.ensure();
    if (drawer.classList.contains('open')) $('#btn-settings').click();
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    const now = performance.now();
    ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: now, t0: now, moved: false, v: 0 };
    if (state.mode === 'rings') { state.dragging = true; state.playerSpin = 0; }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const now = performance.now();
    const dx = e.clientX - ptr.lx;
    if (Math.abs(e.clientX - ptr.x0) > 8 || Math.abs(e.clientY - ptr.y0) > 8) ptr.moved = true;
    if (state.mode === 'rings' && !state.paused) {
      const k = 1 / (state.R * 0.7);
      for (const r of state.rings) r.rot += dx * k;
      const dtm = Math.max(1, now - ptr.lt);
      ptr.v = ptr.v * 0.5 + ((dx / dtm) * 1000) * 0.5;
      if (ptr.moved) hintEl.classList.add('hide');
    }
    ptr.lx = e.clientX;
    ptr.lt = now;
  });

  function endPointer(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    const now = performance.now();
    if (state.mode === 'rings') {
      state.dragging = false;
      if (now - ptr.lt < 90) state.playerSpin = clamp(ptr.v / (state.R * 0.7), -7, 7);
    }
    if (e.type === 'pointerup' && !ptr.moved && now - ptr.t0 < 350) {
      const rect = stage.getBoundingClientRect();
      tap(e.clientX - rect.left, e.clientY - rect.top);
    }
    ptr = null;
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  function tap(x, y) {
    if (state.paused) return;
    const { cx, cy, R } = state;
    state.ripples.push({ x, y, life: 1 });
    if (state.mode === 'grow') {
      const b = state.balls[0];
      if (!b) return;
      b.vy = Math.min(b.vy, 0) - R * 1.5;
      b.vx += rand(-0.3, 0.3) * R;
      if (state.sleep) Sound.tone(69, 0.25, 0, 1.5, true);
      else Sound.tone(81, 0.3, 0, 0.4);
      hintEl.classList.add('hide');
    } else if (state.mode === 'split') {
      const r = R * 0.028;
      const d = Math.hypot(x - cx, y - cy);
      if (d > R - r * 1.5) {
        const k = (R * 0.8) / d;
        x = cx + (x - cx) * k; y = cy + (y - cy) * k;
      }
      const [vx, vy] = randomVel();
      addBall(x, y, vx, vy, r, rand(0, 360), false);
      if (state.sleep) Sound.tone(PENTA_LOW[Math.floor(rand(5, PENTA_LOW.length))], 0.3, 0, 2, true);
      else Sound.tone(PENTA[Math.floor(rand(4, PENTA.length))], 0.4, 0, 0.5);
      hintEl.classList.add('hide');
    } else if (state.mode === 'pop') {
      let best = null, bd = Infinity;
      for (const b of state.balls) {
        if (b.dead) continue;
        const d = Math.hypot(b.x - x, b.y - y) - b.r;
        if (d < bd) { bd = d; best = b; }
      }
      if (!best || bd > Math.max(R * 0.06, 14)) return; // 留一点手指容差
      hintEl.classList.add('hide');
      chainPop(best);
    }
  }

  /* ---------- 防误触 ---------- */
  document.addEventListener('touchmove', (e) => {
    const tg = e.target;
    if (!(tg && tg.closest && tg.closest('input[type=range], .help-body'))) e.preventDefault();
  }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) =>
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.started && !state.paused && !state.night) setPaused(true);
  });

  /* ---------- 启动遮罩 ---------- */
  const startEl = $('#start');
  function begin() {
    Sound.unlock();
    if (state.started) return;
    state.started = true;
    startEl.classList.add('hide');
    setTimeout(() => startEl.remove(), 600);
    startMode(true);
    if (!store.get('seenHelp', false)) setTimeout(openHelp, 700); // 第一次玩自动弹出玩法说明
  }

  /* ---------- 玩法说明 ---------- */
  const HELP = {
    zh: {
      title: '怎么玩', close: '知道了',
      items: [
        ['◎', '破圈', '小球被关在一层层旋转的圆环里，每层都有一个缺口。左右拖动屏幕转动圆环，把缺口转到小球前面，小球穿过缺口，这层圆环就碎了。全部打碎就过关，越快过关奖励越多。'],
        ['●', '成长', '小球每撞一次墙就变大一点、换个颜色，填满整个圆就过关。点击屏幕让小球往上弹；撞到边上的金色弧线，会一下子长大三倍。'],
        ['⁂', '分裂', '小球撞墙时有机会一分为二。点击舞台可以放进新球（上限默认 100 个，可在参数里调），看着画面被彩球填满就好，很解压。'],
        ['◉', '消除', '舞台里有一大堆彩球。同色的球用力撞在一起会一起消失；点一个球，它和挨着的同色球会连锁爆掉。把彩球全部清空就通关，下一关球更多、颜色更多。'],
        ['🏆', '20 关', '破圈、成长、消除各有 20 关，越往后越难。打完第 20 关会看到通关结局，模式按钮上会亮起 ★。'],
        ['★', '星星与道具', '舞台里会冒出小图标，让球碰到就能拿到：★ 加分　❄ 圆环变慢　◠ 缺口变宽　＋ 小球变大　✸ 多 5 个球　✺ 炸掉附近的彩球'],
        ['×8', '连击', '短时间内连续得分会叠加倍率，最高 ×8，右上角会显示。'],
        ['☾', '助眠模式', '点底部的月亮按钮：颜色变柔和、节奏放慢，有呼吸引导和环境音。在参数面板里设睡眠定时，时间到会自动渐暗并停止。'],
      ],
    },
    en: {
      title: 'How to play', close: 'Got it',
      items: [
        ['◎', 'Break', 'The ball is trapped inside spinning rings, each with one gap. Drag left or right to turn the rings and line the gap up with the ball. When it slips through, the ring shatters. Break them all to clear the level; faster clears earn a bonus.'],
        ['●', 'Grow', 'Every wall hit makes the ball a little bigger and changes its colour. Fill the whole circle to win the round. Tap to make the ball jump; hitting the golden arc makes it grow 3× as fast.'],
        ['⁂', 'Split', 'Each bounce may split a ball in two. Tap the arena to drop in new balls (100 by default, adjustable in settings) and watch the circle fill with colour.'],
        ['◉', 'Pop', 'The arena is full of coloured balls. Same-coloured balls that crash together vanish, and tapping a ball pops it along with every touching ball of its colour. Clear them all to beat the level; each new level brings more balls and more colours.'],
        ['🏆', '20 levels', 'Break, Grow and Pop each have 20 levels that get harder as you go. Beat level 20 to see the ending, and the mode button earns a ★.'],
        ['★', 'Stars & power-ups', 'Little icons appear in the arena. Touch one with a ball to collect it: ★ points  ❄ slower rings  ◠ wider gap  ＋ bigger ball  ✸ 5 extra balls  ✺ blast nearby balls'],
        ['×8', 'Combo', 'Score again quickly to build a multiplier, up to ×8 (shown top right).'],
        ['☾', 'Sleep mode', 'Tap the moon: softer colours, a slower pace, a breathing guide and ambient sound. Set a sleep timer in settings and everything gently fades out.'],
      ],
    },
    de: {
      title: 'So geht’s', close: 'Verstanden',
      items: [
        ['◎', 'Ausbruch', 'Der Ball steckt in sich drehenden Ringen, jeder mit einer Lücke. Wische nach links oder rechts, um die Ringe zu drehen und die Lücke zum Ball zu bringen. Schlüpft er hindurch, zerspringt der Ring. Alle Ringe zerbrochen = Level geschafft; Schnelligkeit gibt Bonuspunkte.'],
        ['●', 'Wachsen', 'Bei jedem Aufprall wächst der Ball ein Stück und wechselt die Farbe. Füllt er den ganzen Kreis, ist die Runde gewonnen. Tippe, damit der Ball springt; trifft er den goldenen Bogen, wächst er dreimal so schnell.'],
        ['⁂', 'Teilen', 'Bei jedem Aufprall kann sich ein Ball teilen. Tippe in die Arena, um neue Bälle hinzuzufügen (standardmäßig bis zu 100, in den Einstellungen änderbar), und sieh zu, wie sich der Kreis mit Farbe füllt.'],
        ['◉', 'Platzen', 'Die Arena ist voller bunter Bälle. Gleichfarbige Bälle, die zusammenprallen, verschwinden; tippst du einen Ball an, platzt er mit allen berührenden Bällen seiner Farbe. Räum alle ab, um das Level zu schaffen; jedes neue Level bringt mehr Bälle und mehr Farben.'],
        ['🏆', '20 Level', 'Ausbruch, Wachsen und Platzen haben je 20 Level, die immer schwerer werden. Schaffst du Level 20, siehst du das Finale, und der Modus-Knopf bekommt einen ★.'],
        ['★', 'Sterne & Extras', 'In der Arena tauchen kleine Symbole auf. Berühre sie mit einem Ball: ★ Punkte  ❄ langsamere Ringe  ◠ breitere Lücke  ＋ größerer Ball  ✸ 5 Extra-Bälle  ✺ sprengt Bälle in der Nähe'],
        ['×8', 'Combo', 'Punkte kurz hintereinander erhöhen den Multiplikator, bis ×8 (oben rechts).'],
        ['☾', 'Schlafmodus', 'Tippe auf den Mond: sanftere Farben, ruhigeres Tempo, Atemführung und Klangteppich. Mit dem Schlaf-Timer in den Einstellungen blendet alles sanft aus.'],
      ],
    },
  };
  const HELP_COLORS = ['#ff5fb7', '#ffd34d', '#56c8ff', '#7dffb0', '#ffc94d', '#ffd34d', '#ffb347', '#a9b8ff'];
  const helpEl = $('#help');
  let helpWasPaused = false;

  function openHelp() {
    const h = HELP[lang] || HELP.en;
    $('#help-title').textContent = h.title;
    $('#help-close').textContent = h.close;
    const body = $('#help-body');
    body.textContent = '';
    h.items.forEach(([ico, name, text], i) => {
      const it = document.createElement('div');
      it.className = 'help-item';
      const ic = document.createElement('div');
      ic.className = 'help-ico';
      ic.textContent = ico;
      ic.style.color = HELP_COLORS[i];
      const tx = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.textContent = name;
      const p = document.createElement('p');
      p.textContent = text;
      tx.append(h3, p);
      it.append(ic, tx);
      body.append(it);
    });
    body.scrollTop = 0;
    helpWasPaused = state.paused;
    if (state.started && !state.paused) setPaused(true, true);
    helpEl.classList.add('show');
    helpEl.setAttribute('aria-hidden', 'false');
    store.set('seenHelp', true);
  }

  function closeHelp() {
    helpEl.classList.remove('show');
    helpEl.setAttribute('aria-hidden', 'true');
    if (state.started && !helpWasPaused) setPaused(false);
  }

  $('#help-close').addEventListener('click', closeHelp);
  helpEl.addEventListener('click', (e) => { if (e.target === helpEl) closeHelp(); });
  $('#btn-help').addEventListener('click', openHelp);
  const howtoBtn = $('#btn-howto');
  howtoBtn.addEventListener('click', (e) => { e.stopPropagation(); Sound.unlock(); openHelp(); });
  howtoBtn.addEventListener('touchend', (e) => e.stopPropagation());
  startEl.addEventListener('touchstart', () => Sound.unlock(), { passive: true });
  startEl.addEventListener('touchend', begin);
  startEl.addEventListener('click', begin);

  /* ---------- 启动 ---------- */
  applyLang(lang);
  updatePillMarks();
  setSleep(state.sleep, false);
  $$('[data-timer]').forEach((b) => b.classList.toggle('active', +b.dataset.timer === 0));

  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  resize();
  startMode(true);

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = Math.max(0, (now - last) / 1000);
    last = now;
    realtime(Math.min(raw, 1));
    if (state.night) return;
    if (!state.paused) update(Math.min(raw, 1 / 30));
    render();
  }
  requestAnimationFrame(frame);
})();
