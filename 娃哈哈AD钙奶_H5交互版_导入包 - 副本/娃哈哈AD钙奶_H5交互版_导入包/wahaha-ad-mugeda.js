/* ============================================================================
 * 娃哈哈 AD 钙奶 H5 · 木疙瘩交互脚本（纯 JS，无外部依赖，不含 HTML 标签）
 * ----------------------------------------------------------------------------
 * 【接入步骤】
 * 1. 在木疙瘩舞台上把需要交互的元素命名为下表里的 id；脚本只接管“交互与判定”，
 *    排版、图片、配色请在木疙瘩编辑器里完成。
 * 2. 打开舞台上方「JS」脚本窗口，把本文件整段粘贴进去。
 * 3. 在木疙瘩「行为 → 属性控制 → 回调函数」里，按元素/帧需要绑定下面的全局函数：
 *      WAH.stamp()       打卡盖章（长卷场景的“打卡”按钮）
 *      WAH.answer(optEl)  答题选项被点（optEl 为被点选项元素，木疙瘩回调传当前元素）
 *      WAH.flipCard(card)翻开一张回忆卡（card 为当前卡片元素）
 *      WAH.shakeBottle() 摇瓶冒泡（摇瓶场景的瓶子元素点击回调）
 *      WAH.quizAnswer(optEl) 人格测试选项被点
 *      WAH.retest()      人格测试重测
 *      WAH.checkPass()   集章册点击“领取通行证”
 * 4. 全局状态（酸甜值、已得章）挂在 window.WAH.state，可在其它函数里读取。
 *
 * 【舞台元素 id 对照表】
 *   scoreTotal  酸甜值总数（常驻状态栏）
 *   say         轻提示条（可选；缺失时脚本自动创建一条浮动提示）
 *   rail / dots / rlPrev / rlNext  长卷横滑与圆点（可选）
 *   qno / qt / opts / seals / qtip  答题场景
 *   board / tray / score           拼图场景
 *   fcards                         翻卡场景容器
 *   bottle / bubbles / shakeCount / shakeTip  摇瓶场景
 *   quizBox                        人格测试容器
 *   pTag / pVal / endTag           海报 / 尾页结果回填
 *   grid / pbar / pct / note / btnPass       集章册场景
 * ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 全局状态 ---------------- */
  var MAX = 100;
  var state = {
    got: { feng: 0, qa: 0, pz: 0, mem: 0 },
    score: 0,
    qok: 0,        // 答对数
    fFlipped: 0,   // 已翻回忆卡数
    shakeN: 0,     // 摇瓶次数
    personality: '草莓酸甜派'
  };

  /* ---------------- 工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function addScore(n) {
    state.score = Math.min(MAX, state.score + n);
    var t = $('scoreTotal');
    if (t) t.textContent = state.score;
  }

  /* 轻提示：优先复用舞台上的 #say，没有则自建一条浮动提示条 */
  var sayTimer = null;
  function toast(msg) {
    var el = $('say');
    if (!el) {
      el = document.createElement('div');
      el.id = 'say';
      el.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);' +
        'background:rgba(43,30,30,.86);color:#fff;font-size:13px;padding:9px 16px;' +
        'border-radius:999px;z-index:9999;pointer-events:none;opacity:0;transition:opacity .2s;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { el.style.opacity = '0'; }, 1800);
  }

  /* ============================================================================
   * 模块一：长卷打卡（点“打卡”盖一枚开心章，酸甜值 +25）
   * 绑定：打卡按钮行为回调 → WAH.stamp()
   * ========================================================================== */
  function stamp() {
    if (state.got.feng) { toast('开心章已到手啦'); return; }
    state.got.feng = 1;
    addScore(25);
    toast('开心章到手 · 酸甜值 +25');
  }

  /* ============================================================================
   * 模块二：酸甜小问答（3 题，答对 ≥2 得问答章，酸甜值 +25）
   * 选项元素需带 data-i 下标；脚本在 #opts 上做事件委托。
   * ========================================================================== */
  var QS = [
    { q: '娃哈哈 AD 钙奶是以什么为基础？', o: ['牛奶', '矿泉水', '果汁'], a: 0 },
    { q: '它添加了哪两种维生素，帮助钙质吸收？', o: ['维C + 维E', '维A + 维D', 'B 族维生素'], a: 1 },
    { q: 'AD 钙奶的经典口感是？', o: ['苦苦涩涩', '咸咸鲜鲜', '酸酸甜甜'], a: 2 }
  ];
  var qi = 0, qLock = false;

  function renderQuestion() {
    var qno = $('qno'), qt = $('qt'), opts = $('opts');
    if (!qt || !opts) return;
    var it = QS[qi];
    qLock = false;
    if (qno) qno.textContent = '第 ' + (qi + 1) + ' / 3 题';
    qt.textContent = it.q;
    opts.innerHTML = '';
    it.o.forEach(function (text, i) {
      var d = document.createElement('div');
      d.className = 'opt';
      d.dataset.i = i;
      d.innerHTML = '<b>' + 'ABCD'[i] + '</b><span>' + text + '</span>';
      opts.appendChild(d);
    });
  }

  function answer(optEl) {
    var opts = $('opts');
    if (!opts || qLock) return;
    var idx = +(optEl && optEl.dataset.i);
    var it = QS[qi];
    qLock = true;
    if (idx === it.a) {
      optEl.classList.add('ok');
      var seals = document.querySelectorAll('#seals span');
      if (seals[qi]) seals[qi].classList.add('got');
      state.qok++;
      var qtip = $('qtip');
      if (qtip) qtip.textContent = state.qok >= 2 ? '问答章已到手' : '再答对一题可得章';
    } else {
      optEl.classList.add('no');
      var right = opts.children[it.a];
      if (right) right.classList.add('ok');
      var qtip2 = $('qtip');
      if (qtip2) qtip2.textContent = '正确答案已标出';
    }
    setTimeout(nextQuestion, 760);
  }

  function nextQuestion() {
    if (qi < QS.length - 1) { qi++; renderQuestion(); return; }
    state.got.qa = state.qok >= 2 ? 1 : 0;
    if (state.got.qa) addScore(25);
  }

  /* 答题选项事件委托（舞台 #opts 存在时自动绑定） */
  function bindQuiz() {
    var opts = $('opts');
    if (!opts) return;
    opts.addEventListener('click', function (e) {
      var opt = e.target.closest('.opt');
      if (opt) answer(opt);
    });
    renderQuestion();
  }

  /* ============================================================================
   * 模块三：酸甜拼图（3×3 拖拽吸附，拼满 9 块得拼图章，酸甜值 +25）
   * 舞台需有 #board（虚格拉槽）与 #tray（待选区）；缩略计数 #score。
   * ========================================================================== */
  var CELL = 104, TOL = 84;
  var slots = [], placed = 0;

  function hitSlot(x, y) {
    var board = $('board');
    if (!board) return -1;
    var br = board.getBoundingClientRect();
    var c = Math.round((x - br.left - CELL / 2) / CELL);
    var r = Math.round((y - br.top - CELL / 2) / CELL);
    if (c < 0 || c > 2 || r < 0 || r > 2) return -1;
    return r * 3 + c;
  }

  function buildPuzzle() {
    var board = $('board'), trayEl = $('tray'), scoreEl = $('score');
    if (!board || !trayEl) return;
    board.querySelectorAll('.pc2').forEach(function (e) { e.remove(); });
    trayEl.innerHTML = '';
    slots = []; placed = 0;
    if (scoreEl) scoreEl.textContent = '0';

    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      var s = document.createElement('div');
      s.className = 'slot';
      s.style.left = (c * CELL) + 'px';
      s.style.top = (r * CELL) + 'px';
      board.appendChild(s);
      slots.push(s);
    }

    var nums = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(function () { return Math.random() - 0.5; });
    nums.forEach(function (n) {
      var pc = document.createElement('div');
      pc.className = 'pc2';
      pc.style.backgroundPosition = '-' + ((n % 3) * CELL) + 'px -' + (Math.floor(n / 3) * CELL) + 'px';
      pc.dataset.n = n;
      var sx = 0, sy = 0, ox = 0, oy = 0, moving = false, hot = -1;

      pc.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (pc.dataset.done) return;
        e.preventDefault();
        moving = true;
        var rect = pc.getBoundingClientRect();
        sx = e.clientX; sy = e.clientY; ox = rect.left; oy = rect.top;
        pc.classList.add('pick');
        pc.style.position = 'fixed'; pc.style.zIndex = '99';
        pc.style.left = rect.left + 'px'; pc.style.top = rect.top + 'px';
        pc.setPointerCapture(e.pointerId);
      });
      pc.addEventListener('pointermove', function (e) {
        if (!moving) return;
        e.stopPropagation();
        var nx = ox + e.clientX - sx, ny = oy + e.clientY - sy;
        pc.style.left = nx + 'px'; pc.style.top = ny + 'px';
        var hs = hitSlot(nx + CELL / 2, ny + CELL / 2);
        if (hs !== hot) {
          if (hot >= 0) slots[hot].classList.remove('hot');
          hot = hs;
          if (hot >= 0) slots[hot].classList.add('hot');
        }
      });
      pc.addEventListener('pointerup', function (e) {
        if (!moving) return;
        moving = false; e.stopPropagation();
        pc.classList.remove('pick');
        if (hot >= 0) slots[hot].classList.remove('hot');
        var n0 = +pc.dataset.n;
        var cx = parseFloat(pc.style.left) + CELL / 2;
        var cy = parseFloat(pc.style.top) + CELL / 2;
        var br = board.getBoundingClientRect();
        var tx = br.left + (n0 % 3) * CELL + CELL / 2;
        var ty = br.top + Math.floor(n0 / 3) * CELL + CELL / 2;
        var dist = Math.hypot(cx - tx, cy - ty);
        if (dist < TOL || hot === n0) {
          pc.style.position = 'absolute';
          pc.style.left = ((n0 % 3) * CELL) + 'px';
          pc.style.top = (Math.floor(n0 / 3) * CELL) + 'px';
          pc.classList.add('done'); pc.dataset.done = '1';
          board.appendChild(pc);
          placed++;
          if (scoreEl) scoreEl.textContent = String(placed * 11);
          if (placed === 9) winPuzzle();
        } else {
          pc.style.position = ''; pc.style.zIndex = ''; pc.style.left = ''; pc.style.top = '';
        }
      });
      trayEl.appendChild(pc);
    });
  }

  function winPuzzle() {
    state.got.pz = 1;
    addScore(25);
    toast('拼图完成 · 拼图章到手');
  }

  /* ============================================================================
   * 模块四：回忆翻卡（翻满 4 张得回忆章，酸甜值 +25）
   * 绑定：每张卡行为回调 → WAH.flipCard(card)
   * ========================================================================== */
  function flipCard(card) {
    if (!card || card.classList.contains('on')) return;
    card.classList.add('on');
    state.fFlipped++;
    var fwd = $('fwdMem');
    if (fwd) fwd.textContent = state.fFlipped >= 4 ? '去测酸甜人格' : '再翻 ' + (4 - state.fFlipped) + ' 张';
    if (!state.got.mem && state.fFlipped >= 4) {
      state.got.mem = 1;
      addScore(25);
      toast('回忆章到手 · 酸甜值 +25');
    }
  }

  /* 翻卡容器事件委托（#fcards 存在时自动绑定） */
  function bindFlip() {
    var box = $('fcards');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var card = e.target.closest('.fcard');
      if (card) flipCard(card);
    });
  }

  /* ============================================================================
   * 模块五：摇一摇 · 冒泡泡（点瓶子冒 emoji 泡泡，纯脚本自建元素）
   * 绑定：瓶子元素点击回调 → WAH.shakeBottle()
   * ========================================================================== */
  var BUB = ['✨', '🍓', '💧', '⭐', '🫧'];
  function shakeBottle() {
    var bottle = $('bottle'), bubbles = $('bubbles'),
        countEl = $('shakeCount'), tip = $('shakeTip');
    if (!bottle || !bubbles) return;
    state.shakeN++;
    if (countEl) countEl.textContent = state.shakeN;

    bottle.classList.remove('shake'); void bottle.offsetWidth; bottle.classList.add('shake');

    for (var k = 0; k < 3; k++) {
      var b = document.createElement('span');
      b.className = 'bub';
      b.textContent = pick(BUB);
      b.style.left = (30 + Math.random() * 40) + '%';
      b.style.animationDelay = (k * 0.12) + 's';
      bubbles.appendChild(b);
      setTimeout(function (node) { return function () { node.remove(); }; }(b), 1200);
    }
    if (tip) tip.textContent = state.shakeN >= 3 ? '运气满满，可以去集章册啦'
      : ('已摇 ' + state.shakeN + ' 次 · 酸甜值持续发酵中');
  }

  /* ============================================================================
   * 模块六：人格测试（3 题分支 → 回填海报 / 尾页）
   * ========================================================================== */
  var quiz = [
    { q: '周末更想怎么过？', a: ['约朋友出门逛吃', '宅家追剧喝东西'], w: ['草莓', '原味'] },
    { q: '心情低落时，你更想？', a: ['吃点甜的就好', '来一点清爽解脱'], w: ['草莓', '柠檬'] },
    { q: '朋友突然约你，你通常？', a: ['立刻收拾赴约', '先看当天状态'], w: ['草莓', '原味'] }
  ];
  var qi2 = 0, qs = { 草莓: 0, 柠檬: 0, 原味: 0 };

  function renderQuiz() {
    var box = $('quizBox');
    if (!box) return;
    if (qi2 >= quiz.length) {
      var max = Object.keys(qs).sort(function (a, b) { return qs[b] - qs[a]; })[0];
      var map = { 草莓: '草莓酸甜派', 柠檬: '柠檬清爽派', 原味: '原味温柔派' };
      state.personality = map[max];
      fillPoster();
      return;
    }
    var it = quiz[qi2];
    box.innerHTML =
      '<div class="eyebrow">TEST ' + (qi2 + 1) + ' / 3</div>' +
      '<h2 class="h2">你是哪种酸甜人格</h2>' +
      '<div class="qbox"><h3>' + it.q + '</h3><div id="qopts" class="opts"></div></div>';
    var ob = document.getElementById('qopts');
    it.a.forEach(function (text, i) {
      var d = document.createElement('div');
      d.className = 'opt'; d.dataset.i = i;
      d.innerHTML = '<b>' + 'AB'[i] + '</b><span>' + text + '</span>';
      ob.appendChild(d);
    });
    ob.querySelectorAll('.opt').forEach(function (o) {
      o.onclick = function () { quizAnswer(o); };
    });
  }

  function quizAnswer(optEl) {
    var it = quiz[qi2];
    qs[it.w[+(optEl.dataset.i)]]++;
    qi2++;
    renderQuiz();
  }

  function retest() {
    qi2 = 0; qs = { 草莓: 0, 柠檬: 0, 原味: 0 };
    renderQuiz();
  }

  function fillPoster() {
    var pTag = $('pTag'), pVal = $('pVal'), endTag = $('endTag');
    if (pTag) pTag.textContent = state.personality;
    if (pVal) pVal.textContent = '酸甜值 ' + state.score + ' / 100';
    if (endTag) endTag.textContent = state.personality;
  }

  /* ============================================================================
   * 模块七：集章册（四章齐 + 酸甜值满 100 才解锁通行证）
   * 绑定：“领取通行证”按钮回调 → WAH.checkPass()
   * ========================================================================== */
  var NEED = { 1: '长卷打卡', 2: '答对两题', 3: '拼图完成', 4: '翻开回忆卡' };
  var MAP = { 1: 'feng', 2: 'qa', 3: 'pz', 4: 'mem' };

  function paintGrid() {
    var cells = document.querySelectorAll('#grid .cell');
    cells.forEach(function (c) {
      c.classList.toggle('got', !!state.got[MAP[+c.dataset.c]]);
    });
    var miss = Array.prototype.filter.call(cells, function (c) {
      return !c.classList.contains('got');
    }).map(function (c) { return NEED[+c.dataset.c]; });
    var full = miss.length === 0 && state.score >= MAX;

    var pbar = $('pbar'), pct = $('pct'), note = $('note'), btn = $('btnPass');
    if (pbar) pbar.style.width = state.score + '%';
    if (pct) pct.textContent = '酸甜值 ' + state.score + ' / 100';
    if (note) note.textContent = full ? '酸甜值已攒满 100% · 这瓶小开心为你而留'
      : miss.length > 0 ? ('还差 ' + miss.length + ' 枚：' + miss.join('、'))
      : '四章已齐 · 再把酸甜值攒到 100';
    if (btn) btn.disabled = !full;
  }

  function checkPass() {
    var ok = state.got.feng && state.got.qa && state.got.pz && state.got.mem && state.score >= MAX;
    if (ok) { toast('通行证已领取 · 酸甜之旅圆满'); }
    else { toast('酸甜值攒满 100% 才能开启结束页'); }
    return ok;
  }

  /* ---------------- 舞台元素就位后自动绑定 ---------------- */
  function init() {
    bindQuiz();
    buildPuzzle();
    bindFlip();
    // 海报/尾页回填兜底
    fillPoster();
    paintGrid();
  }

  /* 木疙瘩场景载入完成后调用；脚本窗口里若 DOM 已就绪可直接执行 init() */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ---------------- 对外暴露 ---------------- */
  window.WAH = {
    state: state,
    stamp: stamp,
    answer: answer,
    flipCard: flipCard,
    shakeBottle: shakeBottle,
    quizAnswer: quizAnswer,
    retest: retest,
    checkPass: checkPass,
    paintGrid: paintGrid,
    fillPoster: fillPoster,
    renderQuestion: renderQuestion,
    buildPuzzle: buildPuzzle
  };
})();
