// Theo dõi mọi thay đổi dữ liệu (localStorage) để tự đồng bộ khi đã đăng nhập.
    // Phải chạy trước code của app.
    (function () {
      var hook = window.__ielts = { applying: false, onChange: null };
      var PREFIX = 'ielts-tracker-';
      var origSet = Storage.prototype.setItem, origRemove = Storage.prototype.removeItem;
      function notify(store, key) {
        try {
          if (store === window.localStorage && typeof key === 'string' && key.indexOf(PREFIX) === 0 && !hook.applying && hook.onChange) hook.onChange(key);
        } catch (e) { /* bỏ qua */ }
      }
      Storage.prototype.setItem = function (k, v) { origSet.call(this, k, v); notify(this, k); };
      Storage.prototype.removeItem = function (k) { origRemove.call(this, k); notify(this, k); };
    })();

const SKILLS = [
      { key: 'listening', label: 'Listening', baseline: 6.5, target: 8.5, color: '#0E9488' },
      { key: 'reading', label: 'Reading', baseline: 5.5, target: 8.5, color: '#C08A12' },
      { key: 'writing', label: 'Writing', baseline: 5.5, target: 7.5, color: '#C13F68' },
      { key: 'speaking', label: 'Speaking', baseline: 6.0, target: 7.0, color: '#6B54CC' },
    ];

    /* VOL chỉ theo dõi Listening và Reading */
    const VOL_SKILLS = SKILLS.filter((s) => s.key === 'listening' || s.key === 'reading');

    const DEFAULT_SKILL_GOALS = SKILLS.map((s) => ({ baseline: s.baseline, target: s.target }));
    const SKILLS_STORAGE_KEY = 'ielts-tracker-skill-goals';

    function loadSkillGoals() {
      try {
        const saved = JSON.parse(localStorage.getItem(SKILLS_STORAGE_KEY) || 'null');
        if (saved && Array.isArray(saved)) {
          SKILLS.forEach((s, i) => {
            if (saved[i] && typeof saved[i].baseline === 'number' && typeof saved[i].target === 'number') {
              s.baseline = saved[i].baseline;
              s.target = saved[i].target;
            }
          });
        }
      } catch (e) { /* ignore corrupt storage */ }
    }
    loadSkillGoals();

    function saveSkillGoals() {
      try { localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(SKILLS.map((s) => ({ baseline: s.baseline, target: s.target })))); } catch (e) { console.error(e); }
    }

    /* Writing/Speaking: điểm thành phần làm tròn xuống 0.5 (5.85 -> 5.5). Overall 4 kỹ năng làm tròn lên 0.5 (5.85 -> 6.0). */
    function floorHalf(x) { return Math.floor(x * 2 + 1e-9) / 2; }
    function ceilHalf(x) { return Math.ceil(x * 2 - 1e-9) / 2; }

    function overallBaseline() {
      return ceilHalf(SKILLS.reduce((a, s) => a + s.baseline, 0) / SKILLS.length);
    }
    function overallTarget() {
      return ceilHalf(SKILLS.reduce((a, s) => a + s.target, 0) / SKILLS.length);
    }

    const RAW_SCORE_SKILLS = ['listening', 'reading'];
    const LR_SKILLS = SKILLS.filter((s) => RAW_SCORE_SKILLS.indexOf(s.key) !== -1);

    const SUB_CRITERIA = {
      writing: ['TA', 'CC', 'LR', 'GR'],
      speaking: ['FC', 'LR', 'PR', 'GR'],
    };

    function computeSubBand(record, field) {
      const crits = SUB_CRITERIA[field];
      if (!crits || !record) return null;
      const vals = crits
        .map((c) => record[field + c])
        .filter((v) => v !== undefined && v !== null && v !== '')
        .map((v) => parseFloat(v))
        .filter((v) => !isNaN(v));
      if (vals.length === 0) return null;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      return floorHalf(mean);
    }

    const LISTENING_TABLE = [
      [39, 9.0], [37, 8.5], [35, 8.0], [33, 7.5], [30, 7.0], [27, 6.5], [23, 6.0], [20, 5.5],
      [16, 5.0], [13, 4.5], [10, 4.0], [7, 3.5], [5, 3.0], [3, 2.5], [2, 2.0], [1, 1.5], [0, 1.0],
    ];
    const READING_TABLE = [
      [39, 9.0], [37, 8.5], [35, 8.0], [33, 7.5], [30, 7.0], [27, 6.5], [23, 6.0], [20, 5.5],
      [16, 5.0], [13, 4.5], [10, 4.0], [7, 3.5], [5, 3.0], [3, 2.5], [2, 2.0], [1, 1.5], [0, 1.0],
    ];

    function rawToBand(skillKey, raw) {
      if (raw === '' || raw === null || raw === undefined) return null;
      const n = parseInt(raw, 10);
      if (isNaN(n)) return null;
      const clamped = Math.max(0, Math.min(40, n));
      const table = skillKey === 'listening' ? LISTENING_TABLE : READING_TABLE;
      for (let i = 0; i < table.length; i++) {
        if (clamped >= table[i][0]) return table[i][1];
      }
      return 0;
    }

    function bandFieldHtml(s, record, extraAttrs, kindPrefix) {
      if (RAW_SCORE_SKILLS.indexOf(s.key) !== -1) {
        const rawVal = record[s.key + 'Raw'];
        const bandNum = rawToBand(s.key, rawVal);
        return '<div class="band-field">'
          + '<label style="color:' + s.color + '">' + s.label + '</label>'
          + '<div class="raw-score-row">'
          + '<span class="raw-suffix" style="color:' + s.color + '">(Đúng/40)</span>'
          + '<input type="number" min="0" max="40" step="1" placeholder="—" value="' + (rawVal !== undefined && rawVal !== null ? rawVal : '') + '" data-kind="' + kindPrefix + 'raw" data-field="' + s.key + '" ' + extraAttrs + ' />'
          + '</div>'
          + '<div class="raw-band-out" style="background:' + s.color + '1F; color:' + s.color + '; border:1px solid ' + s.color + '55;">Band: ' + (bandNum !== null ? bandNum.toFixed(1) : '—') + '</div>'
          + '</div>';
      }
      const crits = SUB_CRITERIA[s.key];
      if (crits) {
        const bandNum = computeSubBand(record, s.key);
        const subInputs = crits.map((c) => {
          const v = record[s.key + c];
          return '<div class="sub-score-item"><span class="sub-score-label" style="color:' + s.color + '">' + c + '</span>'
            + '<input type="number" step="0.5" min="0" max="9" placeholder="—" value="' + (v !== undefined && v !== null ? v : '') + '" data-kind="' + kindPrefix + 'sub" data-field="' + s.key + '" data-sub="' + c + '" ' + extraAttrs + ' /></div>';
        }).join('');
        return '<div class="band-field span4">'
          + '<label style="color:' + s.color + '">' + s.label + '</label>'
          + '<div class="sub-score-grid">' + subInputs + '</div>'
          + '<div class="raw-band-out" style="background:' + s.color + '1F; color:' + s.color + '; border:1px solid ' + s.color + '55;">Band: ' + (bandNum !== null ? bandNum.toFixed(1) : '—') + '</div>'
          + '</div>';
      }
      const bandVal = record[s.key];
      return '<div class="band-field">'
        + '<label style="color:' + s.color + '">' + s.label + '</label>'
        + '<input type="number" step="0.5" min="0" max="9" placeholder="—" value="' + (bandVal !== undefined && bandVal !== null ? bandVal : '') + '" data-kind="' + kindPrefix + 'band" data-field="' + s.key + '" ' + extraAttrs + ' /></div>';
    }

    function noteFieldHtml(value, kindName, extraAttrs, placeholderText, isCollapsible) {
      var innerHtml = '<div class="note-editable" contenteditable="true" data-placeholder="' + placeholderText + '" data-kind="' + kindName + '" ' + extraAttrs + '>' + (value || '') + '</div>';
      if (isCollapsible) {
        return '<details class="note-field-details" style="margin-top:12px;">'
          + '<summary style="font-size: 12px; font-weight: 600; color: var(--ink-muted); cursor: pointer; user-select: none; text-transform: uppercase; letter-spacing: 0.5px;">Ghi chú</summary>'
          + '<div class="note-field" style="margin-top: 8px;">'
          + innerHtml
          + '</div>'
          + '</details>';
      }
      return '<div class="note-field">'
        + '<label>Ghi chú</label>'
        + innerHtml
        + '</div>';
    }

    function dateFieldHtml(value, kindPrefix, extraAttrs) {
      return '<span class="date-wrap">'
        + '<input type="text" class="date-input" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" value="' + escapeHtml(value || '') + '" data-kind="' + kindPrefix + 'date-text" ' + extraAttrs + ' />'
        + '<button type="button" class="date-icon-btn" data-action="open-date-picker" aria-label="Chọn ngày từ lịch">'
        + '<svg class="date-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>'
        + '</button>'
        + '<input type="date" lang="en-GB" class="date-native" value="' + ddmmyyyyToIso(value) + '" data-kind="' + kindPrefix + 'date" ' + extraAttrs + ' />'
        + '</span>';
    }

    function countFilledSkills(test) {
      let count = 0;
      SKILLS.forEach((s) => {
        const v = test[s.key];
        if (v !== undefined && v !== null && v !== '') count++;
      });
      return count;
    }

    function unitHasData(unit) {
      return !!unit && unit.tests.some((test) => countFilledSkills(test) > 0);
    }

    const COMPLETION_MAX_KEY = 'ielts-tracker-completion-max';
    let completionMax = { volpaper: 10, volonline: 10, cam: 21, actual: 6, mock: 20, practicec: 3, simtest: 3, yplistening: 10, ypreading: 10 };
    try {
      const savedCompletionMax = JSON.parse(localStorage.getItem(COMPLETION_MAX_KEY) || '{}');
      // Dữ liệu cũ dùng chung 1 số ô "vol" -> chuyển thành số ô riêng cho Paper và Online
      if (savedCompletionMax.vol !== undefined) {
        if (savedCompletionMax.volpaper === undefined) savedCompletionMax.volpaper = savedCompletionMax.vol;
        if (savedCompletionMax.volonline === undefined) savedCompletionMax.volonline = savedCompletionMax.vol;
        delete savedCompletionMax.vol;
      }
      completionMax = Object.assign(completionMax, savedCompletionMax);
    } catch (e) { /* keep defaults */ }

    function saveCompletionMax() {
      try { localStorage.setItem(COMPLETION_MAX_KEY, JSON.stringify(completionMax)); } catch (e) { console.error(e); }
    }

    function completionControlsHtml(cat) {
      return '<div style="display:flex; gap:6px; align-items:center;">'
        + '<button type="button" class="completion-adjust-btn" data-action="dec-completion-max" data-cat="' + cat + '" title="Bớt 1 ô số">−</button>'
        + '<button type="button" class="completion-adjust-btn" data-action="inc-completion-max" data-cat="' + cat + '" title="Thêm 1 ô số">+</button>'
        + '</div>';
    }

    function rerenderCompletionForCat(cat) {
      if (cat === 'volpaper' || cat === 'volonline') renderVolSection();
      else if (cat === 'cam') renderCamSection();
      else if (cat === 'actual') renderActualSection();
      else if (cat === 'mock') renderMockSection();
      else if (cat === 'practicec') renderPracticeCSection();
      else if (cat === 'simtest') renderSimTestSection();
      else if (cat === 'yplistening' || cat === 'ypreading') renderYouPassSection();
    }

    function completionLegendHtml() {
      return '<div style="display:flex; gap:14px; flex-wrap:wrap; margin-top:10px; font-size:11px; color:var(--ink-muted);">'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--inset);border:1px solid var(--border);margin-right:4px;"></span>Chưa có điểm</span>'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--pending);margin-right:4px;"></span>Đã có điểm</span>'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--success);margin-right:4px;"></span>Hoàn thành</span>'
        + '</div>';
    }

    function testStatusStyle(count) {
      if (count >= 4) return { bg: 'var(--success)', border: 'var(--success)', color: '#FFFFFF' };
      if (count === 3) return { bg: 'var(--warning)', border: 'var(--warning)', color: '#FFFFFF' };
      if (count === 2) return { bg: 'var(--danger)', border: 'var(--danger)', color: '#FFFFFF' };
      return { bg: 'var(--inset)', border: 'var(--border)', color: 'var(--ink-muted)' };
    }

    function testStatusStyleLR(count) {
      if (count >= 2) return { bg: 'var(--success)', border: 'var(--success)', color: '#FFFFFF' };
      if (count === 1) return { bg: 'var(--warning)', border: 'var(--warning)', color: '#FFFFFF' };
      return { bg: 'var(--inset)', border: 'var(--border)', color: 'var(--ink-muted)' };
    }

    function testSummaryHtml(tests, idPrefix) {
      const cells = tests.map((test, idx) => {
        const style = testStatusStyle(countFilledSkills(test));
        return '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="scroll-to-test" data-target="' + idPrefix + idx + '" style="cursor:pointer; background:' + style.bg + '; border-color:' + style.border + '; color:' + style.color + ';">'
          + (idx + 1) + '</div></div>';
      }).join('');
      return '<div class="week-summary-head"><span style="color:var(--ink-muted)">Test</span></div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + Math.max(tests.length, 1) + ',minmax(0,1fr));">' + cells + '</div>'
        + '<div style="display:flex; gap:14px; flex-wrap:wrap; margin-top:10px; font-size:11px; color:var(--ink-muted);">'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--danger);margin-right:4px;"></span>2 kỹ năng</span>'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--warning);margin-right:4px;"></span>3 kỹ năng</span>'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--success);margin-right:4px;"></span>Đủ 4 kỹ năng</span>'
        + '</div>';
    }

    function testSummaryHtmlLR(tests, idPrefix) {
      const cells = tests.map((test, idx) => {
        const style = testStatusStyleLR(countFilledSkills(test));
        return '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="scroll-to-test" data-target="' + idPrefix + idx + '" style="cursor:pointer; background:' + style.bg + '; border-color:' + style.border + '; color:' + style.color + ';">'
          + (idx + 1) + '</div></div>';
      }).join('');
      return '<div class="week-summary-head"><span style="color:var(--ink-muted)">Test</span></div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + Math.max(tests.length, 1) + ',minmax(0,1fr));">' + cells + '</div>'
        + '<div style="display:flex; gap:14px; flex-wrap:wrap; margin-top:10px; font-size:11px; color:var(--ink-muted);">'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--warning);margin-right:4px;"></span>1 kỹ năng</span>'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--success);margin-right:4px;"></span>Đủ 2 kỹ năng</span>'
        + '</div>';
    }

    const WEEK_LABELS = {
      1: 'Xác lập baseline & xây kỹ thuật nền tảng',
      2: 'Nâng chất ngôn ngữ, xử lý dạng khó',
      3: 'Mock test cường độ cao, khóa lỗi trọng điểm',
      4: 'Dồn lực tối đa, mô phỏng áp lực thi thật',
    };

    const WEEK_LABELS_STORAGE_KEY = 'ielts-tracker-week-labels';
    let weekLabelOverrides = {};
    try { weekLabelOverrides = JSON.parse(localStorage.getItem(WEEK_LABELS_STORAGE_KEY) || '{}'); } catch (e) { weekLabelOverrides = {}; }

    function saveWeekLabels() {
      try { localStorage.setItem(WEEK_LABELS_STORAGE_KEY, JSON.stringify(weekLabelOverrides)); } catch (e) { console.error(e); }
    }

    function weekLabelFor(week) {
      return weekLabelOverrides[week] !== undefined ? weekLabelOverrides[week] : WEEK_LABELS[week];
    }

    const PLAN = [
      {
        week: 1, day: 1, isTest: true, title: 'Full mock test — Xác lập baseline',
        desc: 'Làm 1 đề đầy đủ 4 kỹ năng trong điều kiện bấm giờ như thi thật. Chấm ngay và ghi lại band ước tính cho từng kỹ năng để làm mốc so sánh cho cả tháng.<br>- <b>Từ vựng:</b> Ghi lại toàn bộ từ chưa biết gặp trong đề, dùng làm nguyên liệu học cho các ngày tiếp theo trong tuần.'
      },
      {
        week: 1, day: 2, isTest: false, title: 'Phân tích lỗi & học lại cấu trúc chuẩn',
        desc: 'Phân tích chi tiết từng câu sai trong bài test hôm qua.<br>- <b>Reading:</b> Học kỹ thuật skimming.<br>- <b>Writing:</b> Học lại cấu trúc chuẩn Task 1 & Task 2.<br>- <b>Speaking:</b> Quay video Part 1-2-3, nghe lại liệt kê lỗi.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Education, ghi vào flashcard kèm 1 câu ví dụ cho mỗi từ.'
      },
      {
        week: 1, day: 3, isTest: false, title: 'Kỹ thuật đọc nhanh & phản xạ nói',
        desc: '- <b>Listening:</b> Dictation 20 phút.<br>- <b>Reading:</b> Luyện scanning trên đoạn văn ngắn.<br>- <b>Writing:</b> Viết 1 bài Task 1 (line graph).<br>- <b>Speaking:</b> Luyện Part 2 chủ đề quen thuộc, ghi âm so với bản mẫu band 7-8.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Environment, ôn lại nhanh 10 từ Education của ngày hôm qua.'
      },
      {
        week: 1, day: 4, isTest: false, title: 'True/False/Not Given & phản xạ ngữ pháp',
        desc: '- <b>Listening:</b> Luyện dạng note completion.<br>- <b>Reading:</b> Luyện riêng True/False/Not Given, 15-20 câu.<br>- <b>Writing:</b> Viết 1 bài Task 2 opinion essay.<br>- <b>Speaking:</b> Luyện Part 1, tăng tốc độ phản xạ.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Technology, ôn lại toàn bộ 20 từ đã học từ đầu tuần.'
      },
      {
        week: 1, day: 5, isTest: false, title: 'Matching Headings & tự sửa bài viết',
        desc: '- <b>Listening:</b> Map/plan labelling.<br>- <b>Reading:</b> Luyện riêng Matching Headings.<br>- <b>Writing:</b> Tự sửa 2 bài đã viết theo band descriptor.<br>- <b>Speaking:</b> Luyện lại Part 2 chủ đề mới, giảm "uh"/ngập ngừng.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Health & Lifestyle, cố dùng ít nhất 3 từ mới trong bài Writing hôm nay.'
      },
      {
        week: 1, day: 6, isTest: true, title: 'Full test có giờ & so sánh tiến bộ',
        desc: '- <b>Listening:</b> Full test 4 Part bấm giờ.<br>- <b>Reading:</b> Full test 60 phút/3 passage.<br>- <b>Writing:</b> Viết Task 1 và Task 2 (random đề).<br>- <b>Speaking:</b> Quay lại full Part 1-2-3, so với ngày 2.<br>- <b>Từ vựng:</b> Ôn nhanh toàn bộ 40 từ đã học trong tuần trước khi làm test, ghi chú thêm từ mới gặp trong đề.'
      },
      {
        week: 1, day: 7, isTest: false, title: 'Nghỉ hoàn toàn',
        desc: 'Không luyện đề, không học kiến thức mới. Có thể đọc nhẹ 1 bài báo hoặc nghe podcast tiếng Anh nếu muốn, không bắt buộc. Dành 10-15 phút ôn lại toàn bộ từ vựng tuần 1 bằng flashcard, không học từ mới.'
      },

      {
        week: 2, day: 8, isTest: false, title: 'Timed reading & paraphrase',
        desc: '- <b>Listening:</b> Đa accent (Anh-Úc, Anh-Mỹ).<br>- <b>Reading:</b> Timed test, rút dần thời gian còn 55-60 phút/3 passage.<br>- <b>Writing:</b> Học paraphrase câu hỏi cho introduction.<br>- <b>Speaking:</b> Luyện Part 3 discussion.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Society & Crime, ưu tiên các từ đồng nghĩa để dùng cho paraphrase.'
      },
      {
        week: 2, day: 9, isTest: false, title: 'Từ vựng học thuật & shadowing',
        desc: '- <b>Listening:</b> Luyện dạng matching.<br>- <b>Reading:</b> Học 15 collocation học thuật (AWL), áp dụng ngay.<br>- <b>Writing:</b> Viết 1 bài Task 1 áp dụng paraphrase.<br>- <b>Speaking:</b> Shadowing 15 phút theo TED Talk.<br>- <b>Từ vựng:</b> Ôn lại 15 collocation vừa học, đặt 1 câu ví dụ cho mỗi collocation để nhớ lâu hơn.'
      },
      {
        week: 2, day: 10, isTest: true, title: 'Full test đa accent & linking devices',
        desc: '- <b>Listening:</b> Full test đa accent.<br>- <b>Reading:</b> Full test timed nghiêm ngặt.<br>- <b>Writing:</b> Viết bài Task 2, dùng linking words/referencing.<br>- <b>Speaking:</b> Luyện Part 2 chủ đề trừu tượng hơn.<br>- <b>Từ vựng:</b> Ôn nhanh toàn bộ từ vựng tuần 2 trước khi làm test, ghi chú thêm từ mới gặp trong đề.'
      },
      {
        week: 2, day: 11, isTest: false, title: 'Đào sâu Matching Headings & lập luận 2 chiều',
        desc: '- <b>Listening:</b> Luyện lại đúng câu đã sai tuần trước.<br>- <b>Reading:</b> 20 bài Matching Headings.<br>- <b>Writing:</b> Tự sửa bài, chú trọng Coherence and Cohesion.<br>- <b>Speaking:</b> Part 3 lập luận 2 chiều.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Work & Economy, ôn lại 10 từ chủ đề Society của ngày 8.'
      },
      {
        week: 2, day: 12, isTest: false, title: 'Đào sâu T/F/NG & dictation nâng cao',
        desc: '- <b>Listening:</b> Dictation nâng cao, câu dài tốc độ nhanh.<br>- <b>Reading:</b> 20 bài True/False/Not Given.<br>- <b>Writing:</b> Viết bài Task 1 thứ hai trong tuần.<br>- <b>Speaking:</b> Shadowing + ghi âm so phát âm.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Family & Relationships, ôn lại toàn bộ từ vựng tuần 2 bằng flashcard.'
      },
      {
        week: 2, day: 13, isTest: true, title: 'Full mock 4 kỹ năng',
        desc: 'Làm 1 đề đầy đủ 4 kỹ năng trong điều kiện thi thật.<br>- <b>Writing:</b> Bài Task 2 thứ hai trong tuần.<br>- <b>Speaking:</b> Tự chấm theo 4 tiêu chí band descriptor sau khi ghi âm.<br>- <b>Từ vựng:</b> Ôn nhanh toàn bộ từ vựng tuần 2 trước khi làm test.'
      },
      {
        week: 2, day: 14, isTest: false, title: 'Nghỉ hoàn toàn',
        desc: 'Không luyện đề nặng. Có thể review nhẹ vocabulary bank đã học trong tuần bằng flashcard nếu muốn.'
      },

      {
        week: 3, day: 15, isTest: true, title: 'Full mock test lần 1',
        desc: 'Làm đề đầy đủ 4 kỹ năng liên tục theo đúng lịch thi thật (L-R-W buổi sáng, Speaking buổi chiều). Chấm nghiêm khắc theo band descriptor ngay trong ngày. Ghi chú lại các từ chưa biết gặp trong đề để bổ sung vào danh sách từ vựng cá nhân.'
      },
      {
        week: 3, day: 16, isTest: false, title: 'Phân tích lỗi & dồn lực kỹ năng yếu nhất',
        desc: 'Phân tích lỗi từ mock hôm qua, so với checkpoint tuần 3. Dồn thời gian cho kỹ năng thấp nhất (thường là Reading).<br>- <b>Writing:</b> Bài Task 2 dạng advantages/disadvantages.<br>- <b>Từ vựng:</b> Học 10 từ/cụm từ dùng để lập luận cho dạng advantages/disadvantages, ôn lại từ vựng tuần 2.'
      },
      {
        week: 3, day: 17, isTest: false, title: 'Luyện tập trung & mock interview',
        desc: '- <b>Listening & Reading:</b> Luyện theo đúng dạng lỗi vừa phát hiện.<br>- <b>Writing:</b> Viết 1 bài Task 1.<br>- <b>Speaking:</b> Tìm 1 buổi mock interview thật với giáo viên/bạn học, ghi âm toàn bộ.<br>- <b>Từ vựng:</b> Học 10 từ chủ đề Culture & Travel, chủ động dùng trong buổi mock interview hôm nay.'
      },
      {
        week: 3, day: 18, isTest: true, title: 'Full mock test lần 2',
        desc: 'Làm đề đầy đủ 4 kỹ năng lần 2 trong tuần. So sánh trực tiếp với lần 1 (ngày 15) để xem kỹ năng nào đang tiến bộ. Ôn nhanh từ vựng tuần 3 (advantages/disadvantages, Culture & Travel) trước khi làm test.'
      },
      {
        week: 3, day: 19, isTest: false, title: 'Xử lý kỹ năng yếu còn lại',
        desc: 'Dồn thời gian cho kỹ năng yếu thứ hai theo checkpoint (thường là Writing).<br>- <b>Listening & Reading:</b> Nghe/đọc lại các đoạn hay sai để khắc sâu.<br>- <b>Writing:</b> Viết bài Task 2 dạng problem/solution.<br>- <b>Từ vựng:</b> Học 10 từ/cụm từ dùng để lập luận cho dạng problem/solution, ôn lại từ đã học ngày 16.'
      },
      {
        week: 3, day: 20, isTest: true, title: 'Full mock test lần 3',
        desc: 'Làm đề đầy đủ 4 kỹ năng lần 3 trong tuần. Nếu sắp xếp được, làm thêm 1 buổi mock interview Speaking với người khác để đa dạng phản hồi. Ôn nhanh toàn bộ từ vựng tuần 3 trước khi làm test.'
      },
      {
        week: 3, day: 21, isTest: false, title: 'Nghỉ & review error log',
        desc: 'Nghỉ luyện đề nặng. Dành 30-45 phút review lại toàn bộ error log 3 tuần, tách lỗi đã khắc phục và lỗi vẫn lặp lại để ưu tiên xử lý ở tuần 4. Đồng thời review toàn bộ từ vựng đã học 3 tuần qua, đánh dấu những từ hay quên nhất để ưu tiên ôn ở tuần 4.'
      },

      {
        week: 4, day: 22, isTest: true, title: 'Full mock test lần 1',
        desc: 'Làm đề đầy đủ 4 kỹ năng theo điều kiện thi thật. Chấm ngay, dành buổi tối phân tích lỗi chi tiết từng câu sai. Ôn nhanh nhóm từ vựng hay quên nhất (đã đánh dấu ở ngày 21) trước khi làm test.'
      },
      {
        week: 4, day: 23, isTest: false, title: 'Luyện đúng dạng yếu nhất',
        desc: 'Không học kiến thức mới nữa. Chỉ luyện đúng dạng câu hỏi/kỹ năng con đang yếu nhất theo checkpoint cả 4 tuần.<br>- <b>Speaking:</b> Trả lời tự nhiên, tránh học thuộc lòng.<br>- <b>Từ vựng:</b> Không học từ mới, chỉ ôn sâu nhóm từ hay quên nhất bằng cách viết câu và luyện nói.'
      },
      {
        week: 4, day: 24, isTest: true, title: 'Full mock test lần 2',
        desc: 'Làm đề đầy đủ 4 kỹ năng lần 2 trong tuần. So sánh với các lần mock trước để xác nhận mức độ ổn định phong độ. Ôn nhanh nhóm từ vựng ưu tiên trước khi làm test.'
      },
      {
        week: 4, day: 25, isTest: false, title: 'Fix lỗi lặp lại',
        desc: 'Tập trung xử lý dứt điểm những lỗi đã lặp lại nhiều lần trong error log.<br>- <b>Speaking:</b> Trả lời tự nhiên, không học thuộc câu mẫu để tránh trừ điểm Fluency.<br>- <b>Từ vựng:</b> Ôn tập trung 15-20 từ/cụm từ cốt lõi hay bị dùng sai lặp lại, đảm bảo dùng đúng trong câu.'
      },
      {
        week: 4, day: 26, isTest: true, title: 'Mock test cuối cùng',
        desc: 'Làm đề đầy đủ 4 kỹ năng, mô phỏng đúng 100% điều kiện phòng thi: không tra từ, không dừng giữa chừng, không tắt âm thanh Listening. Chỉ ôn nhanh những từ vựng cốt lõi nhất trước khi vào phòng thi, không tra thêm từ mới.'
      },
      {
        week: 4, day: 27, isTest: false, title: 'Giảm tải',
        desc: 'Giảm cường độ còn 3-4 giờ/ngày. Chỉ ôn lại vocabulary bank và cấu trúc ngữ pháp hay dùng, không luyện đề nặng để tránh kiệt sức.'
      },
      {
        week: 4, day: 28, isTest: false, title: 'Ngày trước thi — Giữ phong độ',
        desc: 'Chỉ ôn nhẹ vài cấu trúc Writing và từ vựng hay dùng, không luyện đề mới. Ưu tiên ngủ đủ giấc, giữ tinh thần thoải mái để vào phòng thi tỉnh táo nhất.'
      }
    ];

    const STORAGE_KEY = 'ielts-tracker-entries';

    let entries = {};
    try { entries = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch (e) { entries = {}; }
    let activeWeek = 1;
    let mainTab = 'cam';

    const VOLS_STORAGE_KEY = 'ielts-tracker-vols';
    let vols = {};
    try { vols = JSON.parse(localStorage.getItem(VOLS_STORAGE_KEY) || '{}'); } catch (e) { vols = {}; }
    let activeVolFormat = 'paper';
    const activeVolByFormat = { paper: 1, online: 1 };
    function currentVol() { return activeVolByFormat[activeVolFormat]; }
    function volMax() { return Math.max(completionMax.volpaper, completionMax.volonline); }
    const VOL_FORMATS = [
      { id: 'paper', label: 'Paper' },
      { id: 'online', label: 'Online' },
    ];

    function saveVols() {
      try { localStorage.setItem(VOLS_STORAGE_KEY, JSON.stringify(vols)); } catch (e) { console.error(e); }
    }

    function normalizeVol(v) {
      if (!v.formats) {
        const oldTests = Array.isArray(v.tests) && v.tests.length ? v.tests : [{}];
        v.formats = { paper: { tests: oldTests }, online: { tests: [{}] } };
        delete v.tests;
      }
      if (!v.formats.paper) v.formats.paper = { tests: [{}] };
      if (!v.formats.online) v.formats.online = { tests: [{}] };
      // Dữ liệu cũ: "completed" dùng chung cho cả VOL -> chuyển sang từng format
      if (v.completed !== undefined) {
        if (v.completed) {
          const paperHas = v.formats.paper.tests.some((t) => countFilledSkills(t) > 0);
          const onlineHas = v.formats.online.tests.some((t) => countFilledSkills(t) > 0);
          if (paperHas) v.formats.paper.completed = true;
          if (onlineHas) v.formats.online.completed = true;
          if (!paperHas && !onlineHas) v.formats.paper.completed = true;
        }
        delete v.completed;
      }
      v.formats.paper.completed = !!v.formats.paper.completed;
      v.formats.online.completed = !!v.formats.online.completed;
      return v;
    }

    Object.keys(vols).forEach((k) => { if (vols[k]) normalizeVol(vols[k]); });

    function getVol(n) {
      if (!vols[n]) vols[n] = {};
      return normalizeVol(vols[n]);
    }

    function getVolFormatTests(n, format) {
      return getVol(n).formats[format].tests;
    }

    function volFormatHasData(v, format) {
      if (!v || !v.formats || !v.formats[format]) return false;
      return v.formats[format].tests.some((t) => countFilledSkills(t) > 0);
    }

    function computeVolAverages(volNum, format) {
      const vol = getVol(volNum);
      const allTests = format ? vol.formats[format].tests : vol.formats.paper.tests.concat(vol.formats.online.tests);
      const sums = {}, counts = {};
      VOL_SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });
      allTests.forEach((test) => {
        VOL_SKILLS.forEach((s) => {
          const v = test[s.key];
          if (v !== undefined && v !== null && v !== '') {
            sums[s.key] += parseFloat(v);
            counts[s.key] += 1;
          }
        });
      });
      const avgs = { writing: null, speaking: null };
      VOL_SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? sums[s.key] / counts[s.key] : null; });
      const validAvgs = VOL_SKILLS.map((s) => avgs[s.key]).filter((v) => v !== null);
      let overall = null;
      if (validAvgs.length > 0) {
        const mean = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
        overall = ceilHalf(mean);
      }
      return { avgs, overall };
    }

    function renderVolCompletion() {
      const fmt = activeVolFormat;
      const catKey = 'vol' + fmt;
      const max = completionMax[catKey];
      const active = activeVolByFormat[fmt];
      let cells = '';
      for (let n = 1; n <= max; n++) {
        const v = vols[n];
        const done = !!(v && v.formats && v.formats[fmt] && v.formats[fmt].completed);
        const hasData = !done && volFormatHasData(v, fmt);
        const isActive = n === active;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-vol-number" data-vol="' + n + '" data-format="' + fmt + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('vol-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>' + completionControlsHtml(catKey) + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + max + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderVolFormatTabs() {
      document.getElementById('vol-format-tabs').innerHTML = VOL_FORMATS.map((f) =>
        '<button type="button" class="week-tab' + (activeVolFormat === f.id ? ' active' : '') + '" data-action="select-vol-format" data-format="' + f.id + '">' + f.label + '</button>'
      ).join('');
    }

    function renderVolTests() {
      const activeVol = currentVol();
      const tests = getVolFormatTests(activeVol, activeVolFormat);
      const formatLabel = VOL_FORMATS.find((f) => f.id === activeVolFormat).label;
      const attrs = 'data-vol="' + activeVol + '" data-format="' + activeVolFormat + '"';
      const html = tests.map((test, idx) => {
        const bandFields = VOL_SKILLS.map((s) => bandFieldHtml(s, test, attrs + ' data-test="' + idx + '"', 'vol-')).join('');
        const title = 'TEST ' + (idx + 1) + ' / VOL ' + activeVol + ' · ' + formatLabel;
        return '<div class="day-card" id="vol-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-vol-test" ' + attrs + ' data-test="' + idx + '">×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'vol-', attrs + ' data-test="' + idx + '"')
          + '</div>'
          + '<div class="band-grid-lr">' + bandFields + '</div>'
          + noteFieldHtml(test.note || '', 'vol-note', attrs + ' data-test="' + idx + '"', 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('vol-tests').innerHTML = html;

      document.getElementById('vol-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-test" ' + attrs + '>+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-vol" data-vol="' + activeVol + '" data-format="' + activeVolFormat + '">Kết thúc VOL ' + activeVol + ' · ' + formatLabel + '</button>';
    }

    function renderVolSummary() {
      const activeVol = currentVol();
      const vol = getVol(activeVol);
      const wrap = document.getElementById('vol-summary-wrap');
      if (!vol.formats[activeVolFormat].completed) { wrap.innerHTML = ''; return; }
      const formatLabel = VOL_FORMATS.find((f) => f.id === activeVolFormat).label;
      const result = computeVolAverages(activeVol, activeVolFormat);
      const avgs = result.avgs, overall = result.overall;
      const skillCells = VOL_SKILLS.map((s) =>
        '<div class="stat-card" style="border-top-color:' + s.color + '">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (avgs[s.key] !== null ? avgs[s.key].toFixed(1) : '—') + '</span></div>'
        + '</div>'
      ).join('');
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp VOL ' + activeVol + ' · ' + formatLabel + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px; grid-template-columns:repeat(2, minmax(0, 1fr));">' + skillCells + '</div>'
        + '<div class="card" style="padding:16px; text-align:center;">'
        + '<div class="stat-label">Overall VOL ' + activeVol + ' · ' + formatLabel + '</div>'
        + '<div class="stat-value" style="font-size:28px;">' + (overall !== null ? overall.toFixed(1) : '—') + '</div>'
        + '</div>';
    }

    function renderVolTestSummary() {
      const tests = getVolFormatTests(currentVol(), activeVolFormat);
      document.getElementById('vol-test-summary').innerHTML = testSummaryHtmlLR(tests, 'vol-test-');
    }

    function renderVolSection() {
      renderVolCompletion();
      renderVolFormatTabs();
      renderVolTestSummary();
      renderVolTests();
      renderVolSummary();
    }

    const CAMS_STORAGE_KEY = 'ielts-tracker-cams';
    let cams = {};
    try { cams = JSON.parse(localStorage.getItem(CAMS_STORAGE_KEY) || '{}'); } catch (e) { cams = {}; }
    let activeCam = 1;

    function saveCams() {
      try { localStorage.setItem(CAMS_STORAGE_KEY, JSON.stringify(cams)); } catch (e) { console.error(e); }
    }

    function getCam(n) {
      if (!cams[n]) cams[n] = { tests: [{}], completed: false };
      return cams[n];
    }

    function computeCamAverages(camNum) {
      const cam = getCam(camNum);
      const sums = {}, counts = {};
      SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });
      cam.tests.forEach((test) => {
        SKILLS.forEach((s) => {
          const v = test[s.key];
          if (v !== undefined && v !== null && v !== '') {
            sums[s.key] += parseFloat(v);
            counts[s.key] += 1;
          }
        });
      });
      const avgs = {};
      SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? sums[s.key] / counts[s.key] : null; });
      const validAvgs = SKILLS.map((s) => avgs[s.key]).filter((v) => v !== null);
      let overall = null;
      if (validAvgs.length > 0) {
        const mean = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
        overall = ceilHalf(mean);
      }
      return { avgs, overall };
    }

    function renderCamCompletion() {
      let cells = '';
      for (let n = 1; n <= completionMax.cam; n++) {
        const c = cams[n];
        const done = !!(c && c.completed);
        const hasData = !done && unitHasData(c);
        const isActive = n === activeCam;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-cam-number" data-cam="' + n + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('cam-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>' + completionControlsHtml('cam') + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + completionMax.cam + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderCamTests() {
      const cam = getCam(activeCam);
      const html = cam.tests.map((test, idx) => {
        const bandFields = SKILLS.map((s) => bandFieldHtml(s, test, 'data-cam="' + activeCam + '" data-test="' + idx + '"', 'cam-')).join('');
        const title = 'TEST ' + (idx + 1) + ' / CAMBRIDGE ' + activeCam;
        return '<div class="day-card" id="cam-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-cam-test" data-cam="' + activeCam + '" data-test="' + idx + '">×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'cam-', 'data-cam="' + activeCam + '" data-test="' + idx + '"')
          + '</div>'
          + '<div class="band-grid">' + bandFields + '</div>'
          + noteFieldHtml(test.note || '', 'cam-note', 'data-cam="' + activeCam + '" data-test="' + idx + '"', 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('cam-tests').innerHTML = html;

      document.getElementById('cam-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-cam-test" data-cam="' + activeCam + '">+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-cam" data-cam="' + activeCam + '">Kết thúc Cambridge ' + activeCam + '</button>';
    }

    function renderCamSummary() {
      const cam = getCam(activeCam);
      const wrap = document.getElementById('cam-summary-wrap');
      if (!cam.completed) { wrap.innerHTML = ''; return; }
      const result = computeCamAverages(activeCam);
      const avgs = result.avgs, overall = result.overall;
      const skillCells = SKILLS.map((s) =>
        '<div class="stat-card" style="border-top-color:' + s.color + '">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (avgs[s.key] !== null ? avgs[s.key].toFixed(1) : '—') + '</span></div>'
        + '</div>'
      ).join('');
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp Cambridge ' + activeCam + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px;">' + skillCells + '</div>'
        + '<div class="card" style="padding:16px; text-align:center;">'
        + '<div class="stat-label">Overall Cambridge ' + activeCam + '</div>'
        + '<div class="stat-value" style="font-size:28px;">' + (overall !== null ? overall.toFixed(1) : '—') + '</div>'
        + '</div>';
    }

    function renderCamTestSummary() {
      const cam = getCam(activeCam);
      document.getElementById('cam-test-summary').innerHTML = testSummaryHtml(cam.tests, 'cam-test-');
    }

    function renderCamSection() {
      renderCamCompletion();
      renderCamTestSummary();
      renderCamTests();
      renderCamSummary();
    }

    const ACTUALS_STORAGE_KEY = 'ielts-tracker-actuals';
    let actuals = {};
    try { actuals = JSON.parse(localStorage.getItem(ACTUALS_STORAGE_KEY) || '{}'); } catch (e) { actuals = {}; }
    let activeActual = 1;

    function saveActuals() {
      try { localStorage.setItem(ACTUALS_STORAGE_KEY, JSON.stringify(actuals)); } catch (e) { console.error(e); }
    }

    function getActual(n) {
      if (!actuals[n]) actuals[n] = { tests: [{}], completed: false };
      return actuals[n];
    }

    function computeActualAverages(actualNum) {
      const actual = getActual(actualNum);
      const sums = {}, counts = {};
      SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });
      actual.tests.forEach((test) => {
        SKILLS.forEach((s) => {
          const v = test[s.key];
          if (v !== undefined && v !== null && v !== '') {
            sums[s.key] += parseFloat(v);
            counts[s.key] += 1;
          }
        });
      });
      const avgs = {};
      SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? sums[s.key] / counts[s.key] : null; });
      const validAvgs = SKILLS.map((s) => avgs[s.key]).filter((v) => v !== null);
      let overall = null;
      if (validAvgs.length > 0) {
        const mean = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
        overall = ceilHalf(mean);
      }
      return { avgs, overall };
    }

    function renderActualCompletion() {
      let cells = '';
      for (let n = 1; n <= completionMax.actual; n++) {
        const c = actuals[n];
        const done = !!(c && c.completed);
        const hasData = !done && unitHasData(c);
        const isActive = n === activeActual;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-actual-number" data-actual="' + n + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('actual-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>' + completionControlsHtml('actual') + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + completionMax.actual + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderActualTests() {
      const actual = getActual(activeActual);
      const html = actual.tests.map((test, idx) => {
        const bandFields = LR_SKILLS.map((s) => bandFieldHtml(s, test, 'data-actual="' + activeActual + '" data-test="' + idx + '"', 'actual-')).join('');
        const title = 'TEST ' + (idx + 1) + ' / ACTUAL TEST ' + activeActual;
        return '<div class="day-card" id="actual-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-actual-test" data-actual="' + activeActual + '" data-test="' + idx + '">×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'actual-', 'data-actual="' + activeActual + '" data-test="' + idx + '"')
          + '</div>'
          + '<div class="band-grid-lr">' + bandFields + '</div>'
          + noteFieldHtml(test.note || '', 'actual-note', 'data-actual="' + activeActual + '" data-test="' + idx + '"', 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('actual-tests').innerHTML = html;

      document.getElementById('actual-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-actual-test" data-actual="' + activeActual + '">+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-actual" data-actual="' + activeActual + '">Kết thúc ACTUAL TEST ' + activeActual + '</button>';
    }

    function renderActualSummary() {
      const actual = getActual(activeActual);
      const wrap = document.getElementById('actual-summary-wrap');
      if (!actual.completed) { wrap.innerHTML = ''; return; }
      const result = computeActualAverages(activeActual);
      const avgs = result.avgs, overall = result.overall;
      const skillCells = LR_SKILLS.map((s) =>
        '<div class="stat-card" style="border-top-color:' + s.color + '">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (avgs[s.key] !== null ? avgs[s.key].toFixed(1) : '—') + '</span></div>'
        + '</div>'
      ).join('');
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp ACTUAL TEST ' + activeActual + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px;">' + skillCells + '</div>'
        + '<div class="card" style="padding:16px; text-align:center;">'
        + '<div class="stat-label">Overall ACTUAL TEST ' + activeActual + '</div>'
        + '<div class="stat-value" style="font-size:28px;">' + (overall !== null ? overall.toFixed(1) : '—') + '</div>'
        + '</div>';
    }

    function renderActualTestSummary() {
      const actual = getActual(activeActual);
      document.getElementById('actual-test-summary').innerHTML = testSummaryHtmlLR(actual.tests, 'actual-test-');
    }

    function renderActualSection() {
      renderActualCompletion();
      renderActualTestSummary();
      renderActualTests();
      renderActualSummary();
    }
    const MOCKS_STORAGE_KEY = 'ielts-tracker-mocks';
    let mocks = {};
    try { mocks = JSON.parse(localStorage.getItem(MOCKS_STORAGE_KEY) || '{}'); } catch (e) { mocks = {}; }
    let activeMock = 1;

    function saveMocks() {
      try { localStorage.setItem(MOCKS_STORAGE_KEY, JSON.stringify(mocks)); } catch (e) { console.error(e); }
    }

    function getMock(n) {
      if (!mocks[n]) mocks[n] = { tests: [{}], completed: false };
      return mocks[n];
    }

    function computeMockAverages(mockNum) {
      const mock = getMock(mockNum);
      const sums = {}, counts = {};
      SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });
      mock.tests.forEach((test) => {
        SKILLS.forEach((s) => {
          const v = test[s.key];
          if (v !== undefined && v !== null && v !== '') {
            sums[s.key] += parseFloat(v);
            counts[s.key] += 1;
          }
        });
      });
      const avgs = {};
      SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? sums[s.key] / counts[s.key] : null; });
      const validAvgs = SKILLS.map((s) => avgs[s.key]).filter((v) => v !== null);
      let overall = null;
      if (validAvgs.length > 0) {
        const mean = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
        overall = ceilHalf(mean);
      }
      return { avgs, overall };
    }

    function renderMockCompletion() {
      let cells = '';
      for (let n = 1; n <= completionMax.mock; n++) {
        const c = mocks[n];
        const done = !!(c && c.completed);
        const hasData = !done && unitHasData(c);
        const isActive = n === activeMock;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-mock-number" data-mock="' + n + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('mock-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>' + completionControlsHtml('mock') + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + completionMax.mock + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderMockTests() {
      const mock = getMock(activeMock);
      const html = mock.tests.map((test, idx) => {
        const bandFields = LR_SKILLS.map((s) => bandFieldHtml(s, test, 'data-mock="' + activeMock + '" data-test="' + idx + '"', 'mock-')).join('');
        const title = 'TEST ' + (idx + 1) + ' / MOCK TEST ' + activeMock;
        return '<div class="day-card" id="mock-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-mock-test" data-mock="' + activeMock + '" data-test="' + idx + '">×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'mock-', 'data-mock="' + activeMock + '" data-test="' + idx + '"')
          + '</div>'
          + '<div class="band-grid-lr">' + bandFields + '</div>'
          + noteFieldHtml(test.note || '', 'mock-note', 'data-mock="' + activeMock + '" data-test="' + idx + '"', 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('mock-tests').innerHTML = html;

      document.getElementById('mock-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-mock-test" data-mock="' + activeMock + '">+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-mock" data-mock="' + activeMock + '">Kết thúc MOCK TEST ' + activeMock + '</button>';
    }

    function renderMockSummary() {
      const mock = getMock(activeMock);
      const wrap = document.getElementById('mock-summary-wrap');
      if (!mock.completed) { wrap.innerHTML = ''; return; }
      const result = computeMockAverages(activeMock);
      const avgs = result.avgs, overall = result.overall;
      const skillCells = LR_SKILLS.map((s) =>
        '<div class="stat-card" style="border-top-color:' + s.color + '">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (avgs[s.key] !== null ? avgs[s.key].toFixed(1) : '—') + '</span></div>'
        + '</div>'
      ).join('');
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp MOCK TEST ' + activeMock + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px;">' + skillCells + '</div>'
        + '<div class="card" style="padding:16px; text-align:center;">'
        + '<div class="stat-label">Overall MOCK TEST ' + activeMock + '</div>'
        + '<div class="stat-value" style="font-size:28px;">' + (overall !== null ? overall.toFixed(1) : '—') + '</div>'
        + '</div>';
    }

    function renderMockTestSummary() {
      const mock = getMock(activeMock);
      document.getElementById('mock-test-summary').innerHTML = testSummaryHtmlLR(mock.tests, 'mock-test-');
    }

    function renderMockSection() {
      renderMockCompletion();
      renderMockTestSummary();
      renderMockTests();
      renderMockSummary();
    }
    const PRACTICEC_STORAGE_KEY = 'ielts-tracker-practicec';
    let practicecs = {};
    try { practicecs = JSON.parse(localStorage.getItem(PRACTICEC_STORAGE_KEY) || '{}'); } catch (e) { practicecs = {}; }
    let activePracticeC = 1;

    function savePracticeCs() {
      try { localStorage.setItem(PRACTICEC_STORAGE_KEY, JSON.stringify(practicecs)); } catch (e) { console.error(e); }
    }

    function getPracticeC(n) {
      if (!practicecs[n]) practicecs[n] = { tests: [{}], completed: false };
      return practicecs[n];
    }

    function computePracticeCAverages(pcNum) {
      const pc = getPracticeC(pcNum);
      const sums = {}, counts = {};
      SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });
      pc.tests.forEach((test) => {
        SKILLS.forEach((s) => {
          const v = test[s.key];
          if (v !== undefined && v !== null && v !== '') {
            sums[s.key] += parseFloat(v);
            counts[s.key] += 1;
          }
        });
      });
      const avgs = {};
      SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? sums[s.key] / counts[s.key] : null; });
      const validAvgs = SKILLS.map((s) => avgs[s.key]).filter((v) => v !== null);
      let overall = null;
      if (validAvgs.length > 0) {
        const mean = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
        overall = ceilHalf(mean);
      }
      return { avgs, overall };
    }

    function renderPracticeCCompletion() {
      let cells = '';
      for (let n = 1; n <= completionMax.practicec; n++) {
        const c = practicecs[n];
        const done = !!(c && c.completed);
        const hasData = !done && unitHasData(c);
        const isActive = n === activePracticeC;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-practicec-number" data-practicec="' + n + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('practicec-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>' + completionControlsHtml('practicec') + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + completionMax.practicec + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderPracticeCTests() {
      const pc = getPracticeC(activePracticeC);
      const html = pc.tests.map((test, idx) => {
        const bandFields = LR_SKILLS.map((s) => bandFieldHtml(s, test, 'data-practicec="' + activePracticeC + '" data-test="' + idx + '"', 'practicec-')).join('');
        const title = 'TEST ' + (idx + 1) + ' / PRACTICE C' + String(activePracticeC).padStart(2, '0');
        return '<div class="day-card" id="practicec-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-practicec-test" data-practicec="' + activePracticeC + '" data-test="' + idx + '">×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'practicec-', 'data-practicec="' + activePracticeC + '" data-test="' + idx + '"')
          + '</div>'
          + '<div class="band-grid-lr">' + bandFields + '</div>'
          + noteFieldHtml(test.note || '', 'practicec-note', 'data-practicec="' + activePracticeC + '" data-test="' + idx + '"', 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('practicec-tests').innerHTML = html;

      document.getElementById('practicec-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-practicec-test" data-practicec="' + activePracticeC + '">+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-practicec" data-practicec="' + activePracticeC + '">Kết thúc PRACTICE C' + String(activePracticeC).padStart(2, '0') + '</button>';
    }

    function renderPracticeCSummary() {
      const pc = getPracticeC(activePracticeC);
      const wrap = document.getElementById('practicec-summary-wrap');
      if (!pc.completed) { wrap.innerHTML = ''; return; }
      const result = computePracticeCAverages(activePracticeC);
      const avgs = result.avgs, overall = result.overall;
      const skillCells = LR_SKILLS.map((s) =>
        '<div class="stat-card" style="border-top-color:' + s.color + '">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (avgs[s.key] !== null ? avgs[s.key].toFixed(1) : '—') + '</span></div>'
        + '</div>'
      ).join('');
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp PRACTICE C ' + activePracticeC + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px;">' + skillCells + '</div>'
        + '<div class="card" style="padding:16px; text-align:center;">'
        + '<div class="stat-label">Overall PRACTICE C ' + activePracticeC + '</div>'
        + '<div class="stat-value" style="font-size:28px;">' + (overall !== null ? overall.toFixed(1) : '—') + '</div>'
        + '</div>';
    }

    function renderPracticeCTestSummary() {
      const pc = getPracticeC(activePracticeC);
      document.getElementById('practicec-test-summary').innerHTML = testSummaryHtmlLR(pc.tests, 'practicec-test-');
    }

    function renderPracticeCSection() {
      renderPracticeCCompletion();
      renderPracticeCTestSummary();
      renderPracticeCTests();
      renderPracticeCSummary();
    }
    const SIMTEST_STORAGE_KEY = 'ielts-tracker-simtest';
    let simtests = {};
    try { simtests = JSON.parse(localStorage.getItem(SIMTEST_STORAGE_KEY) || '{}'); } catch (e) { simtests = {}; }
    let activeSimTest = 1;

    function saveSimTests() {
      try { localStorage.setItem(SIMTEST_STORAGE_KEY, JSON.stringify(simtests)); } catch (e) { console.error(e); }
    }

    function getSimTest(n) {
      if (!simtests[n]) simtests[n] = { tests: [{}], completed: false };
      return simtests[n];
    }

    function computeSimTestAverages(stNum) {
      const st = getSimTest(stNum);
      const sums = {}, counts = {};
      SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });
      st.tests.forEach((test) => {
        SKILLS.forEach((s) => {
          const v = test[s.key];
          if (v !== undefined && v !== null && v !== '') {
            sums[s.key] += parseFloat(v);
            counts[s.key] += 1;
          }
        });
      });
      const avgs = {};
      SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? sums[s.key] / counts[s.key] : null; });
      const validAvgs = SKILLS.map((s) => avgs[s.key]).filter((v) => v !== null);
      let overall = null;
      if (validAvgs.length > 0) {
        const mean = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
        overall = ceilHalf(mean);
      }
      return { avgs, overall };
    }

    function renderSimTestCompletion() {
      let cells = '';
      for (let n = 1; n <= completionMax.simtest; n++) {
        const c = simtests[n];
        const done = !!(c && c.completed);
        const hasData = !done && unitHasData(c);
        const isActive = n === activeSimTest;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-simtest-number" data-simtest="' + n + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('simtest-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>' + completionControlsHtml('simtest') + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + completionMax.simtest + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderSimTestTests() {
      const st = getSimTest(activeSimTest);
      const html = st.tests.map((test, idx) => {
        const bandFields = LR_SKILLS.map((s) => bandFieldHtml(s, test, 'data-simtest="' + activeSimTest + '" data-test="' + idx + '"', 'simtest-')).join('');
        const title = 'TEST ' + (idx + 1) + ' / SIMULATION TEST ' + activeSimTest;
        return '<div class="day-card" id="simtest-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-simtest-test" data-simtest="' + activeSimTest + '" data-test="' + idx + '">×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'simtest-', 'data-simtest="' + activeSimTest + '" data-test="' + idx + '"')
          + '</div>'
          + '<div class="band-grid-lr">' + bandFields + '</div>'
          + noteFieldHtml(test.note || '', 'simtest-note', 'data-simtest="' + activeSimTest + '" data-test="' + idx + '"', 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('simtest-tests').innerHTML = html;

      document.getElementById('simtest-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-simtest-test" data-simtest="' + activeSimTest + '">+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-simtest" data-simtest="' + activeSimTest + '">Kết thúc Simulation Test ' + activeSimTest + '</button>';
    }

    function renderSimTestSummary() {
      const st = getSimTest(activeSimTest);
      const wrap = document.getElementById('simtest-summary-wrap');
      if (!st.completed) { wrap.innerHTML = ''; return; }
      const result = computeSimTestAverages(activeSimTest);
      const avgs = result.avgs, overall = result.overall;
      const skillCells = LR_SKILLS.map((s) =>
        '<div class="stat-card" style="border-top-color:' + s.color + '">'
        + '<div class="stat-label">' + s.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (avgs[s.key] !== null ? avgs[s.key].toFixed(1) : '—') + '</span></div>'
        + '</div>'
      ).join('');
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp Simulation Test ' + activeSimTest + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px;">' + skillCells + '</div>'
        + '<div class="card" style="padding:16px; text-align:center;">'
        + '<div class="stat-label">Overall Simulation Test ' + activeSimTest + '</div>'
        + '<div class="stat-value" style="font-size:28px;">' + (overall !== null ? overall.toFixed(1) : '—') + '</div>'
        + '</div>';
    }

    function renderSimTestTestSummary() {
      const st = getSimTest(activeSimTest);
      document.getElementById('simtest-test-summary').innerHTML = testSummaryHtmlLR(st.tests, 'simtest-test-');
    }

    function renderSimTestSection() {
      renderSimTestCompletion();
      renderSimTestTestSummary();
      renderSimTestTests();
      renderSimTestSummary();
    }
    function titleFieldHtml(value, kindName, extraAttrs, placeholderText) {
      return '<div class="title-editable" contenteditable="true" data-placeholder="' + placeholderText + '" data-kind="' + kindName + '" ' + extraAttrs + '>' + escapeHtml(value || '') + '</div>';
    }

    /* ===== YouPass Collect: Listening và Reading, mỗi phần có các mục Test giống Simulation Test ===== */
    const YOUPASS_STORAGE_KEY = 'ielts-tracker-youpass';
    let youpass = {};
    try { youpass = JSON.parse(localStorage.getItem(YOUPASS_STORAGE_KEY) || '{}'); } catch (e) { youpass = {}; }
    if (!youpass || typeof youpass !== 'object') youpass = {};
    const YP_SKILLS = LR_SKILLS;
    let activeYpSkill = 'listening';
    const activeYpNumber = { listening: 1, reading: 1 };

    function saveYouPass() {
      try { localStorage.setItem(YOUPASS_STORAGE_KEY, JSON.stringify(youpass)); } catch (e) { console.error(e); }
    }

    function ypSkill(key) {
      return YP_SKILLS.find((s) => s.key === key) || YP_SKILLS[0];
    }

    function getYpUnit(skill, n) {
      if (!youpass[skill]) youpass[skill] = {};
      if (!youpass[skill][n]) youpass[skill][n] = { tests: [{}], completed: false };
      return youpass[skill][n];
    }

    function ypCatKey(skill) { return 'yp' + skill; }

    function ypAttrs(skill, n, idx) {
      return 'data-ypskill="' + skill + '" data-ypnum="' + n + '"' + (idx !== undefined ? ' data-test="' + idx + '"' : '');
    }

    function computeYpAverage(skill, n) {
      const unit = getYpUnit(skill, n);
      let sum = 0, count = 0;
      unit.tests.forEach((t) => {
        const v = t[skill];
        if (v !== undefined && v !== null && v !== '') { sum += parseFloat(v); count += 1; }
      });
      const avg = count > 0 ? sum / count : null;
      return { avg: avg, overall: avg !== null ? ceilHalf(avg) : null };
    }

    function ypUnitHasData(skill, n) {
      const unit = getYpUnit(skill, n);
      return unit.tests.some((test) => test[skill] !== undefined && test[skill] !== null && test[skill] !== '');
    }

    function renderYpCompletion() {
      const skill = activeYpSkill;
      const sk = ypSkill(skill);
      const catKey = ypCatKey(skill);
      const max = completionMax[catKey];
      const active = activeYpNumber[skill];
      let cells = '';
      for (let n = 1; n <= max; n++) {
        const unit = getYpUnit(skill, n);
        const done = !!unit.completed;
        const hasData = !done && ypUnitHasData(skill, n);
        const isActive = n === active;
        const fill = done ? 'background:var(--success);border-color:var(--success);color:#fff;'
          : hasData ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
            : '';
        cells += '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="select-yp-number" data-ypskill="' + skill + '" data-ypnum="' + n + '" style="cursor:pointer;' + fill + (isActive ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
          + (done ? '✓' : n) + '</div></div>';
      }
      document.getElementById('youpass-completion').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành · ' + sk.label + '</span>' + completionControlsHtml(catKey) + '</div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + max + ',minmax(0,1fr));">' + cells + '</div>'
        + completionLegendHtml();
    }

    function renderYpSkillTabs() {
      document.getElementById('youpass-skill-tabs').innerHTML = YP_SKILLS.map((s) =>
        '<button type="button" class="week-tab' + (activeYpSkill === s.key ? ' active' : '') + '" data-action="select-yp-skill" data-ypskill="' + s.key + '">' + s.label + '</button>'
      ).join('');
    }

    function renderYpTestSummary() {
      const skill = activeYpSkill;
      const unit = getYpUnit(skill, activeYpNumber[skill]);
      const cells = unit.tests.map((test, idx) => {
        const filled = test[skill] !== undefined && test[skill] !== null && test[skill] !== '';
        const style = filled ? { bg: 'var(--success)', border: 'var(--success)', color: '#FFFFFF' } : { bg: 'var(--inset)', border: 'var(--border)', color: 'var(--ink-muted)' };
        return '<div class="summary-cell">'
          + '<div class="summary-badge" data-action="scroll-to-test" data-target="yp-test-' + idx + '" style="cursor:pointer; background:' + style.bg + '; border-color:' + style.border + '; color:' + style.color + ';">'
          + (idx + 1) + '</div></div>';
      }).join('');
      document.getElementById('youpass-test-summary').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Test</span></div>'
        + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + Math.max(unit.tests.length, 1) + ',minmax(0,1fr));">' + cells + '</div>'
        + '<div style="display:flex; gap:14px; flex-wrap:wrap; margin-top:10px; font-size:11px; color:var(--ink-muted);">'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--inset);border:1px solid var(--border);margin-right:4px;"></span>Chưa có điểm</span>'
        + '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--success);margin-right:4px;"></span>Đã có điểm</span>'
        + '</div>';
    }

    function renderYpTests() {
      const skill = activeYpSkill;
      const sk = ypSkill(skill);
      const n = activeYpNumber[skill];
      const unit = getYpUnit(skill, n);
      const html = unit.tests.map((test, idx) => {
        const attrs = ypAttrs(skill, n, idx);
        const title = 'TEST ' + (idx + 1) + ' / YOUPASS ' + sk.label.toUpperCase();
        return '<div class="day-card" id="yp-test-' + idx + '" style="margin-bottom:12px;">'
          + '<button type="button" class="test-delete-btn" data-action="delete-yp-test" ' + attrs + '>×</button>'
          + '<div class="day-title-row" style="padding-right:28px;"><span class="day-title">' + title + '</span>'
          + dateFieldHtml(test.date, 'yp-', attrs)
          + '</div>'
          + '<div class="band-grid-lr">' + bandFieldHtml(sk, test, attrs, 'yp-') + '</div>'
          + noteFieldHtml(test.note || '', 'yp-note', attrs, 'Ghi chú cho bài test này…', true)
          + '</div>';
      }).join('');
      document.getElementById('youpass-tests').innerHTML = html;

      document.getElementById('youpass-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-yp-test" data-ypskill="' + skill + '" data-ypnum="' + n + '">+ Thêm ô</button>'
        + '<button type="button" class="week-tab action-end" data-action="end-yp" data-ypskill="' + skill + '" data-ypnum="' + n + '">Kết thúc YouPass ' + sk.label + '</button>';
    }

    function renderYpSummary() {
      const skill = activeYpSkill;
      const sk = ypSkill(skill);
      const n = activeYpNumber[skill];
      const unit = getYpUnit(skill, n);
      const wrap = document.getElementById('youpass-summary-wrap');
      if (!unit.completed) { wrap.innerHTML = ''; return; }
      const r = computeYpAverage(skill, n);
      wrap.innerHTML =
        '<div class="section-label">Tổng hợp YouPass ' + sk.label + '</div>'
        + '<div class="stats-grid" style="margin-bottom:12px; grid-template-columns:repeat(2, minmax(0, 1fr));">'
        + '<div class="stat-card" style="border-top-color:' + sk.color + '"><div class="stat-label">' + sk.label + ' trung bình</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (r.avg !== null ? r.avg.toFixed(1) : '—') + '</span></div></div>'
        + '<div class="stat-card" style="border-top-color:' + sk.color + '"><div class="stat-label">Overall YouPass ' + sk.label + '</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + (r.overall !== null ? r.overall.toFixed(1) : '—') + '</span></div></div>'
        + '</div>';
    }

    function renderYouPassSection() {
      renderYpSkillTabs();
      renderYpCompletion();
      renderYpTestSummary();
      renderYpTests();
      renderYpSummary();
    }

    const WRITING_STORAGE_KEY = 'ielts-tracker-writing';
    let writings = {};
    try { writings = JSON.parse(localStorage.getItem(WRITING_STORAGE_KEY) || '{}'); } catch (e) { writings = {}; }
    let activeWritingItem = 'task1';

    function saveWritings() {
      try { localStorage.setItem(WRITING_STORAGE_KEY, JSON.stringify(writings)); } catch (e) { console.error(e); }
    }

    function getWritingEntries(key) {
      const val = writings[key];
      if (Array.isArray(val)) {
        if (val.length === 0) writings[key] = [{}];
        return writings[key];
      }
      if (val && typeof val === 'object') {
        writings[key] = [val];
        return writings[key];
      }
      writings[key] = [{}];
      return writings[key];
    }

    const WRITING_TASKS = [
      { key: 'task1', label: 'Task 1' },
      { key: 'task2', label: 'Task 2' },
      { key: 'full', label: 'Full Test' },
    ];

    function renderWritingTestSummary() {
      if (WRITING_TASKS.map((tk) => tk.key).indexOf(activeWritingItem) === -1) {
        activeWritingItem = WRITING_TASKS[0].key;
      }
      const cells = WRITING_TASKS.map((tk) => {
        const isActive = tk.key === activeWritingItem;
        return '<div class="summary-badge-pill' + (isActive ? ' active' : '') + '" data-action="select-writing-item" data-key="' + tk.key + '">' + tk.label + '</div>';
      }).join('');
      document.getElementById('writing-test-summary').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Writing</span></div>'
        + '<div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">' + cells + '</div>';
    }

    function renderWritingTests() {
      const writingSkill = SKILLS.find((s) => s.key === 'writing');
      const key = activeWritingItem;
      const tk = WRITING_TASKS.find((t) => t.key === key);
      const label = tk ? tk.label : key;
      const entries = getWritingEntries(key);
      const html = entries.map((record, idx) => {
        const dataAttr = 'data-writing-task="' + key + '" data-idx="' + idx + '"';
        const kindPrefix = 'writing-';
        const bandField = bandFieldHtml(writingSkill, record, dataAttr, kindPrefix);
        const placeholderLabel = label + (entries.length > 1 ? ' · Bài ' + (idx + 1) : '');
        const deleteBtn = entries.length > 1 ? ('<button type="button" class="test-delete-btn" data-action="delete-writing-entry" data-key="' + key + '" data-idx="' + idx + '">×</button>') : '';
        const titleHtml = titleFieldHtml(record.title, kindPrefix + 'title', dataAttr, placeholderLabel);
        return '<div class="day-card" style="margin-bottom:12px;">'
          + deleteBtn
          + '<div class="day-title-row"' + (deleteBtn ? ' style="padding-right:28px;"' : '') + '>' + titleHtml
          + dateFieldHtml(record.date, kindPrefix, dataAttr)
          + '</div>'
          + '<div class="band-grid-crit">' + bandField + '</div>'
          + noteFieldHtml(record.note || '', kindPrefix + 'note', dataAttr, 'Ghi chú cho ' + placeholderLabel + '…', true)
          + '</div>';
      }).join('');
      document.getElementById('writing-tests').innerHTML = html;
      document.getElementById('writing-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-writing-entry" data-key="' + key + '">+ Thêm ô</button>';
    }

    function renderWritingSection() {
      renderWritingTestSummary();
      renderWritingTests();
    }

    const SPEAKING_STORAGE_KEY = 'ielts-tracker-speaking';
    let speakings = {};
    try { speakings = JSON.parse(localStorage.getItem(SPEAKING_STORAGE_KEY) || '{}'); } catch (e) { speakings = {}; }
    let activeSpeakingItem = 'part1';

    function saveSpeakings() {
      try { localStorage.setItem(SPEAKING_STORAGE_KEY, JSON.stringify(speakings)); } catch (e) { console.error(e); }
    }

    function getSpeakingEntries(key) {
      const val = speakings[key];
      if (Array.isArray(val)) {
        if (val.length === 0) speakings[key] = [{}];
        return speakings[key];
      }
      if (val && typeof val === 'object') {
        speakings[key] = [val];
        return speakings[key];
      }
      speakings[key] = [{}];
      return speakings[key];
    }

    const SPEAKING_PARTS = [
      { key: 'part1', label: 'Part 1' },
      { key: 'part2', label: 'Part 2' },
      { key: 'part3', label: 'Part 3' },
      { key: 'full', label: 'Full Test' },
    ];

    function renderSpeakingTestSummary() {
      if (SPEAKING_PARTS.map((pk) => pk.key).indexOf(activeSpeakingItem) === -1) {
        activeSpeakingItem = SPEAKING_PARTS[0].key;
      }
      const cells = SPEAKING_PARTS.map((pk) => {
        const isActive = pk.key === activeSpeakingItem;
        return '<div class="summary-badge-pill' + (isActive ? ' active' : '') + '" data-action="select-speaking-item" data-key="' + pk.key + '">' + pk.label + '</div>';
      }).join('');
      document.getElementById('speaking-test-summary').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Speaking</span></div>'
        + '<div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">' + cells + '</div>';
    }

    function renderSpeakingTests() {
      const speakingSkill = SKILLS.find((s) => s.key === 'speaking');
      const key = activeSpeakingItem;
      const pk = SPEAKING_PARTS.find((p) => p.key === key);
      const label = pk ? pk.label : key;
      const entries = getSpeakingEntries(key);
      const html = entries.map((record, idx) => {
        const dataAttr = 'data-speaking-part="' + key + '" data-idx="' + idx + '"';
        const kindPrefix = 'speaking-';
        const bandField = bandFieldHtml(speakingSkill, record, dataAttr, kindPrefix);
        const placeholderLabel = label + (entries.length > 1 ? ' · Bài ' + (idx + 1) : '');
        const deleteBtn = entries.length > 1 ? ('<button type="button" class="test-delete-btn" data-action="delete-speaking-entry" data-key="' + key + '" data-idx="' + idx + '">×</button>') : '';
        const titleHtml = titleFieldHtml(record.title, kindPrefix + 'title', dataAttr, placeholderLabel);
        return '<div class="day-card" style="margin-bottom:12px;">'
          + deleteBtn
          + '<div class="day-title-row"' + (deleteBtn ? ' style="padding-right:28px;"' : '') + '>' + titleHtml
          + dateFieldHtml(record.date, kindPrefix, dataAttr)
          + '</div>'
          + '<div class="band-grid-crit">' + bandField + '</div>'
          + noteFieldHtml(record.note || '', kindPrefix + 'note', dataAttr, 'Ghi chú cho ' + placeholderLabel + '…', true)
          + '</div>';
      }).join('');
      document.getElementById('speaking-tests').innerHTML = html;
      document.getElementById('speaking-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-speaking-entry" data-key="' + key + '">+ Thêm ô</button>';
    }

    function renderSpeakingSection() {
      renderSpeakingTestSummary();
      renderSpeakingTests();
    }

    /* Others: giống Writing/Speaking, nhưng mục Test chỉ có Listening và Reading, mỗi ô là một bài riêng lẻ (không có band) */
    const OTHERS_STORAGE_KEY = 'ielts-tracker-others';
    let othersData = {};
    try { othersData = JSON.parse(localStorage.getItem(OTHERS_STORAGE_KEY) || '{}'); } catch (e) { othersData = {}; }
    let activeOthersItem = 'listening';

    function saveOthers() {
      try { localStorage.setItem(OTHERS_STORAGE_KEY, JSON.stringify(othersData)); } catch (e) { console.error(e); }
      try { renderTopStatsBoard(); } catch (e) { /* bảng đếm chưa sẵn sàng */ }
      try { renderCategoryAverages(); } catch (e) { /* chưa sẵn sàng */ }
    }

    function getOthersEntries(key) {
      const val = othersData[key];
      if (Array.isArray(val)) {
        if (val.length === 0) othersData[key] = [{}];
        return othersData[key];
      }
      othersData[key] = [{}];
      return othersData[key];
    }

    const OTHERS_ITEMS = [
      { key: 'listening', label: 'Listening' },
      { key: 'reading', label: 'Reading' },
      { key: 'writing', label: 'Writing' },
      { key: 'speaking', label: 'Speaking' },
    ];

    function updateOthersVisibility() {
      const inOthers = mainTab === 'others';
      const lr = activeOthersItem === 'listening' || activeOthersItem === 'reading';
      document.getElementById('others-tests').style.display = lr ? '' : 'none';
      document.getElementById('others-actions').style.display = lr ? 'flex' : 'none';
      document.getElementById('writing-content').style.display = inOthers && activeOthersItem === 'writing' ? '' : 'none';
      document.getElementById('speaking-content').style.display = inOthers && activeOthersItem === 'speaking' ? '' : 'none';
    }

    function renderOthersTestSummary() {
      if (OTHERS_ITEMS.map((it) => it.key).indexOf(activeOthersItem) === -1) {
        activeOthersItem = OTHERS_ITEMS[0].key;
      }
      document.getElementById('others-test-summary').innerHTML = OTHERS_ITEMS.map((it) =>
        '<button type="button" class="week-tab' + (it.key === activeOthersItem ? ' active' : '') + '" data-action="select-others-item" data-key="' + it.key + '">' + it.label + '</button>'
      ).join('');
    }

    function othersScoreText(record) {
      const c = parseFloat(record.correct), t = parseFloat(record.total);
      if (isNaN(c) || isNaN(t) || t <= 0) return 'Điểm: —';
      return 'Điểm: ' + c + '/' + t + ' · ' + Math.round((c / t) * 100) + '%';
    }

    function renderOthersTests() {
      const key = activeOthersItem;
      const skill = SKILLS.find((s) => s.key === key);
      const color = skill ? skill.color : '#0E9488';
      const it = OTHERS_ITEMS.find((o) => o.key === key);
      const label = it ? it.label : key;
      const entries = getOthersEntries(key);
      const html = entries.map((record, idx) => {
        const dataAttr = 'data-others-item="' + key + '" data-idx="' + idx + '"';
        const kindPrefix = 'others-';
        const placeholderLabel = label + (entries.length > 1 ? ' · Bài ' + (idx + 1) : '');
        const deleteBtn = entries.length > 1 ? ('<button type="button" class="test-delete-btn" data-action="delete-others-entry" data-key="' + key + '" data-idx="' + idx + '">×</button>') : '';
        const titleHtml = titleFieldHtml(record.title, kindPrefix + 'title', dataAttr, placeholderLabel);
        const scoreHtml = '<div class="band-field others-score">'
          + '<label style="color:' + color + '">Số câu đúng / tổng</label>'
          + '<div class="others-score-row">'
          + '<input type="number" min="0" step="1" placeholder="—" value="' + (record.correct !== undefined && record.correct !== null ? record.correct : '') + '" data-kind="others-correct" ' + dataAttr + ' />'
          + '<span style="color:' + color + '">/</span>'
          + '<input type="number" min="1" step="1" placeholder="—" value="' + (record.total !== undefined && record.total !== null ? record.total : '') + '" data-kind="others-total" ' + dataAttr + ' />'
          + '</div>'
          + '<div class="raw-band-out others-score-out" style="background:' + color + '1F; color:' + color + '; border:1px solid ' + color + '55;">' + othersScoreText(record) + '</div>'
          + '</div>';
        return '<div class="day-card" style="margin-bottom:12px;">'
          + deleteBtn
          + '<div class="day-title-row"' + (deleteBtn ? ' style="padding-right:28px;"' : '') + '>' + titleHtml
          + dateFieldHtml(record.date, kindPrefix, dataAttr)
          + '</div>'
          + scoreHtml
          + noteFieldHtml(record.note || '', kindPrefix + 'note', dataAttr, 'Ghi chú cho ' + placeholderLabel + '…', true)
          + '</div>';
      }).join('');
      document.getElementById('others-tests').innerHTML = html;
      document.getElementById('others-actions').innerHTML =
        '<button type="button" class="week-tab action-add" data-action="add-others-entry" data-key="' + key + '">+ Thêm ô</button>';
    }

    function renderOthersSection() {
      renderOthersTestSummary();
      if (activeOthersItem === 'listening' || activeOthersItem === 'reading') renderOthersTests();
      updateOthersVisibility();
    }
    function save() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch (e) { console.error(e); }
    }

    function escapeHtml(str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function autoResize(el) {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    }

    function ddmmyyyyToIso(str) {
      if (!str) return '';
      const parts = str.split('/');
      if (parts.length !== 3) return '';
      const dd = parts[0].padStart(2, '0'), mm = parts[1].padStart(2, '0'), yyyy = parts[2];
      if (!dd || !mm || !yyyy || yyyy.length !== 4) return '';
      return yyyy + '-' + mm + '-' + dd;
    }

    function isoToDdmmyyyy(str) {
      if (!str) return '';
      const parts = str.split('-');
      if (parts.length !== 3) return '';
      const yyyy = parts[0], mm = parts[1], dd = parts[2];
      return dd + '/' + mm + '/' + yyyy;
    }

    function formatDateTyping(raw) {
      const digits = raw.replace(/\D/g, '').slice(0, 8);
      if (digits.length <= 2) return digits;
      if (digits.length <= 4) return digits.slice(0, 2) + '/' + digits.slice(2);
      return digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4);
    }

    const ccalState = { popupEl: null, native: null };

    function ccalPad(n) { return n < 10 ? '0' + n : '' + n; }
    function ccalIso(y, m, d) { return y + '-' + ccalPad(m + 1) + '-' + ccalPad(d); }
    function ccalSameDate(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }

    function ccalClose() {
      if (ccalState.popupEl) ccalState.popupEl.remove();
      ccalState.popupEl = null;
      ccalState.native = null;
      document.removeEventListener('mousedown', ccalHandleOutside, true);
      document.removeEventListener('keydown', ccalHandleEscape, true);
    }
    function ccalHandleOutside(ev) {
      if (ccalState.popupEl && !ccalState.popupEl.contains(ev.target)) ccalClose();
    }
    function ccalHandleEscape(ev) {
      if (ev.key === 'Escape') ccalClose();
    }

    function ccalOpen(anchorBtn, native) {
      ccalClose();
      const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const WEEKDAY_NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
      const today = new Date();
      let selDate = native.value ? new Date(native.value + 'T00:00:00') : null;
      let viewYear = selDate ? selDate.getFullYear() : today.getFullYear();
      let viewMonth = selDate ? selDate.getMonth() : today.getMonth();

      const wrap = anchorBtn.closest('.date-wrap');
      const popup = document.createElement('div');
      popup.className = 'ccal-popup';
      wrap.appendChild(popup);
      ccalState.popupEl = popup;
      ccalState.native = native;

      function commitValue(isoStr) {
        native.value = isoStr;
        native.dispatchEvent(new Event('input', { bubbles: true }));
      }

      function closeDropdown() {
        const existing = popup.querySelector('.ccal-dropdown-list');
        if (existing) existing.remove();
      }

      function toggleMonthList(anchor) {
        const existing = popup.querySelector('.ccal-dropdown-list');
        const wasMonth = existing && existing.dataset.type === 'month';
        closeDropdown();
        if (wasMonth) return;
        const list = document.createElement('div'); list.className = 'ccal-dropdown-list'; list.dataset.type = 'month';
        MONTH_NAMES.forEach((m, idx) => {
          const item = document.createElement('div');
          item.className = 'ccal-dropdown-item' + (idx === viewMonth ? ' is-active' : '');
          item.textContent = m;
          item.addEventListener('click', (e) => { e.stopPropagation(); viewMonth = idx; render(); });
          list.appendChild(item);
        });
        anchor.parentElement.appendChild(list);
      }
      function toggleYearList(anchor) {
        const existing = popup.querySelector('.ccal-dropdown-list');
        const wasYear = existing && existing.dataset.type === 'year';
        closeDropdown();
        if (wasYear) return;
        const list = document.createElement('div'); list.className = 'ccal-dropdown-list'; list.dataset.type = 'year';
        let minYear = viewYear - 6;
        let maxYear = viewYear + 6;

        function makeYearItem(y) {
          const item = document.createElement('div');
          item.className = 'ccal-dropdown-item' + (y === viewYear ? ' is-active' : '');
          item.textContent = y;
          item.addEventListener('click', (e) => { e.stopPropagation(); viewYear = y; render(); });
          return item;
        }

        for (let y = minYear; y <= maxYear; y++) list.appendChild(makeYearItem(y));

        list.addEventListener('scroll', () => {
          if (list.scrollTop + list.clientHeight >= list.scrollHeight - 16) {
            const oldMax = maxYear;
            maxYear += 6;
            for (let y = oldMax + 1; y <= maxYear; y++) list.appendChild(makeYearItem(y));
          } else if (list.scrollTop <= 16) {
            const oldMin = minYear;
            minYear -= 6;
            const frag = document.createDocumentFragment();
            for (let y = minYear; y < oldMin; y++) frag.appendChild(makeYearItem(y));
            const prevScrollHeight = list.scrollHeight;
            list.insertBefore(frag, list.firstChild);
            list.scrollTop += (list.scrollHeight - prevScrollHeight);
          }
        });

        anchor.parentElement.appendChild(list);
        const activeEl = list.querySelector('.is-active');
        if (activeEl) list.scrollTop = activeEl.offsetTop - (list.clientHeight / 2) + (activeEl.offsetHeight / 2);
      }

      function render() {
        popup.innerHTML = '';
        const header = document.createElement('div'); header.className = 'ccal-header';
        const prevBtn = document.createElement('button'); prevBtn.type = 'button'; prevBtn.className = 'ccal-nav-btn'; prevBtn.innerHTML = '&#8249;';
        prevBtn.addEventListener('click', () => { viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } render(); });
        const nextBtn = document.createElement('button'); nextBtn.type = 'button'; nextBtn.className = 'ccal-nav-btn'; nextBtn.innerHTML = '&#8250;';
        nextBtn.addEventListener('click', () => { viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } render(); });
        const titleWrap = document.createElement('div'); titleWrap.className = 'ccal-title';
        const monthBtn = document.createElement('button'); monthBtn.type = 'button'; monthBtn.className = 'ccal-title-btn'; monthBtn.textContent = MONTH_NAMES[viewMonth] + ' \u25BE';
        monthBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMonthList(monthBtn); });
        const yearBtn = document.createElement('button'); yearBtn.type = 'button'; yearBtn.className = 'ccal-title-btn'; yearBtn.textContent = viewYear + ' \u25BE';
        yearBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleYearList(yearBtn); });
        titleWrap.appendChild(monthBtn); titleWrap.appendChild(yearBtn);
        header.appendChild(prevBtn); header.appendChild(titleWrap); header.appendChild(nextBtn);
        popup.appendChild(header);

        const wdRow = document.createElement('div'); wdRow.className = 'ccal-weekdays';
        WEEKDAY_NAMES.forEach((w) => { const el = document.createElement('div'); el.textContent = w; wdRow.appendChild(el); });
        popup.appendChild(wdRow);

        const daysGrid = document.createElement('div'); daysGrid.className = 'ccal-days';
        const firstOfMonth = new Date(viewYear, viewMonth, 1);
        const startOffset = (firstOfMonth.getDay() + 6) % 7;
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
        const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
        for (let i = 0; i < totalCells; i++) {
          const dayNum = i - startOffset + 1;
          const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ccal-day';
          let cellDate, isMuted = false;
          if (dayNum < 1) { cellDate = new Date(viewYear, viewMonth - 1, prevMonthDays + dayNum); isMuted = true; }
          else if (dayNum > daysInMonth) { cellDate = new Date(viewYear, viewMonth + 1, dayNum - daysInMonth); isMuted = true; }
          else { cellDate = new Date(viewYear, viewMonth, dayNum); }
          btn.textContent = cellDate.getDate();
          if (isMuted) btn.classList.add('is-muted');
          if (ccalSameDate(cellDate, today)) btn.classList.add('is-today');
          if (selDate && ccalSameDate(cellDate, selDate)) btn.classList.add('is-selected');
          btn.addEventListener('click', () => {
            selDate = cellDate;
            commitValue(ccalIso(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate()));
            ccalClose();
          });
          daysGrid.appendChild(btn);
        }
        popup.appendChild(daysGrid);

        const footer = document.createElement('div'); footer.className = 'ccal-footer';
        const clearBtn = document.createElement('button'); clearBtn.type = 'button'; clearBtn.className = 'ccal-clear'; clearBtn.textContent = 'Clear';
        clearBtn.addEventListener('click', () => { commitValue(''); ccalClose(); });
        const todayBtn = document.createElement('button'); todayBtn.type = 'button'; todayBtn.textContent = 'Today';
        todayBtn.addEventListener('click', () => {
          const t = new Date();
          commitValue(ccalIso(t.getFullYear(), t.getMonth(), t.getDate()));
          ccalClose();
        });
        footer.appendChild(clearBtn); footer.appendChild(todayBtn);
        popup.appendChild(footer);
      }

      render();
      setTimeout(() => {
        document.addEventListener('mousedown', ccalHandleOutside, true);
        document.addEventListener('keydown', ccalHandleEscape, true);
      }, 0);
    }

    function currentBand() {
      const result = {};
      SKILLS.forEach((s) => { result[s.key] = null; });
      for (let d = 1; d <= 28; d++) {
        const e = entries[d];
        if (!e) continue;
        SKILLS.forEach((s) => {
          const v = e[s.key];
          if (v !== undefined && v !== null && v !== '') {
            result[s.key] = { value: parseFloat(v), day: d };
          }
        });
      }
      return result;
    }

    function weekChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let d = 1; d <= 28; d++) {
        const e = entries[d];
        if (!e) continue;
        const point = { x: d };
        let hasAny = false;
        SKILLS.forEach((s) => {
          const v = e[s.key];
          if (v !== undefined && v !== null && v !== '') {
            point[s.key] = parseFloat(v);
            hasAny = true;
          }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function volChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let n = 1; n <= volMax(); n++) {
        if (!vols[n]) continue;
        const avgs = computeVolAverages(n).avgs;
        const point = { x: n };
        let hasAny = false;
        SKILLS.forEach((s) => {
          if (avgs[s.key] !== null) { point[s.key] = avgs[s.key]; hasAny = true; }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function camChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let n = 1; n <= completionMax.cam; n++) {
        if (!cams[n]) continue;
        const avgs = computeCamAverages(n).avgs;
        const point = { x: n };
        let hasAny = false;
        SKILLS.forEach((s) => {
          if (avgs[s.key] !== null) { point[s.key] = avgs[s.key]; hasAny = true; }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function actualChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let n = 1; n <= completionMax.actual; n++) {
        if (!actuals[n]) continue;
        const avgs = computeActualAverages(n).avgs;
        const point = { x: n };
        let hasAny = false;
        SKILLS.forEach((s) => {
          if (avgs[s.key] !== null) { point[s.key] = avgs[s.key]; hasAny = true; }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function mockChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let n = 1; n <= completionMax.mock; n++) {
        if (!mocks[n]) continue;
        const avgs = computeMockAverages(n).avgs;
        const point = { x: n };
        let hasAny = false;
        SKILLS.forEach((s) => {
          if (avgs[s.key] !== null) { point[s.key] = avgs[s.key]; hasAny = true; }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function practicecChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let n = 1; n <= completionMax.practicec; n++) {
        if (!practicecs[n]) continue;
        const avgs = computePracticeCAverages(n).avgs;
        const point = { x: n };
        let hasAny = false;
        SKILLS.forEach((s) => {
          if (avgs[s.key] !== null) { point[s.key] = avgs[s.key]; hasAny = true; }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function simtestChartData() {
      const data = [{
        x: 0,
        listening: SKILLS[0].baseline,
        reading: SKILLS[1].baseline,
        writing: SKILLS[2].baseline,
        speaking: SKILLS[3].baseline,
      }];
      for (let n = 1; n <= completionMax.simtest; n++) {
        if (!simtests[n]) continue;
        const avgs = computeSimTestAverages(n).avgs;
        const point = { x: n };
        let hasAny = false;
        SKILLS.forEach((s) => {
          if (avgs[s.key] !== null) { point[s.key] = avgs[s.key]; hasAny = true; }
        });
        if (hasAny) data.push(point);
      }
      return data;
    }

    function writingCritMeta() {
      const t = SKILLS[2].target, b = SKILLS[2].baseline;
      return [
        { key: 'TA', label: 'TA', color: '#C13F68', target: t, baseline: b },
        { key: 'CC', label: 'CC', color: '#D97757', target: t, baseline: b },
        { key: 'LR', label: 'LR', color: '#0E9488', target: t, baseline: b },
        { key: 'GR', label: 'GR', color: '#2C7BE5', target: t, baseline: b },
      ];
    }

    function speakingCritMeta() {
      const t = SKILLS[3].target, b = SKILLS[3].baseline;
      return [
        { key: 'FC', label: 'FC', color: '#6B54CC', target: t, baseline: b },
        { key: 'LR', label: 'LR', color: '#0E9488', target: t, baseline: b },
        { key: 'PR', label: 'PR', color: '#C08A12', target: t, baseline: b },
        { key: 'GR', label: 'GR', color: '#2C7BE5', target: t, baseline: b },
      ];
    }

    function criteriaOverallAverage(avgs, crits) {
      const vals = crits.map((c) => avgs[c]).filter((v) => v !== null && v !== undefined);
      if (vals.length === 0) return null;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      return floorHalf(mean);
    }

    function writingCriteriaAverages() {
      const crits = SUB_CRITERIA.writing;
      const sums = {}, counts = {};
      crits.forEach((c) => { sums[c] = 0; counts[c] = 0; });
      WRITING_TASKS.forEach((tk) => {
        getWritingEntries(tk.key).forEach((record) => {
          crits.forEach((c) => {
            const v = record['writing' + c];
            if (v !== undefined && v !== null && v !== '') { sums[c] += parseFloat(v); counts[c] += 1; }
          });
        });
      });
      const avgs = {};
      crits.forEach((c) => { avgs[c] = counts[c] > 0 ? Math.round((sums[c] / counts[c]) * 2) / 2 : null; });
      return avgs;
    }

    function speakingCriteriaAverages() {
      const crits = SUB_CRITERIA.speaking;
      const sums = {}, counts = {};
      crits.forEach((c) => { sums[c] = 0; counts[c] = 0; });
      SPEAKING_PARTS.forEach((pk) => {
        getSpeakingEntries(pk.key).forEach((record) => {
          crits.forEach((c) => {
            const v = record['speaking' + c];
            if (v !== undefined && v !== null && v !== '') { sums[c] += parseFloat(v); counts[c] += 1; }
          });
        });
      });
      const avgs = {};
      crits.forEach((c) => { avgs[c] = counts[c] > 0 ? Math.round((sums[c] / counts[c]) * 2) / 2 : null; });
      return avgs;
    }

    function writingChartData() {
      const crits = SUB_CRITERIA.writing;
      const base = { x: 0 };
      crits.forEach((c) => { base[c] = SKILLS[2].baseline; });
      const data = [base];

      WRITING_TASKS.forEach((tk, idx) => {
        const entries = getWritingEntries(tk.key);
        const sums = {};
        const counts = {};
        crits.forEach((c) => { sums[c] = 0; counts[c] = 0; });
        
        entries.forEach((record) => {
          crits.forEach((c) => {
            const v = record['writing' + c];
            if (v !== undefined && v !== null && v !== '') {
              sums[c] += parseFloat(v);
              counts[c]++;
            }
          });
        });
        
        const point = { x: idx + 1 };
        let hasAny = false;
        crits.forEach((c) => {
          if (counts[c] > 0) {
            point[c] = Math.round((sums[c] / counts[c]) * 2) / 2;
            hasAny = true;
          }
        });
        if (hasAny) {
          data.push(point);
        } else {
          data.push({ x: idx + 1 });
        }
      });
      return data;
    }

    function speakingChartData() {
      const crits = SUB_CRITERIA.speaking;
      const base = { x: 0 };
      crits.forEach((c) => { base[c] = SKILLS[3].baseline; });
      const data = [base];

      SPEAKING_PARTS.forEach((pk, idx) => {
        const entries = getSpeakingEntries(pk.key);
        const sums = {};
        const counts = {};
        crits.forEach((c) => { sums[c] = 0; counts[c] = 0; });
        
        entries.forEach((record) => {
          crits.forEach((c) => {
            const v = record['speaking' + c];
            if (v !== undefined && v !== null && v !== '') {
              sums[c] += parseFloat(v);
              counts[c]++;
            }
          });
        });
        
        const point = { x: idx + 1 };
        let hasAny = false;
        crits.forEach((c) => {
          if (counts[c] > 0) {
            point[c] = Math.round((sums[c] / counts[c]) * 2) / 2;
            hasAny = true;
          }
        });
        if (hasAny) {
          data.push(point);
        } else {
          data.push({ x: idx + 1 });
        }
      });
      return data;
    }

    function ticksFor(max) {
      if (max <= 0) return [0];
      const step = max <= 6 ? 1 : Math.ceil(max / 4);
      const ticks = [];
      for (let i = 0; i <= max; i += step) ticks.push(i);
      if (ticks[ticks.length - 1] !== max) ticks.push(max);
      return ticks;
    }

    const CATEGORY_LIST = [
      { key: 'cam', label: 'Cambridge' },
      { key: 'vol', label: 'VOL', lrOnly: true, othersBaseline: true },
      { key: 'writing', label: 'Writing', criteria: 'writing' },
      { key: 'speaking', label: 'Speaking', criteria: 'speaking' },
      { key: 'simtest', label: 'Simulation Test', lrOnly: true },
      { key: 'actual', label: 'Actual Test', lrOnly: true },
      { key: 'mock', label: 'Mock Test', lrOnly: true },
      { key: 'practicec', label: 'Practice C', lrOnly: true },
    ];

    function renderHeader() {
      /* Tiêu đề giờ chỉ còn dòng "NHẬT KÝ HỌC IELTS" tĩnh, không cần cập nhật động. */
    }

    function renderStats() {
      const grid = document.getElementById('stats-grid');
      let html = SKILLS.map((s) => {
        const curVal = s.baseline;

        return '<div class="stat-card" style="border-top-color:' + s.color + '; display:flex; flex-direction:column; justify-content:center;">'
          + '<div class="stat-label">' + s.label + '</div>'
          + '<div class="stat-value-row">'
          + '<input type="number" min="0" max="9" step="0.5" inputmode="decimal" class="goal-inline goal-inline-cur" data-goal-key="' + s.key + '" data-goal-kind="baseline" value="' + curVal.toFixed(1) + '" title="Band hiện tại của ' + s.label + ' (bấm để sửa)" aria-label="Band hiện tại ' + s.label + '" />'
          + '<span class="stat-target">/</span>'
          + '<input type="number" min="0" max="9" step="0.5" inputmode="decimal" class="goal-inline goal-inline-tgt" data-goal-key="' + s.key + '" data-goal-kind="target" value="' + s.target.toFixed(1) + '" title="Band mục tiêu của ' + s.label + ' (bấm để sửa)" aria-label="Band mục tiêu ' + s.label + '" />'
          + '</div>'
          + '</div>';
      }).join('');
      html += '<div class="stat-card" style="border-top-color:var(--accent-bright); display:flex; flex-direction:column; justify-content:center;">'
        + '<div class="stat-label">Overall</div>'
        + '<div class="stat-value-row"><span class="stat-value">' + overallBaseline().toFixed(1) + '</span>'
        + '<span class="stat-target">/ ' + overallTarget().toFixed(1) + '</span></div>'
        + '</div>';
      grid.innerHTML = html;
    }

    /* Sửa trực tiếp band hiện tại / mục tiêu ngay trên thẻ "Tiến độ hiện tại" */
    document.addEventListener('change', (ev) => {
      const inp = ev.target.closest ? ev.target.closest('.goal-inline') : null;
      if (!inp) return;
      const skill = SKILLS.find((s) => s.key === inp.dataset.goalKey);
      const kind = inp.dataset.goalKind;
      if (!skill || (kind !== 'baseline' && kind !== 'target')) return;
      let v = parseFloat(String(inp.value).replace(',', '.'));
      if (isNaN(v)) v = skill[kind];
      skill[kind] = Math.max(0, Math.min(9, Math.round(v * 2) / 2));
      saveSkillGoals();
      renderAll();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('goal-inline')) ev.target.blur();
    });
    document.addEventListener('focusin', (ev) => {
      if (ev.target.classList && ev.target.classList.contains('goal-inline')) ev.target.select();
    });

    function aggregateSkillAverages(kind) {
      const sums = {}, counts = {};
      SKILLS.forEach((s) => { sums[s.key] = 0; counts[s.key] = 0; });

      if (kind === 'week') {
        for (let d = 1; d <= 28; d++) {
          const e = entries[d];
          if (!e) continue;
          SKILLS.forEach((s) => {
            const v = e[s.key];
            if (v !== undefined && v !== null && v !== '') {
              sums[s.key] += parseFloat(v);
              counts[s.key] += 1;
            }
          });
        }
      } else {
        const KIND_MAP = { cam: { store: cams, max: completionMax.cam }, vol: { store: vols, max: volMax() }, actual: { store: actuals, max: completionMax.actual }, mock: { store: mocks, max: completionMax.mock }, practicec: { store: practicecs, max: completionMax.practicec }, simtest: { store: simtests, max: completionMax.simtest } };
        const store = KIND_MAP[kind].store;
        const max = KIND_MAP[kind].max;
        for (let n = 1; n <= max; n++) {
          const unit = store[n];
          if (!unit) continue;
          const unitTests = kind === 'vol' ? getVolFormatTests(n, 'paper').concat(getVolFormatTests(n, 'online')) : unit.tests;
          unitTests.forEach((test) => {
            SKILLS.forEach((s) => {
              const v = test[s.key];
              if (v !== undefined && v !== null && v !== '') {
                sums[s.key] += parseFloat(v);
                counts[s.key] += 1;
              }
            });
          });
        }
      }

      const avgs = {};
      SKILLS.forEach((s) => { avgs[s.key] = counts[s.key] > 0 ? Math.round((sums[s.key] / counts[s.key]) * 2) / 2 : null; });
      return avgs;
    }

    /* Baseline từ mục Others: tổng số câu đúng / tổng số câu của các bài Listening, Reading đã nhập đủ cả 2 ô */
    function othersBaselineStats(key) {
      const arr = Array.isArray(othersData[key]) ? othersData[key] : [];
      let c = 0, t = 0, n = 0;
      arr.forEach((r) => {
        if (!r) return;
        const cv = parseFloat(r.correct), tv = parseFloat(r.total);
        if (isNaN(cv) || isNaN(tv) || tv <= 0) return;
        c += cv; t += tv; n += 1;
      });
      return { c: c, t: t, n: n, pct: t > 0 ? (c / t) * 100 : null };
    }

    /* Mỗi kỹ năng một thẻ riêng (xếp dọc), cùng kiểu với các thẻ khác */
    function othersBaselineCardsHtml() {
      return LR_SKILLS.map((s) => {
        const st = othersBaselineStats(s.key);
        return '<div class="card" style="padding:14px;">'
          + '<div class="stat-label" style="margin-bottom:6px;">Others</div>'
          + '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 0;">'
          + '<span style="font-size:12px; font-weight:600; color:' + s.color + '; flex-shrink:0;">' + s.label + '</span>'
          + '<div style="text-align:right; flex:1 1 auto; min-width:0;">'
          + '<div class="stat-value-row" style="margin-top:0; justify-content:flex-end;"><span class="stat-value">' + (st.pct !== null ? Math.round(st.pct) + '%' : '—') + '</span></div>'
          + '<div style="font-size:11px; margin-top:2px; color:var(--ink-muted);">' + (st.n > 0 ? st.n + ' bài' : 'Chưa có bài') + '</div>'
          + '</div>'
          + '</div>'
          + '</div>';
      }).join('');
    }

    function renderCategoryAverages() {
      const html = CATEGORY_LIST.map((cat) => {
        let rows;
        if (cat.criteria) {
          const meta = cat.criteria === 'writing' ? writingCritMeta() : speakingCritMeta();
          const avgs = cat.criteria === 'writing' ? writingCriteriaAverages() : speakingCriteriaAverages();
          const parentSkill = cat.criteria === 'writing' ? SKILLS[2] : SKILLS[3];
          rows = meta.map((cr) => {
            const avgVal = avgs[cr.key];
            let deltaHtml = '';
            if (avgVal !== null) {
              const delta = Math.round((avgVal - cr.baseline) * 10) / 10;
              if (delta !== 0) {
                const deltaColor = delta > 0 ? 'var(--success)' : 'var(--danger)';
                const arrow = delta > 0 ? '▲' : '▼';
                const deltaText = (delta > 0 ? '+' : '') + delta.toFixed(1) + ' so với baseline';
                deltaHtml = '<div style="font-size:11px; margin-top:2px; color:' + deltaColor + '">' + arrow + ' ' + deltaText + '</div>';
              }
            }
            return '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 0; border-bottom:1px solid var(--border);">'
              + '<span style="font-size:12px; font-weight:600; color:' + cr.color + '; flex-shrink:0;">' + cr.label + '</span>'
              + '<div style="text-align:right; flex:1 1 auto; min-width:0;">'
              + '<div class="stat-value-row" style="margin-top:0; justify-content:flex-end;"><span class="stat-value">' + (avgVal !== null ? avgVal.toFixed(1) : '—') + '</span><span class="stat-target">/ ' + cr.target.toFixed(1) + '</span></div>'
              + deltaHtml
              + '</div>'
              + '</div>';
          }).join('');

          const overallVal = criteriaOverallAverage(avgs, SUB_CRITERIA[cat.criteria]);
          let overallDeltaHtml = '';
          if (overallVal !== null) {
            const delta = Math.round((overallVal - parentSkill.baseline) * 10) / 10;
            if (delta !== 0) {
              const deltaColor = delta > 0 ? 'var(--success)' : 'var(--danger)';
              const arrow = delta > 0 ? '▲' : '▼';
              const deltaText = (delta > 0 ? '+' : '') + delta.toFixed(1) + ' so với baseline';
              overallDeltaHtml = '<div style="font-size:11px; margin-top:2px; color:' + deltaColor + '">' + arrow + ' ' + deltaText + '</div>';
            }
          }
          rows += '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px 0 0; margin-top:2px; border-top:2px solid var(--border);">'
            + '<span style="font-size:12px; font-weight:700; color:var(--ink); flex-shrink:0;">Overall</span>'
            + '<div style="text-align:right; flex:1 1 auto; min-width:0;">'
            + '<div class="stat-value-row" style="margin-top:0; justify-content:flex-end;"><span class="stat-value">' + (overallVal !== null ? overallVal.toFixed(1) : '—') + '</span><span class="stat-target">/ ' + parentSkill.target.toFixed(1) + '</span></div>'
            + overallDeltaHtml
            + '</div>'
            + '</div>';
        } else {
          const avgs = aggregateSkillAverages(cat.key);
          const skillSet = cat.lrOnly ? LR_SKILLS : SKILLS;
          rows = skillSet.map((s) => {
            const avgVal = avgs[s.key];
            let deltaHtml = '';
            if (avgVal !== null) {
              const delta = Math.round((avgVal - s.baseline) * 10) / 10;
              if (delta !== 0) {
                const deltaColor = delta > 0 ? 'var(--success)' : 'var(--danger)';
                const arrow = delta > 0 ? '▲' : '▼';
                const deltaText = (delta > 0 ? '+' : '') + delta.toFixed(1) + ' so với baseline';
                deltaHtml = '<div style="font-size:11px; margin-top:2px; color:' + deltaColor + '">' + arrow + ' ' + deltaText + '</div>';
              }
            }
            return '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 0; border-bottom:1px solid var(--border);">'
              + '<span style="font-size:12px; font-weight:600; color:' + s.color + '; flex-shrink:0;">' + s.label + '</span>'
              + '<div style="text-align:right; flex:1 1 auto; min-width:0;">'
              + '<div class="stat-value-row" style="margin-top:0; justify-content:flex-end;"><span class="stat-value">' + (avgVal !== null ? avgVal.toFixed(1) : '—') + '</span><span class="stat-target">/ ' + s.target.toFixed(1) + '</span></div>'
              + deltaHtml
              + '</div>'
              + '</div>';
          }).join('');
        }
        const cardHtml = '<div class="card" style="padding:14px;">'
          + '<div class="stat-label" style="margin-bottom:6px;">' + cat.label + '</div>'
          + rows
          + '</div>';
        if (cat.othersBaseline) {
          /* 3 thẻ riêng, xếp dọc, chiếm 1 cột của lưới */
          return '<div style="display:flex; flex-direction:column; gap:12px; min-width:0;">' + cardHtml + othersBaselineCardsHtml() + '</div>';
        }
        return cardHtml;
      }).join('');

      document.getElementById('category-averages').innerHTML = html;
    }

    function buildMiniChartSVG(data, xMax, xTicks, seriesMeta) {
      const series = seriesMeta || SKILLS;
      const W = 260, H = 190;
      const marginLeft = 26, marginRight = 8, marginTop = 8, marginBottom = 18;
      const plotW = W - marginLeft - marginRight;
      const plotH = H - marginTop - marginBottom;
      const xScale = (x) => marginLeft + (x / xMax) * plotW;
      const yScale = (val) => marginTop + (1 - (val - 4) / 5) * plotH;

      let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="190" style="display:block;">';

      for (let v = 4; v <= 9; v++) {
        const y = yScale(v);
        svg += '<line x1="' + marginLeft + '" y1="' + y + '" x2="' + (W - marginRight) + '" y2="' + y + '" stroke="#E5EAF3" stroke-width="1" />';
        svg += '<text x="' + (marginLeft - 6) + '" y="' + (y + 3) + '" text-anchor="end" font-size="8" fill="#6B7690" font-family="Inter, sans-serif">' + v + '</text>';
      }
      xTicks.forEach((xt) => {
        const x = xScale(xt);
        svg += '<text x="' + x + '" y="' + (H - 4) + '" text-anchor="middle" font-size="8" fill="#6B7690" font-family="Inter, sans-serif">' + xt + '</text>';
      });
      svg += '<line x1="' + marginLeft + '" y1="' + marginTop + '" x2="' + marginLeft + '" y2="' + (H - marginBottom) + '" stroke="#C9D2E3" />';
      svg += '<line x1="' + marginLeft + '" y1="' + (H - marginBottom) + '" x2="' + (W - marginRight) + '" y2="' + (H - marginBottom) + '" stroke="#C9D2E3" />';

      series.forEach((s) => {
        if (s.target === undefined || s.target === null) return;
        const y = yScale(s.target);
        svg += '<line x1="' + marginLeft + '" y1="' + y + '" x2="' + (W - marginRight) + '" y2="' + y + '" stroke="' + s.color + '" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.5" />';
      });

      series.forEach((s, i) => {
        const filtered = data.filter((d) => d[s.key] !== undefined);
        if (filtered.length > 1) {
          const pointsAttr = filtered.map((d) => xScale(d.x) + ',' + yScale(d[s.key])).join(' ');
          svg += '<polyline points="' + pointsAttr + '" fill="none" stroke="' + s.color + '" stroke-width="1.6" />';
        }
        const r = 4.5 - i * 0.7;
        filtered.forEach((d) => {
          const cx = xScale(d.x), cy = yScale(d[s.key]);
          const label = s.label + ' · ' + (d.x === 0 ? 'Baseline' : '#' + d.x) + ' · ' + d[s.key].toFixed(1);
          svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + s.color + '" stroke="#FFFFFF" stroke-width="1"><title>' + label + '</title></circle>';
        });
      });

      svg += '</svg>';
      return svg;
    }

    function miniLegendHtml(seriesMeta) {
      return '<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px; justify-content:center;">'
        + seriesMeta.map((m) =>
          '<span style="display:inline-flex; align-items:center; gap:3px; font-size:10px; color:var(--ink-muted);">'
          + '<span style="width:7px; height:7px; border-radius:50%; background:' + m.color + '; display:inline-block;"></span>' + m.label
          + '</span>'
        ).join('')
        + '</div>';
    }

    function renderLegend() {
      const skillItems = SKILLS.map((s, i) =>
        '<span class="legend-item" style="grid-row:1; grid-column:' + (i + 1) + ';"><span class="legend-dot" style="background:' + s.color + '"></span>' + s.label + '</span>'
      ).join('');
      document.getElementById('legend-grid').innerHTML = skillItems;
    }

    const CATEGORY_TABS = ['cam', 'vol', 'youpass', 'simtest', 'actual', 'mock', 'practicec', 'others'];
    const ALL_MAIN_TABS = [
      { id: 'cam', label: 'Cambridge' },
      { id: 'vol', label: 'VOL' },
      { id: 'youpass', label: 'YouPass Collect' },
      { id: 'simtest', label: 'Simulation Test' },
      { id: 'actual', label: 'Actual Test' },
      { id: 'mock', label: 'Mock Test' },
      { id: 'practicec', label: 'Practice C' },
      { id: 'others', label: 'Others' },
    ];
    function publishIeltsCategories() {
      const categories = ALL_MAIN_TABS
        .filter((tab) => tab.id !== 'others' && hiddenTabs.indexOf(tab.id) === -1)
        .map((tab) => ({ id: tab.id, name: tab.label }));
      if (window.__ielts) {
        window.__ielts.ieltsCategories = categories;
        window.dispatchEvent(new CustomEvent('ielts-categories-changed', { detail: categories }));
      }
    }
    const HIDDEN_TABS_STORAGE_KEY = 'ielts-tracker-hidden-tabs';
    let hiddenTabs = [];
    try { hiddenTabs = JSON.parse(localStorage.getItem(HIDDEN_TABS_STORAGE_KEY) || '[]'); } catch (e) { hiddenTabs = []; }
    function saveHiddenTabs() {
      try { localStorage.setItem(HIDDEN_TABS_STORAGE_KEY, JSON.stringify(hiddenTabs)); } catch (e) { console.error(e); }
    }
    let restoreListOpen = false;

    function renderMainTabs() {
      const visibleTabs = ALL_MAIN_TABS.filter((tab) => hiddenTabs.indexOf(tab.id) === -1);
      publishIeltsCategories();
      if (visibleTabs.length && visibleTabs.map((tb) => tb.id).indexOf(String(mainTab)) === -1) {
        const fallback = visibleTabs[0].id;
        mainTab = CATEGORY_TABS.indexOf(fallback) !== -1 ? fallback : parseInt(fallback, 10);
      }
      const tabButtonHtml = (tb) => {
        const isActive = String(mainTab) === tb.id;
        return '<div class="week-tab-wrap">'
          + '<button type="button" class="week-tab' + (isActive ? ' active' : '') + '" data-action="select-tab" data-tab="' + tb.id + '">' + escapeHtml(tb.label) + '</button>'
          + '</div>';
      };
      const categoryVisible = visibleTabs.filter((tb) => CATEGORY_TABS.indexOf(tb.id) !== -1);

      let categoryHtml = categoryVisible.map(tabButtonHtml).join('');
      document.getElementById('main-tabs').innerHTML = categoryHtml;
      const mainTabsEl = document.getElementById('main-tabs');
      const activeTabEl = mainTabsEl.querySelector('.week-tab.active');
      if (activeTabEl && mainTabsEl.scrollWidth > mainTabsEl.clientWidth) {
        mainTabsEl.scrollLeft = activeTabEl.offsetLeft - (mainTabsEl.clientWidth - activeTabEl.offsetWidth) / 2;
      }

      const camContent = document.getElementById('cam-content');
      const volContent = document.getElementById('vol-content');
      const writingContent = document.getElementById('writing-content');
      const speakingContent = document.getElementById('speaking-content');
      const actualContent = document.getElementById('actual-content');
      const mockContent = document.getElementById('mock-content');
      const practiceCContent = document.getElementById('practicec-content');
      const simTestContent = document.getElementById('simtest-content');
      const youpassContent = document.getElementById('youpass-content');
      const othersContent = document.getElementById('others-content');
      const weekContent = document.getElementById('week-content');
      const captionWrap = document.getElementById('week-caption-wrap');
      const isCategoryTab = CATEGORY_TABS.indexOf(mainTab) !== -1;

      camContent.style.display = mainTab === 'cam' ? '' : 'none';
      volContent.style.display = mainTab === 'vol' ? '' : 'none';
      actualContent.style.display = mainTab === 'actual' ? '' : 'none';
      mockContent.style.display = mainTab === 'mock' ? '' : 'none';
      practiceCContent.style.display = mainTab === 'practicec' ? '' : 'none';
      simTestContent.style.display = mainTab === 'simtest' ? '' : 'none';
      youpassContent.style.display = mainTab === 'youpass' ? '' : 'none';
      othersContent.style.display = mainTab === 'others' ? '' : 'none';
      updateOthersVisibility();
      if (weekContent) weekContent.style.display = !isCategoryTab ? '' : 'none';

      if (!captionWrap) {
        /* không còn mục Tuần */
      } else if (isCategoryTab) {
        captionWrap.innerHTML = '';
      } else {
        activeWeek = mainTab;
        captionWrap.innerHTML = '<p class="week-caption" data-action="edit-week-caption" data-week="' + activeWeek + '">' + escapeHtml(weekLabelFor(activeWeek)) + '</p>';
      }
    }

    function renderWeekSummary() {
      const days = PLAN.filter((d) => d.week === activeWeek);
      const doneCount = days.filter((d) => entries[d.day] && entries[d.day].completed).length;
      const cells = days.map((d) => {
        const done = !!(entries[d.day] && entries[d.day].completed);
        return '<div class="summary-cell">'
          + '<div class="summary-badge' + (done ? ' done' : '') + '" data-action="scroll-to-test" data-target="day-content-' + d.day + '" style="cursor:pointer;">' + (done ? '✓' : d.day) + '</div>'
          + '<div class="summary-test-dot" style="background:' + (d.isTest ? 'var(--accent)' : 'transparent') + '"></div>'
          + '</div>';
      }).join('');
      document.getElementById('week-summary').innerHTML =
        '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành tuần ' + activeWeek + '</span>'
        + '<span class="week-summary-count">' + doneCount + '/' + days.length + '</span></div>'
        + '<div class="week-summary-grid">' + cells + '</div>';
    }

    function renderDayList() {
      const days = PLAN.filter((d) => d.week === activeWeek);
      const html = days.map((d, idx) => {
        const e = entries[d.day] || {};
        const done = !!e.completed;
        const isLast = idx === days.length - 1;
        const descContent = e.desc !== undefined ? e.desc : d.desc;
        const titleContent = e.title !== undefined ? e.title : d.title;
        const bandFields = SKILLS.map((s) => bandFieldHtml(s, e, 'data-day="' + d.day + '"', '')).join('');
        return '<div class="day-row">'
          + (!isLast ? '<div class="day-line"></div>' : '')
          + '<div class="day-badge' + (done ? ' done' : '') + '">' + (done ? '✓' : d.day) + '</div>'
          + '<div class="day-card" id="day-content-' + d.day + '">'
          + '<div class="day-title-row">'
          + '<div class="day-title-wrap" data-day="' + d.day + '">'
          + '<span class="day-title day-title-clickable" data-action="edit-day-title" data-day="' + d.day + '">' + escapeHtml(titleContent) + '</span>'
          + '</div>'
          + (d.isTest ? '<span class="test-badge">TEST</span>' : '') + '</div>'
          + '<div class="day-desc-wrap" data-day="' + d.day + '">'
          + '<div class="day-desc" data-action="edit-day-desc" data-day="' + d.day + '">' + descContent + '</div>'
          + '</div>'
          + '<label class="done-toggle"><input type="checkbox" ' + (done ? 'checked' : '') + ' data-day="' + d.day + '" data-kind="toggle" /> Đã học xong</label>'
          + '<div class="band-grid">' + bandFields + '</div>'
          + noteFieldHtml(e.note || '', 'note', 'data-day="' + d.day + '"', 'Ghi chú cho ngày này…', true)
          + '</div></div>';
      }).join('');
      document.getElementById('day-list').innerHTML = html;
    }

    function dayDescEditorHtml(day, content) {
      return '<div class="day-desc-editable" contenteditable="true" data-day="' + day + '">' + content + '</div>'
        + '<div class="day-desc-save-row"><button type="button" class="day-desc-save-btn" data-action="save-day-desc" data-day="' + day + '">Lưu</button></div>';
    }

    function dayTitleEditorHtml(day, content) {
      return '<div class="day-title-editable" contenteditable="true" data-day="' + day + '">' + escapeHtml(content) + '</div>'
        + '<div class="day-desc-save-row"><button type="button" class="day-desc-save-btn" data-action="save-day-title" data-day="' + day + '">Lưu</button></div>';
    }

    function normalizeDayDescHtml(html) {
      let out = html;
      out = out.replace(/<(div|p)>\s*<br\s*\/?>\s*<\/(div|p)>/gi, '<br>');
      out = out.replace(/<(div|p)>/gi, '<br>');
      out = out.replace(/<\/(div|p)>/gi, '');
      out = out.replace(/^(<br\s*\/?>\s*)+/i, '');
      out = out.replace(/(<br\s*\/?>\s*){3,}/gi, '<br><br>');
      return out.trim();
    }

    function renderCharts() {
      const writingMax = Math.max(writingChartData().length - 1, 1);
      const speakingMax = Math.max(speakingChartData().length - 1, 1);
      const CHART_CONFIG = [
        { key: 'cam', label: 'Cambridge', data: camChartData(), xMax: 21, xTicks: [0, 7, 14, 21] },
        { key: 'vol', label: 'VOL', data: volChartData(), xMax: 9, xTicks: [0, 3, 6, 9] },
        { key: 'writing', label: 'Writing', data: writingChartData(), xMax: writingMax, xTicks: ticksFor(writingMax), seriesMeta: writingCritMeta(), showLegend: true },
        { key: 'speaking', label: 'Speaking', data: speakingChartData(), xMax: speakingMax, xTicks: ticksFor(speakingMax), seriesMeta: speakingCritMeta(), showLegend: true },
        { key: 'simtest', label: 'Simulation Test', data: simtestChartData(), xMax: 3, xTicks: [0, 1, 2, 3], seriesMeta: LR_SKILLS },
        { key: 'actual', label: 'Actual Test', data: actualChartData(), xMax: 6, xTicks: [0, 2, 4, 6], seriesMeta: LR_SKILLS },
        { key: 'mock', label: 'Mock Test', data: mockChartData(), xMax: 20, xTicks: [0, 5, 10, 15, 20], seriesMeta: LR_SKILLS },
        { key: 'practicec', label: 'Practice C', data: practicecChartData(), xMax: 3, xTicks: [0, 1, 2, 3], seriesMeta: LR_SKILLS },
      ];
      document.getElementById('charts-row').innerHTML = CHART_CONFIG.map((c) =>
        '<div class="charts-grid-item">'
        + '<div style="font-size:12px; font-weight:600; margin-bottom:4px; color:var(--ink);">' + c.label + '</div>'
        + '<div id="chart-' + c.key + '">' + buildMiniChartSVG(c.data, c.xMax, c.xTicks, c.seriesMeta) + '</div>'
        + (c.showLegend ? miniLegendHtml(c.seriesMeta) : '')
        + '</div>'
      ).join('');
    }

    /* Chỉ tính bài đã có điểm (ô trống, hoặc chỉ có ngày/ghi chú/tiêu đề thì không tính) */
    const hasScore = (v) => v !== undefined && v !== null && String(v).trim() !== '';

    function renderTopStatsBoard() {
      /* TEST: chỉ lấy từ Cambridge (bài có từ 2 kỹ năng trở lên) */
      let testCount = 0;
      Object.values(cams).forEach((c) => {
        if (c && c.tests) c.tests.forEach((t) => { if (countFilledSkills(t) >= 2) testCount++; });
      });

      /* LISTENING / READING: đếm các ô điểm đã điền, theo các mục từ VOL đến Others */
      const lrCounts = { listening: 0, reading: 0 };
      const countTests = (tests) => {
        if (!Array.isArray(tests)) return;
        tests.forEach((t) => {
          if (!t) return;
          if (hasScore(t.listening)) lrCounts.listening++;
          if (hasScore(t.reading)) lrCounts.reading++;
        });
      };
      Object.values(vols).forEach((v) => {
        if (v && v.formats) {
          if (v.formats.paper) countTests(v.formats.paper.tests);
          if (v.formats.online) countTests(v.formats.online.tests);
        }
      });
      ['listening', 'reading'].forEach((sk) => {
        Object.values(youpass[sk] || {}).forEach((u) => {
          if (u && Array.isArray(u.tests)) u.tests.forEach((t) => { if (t && hasScore(t[sk])) lrCounts[sk]++; });
        });
      });
      [simtests, actuals, mocks, practicecs].forEach((store) => {
        Object.values(store).forEach((u) => { if (u) countTests(u.tests); });
      });
      ['listening', 'reading'].forEach((sk) => {
        const arr = othersData[sk];
        if (Array.isArray(arr)) lrCounts[sk] += arr.filter((r) => r && hasScore(r.correct) && hasScore(r.total)).length;
      });

      let writingCount = 0;
      Object.values(writings).forEach(arr => {
        if (Array.isArray(arr)) {
          writingCount += arr.filter(r => r && hasScore(r.writing)).length;
        }
      });

      let speakingCount = 0;
      Object.values(speakings).forEach(arr => {
        if (Array.isArray(arr)) {
          speakingCount += arr.filter(r => r && hasScore(r.speaking)).length;
        }
      });

      const listeningCount = lrCounts.listening;
      const readingCount = lrCounts.reading;
      const lisColor = (SKILLS.find(s => s.key === 'listening') || {}).color || '#0E9488';
      const readColor = (SKILLS.find(s => s.key === 'reading') || {}).color || '#C08A12';
      const extraCard = (label, color, count) => `
          <div class="stat-card" style="display: flex; flex-direction: column; align-items: center; padding: 16px; background: white; border-radius: 8px; border: 1px solid var(--border);">
            <div style="color: var(--ink-muted); font-weight: 700; font-size: 13px; letter-spacing: 1px; margin-bottom: 12px;">${label}</div>
            <div class="top-stat-circle" style="width: 64px; height: 64px; border-radius: 50%; border: 4px solid ${color}; display: flex; align-items: center; justify-content: center; color: ${color}; font-weight: bold; font-size: 24px;">
              ${count}
            </div>
          </div>
`;

      const boardHtml = `
      <div class="stats-board-wrapper" style="margin-bottom: 24px;">
        <div class="stats-grid top-stats-grid">
          
          <div class="stat-card" style="display: flex; flex-direction: column; align-items: center; padding: 16px; background: white; border-radius: 8px; border: 1px solid var(--border);">
            <div style="color: var(--ink-muted); font-weight: 700; font-size: 13px; letter-spacing: 1px; margin-bottom: 12px;">TEST</div>
            <div style="width: 64px; height: 64px; border-radius: 50%; border: 4px solid var(--accent); display: flex; align-items: center; justify-content: center; color: var(--accent); font-weight: bold; font-size: 24px;">
              ${testCount}
            </div>
          </div>

          ${extraCard('LISTENING', lisColor, listeningCount)}
          ${extraCard('READING', readColor, readingCount)}

          <div class="stat-card" style="display: flex; flex-direction: column; align-items: center; padding: 16px; background: white; border-radius: 8px; border: 1px solid var(--border);">
            <div style="color: var(--ink-muted); font-weight: 700; font-size: 13px; letter-spacing: 1px; margin-bottom: 12px;">WRITING</div>
            <div style="width: 64px; height: 64px; border-radius: 50%; border: 4px solid #C13F68; display: flex; align-items: center; justify-content: center; color: #C13F68; font-weight: bold; font-size: 24px;">
              ${writingCount}
            </div>
          </div>

          <div class="stat-card" style="display: flex; flex-direction: column; align-items: center; padding: 16px; background: white; border-radius: 8px; border: 1px solid var(--border);">
            <div style="color: var(--ink-muted); font-weight: 700; font-size: 13px; letter-spacing: 1px; margin-bottom: 12px;">SPEAKING</div>
            <div style="width: 64px; height: 64px; border-radius: 50%; border: 4px solid #6B54CC; display: flex; align-items: center; justify-content: center; color: #6B54CC; font-weight: bold; font-size: 24px;">
              ${speakingCount}
            </div>
          </div>

        </div>
      </div>
      `;

      const container = document.getElementById('top-stats-board');
      if (container) {
        container.innerHTML = boardHtml;
      }
    }

    function renderAll() {
      renderHeader();
      renderStats();
      renderTopStatsBoard();
      renderCategoryAverages();
      renderCharts();
      renderLegend();
      renderCamSection();
      renderVolSection();
      renderWritingSection();
      renderSpeakingSection();
      renderOthersSection();
      renderActualSection();
      renderMockSection();
      renderPracticeCSection();
      renderSimTestSection();
      renderYouPassSection();
      renderMainTabs();
      renderWeekSummary();
      renderDayList();
    }

    /* Bảng đếm đầu trang tự cập nhật sau mỗi lần nhập hoặc bấm */
    ['input', 'click'].forEach((evName) => {
      document.addEventListener(evName, () => {
        setTimeout(() => { try { renderTopStatsBoard(); } catch (e) { /* chưa sẵn sàng */ } }, 0);
      });
    });

    document.addEventListener('input', (ev) => {
      const t = ev.target;
      if (!t.dataset) return;
      if (t.dataset.kind === 'band') {
        const day = t.dataset.day, field = t.dataset.field;
        entries[day] = entries[day] || {};
        entries[day][field] = t.value;
        save();
        renderStats();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.kind === 'sub') {
        const day = t.dataset.day, field = t.dataset.field, sub = t.dataset.sub;
        entries[day] = entries[day] || {};
        entries[day][field + sub] = t.value;
        const band = computeSubBand(entries[day], field);
        entries[day][field] = band !== null ? String(band) : '';
        save();
        renderStats();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'note') {
        const day = t.dataset.day;
        entries[day] = entries[day] || {};
        entries[day].note = t.innerHTML;
        save();
      } else if (t.dataset.kind === 'vol-band') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format, ti = parseInt(t.dataset.test, 10), field = t.dataset.field;
        const tests = getVolFormatTests(v, format);
        tests[ti] = tests[ti] || {};
        tests[ti][field] = t.value;
        saveVols();
        renderVolSummary();
        renderVolTestSummary();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.kind === 'vol-sub') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format, ti = parseInt(t.dataset.test, 10), field = t.dataset.field, sub = t.dataset.sub;
        const tests = getVolFormatTests(v, format);
        tests[ti] = tests[ti] || {};
        tests[ti][field + sub] = t.value;
        const band = computeSubBand(tests[ti], field);
        tests[ti][field] = band !== null ? String(band) : '';
        saveVols();
        renderVolSummary();
        renderVolTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'vol-note') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format, ti = parseInt(t.dataset.test, 10);
        const tests = getVolFormatTests(v, format);
        tests[ti] = tests[ti] || {};
        tests[ti].note = t.innerHTML;
        saveVols();
      } else if (t.dataset.kind === 'vol-date') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format, ti = parseInt(t.dataset.test, 10);
        const tests = getVolFormatTests(v, format);
        tests[ti] = tests[ti] || {};
        tests[ti].date = isoToDdmmyyyy(t.value);
        saveVols();
        renderVolTests();
      } else if (t.dataset.kind === 'vol-date-text') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format, ti = parseInt(t.dataset.test, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const tests = getVolFormatTests(v, format);
        tests[ti] = tests[ti] || {};
        tests[ti].date = formatted;
        saveVols();
      } else if (t.dataset.kind === 'cam-band') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field;
        const cam = getCam(c);
        cam.tests[ti] = cam.tests[ti] || {};
        cam.tests[ti][field] = t.value;
        saveCams();
        renderCamSummary();
        renderCamTestSummary();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.kind === 'cam-sub') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field, sub = t.dataset.sub;
        const cam = getCam(c);
        cam.tests[ti] = cam.tests[ti] || {};
        cam.tests[ti][field + sub] = t.value;
        const band = computeSubBand(cam.tests[ti], field);
        cam.tests[ti][field] = band !== null ? String(band) : '';
        saveCams();
        renderCamSummary();
        renderCamTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'cam-note') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10);
        const cam = getCam(c);
        cam.tests[ti] = cam.tests[ti] || {};
        cam.tests[ti].note = t.innerHTML;
        saveCams();
      } else if (t.dataset.kind === 'cam-date') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10);
        const cam = getCam(c);
        cam.tests[ti] = cam.tests[ti] || {};
        cam.tests[ti].date = isoToDdmmyyyy(t.value);
        saveCams();
        renderCamTests();
      } else if (t.dataset.kind === 'cam-date-text') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const cam = getCam(c);
        cam.tests[ti] = cam.tests[ti] || {};
        cam.tests[ti].date = formatted;
        saveCams();
      } else if (t.dataset.kind === 'raw') {
        const day = t.dataset.day, skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        entries[day] = entries[day] || {};
        entries[day][skill + 'Raw'] = t.value;
        entries[day][skill] = band !== null ? String(band) : '';
        save();
        renderStats();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'vol-raw') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format, ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const tests = getVolFormatTests(v, format);
        tests[ti] = tests[ti] || {};
        tests[ti][skill + 'Raw'] = t.value;
        tests[ti][skill] = band !== null ? String(band) : '';
        saveVols();
        renderVolSummary();
        renderVolTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'cam-raw') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const cam = getCam(c);
        cam.tests[ti] = cam.tests[ti] || {};
        cam.tests[ti][skill + 'Raw'] = t.value;
        cam.tests[ti][skill] = band !== null ? String(band) : '';
        saveCams();
        renderCamSummary();
        renderCamTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'actual-band') {
        const c = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field;
        const actual = getActual(c);
        actual.tests[ti] = actual.tests[ti] || {};
        actual.tests[ti][field] = t.value;
        saveActuals();
        renderActualSummary();
        renderActualTestSummary();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.kind === 'actual-sub') {
        const c = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field, sub = t.dataset.sub;
        const actual = getActual(c);
        actual.tests[ti] = actual.tests[ti] || {};
        actual.tests[ti][field + sub] = t.value;
        const band = computeSubBand(actual.tests[ti], field);
        actual.tests[ti][field] = band !== null ? String(band) : '';
        saveActuals();
        renderActualSummary();
        renderActualTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'actual-note') {
        const c = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10);
        const actual = getActual(c);
        actual.tests[ti] = actual.tests[ti] || {};
        actual.tests[ti].note = t.innerHTML;
        saveActuals();
      } else if (t.dataset.kind === 'actual-date') {
        const c = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10);
        const actual = getActual(c);
        actual.tests[ti] = actual.tests[ti] || {};
        actual.tests[ti].date = isoToDdmmyyyy(t.value);
        saveActuals();
        renderActualTests();
      } else if (t.dataset.kind === 'actual-date-text') {
        const c = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const actual = getActual(c);
        actual.tests[ti] = actual.tests[ti] || {};
        actual.tests[ti].date = formatted;
        saveActuals();
      } else if (t.dataset.kind === 'actual-raw') {
        const c = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const actual = getActual(c);
        actual.tests[ti] = actual.tests[ti] || {};
        actual.tests[ti][skill + 'Raw'] = t.value;
        actual.tests[ti][skill] = band !== null ? String(band) : '';
        saveActuals();
        renderActualSummary();
        renderActualTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'mock-band') {
        const c = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field;
        const mock = getMock(c);
        mock.tests[ti] = mock.tests[ti] || {};
        mock.tests[ti][field] = t.value;
        saveMocks();
        renderMockSummary();
        renderMockTestSummary();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.kind === 'mock-sub') {
        const c = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field, sub = t.dataset.sub;
        const mock = getMock(c);
        mock.tests[ti] = mock.tests[ti] || {};
        mock.tests[ti][field + sub] = t.value;
        const band = computeSubBand(mock.tests[ti], field);
        mock.tests[ti][field] = band !== null ? String(band) : '';
        saveMocks();
        renderMockSummary();
        renderMockTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'mock-note') {
        const c = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10);
        const mock = getMock(c);
        mock.tests[ti] = mock.tests[ti] || {};
        mock.tests[ti].note = t.innerHTML;
        saveMocks();
      } else if (t.dataset.kind === 'mock-date') {
        const c = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10);
        const mock = getMock(c);
        mock.tests[ti] = mock.tests[ti] || {};
        mock.tests[ti].date = isoToDdmmyyyy(t.value);
        saveMocks();
        renderMockTests();
      } else if (t.dataset.kind === 'mock-date-text') {
        const c = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const mock = getMock(c);
        mock.tests[ti] = mock.tests[ti] || {};
        mock.tests[ti].date = formatted;
        saveMocks();
      } else if (t.dataset.kind === 'mock-raw') {
        const c = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const mock = getMock(c);
        mock.tests[ti] = mock.tests[ti] || {};
        mock.tests[ti][skill + 'Raw'] = t.value;
        mock.tests[ti][skill] = band !== null ? String(band) : '';
        saveMocks();
        renderMockSummary();
        renderMockTestSummary();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'practicec-band') {
        const c = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field;
        const pc = getPracticeC(c);
        pc.tests[ti] = pc.tests[ti] || {};
        pc.tests[ti][field] = t.value;
        savePracticeCs();
        renderPracticeCSummary();
        renderPracticeCTestSummary();
      } else if (t.dataset.kind === 'practicec-sub') {
        const c = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field, sub = t.dataset.sub;
        const pc = getPracticeC(c);
        pc.tests[ti] = pc.tests[ti] || {};
        pc.tests[ti][field + sub] = t.value;
        const band = computeSubBand(pc.tests[ti], field);
        pc.tests[ti][field] = band !== null ? String(band) : '';
        savePracticeCs();
        renderPracticeCSummary();
        renderPracticeCTestSummary();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'practicec-note') {
        const c = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10);
        const pc = getPracticeC(c);
        pc.tests[ti] = pc.tests[ti] || {};
        pc.tests[ti].note = t.innerHTML;
        savePracticeCs();
      } else if (t.dataset.kind === 'practicec-date') {
        const c = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10);
        const pc = getPracticeC(c);
        pc.tests[ti] = pc.tests[ti] || {};
        pc.tests[ti].date = isoToDdmmyyyy(t.value);
        savePracticeCs();
        renderPracticeCTests();
      } else if (t.dataset.kind === 'practicec-date-text') {
        const c = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const pc = getPracticeC(c);
        pc.tests[ti] = pc.tests[ti] || {};
        pc.tests[ti].date = formatted;
        savePracticeCs();
      } else if (t.dataset.kind === 'practicec-raw') {
        const c = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const pc = getPracticeC(c);
        pc.tests[ti] = pc.tests[ti] || {};
        pc.tests[ti][skill + 'Raw'] = t.value;
        pc.tests[ti][skill] = band !== null ? String(band) : '';
        savePracticeCs();
        renderPracticeCSummary();
        renderPracticeCTestSummary();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'simtest-band') {
        const c = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field;
        const st = getSimTest(c);
        st.tests[ti] = st.tests[ti] || {};
        st.tests[ti][field] = t.value;
        saveSimTests();
        renderSimTestSummary();
        renderSimTestTestSummary();
      } else if (t.dataset.kind === 'simtest-sub') {
        const c = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10), field = t.dataset.field, sub = t.dataset.sub;
        const st = getSimTest(c);
        st.tests[ti] = st.tests[ti] || {};
        st.tests[ti][field + sub] = t.value;
        const band = computeSubBand(st.tests[ti], field);
        st.tests[ti][field] = band !== null ? String(band) : '';
        saveSimTests();
        renderSimTestSummary();
        renderSimTestTestSummary();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'simtest-note') {
        const c = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10);
        const st = getSimTest(c);
        st.tests[ti] = st.tests[ti] || {};
        st.tests[ti].note = t.innerHTML;
        saveSimTests();
      } else if (t.dataset.kind === 'simtest-date') {
        const c = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10);
        const st = getSimTest(c);
        st.tests[ti] = st.tests[ti] || {};
        st.tests[ti].date = isoToDdmmyyyy(t.value);
        saveSimTests();
        renderSimTestTests();
      } else if (t.dataset.kind === 'simtest-date-text') {
        const c = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const st = getSimTest(c);
        st.tests[ti] = st.tests[ti] || {};
        st.tests[ti].date = formatted;
        saveSimTests();
      } else if (t.dataset.kind === 'simtest-raw') {
        const c = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const st = getSimTest(c);
        st.tests[ti] = st.tests[ti] || {};
        st.tests[ti][skill + 'Raw'] = t.value;
        st.tests[ti][skill] = band !== null ? String(band) : '';
        saveSimTests();
        renderSimTestSummary();
        renderSimTestTestSummary();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'yp-raw') {
        const sk = t.dataset.ypskill, n = parseInt(t.dataset.ypnum, 10), ti = parseInt(t.dataset.test, 10), skill = t.dataset.field;
        const band = rawToBand(skill, t.value);
        const unit = getYpUnit(sk, n);
        unit.tests[ti] = unit.tests[ti] || {};
        unit.tests[ti][skill + 'Raw'] = t.value;
        unit.tests[ti][skill] = band !== null ? String(band) : '';
        saveYouPass();
        renderYpSummary();
        renderYpTestSummary();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'yp-note') {
        const unit = getYpUnit(t.dataset.ypskill, parseInt(t.dataset.ypnum, 10)), ti = parseInt(t.dataset.test, 10);
        unit.tests[ti] = unit.tests[ti] || {};
        unit.tests[ti].note = t.innerHTML;
        saveYouPass();
      } else if (t.dataset.kind === 'yp-date') {
        const unit = getYpUnit(t.dataset.ypskill, parseInt(t.dataset.ypnum, 10)), ti = parseInt(t.dataset.test, 10);
        unit.tests[ti] = unit.tests[ti] || {};
        unit.tests[ti].date = isoToDdmmyyyy(t.value);
        saveYouPass();
        renderYpTests();
      } else if (t.dataset.kind === 'yp-date-text') {
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const unit = getYpUnit(t.dataset.ypskill, parseInt(t.dataset.ypnum, 10)), ti = parseInt(t.dataset.test, 10);
        unit.tests[ti] = unit.tests[ti] || {};
        unit.tests[ti].date = formatted;
        saveYouPass();
      } else if (t.dataset.kind === 'others-correct' || t.dataset.kind === 'others-total') {
        const record = getOthersEntries(t.dataset.othersItem)[parseInt(t.dataset.idx, 10)];
        record[t.dataset.kind === 'others-correct' ? 'correct' : 'total'] = t.value;
        saveOthers();
        const out = t.closest('.others-score').querySelector('.others-score-out');
        if (out) out.textContent = othersScoreText(record);
      } else if (t.dataset.kind === 'others-title') {
        const record = getOthersEntries(t.dataset.othersItem)[parseInt(t.dataset.idx, 10)];
        record.title = t.textContent;
        saveOthers();
      } else if (t.dataset.kind === 'others-note') {
        const record = getOthersEntries(t.dataset.othersItem)[parseInt(t.dataset.idx, 10)];
        record.note = t.innerHTML;
        saveOthers();
      } else if (t.dataset.kind === 'others-date') {
        const record = getOthersEntries(t.dataset.othersItem)[parseInt(t.dataset.idx, 10)];
        record.date = isoToDdmmyyyy(t.value);
        saveOthers();
        renderOthersTests();
      } else if (t.dataset.kind === 'others-date-text') {
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const record = getOthersEntries(t.dataset.othersItem)[parseInt(t.dataset.idx, 10)];
        record.date = formatted;
        saveOthers();
      } else if (t.dataset.kind === 'writing-sub') {
        const taskKey = t.dataset.writingTask, idx = parseInt(t.dataset.idx, 10), field = t.dataset.field, sub = t.dataset.sub;
        const record = getWritingEntries(taskKey)[idx];
        record[field + sub] = t.value;
        const band = computeSubBand(record, field);
        record[field] = band !== null ? String(band) : '';
        saveWritings();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'writing-title') {
        const taskKey = t.dataset.writingTask, idx = parseInt(t.dataset.idx, 10);
        const record = getWritingEntries(taskKey)[idx];
        record.title = t.textContent;
        saveWritings();
      } else if (t.dataset.kind === 'writing-note') {
        const taskKey = t.dataset.writingTask, idx = parseInt(t.dataset.idx, 10);
        const record = getWritingEntries(taskKey)[idx];
        record.note = t.innerHTML;
        saveWritings();
      } else if (t.dataset.kind === 'writing-date') {
        const taskKey = t.dataset.writingTask, idx = parseInt(t.dataset.idx, 10);
        const record = getWritingEntries(taskKey)[idx];
        record.date = isoToDdmmyyyy(t.value);
        saveWritings();
        renderWritingTests();
      } else if (t.dataset.kind === 'writing-date-text') {
        const taskKey = t.dataset.writingTask, idx = parseInt(t.dataset.idx, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const record = getWritingEntries(taskKey)[idx];
        record.date = formatted;
        saveWritings();
      } else if (t.dataset.kind === 'speaking-sub') {
        const partKey = t.dataset.speakingPart, idx = parseInt(t.dataset.idx, 10), field = t.dataset.field, sub = t.dataset.sub;
        const record = getSpeakingEntries(partKey)[idx];
        record[field + sub] = t.value;
        const band = computeSubBand(record, field);
        record[field] = band !== null ? String(band) : '';
        saveSpeakings();
        renderCategoryAverages();
        renderCharts();
        const out = t.closest('.band-field').querySelector('.raw-band-out');
        if (out) out.textContent = 'Band: ' + (band !== null ? band.toFixed(1) : '—');
      } else if (t.dataset.kind === 'speaking-title') {
        const partKey = t.dataset.speakingPart, idx = parseInt(t.dataset.idx, 10);
        const record = getSpeakingEntries(partKey)[idx];
        record.title = t.textContent;
        saveSpeakings();
      } else if (t.dataset.kind === 'speaking-note') {
        const partKey = t.dataset.speakingPart, idx = parseInt(t.dataset.idx, 10);
        const record = getSpeakingEntries(partKey)[idx];
        record.note = t.innerHTML;
        saveSpeakings();
      } else if (t.dataset.kind === 'speaking-date') {
        const partKey = t.dataset.speakingPart, idx = parseInt(t.dataset.idx, 10);
        const record = getSpeakingEntries(partKey)[idx];
        record.date = isoToDdmmyyyy(t.value);
        saveSpeakings();
        renderSpeakingTests();
      } else if (t.dataset.kind === 'speaking-date-text') {
        const partKey = t.dataset.speakingPart, idx = parseInt(t.dataset.idx, 10);
        const formatted = formatDateTyping(t.value);
        if (formatted !== t.value) {
          t.value = formatted;
          t.setSelectionRange(formatted.length, formatted.length);
        }
        const record = getSpeakingEntries(partKey)[idx];
        record.date = formatted;
        saveSpeakings();
      }
    });

    document.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.dataset && t.dataset.kind === 'toggle') {
        const day = t.dataset.day;
        entries[day] = entries[day] || {};
        entries[day].completed = t.checked;
        save();
        renderAll();
      }
    });

    document.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-action]');
      if (!t) return;
      if (t.dataset.action === 'open-date-picker') {
        const wrap = t.closest('.date-wrap');
        const native = wrap ? wrap.querySelector('.date-native') : null;
        if (native) ccalOpen(t, native);
        return;
      }
      if (t.dataset.action === 'select-tab') {
        const tab = t.dataset.tab;
        mainTab = CATEGORY_TABS.indexOf(tab) !== -1 ? tab : parseInt(tab, 10);
        if (typeof mainTab === 'number') {
          activeWeek = mainTab;
          renderWeekSummary();
          renderDayList();
        }
        renderMainTabs();
      } else if (t.dataset.action === 'remove-tab') {
        const tab = t.dataset.tab;
        const visibleCount = ALL_MAIN_TABS.length - hiddenTabs.length;
        if (visibleCount <= 1) return;
        if (hiddenTabs.indexOf(tab) === -1) hiddenTabs.push(tab);
        saveHiddenTabs();
        restoreListOpen = false;
        renderMainTabs();
      } else if (t.dataset.action === 'restore-tab') {
        const tab = t.dataset.tab;
        hiddenTabs = hiddenTabs.filter((id) => id !== tab);
        saveHiddenTabs();
        restoreListOpen = false;
        renderMainTabs();
      } else if (t.dataset.action === 'toggle-restore-tabs') {
        restoreListOpen = !restoreListOpen;
        renderMainTabs();
      } else if (t.dataset.action === 'inc-completion-max') {
        const cat = t.dataset.cat;
        completionMax[cat] = (completionMax[cat] || 0) + 1;
        saveCompletionMax();
        rerenderCompletionForCat(cat);
      } else if (t.dataset.action === 'dec-completion-max') {
        const cat = t.dataset.cat;
        if (completionMax[cat] > 1) {
          completionMax[cat] -= 1;
          if (cat === 'volpaper' || cat === 'volonline') {
            const f = cat.slice(3);
            if (activeVolByFormat[f] > completionMax[cat]) activeVolByFormat[f] = completionMax[cat];
          }
          if (cat === 'cam' && activeCam > completionMax.cam) activeCam = completionMax.cam;
          if (cat === 'actual' && activeActual > completionMax.actual) activeActual = completionMax.actual;
          if (cat === 'mock' && activeMock > completionMax.mock) activeMock = completionMax.mock;
          if (cat === 'practicec' && activePracticeC > completionMax.practicec) activePracticeC = completionMax.practicec;
          if (cat === 'simtest' && activeSimTest > completionMax.simtest) activeSimTest = completionMax.simtest;
          if (cat === 'yplistening' || cat === 'ypreading') {
            const sk = cat.slice(2);
            if (activeYpNumber[sk] > completionMax[cat]) activeYpNumber[sk] = completionMax[cat];
          }
          saveCompletionMax();
        }
        rerenderCompletionForCat(cat);
      } else if (t.dataset.action === 'select-vol-number') {
        const format = t.dataset.format || activeVolFormat;
        activeVolByFormat[format] = parseInt(t.dataset.vol, 10);
        renderVolSection();
      } else if (t.dataset.action === 'select-vol-format') {
        activeVolFormat = t.dataset.format;
        renderVolSection();
      } else if (t.dataset.action === 'select-cam-number') {
        activeCam = parseInt(t.dataset.cam, 10);
        renderCamSection();
      } else if (t.dataset.action === 'add-test') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format || activeVolFormat;
        const tests = getVolFormatTests(v, format);
        tests.push({});
        saveVols();
        renderVolSection();
      } else if (t.dataset.action === 'end-vol') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format || activeVolFormat;
        const vol = getVol(v);
        vol.formats[format].completed = true;
        saveVols();
        renderVolSection();
      } else if (t.dataset.action === 'add-cam-test') {
        const c = parseInt(t.dataset.cam, 10);
        const cam = getCam(c);
        cam.tests.push({});
        saveCams();
        renderCamSection();
      } else if (t.dataset.action === 'end-cam') {
        const c = parseInt(t.dataset.cam, 10);
        const cam = getCam(c);
        cam.completed = true;
        saveCams();
        renderCamSection();
      } else if (t.dataset.action === 'delete-vol-test') {
        const v = parseInt(t.dataset.vol, 10), format = t.dataset.format || activeVolFormat, ti = parseInt(t.dataset.test, 10);
        const tests = getVolFormatTests(v, format);
        tests.splice(ti, 1);
        saveVols();
        renderVolSection();
      } else if (t.dataset.action === 'delete-cam-test') {
        const c = parseInt(t.dataset.cam, 10), ti = parseInt(t.dataset.test, 10);
        const cam = getCam(c);
        cam.tests.splice(ti, 1);
        saveCams();
        renderCamSection();
      } else if (t.dataset.action === 'select-actual-number') {
        activeActual = parseInt(t.dataset.actual, 10);
        renderActualSection();
      } else if (t.dataset.action === 'add-actual-test') {
        const a = parseInt(t.dataset.actual, 10);
        const actual = getActual(a);
        actual.tests.push({});
        saveActuals();
        renderActualSection();
      } else if (t.dataset.action === 'end-actual') {
        const a = parseInt(t.dataset.actual, 10);
        const actual = getActual(a);
        actual.completed = true;
        saveActuals();
        renderActualSection();
      } else if (t.dataset.action === 'delete-actual-test') {
        const a = parseInt(t.dataset.actual, 10), ti = parseInt(t.dataset.test, 10);
        const actual = getActual(a);
        actual.tests.splice(ti, 1);
        saveActuals();
        renderActualSection();
      } else if (t.dataset.action === 'select-mock-number') {
        activeMock = parseInt(t.dataset.mock, 10);
        renderMockSection();
      } else if (t.dataset.action === 'add-mock-test') {
        const m = parseInt(t.dataset.mock, 10);
        const mock = getMock(m);
        mock.tests.push({});
        saveMocks();
        renderMockSection();
      } else if (t.dataset.action === 'end-mock') {
        const m = parseInt(t.dataset.mock, 10);
        const mock = getMock(m);
        mock.completed = true;
        saveMocks();
        renderMockSection();
      } else if (t.dataset.action === 'delete-mock-test') {
        const m = parseInt(t.dataset.mock, 10), ti = parseInt(t.dataset.test, 10);
        const mock = getMock(m);
        mock.tests.splice(ti, 1);
        saveMocks();
        renderMockSection();
      } else if (t.dataset.action === 'select-practicec-number') {
        activePracticeC = parseInt(t.dataset.practicec, 10);
        renderPracticeCSection();
      } else if (t.dataset.action === 'add-practicec-test') {
        const p = parseInt(t.dataset.practicec, 10);
        const pc = getPracticeC(p);
        pc.tests.push({});
        savePracticeCs();
        renderPracticeCSection();
      } else if (t.dataset.action === 'end-practicec') {
        const p = parseInt(t.dataset.practicec, 10);
        const pc = getPracticeC(p);
        pc.completed = true;
        savePracticeCs();
        renderPracticeCSection();
      } else if (t.dataset.action === 'delete-practicec-test') {
        const p = parseInt(t.dataset.practicec, 10), ti = parseInt(t.dataset.test, 10);
        const pc = getPracticeC(p);
        pc.tests.splice(ti, 1);
        savePracticeCs();
        renderPracticeCSection();
      } else if (t.dataset.action === 'select-simtest-number') {
        activeSimTest = parseInt(t.dataset.simtest, 10);
        renderSimTestSection();
      } else if (t.dataset.action === 'add-simtest-test') {
        const p = parseInt(t.dataset.simtest, 10);
        const st = getSimTest(p);
        st.tests.push({});
        saveSimTests();
        renderSimTestSection();
      } else if (t.dataset.action === 'end-simtest') {
        const p = parseInt(t.dataset.simtest, 10);
        const st = getSimTest(p);
        st.completed = true;
        saveSimTests();
        renderSimTestSection();
      } else if (t.dataset.action === 'delete-simtest-test') {
        const p = parseInt(t.dataset.simtest, 10), ti = parseInt(t.dataset.test, 10);
        const st = getSimTest(p);
        st.tests.splice(ti, 1);
        saveSimTests();
        renderSimTestSection();
      } else if (t.dataset.action === 'select-yp-skill') {
        activeYpSkill = t.dataset.ypskill;
        renderYouPassSection();
      } else if (t.dataset.action === 'select-yp-number') {
        activeYpSkill = t.dataset.ypskill;
        activeYpNumber[activeYpSkill] = parseInt(t.dataset.ypnum, 10);
        renderYouPassSection();
      } else if (t.dataset.action === 'add-yp-test') {
        getYpUnit(t.dataset.ypskill, parseInt(t.dataset.ypnum, 10)).tests.push({});
        saveYouPass();
        renderYouPassSection();
      } else if (t.dataset.action === 'end-yp') {
        getYpUnit(t.dataset.ypskill, parseInt(t.dataset.ypnum, 10)).completed = true;
        saveYouPass();
        renderYouPassSection();
      } else if (t.dataset.action === 'delete-yp-test') {
        getYpUnit(t.dataset.ypskill, parseInt(t.dataset.ypnum, 10)).tests.splice(parseInt(t.dataset.test, 10), 1);
        saveYouPass();
        renderYouPassSection();
      } else if (t.dataset.action === 'select-others-item') {
        activeOthersItem = t.dataset.key;
        renderOthersSection();
      } else if (t.dataset.action === 'add-others-entry') {
        getOthersEntries(t.dataset.key).push({});
        saveOthers();
        renderOthersTests();
      } else if (t.dataset.action === 'delete-others-entry') {
        const key = t.dataset.key, idx = parseInt(t.dataset.idx, 10);
        const list = getOthersEntries(key);
        list.splice(idx, 1);
        if (list.length === 0) list.push({});
        saveOthers();
        renderOthersTests();
      } else if (t.dataset.action === 'select-writing-item') {
        activeWritingItem = t.dataset.key;
        renderWritingSection();
      } else if (t.dataset.action === 'add-writing-entry') {
        const key = t.dataset.key;
        getWritingEntries(key).push({});
        saveWritings();
        renderWritingTests();
      } else if (t.dataset.action === 'delete-writing-entry') {
        const key = t.dataset.key, idx = parseInt(t.dataset.idx, 10);
        const entries = getWritingEntries(key);
        entries.splice(idx, 1);
        if (entries.length === 0) entries.push({});
        saveWritings();
        renderWritingTests();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.action === 'select-speaking-item') {
        activeSpeakingItem = t.dataset.key;
        renderSpeakingSection();
      } else if (t.dataset.action === 'add-speaking-entry') {
        const key = t.dataset.key;
        getSpeakingEntries(key).push({});
        saveSpeakings();
        renderSpeakingTests();
      } else if (t.dataset.action === 'delete-speaking-entry') {
        const key = t.dataset.key, idx = parseInt(t.dataset.idx, 10);
        const entries = getSpeakingEntries(key);
        entries.splice(idx, 1);
        if (entries.length === 0) entries.push({});
        saveSpeakings();
        renderSpeakingTests();
        renderCategoryAverages();
        renderCharts();
      } else if (t.dataset.action === 'edit-day-desc') {
        const day = t.dataset.day;
        const wrap = t.closest('.day-desc-wrap');
        if (!wrap) return;
        const e = entries[day] || {};
        const planDay = PLAN.find((d) => String(d.day) === String(day));
        const content = e.desc !== undefined ? e.desc : (planDay ? planDay.desc : '');
        wrap.innerHTML = dayDescEditorHtml(day, content);
        const editable = wrap.querySelector('.day-desc-editable');
        if (editable) {
          editable.focus();
          const range = document.createRange();
          range.selectNodeContents(editable);
          range.collapse(false);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } else if (t.dataset.action === 'save-day-desc') {
        const day = t.dataset.day;
        const wrap = t.closest('.day-desc-wrap');
        if (!wrap) return;
        const editable = wrap.querySelector('.day-desc-editable');
        const rawHtml = editable ? editable.innerHTML.trim() : '';
        const newContent = normalizeDayDescHtml(rawHtml);
        entries[day] = entries[day] || {};
        entries[day].desc = newContent;
        save();
        wrap.innerHTML = '<div class="day-desc" data-action="edit-day-desc" data-day="' + day + '">' + newContent + '</div>';
      } else if (t.dataset.action === 'edit-day-title') {
        const day = t.dataset.day;
        const wrap = t.closest('.day-title-wrap');
        if (!wrap) return;
        const e = entries[day] || {};
        const planDay = PLAN.find((d) => String(d.day) === String(day));
        const content = e.title !== undefined ? e.title : (planDay ? planDay.title : '');
        wrap.innerHTML = dayTitleEditorHtml(day, content);
        const editable = wrap.querySelector('.day-title-editable');
        if (editable) {
          editable.focus();
          const range = document.createRange();
          range.selectNodeContents(editable);
          range.collapse(false);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } else if (t.dataset.action === 'save-day-title') {
        const day = t.dataset.day;
        const wrap = t.closest('.day-title-wrap');
        if (!wrap) return;
        const editable = wrap.querySelector('.day-title-editable');
        const planDay = PLAN.find((d) => String(d.day) === String(day));
        const raw = editable ? editable.textContent.trim() : '';
        const newTitle = raw || (planDay ? planDay.title : '');
        entries[day] = entries[day] || {};
        entries[day].title = newTitle;
        save();
        wrap.innerHTML = '<span class="day-title day-title-clickable" data-action="edit-day-title" data-day="' + day + '">' + escapeHtml(newTitle) + '</span>';
      } else if (t.dataset.action === 'edit-week-caption') {
        const week = t.dataset.week;
        const wrap = document.getElementById('week-caption-wrap');
        if (!wrap) return;
        const content = weekLabelFor(week);
        wrap.innerHTML = '<div class="caption-editable" contenteditable="true" data-week="' + week + '">' + escapeHtml(content) + '</div>'
          + '<div class="day-desc-save-row"><button type="button" class="day-desc-save-btn" data-action="save-week-caption" data-week="' + week + '">Lưu</button></div>';
        const editable = wrap.querySelector('.caption-editable');
        if (editable) {
          editable.focus();
          const range = document.createRange();
          range.selectNodeContents(editable);
          range.collapse(false);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } else if (t.dataset.action === 'save-week-caption') {
        const week = t.dataset.week;
        const wrap = document.getElementById('week-caption-wrap');
        if (!wrap) return;
        const editable = wrap.querySelector('.caption-editable');
        const raw = editable ? editable.textContent.trim() : '';
        const newLabel = raw || WEEK_LABELS[week];
        weekLabelOverrides[week] = newLabel;
        saveWeekLabels();
        wrap.innerHTML = '<p class="week-caption" data-action="edit-week-caption" data-week="' + week + '">' + escapeHtml(newLabel) + '</p>';
      } else if (t.dataset.action === 'noop') {
        /* clicks inside modal panel that shouldn't close it */
      } else if (t.dataset.action === 'scroll-to-test') {
        const target = document.getElementById(t.dataset.target);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.style.transition = 'box-shadow 0.3s';
          target.style.boxShadow = '0 0 0 3px var(--accent)';
          setTimeout(() => { target.style.boxShadow = '0 1px 3px rgba(22,35,61,.05)'; }, 900);
        }
      }
    });

    document.addEventListener('click', (ev) => {
      if (!restoreListOpen) return;
      const wrap = ev.target.closest('.week-tab-restore-wrap');
      if (!wrap) {
        restoreListOpen = false;
        renderMainTabs();
      }
    });

    function insertBrAtCursor() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const br = document.createElement('br');
      range.insertNode(br);
      range.setStartAfter(br);
      range.setEndAfter(br);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    document.addEventListener('keydown', (ev) => {
      if (!ev.target.classList || !ev.target.classList.contains('day-desc-editable')) return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        insertBrAtCursor();
      }
    });

    document.addEventListener('beforeinput', (ev) => {
      if (!ev.target.classList || !ev.target.classList.contains('day-desc-editable')) return;
      if (ev.inputType === 'insertParagraph' || ev.inputType === 'insertLineBreak') {
        ev.preventDefault();
        insertBrAtCursor();
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (!ev.target.classList || !ev.target.classList.contains('note-editable')) return;
      if (!(ev.ctrlKey || ev.metaKey)) return;
      const key = ev.key.toLowerCase();
      if (key === 'b') { ev.preventDefault(); document.execCommand('bold'); }
      else if (key === 'i') { ev.preventDefault(); document.execCommand('italic'); }
      else if (key === 'u') { ev.preventDefault(); document.execCommand('underline'); }
    });

    document.addEventListener('paste', (ev) => {
      if (!ev.target.classList || (!ev.target.classList.contains('note-editable') && !ev.target.classList.contains('day-desc-editable'))) return;
      ev.preventDefault();
      const text = (ev.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });

    document.addEventListener('keydown', (ev) => {
      if (!ev.target.classList) return;
      const isTitle = ev.target.classList.contains('day-title-editable');
      const isCaption = ev.target.classList.contains('caption-editable');
      if (!isTitle && !isCaption) return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        const saveBtn = ev.target.parentElement ? ev.target.parentElement.querySelector('.day-desc-save-btn') : null;
        if (saveBtn) saveBtn.click();
      }
    });


    // ===== Sao lưu / Khôi phục dữ liệu (localStorage không tự chuyển giữa file local và github.io) =====
    const BACKUP_PREFIX = 'ielts-tracker-';

    function exportAllData() {
      const data = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(BACKUP_PREFIX) === 0) data[k] = localStorage.getItem(k);
      }
      const payload = { app: 'ielts-tracker', version: 1, exportedAt: new Date().toISOString(), data: data };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const d = new Date();
      const pad = (n) => (n < 10 ? '0' : '') + n;
      const name = 'ielts-tracker-backup-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    }

    function importAllData(file) {
      const reader = new FileReader();
      reader.onload = () => {
        let payload;
        try { payload = JSON.parse(reader.result); } catch (e) { alert('File không hợp lệ (không đọc được JSON).'); return; }
        const data = payload && payload.data;
        if (!data || typeof data !== 'object') { alert('File không đúng định dạng sao lưu của English Journal.'); return; }
        const keys = Object.keys(data).filter((k) => k.indexOf(BACKUP_PREFIX) === 0 && typeof data[k] === 'string');
        if (!keys.length) { alert('File sao lưu không có dữ liệu nào.'); return; }
        if (!confirm('Khôi phục sẽ GHI ĐÈ toàn bộ dữ liệu hiện có trên trình duyệt này bằng dữ liệu trong file. Tiếp tục?')) return;
        try {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.indexOf(BACKUP_PREFIX) === 0) toRemove.push(k);
          }
          toRemove.forEach((k) => localStorage.removeItem(k));
          keys.forEach((k) => localStorage.setItem(k, data[k]));
        } catch (e) { console.error(e); alert('Không ghi được dữ liệu vào trình duyệt.'); return; }
        location.reload();
      };
      reader.readAsText(file);
    }

    document.addEventListener('click', (ev) => {
      const t = ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!t) return;
      if (t.dataset.action === 'export-data') exportAllData();
      else if (t.dataset.action === 'import-data') document.getElementById('import-file').click();
    });

    document.getElementById('import-file').addEventListener('change', (ev) => {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = '';
      if (f) importAllData(f);
    });


    // ===== Đăng nhập Google & đồng bộ dữ liệu giữa các thiết bị (Firebase) =====
    // Dán thông tin dự án Firebase của bạn vào đây (Project settings > Your apps > Web app > firebaseConfig).
    // Các giá trị này không phải mật khẩu, có thể để công khai trên GitHub; dữ liệu được bảo vệ bằng Firestore Rules.
    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyBZ01zZo640BdRt-Lh1QYw11mrAQ3dUDis",
      authDomain: "ielts-tracker-8df1c.firebaseapp.com",
      projectId: "ielts-tracker-8df1c",
      storageBucket: "ielts-tracker-8df1c.firebasestorage.app",
      messagingSenderId: "99837625722",
      appId: "1:99837625722:web:2dbf91697eb9fb3c8842c3",
      measurementId: "G-12EJ9YC99N"
    };
    const FIREBASE_SDK_VERSION = '10.12.2';

    const sync = {
      user: null, auth: null, db: null, ready: false,
      busy: false, again: false, timer: null,
      status: 'signedout', lastSyncedAt: null, error: '',
      conflictResolve: null, deferred: false
    };

    function syncConfigured() { return !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId); }

    function getDeviceId() {
      let id = null;
      try { id = localStorage.getItem('ielts-sync-device'); } catch (e) { /* bỏ qua */ }
      if (!id) {
        id = 'd' + Math.random().toString(36).slice(2, 10);
        try { localStorage.setItem('ielts-sync-device', id); } catch (e) { /* bỏ qua */ }
      }
      return id;
    }

    function loadScriptOnce(src) {
      return new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = resolve;
        el.onerror = () => reject(new Error('Không tải được ' + src));
        document.head.appendChild(el);
      });
    }

    async function ensureFirebase() {
      if (sync.ready) return;
      if (!window.firebase || !window.firebase.apps) {
        const base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_SDK_VERSION + '/';
        await loadScriptOnce(base + 'firebase-app-compat.js');
        await Promise.all([loadScriptOnce(base + 'firebase-auth-compat.js'), loadScriptOnce(base + 'firebase-firestore-compat.js')]);
      }
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      sync.auth = firebase.auth();
      sync.db = firebase.firestore();
      sync.ready = true;
      sync.auth.onAuthStateChanged(onAuthChanged);
    }

    // ---- Dữ liệu cục bộ ----
    function collectLocalData() {
      const raw = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(BACKUP_PREFIX) === 0) raw[k] = localStorage.getItem(k);
      }
      const sorted = {};
      Object.keys(raw).sort().forEach((k) => { sorted[k] = raw[k]; });
      return sorted;
    }

    function meaningfulData(data) {
      return Object.keys(data).some((k) => { const v = data[k]; return v && v !== '{}' && v !== '[]' && v !== 'null'; });
    }

    function hashStr(str) {
      let h = 5381;
      for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
      return h + ':' + str.length;
    }

    function syncMetaKey(uid) { return 'ielts-sync-meta-' + uid; }
    function loadSyncMeta(uid) {
      try { return JSON.parse(localStorage.getItem(syncMetaKey(uid)) || 'null') || {}; } catch (e) { return {}; }
    }
    function saveSyncMeta(uid, meta) {
      try { localStorage.setItem(syncMetaKey(uid), JSON.stringify(meta)); } catch (e) { /* bỏ qua */ }
    }

    function downloadBackupFile(data, label) {
      const payload = { app: 'ielts-tracker', version: 1, exportedAt: new Date().toISOString(), data: data };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const d = new Date();
      const pad = (n) => (n < 10 ? '0' : '') + n;
      const name = 'ielts-tracker-' + label + '-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    }

    // ---- Đồng bộ chia mảnh ----
    // users/{uid}              : bản kê (manifest) gồm hash từng mục, số mảnh, thời điểm ghi
    // users/{uid}/data/{id}    : nội dung từng mục, cắt thành các mảnh nhỏ (mỗi mảnh dưới giới hạn 1MB của Firestore)
    // Chỉ mục nào thay đổi mới được ghi lên, và chỉ mục nào khác bản trên máy mới được tải về.
    const CHUNK_CHARS = 250000;

    function utf8Len(str) { return new Blob([str]).size; }

    function safeKeyId(key) { return String(key).replace(/[^A-Za-z0-9_-]/g, '_'); }

    function chunkRef(uid, key, i) {
      return sync.db.collection('users').doc(uid).collection('data').doc(safeKeyId(key) + '__' + i);
    }

    function splitChunks(str) {
      const out = [];
      for (let i = 0; i < str.length; i += CHUNK_CHARS) out.push(str.slice(i, i + CHUNK_CHARS));
      return out.length ? out : [''];
    }

    async function gunzipBytes(bytes) {
      const ds = new DecompressionStream('gzip');
      const w = ds.writable.getWriter();
      w.write(bytes);
      w.close();
      return await new Response(ds.readable).text();
    }

    // Lấy chuỗi JSON đầy đủ của bản trên tài khoản. localData giúp bỏ qua việc tải những mục đã giống hệt bản trên máy.
    async function readPayload(remote, localData) {
      if (!remote) return '';
      if (remote.version === 2 && remote.keys) {
        const uid = sync.user.uid;
        const data = {};
        await Promise.all(Object.keys(remote.keys).map(async (key) => {
          const meta = remote.keys[key];
          if (localData && typeof localData[key] === 'string' && hashStr(localData[key]) === meta.h) { data[key] = localData[key]; return; }
          const snaps = await Promise.all(Array.from({ length: meta.n }, (_, i) => chunkRef(uid, key, i).get()));
          let text = '';
          snaps.forEach((sn) => {
            const d = sn.exists ? sn.data() : null;
            if (!d || d.at !== meta.at) { const err = new Error('Dữ liệu đang được cập nhật từ thiết bị khác, hãy thử lại sau ít giây.'); err.isTorn = true; throw err; }
            text += d.text;
          });
          data[key] = text;
        }));
        const sorted = {};
        Object.keys(data).sort().forEach((k) => { sorted[k] = data[k]; });
        return JSON.stringify(sorted);
      }
      if (remote.payloadGz && typeof remote.payloadGz.toUint8Array === 'function') return await gunzipBytes(remote.payloadGz.toUint8Array());
      return remote.payload || '';
    }

    // Ghi dữ liệu từ tài khoản xuống máy rồi tải lại trang
    function applyRemote(remote, payloadStr) {
      const uid = sync.user.uid;
      const data = JSON.parse(payloadStr);
      window.__ielts.applying = true;
      try {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.indexOf(BACKUP_PREFIX) === 0) toRemove.push(k);
        }
        toRemove.forEach((k) => localStorage.removeItem(k));
        Object.keys(data).forEach((k) => { if (k.indexOf(BACKUP_PREFIX) === 0) localStorage.setItem(k, data[k]); });
      } finally { window.__ielts.applying = false; }
      saveSyncMeta(uid, { baseRemoteAt: remote.updatedAt, baseHash: hashStr(JSON.stringify(collectLocalData())) });
      location.reload();
    }

    // Đẩy dữ liệu máy lên tài khoản. expectedBase = mốc updatedAt trên tài khoản mà máy này đã thấy (null nếu chưa có).
    // Chỉ ghi những mục đã thay đổi so với bản trên tài khoản.
    async function pushLocal(expectedBase) {
      const uid = sync.user.uid;
      const localData = collectLocalData();
      const str = JSON.stringify(localData);
      const fullHash = hashStr(str);
      const ref = sync.db.collection('users').doc(uid);
      let savedAt = 0;
      let legacy = null;
      await sync.db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const remote = snap.exists ? snap.data() : null;
        const cur = remote ? remote.updatedAt : null;
        if (cur !== expectedBase) { const err = new Error('conflict'); err.isConflict = true; throw err; }
        legacy = remote && remote.version !== 2 ? remote : null;
        const prev = remote && remote.version === 2 && remote.keys ? remote.keys : {};
        savedAt = Math.max(Date.now(), (cur || 0) + 1);
        const keys = {};
        Object.keys(localData).forEach((key) => {
          const val = localData[key] || '';
          const h = hashStr(val);
          if (prev[key] && prev[key].h === h) { keys[key] = prev[key]; return; }
          const parts = splitChunks(val);
          keys[key] = { h: h, n: parts.length, at: savedAt };
          parts.forEach((text, i) => tx.set(chunkRef(uid, key, i), { key: key, i: i, n: parts.length, at: savedAt, text: text }));
          for (let i = parts.length; i < (prev[key] ? prev[key].n : 0); i++) tx.delete(chunkRef(uid, key, i));
        });
        Object.keys(prev).forEach((key) => {
          if (keys[key]) return;
          for (let i = 0; i < prev[key].n; i++) tx.delete(chunkRef(uid, key, i));
        });
        tx.set(ref, { version: 2, keys: keys, hash: fullHash, updatedAt: savedAt, device: getDeviceId() });
      });
      saveSyncMeta(uid, { baseRemoteAt: savedAt, baseHash: fullHash });
      // Lần đầu chuyển sang kiểu chia mảnh: tải về một bản sao lưu của dữ liệu cũ trên tài khoản cho chắc
      if (legacy) {
        try { downloadBackupFile(JSON.parse(await readPayload(legacy)), 'backup-truoc-khi-chia-manh'); } catch (e) { /* bỏ qua */ }
      }
    }

    function askConflict(remote) {
      return new Promise((resolve) => {
        sync.conflictResolve = resolve;
        const when = new Date(remote.updatedAt).toLocaleString('vi-VN');
        const btn = 'modal-btn" style="display:block; width:100%; text-align:left; margin-bottom:10px; line-height:1.4;';
        document.getElementById('conflict-body').innerHTML =
          '<p class="modal-hint" style="margin:0 0 14px;">Dữ liệu trên tài khoản Google và dữ liệu trên máy này không giống nhau. Chọn bản bạn muốn giữ. Bản còn lại sẽ được tự tải về máy dưới dạng file sao lưu trước khi bị thay thế.</p>'
          + '<button type="button" class="modal-btn modal-btn-primary" style="display:block; width:100%; text-align:left; margin-bottom:10px; line-height:1.4;" data-action="conflict-remote">Dùng dữ liệu trên tài khoản<br><span style="font-weight:400; font-size:12px;">Cập nhật lúc ' + escapeHtml(when) + '. Máy này sẽ bị thay bằng bản này.</span></button>'
          + '<button type="button" class="' + btn + '" data-action="conflict-local">Dùng dữ liệu trên máy này<br><span style="font-weight:400; font-size:12px;">Ghi đè lên dữ liệu trên tài khoản.</span></button>'
          + '<button type="button" class="' + btn + ' margin-bottom:0;" data-action="conflict-later">Để sau</button>';
        document.getElementById('conflict-overlay').style.display = 'flex';
      });
    }

    function resolveConflict(choice) {
      document.getElementById('conflict-overlay').style.display = 'none';
      const fn = sync.conflictResolve;
      sync.conflictResolve = null;
      if (fn) fn(choice);
    }

    async function syncOnce(isRetry) {
      const uid = sync.user.uid;
      const ref = sync.db.collection('users').doc(uid);
      const snap = await ref.get();
      const localData = collectLocalData();
      const hasLocal = meaningfulData(localData);
      const localHash = hashStr(JSON.stringify(localData));
      const meta = loadSyncMeta(uid);
      const baseAt = meta.baseRemoteAt === undefined ? null : meta.baseRemoteAt;

      if (!snap.exists) {
        if (hasLocal) {
          try { await pushLocal(null); } catch (e) { if (e.isConflict && !isRetry) return syncOnce(true); throw e; }
        }
        return 'ok';
      }
      const remote = snap.data();
      let remotePayload = null;
      const getRemotePayload = async () => {
        if (remotePayload === null) remotePayload = await readPayload(remote, localData);
        return remotePayload;
      };
      const remoteHash = remote.version === 2 && remote.hash ? remote.hash : hashStr(await getRemotePayload());
      if (remoteHash === localHash) {
        saveSyncMeta(uid, { baseRemoteAt: remote.updatedAt, baseHash: localHash });
        return 'ok';
      }
      if (!hasLocal) { applyRemote(remote, await getRemotePayload()); return 'reload'; }
      if (baseAt === remote.updatedAt) {
        try { await pushLocal(remote.updatedAt); } catch (e) { if (e.isConflict && !isRetry) return syncOnce(true); throw e; }
        return 'ok';
      }
      if (baseAt !== null && meta.baseHash === localHash) { applyRemote(remote, await getRemotePayload()); return 'reload'; }

      const choice = await askConflict(remote);
      if (choice === 'remote') {
        if (hasLocal) downloadBackupFile(localData, 'backup-may-nay');
        applyRemote(remote, await getRemotePayload());
        return 'reload';
      }
      if (choice === 'local') {
        try { downloadBackupFile(JSON.parse(await getRemotePayload()), 'backup-tai-khoan'); } catch (e) { /* bỏ qua */ }
        await pushLocal(remote.updatedAt);
        return 'ok';
      }
      return 'deferred';
    }

    function describeSyncError(e) {
      const code = e && e.code ? String(e.code) : '';
      if (code.indexOf('permission-denied') !== -1) return 'Firestore chưa cho phép ghi dữ liệu (kiểm tra lại Rules).';
      if (code.indexOf('unavailable') !== -1 || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'Không thể kết nối máy chủ đồng bộ (có thể do mạng yếu, bị chặn bởi tiện ích chặn quảng cáo hoặc tường lửa).';
      return (e && (e.message || code)) || 'Lỗi không xác định';
    }

    async function syncNow(reason) {
      if (!sync.user || !sync.db) return;
      if (sync.conflictResolve) return;
      if (sync.deferred && reason !== 'manual' && reason !== 'login') return;
      if (reason === 'manual') sync.deferred = false;
      if (sync.busy) { sync.again = true; return; }
      sync.busy = true;
      sync.again = false;
      setSyncStatus('syncing');
      try {
        const result = await syncOnce(false);
        if (result === 'deferred') { sync.deferred = true; setSyncStatus('pending'); }
        else if (result === 'ok') setSyncStatus('ok', Date.now());
      } catch (e) {
        console.error(e);
        if (e && e.isTorn) { setSyncStatus('syncing'); scheduleSync(3000); } // thiết bị khác đang ghi dở, thử lại sau
        else setSyncStatus('error', null, describeSyncError(e));
      } finally {
        sync.busy = false;
        if (sync.again) { sync.again = false; scheduleSync(300); }
      }
    }

    function scheduleSync(ms) {
      clearTimeout(sync.timer);
      sync.timer = setTimeout(() => syncNow('change'), ms);
    }

    // ---- Đăng nhập / đăng xuất ----
    function onAuthChanged(user) {
      sync.user = user || null;
      sync.deferred = false;
      if (user) { setSyncStatus('syncing'); syncNow('login'); }
      else { clearTimeout(sync.timer); setSyncStatus('signedout'); }
    }

    async function signInGoogle() {
      if (location.protocol === 'file:') {
        alert('Đăng nhập Google chỉ hoạt động khi mở trang qua link https (ví dụ link GitHub Pages), không dùng được khi mở trực tiếp file từ máy.');
        return;
      }
      if (!syncConfigured()) {
        alert('Chưa cấu hình Firebase. Mở file index.html, tìm khối FIREBASE_CONFIG ở cuối file và dán thông tin dự án Firebase của bạn vào.');
        return;
      }
      let provider = null;
      try {
        await ensureFirebase();
        provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await sync.auth.signInWithPopup(provider);
      } catch (e) {
        const code = e && e.code ? String(e.code) : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
        if ((code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') && provider) {
          try { await sync.auth.signInWithRedirect(provider); return; } catch (e2) { e = e2; }
        }
        let msg = 'Đăng nhập thất bại: ' + ((e && (e.code || e.message)) || 'lỗi không xác định');
        if (String(e && e.code) === 'auth/unauthorized-domain') msg += '\n\nHãy thêm tên miền của trang này vào Firebase Console > Authentication > Settings > Authorized domains.';
        alert(msg);
      }
    }

    async function signOutGoogle() {
      closeAccountPanel();
      try { if (sync.auth) await sync.auth.signOut(); } catch (e) { console.error(e); }
    }

    // ---- Giao diện ----
    function syncAvatarHtml(user, size) {
      if (user && user.photoURL) {
        return '<img src="' + escapeHtml(user.photoURL) + '" alt="" referrerpolicy="no-referrer" style="width:' + size + 'px; height:' + size + 'px; border-radius:50%; object-fit:cover; flex-shrink:0;" />';
      }
      const letter = ((user && (user.displayName || user.email)) || '?').charAt(0).toUpperCase();
      return '<span style="width:' + size + 'px; height:' + size + 'px; border-radius:50%; background:var(--accent); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-size:' + Math.round(size * 0.55) + 'px; font-weight:600; flex-shrink:0;">' + escapeHtml(letter) + '</span>';
    }

    function syncStatusText() {
      if (sync.status === 'syncing') return 'Đang đồng bộ…';
      if (sync.status === 'ok') {
        const t = sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
        return 'Đã đồng bộ' + (t ? ' lúc ' + t : '');
      }
      if (sync.status === 'error') return 'Lỗi đồng bộ: ' + sync.error;
      if (sync.status === 'pending') return 'Chưa đồng bộ: cần chọn bản dữ liệu muốn giữ. Bấm "Đồng bộ ngay" để chọn lại.';
      return '';
    }

    function setSyncStatus(state, when, msg) {
      sync.status = state;
      if (when) sync.lastSyncedAt = when;
      sync.error = msg || '';
      renderAccountBtn();
      renderAccountPanel();
    }

    function renderAccountBtn() {
      const b = document.getElementById('account-btn');
      if (!b) return;
      if (!sync.user) {
        b.className = 'top-btn top-btn-account';
        b.innerHTML = '☁ Đăng nhập';
        b.title = 'Đăng nhập Google để đồng bộ dữ liệu giữa các thiết bị';
        return;
      }
      const dotColor = { ok: 'var(--success)', syncing: 'var(--accent-bright)', error: 'var(--danger)', pending: 'var(--warning)' }[sync.status] || 'var(--ink-muted)';
      b.className = 'top-avatar-btn';
      b.innerHTML = syncAvatarHtml(sync.user, 30) + '<span class="top-avatar-dot" style="background:' + dotColor + ';"></span>';
      b.title = (sync.user.email || '') + (syncStatusText() ? ' · ' + syncStatusText() : '');
    }

    function renderAccountPanel() {
      const body = document.getElementById('account-body');
      if (!body || !sync.user) return;
      const u = sync.user;
      body.innerHTML =
        '<div style="display:flex; gap:12px; align-items:center; margin-bottom:14px;">' + syncAvatarHtml(u, 40)
        + '<div style="min-width:0;"><div style="font-weight:600;">' + escapeHtml(u.displayName || '') + '</div>'
        + '<div style="font-size:12px; color:var(--ink-muted); word-break:break-all;">' + escapeHtml(u.email || '') + '</div></div></div>'
        + '<p class="modal-hint" style="margin:0 0 6px;">' + escapeHtml(syncStatusText()) + '</p>'
        + '<p class="modal-hint" style="margin:0 0 16px;">Dữ liệu tự động đồng bộ sau mỗi lần bạn nhập, và khi bạn mở lại trang.</p>'
        + '<div class="modal-actions">'
        + '<button type="button" class="modal-btn" data-action="sign-out">Đăng xuất</button>'
        + '<button type="button" class="modal-btn modal-btn-primary" data-action="sync-now">Đồng bộ ngay</button>'
        + '</div>';
    }

    function closeAccountPanel() { document.getElementById('account-overlay').style.display = 'none'; }

    document.addEventListener('click', (ev) => {
      const t = ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!t) return;
      const a = t.dataset.action;
      if (a === 'account-btn-click') {
        if (!sync.user) signInGoogle();
        else { renderAccountPanel(); document.getElementById('account-overlay').style.display = 'flex'; }
      } else if (a === 'close-account') {
        closeAccountPanel();
      } else if (a === 'sign-out') {
        signOutGoogle();
      } else if (a === 'sync-now') {
        syncNow('manual');
      } else if (a === 'conflict-remote') {
        resolveConflict('remote');
      } else if (a === 'conflict-local') {
        resolveConflict('local');
      } else if (a === 'conflict-later') { resolveConflict('later'); }
    });

    window.__ielts.onChange = () => { if (sync.user) scheduleSync(2000); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sync.user) scheduleSync(400); });
    window.addEventListener('online', () => { if (sync.user) scheduleSync(400); });

    renderAccountBtn();
    if (location.protocol !== 'file:' && syncConfigured()) {
      ensureFirebase().catch((e) => { console.error(e); setSyncStatus('signedout'); });
    }

    /* Writing: hiệu ứng lướt kèm giãn mượt khi mở/đóng Ghi chú (FLIP bằng Web Animations API) */
    (function () {
      const wrap = document.getElementById('writing-tests');
      if (!wrap) return;
      const DUR = 420;
      const EASE = 'cubic-bezier(0.22, 0.61, 0.36, 1)';
      wrap.addEventListener('click', (ev) => {
        const summary = ev.target.closest && ev.target.closest('summary');
        if (!summary || !wrap.contains(summary)) return;
        const details = summary.parentElement;
        if (!details || details.tagName !== 'DETAILS') return;
        ev.preventDefault();
        const card = details.closest('.day-card');
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce || !wrap.animate || !card) { details.open = !details.open; return; }

        wrap.getAnimations({ subtree: true }).forEach((an) => an.finish());
        const cards = Array.prototype.slice.call(wrap.querySelectorAll(':scope > .day-card'));
        const first = cards.map((c) => c.getBoundingClientRect());
        const wrapFirst = wrap.getBoundingClientRect();
        const wasOpen = details.open;
        const noteEl = details.querySelector('.note-field');
        const cardIdx = cards.indexOf(card);

        const madeRelative = getComputedStyle(card).position === 'static';
        if (madeRelative) card.style.position = 'relative';

        let ghost = null;
        if (wasOpen && noteEl) {
          const nr = noteEl.getBoundingClientRect();
          ghost = noteEl.cloneNode(true);
          ghost.style.cssText = 'position:absolute; margin:0; pointer-events:none; top:' + (nr.top - first[cardIdx].top) + 'px; left:' + (nr.left - first[cardIdx].left) + 'px; width:' + nr.width + 'px;';
          Array.prototype.forEach.call(ghost.querySelectorAll('[contenteditable]'), (e) => e.removeAttribute('contenteditable'));
        }

        details.open = !wasOpen;
        const last = cards.map((c) => c.getBoundingClientRect());
        const wrapLast = wrap.getBoundingClientRect();
        const opts = { duration: DUR, easing: EASE };
        const running = [];

        cards.forEach((c, i) => {
          const dx = first[i].left - last[i].left;
          const dy = first[i].top - last[i].top;
          if (i === cardIdx) {
            c.style.overflow = 'hidden';
            c.style.boxSizing = 'border-box';
            c.style.zIndex = '2';
            running.push(c.animate([
              { transform: 'translate(' + dx + 'px,' + dy + 'px)', width: first[i].width + 'px', height: first[i].height + 'px' },
              { transform: 'none', width: last[i].width + 'px', height: last[i].height + 'px' },
            ], opts));
          } else if (dx || dy) {
            running.push(c.animate([
              { transform: 'translate(' + dx + 'px,' + dy + 'px)' },
              { transform: 'none' },
            ], opts));
          }
        });

        if (Math.abs(wrapFirst.height - wrapLast.height) > 0.5) {
          running.push(wrap.animate([
            { height: wrapFirst.height + 'px', alignContent: 'start' },
            { height: wrapLast.height + 'px', alignContent: 'start' },
          ], opts));
        }

        if (ghost) {
          card.appendChild(ghost);
          running.push(ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR * 0.5, easing: 'ease-out', fill: 'forwards' }));
        } else if (noteEl) {
          noteEl.animate([
            { opacity: 0, transform: 'translateY(-6px)' },
            { opacity: 1, transform: 'none' },
          ], { duration: DUR * 0.7, delay: DUR * 0.2, easing: EASE, fill: 'backwards' });
        }

        Promise.all(running.map((an) => an.finished.catch(() => {}))).then(() => {
          if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
          if (madeRelative) card.style.position = '';
          card.style.overflow = '';
          card.style.boxSizing = '';
          card.style.zIndex = '';
        });
      });
    })();

    renderAll();


    /* ===== Thanh tìm kiếm: tìm bài / tựa đề / ghi chú / ngày ở mọi mục ===== */
    (function () {
      const input = document.getElementById('global-search');
      const clearBtn = document.getElementById('search-clear');
      const resultsEl = document.getElementById('search-results');
      if (!input || !resultsEl) return;
      const MAX_RESULTS = 60;
      const SCORE_ABBR = { listening: 'Lis', reading: 'Read', writing: 'Writ', speaking: 'Spk' };
      let current = [];

      /* Bỏ dấu + hạ chữ thường, giữ nguyên độ dài chuỗi để tô sáng đúng vị trí */
      function nfc(v) { return String(v === undefined || v === null ? '' : v).normalize('NFC'); }
      function fold(v) {
        const s = nfc(v);
        let out = '';
        for (let i = 0; i < s.length; i++) {
          const ch = s.charAt(i);
          if (ch === 'đ' || ch === 'Đ') { out += 'd'; continue; }
          const base = ch.normalize('NFD').charAt(0).toLowerCase().charAt(0);
          out += base || ch;
        }
        return out;
      }

      /* Ghi chú/tựa đề được lưu dạng HTML (<div>, <b>, &gt;…) -> chuyển về chữ thường thuần */
      function plain(v) {
        const str = nfc(v);
        if (str.indexOf('<') === -1 && str.indexOf('&') === -1) return str.replace(/\s+/g, ' ').trim();
        const doc = new DOMParser().parseFromString(str.replace(/<(br|\/div|\/p|\/li|\/h[1-6])\b[^>]*>/gi, ' $&'), 'text/html');
        return nfc(doc.body ? doc.body.textContent : '').replace(/\s+/g, ' ').trim();
      }

      function asList(val) {
        if (Array.isArray(val)) return val.length ? val : [{}];
        if (val && typeof val === 'object') return [val];
        return [{}];
      }
      function unitNumbers(data, max) {
        const set = {};
        for (let n = 1; n <= max; n++) set[n] = true;
        Object.keys(data || {}).forEach((k) => { if (/^\d+$/.test(k)) set[k] = true; });
        return Object.keys(set).map(Number).sort((a, b) => a - b);
      }
      function testsOfUnit(data, n) {
        const u = data && data[n];
        return asList(u && u.tests);
      }

      function buildIndex() {
        const items = [];
        function numbered(cfg) {
          unitNumbers(cfg.data, cfg.max).forEach((n) => {
            cfg.testsOf(n).forEach((rec, i) => {
              items.push({
                label: cfg.name(n) + ' · Test ' + (i + 1), alias: cfg.alias, rec: rec || {},
                container: cfg.container, idx: i, go: () => cfg.go(n),
              });
            });
          });
        }
        function listed(cfg) {
          cfg.keys.forEach((k) => {
            asList(cfg.data[k.key]).forEach((rec, i) => {
              items.push({
                label: cfg.name + ' · ' + k.label + ' · Bài ' + (i + 1), alias: cfg.alias, rec: rec || {},
                container: cfg.container, idx: i, go: () => cfg.go(k.key),
              });
            });
          });
        }

        numbered({
          data: cams, max: completionMax.cam, alias: 'cam cambridge', container: 'cam-tests',
          name: (n) => 'Cambridge ' + n, testsOf: (n) => testsOfUnit(cams, n),
          go: (n) => { mainTab = 'cam'; activeCam = n; renderCamSection(); },
        });
        VOL_FORMATS.forEach((f) => {
          numbered({
            data: vols, max: completionMax['vol' + f.id], alias: 'vol', container: 'vol-tests',
            name: (n) => 'VOL ' + n + ' · ' + f.label,
            testsOf: (n) => asList(vols[n] && vols[n].formats && vols[n].formats[f.id] && vols[n].formats[f.id].tests),
            go: (n) => { mainTab = 'vol'; activeVolFormat = f.id; activeVolByFormat[f.id] = n; renderVolSection(); },
          });
        });
        YP_SKILLS.forEach((sk) => {
          numbered({
            data: youpass[sk.key] || {}, max: completionMax[ypCatKey(sk.key)], alias: 'youpass yp collect', container: 'youpass-tests',
            name: (n) => 'YouPass Collect · ' + sk.label + ' ' + n,
            testsOf: (n) => testsOfUnit(youpass[sk.key] || {}, n),
            go: (n) => { mainTab = 'youpass'; activeYpSkill = sk.key; activeYpNumber[sk.key] = n; renderYouPassSection(); },
          });
        });
        numbered({
          data: simtests, max: completionMax.simtest, alias: 'simulation sim', container: 'simtest-tests',
          name: (n) => 'Simulation Test ' + n, testsOf: (n) => testsOfUnit(simtests, n),
          go: (n) => { mainTab = 'simtest'; activeSimTest = n; renderSimTestSection(); },
        });
        numbered({
          data: actuals, max: completionMax.actual, alias: 'actual', container: 'actual-tests',
          name: (n) => 'Actual Test ' + n, testsOf: (n) => testsOfUnit(actuals, n),
          go: (n) => { mainTab = 'actual'; activeActual = n; renderActualSection(); },
        });
        numbered({
          data: mocks, max: completionMax.mock, alias: 'mock', container: 'mock-tests',
          name: (n) => 'Mock Test ' + n, testsOf: (n) => testsOfUnit(mocks, n),
          go: (n) => { mainTab = 'mock'; activeMock = n; renderMockSection(); },
        });
        numbered({
          data: practicecs, max: completionMax.practicec, alias: 'practice c', container: 'practicec-tests',
          name: (n) => 'Practice C ' + n, testsOf: (n) => testsOfUnit(practicecs, n),
          go: (n) => { mainTab = 'practicec'; activePracticeC = n; renderPracticeCSection(); },
        });
        listed({
          data: othersData, name: 'Others', alias: 'others khac', container: 'others-tests',
          keys: OTHERS_ITEMS.filter((it) => it.key === 'listening' || it.key === 'reading'),
          go: (key) => { mainTab = 'others'; activeOthersItem = key; renderOthersSection(); },
        });
        listed({
          data: writings, name: 'Others · Writing', alias: 'others khac writing', container: 'writing-tests', keys: WRITING_TASKS,
          go: (key) => { mainTab = 'others'; activeOthersItem = 'writing'; activeWritingItem = key; renderOthersSection(); renderWritingSection(); },
        });
        listed({
          data: speakings, name: 'Others · Speaking', alias: 'others khac speaking', container: 'speaking-tests', keys: SPEAKING_PARTS,
          go: (key) => { mainTab = 'others'; activeOthersItem = 'speaking'; activeSpeakingItem = key; renderOthersSection(); renderSpeakingSection(); },
        });

        items.forEach((it) => {
          const r = it.rec;
          const parts = [];
          const hasVal = (v) => v !== undefined && v !== null && v !== '';
          if (hasVal(r.correct) && hasVal(r.total)) parts.push(r.correct + '/' + r.total);
          SKILLS.forEach((s) => { if (hasVal(r[s.key])) parts.push((SCORE_ABBR[s.key] || s.label) + ' ' + r[s.key]); });
          it.score = parts.join(' · ');
          it.title = plain(r.title);
          it.note = plain(r.note);
          it.has = !!(it.score || it.title || it.note || r.date);
        });
        return items;
      }

      /* Từ khóa khớp theo ĐẦU TỪ (gõ "he" ra "Hello…", không ra "nghe"); số khớp nguyên con số */
      function tokenRegex(tk) {
        const e = tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return /^\d+$/.test(tk)
          ? new RegExp('(^|[^0-9])(' + e + ')(?![0-9])', 'g')
          : new RegExp('(^|[^a-z0-9])(' + e + ')', 'g');
      }
      function hits(re, folded) { re.lastIndex = 0; return re.test(folded); }

      function runSearch(q) {
        const tokens = fold(q).split(/\s+/).filter(Boolean);
        if (!tokens.length) return { regs: [], list: [] };
        const regs = tokens.map(tokenRegex);
        const list = buildIndex().filter((it) => {
          const hay = fold([it.label, it.alias, it.title, it.note, it.rec.date].join(' '));
          return regs.every((re) => hits(re, hay));
        });
        list.sort((a, b) => (b.has ? 1 : 0) - (a.has ? 1 : 0));
        return { regs: regs, list: list };
      }

      function highlight(text, regs) {
        const raw = nfc(text);
        const f = fold(raw);
        const ranges = [];
        regs.forEach((re) => {
          re.lastIndex = 0;
          let m;
          while ((m = re.exec(f)) !== null) {
            const st = m.index + m[1].length;
            ranges.push([st, st + m[2].length]);
          }
        });
        if (!ranges.length) return escapeHtml(raw);
        ranges.sort((a, b) => a[0] - b[0]);
        const merged = [ranges[0].slice()];
        for (let i = 1; i < ranges.length; i++) {
          const last = merged[merged.length - 1];
          if (ranges[i][0] <= last[1]) last[1] = Math.max(last[1], ranges[i][1]);
          else merged.push(ranges[i].slice());
        }
        let out = '', pos = 0;
        merged.forEach((m) => {
          out += escapeHtml(raw.slice(pos, m[0])) + '<mark>' + escapeHtml(raw.slice(m[0], m[1])) + '</mark>';
          pos = m[1];
        });
        return out + escapeHtml(raw.slice(pos));
      }

      function snippet(note, regs) {
        const raw = nfc(note);
        if (raw.length <= 90) return raw;
        const f = fold(raw);
        let at = -1;
        regs.forEach((re) => {
          re.lastIndex = 0;
          const m = re.exec(f);
          if (m) { const p = m.index + m[1].length; if (at === -1 || p < at) at = p; }
        });
        const start = Math.max(0, (at === -1 ? 0 : at) - 25);
        return (start > 0 ? '…' : '') + raw.slice(start, start + 90) + (start + 90 < raw.length ? '…' : '');
      }

      const ICON = '<svg class="si-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
      let activeIdx = -1;

      function isOpen() { return resultsEl.style.display !== 'none'; }
      function closeDropdown() { resultsEl.style.display = 'none'; activeIdx = -1; }

      function setActive(i, scroll) {
        activeIdx = i;
        const rows = resultsEl.querySelectorAll('.si');
        rows.forEach((row, k) => row.classList.toggle('active', k === i));
        if (scroll && rows[i] && rows[i].scrollIntoView) rows[i].scrollIntoView({ block: 'nearest' });
      }

      function update() {
        const q = input.value;
        clearBtn.hidden = !q;
        if (!fold(q).trim()) { current = []; resultsEl.innerHTML = ''; closeDropdown(); return; }
        const res = runSearch(q);
        current = res.list.slice(0, MAX_RESULTS);
        resultsEl.style.display = '';
        if (!res.list.length) {
          resultsEl.innerHTML = '<div class="search-empty">Không tìm thấy bài nào khớp “' + escapeHtml(q.trim()) + '”</div>';
          activeIdx = -1;
          return;
        }
        resultsEl.innerHTML = current.map((it, i) => {
          const meta = it.rec.date || '';
          const noteHit = it.note && res.regs.some((re) => hits(re, fold(it.note)));
          return '<div class="si' + (it.has ? '' : ' is-empty') + '" role="option" data-si="' + i + '">' + ICON
            + '<div class="si-body"><div class="si-main">' + highlight(it.label + (it.title ? ' · ' + it.title : ''), res.regs) + '</div>'
            + (noteHit ? '<div class="si-note">' + highlight(snippet(it.note, res.regs), res.regs) + '</div>' : '') + '</div>'
            + (meta ? '<span class="si-meta">' + escapeHtml(meta) + '</span>' : '')
            + '</div>';
        }).join('') + (res.list.length > MAX_RESULTS
          ? '<div class="search-more">Còn ' + (res.list.length - MAX_RESULTS) + ' bài nữa, gõ thêm để lọc</div>' : '');
        setActive(0, false);
        resultsEl.scrollTop = 0;
      }

      function clearSearch() {
        input.value = '';
        update();
      }

      function openResult(i) {
        const it = current[i];
        if (!it) return;
        input.value = '';
        clearBtn.hidden = true;
        current = [];
        resultsEl.innerHTML = '';
        closeDropdown();
        input.blur();
        it.go();
        renderMainTabs();
        alignBar();
        const cont = document.getElementById(it.container);
        const card = cont && cont.children[it.idx];
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('search-flash');
          setTimeout(() => card.classList.remove('search-flash'), 2000);
        }
      }

      /* Căn thanh tìm kiếm nằm giữa mép trái nút YouPass Collect và mép phải nút Mock Test */
      const barEl = document.getElementById('search-bar');
      const tabsEl = document.getElementById('main-tabs');
      function alignBar() {
        if (!barEl || !tabsEl) return;
        barEl.style.marginLeft = '';
        barEl.style.width = '';
        if (window.innerWidth < 640 || tabsEl.scrollWidth > tabsEl.clientWidth + 1) return;
        const from = tabsEl.querySelector('[data-tab="youpass"]');
        const to = tabsEl.querySelector('[data-tab="mock"]');
        if (!from || !to) return;
        const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), base = barEl.getBoundingClientRect();
        if (!a.width || !b.width || b.right <= a.left) return;
        /* body đang dùng CSS zoom nên số đo từ trình duyệt phải chia lại cho hệ số zoom */
        const scale = (barEl.offsetWidth && base.width) ? base.width / barEl.offsetWidth : 1;
        barEl.style.marginLeft = Math.max(0, (a.left - base.left) / scale) + 'px';
        barEl.style.width = ((b.right - a.left) / scale) + 'px';
      }
      window.addEventListener('resize', alignBar);
      window.addEventListener('load', alignBar);
      let sizeObs = null;
      function watchTabs() {
        if (!window.ResizeObserver || !tabsEl) return;
        if (!sizeObs) sizeObs = new ResizeObserver(alignBar);
        sizeObs.disconnect();
        sizeObs.observe(tabsEl);
        tabsEl.querySelectorAll('.week-tab').forEach((el) => sizeObs.observe(el));
      }
      if (tabsEl) {
        new MutationObserver(() => { watchTabs(); alignBar(); }).observe(tabsEl, { childList: true });
        watchTabs();
      }
      if (document.fonts) {
        if (document.fonts.ready) document.fonts.ready.then(alignBar);
        if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', alignBar);
      }
      alignBar();

      input.addEventListener('input', update);
      input.addEventListener('focus', () => { if (input.value.trim()) update(); });
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
          ev.preventDefault();
          if (!isOpen()) { update(); return; }
          if (!current.length) return;
          const step = ev.key === 'ArrowDown' ? 1 : -1;
          setActive((activeIdx + step + current.length) % current.length, true);
        } else if (ev.key === 'Enter') {
          ev.preventDefault();
          if (current.length) openResult(activeIdx >= 0 ? activeIdx : 0);
        } else if (ev.key === 'Escape') {
          if (isOpen()) closeDropdown(); else clearSearch();
        }
      });
      clearBtn.addEventListener('click', () => { clearSearch(); input.focus(); });
      resultsEl.addEventListener('mousedown', (ev) => ev.preventDefault());
      resultsEl.addEventListener('mousemove', (ev) => {
        const row = ev.target.closest ? ev.target.closest('.si') : null;
        if (row) { const i = parseInt(row.dataset.si, 10); if (i !== activeIdx) setActive(i, false); }
      });
      resultsEl.addEventListener('click', (ev) => {
        const row = ev.target.closest ? ev.target.closest('.si') : null;
        if (row) openResult(parseInt(row.dataset.si, 10));
      });
      document.addEventListener('mousedown', (ev) => {
        if (barEl && !barEl.contains(ev.target)) closeDropdown();
      });
    })();
