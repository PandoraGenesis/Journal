/* Mục Home: các bảng số liệu thống kê tổng hợp từ IELTS, Vocabulary và Movies.
   - IELTS: dùng lại các biến/hàm toàn cục của app.js (SKILLS, cams, aggregateSkillAverages...) để số liệu
     khớp tuyệt đối với mục IELTS.
   - Vocabulary và Movies: đọc thẳng từ localStorage (cùng khóa mà vocab.js và movies.js đang lưu).
   Home chỉ đọc, không ghi dữ liệu nào, và tự vẽ lại mỗi lần mở mục Home. */
(function () {
  var root = document.getElementById('home-root');
  if (!root) return;

  var VOCAB_KEY = 'ielts-tracker-vocab';
  var MOVIES_KEY = 'ielts-tracker-movies';
  var SAT_KEY = 'ielts-tracker-sat';

  /* ===== Tiện ích ===== */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(n, d) { return d > 0 ? Math.round((n / d) * 100) : 0; }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function dateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function barColor(p) { return p < 40 ? '#EF4444' : (p <= 80 ? '#EAB308' : '#16A34A'); }
  function bar(p, color) {
    var w = Math.max(0, Math.min(100, p));
    return '<div class="hm-bar" title="' + Math.round(p) + '%"><span style="width:' + w + '%;background:' + (color || barColor(p)) + ';"></span></div>';
  }
  function readJson(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function has(v) { return v !== undefined && v !== null && v !== ''; }
  function roundHalf(x) { return Math.round(x * 2) / 2; }
  function band(v) { return v === null || v === undefined ? '—' : v.toFixed(1); }

  /* ===== IELTS ===== */
  function collectIelts() {
    if (typeof SKILLS === 'undefined' || typeof aggregateSkillAverages !== 'function') return null;
    var L = SKILLS[0], R = SKILLS[1], W = SKILLS[2], S = SKILLS[3];
    var rows = [];

    function unitRow(label, kind, store, max) {
      var done = 0, data = 0;
      for (var n = 1; n <= max; n++) {
        var u = store[n];
        if (!u) continue;
        if (u.completed) done++;
        else if (unitHasData(u)) data++;
      }
      var a = aggregateSkillAverages(kind);
      rows.push({ label: label, avg: { listening: a.listening, reading: a.reading, writing: a.writing, speaking: a.speaking }, done: done, data: data, total: max });
    }

    unitRow('Cambridge', 'cam', cams, completionMax.cam);

    /* VOL: mỗi số có 2 định dạng (Paper, Online) nên tổng ô = max paper + max online */
    (function () {
      var done = 0, data = 0;
      [['paper', completionMax.volpaper], ['online', completionMax.volonline]].forEach(function (f) {
        for (var n = 1; n <= f[1]; n++) {
          var v = vols[n];
          if (!v || !v.formats || !v.formats[f[0]]) continue;
          if (v.formats[f[0]].completed) done++;
          else if (volFormatHasData(v, f[0])) data++;
        }
      });
      var a = aggregateSkillAverages('vol');
      rows.push({ label: 'VOL', avg: { listening: a.listening, reading: a.reading, writing: a.writing, speaking: a.speaking }, done: done, data: data, total: completionMax.volpaper + completionMax.volonline });
    })();

    /* YouPass: tách theo kỹ năng Listening / Reading */
    (function () {
      var done = 0, data = 0, total = 0, avg = { listening: null, reading: null, writing: null, speaking: null };
      [['listening', completionMax.yplistening], ['reading', completionMax.ypreading]].forEach(function (f) {
        var sum = 0, cnt = 0;
        total += f[1];
        for (var n = 1; n <= f[1]; n++) {
          var u = youpass[f[0]] && youpass[f[0]][n];
          if (!u) continue;
          var filled = false;
          (u.tests || []).forEach(function (t) {
            if (t && has(t[f[0]])) { sum += parseFloat(t[f[0]]); cnt++; filled = true; }
          });
          if (u.completed) done++;
          else if (filled) data++;
        }
        avg[f[0]] = cnt > 0 ? roundHalf(sum / cnt) : null;
      });
      rows.push({ label: 'YouPass Collect', avg: avg, done: done, data: data, total: total });
    })();

    unitRow('Simulation Test', 'simtest', simtests, completionMax.simtest);
    unitRow('Actual Test', 'actual', actuals, completionMax.actual);
    unitRow('Mock Test', 'mock', mocks, completionMax.mock);
    unitRow('Practice C', 'practicec', practicecs, completionMax.practicec);

    /* Writing / Speaking: điểm tiêu chí trung bình, đếm số bài đã chấm */
    function critRow(label, tasks, getter, field, avgsFn, key) {
      var count = 0;
      tasks.forEach(function (tk) {
        getter(tk.key).forEach(function (rec) {
          if (!rec) return;
          var any = SUB_CRITERIA[field].some(function (c) { return has(rec[field + c]); });
          if (any) count++;
        });
      });
      var overall = criteriaOverallAverage(avgsFn(), SUB_CRITERIA[field]);
      var avg = { listening: null, reading: null, writing: null, speaking: null };
      avg[key] = overall;
      rows.push({ label: label, avg: avg, count: count });
    }
    critRow('Writing', WRITING_TASKS, getWritingEntries, 'writing', writingCriteriaAverages, 'writing');
    critRow('Speaking', SPEAKING_PARTS, getSpeakingEntries, 'speaking', speakingCriteriaAverages, 'speaking');

    /* Hàng tổng hợp: trung bình các hạng mục có điểm */
    var keys = ['listening', 'reading', 'writing', 'speaking'];
    var overallAvg = {};
    keys.forEach(function (k) {
      var vals = rows.map(function (r) { return r.avg[k]; }).filter(function (v) { return v !== null && v !== undefined; });
      overallAvg[k] = vals.length ? roundHalf(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : null;
    });
    var have = keys.map(function (k) { return overallAvg[k]; }).filter(function (v) { return v !== null; });
    var overallPractice = have.length ? ceilHalf(have.reduce(function (a, b) { return a + b; }, 0) / have.length) : null;

    var totalDone = 0, totalData = 0, totalUnits = 0, totalCount = 0;
    rows.forEach(function (r) {
      if (r.total !== undefined) { totalDone += r.done; totalData += r.data; totalUnits += r.total; }
      else totalCount += r.count;
    });

    var oth = typeof othersBaselineStats === 'function' ? { l: othersBaselineStats('listening'), r: othersBaselineStats('reading') } : null;

    return {
      skills: SKILLS, rows: rows, overallAvg: overallAvg, overallPractice: overallPractice,
      baseline: overallBaseline(), target: overallTarget(),
      done: totalDone, inProgress: totalData, units: totalUnits, graded: totalCount, others: oth
    };
  }

  function bandCellClass(v, skill) {
    if (v === null || v === undefined) return '';
    if (v >= skill.target) return ' hm-good';
    if (v < skill.baseline) return ' hm-low';
    return '';
  }

  function ieltsHtml(d) {
    if (!d) return '<div class="card hm-empty">Chưa đọc được dữ liệu IELTS.</div>';
    var keys = ['listening', 'reading', 'writing', 'speaking'];

    var skillCards = d.skills.map(function (s) {
      var avg = d.overallAvg[s.key];
      var deltaHtml = '';
      if (avg !== null) {
        var delta = Math.round((avg - s.baseline) * 10) / 10;
        if (delta !== 0) deltaHtml = '<span class="' + (delta > 0 ? 'hm-good' : 'hm-low') + '">' + (delta > 0 ? '▲ +' : '▼ ') + delta.toFixed(1) + '</span> so với baseline';
        else deltaHtml = 'Bằng baseline';
      } else deltaHtml = 'Chưa có điểm luyện đề';
      return '<div class="stat-card hm-skill" style="border-top-color:' + s.color + ';">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + s.baseline.toFixed(1) + '</span><span class="stat-target">/ ' + s.target.toFixed(1) + '</span></div>'
        + '<div class="hm-skill-line">TB luyện đề: <b>' + band(avg) + '</b></div>'
        + '<div class="hm-skill-sub">' + deltaHtml + '</div>'
        + '</div>';
    }).join('');
    skillCards += '<div class="stat-card hm-skill" style="border-top-color:var(--accent-bright);">'
      + '<div class="stat-label">Overall</div>'
      + '<div class="stat-value-row"><span class="stat-value">' + d.baseline.toFixed(1) + '</span><span class="stat-target">/ ' + d.target.toFixed(1) + '</span></div>'
      + '<div class="hm-skill-line">TB luyện đề: <b>' + band(d.overallPractice) + '</b></div>'
      + '<div class="hm-skill-sub">Làm tròn lên 0.5</div>'
      + '</div>';

    var body = d.rows.map(function (r) {
      var cells = keys.map(function (k, i) {
        var v = r.avg[k];
        return '<td class="hm-num' + bandCellClass(v, d.skills[i]) + '">' + band(v) + '</td>';
      }).join('');
      var progress;
      if (r.total !== undefined) {
        var p = pct(r.done, r.total);
        progress = '<div class="hm-prog">' + bar(p) + '<span class="hm-prog-txt">' + r.done + '/' + r.total
          + (r.data ? ' <em>+' + r.data + ' đang làm</em>' : '') + '</span></div>';
      } else {
        progress = '<span class="hm-prog-txt">' + r.count + ' bài đã chấm</span>';
      }
      return '<tr><td class="hm-name">' + esc(r.label) + '</td>' + cells + '<td>' + progress + '</td></tr>';
    }).join('');

    var totalCells = keys.map(function (k, i) {
      var v = d.overallAvg[k];
      return '<td class="hm-num' + bandCellClass(v, d.skills[i]) + '">' + band(v) + '</td>';
    }).join('');
    var targetCells = d.skills.map(function (s) { return '<td class="hm-num hm-muted">' + s.target.toFixed(1) + '</td>'; }).join('');
    var totalProg = '<div class="hm-prog">' + bar(pct(d.done, d.units)) + '<span class="hm-prog-txt">' + d.done + '/' + d.units
      + (d.inProgress ? ' <em>+' + d.inProgress + ' đang làm</em>' : '') + '</span></div>';

    var othersLine = '';
    if (d.others) {
      var lo = d.others.l, ro = d.others.r;
      othersLine = '<div class="hm-note">Others: Listening ' + (lo.pct !== null ? Math.round(lo.pct) + '% (' + lo.n + ' bài)' : 'chưa có bài')
        + ' · Reading ' + (ro.pct !== null ? Math.round(ro.pct) + '% (' + ro.n + ' bài)' : 'chưa có bài') + '</div>';
    }

    return '<div class="hm-skill-grid">' + skillCards + '</div>'
      + '<div class="card hm-card"><div class="hm-table-wrap"><table class="hm-table">'
      + '<thead><tr><th>Hạng mục</th><th class="hm-num">Listening</th><th class="hm-num">Reading</th><th class="hm-num">Writing</th><th class="hm-num">Speaking</th><th>Hoàn thành</th></tr></thead>'
      + '<tbody>' + body + '</tbody>'
      + '<tfoot><tr class="hm-total"><td class="hm-name">Trung bình chung</td>' + totalCells + '<td>' + totalProg + '</td></tr>'
      + '<tr><td class="hm-name hm-muted">Mục tiêu</td>' + targetCells + '<td></td></tr></tfoot>'
      + '</table></div>'
      + '<div class="hm-note"><span class="hm-good">Xanh</span>: đạt mục tiêu · <span class="hm-low">đỏ</span>: thấp hơn baseline. Điểm Listening/Reading của VOL, Actual, Mock... tính trung bình các lần làm.</div>'
      + othersLine
      + '</div>';
  }


  /* ===== SAT ===== */
  var SAT_SOURCES = [
    { id: 'bluebook', label: 'Bluebook', max: 6 },
    { id: 'khan', label: 'Khan Academy', max: 10 },
    { id: 'qbank', label: 'Question Bank', max: 10 },
    { id: 'other', label: 'UWorld / Khác', max: 10 }
  ];

  function collectSat() {
    var raw = readJson(SAT_KEY, null) || {};
    var goals = { rw: { baseline: 600, target: 790 }, math: { baseline: 600, target: 780 } };
    ['rw', 'math'].forEach(function (k) {
      var g = raw.goals && raw.goals[k];
      if (g && has(g.baseline) && !isNaN(parseFloat(g.baseline))) goals[k].baseline = parseFloat(g.baseline);
      if (g && has(g.target) && !isNaN(parseFloat(g.target))) goals[k].target = parseFloat(g.target);
    });
    var rows = [], sums = { rw: 0, math: 0 }, cnt = { rw: 0, math: 0 };
    var totDone = 0, totData = 0, totUnits = 0;
    SAT_SOURCES.forEach(function (src) {
      var m = raw.max && parseInt(raw.max[src.id], 10);
      var max = m >= 1 ? m : src.max;
      var units = (raw.units && raw.units[src.id]) || {};
      var done = 0, data = 0, ss = { rw: 0, math: 0 }, cc = { rw: 0, math: 0 };
      for (var n = 1; n <= max; n++) {
        var u = units[n];
        if (!u) continue;
        var any = false;
        (Array.isArray(u.tests) ? u.tests : []).forEach(function (t) {
          if (!t) return;
          ['rw', 'math'].forEach(function (k) {
            var v = parseFloat(t[k]);
            if (!isNaN(v)) { ss[k] += v; cc[k]++; sums[k] += v; cnt[k]++; any = true; }
          });
        });
        if (u.completed) done++; else if (any) data++;
      }
      function avg(k) { return cc[k] ? Math.round(ss[k] / cc[k] / 10) * 10 : null; }
      rows.push({ label: src.label, rw: avg('rw'), math: avg('math'), done: done, data: data, total: max });
      totDone += done; totData += data; totUnits += max;
    });
    function allAvg(k) { return cnt[k] ? Math.round(sums[k] / cnt[k] / 10) * 10 : null; }
    return {
      goals: goals, rows: rows, avg: { rw: allAvg('rw'), math: allAvg('math') },
      done: totDone, inProgress: totData, units: totUnits,
      base: goals.rw.baseline + goals.math.baseline, target: goals.rw.target + goals.math.target
    };
  }

  function satHtml(d) {
    if (!d) return '<div class="card hm-empty">Chưa đọc được dữ liệu SAT.</div>';
    var meta = [['rw', 'Reading & Writing', '#6B54CC'], ['math', 'Math', '#0E9488']];
    function deltaLine(avg, base) {
      if (avg === null) return 'Chưa có điểm luyện đề';
      var dl = avg - base;
      if (!dl) return 'Bằng điểm hiện tại';
      return '<span class="' + (dl > 0 ? 'hm-good' : 'hm-low') + '">' + (dl > 0 ? '▲ +' : '▼ ') + dl + '</span> so với hiện tại';
    }
    var cards = meta.map(function (m) {
      var g = d.goals[m[0]], a = d.avg[m[0]];
      return '<div class="stat-card hm-skill" style="border-top-color:' + m[2] + ';">'
        + '<div class="stat-label">' + m[1] + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + g.baseline + '</span><span class="stat-target">/ ' + g.target + '</span></div>'
        + '<div class="hm-skill-line">TB luyện đề: <b>' + (a !== null ? a : '—') + '</b></div>'
        + '<div class="hm-skill-sub">' + deltaLine(a, g.baseline) + '</div></div>';
    }).join('');
    var totalAvg = d.avg.rw !== null && d.avg.math !== null ? d.avg.rw + d.avg.math : null;
    cards += '<div class="stat-card hm-skill" style="border-top-color:var(--accent-bright);">'
      + '<div class="stat-label">Tổng điểm</div>'
      + '<div class="stat-value-row"><span class="stat-value">' + d.base + '</span><span class="stat-target">/ ' + d.target + '</span></div>'
      + '<div class="hm-skill-line">TB luyện đề: <b>' + (totalAvg !== null ? totalAvg : '—') + '</b></div>'
      + '<div class="hm-skill-sub">' + deltaLine(totalAvg, d.base) + '</div></div>';

    var body = d.rows.map(function (r) {
      var tot = r.rw !== null && r.math !== null ? r.rw + r.math : null;
      var p = pct(r.done, r.total);
      return '<tr><td class="hm-name">' + esc(r.label) + '</td>'
        + '<td class="hm-num">' + (r.rw !== null ? r.rw : '—') + '</td><td class="hm-num">' + (r.math !== null ? r.math : '—') + '</td>'
        + '<td class="hm-num">' + (tot !== null ? tot : '—') + '</td>'
        + '<td><div class="hm-prog">' + bar(p) + '<span class="hm-prog-txt">' + r.done + '/' + r.total + (r.data ? ' <em>+' + r.data + ' đang làm</em>' : '') + '</span></div></td></tr>';
    }).join('');
    var foot = '<tr class="hm-total"><td class="hm-name">Trung bình chung</td><td class="hm-num">' + (d.avg.rw !== null ? d.avg.rw : '—') + '</td>'
      + '<td class="hm-num">' + (d.avg.math !== null ? d.avg.math : '—') + '</td><td class="hm-num">' + (totalAvg !== null ? totalAvg : '—') + '</td>'
      + '<td><div class="hm-prog">' + bar(pct(d.done, d.units)) + '<span class="hm-prog-txt">' + d.done + '/' + d.units + (d.inProgress ? ' <em>+' + d.inProgress + ' đang làm</em>' : '') + '</span></div></td></tr>'
      + '<tr><td class="hm-name hm-muted">Mục tiêu</td><td class="hm-num hm-muted">' + d.goals.rw.target + '</td><td class="hm-num hm-muted">' + d.goals.math.target + '</td><td class="hm-num hm-muted">' + d.target + '</td><td></td></tr>';

    return '<div class="hm-skill-grid hm-grid3">' + cards + '</div>'
      + '<div class="card hm-card"><div class="hm-table-wrap"><table class="hm-table">'
      + '<thead><tr><th>Nguồn luyện</th><th class="hm-num">R&amp;W</th><th class="hm-num">Math</th><th class="hm-num">Tổng</th><th>Hoàn thành</th></tr></thead>'
      + '<tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table></div>'
      + '<div class="hm-note">Điểm là trung bình các lần làm có điểm, làm tròn đến 10.</div></div>';
  }

  /* ===== Vocabulary ===== */
  function processCount(p) {
    if (Array.isArray(p)) { var c = 0; for (var i = 0; i < 10; i++) if (p[i]) c++; return c; }
    if (typeof p === 'number' && !isNaN(p)) return Math.max(0, Math.min(10, Math.round(p)));
    return 0;
  }

  function collectVocab() {
    var st = readJson(VOCAB_KEY, null);
    if (!st || !Array.isArray(st.tabs)) return null;
    var today = dateStr(new Date());
    var tabs = [];
    var tot = { tables: 0, words: 0, mastered: 0, started: 0, due: 0, fresh: 0, sumPct: 0, checkTrue: 0, checkFalse: 0 };
    var reviewDays = {};

    st.tabs.forEach(function (tab) {
      if (!tab || !Array.isArray(tab.tables)) return;
      var t = { name: tab.name || '', color: tab.color || '#6B7690', tables: tab.tables.length, words: 0, mastered: 0, due: 0, sumPct: 0 };
      tab.tables.forEach(function (tbl) {
        (Array.isArray(tbl && tbl.rows) ? tbl.rows : []).forEach(function (row) {
          if (!row || Array.isArray(row)) return;
          var v = String(row.vocabulary == null ? '' : row.vocabulary).trim();
          if (!v) return;
          var c = processCount(row.process);
          t.words++;
          t.sumPct += c * 10;
          if (c === 10) t.mastered++;
          if (c > 0) tot.started++;
          var srs = row.srs;
          if (!srs || !srs.due || srs.due <= today) t.due++;
          if (!srs) tot.fresh++;
          if (srs && /^\d{4}-\d{2}-\d{2}$/.test(String(srs.last || ''))) reviewDays[srs.last] = (reviewDays[srs.last] || 0) + 1;
          var rev = String(row.revision == null ? '' : row.revision).trim();
          if (v && rev) { if (v.toLowerCase() === rev.toLowerCase()) tot.checkTrue++; else tot.checkFalse++; }
        });
      });
      tot.tables += t.tables; tot.words += t.words; tot.mastered += t.mastered; tot.due += t.due; tot.sumPct += t.sumPct;
      tabs.push(t);
    });

    /* 14 ngày gần nhất: số từ có lần ôn gần nhất vào ngày đó */
    var days = [];
    for (var i = 13; i >= 0; i--) {
      var dt = new Date(); dt.setDate(dt.getDate() - i);
      var key = dateStr(dt);
      days.push({ key: key, label: dt.getDate() + '/' + (dt.getMonth() + 1), n: reviewDays[key] || 0, today: i === 0 });
    }
    return { tabs: tabs, tot: tot, days: days };
  }

  function vocabHtml(d) {
    if (!d) return '<div class="card hm-empty">Chưa có dữ liệu Vocabulary.</div>';
    var t = d.tot;
    if (!t.words) return '<div class="card hm-empty">Chưa có từ vựng nào. Hãy thêm từ ở mục Vocabulary.</div>';
    var avgPct = Math.round(t.sumPct / t.words);
    var learning = t.started - t.mastered;
    var notStarted = t.words - t.started;
    var checkTotal = t.checkTrue + t.checkFalse;

    var cards = [
      ['Tổng số từ', t.words, t.tables + ' bảng · ' + d.tabs.filter(function (x) { return x.words > 0; }).length + ' mục', '#2F5DE3'],
      ['Đã thuộc', t.mastered, pct(t.mastered, t.words) + '% (Process 10/10)', '#16A34A'],
      ['Đến hạn ôn', t.due, t.fresh + ' từ chưa ôn lần nào', '#F97316'],
      ['Check đúng', checkTotal ? pct(t.checkTrue, checkTotal) + '%' : '—', checkTotal ? t.checkTrue + '/' + checkTotal + ' từ gõ lại đúng' : 'Chưa gõ lại từ nào', '#7C3AED']
    ].map(function (c) {
      return '<div class="stat-card hm-skill" style="border-top-color:' + c[3] + ';">'
        + '<div class="stat-label">' + c[0] + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + c[1] + '</span></div>'
        + '<div class="hm-skill-sub">' + esc(c[2]) + '</div></div>';
    }).join('');

    var stack = '<div class="hm-stack" title="Chưa học / Đang học / Đã thuộc">'
      + '<span style="width:' + pct(notStarted, t.words) + '%;background:#EF4444;"></span>'
      + '<span style="width:' + pct(learning, t.words) + '%;background:#EAB308;"></span>'
      + '<span style="width:' + (100 - pct(notStarted, t.words) - pct(learning, t.words)) + '%;background:#16A34A;"></span></div>'
      + '<div class="hm-legend">'
      + '<span><i class="hm-dot" style="background:#EF4444"></i>Chưa học ' + notStarted + '</span>'
      + '<span><i class="hm-dot" style="background:#EAB308"></i>Đang học ' + learning + '</span>'
      + '<span><i class="hm-dot" style="background:#16A34A"></i>Đã thuộc ' + t.mastered + '</span>'
      + '<span class="hm-muted">Hoàn thành trung bình ' + avgPct + '%</span></div>';

    var body = d.tabs.filter(function (x) { return x.words > 0; }).map(function (x) {
      var p = Math.round(x.sumPct / x.words);
      return '<tr><td class="hm-name"><i class="hm-dot" style="background:' + esc(x.color) + '"></i>' + esc(x.name) + '</td>'
        + '<td class="hm-num">' + x.tables + '</td><td class="hm-num">' + x.words + '</td><td class="hm-num">' + x.mastered + '</td>'
        + '<td><div class="hm-prog">' + bar(p) + '<span class="hm-prog-txt">' + p + '%</span></div></td>'
        + '<td class="hm-num">' + x.due + '</td></tr>';
    }).join('');

    var maxN = Math.max.apply(null, d.days.map(function (x) { return x.n; }).concat([1]));
    var sum14 = d.days.reduce(function (a, x) { return a + x.n; }, 0);
    var chart = '<div class="hm-chart">' + d.days.map(function (x) {
      return '<div class="hm-col" title="' + x.label + ': ' + x.n + ' từ"><span class="hm-col-n">' + (x.n || '') + '</span>'
        + '<span class="hm-col-bar' + (x.today ? ' is-today' : '') + '" style="height:' + Math.round((x.n / maxN) * 100) + '%;"></span>'
        + '<span class="hm-col-l">' + x.label + '</span></div>';
    }).join('') + '</div>';

    return '<div class="hm-skill-grid hm-grid4">' + cards + '</div>'
      + '<div class="card hm-card"><div class="hm-card-title">Tiến độ ghi nhớ</div>' + stack + '</div>'
      + '<div class="card hm-card"><div class="hm-table-wrap"><table class="hm-table">'
      + '<thead><tr><th>Mục</th><th class="hm-num">Bảng</th><th class="hm-num">Từ</th><th class="hm-num">Đã thuộc</th><th>Hoàn thành TB</th><th class="hm-num">Đến hạn</th></tr></thead>'
      + '<tbody>' + body + '</tbody>'
      + '<tfoot><tr class="hm-total"><td class="hm-name">Tổng</td><td class="hm-num">' + t.tables + '</td><td class="hm-num">' + t.words + '</td><td class="hm-num">' + t.mastered + '</td>'
      + '<td><div class="hm-prog">' + bar(avgPct) + '<span class="hm-prog-txt">' + avgPct + '%</span></div></td><td class="hm-num">' + t.due + '</td></tr></tfoot>'
      + '</table></div></div>'
      + '<div class="card hm-card"><div class="hm-card-title">Từ ôn gần nhất theo ngày (14 ngày) <span class="hm-muted">· ' + sum14 + ' từ</span></div>' + chart + '</div>';
  }

  /* ===== Movies ===== */
  function collectMovies() {
    var arr = readJson(MOVIES_KEY, []);
    if (!Array.isArray(arr)) return null;
    var list = arr.filter(function (m) {
      return m && (String(m.title || '').trim() || m.genre || m.rating);
    });
    var year = String(new Date().getFullYear());
    var genres = {}, years = {}, dist = [0, 0, 0, 0, 0, 0];
    var rated = 0, sum = 0, thisYear = 0;
    var months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], monthTotal = 0;
    list.forEach(function (m) {
      var r = parseInt(m.rating, 10) || 0;
      if (r >= 1 && r <= 5) { rated++; sum += r; dist[r]++; }
      var g = m.genre || 'Chưa chọn';
      if (!genres[g]) genres[g] = { name: g, n: 0, rated: 0, sum: 0 };
      genres[g].n++;
      if (r >= 1) { genres[g].rated++; genres[g].sum += r; }
      var y = String(m.y || '').trim();
      if (y) { if (!years[y]) years[y] = { y: y, n: 0, rated: 0, sum: 0 }; years[y].n++; if (r >= 1) { years[y].rated++; years[y].sum += r; } }
      if (y === year) {
        thisYear++;
        var mo = parseInt(m.m, 10);
        if (mo >= 1 && mo <= 12) { months[mo - 1]++; monthTotal++; }
      }
    });
    var genreList = Object.keys(genres).map(function (k) { return genres[k]; })
      .sort(function (a, b) { return b.n - a.n || (b.rated ? b.sum / b.rated : 0) - (a.rated ? a.sum / a.rated : 0); });
    var yearList = Object.keys(years).map(function (k) { return years[k]; }).sort(function (a, b) { return b.y.localeCompare(a.y); });
    return { total: list.length, rated: rated, avg: rated ? sum / rated : null, thisYear: thisYear, year: year, genres: genreList, years: yearList, dist: dist, months: months, monthTotal: monthTotal };
  }


  function moviesHtml(d) {
    if (!d || !d.total) return '<div class="card hm-empty">Chưa có phim nào. Hãy thêm phim ở mục Movies.</div>';
    var favGenre = d.genres.filter(function (g) { return g.name !== 'Chưa chọn'; })[0];
    var cards = [
      ['Tổng số phim', d.total, d.rated + ' phim đã chấm sao', '#2F5DE3'],
      ['Đánh giá TB', d.avg !== null ? d.avg.toFixed(1) + ' ★' : '—', d.rated ? 'Trên ' + d.rated + ' phim' : 'Chưa chấm sao', '#EAB308'],
      ['Năm ' + d.year, d.thisYear, 'phim đã xem', '#16A34A'],
      ['Thể loại nhiều nhất', favGenre ? favGenre.name : '—', favGenre ? favGenre.n + ' phim' : 'Chưa chọn thể loại', '#7C3AED']
    ].map(function (c) {
      return '<div class="stat-card hm-skill" style="border-top-color:' + c[3] + ';">'
        + '<div class="stat-label">' + esc(c[0]) + '</div>'
        + '<div class="stat-value-row"><span class="stat-value' + (typeof c[1] === 'string' && c[1].length > 8 ? ' hm-value-sm' : '') + '">' + esc(c[1]) + '</span></div>'
        + '<div class="hm-skill-sub">' + esc(c[2]) + '</div></div>';
    }).join('');

    var maxG = Math.max.apply(null, d.genres.map(function (g) { return g.n; }).concat([1]));
    var gBody = d.genres.map(function (g) {
      return '<tr><td class="hm-name">' + esc(g.name) + '</td><td class="hm-num">' + g.n + '</td>'
        + '<td><div class="hm-prog">' + bar((g.n / maxG) * 100, 'var(--accent)') + '<span class="hm-prog-txt">' + pct(g.n, d.total) + '%</span></div></td>'
        + '<td class="hm-num">' + (g.rated ? (g.sum / g.rated).toFixed(1) : '—') + '</td></tr>';
    }).join('');

    var maxD = Math.max.apply(null, d.dist.slice(1).concat([1]));
    var dBody = [5, 4, 3, 2, 1].map(function (s) {
      return '<div class="hm-dist"><span class="hm-dist-l">' + s + ' ★</span>' + bar((d.dist[s] / maxD) * 100, '#EAB308') + '<span class="hm-dist-n">' + d.dist[s] + '</span></div>';
    }).join('');

    var yBody = d.years.map(function (y) {
      return '<tr><td class="hm-name">' + esc(y.y) + '</td><td class="hm-num">' + y.n + '</td><td class="hm-num">' + (y.rated ? (y.sum / y.rated).toFixed(1) : '—') + '</td></tr>';
    }).join('');

    var curMonth = new Date().getMonth();
    var maxM = Math.max.apply(null, d.months.concat([1]));
    var monthChart = d.monthTotal
      ? '<div class="hm-chart">' + d.months.map(function (n, k) {
        return '<div class="hm-col" title="Tháng ' + (k + 1) + ': ' + n + ' phim"><span class="hm-col-n">' + (n || '') + '</span>'
          + '<span class="hm-col-bar' + (k === curMonth ? ' is-today' : '') + '" style="height:' + Math.round((n / maxM) * 100) + '%;"></span>'
          + '<span class="hm-col-l">T' + (k + 1) + '</span></div>';
      }).join('') + '</div>'
      : '<p class="hm-muted">Chưa có phim nào được ghi ngày xem trong năm ' + esc(d.year) + '.</p>';

    return '<div class="hm-skill-grid hm-grid4">' + cards + '</div>'
      + '<div class="hm-two">'
      + '<div class="card hm-card hm-genre-card"><div class="hm-card-title">Theo thể loại</div><div class="hm-table-wrap hm-genre-scroll"><table class="hm-table">'
      + '<thead><tr><th>Thể loại</th><th class="hm-num">Phim</th><th>Tỉ lệ</th><th class="hm-num">Sao TB</th></tr></thead><tbody>' + gBody + '</tbody></table></div></div>'
      + '<div class="hm-stack-col">'
      + '<div class="card hm-card"><div class="hm-card-title">Phân bố số sao</div>' + dBody + '</div>'
      + (yBody ? '<div class="card hm-card"><div class="hm-card-title">Theo năm xem</div><div class="hm-table-wrap hm-year-scroll"><table class="hm-table"><thead><tr><th>Năm</th><th class="hm-num">Phim</th><th class="hm-num">Sao TB</th></tr></thead><tbody>' + yBody + '</tbody></table></div></div>' : '')
      + '</div></div>'
      + '<div class="card hm-card"><div class="hm-card-title">Số phim xem theo tháng · ' + esc(d.year) + '</div>' + monthChart + '</div>';
  }

  /* ===== Khung trang ===== */
  function secHead(title, goto, label) {
    return '<div class="hm-sec-head"><div class="section-label" style="margin:0;">' + title + '</div>'
      + '<button type="button" class="hm-go" data-goto="' + goto + '">' + label + ' →</button></div>';
  }

  function heroHtml(ie, sa, vo, mv) {
    function card(color, goto, label, big, lines) {
      return '<button type="button" class="hm-hero-card" data-goto="' + goto + '" style="--c:' + color + ';">'
        + '<span class="stat-label">' + label + '</span>'
        + '<span class="hm-hero-value">' + big + '</span>'
        + '<span class="hm-hero-lines">' + lines.join('<br>') + '</span></button>';
    }
    var ieBig = ie ? ie.baseline.toFixed(1) + '<small> / ' + ie.target.toFixed(1) + '</small>' : '—';
    var ieLines = ie ? ['Hoàn thành ' + ie.done + '/' + ie.units + ' bài luyện', ie.inProgress + ' bài đang làm · ' + ie.graded + ' bài Writing/Speaking đã chấm'] : ['Chưa có dữ liệu'];
    var saBig = sa ? (sa.base + '<small> / ' + sa.target + '</small>') : '—';
    var saAvg = sa && sa.avg.rw !== null && sa.avg.math !== null ? sa.avg.rw + sa.avg.math : null;
    var saLines = sa ? ['Hoàn thành ' + sa.done + '/' + sa.units + ' bài luyện', saAvg !== null ? 'TB luyện đề ' + saAvg : 'Chưa có điểm luyện đề'] : ['Chưa có dữ liệu'];
    var voBig = vo ? String(vo.tot.words) + '<small> từ</small>' : '—';
    var voLines = vo && vo.tot.words ? ['Đã thuộc ' + vo.tot.mastered + ' (' + pct(vo.tot.mastered, vo.tot.words) + '%)', vo.tot.due + ' từ đến hạn ôn'] : ['Chưa có từ vựng'];
    var mvBig = mv ? String(mv.total) + '<small> phim</small>' : '—';
    var mvLines = mv && mv.total ? ['Đánh giá TB ' + (mv.avg !== null ? mv.avg.toFixed(1) + ' ★' : '—'), mv.thisYear + ' phim trong năm ' + mv.year] : ['Chưa có phim'];
    return '<div class="hm-hero">'
      + card('#2F5DE3', 'ielts', 'IELTS · Overall hiện tại', ieBig, ieLines)
      + card('#0E9488', 'sat', 'SAT · Tổng điểm hiện tại', saBig, saLines)
      + card('#16A34A', 'vocab', 'Vocabulary', voBig, voLines)
      + card('#7C3AED', 'movies', 'Movies', mvBig, mvLines)
      + '</div>';
  }

  function safe(fn) {
    try { return fn(); } catch (e) { console.error('[home]', e); return null; }
  }

  function render() {
    var ie = safe(collectIelts), sa = safe(collectSat), vo = safe(collectVocab), mv = safe(collectMovies);
    var html = '<div class="hm-title-row"><div class="section-label" style="margin:0;">Tổng quan</div>'
      + '<div class="hm-today">' + new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) + '</div></div>'
      + heroHtml(ie, sa, vo, mv)
      + secHead('IELTS', 'ielts', 'Mở IELTS') + (safe(function () { return ieltsHtml(ie); }) || '<div class="card hm-empty">Không đọc được số liệu IELTS.</div>')
      + secHead('SAT', 'sat', 'Mở SAT') + (safe(function () { return satHtml(sa); }) || '<div class="card hm-empty">Không đọc được số liệu SAT.</div>')
      + secHead('Vocabulary', 'vocab', 'Mở Vocabulary') + (safe(function () { return vocabHtml(vo); }) || '<div class="card hm-empty">Không đọc được số liệu Vocabulary.</div>')
      + secHead('Movies', 'movies', 'Mở Movies') + (safe(function () { return moviesHtml(mv); }) || '<div class="card hm-empty">Không đọc được số liệu Movies.</div>');
    root.innerHTML = html;
  }

  /* Bấm thẻ hoặc nút "Mở ..." để nhảy sang mục tương ứng */
  root.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-goto]') : null;
    if (!b) return;
    var tab = document.querySelector('#section-nav [data-section="' + b.getAttribute('data-goto') + '"]');
    if (tab) tab.click();
  });

  /* sections.js phát sự kiện này mỗi lần đổi mục: chỉ vẽ lại khi Home đang mở */
  document.addEventListener('journal:section', function (ev) {
    if (ev.detail && ev.detail.name === 'home') render();
  });

  /* Dữ liệu đổi từ tab/cửa sổ khác thì cập nhật nếu Home đang hiện */
  var pending = null;
  window.addEventListener('storage', function () {
    var panel = document.getElementById('section-home');
    if (!panel || panel.hidden) return;
    clearTimeout(pending);
    pending = setTimeout(render, 250);
  });
})();
