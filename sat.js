/* Mục SAT: theo dõi lộ trình học SAT, cùng khung với mục IELTS.
   - Thẻ "Tiến độ hiện tại": điểm hiện tại / mục tiêu của Reading & Writing và Math (200-800), tổng 400-1600.
     Bấm thẳng vào số để sửa.
   - Hạng mục theo nguồn luyện (Bluebook, Khan Academy, Question Bank, UWorld/khác): mỗi nguồn có các ô số
     hoàn thành (xám = chưa có điểm, hồng = đã có điểm, xanh = hoàn thành); mỗi ô chứa nhiều lần làm với ngày,
     điểm RW, điểm Math, ghi chú.
   - Trung bình theo nguồn và biểu đồ điểm qua các lần làm.
   Dữ liệu lưu ở một khóa có tiền tố 'ielts-tracker-' nên tự được sao lưu và đồng bộ. */
(function () {
  var root = document.getElementById('sat-root');
  if (!root) return;

  var KEY = 'ielts-tracker-sat';
  var SKILLS = [
    { key: 'rw', label: 'Reading & Writing', color: '#6B54CC' },
    { key: 'math', label: 'Math', color: '#0E9488' }
  ];
  var SOURCES = [
    { id: 'bluebook', label: 'Bluebook', unit: 'Đề', full: 'Bluebook · Đề thi thử chính thức' },
    { id: 'khan', label: 'Khan Academy', unit: 'Bài', full: 'Khan Academy · Official SAT Practice' },
    { id: 'qbank', label: 'Question Bank', unit: 'Bộ', full: 'Question Bank của College Board' },
    { id: 'other', label: 'UWorld / Khác', unit: 'Bài', full: 'UWorld, Princeton Review và nguồn khác' }
  ];
  var MIN = 200, MAX = 800;

  /* ===== Dữ liệu ===== */
  function defaults() {
    return {
      goals: { rw: { baseline: 600, target: 790 }, math: { baseline: 600, target: 780 } },
      max: { bluebook: 6, khan: 10, qbank: 10, other: 10 },
      units: { bluebook: {}, khan: {}, qbank: {}, other: {} },
      others: { rw: [{}], math: [{}] }
    };
  }
  function clampScore(v) { return Math.max(MIN, Math.min(MAX, Math.round(v / 10) * 10)); }
  function num(v) {
    if (v === undefined || v === null || v === '') return null;
    var n = parseFloat(v);
    return isNaN(n) ? null : n;
  }

  function load() {
    var st = defaults();
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        SKILLS.forEach(function (s) {
          var g = raw.goals && raw.goals[s.key];
          if (g && num(g.baseline) !== null) st.goals[s.key].baseline = clampScore(num(g.baseline));
          if (g && num(g.target) !== null) st.goals[s.key].target = clampScore(num(g.target));
        });
        SOURCES.forEach(function (src) {
          var m = raw.max && parseInt(raw.max[src.id], 10);
          if (m >= 1 && m <= 60) st.max[src.id] = m;
          var u = raw.units && raw.units[src.id];
          if (u && typeof u === 'object') {
            Object.keys(u).forEach(function (n) {
              var unit = u[n];
              if (!unit || typeof unit !== 'object') return;
              var tests = Array.isArray(unit.tests) && unit.tests.length ? unit.tests : [{}];
              st.units[src.id][n] = { completed: !!unit.completed, tests: tests.map(function (t) { return t && typeof t === 'object' ? t : {}; }) };
            });
          }
        });
        SKILLS.forEach(function (sk) {
          var arr = raw.others && raw.others[sk.key];
          if (Array.isArray(arr) && arr.length) st.others[sk.key] = arr.map(function (r) { return r && typeof r === 'object' ? r : {}; });
        });
      }
    } catch (e) { /* bỏ qua dữ liệu lỗi */ }
    return st;
  }

  var state = load();
  var activeSource = SOURCES[0].id;
  var activeUnit = { bluebook: 1, khan: 1, qbank: 1, other: 1 };
  var activeOthers = 'rw';

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.error(e); alert('Không lưu được dữ liệu SAT (bộ nhớ trình duyệt đầy).'); }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function srcById(id) { return SOURCES.filter(function (s) { return s.id === id; })[0] || SOURCES[0]; }
  function ensureUnit(src, n) {
    if (!state.units[src][n]) state.units[src][n] = { completed: false, tests: [{}] };
    return state.units[src][n];
  }
  function unitHasData(u) {
    return !!u && (u.tests || []).some(function (t) { return num(t.rw) !== null || num(t.math) !== null; });
  }
  function testTotal(t) {
    var a = num(t.rw), b = num(t.math);
    return a !== null && b !== null ? a + b : null;
  }
  function roundTen(x) { return Math.round(x / 10) * 10; }

  /* ===== Tính toán ===== */
  function collect(srcId) {
    var max = state.max[srcId], done = 0, data = 0, sums = { rw: 0, math: 0 }, cnt = { rw: 0, math: 0 };
    for (var n = 1; n <= max; n++) {
      var u = state.units[srcId][n];
      if (!u) continue;
      if (u.completed) done++; else if (unitHasData(u)) data++;
      (u.tests || []).forEach(function (t) {
        SKILLS.forEach(function (s) {
          var v = num(t[s.key]);
          if (v !== null) { sums[s.key] += v; cnt[s.key]++; }
        });
      });
    }
    var avg = {};
    SKILLS.forEach(function (s) { avg[s.key] = cnt[s.key] ? roundTen(sums[s.key] / cnt[s.key]) : null; });
    return { max: max, done: done, data: data, avg: avg, attempts: Math.max(cnt.rw, cnt.math) };
  }

  function allStats() {
    var per = {}, sums = { rw: 0, math: 0 }, cnt = { rw: 0, math: 0 };
    SOURCES.forEach(function (src) {
      per[src.id] = collect(src.id);
      for (var n = 1; n <= state.max[src.id]; n++) {
        var u = state.units[src.id][n];
        if (!u) continue;
        (u.tests || []).forEach(function (t) {
          SKILLS.forEach(function (s) {
            var v = num(t[s.key]);
            if (v !== null) { sums[s.key] += v; cnt[s.key]++; }
          });
        });
      }
    });
    var avg = {};
    SKILLS.forEach(function (s) { avg[s.key] = cnt[s.key] ? roundTen(sums[s.key] / cnt[s.key]) : null; });
    return { per: per, avg: avg };
  }

  /* Các lần làm đã có điểm, theo thứ tự thời gian (không có ngày thì xếp sau, theo thứ tự nhập) */
  function attempts() {
    var list = [], order = 0;
    SOURCES.forEach(function (src) {
      for (var n = 1; n <= state.max[src.id]; n++) {
        var u = state.units[src.id][n];
        if (!u) continue;
        (u.tests || []).forEach(function (t, i) {
          var rw = num(t.rw), math = num(t.math);
          if (rw === null && math === null) return;
          list.push({ src: src, unit: n, idx: i, date: /^\d{4}-\d{2}-\d{2}$/.test(t.date || '') ? t.date : '', rw: rw, math: math, order: order++ });
        });
      }
    });
    list.sort(function (a, b) {
      if (a.date && b.date) return a.date < b.date ? -1 : (a.date > b.date ? 1 : a.order - b.order);
      if (a.date) return -1;
      if (b.date) return 1;
      return a.order - b.order;
    });
    return list;
  }

  function fmtDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }

  /* ===== Hiển thị: thẻ tiến độ ===== */
  function goalsHtml() {
    var g = state.goals;
    var cards = SKILLS.map(function (s) {
      return '<div class="stat-card sat-stat" style="border-top-color:' + s.color + ';">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row">'
        + '<input type="number" min="200" max="800" step="10" inputmode="numeric" class="goal-inline goal-inline-cur sat-goal" data-sat-key="' + s.key + '" data-sat-kind="baseline" value="' + g[s.key].baseline + '" title="Điểm hiện tại của ' + s.label + '" aria-label="Điểm hiện tại ' + s.label + '" />'
        + '<span class="stat-target">/</span>'
        + '<input type="number" min="200" max="800" step="10" inputmode="numeric" class="goal-inline goal-inline-tgt sat-goal" data-sat-key="' + s.key + '" data-sat-kind="target" value="' + g[s.key].target + '" title="Điểm mục tiêu của ' + s.label + '" aria-label="Điểm mục tiêu ' + s.label + '" />'
        + '</div></div>';
    }).join('');
    cards += '<div class="stat-card sat-stat" style="border-top-color:var(--accent-bright);">'
      + '<div class="stat-label">Tổng điểm</div>'
      + '<div class="stat-value-row"><span class="stat-value">' + (g.rw.baseline + g.math.baseline) + '</span>'
      + '<span class="stat-target">/ ' + (g.rw.target + g.math.target) + '</span></div></div>';
    return cards;
  }

  function avgCardsHtml() {
    var all = allStats();
    function row(label, color, val, base, target) {
      var delta = '';
      if (val !== null) {
        var d = val - base;
        if (d !== 0) delta = '<div class="sat-delta" style="color:' + (d > 0 ? 'var(--success)' : 'var(--danger)') + '">' + (d > 0 ? '▲ +' : '▼ ') + d + ' so với hiện tại</div>';
      }
      return '<div class="sat-avg-row">'
        + '<span style="font-size:12px; font-weight:600; color:' + color + '; flex-shrink:0;">' + label + '</span>'
        + '<div style="text-align:right; flex:1 1 auto; min-width:0;">'
        + '<div class="stat-value-row" style="margin-top:0; justify-content:flex-end;"><span class="stat-value">' + (val !== null ? val : '—') + '</span><span class="stat-target">/ ' + target + '</span></div>'
        + delta + '</div></div>';
    }
    return SOURCES.map(function (src) {
      var st = all.per[src.id];
      var total = st.avg.rw !== null && st.avg.math !== null ? st.avg.rw + st.avg.math : null;
      var base = state.goals.rw.baseline + state.goals.math.baseline;
      var tgt = state.goals.rw.target + state.goals.math.target;
      return '<div class="card sat-avg-card">'
        + '<div class="stat-label" style="margin-bottom:6px;">' + esc(src.label) + '</div>'
        + SKILLS.map(function (s) { return row(s.label.replace('Reading & Writing', 'R&W'), s.color, st.avg[s.key], state.goals[s.key].baseline, state.goals[s.key].target); }).join('')
        + '<div class="sat-avg-row sat-avg-total"><span style="font-size:12px; font-weight:700;">Tổng</span>'
        + '<div class="stat-value-row" style="margin-top:0;"><span class="stat-value">' + (total !== null ? total : '—') + '</span><span class="stat-target">/ ' + tgt + '</span></div></div>'
        + '<div class="sat-avg-foot">' + st.done + '/' + st.max + ' hoàn thành' + (st.data ? ' · ' + st.data + ' đang làm' : '') + '</div>'
        + '</div>';
    }).join('');
  }

  /* ===== Hiển thị: biểu đồ ===== */
  function chartHtml() {
    var list = attempts();
    if (!list.length) {
      return '<div class="sat-chart-empty">Chưa có điểm nào. Nhập điểm RW và Math ở các lần làm bên dưới để xem biểu đồ.</div>';
    }
    var g = state.goals;
    var vals = [g.rw.target, g.math.target, g.rw.baseline, g.math.baseline];
    list.forEach(function (a) { if (a.rw !== null) vals.push(a.rw); if (a.math !== null) vals.push(a.math); });
    var lo = Math.max(MIN, Math.floor((Math.min.apply(null, vals) - 30) / 50) * 50);
    var hi = Math.min(MAX, Math.ceil((Math.max.apply(null, vals) + 30) / 50) * 50);
    if (hi - lo < 100) hi = Math.min(MAX, lo + 100);
    var W = 640, H = 240, L = 40, R = 16, T = 14, B = 34;
    var pw = W - L - R, ph = H - T - B;
    function X(i) { return list.length === 1 ? L + pw / 2 : L + (i / (list.length - 1)) * pw; }
    function Y(v) { return T + (1 - (v - lo) / (hi - lo)) * ph; }
    var svg = '<svg class="sat-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Biểu đồ điểm SAT qua các lần làm">';
    var step = (hi - lo) > 300 ? 100 : 50;
    for (var t = Math.ceil(lo / step) * step; t <= hi; t += step) {
      svg += '<line x1="' + L + '" y1="' + Y(t) + '" x2="' + (W - R) + '" y2="' + Y(t) + '" stroke="#E1E7F0" stroke-width="1"/>'
        + '<text x="' + (L - 6) + '" y="' + (Y(t) + 4) + '" text-anchor="end" font-size="11" fill="#6B7690">' + t + '</text>';
    }
    SKILLS.forEach(function (s) {
      var ty = Y(g[s.key].target);
      svg += '<line x1="' + L + '" y1="' + ty + '" x2="' + (W - R) + '" y2="' + ty + '" stroke="' + s.color + '" stroke-width="1.2" stroke-dasharray="5 4" opacity=".65"/>';
    });
    SKILLS.forEach(function (s) {
      var pts = [];
      list.forEach(function (a, i) { if (a[s.key] !== null) pts.push([X(i), Y(a[s.key]), a, i]); });
      if (pts.length > 1) svg += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2.4" stroke-linejoin="round" points="' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '"/>';
      pts.forEach(function (p) {
        svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.2" fill="#fff" stroke="' + s.color + '" stroke-width="2.2"><title>' + esc(s.label + ' ' + p[2][s.key] + ' · ' + p[2].src.label + ' ' + p[2].src.unit + ' ' + p[2].unit + (p[2].date ? ' · ' + fmtDate(p[2].date) : '')) + '</title></circle>';
      });
    });
    var every = Math.ceil(list.length / 12);
    list.forEach(function (a, i) {
      if (i % every !== 0 && i !== list.length - 1) return;
      svg += '<text x="' + X(i) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#6B7690">' + (i + 1) + '</text>';
    });
    svg += '</svg>';
    var legend = '<div class="sat-legend">' + SKILLS.map(function (s) {
      return '<span><i style="background:' + s.color + '"></i>' + s.label + '</span>';
    }).join('') + '<span class="sat-legend-note">Nét đứt là điểm mục tiêu · trục ngang là thứ tự các lần làm</span></div>';
    return svg + legend;
  }

  /* ===== Hiển thị: tab nguồn, ô hoàn thành, lần làm ===== */
  function tabsHtml() {
    return SOURCES.concat([{ id: 'others', label: 'Others' }]).map(function (src) {
      return '<div class="week-tab-wrap"><button type="button" class="week-tab' + (src.id === activeSource ? ' active' : '') + '" data-sat-act="source" data-src="' + src.id + '">' + esc(src.label) + '</button></div>';
    }).join('');
  }

  function completionHtml() {
    var src = srcById(activeSource), max = state.max[src.id], cur = activeUnit[src.id];
    if (cur > max) cur = activeUnit[src.id] = max;
    var cells = '';
    for (var n = 1; n <= max; n++) {
      var u = state.units[src.id][n];
      var done = !!(u && u.completed), has = !done && unitHasData(u);
      var fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
        : has ? 'background:var(--pending);border-color:var(--pending);color:#fff;' : '';
      cells += '<div class="summary-cell"><div class="summary-badge" data-sat-act="unit" data-unit="' + n + '" style="cursor:pointer;' + fill + (n === cur ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">' + (done ? '✓' : n) + '</div></div>';
    }
    return '<div class="week-summary-head"><span style="color:var(--ink-muted)">' + esc(src.full) + ' · Hoàn thành</span>'
      + '<div style="display:flex; gap:6px; align-items:center;">'
      + '<button type="button" class="completion-adjust-btn" data-sat-act="dec" title="Bớt 1 ô số">−</button>'
      + '<button type="button" class="completion-adjust-btn" data-sat-act="inc" title="Thêm 1 ô số">+</button></div></div>'
      + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + max + ',minmax(0,1fr));">' + cells + '</div>'
      + '<div class="sat-legend" style="margin-top:10px;"><span><i style="background:var(--inset);border:1px solid var(--border)"></i>Chưa có điểm</span>'
      + '<span><i style="background:var(--pending)"></i>Đã có điểm</span><span><i style="background:var(--success)"></i>Hoàn thành</span></div>';
  }

  /* Ô ngày giống IELTS: gõ dd/mm/yyyy hoặc bấm biểu tượng lịch. Lưu dạng yyyy-mm-dd để biểu đồ sắp theo thời gian */
  function isoToDmy(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }
  function dmyToIso(str) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(str || '');
    if (!m) return '';
    var d = new Date(+m[3], +m[2] - 1, +m[1]);
    if (d.getFullYear() !== +m[3] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[1]) return '';
    return m[3] + '-' + m[2] + '-' + m[1];
  }
  function formatDateTyping(raw) {
    var digits = String(raw).replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return digits.slice(0, 2) + '/' + digits.slice(2);
    return digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4);
  }
  function dateFieldHtml(iso, a) {
    return '<span class="date-wrap">'
      + '<input type="text" class="date-input" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" value="' + esc(isoToDmy(iso)) + '" data-f="date-text" ' + a + ' />'
      + '<button type="button" class="date-icon-btn" data-action="open-date-picker" aria-label="Chọn ngày từ lịch">'
      + '<svg class="date-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>'
      + '</button>'
      + '<input type="date" lang="en-GB" class="date-native" value="' + esc(iso || '') + '" data-f="date" ' + a + ' />'
      + '</span>';
  }

  function testCardHtml(src, n, t, i) {
    var a = 'data-src="' + src.id + '" data-unit="' + n + '" data-idx="' + i + '"';
    var tot = testTotal(t);
    var fields = SKILLS.map(function (s) {
      return '<div class="sat-field"><label style="color:' + s.color + '">' + s.label + '</label>'
        + '<input type="number" min="200" max="800" step="10" inputmode="numeric" placeholder="—" class="sat-in" data-f="' + s.key + '" ' + a + ' value="' + (num(t[s.key]) !== null ? num(t[s.key]) : '') + '" /></div>';
    }).join('');
    return '<div class="sat-test" ' + a + '>'
      + '<button type="button" class="test-delete-btn" data-sat-act="del" ' + a + ' title="Xóa lần làm này">×</button>'
      + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">TEST ' + (i + 1) + ' / ' + esc(src.label.toUpperCase()) + ' ' + n + '</span>'
      + dateFieldHtml(t.date, a) + '</div>'
      + '<div class="sat-fields">' + fields
      + '<div class="sat-field"><label>Tổng điểm</label><div class="sat-total" data-total>' + (tot !== null ? tot : '—') + '</div></div></div>'
      + '<details class="sat-note"' + (t.note ? ' open' : '') + '><summary>Ghi chú</summary>'
      + '<textarea class="sat-in sat-note-in" data-f="note" ' + a + ' rows="3" placeholder="Lỗi hay gặp, dạng bài cần ôn…">' + esc(t.note || '') + '</textarea></details>'
      + '</div>';
  }

  function testsHtml() {
    var src = srcById(activeSource), n = activeUnit[src.id];
    var u = state.units[src.id][n] || { completed: false, tests: [{}] };
    return u.tests.map(function (t, i) { return testCardHtml(src, n, t, i); }).join('');
  }

  function actionsHtml() {
    var src = srcById(activeSource), n = activeUnit[src.id];
    var u = state.units[src.id][n];
    var done = !!(u && u.completed);
    return '<button type="button" class="week-tab action-add" data-sat-act="add">+ Thêm lần làm</button>'
      + '<button type="button" class="week-tab action-end" data-sat-act="done">' + (done ? 'Mở lại ' : 'Kết thúc ') + esc(src.unit) + ' ' + n + '</button>';
  }

  /* ===== Others: mỗi phần (Reading & Writing, Math) có các ô tự đặt tên, ngày, số câu đúng / tổng, ghi chú ===== */
  function othersScoreText(r) {
    var c = num(r.correct), t = num(r.total);
    if (c === null || t === null || t <= 0) return 'Điểm: —';
    return 'Điểm: ' + c + '/' + t + ' · ' + Math.round((c / t) * 100) + '%';
  }
  function othersHtml() {
    var key = activeOthers;
    var sk = SKILLS.filter(function (x) { return x.key === key; })[0] || SKILLS[0];
    var list = state.others[sk.key];
    var tabs = '<div class="week-tabs" id="sat-others-tabs" style="margin-bottom:16px;">' + SKILLS.map(function (x) {
      return '<button type="button" class="week-tab' + (x.key === sk.key ? ' active' : '') + '" data-sat-act="others-item" data-key="' + x.key + '">' + esc(x.label) + '</button>';
    }).join('') + '</div>';
    var cards = list.map(function (r, idx) {
      var a = 'data-okey="' + sk.key + '" data-oidx="' + idx + '"';
      var ph = sk.label + (list.length > 1 ? ' · Bài ' + (idx + 1) : '');
      var del = list.length > 1 ? '<button type="button" class="test-delete-btn" data-sat-act="others-del" data-idx="' + idx + '">×</button>' : '';
      return '<div class="day-card" style="margin-bottom:12px;">' + del
        + '<div class="day-title-row"' + (del ? ' style="padding-right:28px;"' : '') + '>'
        + '<div class="title-editable" contenteditable="true" data-placeholder="' + esc(ph) + '" data-ok="title" ' + a + '>' + esc(r.title || '') + '</div>'
        + dateFieldHtml(r.date, a) + '</div>'
        + '<div class="band-field others-score" style="margin-top:12px;"><label style="color:' + sk.color + '">Số câu đúng / tổng</label>'
        + '<div class="others-score-row">'
        + '<input type="number" min="0" step="1" placeholder="—" value="' + (num(r.correct) !== null ? esc(r.correct) : '') + '" data-ok="correct" ' + a + ' />'
        + '<span style="color:' + sk.color + '">/</span>'
        + '<input type="number" min="1" step="1" placeholder="—" value="' + (num(r.total) !== null ? esc(r.total) : '') + '" data-ok="total" ' + a + ' /></div>'
        + '<div class="raw-band-out others-score-out" style="background:' + sk.color + '1F; color:' + sk.color + '; border:1px solid ' + sk.color + '55;">' + othersScoreText(r) + '</div></div>'
        + '<details class="note-field-details" style="margin-top:12px;"' + (r.note ? ' open' : '') + '>'
        + '<summary style="font-size: 12px; font-weight: 600; color: var(--ink-muted); cursor: pointer; user-select: none; text-transform: uppercase; letter-spacing: 0.5px;">Ghi chú</summary>'
        + '<div class="note-field" style="margin-top: 8px;"><div class="note-editable" contenteditable="true" data-placeholder="Ghi chú cho ' + esc(ph) + '…" data-ok="note" ' + a + '>' + esc(r.note || '') + '</div></div></details>'
        + '</div>';
    }).join('');
    return tabs + '<div class="sat-others-grid">' + cards + '</div>';
  }
  function othersActionsHtml() {
    return '<button type="button" class="week-tab action-add" data-sat-act="others-add">+ Thêm ô</button>';
  }
  function othersRecord(el) {
    var k = el.getAttribute && el.getAttribute('data-okey');
    if (!k || !state.others[k]) return null;
    return state.others[k][parseInt(el.getAttribute('data-oidx'), 10)] || null;
  }

  /* ===== Khung trang và vẽ lại ===== */
  function skeleton() {
    root.innerHTML = '<div class="section-label">Tiến độ hiện tại</div>'
      + '<div class="stats-grid sat-goals" id="sat-goals"></div>'
      + '<div class="sat-avg-grid" id="sat-avgs"></div>'
      + '<div class="card sat-chart-card"><div class="chart-head"><span class="chart-title">Điểm qua các lần làm</span></div><div id="sat-chart"></div></div>'
      + '<div class="week-tabs" id="sat-tabs"></div>'
      + '<div class="card" id="sat-completion" style="padding:14px; margin-bottom:16px;"></div>'
      + '<div id="sat-tests"></div>'
      + '<div class="vol-actions sat-actions" id="sat-actions"></div>';
  }

  function $(id) { return document.getElementById(id); }
  function renderStats() {
    $('sat-goals').innerHTML = goalsHtml();
    $('sat-avgs').innerHTML = avgCardsHtml();
    $('sat-chart').innerHTML = chartHtml();
    if (activeSource !== 'others') $('sat-completion').innerHTML = completionHtml();
  }
  function renderAll() {
    $('sat-tabs').innerHTML = tabsHtml();
    renderStats();
    var oth = activeSource === 'others';
    $('sat-completion').style.display = oth ? 'none' : '';
    $('sat-tests').innerHTML = oth ? othersHtml() : testsHtml();
    $('sat-actions').innerHTML = oth ? othersActionsHtml() : actionsHtml();
  }

  /* ===== Sự kiện ===== */
  root.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-sat-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-sat-act'), src = srcById(activeSource);
    var n = activeUnit[src.id];
    if (act === 'others-item') {
      activeOthers = el.getAttribute('data-key');
      renderAll();
      return;
    } else if (act === 'others-add') {
      state.others[activeOthers].push({});
      save(); renderAll();
      return;
    } else if (act === 'others-del') {
      var ol = state.others[activeOthers];
      ol.splice(parseInt(el.getAttribute('data-idx'), 10), 1);
      if (!ol.length) ol.push({});
      save(); renderAll();
      return;
    }
    if (act === 'source') {
      activeSource = el.getAttribute('data-src');
      renderAll();
    } else if (act === 'unit') {
      activeUnit[src.id] = parseInt(el.getAttribute('data-unit'), 10);
      renderAll();
    } else if (act === 'inc') {
      if (state.max[src.id] < 60) { state.max[src.id]++; save(); renderAll(); }
    } else if (act === 'dec') {
      if (state.max[src.id] > 1) { state.max[src.id]--; save(); renderAll(); }
    } else if (act === 'add') {
      ensureUnit(src.id, n).tests.push({});
      save(); renderAll();
    } else if (act === 'del') {
      var u = ensureUnit(src.id, n), i = parseInt(el.getAttribute('data-idx'), 10);
      u.tests.splice(i, 1);
      if (!u.tests.length) u.tests.push({});
      save(); renderAll();
    } else if (act === 'done') {
      var unit = ensureUnit(src.id, n);
      unit.completed = !unit.completed;
      save(); renderAll();
    }
  });

  /* Gõ vào ô của một lần làm: lưu ngay, cập nhật tổng của thẻ đó (không vẽ lại danh sách để không mất con trỏ) */
  function fieldTarget(el) {
    if (el.hasAttribute && el.hasAttribute('data-okey')) return null;
    if (!el.classList || !(el.classList.contains('sat-in') || el.classList.contains('date-input') || el.classList.contains('date-native'))) return null;
    var u = ensureUnit(el.getAttribute('data-src'), parseInt(el.getAttribute('data-unit'), 10));
    var t = u.tests[parseInt(el.getAttribute('data-idx'), 10)];
    return t ? { t: t, f: el.getAttribute('data-f') } : null;
  }
  function refreshTotal(el) {
    var card = el.closest('.sat-test');
    if (!card) return;
    var u = state.units[el.getAttribute('data-src')][parseInt(el.getAttribute('data-unit'), 10)];
    var t = u && u.tests[parseInt(el.getAttribute('data-idx'), 10)];
    var out = card.querySelector('[data-total]');
    if (t && out) { var tot = testTotal(t); out.textContent = tot !== null ? tot : '—'; }
  }

  function othersInput(el) {
    var r = othersRecord(el);
    if (!r) return false;
    var f = el.getAttribute('data-ok') || el.getAttribute('data-f');
    if (f === 'title') r.title = el.textContent;
    else if (f === 'note') r.note = el.innerText;
    else if (f === 'correct' || f === 'total') {
      r[f] = el.value;
      var out = el.closest('.others-score').querySelector('.others-score-out');
      if (out) out.textContent = othersScoreText(r);
    } else if (f === 'date-text') {
      var shown = formatDateTyping(el.value);
      if (shown !== el.value) { el.value = shown; el.setSelectionRange(shown.length, shown.length); }
      r.date = dmyToIso(shown);
      var nat = el.closest('.date-wrap').querySelector('.date-native');
      if (nat) nat.value = r.date;
    } else if (f === 'date') {
      r.date = el.value;
      var txt = el.closest('.date-wrap').querySelector('.date-input');
      if (txt) txt.value = isoToDmy(r.date);
    }
    save();
    return true;
  }

  root.addEventListener('input', function (ev) {
    if (othersInput(ev.target)) return;
    var ft = fieldTarget(ev.target);
    if (!ft) return;
    if (ft.f === 'rw' || ft.f === 'math') {
      var v = num(ev.target.value);
      if (v === null) delete ft.t[ft.f]; else ft.t[ft.f] = v;
      refreshTotal(ev.target);
    } else if (ft.f === 'date-text') {
      var shown = formatDateTyping(ev.target.value);
      if (shown !== ev.target.value) { ev.target.value = shown; ev.target.setSelectionRange(shown.length, shown.length); }
      ft.t.date = dmyToIso(shown);
      var nat = ev.target.closest('.date-wrap').querySelector('.date-native');
      if (nat) nat.value = ft.t.date;
      save(); renderStats();
      return;
    } else if (ft.f === 'date') {
      ft.t.date = ev.target.value;
      var txt = ev.target.closest('.date-wrap').querySelector('.date-input');
      if (txt) txt.value = isoToDmy(ft.t.date);
      save(); renderStats();
      return;
    } else {
      ft.t[ft.f] = ev.target.value;
    }
    save();
  });

  root.addEventListener('change', function (ev) {
    var el = ev.target;
    /* Sửa điểm hiện tại / mục tiêu trực tiếp trên thẻ */
    if (el.classList && el.classList.contains('sat-goal')) {
      var key = el.getAttribute('data-sat-key'), kind = el.getAttribute('data-sat-kind');
      var v = num(String(el.value).replace(',', '.'));
      if (v === null) v = state.goals[key][kind];
      state.goals[key][kind] = clampScore(v);
      save(); renderStats();
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-okey')) return;
    var ft = fieldTarget(el);
    if (!ft) return;
    if (ft.f === 'rw' || ft.f === 'math') {
      var s = num(el.value);
      if (s === null) delete ft.t[ft.f];
      else { ft.t[ft.f] = clampScore(s); el.value = ft.t[ft.f]; }
      refreshTotal(el);
    }
    save();
    renderStats();
  });

  root.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('sat-goal')) ev.target.blur();
  });

  skeleton();
  renderAll();

  /* Vẽ lại khi mở mục SAT, phòng khi dữ liệu vừa được đồng bộ từ nơi khác */
  document.addEventListener('journal:section', function (ev) {
    if (ev.detail && ev.detail.name === 'sat') { state = load(); renderAll(); }
  });
})();
