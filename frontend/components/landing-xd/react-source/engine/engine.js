/* The motion engine: hero carousel, pinned section, cards, scrolling and the per-frame loop.
   React owns the markup and the invoice; this owns whatever changes sixty times a second,
   and reports discrete changes back through `emit` {nav, step, template, enter, landed}. */
import { F, N } from '../data/templates';
import { STORM } from '../data/storm';
import { calm, touch } from '../lib/env';
import { clamp, mix, mod, GLIDE, SOFT, IO } from '../lib/math';
import { front, back } from './papers';
import { createRenderer } from './renderer';
import logoUrl from '../assets/logo.png';

function $(id) {
  return document.getElementById(id);
}
function el(t, c, x) {
  var e = document.createElement(t);
  if (c) e.className = c;
  if (x != null) e.textContent = x;
  return e;
}

export function createEngine(invoice, emit) {
  var root = document.querySelector('.xd-reference') || document.documentElement,
    body = document.body,
    d = invoice;
  /* everything registered through listen/later is undone by destroy */
  var dead = false,
    raf = 0,
    timers = new Set(),
    off = new AbortController();
  function listen(t, type, fn, o) {
    t.addEventListener(type, fn, Object.assign({ signal: off.signal }, o));
  }
  function later(fn, ms) {
    var id = setTimeout(function () {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }

  var cvs = $('gl'),
    renderer = null,
    gl = null,
    P = null,
    vw = innerWidth,
    vh = innerHeight,
    pr = 1,
    D = 1500,
    TEX = innerWidth < 820 ? 640 : 800;
  var view = { vw: vw, vh: vh, pr: pr, D: D, now: 0, rows: d.items.length };
  var fr = F.map(function () {
      return document.createElement('canvas');
    }),
    bk = F.map(function () {
      return document.createElement('canvas');
    }),
    logo = new Image(),
    fallback = null;

  /* ---------- hero state ---------- */
  var pos = 1,
    target = 1,
    shown = -1,
    tw = null,
    rev = null,
    last = 0,
    now = 0,
    entered = false,
    born = 0,
    touched = 0,
    autoOn = !calm,
    drag = null,
    heroH = vh,
    U = 1,
    spread = 1,
    cxA,
    cyA,
    phone = false,
    sv = 0,
    prevY = scrollY,
    dv = 0,
    printAt = -1e9,
    stampAt = -1e9;
  var SL = [
    [0, 0, 424, 0, 0],
    [296, 26, 306, 4, 17],
    [512, 50, 286, 8, 28],
    [712, 88, 268, 12, 37],
    [905, 128, 250, 15, 44],
  ];
  function arcState(k, j, top) {
    var a = Math.min(4, Math.abs(k)),
      s = k < 0 ? -1 : 1,
      i = Math.min(3, Math.floor(a)),
      f = a - i,
      p = SL[i],
      q = SL[i + 1],
      g = function (n) {
        return mix(p[n], q[n], f);
      },
      b = calm ? 0 : Math.sin((now / 4600) * 6.283 + 1.37 * j);
    return {
      x: cxA + s * g(0) * U * spread,
      y: top + cyA + g(1) * U - (0.5 * b + 0.5) * 9 * U,
      h: g(2) * U,
      rz: s * g(3) + 0.4 * b,
      ry: s * g(4),
      rx: 0,
      z: -a * 34 * U,
      op: a <= 3.3 ? 1 : clamp((3.9 - a) / 0.6),
      sh: 1,
      bx: clamp(0.35 - dv * 0.5, -1.6, 1.6),
      by: 0.1,
      fl: calm ? 0 : 0.35 + Math.min(1, Math.abs(dv) * 0.6),
    };
  }
  var ttl = $('title'),
    cnt = $('count'),
    cards = [].slice.call(document.querySelectorAll('.card'));
  cards.forEach(function (c) {
    c._v = c.querySelector('canvas');
    c._t = [0, 0];
    c._k = 0;
  });
  function sel() {
    return mod(Math.round(target), N);
  }
  var mc = document.createElement('canvas').getContext('2d');
  function sizeTitle(i) {
    mc.font = '400 100px Aclonica, Georgia, serif';
    var a = F[i].n,
      w = mc.measureText(a.join(' ')).width,
      lw = Math.max(mc.measureText(a[0]).width, mc.measureText(a[1]).width);
    ttl.style.fontSize = phone
      ? Math.min(clamp(vw * 0.11, 34, 60), ((vw - 30) * 100) / w) + 'px'
      : vh <= 480 && vw <= 900
        ? ''
        : Math.min(84 * U, (690 * U * 100) / w) + 'px';
  }
  function letters(i) {
    return F[i].n.map(function (w) {
      var o = el('span', 'wd');
      [].forEach.call(w, function (c) {
        o.append(el('span', 'lt', c));
      });
      return o;
    });
  }
  function setTitle(i, dir) {
    sizeTitle(i);
    var old = [].slice.call(ttl.querySelectorAll('.lt')),
      fresh = function () {
        var w = letters(i);
        ttl.replaceChildren(w[0], ' ', w[1]);
        ttl.setAttribute('aria-label', F[i].n.join(' '));
      };
    if (calm || shown < 0) {
      fresh();
      return;
    }
    old.forEach(function (l, n) {
      l.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: 'translateY(' + -110 * dir + '%)', opacity: 0 },
        ],
        { duration: 240, delay: n * 8, easing: 'cubic-bezier(.45,0,.75,.3)', fill: 'both' },
      );
    });
    clearTimeout(setTitle.t);
    setTitle.t = later(function () {
      fresh();
      ttl.querySelectorAll('.lt').forEach(function (l, n) {
        l.animate(
          [
            { transform: 'translateY(' + 110 * dir + '%)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 620, delay: n * 22, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' },
        );
      });
    }, 200);
  }
  function swap(e, set, o, i) {
    if (calm) {
      set();
      return;
    }
    e.getAnimations().forEach(function (a) {
      a.cancel();
    });
    clearTimeout(e._t);
    e.animate(
      [
        { translate: '0 0', opacity: 1 },
        { translate: '0 -10px', opacity: 0 },
      ],
      { duration: o, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' },
    );
    e._t = later(function () {
      set();
      e.getAnimations().forEach(function (a) {
        a.cancel();
      });
      e.animate(
        [
          { translate: '0 14px', opacity: 0 },
          { translate: '0 0', opacity: 1 },
        ],
        { duration: i, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
    }, o + 40);
  }
  function flav(i) {
    root.style.setProperty('--flav', F[i].c);
  }
  function change(dir, quiet) {
    var i = sel();
    if (i === shown) return;
    var was = shown;
    if (rev) {
      flav(rev.i);
      rev = null;
    }
    if (calm || was < 0 || quiet) flav(i);
    else rev = { i: i, from: was, t0: now };
    setTitle(i, dir || 1);
    swap(
      cnt,
      function () {
        cnt.textContent = '0' + (sel() + 1);
      },
      was < 0 ? 0 : 220,
      380,
    );
    shown = i;
    cards.forEach(function (c, n) {
      c.classList.toggle('live', n === i);
    });
    emit.template(i);
    if (!calm) {
      printAt = now + 160;
      stampAt = now + 1250;
    }
    if (step === 3)
      swap(
        head,
        function () {
          setHead(3);
        },
        240,
        460,
      );
    drawLive();
  }
  function goTo(t, dur, quiet) {
    var dir = t >= pos ? 1 : -1;
    target = t;
    touched = now;
    if (calm || quiet) {
      pos = t;
      tw = null;
      change(dir, quiet);
      return;
    }
    var n = Math.abs(t - pos);
    tw = { a: pos, b: t, t0: now, d: dur || 650 + 160 * Math.max(0, n - 1), dir: dir, done: false };
  }

  /* ---------- drag, tap, keys ---------- */
  var arc = $('arc'),
    vis = [];
  /* a paper is hit when the point lies inside its projected outline */
  function hit(x, y) {
    for (var n = vis.length - 1; n >= 0; n--) {
      var s = vis[n].s,
        R = Math.PI / 180,
        w = s.h / 1.415 / 2,
        h = s.h / 2,
        c = Math.cos(s.ry * R),
        q = Math.sin(s.ry * R),
        rz = s.rz * R,
        pt = [
          [-w, -h],
          [w, -h],
          [w, h],
          [-w, h],
        ].map(function (p) {
          var X = p[0] * c,
            Z = -p[0] * q + s.z,
            Y = p[1],
            k = 1 / (1 - Z / D),
            px = s.x - vw / 2 + X * Math.cos(rz) - Y * Math.sin(rz),
            py = s.y - vh / 2 + X * Math.sin(rz) + Y * Math.cos(rz);
          return [vw / 2 + px * k, vh / 2 + py * k];
        }),
        ins = false;
      for (var i = 0, j = 3; i < 4; j = i++)
        if (pt[i][1] > y !== pt[j][1] > y && x < ((pt[j][0] - pt[i][0]) * (y - pt[i][1])) / (pt[j][1] - pt[i][1]) + pt[i][0])
          ins = !ins;
      if (ins) return vis[n];
    }
    return null;
  }
  listen(arc, 'pointerdown', function (e) {
    if (e.button || !entered) return;
    drag = { x: e.clientX, p: pos, on: false, v: 0, lx: e.clientX, lt: e.timeStamp };
    touched = now;
  });
  listen(arc, 'pointermove', function (e) {
    if (!drag) {
      if (!touch) arc.style.cursor = hit(e.clientX, e.clientY) ? 'pointer' : 'grab';
      return;
    }
    touched = now;
    var dx = e.clientX - drag.x,
      sl = 296 * U * spread;
    if (!drag.on) {
      if (Math.abs(dx) <= 6) return;
      drag.on = true;
      tw = null;
      drag.p = pos;
      drag.x = e.clientX;
      dx = 0;
      try {
        arc.setPointerCapture(e.pointerId);
      } catch (_) {}
      body.classList.add('dragging');
    }
    pos = drag.p - dx / sl;
    var dt = Math.max(1, e.timeStamp - drag.lt);
    drag.v = mix(drag.v, -(e.clientX - drag.lx) / sl / dt, 0.4);
    drag.lx = e.clientX;
    drag.lt = e.timeStamp;
  });
  function drop(e) {
    if (!drag) return;
    var g = drag;
    drag = null;
    body.classList.remove('dragging');
    if (!g.on) {
      if (e.type === 'pointerup') {
        var h = hit(e.clientX, e.clientY);
        if (h) h.j === Math.round(target) ? toMaker() : goTo(h.j);
      }
      return;
    }
    var v = e.timeStamp - g.lt > 90 ? 0 : g.v,
      t = Math.round(pos + clamp(v * 220, -2, 2));
    goTo(t, Math.max(380, 650 * Math.min(1, Math.abs(t - pos) + 0.35)));
  }
  listen(arc, 'pointerup', drop);
  listen(arc, 'pointercancel', drop);
  listen(window, 'keydown', function (e) {
    if (/INPUT|SELECT/.test(e.target.tagName) || scrollY > vh * 0.5 || !entered) return;
    if (e.key === 'ArrowRight') goTo(Math.round(target) + 1);
    if (e.key === 'ArrowLeft') goTo(Math.round(target) - 1);
  });

  /* ---------- section 2 ---------- */
  var head = $('head'),
    cap = $('cap'),
    num = $('num'),
    step = -1,
    ang = 0,
    flip = null;
  var ST = [
    [['Type', 'it once'], 'Client, items, prices. Totals and tax add themselves up.', 0],
    [['Read', 'the back'], 'Every fact about it, printed like a snack label.', 180],
    [['Sent.', 'Then paid.'], 'One tap to WhatsApp or email. The client gets a clean page.', 360],
    [null, 'Print-ready PDF, no signup, in the look you picked.', 720],
  ];
  function setHead(s) {
    var l = ST[s][0] || F[sel()].n;
    head.replaceChildren(l[0], el('br'), l[1]);
  }
  function setStep(s, first) {
    if (s === step) return;
    step = s;
    emit.step(s);
    var to = ST[s][2],
      go = function () {};
    if (first || calm) {
      ang = to;
      flip = null;
      setHead(s);
      cap.textContent = ST[s][1];
      num.textContent = '0' + (s + 1);
      return;
    }
    var dd = 720 * clamp(Math.abs(to - ang) / 180, 0.5, 2);
    flip = { a: ang, b: to, t0: now, d: dd };
    clearTimeout(setStep.t);
    setStep.t = later(function () {
      swap(
        head,
        function () {
          setHead(step);
        },
        220,
        460,
      );
      swap(
        num,
        function () {
          num.textContent = '0' + (step + 1);
        },
        220,
        460,
      );
      swap(
        cap,
        function () {
          cap.textContent = ST[step][1];
        },
        220,
        460,
      );
    }, 120);
    if (s === 2) stamp2 = now + dd * 0.9;
  }
  var stamp2 = 1e12;
  var pcs = STORM.map(function (s, i) {
    return { e: $('storm').children[i], a: s.a, ph: s.ph, sp: s.sp, f: s.f, o: false };
  });
  function pick(i) {
    var t = Math.round(target),
      k = mod(i - t + 2, N) - 2;
    if (k) goTo(t + k, 0, true);
  }

  /* ---------- drawing the user's data everywhere, one paper per frame so typing never stutters ---------- */
  var queue = [],
    live = $('live');
  function drawLive() {
    var i = Math.max(0, shown),
      w = Math.round(Math.min(1100, ($('sheet').clientWidth || 400) * Math.min(2, devicePixelRatio || 1) * 1.15));
    front(live, i, w, d);
  }
  function redraw() {
    queue = [0, 1, -1, 2, -2].map(function (k) {
      return mod(sel() + k, N);
    });
    drawLive();
  }
  function redrawOne() {
    var i = queue.shift();
    front(fr[i], i, TEX, d);
    if (renderer) renderer.updateFront(i);
    cardArt(i);
  }
  function cardArt(i) {
    var v = cards[i]._v,
      w = Math.round(Math.max(150, v.clientWidth) * Math.min(2, devicePixelRatio || 1)),
      c;
    v.width = w;
    v.height = Math.round(w * 1.415);
    c = v.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(fr[i], 0, 0, v.width, v.height);
  }

  function toMaker() {
    var r = $('range').getBoundingClientRect();
    glideTo(scrollY + r.top, 2600);
  }
  /* sending: the page folds into a paper plane and flies into the tray in the nav */
  var flying = false;
  function landed() {
    emit.landed();
    if (!calm) $('tray').animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
  }
  function fly(after) {
    if (calm || flying) {
      if (!flying) landed();
      after && after();
      return;
    }
    flying = true;
    var b = $('sheet').getBoundingClientRect(),
      t = $('tray').getBoundingClientRect(),
      x = b.left + b.width / 2,
      y = clamp(b.top + b.height / 2, 90, vh - 90),
      X = t.left + t.width / 2,
      Y = t.top + t.height / 2,
      f = F[sel()];
    var a = live.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'perspective(1200px) rotateX(58deg) rotateZ(-24deg) scale(.6)', opacity: 1, offset: 0.6 },
        { transform: 'perspective(1200px) rotateX(74deg) rotateZ(-40deg) scale(.2)', opacity: 0 },
      ],
      { duration: 600, easing: 'cubic-bezier(.6,0,.8,.6)', fill: 'forwards' },
    );
    var p = el('div', 'fly');
    p.innerHTML =
      '<svg viewBox="0 0 150 110"><path d="M4 58 146 4 62 72z" fill="#fff"/><path d="M146 4 62 72l8 34z" fill="' +
      f.sw +
      '"/><path d="M62 72l8 34 14-22z" fill="' +
      f.ac +
      '"/><path d="M146 4 62 72l40 26z" fill="#efe6d8"/></svg>';
    body.append(p);
    var T = function (a, c, r, s) {
      return 'translate(' + (a - 65) + 'px,' + (c - 48) + 'px) rotate(' + r + 'deg) scale(' + s + ')';
    };
    p.animate(
      [
        { transform: T(x, y, 10, 0.1), opacity: 0 },
        { transform: T(x, y, 12, 1), opacity: 1, offset: 0.18 },
        { transform: T(x - vw * 0.2, y + vh * 0.14, 30, 1.2), offset: 0.4 },
        { transform: T(x - vw * 0.36, y - vh * 0.1, -46, 1.3), offset: 0.6 },
        { transform: T(mix(x, X, 0.3) - vw * 0.06, Y + vh * 0.2, 2, 1.1), offset: 0.78 },
        { transform: T(X, Y, -16, 0.18), opacity: 1 },
      ],
      { duration: 2000, delay: 420, easing: 'cubic-bezier(.45,.05,.45,1)', fill: 'both' },
    ).onfinish = function () {
      p.remove();
      landed();
      a.cancel();
      live.animate(
        [
          { transform: 'translateY(60px) scale(.92)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' },
      );
      flying = false;
      after && later(after, 250);
    };
    later(function () {
      for (var i = 0; i < 34; i++) conf(x, y);
    }, 480);
  }
  function conf(x, y) {
    var e = el('i', 'cf'),
      s = 7 + Math.random() * 9,
      a = Math.random() * 6.283,
      v = 140 + Math.random() * 320,
      X = x + Math.cos(a) * v,
      Y = y + Math.sin(a) * v - 140;
    e.style.cssText =
      'width:' + s + 'px;height:' + s * 1.4 + 'px;background:' + (Math.random() < 0.3 ? '#f1d9a8' : F[(Math.random() * N) | 0].c);
    body.append(e);
    e.animate(
      [
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(.3)', opacity: 1 },
        { transform: 'translate(' + X + 'px,' + Y + 'px) rotate3d(1,1,.4,400deg)', opacity: 1, offset: 0.42, easing: 'ease-in' },
        { transform: 'translate(' + (X + 20) + 'px,' + (Y + 360) + 'px) rotate3d(1,1,.4,1000deg)', opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.1,.8,.4,1)' },
    ).onfinish = function () {
      e.remove();
    };
  }

  /* ---------- scrolling: the wheel feeds a target, the page glides to it ---------- */
  var sTo = scrollY,
    sCur = scrollY,
    gliding = false,
    tour = null;
  function maxY() {
    return root.scrollHeight - vh;
  }
  function glideTo(y, dur) {
    y = clamp(y, 0, maxY());
    if (calm) {
      scrollTo(0, y);
      return;
    }
    tour = { a: scrollY, b: y, t0: now, d: dur || clamp(Math.abs(y - scrollY) * 0.55, 700, 1800) };
    gliding = false;
  }
  function native() {
    gliding = false;
    tour = null;
  }
  listen(
    window,
    'wheel',
    function (e) {
      if (e.ctrlKey || calm || body.classList.contains('locked') || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (touch) return;
      e.preventDefault();
      tour = null;
      if (!gliding) {
        sTo = sCur = scrollY;
        gliding = true;
      }
      sTo = clamp(sTo + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vh : 1), 0, maxY());
    },
    { passive: false },
  );
  listen(window, 'touchstart', native, { passive: true });
  listen(window, 'keydown', function (e) {
    if (/^(Page|Home|End|Arrow| |Tab)/.test(e.key)) native();
  });
  listen(window, 'pointerdown', function (e) {
    if (e.clientX >= root.clientWidth) native();
  });

  /* ---------- nav ---------- */
  var actN = -1,
    theme = null;
  function navTo(n, th) {
    if (n === actN && th === theme) return;
    actN = n;
    theme = th;
    emit.nav({ active: n, theme: th });
  }

  /* ---------- layout ---------- */
  function resize() {
    vw = root.clientWidth;
    vh = innerHeight;
    phone = vw < 820;
    heroH = $('flavors').offsetHeight;
    U = phone ? Math.min(vw / 560, heroH / 980) : Math.min(vw / 1440, heroH / 900);
    spread = phone ? 1.02 : 1;
    cxA = vw / 2;
    cyA = phone ? heroH * (heroH < 480 ? 0.42 : 0.375) : heroH / 2 - 68 * U;
    D = clamp(1500 * Math.min(vw / 1440, vh / 900), 1000, 2200);
    pr = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2);
    pr = Math.min(pr, Math.sqrt(3.2e6 / (vw * vh)));
    if (gl) {
      cvs.width = Math.round(vw * pr);
      cvs.height = Math.round(vh * pr);
      cvs.style.width = vw + 'px';
      cvs.style.height = vh + 'px';
    }
    var k = phone ? Math.min(vw / 390, vh / 780) : Math.min(vw / 1440, vh / 900);
    root.style.setProperty('--k', k);
    if (shown >= 0) {
      sizeTitle(shown);
      drawLive();
    }
    actN = -1;
    for (var i = 0; i < N; i++) if (fr[i].width > 300) cardArt(i);
  }
  var rt;
  listen(window, 'resize', function () {
    clearTimeout(rt);
    rt = later(resize, 60);
    vw = root.clientWidth;
    vh = innerHeight;
  });

  /* ---------- frame ---------- */
  var FK = ['x', 'y', 'h', 'rz', 'ry', 'rx', 'z', 'op', 'sh', 'bx', 'by', 'fl'];
  function lerpS(a, b, t) {
    var o = {};
    FK.forEach(function (k) {
      o[k] = mix(a[k], b[k], t);
    });
    return o;
  }
  function box(e) {
    var r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height };
  }
  var RI = $('inside'),
    RS = $('shop'),
    RR = $('range'),
    RF = $('inFront'),
    inB = $('inBar'),
    sheet = $('sheet'),
    drk = $('dark'),
    fr2 = $('fr'),
    blank = false,
    strip = false,
    stormOn = false,
    slow = 0;
  function frame(t) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    var dt = Math.min(t - last, 50);
    last = t;
    now = t;
    view.vw = vw;
    view.vh = vh;
    view.pr = pr;
    view.D = D;
    view.now = now;
    view.rows = d.items.length;
    if (tour) {
      var q = clamp((t - tour.t0) / tour.d);
      scrollTo(0, mix(tour.a, tour.b, IO(q)));
      if (q >= 1) tour = null;
    } else if (gliding) {
      sCur += (sTo - sCur) * (1 - Math.exp(-dt / 120));
      if (Math.abs(sTo - sCur) < 0.5) {
        sCur = sTo;
        gliding = false;
      }
      scrollTo(0, sCur);
    }
    var y = scrollY,
      vs = (y - prevY) / Math.max(dt, 1);
    prevY = y;
    sv += (clamp(vs, -4, 4) - sv) * (1 - Math.exp(-dt / 110)); /* smoothed scroll speed bends the paper */
    var pp = pos;
    if (tw) {
      q = clamp((t - tw.t0) / tw.d);
      pos = mix(tw.a, tw.b, (tw.ease || GLIDE)(q));
      if (!tw.done && q >= 0.12) {
        tw.done = true;
        change(tw.dir);
      }
      if (q >= 1) tw = null;
    }
    dv += (((pos - pp) / Math.max(dt, 1)) * 260 - dv) * (1 - Math.exp(-dt / 90));
    if (autoOn && entered && !drag && !tw && !document.hidden && y < vh * 0.4 && t - touched > 3200) goTo(Math.round(target) + 1);
    if (queue.length) redrawOne();
    var it = RI.getBoundingClientRect(),
      st = RS.getBoundingClientRect().top,
      gt = RR.getBoundingClientRect().top,
      ht = -y,
      run = it.height - vh;
    var p = clamp(-it.top / run),
      q2 = clamp((p - 0.76) / 0.24),
      p1 = clamp(1 - it.top / vh),
      p3 = clamp((vh - st) / (0.7 * vh)),
      p4 = clamp((vh - gt) / (0.86 * vh));
    navTo(gt < vh * 0.35 ? 3 : st < vh * 0.35 ? 2 : it.top < vh * 0.35 ? 1 : 0, gt < 40 ? 'dark' : st < vh * 0.1 ? 'light' : '');
    if (step < 0) setStep(0, true);
    if (p1 > 0.3) setStep(Math.floor(Math.min(p, 0.759) / 0.19));
    if (flip) {
      q = clamp((t - flip.t0) / flip.d);
      ang = mix(flip.a, flip.b, -(Math.cos(Math.PI * q) - 1) / 2);
      if (q >= 1) flip = null;
    }
    /* front text layer follows the pinned section, but can sit above the canvas */
    var on = it.top < vh && it.bottom > 0;
    RF.style.visibility = on ? 'visible' : 'hidden';
    if (on) {
      RF.style.transform = 'translateY(' + (it.top > 0 ? it.top : it.bottom < vh ? it.bottom - vh : 0) + 'px)';
      var fo = 1 - clamp(q2 * 4);
      fr2.style.opacity = fo;
      fr2.style.visibility = fo < 0.02 ? 'hidden' : '';
      num.parentNode.style.opacity = fo;
      drk.style.opacity = clamp(q2 * 3.5) * 0.5;
    }
    if (on && q2 > 0 && q2 < 1 && !calm) {
      stormOn = true;
      var Rm = 0.55 * Math.hypot(vw, vh),
        bs = 0.095 * Math.min(vw, vh);
      pcs.forEach(function (c) {
        var s = clamp((q2 - 0.45 * c.ph) / 0.55);
        if (s <= 0 || s >= 1) {
          if (c.o) {
            c.o = false;
            c.e.style.visibility = 'hidden';
          }
          return;
        }
        if (!c.o) {
          c.o = true;
          c.e.style.visibility = 'visible';
        }
        var r = (0.06 + Math.pow(s, 1.5) * 0.95) * Rm,
          sz = bs * c.f;
        if (c.w !== sz) {
          c.w = sz;
          c.e.style.width = c.e.style.height = sz * 2 + 'px';
        }
        c.e.style.transform =
          'translate(' +
          (vw / 2 + Math.cos(c.a) * r - sz) +
          'px,' +
          (vh / 2 + Math.sin(c.a) * r * 0.8 - sz) +
          'px) rotate(' +
          c.sp * s +
          'deg) scale(' +
          (0.2 + 1.7 * s) / 2 +
          ')';
        c.e.style.opacity = Math.min(1, Math.sin(Math.PI * s) * 1.6) * clamp(5 * q2) * clamp(6 * (1 - q2));
      });
    } else if (stormOn) {
      stormOn = false;
      pcs.forEach(function (c) {
        c.o = false;
        c.e.style.visibility = 'hidden';
      });
    }
    if (phone && p3 > 0 && !strip) {
      strip = true;
      var sc = $('cards'),
        lc = cards[sel()];
      sc.scrollTo({ left: lc.offsetLeft - (sc.clientWidth - lc.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
    if (p3 === 0) strip = false;
    var done = p4 >= 0.999;
    sheet.classList.toggle('wait', !done);
    if (!gl) return;
    var hero = y < heroH;
    vis = [];
    if (done && !hero) {
      if (!blank) {
        blank = true;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      cards[Math.max(0, shown)].classList.remove('live');
      return;
    }
    blank = false;
    if (shown >= 0) cards[shown].classList.toggle('live', p4 < 0.35);
    gl.viewport(0, 0, cvs.width, cvs.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (hero) {
      var b = P.bg,
        Hc = cvs.height,
        bot = Math.round((vh - (heroH - y)) * pr),
        a = F[Math.max(0, rev ? rev.from : shown < 0 ? 1 : shown)].cv,
        r0 = 0,
        far = 0;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, Math.max(0, bot), cvs.width, Hc);
      gl.useProgram(b.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, P.qb);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      var Cy = cyA - y;
      if (rev) {
        q = (t - rev.t0) / 620;
        far = 1.42 * Math.hypot(vw / 2, Math.max(cyA, heroH - cyA));
        r0 = far * GLIDE(q) * pr;
        if (q >= 1) {
          flav(rev.i);
          a = F[rev.i].cv;
          rev = null;
          r0 = 0;
        }
      }
      gl.uniform3fv(b.A, a);
      gl.uniform3fv(b.B, rev ? F[rev.i].cv : a);
      gl.uniform2f(b.C, cxA * pr, Cy * pr);
      gl.uniform1f(b.r, r0);
      gl.uniform1f(b.f, Math.max(60 * pr, r0 * 0.35));
      gl.uniform1f(b.U, U * pr);
      gl.uniform1f(b.H, Hc);
      gl.uniform1f(b.T, calm ? 0 : (t / 1000) % 977.77);
      gl.uniform1f(b.on, entered ? clamp((t - born) / 1100) : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
    }
    var jT = Math.round(target),
      fade = 1 - clamp(1.6 * p1);
    if (hero && entered)
      for (var j = Math.floor(pos) - 5; j <= Math.floor(pos) + 5; j++) {
        if (j === jT) continue;
        var s = arcState(j - pos, j, ht);
        s.op *= fade;
        if (s.op > 0.01) vis.push({ s: s, j: j });
      }
    vis.sort(function (a, b) {
      return a.s.z - b.s.z;
    });
    /* the traveller: hero slot, then the pinned section, then its own card, then the live preview */
    if (entered) {
      var A = arcState(jT - pos, jT, ht),
        S = A;
      S.pr = calm ? 1 : clamp((t - printAt) / 1000);
      var e1 = IO(p1),
        ry = ang + (calm ? 0 : 720 * q2);
      if (p1 > 0) {
        var B = box(inB);
        B = {
          x: B.x,
          y: B.y + (calm ? 0 : Math.sin((t / 2600) * 6.283) * 6),
          h: B.h,
          rz: 7,
          ry: ry,
          rx: 0,
          z: 0,
          op: 1,
          sh: 1,
          bx: 0.3,
          by: 0.12,
          fl: calm ? 0 : 0.3,
        };
        if (flip) {
          var sp = Math.sin(Math.PI * clamp((t - flip.t0) / flip.d));
          B.bx += sp * 1.1;
          B.fl += sp * 0.9;
          B.h *= 1 + 0.07 * sp;
        }
        B.by += clamp(sv * 0.55, -1.1, 1.1);
        B.fl += q2 > 0 ? 0.8 * Math.sin(Math.PI * q2) : 0;
        var pS = S.pr;
        S = lerpS(A, B, e1);
        S.pr = pS;
      }
      if (p3 > 0) {
        var lc2 = cards[mod(jT, N)],
          C = box(lc2.querySelector('.pk')),
          flat = Math.round(ry / 360) * 360,
          k = (t - lc2._k) / 500,
          sx = 1,
          sy = 1;
        C = {
          x: C.x,
          y: C.y,
          h: C.h,
          rz: 0,
          ry: flat + lc2._t[0] * 14,
          rx: -lc2._t[1] * 14 * -1,
          z: 0,
          op: 1,
          sh: 0.6,
          bx: 0,
          by: clamp(sv * 0.3, -0.6, 0.6),
          fl: 0,
        };
        S = lerpS(S, C, IO(p3));
        if (k >= 0 && k < 1) {
          var w = Math.sin(k * Math.PI * 3) * (1 - k);
          S.sx = 1 + 0.07 * w;
          S.sy = 1 - 0.08 * w;
        }
        if (p4 > 0) {
          var G = box(sheet);
          G = { x: G.x, y: G.y, h: G.h, rz: 0, ry: flat + 360, rx: 0, z: 0, op: 1, sh: 0.5, bx: 0, by: 0, fl: 0 };
          var e4 = IO(p4),
            arcU = Math.sin(Math.PI * e4);
          S = lerpS(S, G, e4);
          S.z = arcU * 160;
          S.rz = arcU * -14;
          S.fl = arcU * 0.9;
          S.bx = arcU * 0.7;
        }
        S.shine = 1 - Math.max(p3, p4) * 0.9;
      }
      if (!calm) {
        var h1 = clamp((t - stampAt) / 260),
          st1 = t > stampAt && y < vh * 0.6 && !tw ? 1 : 0,
          h2 = step === 2 && t > stamp2 && q2 === 0 && p1 === 1 ? 1 : 0;
        if (h2) {
          var z2 = clamp((t - stamp2) / 260);
          S.sa = z2;
          S.ss = mix(3, 1, SOFT(z2));
        } else if (st1) {
          S.sa = h1 * (1 - clamp(p1 * 3));
          S.ss = mix(3, 1, SOFT(h1));
        }
      }
      vis.push({ s: S, j: jT });
    }
    for (j = 0; j < vis.length; j++) renderer.drawShadow(vis[j].s);
    for (j = 0; j < vis.length; j++) renderer.drawPaper(vis[j].s, mod(vis[j].j, N));
    if (pr > 1 && entered && t - born > 4000) {
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 60) {
        slow = 0;
        pr = 1;
        cvs.width = vw;
        cvs.height = vh;
      }
    }
  }

  function enter() {
    if (entered) return;
    body.classList.remove('locked');
    entered = true;
    born = now;
    touched = now + 1200;
    document.querySelectorAll('.bit').forEach(function (e) {
      var i = +e.dataset.i;
      e.animate([{ opacity: 0 }, { opacity: 0.85 }], { duration: 900, delay: 300 + 90 * i, fill: 'forwards' });
      if (!calm)
        e.animate(
          [
            { transform: 'none' },
            {
              transform: 'translate(' + (i % 2 ? 14 : -12) + 'px,' + -(22 + 3 * i) + 'px) rotate(' + (i % 2 ? 12 : -10) + 'deg)',
            },
          ],
          { duration: 3500 + 450 * i, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' },
        );
    });
    emit.enter();
    if (calm) {
      change(1);
      return;
    }
    nav.animate(phone ? [{ opacity: 0 }, { opacity: 1 }] : [{ translate: '0 -110%' }, { translate: '0 0' }], {
      duration: 900,
      easing: 'cubic-bezier(.22,.9,.24,1)',
    });
    document.querySelectorAll('#play,#count,#auto,.make,h1').forEach(function (e, i) {
      e.animate(
        [
          { opacity: 0, translate: '0 26px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 800, delay: 420 + 110 * i, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' },
      );
    });
    pos = -3.2;
    target = 0;
    tw = { a: -3.2, b: 0, t0: now, d: 1900, dir: 1, done: false, ease: SOFT };
  }

  /* ---------- start ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  var lg = new Promise(function (r) {
    logo.onload = logo.onerror = r;
    logo.src = logoUrl;
  });
  Promise.race([
    Promise.all([
      document.fonts.load('400 40px Aclonica'),
      document.fonts.load('700 40px Archivo'),
      document.fonts.load('400 40px Archivo'),
      lg,
    ]),
    new Promise(function (r) {
      later(r, 2500);
    }),
  ]).then(function () {
    if (dead) return;
    for (var i = 0; i < N; i++) {
      front(fr[i], i, TEX, d);
      back(bk[i], i, TEX, logo);
    }
    try {
      renderer = createRenderer(cvs, view, fr, bk);
    } catch (e) {
      console.warn(e);
    }
    if (renderer) {
      gl = renderer.gl;
      P = renderer.P;
      root.classList.add('gl');
    } else {
      fallback = fr[0];
      fallback.style.cssText = 'position:absolute;left:50%;top:16%;height:46%;translate:-50%;border-radius:6px';
      $('flavors').append(fallback);
    }
    listen(cvs, 'webglcontextlost', function (e) {
      e.preventDefault();
    });
    listen(cvs, 'webglcontextrestored', function () {
      if (renderer) {
        renderer.init();
        blank = false;
      }
    });
    resize();
    raf = requestAnimationFrame(function (t) {
      last = now = t;
      frame(t);
      later(enter, calm ? 0 : 1050);
    });
  });

  return {
    setInvoice: function (next) {
      if (next === d) return;
      d = next;
      redraw();
    },
    /* hold autoplay for a while longer than usual, e.g. while typing */
    hold: function (ms) {
      touched = now + ms;
    },
    next: function () {
      goTo(Math.round(target) + 1);
    },
    setAutoplay: function (v) {
      autoOn = v;
      touched = now;
    },
    goToStep: function (i) {
      var r = $('inside').getBoundingClientRect();
      glideTo(scrollY + r.top + (r.height - vh) * (0.19 * i + 0.095));
    },
    goToSection: function (id) {
      var t = $(id).getBoundingClientRect().top + scrollY;
      glideTo(t + (id === 'inside' ? 2 : 0));
    },
    toMaker: toMaker,
    tiltCard: function (i, x, y) {
      cards[i]._t = [x, y];
    },
    pressCard: function (i) {
      pick(i);
      cards[i]._k = now;
    },
    wear: function (i) {
      pick(i);
      if (!calm)
        live.animate([{ transform: 'perspective(1200px) rotateY(-88deg)' }, { transform: 'none' }], {
          duration: 760,
          easing: 'cubic-bezier(.2,1.2,.4,1)',
        });
    },
    send: fly,
    destroy: function () {
      dead = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      off.abort();
      if (fallback) fallback.remove();
      document.querySelectorAll('.fly,.cf').forEach(function (e) {
        e.remove();
      });
      body.classList.remove('dragging');
      root.classList.remove('gl');
    },
  };
}
