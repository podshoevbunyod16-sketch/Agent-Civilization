/* Manifest-driven swarm player for generated sites.
 * Zero dependencies. Reads window.__SITE_BUILD__ and reveals [data-build]
 * sections in order while drawing a light swarm over the page.
 */
(function () {
  'use strict';

  window.__SITE_PLAYER_READY__ = true;
  document.documentElement.classList.remove('sb-boot');

  var manifest = window.__SITE_BUILD__;
  var all = Array.prototype.slice.call(document.querySelectorAll('[data-build]'));
  var stage = document.getElementById('sb-stage');
  var back = document.getElementById('sb-stage-back');

  function revealAll() {
    all.forEach(function (el) {
      el.classList.remove('sb-pending');
      el.classList.add('sb-done');
    });
  }

  function stopStage() {
    if (stage) stage.style.display = 'none';
    if (back) back.style.display = 'none';
    var canvas = document.querySelector('.sb-trail');
    if (canvas) canvas.style.display = 'none';
  }

  if (!manifest || !Array.isArray(manifest.events) || !manifest.events.length) {
    revealAll();
    stopStage();
    return;
  }

  var events = manifest.events;
  var runToken = 0;
  var busy = false;
  var cursors = [];
  var palette = ['#6ee7b7', '#60a5fa', '#c084fc', '#fbbf24', '#fb7185'];

  var style = document.createElement('style');
  style.textContent = [
    '[data-build]{transition:opacity .5s ease,transform .5s cubic-bezier(.2,.8,.2,1)}',
    '.sb-pending{opacity:0;transform:translateY(14px)}',
    '.sb-done{opacity:1;transform:none}',
    '#sb-stage-back{position:fixed;inset:0;z-index:0;pointer-events:none;background:radial-gradient(900px 620px at 8% -8%,var(--accent-soft),transparent 64%),radial-gradient(760px 520px at 94% 4%,var(--accent-2-soft),transparent 62%),var(--bg);transition:opacity .7s ease}',
    '#sb-stage-back .sb-stage-grid{position:absolute;inset:0;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:52px 52px;mask-image:radial-gradient(circle at 50% 42%,#000 0%,transparent 74%);opacity:.55}',
    '#sb-stage{position:fixed;inset:0;z-index:2147483000;pointer-events:none;transition:opacity .7s ease;font-family:var(--mono)}',
    '#sb-stage .sb-back-grid{display:none}',
    '.sb-trail{position:fixed;inset:0;z-index:2147482999;pointer-events:none;opacity:1;transition:opacity .7s ease}',
    '.sb-back-cursor{position:fixed;left:0;top:0;width:12px;height:12px;border-radius:50%;background:var(--c,#fff);box-shadow:0 0 0 4px color-mix(in srgb,var(--c,#fff) 20%,transparent),0 0 26px var(--c,#fff);pointer-events:none;opacity:0;transition:opacity .35s ease,background .25s ease;z-index:2147483002;transform:translate3d(50vw,50vh,0) translate(-50%,-50%)}',
    '.sb-back-cursor::before{content:"";position:absolute;left:-7px;top:-7px;width:26px;height:26px;border:1px solid var(--c,#fff);border-radius:50%;opacity:.36;animation:sb-cursor-pulse 2.4s ease-in-out infinite}',
    '.sb-back-cursor::after{content:"";position:absolute;left:-3px;top:-3px;width:18px;height:18px;border-radius:50%;background:var(--c,#fff);filter:blur(8px);opacity:.48}',
    '.sb-hud{position:fixed;left:clamp(14px,2.6vw,40px);bottom:clamp(14px,2.6vw,36px);width:min(368px,calc(100vw - 28px));padding:15px;border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:0 24px 70px -34px rgba(0,0,0,.9),0 0 0 1px var(--accent-soft) inset;color:var(--text)}',
    '.sb-hud-top{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--dim);font-size:8px;letter-spacing:.14em;text-transform:uppercase}',
    '.sb-hud-top b{color:var(--accent);font-weight:600}',
    '.sb-hud-top b::before{content:"";display:inline-block;width:5px;height:5px;margin-right:5px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);vertical-align:1px}',
    '.sb-big-label{margin:13px 0 2px;font-size:23px;line-height:1;letter-spacing:-.055em;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sb-provider{color:var(--muted);font-size:9px;letter-spacing:.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sb-roll{display:flex;flex-wrap:wrap;gap:4px;margin-top:12px}',
    '.sb-roll i{padding:3px 6px;border:1px solid var(--line);border-radius:5px;color:var(--dim);font-size:7px;font-style:normal;letter-spacing:.05em;text-transform:uppercase;transition:color .2s,border-color .2s}',
    '.sb-roll i.is-on{color:var(--accent);border-color:var(--accent);background:var(--accent-soft)}',
    '.sb-wave{display:flex;align-items:center;gap:3px;height:24px;margin:12px 0 9px}',
    '.sb-wave i{flex:1;min-width:2px;height:20%;border-radius:2px;background:linear-gradient(180deg,var(--accent),var(--accent-2));opacity:.7;animation:sb-wave 1.15s ease-in-out infinite}',
    '.sb-wave i:nth-child(2){animation-delay:.06s}.sb-wave i:nth-child(3){animation-delay:.12s}.sb-wave i:nth-child(4){animation-delay:.18s}.sb-wave i:nth-child(5){animation-delay:.24s}.sb-wave i:nth-child(6){animation-delay:.3s}.sb-wave i:nth-child(7){animation-delay:.36s}.sb-wave i:nth-child(8){animation-delay:.42s}.sb-wave i:nth-child(9){animation-delay:.48s}.sb-wave i:nth-child(10){animation-delay:.54s}.sb-wave i:nth-child(11){animation-delay:.6s}.sb-wave i:nth-child(12){animation-delay:.66s}.sb-wave i:nth-child(13){animation-delay:.72s}.sb-wave i:nth-child(14){animation-delay:.78s}.sb-wave i:nth-child(15){animation-delay:.84s}.sb-wave i:nth-child(16){animation-delay:.9s}',
    '.sb-progress{height:2px;overflow:hidden;border-radius:999px;background:var(--line)}',
    '.sb-progress span{display:block;width:0;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--accent),var(--accent-2));transition:width .35s ease}',
    '.sb-files{display:flex;flex-wrap:wrap;gap:4px 10px;min-height:14px;margin-top:9px;color:var(--dim);font-size:8px;letter-spacing:.04em}',
    '.sb-file{display:inline-flex;align-items:center;gap:4px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sb-file::before{content:"";width:3px;height:3px;border-radius:50%;background:var(--accent);flex:none}',
    '.sb-hud.is-done .sb-hud-top b{color:var(--accent-2)}',
    '@keyframes sb-cursor-pulse{0%,100%{transform:scale(1);opacity:.36}50%{transform:scale(1.3);opacity:.1}}',
    '@keyframes sb-wave{0%,100%{height:20%;opacity:.45}50%{height:100%;opacity:.95}}',
    '@media(max-width:620px){.sb-hud{left:10px;right:10px;bottom:10px;width:auto;padding:12px}.sb-big-label{font-size:19px}.sb-roll{display:none}}'
  ].join('\n');
  document.head.appendChild(style);

  var canvas = document.createElement('canvas');
  canvas.className = 'sb-trail';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  var dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function random(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function wait(ms, token) {
    return new Promise(function (resolve) {
      window.setTimeout(function () {
        resolve(token === runToken);
      }, ms);
    });
  }

  for (var i = 0; i < 5; i++) {
    var el = document.getElementById('sb-cursor-' + i);
    if (!el) {
      el = document.createElement('div');
      el.id = 'sb-cursor-' + i;
      el.className = 'sb-back-cursor';
      el.setAttribute('aria-hidden', 'true');
      (stage || document.body).appendChild(el);
    }
    cursors.push({
      el: el,
      x: window.innerWidth * (0.15 + i * 0.17),
      y: window.innerHeight * 0.68,
      tx: window.innerWidth * (0.15 + i * 0.17),
      ty: window.innerHeight * 0.68,
      color: palette[i],
      visible: false,
      lastX: null,
      lastY: null
    });
  }

  var lastFrame = performance.now();
  function frame(now) {
    var dt = Math.min(48, now - lastFrame);
    lastFrame = now;
    if (ctx) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,' + (0.1 + Math.min(0.18, dt / 220)).toFixed(3) + ')';
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation = 'source-over';
    }
    for (var c = 0; c < cursors.length; c++) {
      var cursor = cursors[c];
      var ease = Math.min(1, dt / 130);
      cursor.x += (cursor.tx - cursor.x) * ease;
      cursor.y += (cursor.ty - cursor.y) * ease;
      cursor.el.style.transform = 'translate3d(' + cursor.x.toFixed(1) + 'px,' + cursor.y.toFixed(1) + 'px,0) translate(-50%,-50%)';
      if (cursor.visible && ctx) {
        if (cursor.lastX !== null) {
          ctx.globalAlpha = 0.26;
          ctx.strokeStyle = cursor.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cursor.lastX, cursor.lastY);
          ctx.lineTo(cursor.x, cursor.y);
          ctx.stroke();
        }
        cursor.lastX = cursor.x;
        cursor.lastY = cursor.y;
      } else {
        cursor.lastX = null;
        cursor.lastY = null;
      }
    }
    if (ctx) ctx.globalAlpha = 1;
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);

  function targetPoint(selector, index) {
    var el = document.querySelector(selector);
    if (!el) {
      return { x: window.innerWidth * 0.58, y: window.innerHeight * 0.38, el: null };
    }
    var rect = el.getBoundingClientRect();
    return {
      x: clamp(rect.left + rect.width * (0.3 + (index % 3) * 0.16), 24, window.innerWidth - 24),
      y: clamp(rect.top + Math.min(rect.height * 0.42, 170), 86, window.innerHeight - 30),
      el: el
    };
  }

  function scrollToTarget(el) {
    if (!el) return 0;
    var rect = el.getBoundingClientRect();
    if (rect.top >= 70 && rect.bottom <= window.innerHeight - 40) return 0;
    var absolute = rect.top + window.scrollY;
    var desired = Math.max(0, absolute - window.innerHeight * 0.28);
    window.scrollTo({ top: desired, behavior: 'smooth' });
    return 430;
  }

  function updateHud(event, index) {
    var label = document.getElementById('sb-agent-label');
    var action = document.getElementById('sb-agent-action');
    var live = document.getElementById('sb-live');
    var bar = document.getElementById('sb-bar');
    var files = document.getElementById('sb-files');
    if (label) label.textContent = event.agent_name || event.agent;
    if (action) {
      action.textContent = (event.label || event.action) + ' · ' + String(index + 1).padStart(2, '0') + ' / ' + String(events.length).padStart(2, '0');
    }
    if (live) live.textContent = 'BUILDING';
    if (bar) bar.style.width = Math.round(((index + 1) / events.length) * 100) + '%';
    var roll = document.querySelectorAll('#sb-roll i');
    for (var r = 0; r < roll.length; r++) {
      roll[r].classList.toggle('is-on', roll[r].textContent === event.agent);
    }
    if (files) {
      var seen = [];
      for (var e = 0; e <= index; e++) {
        if (events[e].file && seen.indexOf(events[e].file) === -1) seen.push(events[e].file);
      }
      files.replaceChildren();
      seen.slice(-4).forEach(function (path) {
        var span = document.createElement('span');
        span.className = 'sb-file';
        span.textContent = path;
        files.appendChild(span);
      });
    }
  }

  function placeSwarm(point, event, active) {
    for (var c = 0; c < cursors.length; c++) {
      var cursor = cursors[c];
      var offset;
      if (c === active) {
        offset = { x: random(-14, 14), y: random(-12, 12) };
        cursor.color = event.color || palette[c];
      } else {
        var angle = (Math.PI * 2 * c) / cursors.length + random(-0.25, 0.25);
        var radius = random(90, Math.min(230, window.innerWidth * 0.24));
        offset = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * 0.72 };
      }
      cursor.tx = clamp(point.x + offset.x, 14, window.innerWidth - 14);
      cursor.ty = clamp(point.y + offset.y, 70, window.innerHeight - 14);
      cursor.el.style.setProperty('--c', cursor.color);
    }
  }

  function reset() {
    all.forEach(function (el) {
      el.classList.remove('sb-done');
      el.classList.add('sb-pending');
    });
    if (stage) {
      stage.style.display = '';
      stage.style.opacity = '1';
    }
    if (back) {
      back.style.display = '';
      back.style.opacity = '1';
    }
    canvas.style.display = '';
    canvas.style.opacity = '1';
    resize();
    var hud = document.querySelector('.sb-hud');
    if (hud) hud.classList.remove('is-done');
    var live = document.getElementById('sb-live');
    if (live) live.textContent = 'LIVE';
    var label = document.getElementById('sb-agent-label');
    if (label) label.textContent = 'task-planner';
    var action = document.getElementById('sb-agent-action');
    if (action) action.textContent = 'BUILD 00 / ' + String(events.length).padStart(2, '0');
    var bar = document.getElementById('sb-bar');
    if (bar) bar.style.width = '0%';
    var files = document.getElementById('sb-files');
    if (files) files.replaceChildren();
    for (var c = 0; c < cursors.length; c++) {
      var cursor = cursors[c];
      cursor.x = window.innerWidth * (0.12 + c * 0.18);
      cursor.y = window.innerHeight * 0.7;
      cursor.tx = cursor.x;
      cursor.ty = cursor.y;
      cursor.visible = true;
      cursor.lastX = null;
      cursor.lastY = null;
      cursor.color = palette[c];
      cursor.el.style.setProperty('--c', cursor.color);
      cursor.el.style.opacity = '1';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function finish(immediate) {
    runToken++;
    busy = false;
    revealAll();
    var hud = document.querySelector('.sb-hud');
    if (hud) hud.classList.add('is-done');
    var live = document.getElementById('sb-live');
    if (live) live.textContent = 'READY';
    var label = document.getElementById('sb-agent-label');
    if (label) label.textContent = 'build complete';
    var action = document.getElementById('sb-agent-action');
    if (action) action.textContent = 'READY · ' + String(events.length).padStart(2, '0') + ' / ' + String(events.length).padStart(2, '0');
    var bar = document.getElementById('sb-bar');
    if (bar) bar.style.width = '100%';
    for (var c = 0; c < cursors.length; c++) {
      cursors[c].visible = false;
      cursors[c].el.style.opacity = '0';
    }
    if (immediate) {
      stopStage();
      return;
    }
    window.setTimeout(function () {
      if (stage) stage.style.opacity = '0';
      if (back) back.style.opacity = '0';
      canvas.style.opacity = '0';
      window.setTimeout(stopStage, 760);
    }, 760);
  }

  async function play() {
    var token = ++runToken;
    busy = true;
    reset();
    var ok = await wait(420, token);
    if (!ok) return;

    for (var index = 0; index < events.length; index++) {
      var event = events[index];
      var point = targetPoint(event.selector, index);
      var scrollWait = scrollToTarget(point.el);
      if (scrollWait) {
        ok = await wait(scrollWait, token);
        if (!ok) return;
        point = targetPoint(event.selector, index);
      }
      var active = index % cursors.length;
      placeSwarm(point, event, active);
      updateHud(event, index);
      var target = point.el;
      ok = await wait(event.duration || 620, token);
      if (!ok) return;
      if (target) {
        target.classList.remove('sb-pending');
        target.classList.add('sb-done');
        if (target.animate) {
          target.animate(
            [
              { opacity: 0, transform: 'translateY(16px)' },
              { opacity: 1, transform: 'none' }
            ],
            { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }
          );
        }
      }
      await wait(150, token);
      if (token !== runToken) return;
    }
    busy = false;
    finish(false);
  }

  function replay() {
    if (busy) return;
    play();
  }

  function skip() {
    finish(true);
  }

  window.SwarmPlayer = {
    replay: replay,
    skip: skip,
    manifest: manifest
  };

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'site-swarm:replay') replay();
    if (data.type === 'site-swarm:skip') skip();
  });

  play();
})();
