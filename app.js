// 《贰拾茶肆 · 一角》网页版 v0.2 —— 五幕流程（拾起 / 拨动 / 建造 / 见证 / 崩塌）
// 切片边界按垂直切片设计单 v1.2 第四节执行；画匠不署名。

(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var NS = 'http://www.w3.org/2000/svg';

  // ---------- DOM ----------
  var plot       = $('#plot');
  var sceneWrap  = $('#sceneWrap');
  var frag       = $('#fragment');
  var wall       = $('#wall');
  var wallHit    = $('#wallHit');
  var artist     = $('#artist');
  var lamp       = $('#lamp');
  var stove      = $('#stove');
  var table      = $('#table');
  var shellEl    = $('#shell');
  var blocks     = $('#blocks');
  var shadow     = $('#shadow');
  var speech     = $('#speech');
  var sense      = $('#sense');
  var timerEl    = $('#timer');
  var lineEl     = $('#line');
  var tray       = $('#tray');
  var pluckBtn   = $('#pluck');
  var toBuildBtn = $('#toBuild');
  var commitBtn  = $('#commit');
  var finger     = $('#finger');

  var cardEl   = $('#card');
  var cardTitle= $('#cardTitle');
  var cardMeta = $('#cardMeta');
  var cardBody = $('#cardBody');
  var cardPos  = $('#cardPos');
  var btnPrev  = $('#btnPrev');
  var btnNext  = $('#btnNext');
  var btnClose = $('#cardClose');

  var nameCard  = $('#nameCard');
  var nameInput = $('#nameInput');
  var nameOk    = $('#nameOk');
  var nameBlank = $('#nameBlank');

  var settle       = $('#settle');
  var settleTitle  = $('#settleTitle');
  var settleStamp  = $('#settleStamp');
  var settleShell  = $('#settleShell');
  var settleClosing= $('#settleClosing');
  var againBtn     = $('#againBtn');


  // ---------- 程序化声音（Web Audio，无外部素材）----------
  // 只用振荡器和白噪声合成：低频压迫、心跳、雾中脚步、灯芯轻响、崩塌闷响。
  var Sfx = (function () {
    var ctx = null, master = null, noiseBuf = null, amb = null, rumble = null, muted = false;

    function ensure() {
      if (ctx) return ctx;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { ctx = null; return null; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return ctx;
    }
    function unlock() {
      var c = ensure();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    }
    function setMuted(m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.5;
    }
    function isMuted() { return muted; }
    function toggle() { setMuted(!muted); return muted; }

    function blip(freq, dur, peak, type) {
      var c = ensure();
      if (!c || muted) return;
      var t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    function nburst(dur, peak, hz) {
      var c = ensure();
      if (!c || muted) return;
      var t = c.currentTime, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noiseBuf; src.loop = true;
      f.type = 'bandpass'; f.frequency.value = hz || 800; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(master);
      src.start(t);
      src.stop(t + dur + 0.05);
    }

    function paper() { nburst(0.22, 0.06, 2600); }
    function gear() { blip(58, 0.42, 0.28, 'sine'); nburst(0.5, 0.12, 820); blip(174, 0.2, 0.08, 'triangle'); }
    function step() { nburst(0.16, 0.07, 260); blip(64, 0.14, 0.1, 'sine'); }
    function place() { blip(74, 0.16, 0.15, 'sine'); nburst(0.1, 0.05, 520); }
    function stamp() { blip(46, 0.36, 0.24, 'sine'); nburst(0.12, 0.05, 220); }
    function tick() { blip(980, 0.12, 0.04, 'sine'); }

    function startAmbient() {
      var c = ensure();
      if (!c || amb) return;
      var t = c.currentTime;
      var dg = c.createGain();
      dg.gain.setValueAtTime(0.0001, t);
      dg.gain.linearRampToValueAtTime(0.045, t + 3.5);
      dg.connect(master);
      var o1 = c.createOscillator(), o2 = c.createOscillator();
      o1.type = 'sine'; o1.frequency.value = 55;
      o2.type = 'sine'; o2.frequency.value = 82.5;
      o1.connect(dg); o2.connect(dg); o1.start(); o2.start();

      var wg = c.createGain();
      wg.gain.setValueAtTime(0.0001, t);
      wg.gain.linearRampToValueAtTime(0.028, t + 4);
      wg.connect(master);
      var ws = c.createBufferSource();
      ws.buffer = noiseBuf; ws.loop = true;
      var wf = c.createBiquadFilter();
      wf.type = 'lowpass'; wf.frequency.value = 260;
      ws.connect(wf).connect(wg); ws.start();

      var timer = setInterval(function () {
        if (muted) return;
        blip(56, 0.18, 0.2, 'sine');
        setTimeout(function () { blip(50, 0.16, 0.13, 'sine'); }, 190);
      }, 2600);

      amb = { dg: dg, wg: wg, o1: o1, o2: o2, ws: ws, timer: timer };
    }

    function startRumble() {
      var c = ensure();
      if (!c || rumble) return;
      var t = c.currentTime;
      var src = c.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      var f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 55;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 4);
      src.connect(f).connect(g).connect(master);
      src.start();
      rumble = { src: src, g: g };
    }
    function stopRumble() {
      if (!rumble) return;
      try {
        rumble.g.gain.cancelScheduledValues(ctx.currentTime);
        rumble.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
        rumble.src.stop(ctx.currentTime + 1.5);
      } catch (e) {}
      rumble = null;
    }
    function boom() { blip(34, 1.5, 0.45, 'sine'); blip(48, 1.1, 0.25, 'triangle'); nburst(1.4, 0.3, 180); }
    function finish() {
      if (amb) {
        clearInterval(amb.timer);
        try {
          amb.dg.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.8);
          amb.wg.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.8);
        } catch (e) {}
        amb = null;
      }
      stopRumble();
    }

    return {
      unlock: unlock, setMuted: setMuted, isMuted: isMuted, toggle: toggle,
      paper: paper, gear: gear, step: step, place: place, stamp: stamp, tick: tick,
      startAmbient: startAmbient, startRumble: startRumble, stopRumble: stopRumble,
      boom: boom, finish: finish
    };
  })();

  // ---------- 状态 ----------
  var S = {
    act: 0,
    selected: null,
    placed: { fragment: false, stove: false, table: false },
    artistSeen: false,
    hintShown: false,
    lampTaken: false,
    wallCollapsed: false,
    carrying: false,
    named: false,
    name: '',
    shell: '',
    dateStr: '',
    collapse: null,
    hinted30: false,
    failureTimer: 0,
    finished: false
  };

  // 碎片中心坐标（变换用的基准）
  var FRAG_HOME = { x: 200, y: 600 };
  var FRAG_SLOT = { x: 310, y: 700 };
  var curFrag = { x: FRAG_HOME.x, y: FRAG_HOME.y };
  S.fragPos = { x: FRAG_HOME.x, y: FRAG_HOME.y };

  // 碎片卡内容
  var FRAGMENT = {
    title: '贰拾茶肆',
    meta: '清末 · 荒地'
  };
  // 碎片正文内嵌：这样不依赖本地服务器，file:// 直接打开也能读
  var TAOSHU_TEXT = "我记得那间茶肆。\n\n它在城外的荒地上，四周没有人家。地中央只有半面土墙，是先前哪户宅子塌剩下的。茶肆的人没有拆它，只把墙根下的土垫平，砌了一个灶台，摆开一张茶桌、两条矮凳，就算开张了。\n\n门口没有匾。木板是从旧船上拆下来的，木头泡得发黑，上面用炭写着\"一壶两文\"。字被雨冲淡过好几回，掌柜就一遍遍重写。\n\n掌柜姓周。他话少，客人坐下，不问喝什么，只提壶往碗里倒。茶是粗茶，水总是热的。喝完了，碗放在桌角，铜板压在碗底下。有人钱不够，周掌柜也不追；等人走远，他才把那半碗茶端回来，续上水，自己喝。\n\n那张茶桌是榆木的，桌面裂过一道，拿铜锔子锔住了。两条矮凳里，有一条腿短，垫着半块瓦。桌上常年放一只缺口碗，碗沿缺了一小块；周掌柜说，那只碗盛茶不烫手。\n\n我常去，是因为靠墙的那个位置能看见那道缝。缝从檐下起，斜着走到墙根。有人拿泥抹过两回，抹完没几天，又从旁边裂出来一道。后来周掌柜不抹了，只说：\"让它透透气。\"\n\n墙上挂着一盏油灯。灯油贵，夜里十有八九不点。只有天黑了还没走的客人，才看得见周掌柜把灯芯拨亮；光很小，只照得亮桌面和墙上巴掌大的一块。\n\n下雨天屋顶漏，周掌柜把木盆摆在桌边接水。客人挪凳子，挪来挪去，只挪出半尺干的地方。盆里的水满了，他就端出去泼在墙根，回来把盆摆正。\n\n石生是入秋以后来的，是个画匠。他带一本画夹，不画颜色，只画那面墙：哪块砖是空的，哪根梁吃劲，哪一道缝往哪边斜。周掌柜给他续茶不收钱，他就在墙上贴一张画。有一回他画完，退后几步，蹲下来，对着墙说：\"这面墙承重不对。\"说完就走了。第二天下雨，那幅画被淋花了；墙缝还在。\n\n入冬以后，墙顶开始掉土。有一回起风，一块土砸在灶台上，把锅沿磕出一个豁口。周掌柜拿锤子把豁口敲平，照旧烧水。有人劝他搬，他算了算，说：\"一壶两文，搬一趟得歇三回。\"\n\n后来门口的木板上换了字。不是炭写的，是用刀刻的：今日无茶。\n\n我再去的时候，灶台上的壶倒扣着，灶膛里是冷的；桌上那只缺口碗还在；墙缝比上回宽了一指。周掌柜不在，石生也没再来。\n\n那块\"一壶两文\"的木板，后来被哪家人拿去垫了门槛。半面墙还立着，墙根下的碎砖被草埋住了。\n\n后来有人说，夜里路过那片荒地，看见墙根下蹲着一个影子，手里捏着画夹，对着半面墙一页一页地翻。走近了，那里只有土墙和草。\n\n我记不清茶肆开了多久。我只记得一壶水、两文钱，半面墙，一盏很少点的油灯，一个说\"让它透透气\"的周掌柜，还有一个坐在墙边、只画墙的石生。\n";
  var pages = [];
  var page = 0;

  // ---------- 小工具 ----------
  function setAct(n) {
    S.act = n;
  }

  function say(text, ms, done) {
    if (speech._t) clearTimeout(speech._t);
    speech.textContent = text;
    speech.hidden = false;
    speech._t = setTimeout(function () {
      speech.hidden = true;
      if (done) done();
    }, ms);
  }

  function speakSeq(lines, done) {
    var i = 0;
    (function step() {
      if (i >= lines.length) { if (done) done(); return; }
      say(lines[i++], 2000, step);
    })();
  }

  function flash(text, ms, done) {
    if (sense._t) clearTimeout(sense._t);
    sense.textContent = text;
    sense.hidden = false;
    sense._t = setTimeout(function () {
      sense.hidden = true;
      if (done) done();
    }, ms);
  }

  function show(el) { el.removeAttribute('hidden'); }
  function hide(el) { el.setAttribute('hidden', ''); }
  function isHidden(el) { return el.hasAttribute('hidden'); }

  function today() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function svgPoint(ev) {
    var r = plot.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) / r.width * 400,
      y: (ev.clientY - r.top) / r.height * 800
    };
  }

  function fragSet(x, y) {
    curFrag.x = x; curFrag.y = y;
    frag.setAttribute('transform', 'translate(' + (x - FRAG_HOME.x) + ' ' + (y - FRAG_HOME.y) + ')');
  }

  // ---------- 地块（崩塌用） ----------
  var blockData = [];
  (function makeBlocks() {
    var cols = 5, rows = 4, x0 = 0, y0 = 340, w = 80, h = 115;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var rect = document.createElementNS(NS, 'rect');
        rect.setAttribute('x', x0 + c * w);
        rect.setAttribute('y', y0 + r * h);
        rect.setAttribute('width', w);
        rect.setAttribute('height', h);
        rect.setAttribute('fill', '#191611');
        rect.setAttribute('stroke', '#221e17');
        rect.setAttribute('stroke-width', '0.5');
        rect.setAttribute('class', 'block');
        blocks.appendChild(rect);
        blockData.push({ el: rect, th: 0 });
      }
    }
    blockData.forEach(function (b, i) {
      b.th = 0.12 + (i / (blockData.length - 1)) * 0.8;
    });
  })();

  // ---------- 第一幕：读碎片卡 ----------
  function openCard() {
    cardEl.hidden = false;
    page = 0;
    cardTitle.textContent = FRAGMENT.title;
    cardMeta.textContent = FRAGMENT.meta;
    pages = TAOSHU_TEXT.split(/\n\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean);
    renderPage();
  }

  function renderPage() {
    Sfx.paper();
    cardBody.innerHTML = '';
    var p = document.createElement('p');
    p.textContent = pages[page] || '';
    cardBody.appendChild(p);
    cardPos.textContent = '第 ' + (page + 1) + ' 段 / 共 ' + pages.length + ' 段';
    btnPrev.disabled = page === 0;
    var last = page === pages.length - 1;
    btnNext.textContent = last ? '读完了' : '下一段';
    btnNext.disabled = false;
  }

  function closeCard(completed) {
    cardEl.hidden = true;
    if (completed && S.act === 0) {
      S.act = 1;
      frag.classList.add('lit');
      pluckBtn.hidden = false;
    }
  }

  // ---------- 第二幕：拨动 ----------
  function pluck() {
    Sfx.gear();
    Sfx.startAmbient();
    pluckBtn.hidden = true;
    setAct(2);
    sceneWrap.classList.add('plucked');
    shadow.setAttribute('transform', 'rotate(-16 195 520)');
    shadow.setAttribute('opacity', '.36');
    lineEl.textContent = '';

    setTimeout(function () {
      show(wall);
      show(lamp);
      // 不自动出显影：让玩家自己走到墙前（点墙），"你别站那儿"才有对象
      setTimeout(function () { toBuildBtn.hidden = false; }, 1200);
    }, 700);
  }

  // 走到墙前：画匠的显影才出现，说那两句；结构提示只给一次
  wallHit.addEventListener('click', function () {
    if (S.act < 2 || isHidden(wall) || S.wallCollapsed) return;
    if (!S.artistSeen) {
      S.artistSeen = true;
      Sfx.step();
      artist.classList.add('show');
      artist.classList.add('look');
      setTimeout(function () { artist.classList.remove('look'); }, 2000);
      setTimeout(function () {
        speakSeq(['你别站那儿。', '这面墙承重不对，再撑两年就要塌。']);
      }, 1200);
    }
    if (!S.hintShown) {
      S.hintShown = true;
      flash('【结构感知】这面墙的裂缝走向异常。', 3400);
    }
  });

  // 取下油灯（墙塌后灯还在）
  lamp.addEventListener('click', function (ev) {
    ev.stopPropagation();
    if (S.lampTaken || S.wallCollapsed || isHidden(wall) || S.act < 2) return;
    S.lampTaken = true;
    lamp.setAttribute('transform', 'translate(68 230)');
    lamp.classList.add('taken');
  });

  // ---------- 第三幕：建造 ----------
  function startBuild() {
    toBuildBtn.hidden = true;
    setAct(3);
    tray.hidden = false;
    lineEl.textContent = '把三件东西安置下来';
  }

  function selectItem(item) {
    S.selected = (S.selected === item) ? null : item;
    var btns = tray.querySelectorAll('.tray-item');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('sel', btns[i].getAttribute('data-item') === S.selected);
    }
    plot.classList.toggle('placing', !!S.selected);
  }

  // 自由摆放：点哪放哪，只把落点限制在能站住的地面范围里
  function clampPlace(p) {
    return {
      x: Math.max(60, Math.min(340, p.x)),
      y: Math.max(560, Math.min(740, p.y))
    };
  }

  function place(item, pt) {
    if (S.placed[item]) return;
    var p = clampPlace(pt || { x: 200, y: 640 });
    Sfx.place();
    S.placed[item] = true;
    var btn = tray.querySelector('[data-item="' + item + '"]');
    if (btn) btn.classList.add('done');

    if (item === 'fragment') {
      S.fragPos = { x: p.x, y: p.y };
      fragSet(p.x, p.y);
    } else if (item === 'stove') {
      show(stove);
      stove.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') scale(1.9) translate(-85 -206)');
      stove.style.transform = 'translate(' + p.x + 'px, ' + p.y + 'px) scale(1.9) translate(-85px, -206px)';
    } else if (item === 'table') {
      show(table);
      table.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') scale(1.8) translate(-176 -215)');
      table.style.transform = 'translate(' + p.x + 'px, ' + p.y + 'px) scale(1.8) translate(-176px, -215px)';
    }

    S.selected = null;
    plot.classList.remove('placing');
    var btns = tray.querySelectorAll('.tray-item');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('sel');

    if (S.placed.fragment && S.placed.stove && S.placed.table) {
      lineEl.textContent = '三件都安置好了';
      commitBtn.hidden = false;
    }
  }

  // 顶栏/底栏与场景点击
  tray.addEventListener('click', function (ev) {
    var btn = ev.target.closest('.tray-item');
    if (btn) { selectItem(btn.getAttribute('data-item')); return; }
  });

  plot.addEventListener('click', function (ev) {
    if (S.act === 3 && S.selected) place(S.selected, svgPoint(ev));
  });

  // 点碎片：第一幕打开卡片
  frag.addEventListener('click', function (ev) {
    if (S.act <= 1) {
      ev.stopPropagation();
      if (cardEl.hidden) openCard();
    }
  });

  // ---------- 第四幕：见证 ----------
  function witness() {
    // 不 trim：玩家输入原样接纳；留空（真没输）和输了一串空格是两回事
    var raw = nameInput.value;
    S.named = raw.length > 0;
    S.name = raw;
    nameCard.hidden = true;
    tray.hidden = true;
    commitBtn.hidden = true;
    lineEl.textContent = '';
    setAct(4);

    S.dateStr = today();
    S.shell = String(1000 + Math.floor(Math.random() * 9000));
    Sfx.stamp();

    show(shellEl);

    flash('已见证 · 贰拾茶肆一角 · ' + S.dateStr, 2600, function () {
      flash('空壳 · 编号 ' + S.shell, 2600, function () {
        setTimeout(startCollapse, 600);
      });
    });
  }

  // ---------- 第五幕：崩塌 ----------
  function fmt(sec) {
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function startCollapse() {
    if (S.collapse) clearInterval(S.collapse.timerId);
    S.wallCollapsed = false;
    S.hinted30 = false;
    S.finished = false;
    plot.classList.add('to-door');
    setAct(5);
    lineEl.textContent = '把碎片搬到记忆档案馆门口';
    timerEl.hidden = false;
    timerEl.textContent = '1:00';
    blocks.classList.add('active');
    Sfx.startRumble();
    S.collapse = { start: Date.now(), duration: 60000, timerId: 0 };
    tick();
    S.collapse.timerId = setInterval(tick, 100);
  }

  function collapseWall() {
    Sfx.boom();
    S.wallCollapsed = true;
    wall.classList.add('sunk');
    if (!S.lampTaken) hide(lamp);
  }

  function inDoor(p) {
    return p.x >= 296 && p.x <= 396 && p.y >= 370 && p.y <= 556;
  }

  function deliver() {
    if (S.finished) return;
    S.finished = true;
    if (S.failureTimer) { clearTimeout(S.failureTimer); S.failureTimer = 0; }
    if (S.collapse) {
      clearInterval(S.collapse.timerId);
      S.collapse = null;
    }
    S.carrying = false;
    plot.classList.remove('dragging');
    plot.classList.remove('to-door');
    timerEl.hidden = true;
    setTimeout(showSettlement, 700);
  }

  function showSettlement() {
    settleTitle.hidden = !S.named;
    settleTitle.textContent = S.named ? S.name : '';
    settleTitle.classList.toggle('ws', S.named && S.name.trim().length === 0);
    settleStamp.textContent = '已见证 · ' + (S.named ? '贰拾茶肆一角 · ' : '') + S.dateStr;
    settleShell.textContent = '空壳 · 编号 ' + S.shell;
    settleClosing.textContent = S.named ? '不该被遗忘。' : '你活过。';
    settle.hidden = false;
  }

  function fail() {
    Sfx.stopRumble();
    if (S.collapse) {
      clearInterval(S.collapse.timerId);
      S.collapse = null;
    }
    S.carrying = false;
    plot.classList.remove('dragging');
    flash('没来得及。再来一次。', 2600);
    S.failureTimer = setTimeout(resetCollapse, 2900);
  }

  function resetCollapse() {
    S.failureTimer = 0;
    if (S.act !== 5 || !settle.hidden) return;
    fragSet(S.fragPos.x, S.fragPos.y);
    blocks.classList.remove('active');
    for (var i = 0; i < blockData.length; i++) blockData[i].el.classList.remove('sunk');
    wall.classList.remove('sunk');
    if (!S.lampTaken) show(lamp);
    startCollapse();
  }

  function tick() {
    var c = S.collapse;
    if (!c) return;
    var elapsed = Date.now() - c.start;
    var remain = Math.max(0, c.duration - elapsed) / 1000;
    timerEl.textContent = fmt(remain);
    var r = elapsed / c.duration;

    if (!S.wallCollapsed && remain <= 42) collapseWall();
    for (var i = 0; i < blockData.length; i++) {
      if (!blockData[i].el.classList.contains('sunk') && r > blockData[i].th) {
        blockData[i].el.classList.add('sunk');
      }
    }
    if (remain <= 30 && !S.hinted30) {
      S.hinted30 = true;
      Sfx.tick();
      flash('它还来得及。', 2400);
    }
    if (remain <= 0) fail();
  }

  // ---------- 搬运：拖到档案馆门口 ----------
  function clampFrag(x, y) {
    return { x: Math.max(10, Math.min(390, x)), y: Math.max(10, Math.min(790, y)) };
  }

  function cancelCarry() {
    S.carrying = false;
    plot.classList.remove('dragging');
    fragSet(S.fragPos.x, S.fragPos.y);
  }

  function moveFrag(ev) {
    if (S.act !== 5 || !S.carrying) return;
    var p = svgPoint(ev);
    var c = clampFrag(p.x, p.y);
    fragSet(c.x, c.y);
  }

  function endCarry(ev) {
    if (S.act !== 5 || !S.carrying) return;
    var p = svgPoint(ev);
    if (inDoor(p)) deliver();
    else cancelCarry();
  }

  plot.addEventListener('pointerdown', function (ev) {
    if (S.act !== 5 || settle.hidden === false || S.finished) return;
    var p = svgPoint(ev);
    if (S.carrying) {
      if (inDoor(p)) deliver();
      return;
    }
    var dx = p.x - curFrag.x, dy = p.y - curFrag.y;
    if (dx * dx + dy * dy <= 3600) {
      S.carrying = true;
      plot.classList.add('dragging');
      var c = clampFrag(p.x, p.y);
      fragSet(c.x, c.y);
      if (plot.setPointerCapture && ev.pointerId !== undefined) {
        try { plot.setPointerCapture(ev.pointerId); } catch (e) {}
      }
      if (ev.cancelable) ev.preventDefault();
    }
  });

  window.addEventListener('pointermove', moveFrag);
  window.addEventListener('pointerup', endCarry);
  window.addEventListener('pointercancel', endCarry);

  // 指尖光圈（拨动后）
  document.addEventListener('pointermove', function (ev) {
    if (!sceneWrap.classList.contains('plucked')) return;
    finger.classList.add('on');
    finger.style.left = ev.clientX + 'px';
    finger.style.top = ev.clientY + 'px';
  });
  document.addEventListener('pointerdown', function (ev) {
    if (!sceneWrap.classList.contains('plucked')) return;
    finger.classList.add('on');
    finger.style.left = ev.clientX + 'px';
    finger.style.top = ev.clientY + 'px';
  });

  // ---------- 事件绑定 ----------
  btnClose.addEventListener('click', function () { closeCard(false); });
  cardEl.addEventListener('click', function (ev) {
    if (ev.target === cardEl) closeCard(false);
  });
  btnPrev.addEventListener('click', function () {
    if (page > 0) { page--; renderPage(); }
  });
  btnNext.addEventListener('click', function () {
    if (page < pages.length - 1) { page++; renderPage(); }
    else closeCard(true);
  });

  pluckBtn.addEventListener('click', pluck);
  toBuildBtn.addEventListener('click', startBuild);
  commitBtn.addEventListener('click', function () {
    setAct(4);
    nameCard.hidden = false;
    nameInput.value = '';
    setTimeout(function () { nameInput.focus(); }, 50);
  });

  nameOk.addEventListener('click', witness);
  nameBlank.addEventListener('click', function () {
    nameInput.value = '';
    witness();
  });
  nameInput.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') witness();
  });

  againBtn.addEventListener('click', function () { location.reload(); });

  document.addEventListener('keydown', function (ev) {
    if (cardEl.hidden) return;
    if (ev.key === 'ArrowLeft' && page > 0) { page--; renderPage(); }
    if (ev.key === 'ArrowRight') {
      if (page < pages.length - 1) { page++; renderPage(); }
      else closeCard(true);
    }
    if (ev.key === 'Escape') closeCard(false);
  });

  // 声音开关（第一次点屏幕时解锁浏览器音频）
  document.addEventListener('pointerdown', function () { Sfx.unlock(); }, { passive: true });
  var soundToggle = $('#soundToggle');
  try { if (window.localStorage.getItem('sfx') === '0') Sfx.setMuted(true); } catch (e) {}
  function syncSoundBtn() {
    soundToggle.textContent = Sfx.isMuted() ? '静' : '声';
    soundToggle.classList.toggle('off', Sfx.isMuted());
  }
  if (soundToggle) {
    syncSoundBtn();
    soundToggle.addEventListener('click', function () {
      var m = Sfx.toggle();
      syncSoundBtn();
      try { window.localStorage.setItem('sfx', m ? '0' : '1'); } catch (e) {}
    });
  }

  // 初始
  setAct(0);
})();
