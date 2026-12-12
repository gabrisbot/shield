// SiteShield — userscript iniettato nel sito da TizenBrew (packageType: "mods").
// Blocca popup, richieste e elementi pubblicitari senza bisogno di API di sistema:
// opera dentro la pagina, dove TizenBrew ci fa entrare a document_start.
// ES5 volutamente: deve girare anche su Chromium vecchi (Tizen 5/6).
(function () {
  if (window.__siteShieldInstalled) { return; }
  window.__siteShieldInstalled = true;
  try {

  var BLOCK = [
    'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
    'googletagservices.com', 'googletagmanager.com', 'google-analytics.com',
    'adservice.google.com', '2mdn.net', 'adnxs.com', 'adsrvr.org',
    'adsafeprotected.com', 'amazon-adsystem.com', 'appnexus.com', 'bidswitch.net',
    'pubmatic.com', 'rubiconproject.com', 'openx.net', 'casalemedia.com',
    'smartadserver.com', '33across.com', 'sharethrough.com', 'teads.tv',
    'spotxchange.com', 'advertising.com', 'contextweb.com', 'improvedigital.com',
    'sovrn.com', 'lijit.com', 'gumgum.com', 'districtm.io', 'yieldmo.com',
    'media.net', 'adform.net', 'criteo.com', 'criteo.net', 'moatads.com',
    'zqtk.net', 'mathtag.com', 'taboola.com', 'taboolanews.com', 'outbrain.com',
    'zergnet.com', 'revcontent.com', 'mgid.com', 'dable.io', 'contentexchange.me',
    'propellerads.com', 'propellerclick.com', 'onclickads.net', 'popads.net',
    'popcash.net', 'popmyads.com', 'exoclick.com', 'exosrv.com', 'juicyads.com',
    'trafficjunky.com', 'trafficfactory.biz', 'adsterra.com', 'hilltopads.net',
    'clickadu.com', 'onclckds.com', 'onclckmn.com', 'adcash.com', 'clickaine.com',
    'a-ads.com', 'coinzilla.io', 'cointraffic.io', 'ad-maven.com', 'admaven.com',
    'adpushup.com', 'bidvertiser.com', 'vidoomy.com', 'adspyglass.com',
    'tsyndicate.com', 'scorecardresearch.com', 'quantserve.com', 'hotjar.com',
    'mixpanel.com', 'segment.io', 'segment.com', 'fullstory.com', 'clarity.ms',
    'connect.facebook.net', 'analytics.tiktok.com', 'bat.bing.com',
    'adsymptotic.com', 'krxd.net', 'bluekai.com', 'demdex.net',
    'googlesyndication.cn', 'yandex-ads.com', 'adfox.ru', 'rtbhouse.com'
  ];

  var count = 0;
  function log(msg) { try { console.log('[SiteShield] ' + msg); } catch (e) {} }

  function isBlockedHost(h) {
    if (!h) { return false; }
    h = String(h).toLowerCase();
    for (var i = 0; i < BLOCK.length; i++) {
      var d = BLOCK[i];
      if (h === d) { return true; }
      if (h.length > d.length && h.charAt(h.length - d.length - 1) === '.' && h.slice(-d.length) === d) { return true; }
    }
    return false;
  }

  function hostOf(u) {
    if (!u) { return ''; }
    try { return new URL(String(u), location.href).hostname; } catch (e) { return ''; }
  }

  // 2) livelli di blocco per path: cattura gli annunci serviti dallo stesso dominio
  //    del sito (es. /ads/, /adserver/, /popunder, /prebid, /vast). Solo token espliciti.
  var AD_PATH = /(^|[\/._-])(ads?|adv|advert|adserver|adframe|adzone|popunder|popup|prebid|vast|interstitial|preroll|sponsor)([\/._-]|$)/i;
  function pathIsAd(u) {
    if (!u) { return false; }
    var path;
    try { path = new URL(String(u), location.href).pathname; } catch (e) { return false; }
    var last = path.lastIndexOf('/');
    var tail = last > -1 ? path.slice(last) : path;
    // non toccare i file media veri (video/audio), anche se il path contiene "ad"
    if (/\.(mp4|m4s|m3u8|mpd|ts|webm|m4a|mp3|aac)$/i.test(tail)) { return false; }
    return AD_PATH.test(path);
  }

  function urlBlocked(u) {
    var host = hostOf(u);
    if (isBlockedHost(host)) { return true; }
    if (host === 'spbgc.com' && new URL(String(u), location.href).pathname === '/tag.min.js') { return true; }
    return pathIsAd(u);
  }

  // 1) popup: bloccati se verso un dominio in lista o senza gesto reale dell'utente
  var lastGesture = 0;
  var gestures = ['pointerdown', 'mousedown', 'click', 'keydown', 'touchstart'];
  for (var g = 0; g < gestures.length; g++) {
    window.addEventListener(gestures[g], function () { lastGesture = Date.now(); }, true);
  }
  var origOpen = window.open;
  window.open = function (u) {
    if (urlBlocked(u) || (Date.now() - lastGesture) > 1500) {
      count++;
      log('popup bloccato: ' + String(u));
      return null;
    }
    return origOpen.apply(window, arguments);
  };

  // 2) fetch
  if (window.fetch) {
    var origFetch = window.fetch;
    window.fetch = function (input) {
      var u = (typeof input === 'string') ? input : (input && input.url);
      if (urlBlocked(u)) {
        count++;
        log('fetch bloccato: ' + u);
        return Promise.reject(new TypeError('SiteShield: richiesta bloccata (' + u + ')'));
      }
      return origFetch.apply(this, arguments);
    };
  }

  // 3) XMLHttpRequest
  var origXhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    if (urlBlocked(u)) { count++; this.__ssBlocked = true; log('xhr bloccato: ' + u); }
    return origXhrOpen.apply(this, arguments);
  };
  var origXhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    if (this.__ssBlocked) { try { this.abort(); } catch (e) {} return; }
    return origXhrSend.apply(this, arguments);
  };

  // 4) sendBeacon
  if (navigator.sendBeacon) {
    var origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (u) {
      if (urlBlocked(u)) { count++; return false; }
      return origBeacon.apply(null, arguments);
    };
  }

  // 5) blocco alla sorgente: interetto src/href/data sia sulla proprietà sia su setAttribute.
  //    (rimuovere l'elemento dopo l'inserimento non basta: il caricamento e' gia' partito)
  function guardProp(proto, prop) {
    try {
      var desc = Object.getOwnPropertyDescriptor(proto, prop);
      if (!desc || !desc.set || !desc.get) { return; }
      Object.defineProperty(proto, prop, {
        configurable: true,
        enumerable: desc.enumerable,
        get: desc.get,
        set: function (v) {
          if (urlBlocked(v)) {
            count++;
            log('bloccato ' + prop + ': ' + v);
            return;                       // nessuna assegnazione => nessun caricamento
          }
          desc.set.call(this, v);
        }
      });
    } catch (e) {}
  }
  guardProp(HTMLScriptElement.prototype, 'src');
  guardProp(HTMLIFrameElement.prototype, 'src');
  guardProp(HTMLImageElement.prototype, 'src');
  guardProp(HTMLLinkElement.prototype, 'href');
  guardProp(HTMLEmbedElement.prototype, 'src');
  guardProp(HTMLObjectElement.prototype, 'data');
  if (window.HTMLSourceElement) { guardProp(HTMLSourceElement.prototype, 'src'); }

  var origSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    var n = String(name || '').toLowerCase();
    if ((n === 'src' || n === 'href' || n === 'data') && urlBlocked(value)) {
      count++;
      log('attributo bloccato ' + n + '=' + value);
      return;
    }
    return origSetAttribute.apply(this, arguments);
  };

  // 6) rete di sicurezza: elementi gia' nel DOM o inseriti dal parser
  var ATTR = { SCRIPT: 'src', IFRAME: 'src', IMG: 'src', LINK: 'href', EMBED: 'src', OBJECT: 'data', SOURCE: 'src' };
  var SEL = 'script,iframe,img,link,embed,object,source';

  function kill(el) {
    try {
      count++;
      if (el.tagName === 'SCRIPT') { el.type = 'javascript/blocked'; }
      el.removeAttribute('src');
      el.removeAttribute('href');
      el.removeAttribute('data');
      if (el.parentNode) { el.parentNode.removeChild(el); }
      log('elemento rimosso: ' + el.tagName);
    } catch (e) {}
  }

  function sweep(root) {
    if (!root || !root.querySelectorAll) { return; }
    var nodes = root.querySelectorAll(SEL);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var a = ATTR[el.tagName];
      if (a && urlBlocked(el.getAttribute(a))) { kill(el); }
    }
  }

  sweep(document);

  // Never remove nodes from the observer callback itself: a site that
  // immediately replaces them can otherwise keep the microtask queue busy forever.
  var pending = [], batchIndex = 0, recordIndex = 0, nodeIndex = 0, sweepTimer = null;
  function scheduleSweep() {
    if (sweepTimer === null) { sweepTimer = setTimeout(flushSweep, 150); }
  }
  function flushSweep() {
    sweepTimer = null;
    var steps = 0, until = Date.now() + 8;
    while (batchIndex < pending.length && steps++ < 60 && Date.now() < until) {
      var batch = pending[batchIndex];
      if (recordIndex >= batch.length) {
        pending[batchIndex++] = null;
        recordIndex = 0;
        continue;
      }
      var m = batch[recordIndex];
      if (m.type === 'attributes' && m.target) {
        var at = ATTR[m.target.tagName];
        if (at && document.documentElement.contains(m.target) && urlBlocked(m.target.getAttribute(at))) { kill(m.target); }
        recordIndex++;
        continue;
      }
      var added = m.addedNodes;
      if (!added || nodeIndex >= added.length) {
        recordIndex++;
        nodeIndex = 0;
      } else {
        var n = added[nodeIndex++];
        if (!n || n.nodeType !== 1 || !document.documentElement.contains(n)) { continue; }
        var a2 = ATTR[n.tagName];
        if (a2 && urlBlocked(n.getAttribute(a2))) { kill(n); continue; }
        sweep(n);
      }
    }
    if (batchIndex >= pending.length) {
      pending = [];
      batchIndex = 0;
    } else {
      if (batchIndex >= 64) { pending = pending.slice(batchIndex); batchIndex = 0; }
      scheduleSweep();
    }
  }
  var mo = new MutationObserver(function (muts) {
    pending.push(muts);
    scheduleSweep();
  });

  (function startObserver() {
    if (document.documentElement) {
      mo.observe(document.documentElement, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['src', 'href', 'data']
      });
      log('attivo (' + BLOCK.length + ' domini)');
    } else {
      setTimeout(startObserver, 10);
    }
  })();

  // 6) cosmetico: contenitori pubblicitari vuoti comuni
  var CSS = '.adsbox,.ad-slot,.ad-container,[id^="google_ads"],[id^="div-gpt-ad"],' +
            'ins.adsbygoogle,iframe[src*="doubleclick"],iframe[src*="googlesyndication"]' +
            '{display:none!important;height:0!important;width:0!important}';
  try {
    var st = document.createElement('style');
    st.type = 'text/css';
    st.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  // 7) navigazione a riquadri: le frecce spostano il focus tra gli elementi cliccabili (come l'OS del TV)
  var curTile = null, lastOutline = '';
  var CAND_SEL = 'a,button,input,select,textarea,[tabindex],[role="button"],' +
    '[onclick],[class*="card"],[class*="item"],[class*="poster"],[class*="cover"],' +
    '[class*="tile"],[class*="thumb"],[class*="movie"],[class*="serie"]';

  function rectOf(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) { return null; }
    try {
      var st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') { return null; }
    } catch (e) {}
    return r;
  }

  function candidates() {
    // Viewport rectangles become stale as soon as the page scrolls.
    var out = [], i, r, nodes;
    nodes = document.querySelectorAll(CAND_SEL);
    var cap = nodes.length > 600 ? 600 : nodes.length;
    for (i = 0; i < cap; i++) {
      r = rectOf(nodes[i]);
      if (r) { out.push({ el: nodes[i], r: r }); }
    }
    if (out.length < 4) {
      var all = document.querySelectorAll('div,li,figure');
      var lim = all.length > 800 ? 800 : all.length;
      for (i = 0; i < lim; i++) {
        try {
          if (all[i].offsetParent && window.getComputedStyle(all[i]).cursor === 'pointer') {
            r = rectOf(all[i]);
            if (r) { out.push({ el: all[i], r: r }); }
          }
        } catch (e) {}
      }
    }
    return out;
  }

  function highlight(el) {
    if (curTile !== el) {
      if (curTile) { try { curTile.style.outline = lastOutline; } catch (e) {} }
      curTile = el;
      if (el) { lastOutline = el.style.outline; el.style.outline = '3px solid #ff8c00'; }
    }
    if (!el) { return; }
    var r = el.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth) { return; }
    try { el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }); }
    catch (e) { try { el.scrollIntoView(false); } catch (ignored) {} }
  }

  function clickEl(el) {
    if (!el) { return false; }
    var r = el.getBoundingClientRect();
    return clickAt(r.left + r.width / 2, r.top + r.height / 2);
  }

  function tileNav(code) {
    var list = candidates();
    tileCount = list.length;
    if (!list.length) { return false; }
    var i, base = null;
    if (curTile && document.documentElement.contains(curTile)) { base = rectOf(curTile); }
    if (!base) {
      var vw0 = window.innerWidth || 1280, vh0 = window.innerHeight || 720;
      base = { left: vw0 / 2, right: vw0 / 2, top: vh0 / 2, bottom: vh0 / 2 };
    }
    var bx = (base.left + base.right) / 2, by = (base.top + base.bottom) / 2;
    var best = null, bestScore = 1e9;
    for (i = 0; i < list.length; i++) {
      var c = list[i];
      if (curTile && (c.el === curTile || c.el.contains(curTile) || curTile.contains(c.el))) { continue; }
      var cx = c.r.left + c.r.width / 2, cy = c.r.top + c.r.height / 2;
      var d1 = 0, d2 = 0;
      if (code === 39) { d1 = cx - bx; d2 = Math.abs(cy - by); }
      else if (code === 37) { d1 = bx - cx; d2 = Math.abs(cy - by); }
      else if (code === 40) { d1 = cy - by; d2 = Math.abs(cx - bx); }
      else if (code === 38) { d1 = by - cy; d2 = Math.abs(cx - bx); }
      else { continue; }
      if (d1 < 8 || d2 > d1 * 1.5) { continue; }
      var score = d1 + 2 * d2;
      if (score < bestScore) { bestScore = score; best = c.el; }
    }
    if (!best) { return false; }
    highlight(best);
    return true;
  }

  // 8) cursore libero (fallback quando la pagina non ha riquadri navigabili)
  var curX = 0, curY = 0, curEl = null;
  function ensureCursor() {
    if (curEl && curEl.parentNode) { return curEl; }
    if (!document.body) { return null; }
    curEl = document.createElement('div');
    curEl.id = '__ss_cursor';
    curEl.style.cssText = 'position:fixed;left:0;top:0;width:20px;height:20px;' +
      'margin:-10px 0 0 -10px;border-radius:50%;border:2px solid #fff;' +
      'background:rgba(255,140,0,.55);z-index:2147483647;pointer-events:none;' +
      'box-shadow:0 0 6px #000;display:none';
    document.body.appendChild(curEl);
    return curEl;
  }
  function drawCursor() {
    if (!curEl) { return; }
    curEl.style.left = curX + 'px';
    curEl.style.top = curY + 'px';
  }
  function showCursor(on) {
    ensureCursor();
    if (curEl) { curEl.style.display = on ? 'block' : 'none'; }
  }
  function initPos() {
    if (!curX && !curY) {
      curX = Math.round((window.innerWidth || 1280) / 2);
      curY = Math.round((window.innerHeight || 720) / 2);
    }
  }
  function clickAt(x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el) { return false; }
    var o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
    var names = ['mousemove', 'mousedown', 'mouseup'];
    for (var i = 0; i < names.length; i++) {
      try { el.dispatchEvent(new MouseEvent(names[i], o)); } catch (e) {}
    }
    try { if (typeof el.click === 'function') { el.click(); } } catch (e) {}
    return true;
  }

  var VER = '1.0.9', hudEl = null, presses = 0, tileCount = 0;
  var ticks = 0, lastKeyStatus = 'nessun tasto';
  function hudShow(txt) {
    if (!document.body) { return; }
    if (!hudEl || !hudEl.parentNode) {
      hudEl = document.createElement('div');
      hudEl.id = '__ss_hud';
      hudEl.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483647;' +
        'background:rgba(0,0,0,.72);color:#ffb04d;font:13px monospace;padding:6px 9px;' +
        'border-radius:6px;pointer-events:none';
      document.body.appendChild(hudEl);
    }
    hudEl.textContent = txt;
  }
  function refreshHud() {
    var active = document.activeElement;
    var focused = document.hasFocus && document.hasFocus();
    hudShow('SiteShield ' + VER + ' · ' + lastKeyStatus + ' · attivo ' + ticks +
      ' · focus ' + (focused ? 'sì' : 'no') +
      (active ? ' / ' + active.tagName : ''));
  }
  setInterval(function () { ticks++; refreshHud(); }, 1000);

  function handleKey(code) {
    var w = window.innerWidth || 1280, h = window.innerHeight || 720;
    if (code === 33 || code === 427) { window.scrollBy(0, -h * 0.8); return true; }
    if (code === 34 || code === 428) { window.scrollBy(0, h * 0.8); return true; }
    if (code === 13 || code === 32) {
      if (curTile && document.documentElement.contains(curTile)) { return clickEl(curTile); }
      initPos(); showCursor(true); drawCursor();
      return clickAt(curX, curY);
    }
    if (code !== 37 && code !== 38 && code !== 39 && code !== 40) { return false; }
    if (tileNav(code)) { showCursor(false); return true; }
    // At a tile boundary, scroll immediately instead of consuming repeated arrows with an invisible cursor.
    if (tileCount && (code === 38 || code === 40)) {
      var before = window.scrollY;
      window.scrollBy({top: (code === 38 ? -1 : 1) * Math.round(h * 0.55), behavior: 'instant'});
      if (window.scrollY !== before && curTile) {
        var old = curTile.getBoundingClientRect();
        if (old.bottom <= 0 || old.top >= h) { highlight(null); }
      }
      return true;
    }
    if (tileCount && curTile) { return true; }
    highlight(null);
    // No tiles on this page: keep the free cursor as a fallback.
    ensureCursor(); initPos(); showCursor(true);
    var step = 24;
    if (code === 37) { curX -= step; }
    else if (code === 39) { curX += step; }
    else if (code === 38) { if (curY - step < 0) { window.scrollBy(0, -120); } else { curY -= step; } }
    else if (code === 40) { if (curY + step > h - 1) { window.scrollBy(0, 120); } else { curY += step; } }
    curX = Math.max(0, Math.min(w - 1, curX));
    curY = Math.max(0, Math.min(h - 1, curY));
    drawCursor();
    return true;
  }

  var namedKeys = {ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
    Left: 37, Up: 38, Right: 39, Down: 40, Enter: 13, PageUp: 33, PageDown: 34};
  var lastDown = {};
  function onRemoteKey(e) {
    var raw = e.keyCode || e.which || 0;
    var c = namedKeys[e.key] || namedKeys[e.code] || namedKeys[e.keyIdentifier] || raw;
    var arrow = c >= 37 && c <= 40;
    var known = arrow || c === 13 || c === 32 || c === 33 || c === 34 || c === 427 || c === 428;
    var editable = e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
    var isUp = e.type === 'keyup', now = Date.now();
    var paired = isUp && lastDown[c] && now - lastDown[c] < 10000;
    if (known) {
      if (isUp) { delete lastDown[c]; } else { lastDown[c] = now; }
    }
    var handled = false;
    if (known && !editable && (!isUp || (arrow && !paired))) {
      try { handled = (e.repeat && (c === 13 || c === 32)) || handleKey(c); } catch (err) { log(String(err)); }
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
    presses++;
    lastKeyStatus = e.type + ' ' + c + ' (#' + presses + ') · ' +
      (editable ? 'campo attivo' : !known ? 'non mappato' : 'riquadri ' + tileCount);
    refreshHud();
  }
  window.addEventListener('keydown', onRemoteKey, true);
  window.addEventListener('keyup', onRemoteKey, true);
  window.addEventListener('mousemove', function (ev) {
    if (ev && ev.isTrusted) { showCursor(false); }
  }, true);

  window.__siteShield = {
    blocked: function () { return count; },
    domains: BLOCK.length,
    keys: handleKey,
    pos: function () { return [curX, curY]; },
    tile: function () { return curTile ? (curTile.id || curTile.className || curTile.tagName) : null; },
    tiles: function () { return candidates().length; }
  };

  } catch (e) {
    try { console.log('[SiteShield] filtro parziale, errore:', e && e.message ? e.message : e); } catch (e2) {}
  }
})();
