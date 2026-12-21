/* Mục Vocabulary:
   - Thanh mục con kiểu sheet (thêm, xóa, đổi tên, đổi màu, sắp xếp).
   - Mỗi mục tạo được nhiều bảng và đổi tựa đề từng bảng.
   - Cấu trúc 15 cột chuẩn: ID (tự động), Vocabulary, Phonetic (tự động IPA), Part of Speech (8 lựa chọn),
     Meaning, Definition (tự động), Synonym (tự động), Antonym (tự động), Example, Word (= Meaning),
     Revision, Check (True/False), Process (10 ô tick), Complete (%), Bar (<40% đỏ, 40-80% vàng, >80% xanh lá).
   - Nhập dữ liệu từ file (.csv, .tsv, .txt, .xlsx) hoặc link Google Sheet.
   - Dữ liệu lưu ở khóa có tiền tố 'ielts-tracker-' để tự động sao lưu và đồng bộ. */
(function () {
  var root = document.getElementById('vocab-root');
  if (!root) return;

  var KEY = 'ielts-tracker-vocab';
  var ACTIVE_KEY = 'journal-vocab-active-tab';
  var XLSX_CDN = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js';

  var DEFAULT_TABS = [
    { id: 'speaking',     name: 'Speaking',     color: '#7F1D1D' },
    { id: 'sat',          name: 'SAT',          color: '#16A34A' },
    { id: 'ielts',        name: 'IELTS',        color: '#EF4444' },
    { id: 'reading',      name: 'Reading',      color: '#B4693E' },
    { id: 'writing',      name: 'Writing',      color: '#111827' },
    { id: 'v-act',        name: 'V-ACT',        color: '#2563EB' },
    { id: 'doc-hieu',     name: 'Đọc-hiểu',     color: '#FACC15' },
    { id: 'phrasal-verb', name: 'Phrasal verb', color: '#D946EF' },
    { id: 'preposition',  name: 'Preposition',  color: '#4F46E5' },
    { id: 'collocation',  name: 'Collocation',  color: '#F97316' },
    { id: 'idiom',        name: 'Idiom',        color: '#06B6D4' }
  ];

  var FALLBACK_IELTS_CATEGORIES = [
    { id: 'cam', name: 'Cambridge' },
    { id: 'vol', name: 'VOL' },
    { id: 'youpass', name: 'YouPass Collect' },
    { id: 'simtest', name: 'Simulation Test' },
    { id: 'actual', name: 'Actual Test' },
    { id: 'mock', name: 'Mock Test' },
    { id: 'practicec', name: 'Practice C' }
  ];

  function getIeltsCategories() {
    if (window.__ielts && Array.isArray(window.__ielts.ieltsCategories) && window.__ielts.ieltsCategories.length) {
      return window.__ielts.ieltsCategories.filter(function (category) {
        return category && typeof category.id === 'string' && typeof category.name === 'string' && category.id !== 'others';
      }).map(function (category) {
        return { id: category.id, name: category.name };
      });
    }

    return FALLBACK_IELTS_CATEGORIES.map(function (category) {
      return { id: category.id, name: category.name };
    });
  }

  function getIeltsCompletionKey(categoryId) {
    if (categoryId === 'youpass') return 'yplistening';
    if (categoryId === 'vol') return 'volpaper';
    return categoryId;
  }

  function getIeltsCompletionMax(categoryId) {
    var key = getIeltsCompletionKey(categoryId);
    try {
      var saved = JSON.parse(localStorage.getItem(IELTS_COMPLETION_MAX_KEY) || '{}');
      if (key === 'volpaper') {
        if (typeof saved.volpaper === 'number') return saved.volpaper;
        if (typeof saved.vol === 'number') return saved.vol;
      }
      if (typeof saved[key] === 'number') return saved[key];
    } catch (e) { /* bỏ qua dữ liệu lỗi */ }
    return DEFAULT_IELTS_COMPLETION_MAX[categoryId] || 10;
  }

  function adjustIeltsCompletionMax(categoryId, delta) {
    var key = getIeltsCompletionKey(categoryId);
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(IELTS_COMPLETION_MAX_KEY) || '{}') || {}; } catch (e) { saved = {}; }
    var current = getIeltsCompletionMax(categoryId);
    var next = Math.max(1, current + delta);
    saved[key] = next;
    try { localStorage.setItem(IELTS_COMPLETION_MAX_KEY, JSON.stringify(saved)); } catch (e) { /* bỏ qua */ }
  }

  function getIeltsCompletionActive(categoryId) {
    try {
      var saved = JSON.parse(localStorage.getItem(IELTS_COMPLETION_ACTIVE_KEY) || '{}') || {};
      var n = parseInt(saved[categoryId], 10);
      if (n > 0) return n;
    } catch (e) { /* bỏ qua */ }
    return 1;
  }

  function setIeltsCompletionActive(categoryId, number) {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(IELTS_COMPLETION_ACTIVE_KEY) || '{}') || {}; } catch (e) { saved = {}; }
    saved[categoryId] = number;
    try { localStorage.setItem(IELTS_COMPLETION_ACTIVE_KEY, JSON.stringify(saved)); } catch (e) { /* bỏ qua */ }
  }

  function getIeltsCompletionStatus(categoryId, number) {
    var tab = state.tabs[findTabIndex('ielts')];
    return {
      done: !!(state.ieltsDone && state.ieltsDone[categoryId + ':' + number]),
      hasData: !!tab && tab.tables.some(function (tbl) {
        return tbl.ieltsCategory === categoryId && tbl.ieltsUnit === number && tbl.rows.some(rowHasWord);
      })
    };
  }

  function getIeltsUnit() {
    return Math.min(getIeltsCompletionActive(activeIeltsCategory), getIeltsCompletionMax(activeIeltsCategory));
  }

  function renderIeltsActionsHtml() {
    var unit = getIeltsUnit();
    var category = IELTS_CATEGORIES.filter(function (c) { return c.id === activeIeltsCategory; })[0];
    var done = getIeltsCompletionStatus(activeIeltsCategory, unit).done;
    return '<div class="vol-actions">'
      + '<button type="button" class="week-tab action-add" data-vb="create-table">+ Thêm bảng</button>'
      + '<button type="button" class="week-tab action-end" data-vb="toggle-ielts-done">'
      + (done ? 'Mở lại ' : 'Kết thúc ') + esc(category ? category.name : '') + ' ' + unit + '</button>'
      + '</div>';
  }

  function renderIeltsCompletionHtml() {
    var max = getIeltsCompletionMax(activeIeltsCategory);
    var active = getIeltsCompletionActive(activeIeltsCategory);
    if (active > max) active = max;
    var cells = '';
    for (var n = 1; n <= max; n++) {
      var status = getIeltsCompletionStatus(activeIeltsCategory, n);
      var fill = status.done
        ? 'background:var(--success);border-color:var(--success);color:#fff;'
        : status.hasData
          ? 'background:var(--pending);border-color:var(--pending);color:#fff;'
          : '';
      cells += '<div class="summary-cell">'
        + '<div class="summary-badge" data-vb="select-ielts-completion" data-category="' + esc(activeIeltsCategory) + '" data-number="' + n + '" style="cursor:pointer;' + fill + (n === active ? 'box-shadow:0 0 0 2px var(--accent);' : '') + '">'
        + (status.done ? '✓' : n) + '</div></div>';
    }
    return '<div class="card week-summary vocab-ielts-completion">'
      + '<div class="week-summary-head"><span style="color:var(--ink-muted)">Hoàn thành</span>'
      + '<div style="display:flex;gap:6px;align-items:center;">'
      + '<button type="button" class="completion-adjust-btn" data-vb="dec-ielts-completion" data-category="' + esc(activeIeltsCategory) + '" title="Bớt 1 ô số">−</button>'
      + '<button type="button" class="completion-adjust-btn" data-vb="inc-ielts-completion" data-category="' + esc(activeIeltsCategory) + '" title="Thêm 1 ô số">+</button>'
      + '</div></div>'
      + '<div class="circle-wrap-grid" style="grid-template-columns:repeat(' + max + ',minmax(0,1fr));">' + cells + '</div>'
      + '</div>';
  }

  function normalizeLegacyIeltsCategory(id) {
    var legacy = {
      cambridge: 'cam',
      vol: 'vol',
      youpass: 'youpass',
      simtest: 'simtest',
      actual: 'actual',
      mock: 'mock',
      practicec: 'practicec'
    };
    return legacy[id] || id || '';
  }

  var IELTS_CATEGORIES = getIeltsCategories();
  var IELTS_CATEGORY_KEY = 'journal-vocab-ielts-category';
  var IELTS_COMPLETION_MAX_KEY = 'ielts-tracker-completion-max';
  var IELTS_COMPLETION_ACTIVE_KEY = 'journal-vocab-ielts-completion-active';

  var DEFAULT_IELTS_COMPLETION_MAX = {
    cam: 21,
    vol: 10,
    youpass: 10,
    simtest: 3,
    actual: 6,
    mock: 20,
    practicec: 3
  };

  var COLOR_PALETTE = [
    '#7F1D1D', '#EF4444', '#F97316', '#B4693E',
    '#FACC15', '#16A34A', '#06B6D4', '#2563EB',
    '#4F46E5', '#D946EF', '#111827', '#6B7690',
    '#46e0e5ff', '#46e55bff', '#ff72d0ff', '#e5ff00ff'
  ];

  var POS_OPTIONS = [
    { value: 'Noun',         bg: '#DBEAFE', fg: '#1D4ED8' },
    { value: 'Verb',         bg: '#EDE9FE', fg: '#6D28D9' },
    { value: 'Adjective',    bg: '#FEE2E2', fg: '#B91C1C' },
    { value: 'Adverb',       bg: '#ECFCCB', fg: '#3F6212' },
    { value: 'Word family',  bg: '#CCFBF1', fg: '#0F766E' },
    { value: 'Idiom',        bg: '#FEF3C7', fg: '#92400E' },
    { value: 'Phrasal verb', bg: '#E5E7EB', fg: '#374151' },
    { value: 'Phrase',       bg: '#F87171', fg: '#111827' }
  ];

  var state = loadState();
  var undoStack = [];
  var MAX_UNDO = 60;
  var lastSavedJson = JSON.stringify(state);

  function pushUndoSnapshot() {
    if (!lastSavedJson) return;
    if (undoStack.length && undoStack[undoStack.length - 1] === lastSavedJson) return;
    undoStack.push(lastSavedJson);
    if (undoStack.length > MAX_UNDO) undoStack.shift();
  }

  function undoLastAction() {
    if (!undoStack.length) return false;
    var prevJson = undoStack.pop();
    try {
      var parsed = JSON.parse(prevJson);
      if (parsed && Array.isArray(parsed.tabs)) {
        state = parsed;
        lastSavedJson = prevJson;
        localStorage.setItem(KEY, prevJson);
        menuState = null;
        posMenuState = null;
        editingId = null;
        editingTableId = null;
        mergeModeTid = null;
        mergeSelected = {};
        render();
        return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }
  var activeId = loadActiveId();
  var activeIeltsCategory = loadActiveIeltsCategory();
  var menuState = null;       /* { id, left, top } */
  var posMenuState = null;    /* { tid, rowIdx, left, top } */
  var listOpen = false;       /* danh sách nhảy nhanh các mục */
  var addOpen = false;
  var addColor = COLOR_PALETTE[7];
  var editingId = null;       /* id mục đang đổi tên */
  var editingTableId = null;  /* id bảng đang đổi tựa đề */
  var filterQueries = {};     /* { [tableId]: string } */
  var importModal = null;
  var dictCache = {};         /* cache tra từ trong phiên */
  var lookupTimers = {};      /* debounce timer theo tid:rowIdx */
  var lookupSeq = {};         /* tránh ghi đè kết quả cũ nếu người dùng đã sửa sang từ khác */
  var batchLookupTid = null;
  var mergeModeTid = null;    /* id bảng đang ở chế độ gộp cột ID */
  var mergeSelected = {};     /* { [rowIdx]: true } các dòng được chọn để gộp ID */
  var colResize = null;       /* { tid, col, table, startX, startWidth } */
  var columnMenuTid = null;   /* id bảng đang mở menu ẩn/hiện cột */
  var draggedTableId = null;
  var tableDragPointer = null;

  var VOCAB_COLUMNS = [
    { id: 'id', label: 'ID' },
    { id: 'vocabulary', label: 'Vocabulary' },
    { id: 'phonetic', label: 'Phonetic' },
    { id: 'pos', label: 'Part of Speech' },
    { id: 'meaning', label: 'Meaning' },
    { id: 'definition', label: 'Definition' },
    { id: 'synonym', label: 'Synonym' },
    { id: 'antonym', label: 'Antonym' },
    { id: 'example', label: 'Example' },
    { id: 'word', label: 'Word' },
    { id: 'revision', label: 'Revision' },
    { id: 'check', label: 'Check' },
    { id: 'process', label: 'Process' },
    { id: 'pct', label: 'Complete' },
    { id: 'bar', label: 'Bar' },
    { id: 'action', label: 'Nút xóa' }
  ];

  function emptyProcess() {
    return [false, false, false, false, false, false, false, false, false, false];
  }

  function createEmptyRow() {
    return {
      vocabulary: '',
      phonetic: '',
      pos: '',
      meaning: '',
      definition: '',
      synonym: '',
      antonym: '',
      example: '',
      revision: '',
      process: emptyProcess(),
      mergeWithPrev: false
    };
  }

  function getPosOptions() {
    var options = POS_OPTIONS.slice();
    var custom = state && Array.isArray(state.customPosOptions) ? state.customPosOptions : [];
    custom.forEach(function (value) {
      var name = String(value || '').trim();
      if (!name) return;
      var exists = options.some(function (opt) {
        return opt.value.toLowerCase() === name.toLowerCase();
      });
      if (!exists) options.push({ value: name, bg: '#DBEAFE', fg: '#1D4ED8' });
    });
    return options;
  }

  function normalizePos(val) {
    var s = String(val == null ? '' : val).trim();
    if (!s) return '';
    var options = getPosOptions();
    for (var i = 0; i < options.length; i++) {
      if (options[i].value.toLowerCase() === s.toLowerCase()) return options[i].value;
    }
    var low = s.toLowerCase();
    if (low === 'n' || low === 'n.') return 'Noun';
    if (low === 'v' || low === 'v.') return 'Verb';
    if (low === 'adj' || low === 'adj.') return 'Adjective';
    if (low === 'adv' || low === 'adv.') return 'Adverb';
    if (low === 'wordfamily' || low === 'word-family') return 'Word family';
    if (low === 'phrasal' || low === 'phrase') return 'Phrase';
    return s;
  }

  function sanitizeProcess(arr) {
    var out = emptyProcess();
    if (Array.isArray(arr)) {
      for (var i = 0; i < 10; i++) out[i] = !!arr[i];
    } else if (typeof arr === 'number' && !isNaN(arr)) {
      var cnt = Math.max(0, Math.min(10, Math.round(arr)));
      for (var k = 0; k < cnt; k++) out[k] = true;
    }
    return out;
  }

  function sanitizeRow(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return createEmptyRow();
    var cleanRow = {
      vocabulary: String(r.vocabulary == null ? '' : r.vocabulary),
      phonetic:   String(r.phonetic == null ? '' : r.phonetic),
      pos:        normalizePos(r.pos),
      meaning:    String(r.meaning == null ? '' : r.meaning),
      definition: String(r.definition == null ? '' : r.definition),
      synonym:    String(r.synonym == null ? '' : r.synonym),
      antonym:    String(r.antonym == null ? '' : r.antonym),
      example:    String(r.example == null ? '' : r.example),
      revision:   String(r.revision == null ? '' : r.revision),
      process:    sanitizeProcess(r.process),
      mergeWithPrev: !!r.mergeWithPrev
    };
    var cleanSrs = sanitizeSrs(r.srs);
    if (cleanSrs) cleanRow.srs = cleanSrs;
    return cleanRow;
  }

  function cloneDefaults() {
    return DEFAULT_TABS.map(function (t) {
      return { id: t.id, name: t.name, color: t.color, tables: [] };
    });
  }

  function makeTableId() {
    return 'tbl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function mapLegacyArrayRows(headers, arrRows) {
    return arrRows.map(function (arr) {
      var row = createEmptyRow();
      var mapped = mapRowByHeaders(headers, arr);
      return sanitizeRow(mapped || row);
    });
  }

  function sanitizeTable(tbl, idx) {
    var rows = [];
    if (tbl && Array.isArray(tbl.rows)) {
      if (tbl.rows.length && Array.isArray(tbl.rows[0])) {
        rows = mapLegacyArrayRows(Array.isArray(tbl.headers) ? tbl.headers : [], tbl.rows);
      } else {
        rows = tbl.rows.map(sanitizeRow);
      }
    }
    if (rows[0]) rows[0].mergeWithPrev = false;
    var columnWidths = {};
    if (tbl && tbl.columnWidths && typeof tbl.columnWidths === 'object' && !Array.isArray(tbl.columnWidths)) {
      Object.keys(tbl.columnWidths).forEach(function (col) {
        var width = parseInt(tbl.columnWidths[col], 10);
        if (!isNaN(width) && width >= 30) columnWidths[col] = width;
      });
    }
    var hiddenColumns = {};
    if (tbl && tbl.hiddenColumns && typeof tbl.hiddenColumns === 'object' && !Array.isArray(tbl.hiddenColumns)) {
      Object.keys(tbl.hiddenColumns).forEach(function (col) {
        if (tbl.hiddenColumns[col]) hiddenColumns[col] = true;
      });
    }
    return {
      id: (tbl && typeof tbl.id === 'string' && tbl.id) ? tbl.id : ('tbl-' + (idx + 1)),
      title: (tbl && typeof tbl.title === 'string' && tbl.title.trim()) ? tbl.title : ('Bảng ' + (idx + 1)),
      rows: rows,
      columnWidths: columnWidths,
      hiddenColumns: hiddenColumns,
      collapsed: !!(tbl && tbl.collapsed),
      ieltsCategory: (tbl && typeof tbl.ieltsCategory === 'string') ? tbl.ieltsCategory : '',
      ieltsUnit: (tbl && parseInt(tbl.ieltsUnit, 10) > 0) ? parseInt(tbl.ieltsUnit, 10) : 1
    };
  }

  function sanitizeTab(t, idx) {
    var tables = [];
    if (Array.isArray(t.tables)) {
      tables = t.tables.map(sanitizeTable);
    } else if ((Array.isArray(t.headers) && t.headers.length) || (Array.isArray(t.rows) && t.rows.length)) {
      tables = [sanitizeTable({ id: 'tbl-1', title: 'Bảng 1', headers: t.headers, rows: t.rows }, 0)];
    }
    if (t.id === 'ielts') {
      var validCategories = IELTS_CATEGORIES.map(function (category) { return category.id; });
      tables.forEach(function (table) {
        var categoryId = normalizeLegacyIeltsCategory(table.ieltsCategory);
        table.ieltsCategory = validCategories.indexOf(categoryId) !== -1
          ? categoryId
          : (IELTS_CATEGORIES[0] ? IELTS_CATEGORIES[0].id : '');
      });
    }
    return {
      id: t.id,
      name: t.name,
      color: typeof t.color === 'string' && t.color ? t.color : COLOR_PALETTE[idx % COLOR_PALETTE.length],
      tables: tables
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tabs)) {
          var tabs = parsed.tabs
            .filter(function (t) { return t && typeof t.id === 'string' && typeof t.name === 'string'; })
            .map(sanitizeTab);
          var customPosOptions = Array.isArray(parsed.customPosOptions)
            ? parsed.customPosOptions.map(function (value) {
                var v = String(value || '').trim();
                return v.toLowerCase() === 'phrasal' ? 'Phrase' : v;
              })
              .filter(function (value, index, arr) {
                return value && arr.indexOf(value) === index;
              })
            : [];
          return { tabs: tabs, customPosOptions: customPosOptions, ieltsDone: parsed.ieltsDone || {} };
        }
      }
    } catch (e) { /* bỏ qua dữ liệu lỗi */ }
    return { tabs: cloneDefaults(), customPosOptions: [], ieltsDone: {} };
  }

  function saveState(skipUndo) {
    try {
      var json = JSON.stringify(state);
      if (json !== lastSavedJson) {
        if (!skipUndo) pushUndoSnapshot();
        lastSavedJson = json;
      }
      localStorage.setItem(KEY, json);
      return true;
    } catch (e) {
      console.error(e);
      alert('Không lưu được dữ liệu (bộ nhớ trình duyệt đầy).');
      return false;
    }
  }

  function loadActiveId() {
    try {
      var saved = localStorage.getItem(ACTIVE_KEY);
      if (saved && findTabIndex(saved) !== -1) return saved;
    } catch (e) { /* bỏ qua */ }
    return state.tabs.length ? state.tabs[0].id : null;
  }

  function saveActiveId(id) {
    activeId = id;
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch (e) { /* bỏ qua */ }
  }

  function loadActiveIeltsCategory() {
    try {
      var saved = localStorage.getItem(IELTS_CATEGORY_KEY);
      var normalized = normalizeLegacyIeltsCategory(saved);
      if (IELTS_CATEGORIES.some(function (category) { return category.id === normalized; })) return normalized;
    } catch (e) { /* bỏ qua */ }
    return IELTS_CATEGORIES[0] ? IELTS_CATEGORIES[0].id : '';
  }

  function saveActiveIeltsCategory(id) {
    activeIeltsCategory = id;
    try {
      localStorage.setItem(IELTS_CATEGORY_KEY, id);
    } catch (e) { /* bỏ qua */ }
  }

  function getIeltsCategoryName(id) {
    for (var i = 0; i < IELTS_CATEGORIES.length; i++) {
      if (IELTS_CATEGORIES[i].id === id) return IELTS_CATEGORIES[i].name;
    }
    return 'Cambridge';
  }

  function findTabIndex(id) {
    for (var i = 0; i < state.tabs.length; i++) {
      if (state.tabs[i].id === id) return i;
    }
    return -1;
  }

  function findTableIndex(tab, tableId) {
    if (!tab || !tab.tables) return -1;
    for (var i = 0; i < tab.tables.length; i++) {
      if (tab.tables[i].id === tableId) return i;
    }
    return -1;
  }

  function ensureActiveTab() {
    if (!state.tabs.length) {
      saveActiveId(null);
      return null;
    }
    var idx = findTabIndex(activeId);
    if (idx === -1) {
      saveActiveId(state.tabs[0].id);
      return state.tabs[0];
    }
    return state.tabs[idx];
  }

  function makeId(name) {
    var base = String(name || 'muc')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'muc';
    var candidate = base;
    var n = 2;
    while (findTabIndex(candidate) !== -1) {
      candidate = base + '-' + n;
      n++;
    }
    return candidate;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function nextDefaultColor() {
    var used = {};
    state.tabs.forEach(function (t) { used[t.color.toLowerCase()] = true; });
    for (var i = 0; i < COLOR_PALETTE.length; i++) {
      if (!used[COLOR_PALETTE[i].toLowerCase()]) return COLOR_PALETTE[i];
    }
    return COLOR_PALETTE[state.tabs.length % COLOR_PALETTE.length];
  }

  function zoomScale(el) {
    if (!el || !el.offsetWidth) return 1;
    var r = el.getBoundingClientRect();
    return r.width ? r.width / el.offsetWidth : 1;
  }

  /* ===== Tính toán Check, Process, Complete, Bar ===== */
  function computeCheck(row) {
    var v = String(row.vocabulary || '').trim();
    var r = String(row.revision || '').trim();
    if (!v && !r) return null;
    return v !== '' && v.toLowerCase() === r.toLowerCase();
  }

  function computeCompletePct(row) {
    var p = Array.isArray(row.process) ? row.process : [];
    var cnt = 0;
    for (var i = 0; i < 10; i++) {
      if (p[i]) cnt++;
    }
    return cnt * 10;
  }

  function barColorForPct(pct) {
    if (pct < 40) return '#EF4444';   /* Đỏ < 40% */
    if (pct <= 80) return '#EAB308';  /* Vàng 40% - 80% */
    return '#16A34A';                 /* Xanh lá > 80% */
  }

  function renderCheckBadgeHtml(row) {
    var chk = computeCheck(row);
    if (chk === null) return '<span class="vocab-check-empty">—</span>';
    return chk
      ? '<span class="vocab-check-badge is-true">True</span>'
      : '<span class="vocab-check-badge is-false">False</span>';
  }

  function renderBarHtml(pct) {
    var color = barColorForPct(pct);
    var segs = '';
    for (var i = 0; i < 5; i++) {
      var segFill = Math.max(0, Math.min(100, ((pct - i * 20) / 20) * 100));
      segs += '<span class="vocab-bar-seg" style="border-color:' + color + ';">'
        + '<span class="vocab-bar-seg-fill" style="width:' + segFill + '%; background:' + color + ';"></span>'
        + '</span>';
    }
    return '<div class="vocab-bar-wrap" title="' + pct + '%">' + segs + '</div>';
  }

  function posStyle(val) {
    var options = getPosOptions();
    for (var i = 0; i < options.length; i++) {
      if (options[i].value === val) return options[i];
    }
    return null;
  }

  function renderPosCellHtml(val) {
    if (!val) return '<span class="vocab-pos-placeholder">Chọn…</span>';
    var st = posStyle(val);
    if (!st) return '<span class="vocab-pos-chip">' + esc(val) + '</span>';
    return '<span class="vocab-pos-chip" style="background:' + st.bg + '; color:' + st.fg + ';">' + esc(st.value) + '</span>';
  }

  /* ===== Tra từ điển tự động (IPA, Definition, Synonym, Antonym) ===== */
  function uniqueList(arr) {
    var seen = {};
    var out = [];
    (arr || []).forEach(function (w) {
      var s = String(w || '').trim();
      var k = s.toLowerCase();
      if (s && !seen[k]) {
        seen[k] = true;
        out.push(s);
      }
    });
    return out;
  }

  function stripHtmlTags(html) {
    if (!html) return '';
    var tmp = document.createElement('div');
    tmp.innerHTML = String(html);
    return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function cleanLookupQuery(rawWord) {
    return String(rawWord || '')
      .replace(/\(.*?\)/g, ' ')
      .replace(/\[.*?\]/g, ' ')
      .replace(/[=→].*$/, '')
      .replace(/(somebody|something|sb|sth|oneself)/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function candidateQueries(word) {
    var list = [];
    var add = function (w) {
      w = String(w || '').trim().toLowerCase();
      if (w && list.indexOf(w) === -1) list.push(w);
    };
    add(word);
    var cleaned = cleanLookupQuery(word);
    add(cleaned);
    if (cleaned.indexOf('to ') === 0) add(cleaned.slice(3).trim());
    // Morphological stem fallbacks for inflected forms (e.g., bowing -> bow, unstreamed -> stream)
    var base = cleaned.indexOf('to ') === 0 ? cleaned.slice(3).trim() : cleaned;
    if (base && base.indexOf(' ') === -1) {
      if (/ies$/.test(base) && base.length > 4) add(base.slice(0, -3) + 'y');
      if (/ied$/.test(base) && base.length > 4) add(base.slice(0, -3) + 'y');
      if (/ing$/.test(base) && base.length > 5) {
        add(base.slice(0, -3));
        add(base.slice(0, -3) + 'e');
      }
      if (/ed$/.test(base) && base.length > 4) {
        add(base.slice(0, -2));
        add(base.slice(0, -1));
      }
      if (/ly$/.test(base) && base.length > 5) {
        add(base.slice(0, -2));
        if (/ally$/.test(base)) add(base.slice(0, -4));
      }
      if (/s$/.test(base) && !/ss$/.test(base) && base.length > 4) {
        add(base.slice(0, -1));
        if (/es$/.test(base)) add(base.slice(0, -2));
      }
      if (/^un[a-z]{4,}/.test(base)) {
        var noUn = base.slice(2);
        add(noUn);
        if (/ed$/.test(noUn)) { add(noUn.slice(0, -2)); add(noUn.slice(0, -1)); }
        if (/ing$/.test(noUn)) { add(noUn.slice(0, -3)); add(noUn.slice(0, -3) + 'e'); }
      }
    }
    return list;
  }

  function arpabetToIpa(arpa) {
    if (!arpa) return '';
    var map = {
      AA: 'ɑː', AE: 'æ', AH: 'ʌ', AO: 'ɔː', AW: 'aʊ', AY: 'aɪ',
      B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', EH: 'e', ER: 'ɜːr',
      EY: 'eɪ', F: 'f', G: 'ɡ', HH: 'h', IH: 'ɪ', IY: 'iː',
      JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ',
      OW: 'oʊ', OY: 'ɔɪ', P: 'p', R: 'r', S: 's', SH: 'ʃ',
      T: 't', TH: 'θ', UH: 'ʊ', UW: 'uː', V: 'v', W: 'w',
      Y: 'j', Z: 'z', ZH: 'ʒ'
    };
    var tokens = String(arpa).trim().split(/\s+/);
    var out = '';
    tokens.forEach(function (tok) {
      var m = tok.match(/^([A-Z]+)([012])?$/);
      if (!m) return;
      var sym = map[m[1]] || m[1].toLowerCase();
      var stress = m[2];
      if (stress === '1') out += 'ˈ';
      else if (stress === '2') out += 'ˌ';
      if (m[1] === 'AH' && stress === '0') sym = 'ə';
      if (m[1] === 'ER' && stress === '0') sym = 'ər';
      out += sym;
    });
    return out ? '/' + out + '/' : '';
  }

  async function fetchFromDictionaryApi(q, out) {
    try {
      var res = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(q));
      if (!res.ok) return;
      var data = await res.json();
      if (!Array.isArray(data) || !data.length) return;
      var entry = data[0];
      if (!out.phonetic) {
        if (entry.phonetic) out.phonetic = entry.phonetic;
        else if (Array.isArray(entry.phonetics)) {
          for (var i = 0; i < entry.phonetics.length; i++) {
            if (entry.phonetics[i] && entry.phonetics[i].text) {
              out.phonetic = entry.phonetics[i].text;
              break;
            }
          }
        }
      }
      var defs = [];
      var syns = out.synonym ? out.synonym.split(', ') : [];
      var ants = out.antonym ? out.antonym.split(', ') : [];
      (entry.meanings || []).forEach(function (m) {
        if (Array.isArray(m.synonyms)) syns = syns.concat(m.synonyms);
        if (Array.isArray(m.antonyms)) ants = ants.concat(m.antonyms);
        (m.definitions || []).forEach(function (d) {
          if (d && d.definition && defs.length < 1) defs.push(d.definition);
          if (d && Array.isArray(d.synonyms)) syns = syns.concat(d.synonyms);
          if (d && Array.isArray(d.antonyms)) ants = ants.concat(d.antonyms);
        });
      });
      if (!out.definition && defs[0]) out.definition = defs[0];
      if (syns.length) out.synonym = uniqueList(syns).slice(0, 4).join(', ');
      if (ants.length) out.antonym = uniqueList(ants).slice(0, 4).join(', ');
    } catch (e) { /* bỏ qua */ }
  }

  async function fetchFromWiktionary(q, out) {
    try {
      var res = await fetch('https://en.wiktionary.org/api/rest_v1/page/definition/' + encodeURIComponent(q));
      if (res.ok) {
        var data = await res.json();
        var enList = data && data.en;
        if (Array.isArray(enList) && enList.length && !out.definition) {
          for (var i = 0; i < enList.length; i++) {
            var defs = enList[i] && enList[i].definitions;
            if (Array.isArray(defs) && defs.length) {
              for (var j = 0; j < defs.length; j++) {
                var cleanDef = stripHtmlTags(defs[j] && defs[j].definition);
                if (cleanDef) {
                  out.definition = cleanDef;
                  break;
                }
              }
            }
            if (out.definition) break;
          }
        }
      }
    } catch (e) { /* bỏ qua */ }

    if (!out.phonetic) {
      try {
        var wRes = await fetch('https://en.wiktionary.org/w/api.php?action=parse&page=' + encodeURIComponent(q) + '&prop=text&format=json&origin=*');
        if (wRes.ok) {
          var wJson = await wRes.json();
          var html = wJson && wJson.parse && wJson.parse.text && wJson.parse.text['*'];
          if (html) {
            var m = html.match(/<span class="IPA"[^>]*>(\/[^<]+\/|\[[^\]]+\])<\/span>/);
            if (m && m[1]) out.phonetic = m[1].trim();
          }
        }
      } catch (e) { /* bỏ qua */ }
    }
  }

  async function fetchFromDatamuse(q, out) {
    var enc = encodeURIComponent(q);
    var tasks = [];
    if (!out.synonym) {
      tasks.push(
        fetch('https://api.datamuse.com/words?rel_syn=' + enc + '&max=6')
          .then(function (r) { return r.ok ? r.json() : []; })
          .then(function (arr) {
            if (Array.isArray(arr) && arr.length) {
              out.synonym = uniqueList(arr.map(function (x) { return x.word; })).slice(0, 4).join(', ');
            }
          }).catch(function () {})
      );
    }
    if (!out.antonym) {
      tasks.push(
        fetch('https://api.datamuse.com/words?rel_ant=' + enc + '&max=6')
          .then(function (r) { return r.ok ? r.json() : []; })
          .then(function (arr) {
            if (Array.isArray(arr) && arr.length) {
              out.antonym = uniqueList(arr.map(function (x) { return x.word; })).slice(0, 4).join(', ');
            }
          }).catch(function () {})
      );
    }
    if (!out.definition || !out.phonetic) {
      tasks.push(
        fetch('https://api.datamuse.com/words?sp=' + enc + '&md=dr&ipa=1&max=3')
          .then(function (r) { return r.ok ? r.json() : []; })
          .then(function (arr) {
            if (!Array.isArray(arr) || !arr.length) return;
            var hit = null;
            for (var i = 0; i < arr.length; i++) {
              if (arr[i] && String(arr[i].word || '').toLowerCase() === q) { hit = arr[i]; break; }
            }
            if (!hit) hit = arr[0];
            if (!out.definition && hit && Array.isArray(hit.defs) && hit.defs.length) {
              out.definition = String(hit.defs[0]).replace(/^[a-z]+\t/i, '').trim();
            }
            if (!out.phonetic && hit && Array.isArray(hit.tags)) {
              for (var t = 0; t < hit.tags.length; t++) {
                if (String(hit.tags[t]).indexOf('ipa_pron:') === 0) {
                  var ipaVal = String(hit.tags[t]).slice(9).trim();
                  if (ipaVal) {
                    out.phonetic = ipaVal.charAt(0) === '/' ? ipaVal : '/' + ipaVal + '/';
                    break;
                  }
                }
              }
              if (!out.phonetic) {
                for (var p = 0; p < hit.tags.length; p++) {
                  if (String(hit.tags[p]).indexOf('pron:') === 0) {
                    out.phonetic = arpabetToIpa(String(hit.tags[p]).slice(5));
                    break;
                  }
                }
              }
            }
          }).catch(function () {})
      );
    }
    if (!out.synonym) {
      tasks.push(
        fetch('https://api.datamuse.com/words?ml=' + enc + '&max=6')
          .then(function (r) { return r.ok ? r.json() : []; })
          .then(function (arr) {
            if (!out.synonym && Array.isArray(arr) && arr.length) {
              var filtered = arr.map(function (x) { return x.word; }).filter(function (w) {
                return w && w.toLowerCase() !== q;
              });
              if (filtered.length) out.synonym = uniqueList(filtered).slice(0, 4).join(', ');
            }
          }).catch(function () {})
      );
    }
    if (tasks.length) await Promise.all(tasks);
  }

  async function lookupWord(rawWord) {
    var word = String(rawWord || '').trim().toLowerCase();
    if (!word) return null;
    if (dictCache[word]) return dictCache[word];

    var out = { phonetic: '', definition: '', synonym: '', antonym: '' };
    var queries = candidateQueries(word);
    var primary = queries[0] || word;

    // 1. Tra đồng thời các nguồn chính cho từ/cụm từ gốc
    await Promise.all([
      fetchFromDictionaryApi(primary, out),
      fetchFromWiktionary(primary, out),
      fetchFromDatamuse(primary, out)
    ]);

    // 2. Nếu vẫn còn ô trống (ví dụ dạng chia thì, trạng từ -ly, tiền tố un-, cụm từ...), thử tiếp các biến thể chuẩn hóa
    for (var i = 1; i < queries.length; i++) {
      if (out.phonetic && out.definition && out.synonym && out.antonym) break;
      var alt = queries[i];
      await Promise.all([
        (!out.phonetic || !out.definition || !out.synonym || !out.antonym) ? fetchFromDictionaryApi(alt, out) : Promise.resolve(),
        (!out.phonetic || !out.definition) ? fetchFromWiktionary(alt, out) : Promise.resolve(),
        (!out.phonetic || !out.definition || !out.synonym || !out.antonym) ? fetchFromDatamuse(alt, out) : Promise.resolve()
      ]);
    }

    // 3. Nếu là cụm từ mà vẫn thiếu phiên âm IPA, ghép phiên âm từng từ thành phần
    if (!out.phonetic && primary.indexOf(' ') !== -1) {
      var parts = primary.split(/\s+/).filter(Boolean);
      if (parts.length > 1 && parts.length <= 6) {
        var partIpas = await Promise.all(parts.map(async function (part) {
          var sub = { phonetic: '', definition: '', synonym: '', antonym: '' };
          await fetchFromDictionaryApi(part, sub);
          if (!sub.phonetic) await fetchFromDatamuse(part, sub);
          return sub.phonetic ? sub.phonetic.replace(/^\/|\/$/g, '').trim() : '';
        }));
        if (partIpas.every(Boolean)) {
          out.phonetic = '/' + partIpas.join(' ') + '/';
        }
      }
    }

    dictCache[word] = out;
    return out;
  }

  function autoResizeCellTextarea(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    el.style.height = Math.max(28, el.scrollHeight) + 'px';
  }

  function autoResizeAllCellTextareas(scopeEl) {
    var container = scopeEl || root;
    var areas = container.querySelectorAll('textarea.vocab-cell-input');
    for (var i = 0; i < areas.length; i++) {
      autoResizeCellTextarea(areas[i]);
    }
  }

  function applyAutoLookupToRowDom(tid, rowIdx, row) {
    var tr = root.querySelector('tr[data-tid="' + tid + '"][data-r="' + rowIdx + '"]');
    if (!tr) return;
    ['phonetic', 'definition', 'synonym', 'antonym'].forEach(function (field) {
      var el = tr.querySelector('[data-vb-field="' + field + '"]');
      if (el && document.activeElement !== el) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.value = row[field];
          autoResizeCellTextarea(el);
        } else {
          el.textContent = row[field];
        }
      }
    });
  }

  function triggerRowLookup(tid, rowIdx, forceAllFields) {
    var key = tid + ':' + rowIdx;
    var tab = ensureActiveTab();
    var tIdx = findTableIndex(tab, tid);
    if (tIdx === -1 || !tab.tables[tIdx].rows[rowIdx]) return;
    var row = tab.tables[tIdx].rows[rowIdx];
    var word = String(row.vocabulary || '').trim();
    if (!word) return;

    var seq = (lookupSeq[key] || 0) + 1;
    lookupSeq[key] = seq;

    var tr = root.querySelector('tr[data-tid="' + tid + '"][data-r="' + rowIdx + '"]');
    if (tr) tr.classList.add('is-looking-up');

    lookupWord(word).then(function (info) {
      var curTr = root.querySelector('tr[data-tid="' + tid + '"][data-r="' + rowIdx + '"]');
      if (curTr) curTr.classList.remove('is-looking-up');
      if (lookupSeq[key] !== seq || !info) return;
      var curTab = ensureActiveTab();
      var curTIdx = findTableIndex(curTab, tid);
      if (curTIdx === -1 || !curTab.tables[curTIdx].rows[rowIdx]) return;
      var curRow = curTab.tables[curTIdx].rows[rowIdx];
      if (String(curRow.vocabulary || '').trim().toLowerCase() !== word.toLowerCase()) return;

      var changed = false;
      ['phonetic', 'definition', 'synonym', 'antonym'].forEach(function (f) {
        var nextVal = info[f] || '';
        if (forceAllFields ? curRow[f] !== nextVal : (!curRow[f] && nextVal)) {
          curRow[f] = nextVal;
          changed = true;
        }
      });
      if (changed) {
        saveState();
        applyAutoLookupToRowDom(tid, rowIdx, curRow);
      }
    });
  }

  function clearRowDependentFields(tid, rowIdx, tr) {
    var key = tid + ':' + rowIdx;
    if (lookupTimers[key]) {
      clearTimeout(lookupTimers[key]);
      delete lookupTimers[key];
    }
    lookupSeq[key] = (lookupSeq[key] || 0) + 1;

    var tab = ensureActiveTab();
    var tIdx = findTableIndex(tab, tid);
    if (tIdx === -1 || !tab.tables[tIdx].rows[rowIdx]) return;
    var row = tab.tables[tIdx].rows[rowIdx];

    row.phonetic = '';
    row.pos = '';
    row.meaning = '';
    row.definition = '';
    row.synonym = '';
    row.antonym = '';
    row.example = '';
    row.revision = '';
    row.process = emptyProcess();

    if (posMenuState && posMenuState.tid === tid && posMenuState.rowIdx === rowIdx) {
      posMenuState = null;
      var pmenu = document.getElementById('vocab-pos-menu');
      if (pmenu) pmenu.remove();
    }

    if (tr) {
      tr.classList.remove('is-looking-up');
      ['phonetic', 'meaning', 'revision', 'definition', 'synonym', 'antonym', 'example'].forEach(function (f) {
        var el = tr.querySelector('[data-vb-field="' + f + '"]');
        if (el) {
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') { el.value = ''; autoResizeCellTextarea(el); }
          else el.textContent = '';
        }
      });
      var posBtn = tr.querySelector('[data-vb="open-pos"]');
      if (posBtn) posBtn.innerHTML = renderPosCellHtml('');
      var wordCell = tr.querySelector('[data-vb-word]');
      if (wordCell) wordCell.innerHTML = '<span class="vocab-check-empty">—</span>';
      var checkCell = tr.querySelector('[data-vb-check]');
      if (checkCell) checkCell.innerHTML = renderCheckBadgeHtml(row);
      tr.querySelectorAll('.vocab-proc-box').forEach(function (b) {
        b.classList.remove('is-done');
        b.setAttribute('aria-pressed', 'false');
        b.textContent = '';
      });
      var pctCell = tr.querySelector('[data-vb-pct]');
      if (pctCell) pctCell.textContent = '0%';
      var barCell = tr.querySelector('[data-vb-bar]');
      if (barCell) barCell.innerHTML = renderBarHtml(0);
    }

    saveState();
  }

  function scheduleRowLookup(tid, rowIdx) {
    var key = tid + ':' + rowIdx;
    if (lookupTimers[key]) clearTimeout(lookupTimers[key]);
    lookupTimers[key] = setTimeout(function () {
      delete lookupTimers[key];
      triggerRowLookup(tid, rowIdx, true);
    }, 650);
  }

  async function batchLookupTable(tid) {
    var tab = ensureActiveTab();
    var tIdx = findTableIndex(tab, tid);
    if (tIdx === -1) return;
    var tbl = tab.tables[tIdx];
    batchLookupTid = tid;
    render();
    try {
      for (var i = 0; i < tbl.rows.length; i++) {
        var r = tbl.rows[i];
        var w = String(r.vocabulary || '').trim();
        if (!w) continue;
        if (r.phonetic && r.definition && r.synonym && r.antonym) continue;
        var info = await lookupWord(w);
        if (!info) continue;
        if (!r.phonetic && info.phonetic) r.phonetic = info.phonetic;
        if (!r.definition && info.definition) r.definition = info.definition;
        if (!r.synonym && info.synonym) r.synonym = info.synonym;
        if (!r.antonym && info.antonym) r.antonym = info.antonym;
      }
      saveState();
    } finally {
      batchLookupTid = null;
      render();
    }
  }

  /* ===== Phân tích CSV / TSV / Excel / Google Sheet ===== */
  function normalizeImportHeader(value) {
    return String(value == null ? '' : value)
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^\w\s]/g, ' ')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isRepeatedImportHeader(headers, arr) {
    if (!headers || !headers.length || !arr || !arr.length) return false;
    var matches = 0;
    var headerCount = 0;
    for (var i = 0; i < headers.length; i++) {
      var header = normalizeImportHeader(headers[i]);
      if (!header) continue;
      headerCount++;
      if (normalizeImportHeader(arr[i]) === header) matches++;
    }
    return headerCount >= 2 && matches >= 2 && matches === headerCount;
  }

  function isImportHeaderRow(row) {
    if (!row || !row.length) return false;
    var first = normalizeImportHeader(row[0]);
    var second = normalizeImportHeader(row[1]);
    var third = normalizeImportHeader(row[2]);
    return first === 'id'
      && (second === 'vocabulary' || second === 'tu vung' || second === 'vocab' || second === 'word')
      && (third === 'part of speech' || third === 'pos' || third === 'loai tu');
  }

  function splitImportSections(rawRows, firstRowHeader) {
    if (!rawRows || !rawRows.length || !firstRowHeader) return [rawRows];
    var sections = [];
    var current = null;
    rawRows.forEach(function (row) {
      var hasData = row && row.some(function (cell) {
        return String(cell == null ? '' : cell).trim() !== '';
      });
      if (!hasData) return;
      if (isImportHeaderRow(row)) {
        if (current && current.length) sections.push(current);
        current = [row];
      } else if (current) {
        current.push(row);
      }
    });
    if (current && current.length) sections.push(current);
    return sections.length > 1 ? sections : [rawRows];
  }

  function getImportSectionTitle(section, index, sourceLabel) {
    if (!section || !section.length) return 'Bảng ' + (index + 1);
    var headers = section[0];
    var vocabularyIndex = -1;
    headers.forEach(function (header, i) {
      var h = normalizeImportHeader(header);
      if (h === 'vocabulary' || h === 'tu vung' || h === 'vocab' || h === 'word') vocabularyIndex = i;
    });
    if (vocabularyIndex !== -1) {
      for (var i = 1; i < section.length; i++) {
        var vocabulary = String(section[i][vocabularyIndex] == null ? '' : section[i][vocabularyIndex]).trim();
        if (vocabulary) {
          var prefix = vocabulary.split(/\s+/)[0].replace(/[()]/g, '').trim();
          if (prefix) {
            prefix = prefix.charAt(0).toUpperCase() + prefix.slice(1);
            return prefix;
          }
        }
      }
    }
    var baseName = String(sourceLabel || '').replace(/\.[^.]+$/, '').trim();
    return baseName ? (baseName + ' ' + (index + 1)) : ('Bảng ' + (index + 1));
  }

  function detectDelimiter(text, forceTab) {
    if (forceTab) return '\t';
    var firstLine = '';
    var inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === '"') inQuotes = !inQuotes;
      else if ((ch === '\n' || ch === '\r') && !inQuotes) break;
      else firstLine += ch;
    }
    var tabs = (firstLine.match(/\t/g) || []).length;
    var commas = (firstLine.match(/,/g) || []).length;
    var semis = (firstLine.match(/;/g) || []).length;
    if (tabs > 0 && tabs >= commas && tabs >= semis) return '\t';
    if (semis > commas) return ';';
    return ',';
  }

  function parseDelimited(text, forceTab) {
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var delim = detectDelimiter(clean, forceTab);
    var rows = [];
    var row = [];
    var cell = '';
    var inQuotes = false;

    for (var i = 0; i < clean.length; i++) {
      var ch = clean.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (clean.charAt(i + 1) === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(cell);
        cell = '';
      } else if (ch === '\r') {
        if (clean.charAt(i + 1) === '\n') i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else if (ch === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return trimMatrix(rows);
  }

  function trimMatrix(matrix) {
    var nonEmpty = matrix
      .map(function (r) {
        return r.map(function (c) { return String(c == null ? '' : c).trim(); });
      })
      .filter(function (r) {
        return r.some(function (c) { return c !== ''; });
      });
    if (!nonEmpty.length) return [];

    var maxCol = 0;
    nonEmpty.forEach(function (r) {
      for (var c = r.length - 1; c >= 0; c--) {
        if (r[c] !== '') {
          if (c + 1 > maxCol) maxCol = c + 1;
          break;
        }
      }
    });
    if (maxCol === 0) return [];
    return nonEmpty.map(function (r) {
      var out = [];
      for (var c = 0; c < maxCol; c++) out.push(r[c] || '');
      return out;
    });
  }

  function loadXlsxLib() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = XLSX_CDN;
      s.onload = function () {
        if (window.XLSX) resolve(window.XLSX);
        else reject(new Error('Không khởi tạo được thư viện đọc Excel.'));
      };
      s.onerror = function () {
        reject(new Error('Không tải được thư viện đọc file Excel (kiểm tra mạng hoặc xuất file sang dạng .csv).'));
      };
      document.head.appendChild(s);
    });
  }

  function parseFile(file, cb) {
    var name = (file.name || '').toLowerCase();
    var isExcel = /\.(xlsx|xls|xlsm|ods)$/.test(name);
    var isPdf = /\.pdf$/.test(name);
    var isDocx = /\.docx$/.test(name);
    if (/\.doc$/.test(name)) {
      cb(new Error('File .doc (Word cũ) chưa đọc được. Hãy mở bằng Word rồi lưu lại thành .docx.'));
      return;
    }
    if (isPdf || isDocx) {
      (isPdf ? extractPdfRows(file) : extractDocxRows(file)).then(function (res) {
        if (!res.rows.length) throw new Error('Không tìm thấy dữ liệu dạng bảng trong file này.');
        cb(null, res.rows, { firstRowHeader: res.firstRowHeader });
      }).catch(function (err) {
        cb(err && err.message ? err : new Error('Không đọc được file này.'));
      });
      return;
    }
    if (isExcel) {
      var reader = new FileReader();
      reader.onload = function () {
        loadXlsxLib().then(function (XLSX) {
          var wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
          var firstSheet = wb.SheetNames && wb.SheetNames[0];
          if (!firstSheet) throw new Error('File Excel không có trang tính nào.');
          var aoa = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, raw: false, defval: '' });
          cb(null, trimMatrix(aoa));
        }).catch(function (err) {
          cb(err);
        });
      };
      reader.onerror = function () { cb(new Error('Không đọc được file này.')); };
      reader.readAsArrayBuffer(file);
    } else {
      var txtReader = new FileReader();
      txtReader.onload = function () {
        var rows = parseDelimited(txtReader.result, /\.tsv$/.test(name));
        cb(null, rows);
      };
      txtReader.onerror = function () { cb(new Error('Không đọc được file này.')); };
      txtReader.readAsText(file, 'UTF-8');
    }
  }

  /* ===== Đọc file Word / PDF ===== */
  var PDFJS_VER = '3.11.174';
  var PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/pdf.min.js';
  var PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/pdf.worker.min.js';
  var MAMMOTH_CDN = 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js';

  var DOC_VOCAB_NAMES = { 'vocabulary': 1, 'tu vung': 1, 'vocab': 1, 'word': 1 };
  var DOC_HEADER_NAMES = {
    'id': 1, 'stt': 1, 'no': 1, 'vocabulary': 1, 'tu vung': 1, 'vocab': 1, 'word': 1,
    'phonetic': 1, 'ipa': 1, 'phien am': 1, 'part of speech': 1, 'pos': 1, 'loai tu': 1, 'type': 1,
    'meaning': 1, 'nghia': 1, 'definition': 1, 'denifition': 1, 'def': 1,
    'synonym': 1, 'synonyms': 1, 'antonym': 1, 'antonyms': 1,
    'example': 1, 'examples': 1, 'vi du': 1, 'revision': 1, 'on tap': 1
  };

  function loadScriptOnce(url, getGlobal, failMsg) {
    var existing = getGlobal();
    if (existing) return Promise.resolve(existing);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.onload = function () {
        var v = getGlobal();
        if (v) resolve(v); else reject(new Error(failMsg));
      };
      s.onerror = function () { reject(new Error(failMsg)); };
      document.head.appendChild(s);
    });
  }

  function loadPdfLib() {
    return loadScriptOnce(PDFJS_CDN, function () { return window.pdfjsLib; },
      'Không tải được thư viện đọc PDF (kiểm tra mạng rồi thử lại).').then(function (lib) {
      if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      }
      return lib;
    });
  }

  function loadMammoth() {
    return loadScriptOnce(MAMMOTH_CDN, function () { return window.mammoth; },
      'Không tải được thư viện đọc Word (kiểm tra mạng rồi thử lại).');
  }

  function looksLikeHeaderRow(cells) {
    var known = 0;
    var hasVocab = false;
    (cells || []).forEach(function (c) {
      var h = normalizeImportHeader(c);
      if (!h || !DOC_HEADER_NAMES[h]) return;
      known++;
      if (DOC_VOCAB_NAMES[h]) hasVocab = true;
    });
    return hasVocab && known >= 2;
  }

  /* Dòng chỉ có 1 ô (ví dụ "abandon - từ bỏ") thì tách thành 2 ô theo dấu gạch/hai chấm */
  function splitSingleCellRows(rows) {
    if (!rows.length) return rows;
    var single = rows.filter(function (r) { return r.length === 1; }).length;
    if (single / rows.length < 0.6) return rows;
    return rows.map(function (r) {
      if (r.length !== 1) return r;
      var t = String(r[0] || '');
      var m = t.match(/^(.{1,60}?)\s+[-–—]\s+(.+)$/) || t.match(/^(.{1,60}?)\s*[:=]\s+(.+)$/);
      return m ? [m[1], m[2]] : r;
    });
  }

  /* Gộp các dòng tiêu đề lặp lại (mỗi trang một lần). Chỉ giữ lại khi bảng mới bắt đầu từ số 1. */
  function tidyDocRows(rows) {
    var out = [];
    var headerSeen = false;
    var pendingHeader = null;
    rows.forEach(function (row) {
      var cells = row.map(function (c) { return String(c == null ? '' : c).replace(/\s+/g, ' ').trim(); });
      if (!cells.some(function (c) { return c !== ''; })) return;
      if (looksLikeHeaderRow(cells)) {
        if (!headerSeen) { out.push(cells); headerSeen = true; }
        else pendingHeader = cells;
        return;
      }
      if (pendingHeader) {
        if (/^0*1\.?$/.test(cells[0])) out.push(pendingHeader);
        pendingHeader = null;
      }
      out.push(cells);
    });
    if (!headerSeen) {
      out = splitSingleCellRows(out);
      var numeric = out.filter(function (r) { return r.length > 1 && /^\d+\.?$/.test(r[0]); }).length;
      if (out.length && numeric / out.length >= 0.8) {
        out = out.map(function (r) { return r.slice(1); });
      }
    }
    return { rows: trimMatrix(out), firstRowHeader: headerSeen };
  }

  /* Gom các mẩu chữ của pdf.js thành dòng, rồi thành các ô theo khoảng trắng lớn */
  function pdfItemsToLines(items) {
    items.sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
    var lines = [];
    items.forEach(function (it) {
      var line = lines.length ? lines[lines.length - 1] : null;
      if (line && Math.abs(it.y - line.y) <= Math.max(2, Math.min(it.h, line.h) * 0.45)) {
        line.items.push(it);
      } else {
        lines.push({ y: it.y, h: it.h, items: [it] });
      }
    });
    return lines.map(function (line) {
      line.items.sort(function (a, b) { return a.x - b.x; });
      var cells = [];
      var cur = null;
      var prevText = '';
      line.items.forEach(function (it) {
        var txt = it.s.replace(/\s+/g, ' ');
        if (!cur) {
          cur = { x: it.x, end: it.x + it.w, h: it.h, text: txt.trim() };
        } else {
          var gap = it.x - cur.end;
          if (gap > Math.max(4, it.h * 0.8)) {
            cells.push(cur);
            cur = { x: it.x, end: it.x + it.w, h: it.h, text: txt.trim() };
          } else {
            var space = gap > it.h * 0.12 || /\s$/.test(prevText) || /^\s/.test(txt);
            cur.text += (space ? ' ' : '') + txt.trim();
            cur.end = Math.max(cur.end, it.x + it.w);
            cur.h = Math.max(cur.h, it.h);
          }
        }
        prevText = txt;
      });
      if (cur) cells.push(cur);
      return { y: line.y, h: line.h, cells: cells };
    });
  }

  /* Dựa vào dòng tiêu đề để chia cột; dòng không có STT/từ khóa mới được coi là phần xuống dòng của ô trên */
  function pdfLinesToRows(lines) {
    var hdrIdx = -1;
    for (var i = 0; i < lines.length; i++) {
      if (looksLikeHeaderRow(lines[i].cells.map(function (c) { return c.text; }))) { hdrIdx = i; break; }
    }
    if (hdrIdx === -1) {
      return lines.map(function (l) { return l.cells.map(function (c) { return c.text; }); })
        .filter(function (r) { return r.length; });
    }

    var hc = lines[hdrIdx].cells;
    var headerTexts = hc.map(function (c) {
      return normalizeImportHeader(c.text) === 'part of' ? 'Part of speech' : c.text;
    });
    var n = hc.length;
    var bounds = hc.map(function (c, k) {
      return k === 0 ? -Infinity : Math.min(c.x, (hc[k - 1].end + c.x) / 2);
    });
    function colOf(x) {
      var k = 0;
      for (var b = 0; b < n; b++) if (x >= bounds[b]) k = b;
      return k;
    }

    var h0 = normalizeImportHeader(headerTexts[0]);
    var keyIsId = (h0 === 'id' || h0 === 'stt' || h0 === 'no');
    var keyCol = 0;
    if (!keyIsId) {
      for (var k = 0; k < n; k++) {
        if (DOC_VOCAB_NAMES[normalizeImportHeader(headerTexts[k])]) { keyCol = k; break; }
      }
    }

    /* Cỡ chữ lớn nhất trong thân bảng: dòng nào chữ to hơn hẳn là tiêu đề mục, không phải dữ liệu */
    var bodyH = 0;
    var allH = [];
    for (var bi = hdrIdx + 1; bi < lines.length; bi++) {
      var bc = lines[bi].cells;
      if (!bc.length) continue;
      var lh = Math.max.apply(null, bc.map(function (c) { return c.h; }));
      allH.push(lh);
      if (keyIsId && /^\d+\.?$/.test(bc[0].text) && lh > bodyH) bodyH = lh;
    }
    if (!keyIsId || !bodyH) {
      allH.sort(function (a, b) { return a - b; });
      bodyH = allH.length ? allH[Math.floor(allH.length / 2)] : 0;
    }

    var rows = [headerTexts];
    var cur = null;
    for (var li = hdrIdx + 1; li < lines.length; li++) {
      var cells = lines[li].cells;
      if (!cells.length) continue;
      var minH = Math.min.apply(null, cells.map(function (c) { return c.h; }));
      if (bodyH && minH > bodyH * 1.15) continue;
      var texts = cells.map(function (c) { return c.text; });
      if (looksLikeHeaderRow(texts)) { rows.push(headerTexts); cur = null; continue; }
      var cols = [];
      for (var z = 0; z < n; z++) cols.push('');
      cells.forEach(function (c) {
        var ci = colOf(c.x);
        cols[ci] = cols[ci] ? cols[ci] + ' ' + c.text : c.text;
      });
      var key = cols[keyCol];
      var startsRow = keyIsId ? /^\d+\.?$/.test(key) : !!key;
      if (startsRow) {
        cur = cols;
        rows.push(cur);
      } else if (cur && !(keyIsId && cells.length === 1 && colOf(cells[0].x) === 0)) {
        for (var q = 0; q < n; q++) {
          if (cols[q]) cur[q] = cur[q] ? cur[q] + ' ' + cols[q] : cols[q];
        }
      }
    }
    /* Bỏ các dòng chỉ có mỗi STT (thường là số trang) */
    return rows.filter(function (r, idx) {
      if (idx === 0) return true;
      return r.some(function (c, ci) { return ci !== keyCol && String(c).trim() !== ''; });
    });
  }

  async function extractPdfRows(file) {
    var lib = await loadPdfLib();
    var buf = await file.arrayBuffer();
    var pdf = await lib.getDocument({ data: new Uint8Array(buf) }).promise;
    var allLines = [];
    var textItems = 0;
    for (var p = 1; p <= pdf.numPages; p++) {
      var page = await pdf.getPage(p);
      var tc = await page.getTextContent();
      var items = [];
      tc.items.forEach(function (it) {
        if (typeof it.str !== 'string' || !it.str.trim()) return;
        items.push({
          s: it.str.normalize('NFC'),
          x: it.transform[4],
          y: it.transform[5],
          w: it.width || 0,
          h: Math.abs(it.transform[3]) || it.height || 10
        });
      });
      textItems += items.length;
      allLines = allLines.concat(pdfItemsToLines(items));
    }
    if (!textItems) {
      throw new Error('PDF này không có chữ để đọc (có thể là file ảnh scan). Hãy dùng bản PDF có thể bôi đen chữ, hoặc chuyển sang Word/Excel.');
    }
    return tidyDocRows(pdfLinesToRows(allLines));
  }

  function htmlCellText(td) {
    var ps = td.querySelectorAll('p');
    if (ps.length) {
      return Array.prototype.map.call(ps, function (p) { return p.textContent; }).join(' ');
    }
    return td.textContent || '';
  }

  function docxHtmlToRows(html) {
    var doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    var rows = [];
    var tables = doc.querySelectorAll('table');
    if (tables.length) {
      Array.prototype.forEach.call(tables, function (table) {
        Array.prototype.forEach.call(table.querySelectorAll('tr'), function (tr) {
          var cells = [];
          Array.prototype.forEach.call(tr.children, function (td) {
            cells.push(htmlCellText(td));
            var span = parseInt(td.getAttribute('colspan'), 10) || 1;
            for (var s = 1; s < span; s++) cells.push('');
          });
          rows.push(cells);
        });
      });
    } else {
      Array.prototype.forEach.call(doc.querySelectorAll('p'), function (p) {
        var t = p.textContent || '';
        rows.push(t.indexOf('\t') !== -1 ? t.split('\t') : [t]);
      });
    }
    return tidyDocRows(rows);
  }

  async function extractDocxRows(file) {
    var mammoth = await loadMammoth();
    var buf = await file.arrayBuffer();
    var res = await mammoth.convertToHtml({ arrayBuffer: buf });
    return docxHtmlToRows(res.value);
  }

  function buildGoogleSheetCsvUrls(rawUrl) {
    var url = String(rawUrl || '').trim();
    if (!url) return [];
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

    if (/output=csv|format=csv|tqx=out:csv/i.test(url)) {
      return [url];
    }

    var pubMatch = url.match(/https?:\/\/docs\.google\.com\/spreadsheets\/d\/e\/([^/?#]+)\/pubhtml/i);
    if (pubMatch) {
      var gidPub = url.match(/[?#&]gid=(\d+)/);
      return [
        'https://docs.google.com/spreadsheets/d/e/' + pubMatch[1] + '/pub?output=csv'
        + (gidPub ? '&gid=' + gidPub[1] + '&single=true' : '')
      ];
    }

    var idMatch = url.match(/https?:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!idMatch) return [];
    var id = idMatch[1];
    var gidMatch = url.match(/[?#&]gid=(\d+)/);
    var gid = gidMatch ? gidMatch[1] : null;
    var gviz = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?tqx=out:csv' + (gid ? '&gid=' + gid : '');
    var exp = 'https://docs.google.com/spreadsheets/d/' + id + '/export?format=csv' + (gid ? '&gid=' + gid : '');
    return [gviz, exp];
  }

  async function fetchGoogleSheetRows(rawUrl) {
    var urls = buildGoogleSheetCsvUrls(rawUrl);
    if (!urls.length) {
      throw new Error('Link không đúng định dạng Google Sheets (cần dạng https://docs.google.com/spreadsheets/d/...).');
    }
    var lastErr = null;
    for (var i = 0; i < urls.length; i++) {
      try {
        var res = await fetch(urls[i], { credentials: 'omit' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var text = await res.text();
        if (/^\s*<(?:!doctype|html)\b/i.test(text)) {
          throw new Error('Google Sheet đang ở chế độ riêng tư hoặc chưa chia sẻ công khai.');
        }
        var rows = parseDelimited(text, false);
        if (!rows.length) throw new Error('Trang tính trống, không có dữ liệu.');
        return rows;
      } catch (e) {
        lastErr = e;
      }
    }
    throw new Error(
      (lastErr && lastErr.message && lastErr.message.indexOf('riêng tư') !== -1)
        ? 'Không đọc được Google Sheet (trang tính đang để riêng tư). Hãy bật chia sẻ “Bất kỳ ai có đường liên kết đều có thể xem” hoặc tải file .csv về để nhập.'
        : 'Không tải được dữ liệu từ link Google Sheet. Hãy kiểm tra trang tính đã bật chia sẻ “Bất kỳ ai có đường liên kết đều có thể xem” (hoặc Xuất bản lên web), hoặc tải file .csv về để nhập.'
    );
  }

  function mapRowByHeaders(headers, arr) {
    var row = createEmptyRow();
    if (!headers || !headers.length) {
      row.vocabulary = String(arr[0] || '');
      row.meaning = String(arr[1] || '');
      row.example = String(arr[2] || '');
      return row;
    }

    var matchedAny = false;
    var processIndices = [];
    var hasCanonicalVocabularyHeader = headers.some(function (header) {
      var h = normalizeImportHeader(header);
      return h === 'vocabulary' || h === 'tu vung' || h === 'vocab';
    });
    for (var i = 0; i < headers.length; i++) {
      var h = normalizeImportHeader(headers[i]);
      var val = String(arr[i] == null ? '' : arr[i]).trim();
      if (h === 'vocabulary' || h === 'tu vung' || h === 'vocab') {
        row.vocabulary = val; matchedAny = true;
      } else if (h === 'word' && !hasCanonicalVocabularyHeader) {
        row.vocabulary = val; matchedAny = true;
      } else if (h === 'phonetic' || h === 'ipa' || h === 'phien am') {
        row.phonetic = val; matchedAny = true;
      } else if (h === 'part of speech' || h === 'pos' || h === 'loai tu' || h === 'type') {
        row.pos = normalizePos(val); matchedAny = true;
      } else if (h === 'meaning' || h === 'nghia') {
        row.meaning = val; matchedAny = true;
      } else if (h === 'definition' || h === 'denifition' || h === 'def') {
        row.definition = val; matchedAny = true;
      } else if (h === 'synonym' || h === 'synonyms') {
        row.synonym = val; matchedAny = true;
      } else if (h === 'antonym' || h === 'antonyms') {
        row.antonym = val; matchedAny = true;
      } else if (h === 'example' || h === 'examples' || h === 'vi du') {
        row.example = val; matchedAny = true;
      } else if (h === 'revision' || h === 'on tap') {
        row.revision = val; matchedAny = true;
      } else if (/^process(?:\s*(?:\d+|col(?:umn)?|tep))?$/.test(h) || h === 'processing') {
        var processNumber = h.match(/(\d+)/);
        if (processNumber) {
          var processIndex = parseInt(processNumber[1], 10) - 1;
          if (processIndex >= 0 && processIndex < 10) {
            row.process[processIndex] = (val.toLowerCase() === 'true' || val === '1' || val.toLowerCase() === 'x' || val === '✓' || val.toLowerCase() === 'yes');
          }
        } else {
          processIndices.push(i);
        }
        matchedAny = true;
      }
    }

    if (processIndices.length) {
      var start = processIndices[0];
      for (var p = 0; p < 10; p++) {
        var pv = String(arr[start + p] == null ? '' : arr[start + p]).trim().toLowerCase();
        row.process[p] = (pv === 'true' || pv === '1' || pv === 'x' || pv === '✓' || pv === 'yes');
      }
    }

    if (!matchedAny) {
      row.vocabulary = String(arr[0] || '');
      row.meaning = String(arr[1] || '');
      row.example = String(arr[2] || '');
    }
    return row;
  }

  function convertImportRows(rawRows, firstRowHeader) {
    if (!rawRows || !rawRows.length) return [];
    var headers = firstRowHeader ? rawRows[0] : [];
    var dataRows = firstRowHeader ? rawRows.slice(1) : rawRows;
    return dataRows.map(function (arr) {
      if (firstRowHeader && isRepeatedImportHeader(headers, arr)) return null;
      return mapRowByHeaders(headers, arr);
    }).filter(function (r) {
      return r && (r.vocabulary || r.meaning || r.definition || r.example);
    });
  }

  /* ===== Render các thành phần ===== */
  function renderMenuHtml() {
    if (!menuState) return '';
    var idx = findTabIndex(menuState.id);
    if (idx === -1) return '';
    var tab = state.tabs[idx];
    var swatches = COLOR_PALETTE.map(function (c) {
      var on = tab.color.toLowerCase() === c.toLowerCase();
      return '<button type="button" class="vocab-swatch' + (on ? ' active' : '') + '" data-vb="set-color" data-id="' + esc(tab.id) + '" data-color="' + esc(c) + '" style="background:' + esc(c) + ';" title="' + esc(c) + '" aria-label="Chọn màu ' + esc(c) + '"></button>';
    }).join('');

    return '<div class="vocab-menu" id="vocab-menu" role="menu" style="left:' + menuState.left + 'px; top:' + menuState.top + 'px;">'
      + '<button type="button" class="vocab-menu-item" role="menuitem" data-vb="start-rename" data-id="' + esc(tab.id) + '">Đổi tên</button>'
      + '<button type="button" class="vocab-menu-item" role="menuitem" data-vb="move-left" data-id="' + esc(tab.id) + '"' + (idx === 0 ? ' disabled' : '') + '>Di chuyển sang trái</button>'
      + '<button type="button" class="vocab-menu-item" role="menuitem" data-vb="move-right" data-id="' + esc(tab.id) + '"' + (idx === state.tabs.length - 1 ? ' disabled' : '') + '>Di chuyển sang phải</button>'
      + '<div class="vocab-menu-sep"></div>'
      + '<div class="vocab-menu-colors">'
      + '<div class="vocab-menu-label">Màu gạch chân</div>'
      + '<div class="vocab-swatches">' + swatches + '</div>'
      + '</div>'
      + '<div class="vocab-menu-sep"></div>'
      + '<button type="button" class="vocab-menu-item is-danger" role="menuitem" data-vb="delete-tab" data-id="' + esc(tab.id) + '">Xóa mục</button>'
      + '</div>';
  }

  function renderPosMenuHtml() {
    if (!posMenuState) return '';
    var tab = ensureActiveTab();
    var tIdx = findTableIndex(tab, posMenuState.tid);
    if (tIdx === -1 || !tab.tables[tIdx].rows[posMenuState.rowIdx]) return '';
    var curVal = tab.tables[tIdx].rows[posMenuState.rowIdx].pos;

    var items = getPosOptions().map(function (opt) {
      var on = curVal === opt.value;
      return '<button type="button" class="vocab-pos-opt' + (on ? ' active' : '') + '" data-vb="set-pos" data-tid="' + esc(posMenuState.tid) + '" data-r="' + posMenuState.rowIdx + '" data-pos="' + esc(opt.value) + '">'
        + '<span class="vocab-pos-chip" style="background:' + opt.bg + '; color:' + opt.fg + ';">' + esc(opt.value) + '</span>'
        + '</button>';
    }).join('');

    var addPosHtml = posMenuState.addMode
      ? '<form class="vocab-pos-add-form" id="vocab-pos-add-form">'
        + '<input type="text" id="vocab-pos-add-input" maxlength="40" placeholder="Tên lựa chọn…" autocomplete="off" />'
        + '<button type="submit">Thêm</button>'
        + '</form>'
      : '<button type="button" class="vocab-pos-add" data-vb="toggle-add-pos">+ Thêm lựa chọn</button>';

    return '<div class="vocab-pos-menu" id="vocab-pos-menu" role="listbox" style="left:' + posMenuState.left + 'px; top:' + posMenuState.top + 'px;">'
      + items
      + addPosHtml
      + (curVal ? '<button type="button" class="vocab-pos-clear" data-vb="set-pos" data-tid="' + esc(posMenuState.tid) + '" data-r="' + posMenuState.rowIdx + '" data-pos="">Bỏ chọn</button>' : '')
      + '</div>';
  }

  function renderListPopoverHtml() {
    if (!listOpen) return '';
    var activeTab = ensureActiveTab();
    var items = state.tabs.map(function (t) {
      var on = activeTab && t.id === activeTab.id;
      return '<button type="button" class="vocab-list-item' + (on ? ' active' : '') + '" role="menuitem" data-vb="jump-tab" data-id="' + esc(t.id) + '">'
        + '<span class="vocab-list-check">' + (on ? '✓' : '') + '</span>'
        + '<span class="vocab-list-dot" style="background:' + esc(t.color) + ';"></span>'
        + '<span class="vocab-list-name">' + esc(t.name) + '</span>'
        + '</button>';
    }).join('');
    return '<div class="vocab-list-popover" id="vocab-list-popover" role="menu">'
      + '<div class="vocab-list-head">Bảng</div>'
      + '<div class="vocab-list-items">' + (items || '<div class="vocab-list-empty">Chưa có mục nào</div>') + '</div>'
      + '</div>';
  }

  function renderAddPopoverHtml() {
    if (!addOpen) return '';
    var swatches = COLOR_PALETTE.map(function (c) {
      var on = addColor.toLowerCase() === c.toLowerCase();
      return '<button type="button" class="vocab-swatch' + (on ? ' active' : '') + '" data-vb="pick-add-color" data-color="' + esc(c) + '" style="background:' + esc(c) + ';" aria-label="Chọn màu ' + esc(c) + '"></button>';
    }).join('');

    return '<form class="vocab-add-popover" id="vocab-add-form">'
      + '<div class="vocab-add-title">Thêm mục Vocabulary</div>'
      + '<input type="text" class="vocab-add-input" id="vocab-add-input" placeholder="Tên mục (vd: Listening, Grammar…)" maxlength="40" autocomplete="off" />'
      + '<div class="vocab-swatches">' + swatches + '</div>'
      + '<div class="vocab-add-actions">'
      + '<button type="button" class="modal-btn" data-vb="close-add">Hủy</button>'
      + '<button type="submit" class="modal-btn modal-btn-primary">Thêm</button>'
      + '</div>'
      + '</form>';
  }

  function renderImportModalHtml() {
    if (!importModal) return '';
    var idx = findTabIndex(importModal.tabId);
    if (idx === -1) return '';
    var tab = state.tabs[idx];
    var targetTblIdx = importModal.targetTableId ? findTableIndex(tab, importModal.targetTableId) : -1;
    var targetTbl = targetTblIdx !== -1 ? tab.tables[targetTblIdx] : null;
    var hasExistingInTarget = targetTbl && targetTbl.rows.length > 0;

    var targetSelectHtml = '';
    var targetTables = tab.id === 'ielts'
      ? tab.tables.filter(function (tb) { return tb.ieltsCategory === activeIeltsCategory && tb.ieltsUnit === getIeltsUnit(); })
      : tab.tables;
    if (targetTables.length) {
      var options = '<option value=""' + (!targetTbl ? ' selected' : '') + '>+ Tạo bảng mới</option>'
        + targetTables.map(function (tb) {
            return '<option value="' + esc(tb.id) + '"' + (targetTbl && targetTbl.id === tb.id ? ' selected' : '') + '>' + esc(tb.title) + '</option>';
          }).join('');
      targetSelectHtml = '<div class="vocab-import-block">'
        + '<label class="vocab-import-label" for="vocab-import-target">Đưa vào bảng</label>'
        + '<select class="vocab-add-input" id="vocab-import-target">' + options + '</select>'
        + '</div>';
    }

    var newTitleHtml = !targetTbl
      ? '<div class="vocab-import-block">'
        + '<label class="vocab-import-label" for="vocab-import-title">Tựa đề bảng mới</label>'
        + '<input type="text" class="vocab-add-input" id="vocab-import-title" value="' + esc(importModal.newTitle) + '" placeholder="Bảng ' + (targetTables.length + 1) + '" maxlength="80" autocomplete="off" />'
        + '</div>'
      : '';

    var previewHtml = '';
    if (importModal.rawRows && importModal.rawRows.length) {
      var importSections = splitImportSections(importModal.rawRows, importModal.firstRowHeader);
      var mappedPreview = convertImportRows(importModal.rawRows, importModal.firstRowHeader);
      var sampleRows = mappedPreview.slice(0, 4);
      previewHtml = '<div class="vocab-import-preview">'
        + '<div class="vocab-import-stats">'
        + '<strong>' + esc(importModal.sourceLabel || 'Dữ liệu đã đọc') + '</strong>'
        + ' · ' + mappedPreview.length + ' từ'
        + (importSections.length > 1 ? ' · ' + importSections.length + ' bảng sẽ được tạo' : '')
        + '</div>'
        + '<div class="vocab-preview-scroll"><table class="vocab-preview-table">'
        + '<thead><tr><th>Vocabulary</th><th>POS</th><th>Meaning</th><th>Example</th></tr></thead>'
        + '<tbody>'
        + (sampleRows.length
          ? sampleRows.map(function (r) {
              return '<tr><td>' + esc(r.vocabulary) + '</td><td>' + esc(r.pos) + '</td><td>' + esc(r.meaning) + '</td><td>' + esc(r.example) + '</td></tr>';
            }).join('')
          : '<tr><td colspan="4" class="vocab-preview-empty">Không có dòng dữ liệu nào</td></tr>')
        + '</tbody></table></div>'
        + (mappedPreview.length > 4 ? '<div class="vocab-preview-more">…và ' + (mappedPreview.length - 4) + ' từ nữa</div>' : '')
        + '</div>';
    }

    return '<div class="modal-overlay" id="vocab-import-overlay" style="display:flex;" data-vb="close-import-backdrop">'
      + '<div class="modal-panel vocab-import-panel" data-vb="noop">'
      + '<div class="modal-head">'
      + '<span class="modal-title">Nhập dữ liệu · ' + esc(tab.name) + '</span>'
      + '<button type="button" class="modal-close-btn" data-vb="close-import" aria-label="Đóng">✕</button>'
      + '</div>'
      + targetSelectHtml
      + newTitleHtml
      + '<div class="vocab-import-block">'
      + '<div class="vocab-import-label">Cách 1: Chọn file trên máy</div>'
      + '<div class="vocab-import-file-row">'
      + '<button type="button" class="modal-btn" data-vb="pick-file">Chọn file (.csv, .tsv, .xlsx, .txt)</button>'
      + '<input type="file" id="vocab-import-file" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods" style="display:none;" />'
      + '</div>'
      + '</div>'
      + '<div class="vocab-import-block">'
      + '<div class="vocab-import-label">Cách 2: Dán link Google Sheet</div>'
      + '<div class="vocab-import-url-row">'
      + '<input type="url" class="vocab-add-input" id="vocab-sheet-url" value="' + esc(importModal.sheetUrl) + '" placeholder="https://docs.google.com/spreadsheets/d/..." autocomplete="off" />'
      + '<button type="button" class="modal-btn modal-btn-primary" data-vb="fetch-sheet"' + (importModal.loading ? ' disabled' : '') + '>' + (importModal.loading && !importModal.docLoading ? 'Đang tải…' : 'Tải') + '</button>'
      + '</div>'
      + '<p class="vocab-import-hint">Google Sheet cần bật chia sẻ “Bất kỳ ai có đường liên kết đều có thể xem” hoặc “Xuất bản lên web”.</p>'
      + '</div>'
      + '<div class="vocab-import-block">'
      + '<div class="vocab-import-label">Cách 3: Nhập từ file Word hoặc PDF</div>'
      + '<div class="vocab-import-file-row">'
      + '<button type="button" class="modal-btn" data-vb="pick-doc"' + (importModal.loading ? ' disabled' : '') + '>' + (importModal.loading && importModal.docLoading ? 'Đang đọc file…' : 'Chọn file (.docx, .pdf)') + '</button>'
      + '<input type="file" id="vocab-import-doc" accept=".docx,.pdf" style="display:none;" />'
      + '</div>'
      + '<p class="vocab-import-hint">Dành cho file có bảng từ vựng (cột ID, Vocabulary, Part of speech, Meaning…). PDF phải là file có chữ, không phải ảnh scan.</p>'
      + '</div>'
      + '<label class="vocab-import-check">'
      + '<input type="checkbox" id="vocab-first-header"' + (importModal.firstRowHeader ? ' checked' : '') + ' />'
      + '<span>Dòng đầu tiên là tiêu đề cột</span>'
      + '</label>'
      + (hasExistingInTarget
        ? '<div class="vocab-import-mode">'
          + '<label><input type="radio" name="vocab-import-mode" value="replace"' + (importModal.mode === 'replace' ? ' checked' : '') + ' /> Ghi đè bảng này</label>'
          + '<label><input type="radio" name="vocab-import-mode" value="append"' + (importModal.mode === 'append' ? ' checked' : '') + ' /> Thêm vào cuối bảng</label>'
          + '</div>'
        : '')
      + (importModal.error ? '<div class="vocab-import-error">' + esc(importModal.error) + '</div>' : '')
      + previewHtml
      + '<div class="modal-actions" style="margin-top:14px;">'
      + '<button type="button" class="modal-btn" data-vb="close-import">Hủy</button>'
      + '<button type="button" class="modal-btn modal-btn-primary" data-vb="commit-import"' + (!importModal.rawRows || !importModal.rawRows.length ? ' disabled' : '') + '>Lưu vào mục</button>'
      + '</div>'
      + '</div>'
      + '</div>';
  }

  function columnWidthStyle(tbl, col) {
    var widths = tbl && tbl.columnWidths ? tbl.columnWidths : null;
    var width = widths && parseInt(widths[col], 10);
    var styles = [];
    if (width && !isNaN(width)) styles.push('width:' + width + 'px', 'min-width:' + width + 'px');
    if (tbl && tbl.hiddenColumns && tbl.hiddenColumns[col]) styles.push('display:none');
    return styles.length ? ' style="' + styles.join(';') + ';"' : '';
  }

  function columnHeaderHtml(tbl, col, cls, label) {
    var clearBtnHtml = '';
    if (col === 'revision') {
      var hasRev = Array.isArray(tbl.rows) && tbl.rows.some(function (r) { return String(r.revision || '').trim() !== ''; });
      clearBtnHtml = '<button type="button" class="vocab-col-clear-btn" data-vb="clear-revision" data-tid="' + esc(tbl.id) + '"'
        + (hasRev ? '' : ' disabled')
        + ' title="Xóa toàn bộ nội dung cột Revision" aria-label="Xóa toàn bộ nội dung cột Revision">✕</button>';
    }
    return '<th class="' + cls + '"' + columnWidthStyle(tbl, col) + ' data-vb-col="' + col + '">'
      + '<span class="vocab-th-inner"><span>' + label + '</span>' + clearBtnHtml + '</span>'
      + '<span class="vocab-col-resizer" data-vb="resize-col" data-tid="' + esc(tbl.id) + '" data-col="' + col + '" title="Kéo để đổi rộng cột, nhấp đúp để vừa nội dung"></span>'
      + '</th>';
  }

  function renderSingleTableCardHtml(tab, tbl) {
    var qStr = filterQueries[tbl.id] || '';
    var q = qStr.trim().toLowerCase();
    var visibleIndices = [];
    tbl.rows.forEach(function (r, ri) {
      if (!q || [r.vocabulary, r.phonetic, r.pos, r.meaning, r.definition, r.synonym, r.antonym, r.example]
        .some(function (v) { return String(v || '').toLowerCase().indexOf(q) !== -1; })) {
        visibleIndices.push(ri);
      }
    });

    var groupIds = [];
    var curGroupNum = 0;
    var hasMerged = false;
    for (var gi = 0; gi < tbl.rows.length; gi++) {
      var isMergedRow = gi > 0 && !!tbl.rows[gi].mergeWithPrev;
      if (isMergedRow) {
        hasMerged = true;
        groupIds[gi] = curGroupNum;
      } else {
        curGroupNum++;
        groupIds[gi] = curGroupNum;
      }
    }

    var isMergeMode = mergeModeTid === tbl.id;
    var selectedGroups = {};
    Object.keys(mergeSelected).forEach(function (k) {
      var n = parseInt(k, 10);
      if (!isNaN(n) && mergeSelected[n] && n >= 0 && n < tbl.rows.length) {
        selectedGroups[groupIds[n]] = true;
      }
    });
    var canMergeSelected = Object.keys(selectedGroups).length >= 2;

    var headRow = ''
      + columnHeaderHtml(tbl, 'id', 'vocab-th-num vocab-sticky-1', 'ID')
      + columnHeaderHtml(tbl, 'vocabulary', 'vocab-th-vocab', 'Vocabulary')
      + columnHeaderHtml(tbl, 'phonetic', 'vocab-th-ipa', 'Phonetic')
      + columnHeaderHtml(tbl, 'pos', 'vocab-th-pos', 'Part of Speech')
      + columnHeaderHtml(tbl, 'meaning', 'vocab-th-med', 'Meaning')
      + columnHeaderHtml(tbl, 'definition', 'vocab-th-wide', 'Definition')
      + columnHeaderHtml(tbl, 'synonym', 'vocab-th-med', 'Synonym')
      + columnHeaderHtml(tbl, 'antonym', 'vocab-th-med', 'Antonym')
      + columnHeaderHtml(tbl, 'example', 'vocab-th-wide', 'Example')
      + columnHeaderHtml(tbl, 'word', 'vocab-th-med', 'Word')
      + columnHeaderHtml(tbl, 'revision', 'vocab-th-vocab', 'Revision')
      + columnHeaderHtml(tbl, 'check', 'vocab-th-check', 'Check')
      + columnHeaderHtml(tbl, 'process', 'vocab-th-proc', 'Process')
      + columnHeaderHtml(tbl, 'pct', 'vocab-th-pct', 'Complete')
      + columnHeaderHtml(tbl, 'bar', 'vocab-th-bar', 'Bar')
      + columnHeaderHtml(tbl, 'action', 'vocab-th-act', '');

    var bodyRows = visibleIndices.length
      ? visibleIndices.map(function (ri, vi) {
          var r = tbl.rows[ri];
          var pct = computeCompletePct(r);
          var ticksHtml = '';
          for (var pi = 0; pi < 10; pi++) {
            var on = !!(r.process && r.process[pi]);
            ticksHtml += '<button type="button" class="vocab-proc-box' + (on ? ' is-done' : '') + '" data-vb="toggle-proc" data-tid="' + esc(tbl.id) + '" data-r="' + ri + '" data-p="' + pi + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="Lần ' + (pi + 1) + '">'
              + (on ? '✓' : '')
              + '</button>';
          }

          var gId = groupIds[ri];
          var isGroupStartInView = vi === 0 || groupIds[visibleIndices[vi - 1]] !== gId;
          var idCellHtml = '';
          if (isGroupStartInView) {
            var span = 1;
            while (vi + span < visibleIndices.length && groupIds[visibleIndices[vi + span]] === gId) {
              span++;
            }
            var groupChecked = false;
            for (var si = 0; si < span; si++) {
              if (mergeSelected[visibleIndices[vi + si]]) { groupChecked = true; break; }
            }
            var idInner = isMergeMode
              ? '<div class="vocab-id-merge-wrap">'
                + '<label class="vocab-id-chk-label">'
                + '<input type="checkbox" class="vocab-id-chk" data-vb="toggle-merge-row" data-tid="' + esc(tbl.id) + '" data-r="' + ri + '" data-span="' + span + '"' + (groupChecked ? ' checked' : '') + ' />'
                + '<span>' + gId + '</span>'
                + '</label>'
                + (span > 1 ? '<button type="button" class="vocab-id-split" data-vb="unmerge-group" data-tid="' + esc(tbl.id) + '" data-r="' + ri + '" title="Tách ô ID này">Tách</button>' : '')
                + '</div>'
              : String(gId);
            idCellHtml = '<td class="vocab-td-num vocab-sticky-1' + (span > 1 ? ' is-merged' : '') + '"' + columnWidthStyle(tbl, 'id') + ' data-vb-col="id"' + (span > 1 ? ' rowspan="' + span + '"' : '') + '>' + idInner + '</td>';
          }

          return '<tr data-tid="' + esc(tbl.id) + '" data-r="' + ri + '">'
            + idCellHtml
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'vocabulary') + ' data-vb-col="vocabulary"><textarea rows="1" class="vocab-cell-input vocab-cell-vocab" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="vocabulary" placeholder="Nhập từ…" autocomplete="off">' + esc(r.vocabulary) + '</textarea></td>'
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'phonetic') + ' data-vb-col="phonetic"><textarea rows="1" class="vocab-cell-input vocab-cell-ipa" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="phonetic" placeholder="/ipa/" autocomplete="off">' + esc(r.phonetic) + '</textarea></td>'
            + '<td class="vocab-td-pos"' + columnWidthStyle(tbl, 'pos') + ' data-vb-col="pos"><button type="button" class="vocab-pos-btn" data-vb="open-pos" data-tid="' + esc(tbl.id) + '" data-r="' + ri + '">' + renderPosCellHtml(r.pos) + '</button></td>'
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'meaning') + ' data-vb-col="meaning"><textarea rows="1" class="vocab-cell-input" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="meaning" placeholder="Nghĩa…" autocomplete="off">' + esc(r.meaning) + '</textarea></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'definition') + ' data-vb-col="definition"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="definition" data-placeholder="English definition…">' + esc(r.definition) + '</div></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'synonym') + ' data-vb-col="synonym"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="synonym" data-placeholder="Synonyms…">' + esc(r.synonym) + '</div></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'antonym') + ' data-vb-col="antonym"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="antonym" data-placeholder="Antonyms…">' + esc(r.antonym) + '</div></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'example') + ' data-vb-col="example"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="example" data-placeholder="Example sentence…">' + esc(r.example) + '</div></td>'
            + '<td class="vocab-td-word"' + columnWidthStyle(tbl, 'word') + ' data-vb-col="word" data-vb-word="' + ri + '">' + (r.meaning ? esc(r.meaning) : '<span class="vocab-check-empty">—</span>') + '</td>'
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'revision') + ' data-vb-col="revision"><textarea rows="1" class="vocab-cell-input" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="revision" placeholder="Ôn lại từ…" autocomplete="off">' + esc(r.revision) + '</textarea></td>'
            + '<td class="vocab-td-check"' + columnWidthStyle(tbl, 'check') + ' data-vb-col="check" data-vb-check="' + ri + '">' + renderCheckBadgeHtml(r) + '</td>'
            + '<td class="vocab-td-proc"' + columnWidthStyle(tbl, 'process') + ' data-vb-col="process"><div class="vocab-proc-grid">' + ticksHtml + '</div></td>'
            + '<td class="vocab-td-pct"' + columnWidthStyle(tbl, 'pct') + ' data-vb-col="pct" data-vb-pct="' + ri + '">' + pct + '%</td>'
            + '<td class="vocab-td-bar"' + columnWidthStyle(tbl, 'bar') + ' data-vb-col="bar" data-vb-bar="' + ri + '">' + renderBarHtml(pct) + '</td>'
            + '<td class="vocab-td-act"' + columnWidthStyle(tbl, 'action') + ' data-vb-col="action"><button type="button" class="vocab-row-del" data-vb="del-row" data-tid="' + esc(tbl.id) + '" data-r="' + ri + '" title="Xóa dòng" aria-label="Xóa dòng">✕</button></td>'
            + '</tr>';
        }).join('')
      : (function () {
          var visibleColumnCount = VOCAB_COLUMNS.filter(function (col) {
            return !(tbl.hiddenColumns && tbl.hiddenColumns[col.id]);
          }).length;
          return '<tr><td colspan="' + visibleColumnCount + '" class="vocab-table-empty">' + (tbl.rows.length ? 'Không có từ nào khớp bộ lọc.' : 'Bảng chưa có từ nào. Bấm “+ Thêm từ” hoặc “Nhập dữ liệu”.') + '</td></tr>';
        })();

    var isEditingTitle = editingTableId === tbl.id;
    var titleHtml = isEditingTitle
      ? '<input type="text" class="vocab-table-title-input" id="vocab-table-title-input" value="' + esc(tbl.title) + '" maxlength="80" autocomplete="off" aria-label="Tựa đề bảng" />'
      : '<button type="button" class="vocab-table-title-btn" data-vb="rename-table" data-tid="' + esc(tbl.id) + '" title="Bấm để đổi tựa đề bảng">'
        + '<span>' + esc(tbl.title) + '</span>'
        + '<span class="vocab-table-title-edit-ico" aria-hidden="true">✎</span>'
        + '</button>';

    var isBatching = batchLookupTid === tbl.id;
    var idWidth = tbl.columnWidths && parseInt(tbl.columnWidths.id, 10);
    if (!idWidth || isNaN(idWidth)) idWidth = isMergeMode ? 62 : 38;
    var hiddenCount = 0;
    VOCAB_COLUMNS.forEach(function (col) {
      if (tbl.hiddenColumns && tbl.hiddenColumns[col.id]) hiddenCount++;
    });
    var columnMenuHtml = columnMenuTid === tbl.id
      ? '<div class="vocab-column-menu">'
        + '<div class="vocab-column-menu-head">Hiển thị cột</div>'
        + VOCAB_COLUMNS.map(function (col) {
          var checked = !(tbl.hiddenColumns && tbl.hiddenColumns[col.id]);
          return '<label class="vocab-column-option">'
            + '<input type="checkbox" data-vb-toggle-column="' + esc(tbl.id) + '" data-col="' + col.id + '"' + (checked ? ' checked' : '') + ' />'
            + '<span>' + esc(col.label) + '</span>'
            + '</label>';
        }).join('')
        + '<button type="button" class="vocab-column-show-all" data-vb="show-all-columns" data-tid="' + esc(tbl.id) + '">Hiện tất cả</button>'
        + '</div>'
      : '';

    var isCollapsed = !!tbl.collapsed;
    var dueInTbl = countDueInTable(tbl);
    return '<div class="card vocab-table-card' + (isCollapsed ? ' is-collapsed' : '') + '" data-tid="' + esc(tbl.id) + '">'
      + '<div class="vocab-table-card-head">'
      + '<div class="vocab-table-title-wrap">'
      + '<span class="vocab-table-drag-handle" draggable="true" data-vb-table-drag-handle data-tid="' + esc(tbl.id) + '" title="Giữ và kéo để đổi vị trí bảng" aria-label="Kéo để đổi vị trí bảng ' + esc(tbl.title) + '">⋮⋮</span>'
      + '<button type="button" class="vocab-collapse-btn" data-vb="toggle-collapse" data-tid="' + esc(tbl.id) + '" aria-expanded="' + (isCollapsed ? 'false' : 'true') + '" title="' + (isCollapsed ? 'Mở rộng bảng' : 'Thu gọn bảng') + '" aria-label="' + (isCollapsed ? 'Mở rộng bảng' : 'Thu gọn bảng') + '">' + (isCollapsed ? '▸' : '▾') + '</button>'
      + titleHtml
      + '<span class="vocab-panel-count">' + tbl.rows.length + ' từ</span>'
      + '</div>'
      + '<div class="vocab-table-tools-right">'
      + '<button type="button" class="vocab-action-btn is-accent" data-vb="open-review" data-tid="' + esc(tbl.id) + '"' + (tbl.rows.length ? '' : ' disabled') + ' title="Flashcard và quiz cho bảng này">Ôn tập' + (dueInTbl ? ' (' + dueInTbl + ')' : '') + '</button>'
      + '<button type="button" class="vocab-action-btn" data-vb="open-import" data-id="' + esc(tab.id) + '" data-tid="' + esc(tbl.id) + '">Nhập dữ liệu</button>'
      + '<button type="button" class="vocab-action-btn is-danger" data-vb="delete-table" data-tid="' + esc(tbl.id) + '">Xóa bảng</button>'
      + '</div>'
      + '</div>'
      + '<div class="vocab-table-toolbar">'
      + '<input type="search" class="vocab-filter-input" data-vb-filter="' + esc(tbl.id) + '" value="' + esc(qStr) + '" placeholder="Lọc nhanh trong “' + esc(tbl.title) + '”…" autocomplete="off" />'
      + '<div class="vocab-table-tools-right">'
      + '<button type="button" class="vocab-action-btn" data-vb="reset-column-widths" data-tid="' + esc(tbl.id) + '">Reset cột</button>'
      + '<div class="vocab-column-menu-wrap">'
      + '<button type="button" class="vocab-action-btn' + (hiddenCount ? ' is-accent' : '') + '" data-vb="toggle-column-menu" data-tid="' + esc(tbl.id) + '">Cột' + (hiddenCount ? ' (' + hiddenCount + ')' : '') + '</button>'
      + columnMenuHtml
      + '</div>'
      + '<button type="button" class="vocab-action-btn' + (isMergeMode ? ' is-accent' : '') + '" data-vb="toggle-merge-mode" data-tid="' + esc(tbl.id) + '"' + (tbl.rows.length < 2 && !hasMerged ? ' disabled' : '') + '>Gộp ID</button>'
      + '<button type="button" class="vocab-action-btn" data-vb="batch-lookup" data-tid="' + esc(tbl.id) + '"' + (isBatching ? ' disabled' : '') + '>' + (isBatching ? 'Đang tra…' : 'Tra từ tự động') + '</button>'
      + '<button type="button" class="vocab-action-btn is-accent" data-vb="add-row" data-tid="' + esc(tbl.id) + '">+ Thêm từ</button>'
      + '</div>'
      + '</div>'
      + (isMergeMode
        ? '<div class="vocab-merge-bar">'
          + '<span class="vocab-merge-hint">Tick các dòng muốn gộp cột ID theo chiều dọc</span>'
          + '<div class="vocab-table-tools-right">'
          + '<button type="button" class="vocab-action-btn is-accent" data-vb="merge-selected" data-tid="' + esc(tbl.id) + '"' + (!canMergeSelected ? ' disabled' : '') + '>Gộp đã chọn</button>'
          + '<button type="button" class="vocab-action-btn" data-vb="merge-all" data-tid="' + esc(tbl.id) + '"' + (tbl.rows.length < 2 ? ' disabled' : '') + '>Gộp tất cả</button>'
          + (hasMerged ? '<button type="button" class="vocab-action-btn is-danger" data-vb="unmerge-all" data-tid="' + esc(tbl.id) + '">Bỏ gộp tất cả</button>' : '')
          + '<button type="button" class="vocab-action-btn" data-vb="exit-merge">Xong</button>'
          + '</div>'
          + '</div>'
        : '')
      + '<div class="vocab-table-scroll">'
      + '<table class="vocab-table vocab-sheet-table' + (isMergeMode ? ' is-merge-mode' : '') + '" data-vb-table="' + esc(tbl.id) + '" style="--vocab-id-width:' + idWidth + 'px;">'
      + '<thead><tr>' + headRow + '</tr></thead>'
      + '<tbody>' + bodyRows + '</tbody>'
      + '</table>'
      + '</div>'
      + '</div>';
  }

  function renderTablesAreaHtml(tab, visibleTables) {
    var tables = Array.isArray(visibleTables) ? visibleTables : tab.tables;
    if (!tables.length) {
      var emptyName = tab.id === 'ielts' ? getIeltsCategoryName(activeIeltsCategory) : tab.name;
      return '<div class="card section-empty vocab-panel-empty">'
        + '<p class="section-empty-text">Mục <strong>' + esc(emptyName) + '</strong> chưa có bảng nào. Bấm <strong>+ Tạo bảng</strong> để tạo bảng mới hoặc <strong>Nhập dữ liệu</strong> từ file / Google Sheet.</p>'
        + '</div>';
    }
    return '<div class="vocab-tables-list">'
      + tables.map(function (tbl) { return renderSingleTableCardHtml(tab, tbl); }).join('')
      + '</div>';
  }

  function getDefinitionRow(cell) {
    var tab = ensureActiveTab();
    var tableIndex = findTableIndex(tab, cell.getAttribute('data-vb-tid'));
    var rowIndex = parseInt(cell.getAttribute('data-vb-r'), 10);
    if (tableIndex === -1 || isNaN(rowIndex)) return null;
    return tab.tables[tableIndex].rows[rowIndex] || null;
  }

  function restoreDefinitionSource(cell) {
    var row = getDefinitionRow(cell);
    if (!row) return;
    if (window.MathJax && window.MathJax.typesetClear) {
      window.MathJax.typesetClear([cell]);
    }
    cell.textContent = row.definition || '';
  }

  function latexGroupEnd(source, start) {
    var depth = 0;
    for (var i = start; i < source.length; i++) {
      if (source.charAt(i) === '\\') {
        i++;
      } else if (source.charAt(i) === '{') {
        depth++;
      } else if (source.charAt(i) === '}' && --depth === 0) {
        return i + 1;
      }
    }
    return -1;
  }

  function formatBareLatex(source) {
    if (/\\\(|\\\[/.test(source)) return source;

    var argumentCounts = {
      sqrt: 1, frac: 2, dfrac: 2, tfrac: 2, text: 1, overline: 1,
      underline: 1, hat: 1, bar: 1, vec: 1, mathrm: 1, mathbf: 1,
      alpha: 0, beta: 0, gamma: 0, delta: 0, theta: 0, lambda: 0,
      mu: 0, pi: 0, sigma: 0, omega: 0, infty: 0, cdot: 0, times: 0
    };
    var commandPattern = /\\([A-Za-z]+)\*?/g;
    var output = '';
    var cursor = 0;
    var match;

    while ((match = commandPattern.exec(source))) {
      if (!Object.prototype.hasOwnProperty.call(argumentCounts, match[1])) continue;
      var end = commandPattern.lastIndex;
      var argumentCount = argumentCounts[match[1]];
      var valid = true;

      for (var arg = 0; arg < argumentCount; arg++) {
        while (/\s/.test(source.charAt(end))) end++;
        if (source.charAt(end) !== '{') {
          valid = false;
          break;
        }
        end = latexGroupEnd(source, end);
        if (end === -1) {
          valid = false;
          break;
        }
      }

      if (!valid || end <= cursor) continue;
      output += source.slice(cursor, match.index) + '\\(' + source.slice(match.index, end) + '\\)';
      cursor = end;
      commandPattern.lastIndex = end;
    }

    return cursor ? output + source.slice(cursor) : source;
  }

  function typesetDefinition(cell) {
    var row = getDefinitionRow(cell);
    if (!row || document.activeElement === cell) return;
    if (!window.MathJax || !window.MathJax.typesetPromise) return;
    var source = formatBareLatex(row.definition || '');
    if (!/\\\(|\\\[/.test(source)) return;
    if (window.MathJax.typesetClear) {
      window.MathJax.typesetClear([cell]);
    }
    cell.textContent = source;
    window.MathJax.typesetPromise([cell]).catch(function (error) {
      console.error('Could not render LaTeX in Definition:', error);
    });
  }

  function typesetDefinitions() {
    root.querySelectorAll('[data-vb-field="definition"]').forEach(typesetDefinition);
  }

  /* ===== Ôn tập: flashcard, quiz và lịch ôn (lặp lại ngắt quãng) ===== */
  var review = null;
  var reviewRootEl = null;
  var lastReviewOpts = { mode: 'flash', filter: '', dir: 'wm', qtype: 'mixed', limit: 20, shuffle: true };

  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function dateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayStr() { return dateStr(new Date()); }
  function addDaysStr(base, n) {
    var p = base.split('-');
    return dateStr(new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + n));
  }
  function rowHasWord(row) { return String(row.vocabulary || '').trim() !== ''; }
  function rowIsDue(row, today) { return !row.srs || !row.srs.due || row.srs.due <= today; }
  function rowProcessCount(row) {
    var c = 0;
    (row.process || []).forEach(function (v) { if (v) c++; });
    return c;
  }
  function countDueInTable(tbl) {
    var today = todayStr(), n = 0;
    tbl.rows.forEach(function (row) { if (rowHasWord(row) && rowIsDue(row, today)) n++; });
    return n;
  }
  function shuffleArr(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function fmt(s) { return esc(formatBareLatex(String(s == null ? '' : s))); }

  function sanitizeSrs(s) {
    if (!s || typeof s !== 'object') return null;
    var re = /^\d{4}-\d{2}-\d{2}$/;
    var due = String(s.due || '');
    if (!re.test(due)) return null;
    return {
      due: due,
      interval: Math.max(0, parseInt(s.interval, 10) || 0),
      ease: Math.min(3.5, Math.max(1.3, parseFloat(s.ease) || 2.5)),
      reps: Math.max(0, parseInt(s.reps, 10) || 0),
      last: re.test(String(s.last || '')) ? String(s.last) : ''
    };
  }

  /* rating: 1 = Quên, 2 = Nhớ, 3 = Dễ */
  function nextSrs(prev, rating) {
    var s = prev
      ? { interval: prev.interval || 0, ease: prev.ease || 2.5, reps: prev.reps || 0 }
      : { interval: 0, ease: 2.5, reps: 0 };
    if (rating === 1) {
      s.reps = 0;
      s.interval = 0;
      s.ease = Math.max(1.3, s.ease - 0.2);
    } else {
      s.reps += 1;
      if (s.reps === 1) s.interval = rating === 3 ? 3 : 1;
      else if (s.reps === 2) s.interval = rating === 3 ? 6 : 3;
      else s.interval = Math.max(s.interval + 1, Math.round(s.interval * s.ease * (rating === 3 ? 1.3 : 1)));
      if (rating === 3) s.ease = Math.min(3.5, s.ease + 0.1);
    }
    var today = todayStr();
    s.due = addDaysStr(today, s.interval);
    s.last = today;
    return s;
  }

  function addProcessTicks(row, n) {
    if (!Array.isArray(row.process) || row.process.length !== 10) row.process = sanitizeProcess(row.process);
    var added = 0;
    for (var i = 0; i < 10 && n > 0; i++) {
      if (!row.process[i]) { row.process[i] = true; n--; added++; }
    }
    return added;
  }

  function findTableById(tid) {
    for (var a = 0; a < state.tabs.length; a++) {
      for (var b = 0; b < state.tabs[a].tables.length; b++) {
        if (state.tabs[a].tables[b].id === tid) return { tab: state.tabs[a], tbl: state.tabs[a].tables[b] };
      }
    }
    return null;
  }

  function collectReviewItems(scope) {
    var items = [];
    state.tabs.forEach(function (tab) {
      tab.tables.forEach(function (tbl) {
        if (scope.type === 'table' && tbl.id !== scope.tid) return;
        tbl.rows.forEach(function (row) {
          if (rowHasWord(row)) items.push({ row: row, tbl: tbl, tab: tab });
        });
      });
    });
    return items;
  }

  function reviewFilterItems(items, filter) {
    var today = todayStr();
    return items.filter(function (it) {
      if (filter === 'due') return rowIsDue(it.row, today);
      if (filter === 'incomplete') return rowProcessCount(it.row) < 10;
      return true;
    });
  }

  function reviewStats(items) {
    var today = todayStr();
    var st = { total: items.length, due: 0, fresh: 0, incomplete: 0 };
    items.forEach(function (it) {
      if (rowIsDue(it.row, today)) st.due++;
      if (!it.row.srs) st.fresh++;
      if (rowProcessCount(it.row) < 10) st.incomplete++;
    });
    return st;
  }

  function reviewPlannedCount() {
    var list = reviewFilterItems(collectReviewItems(review.scope), review.opts.filter);
    return review.opts.limit > 0 ? Math.min(list.length, review.opts.limit) : list.length;
  }

  function openReview(scope) {
    var opts = {};
    Object.keys(lastReviewOpts).forEach(function (k) { opts[k] = lastReviewOpts[k]; });
    var items = collectReviewItems(scope);
    var st = reviewStats(items);
    if (!opts.filter || (opts.filter === 'due' && !st.due) || (opts.filter === 'incomplete' && !st.incomplete)) {
      opts.filter = st.due ? 'due' : (st.incomplete ? 'incomplete' : 'all');
    }
    if (scope.type === 'table') {
      var found = findTableById(scope.tid);
      scope.title = found ? found.tbl.title : '';
    }
    review = { phase: 'setup', scope: scope, opts: opts, queue: [], index: 0 };
    if (reviewRootEl && reviewRootEl.parentNode) reviewRootEl.parentNode.removeChild(reviewRootEl);
    reviewRootEl = document.createElement('div');
    reviewRootEl.id = 'vocab-review-root';
    document.body.appendChild(reviewRootEl);
    reviewRootEl.addEventListener('click', onReviewClick);
    document.addEventListener('keydown', reviewKeydown, true);
    renderReview();
  }

  function closeReview() {
    document.removeEventListener('keydown', reviewKeydown, true);
    if (reviewRootEl && reviewRootEl.parentNode) reviewRootEl.parentNode.removeChild(reviewRootEl);
    reviewRootEl = null;
    review = null;
    render();
  }

  function currentCard() { return review && review.queue[review.index]; }

  function startSession(rowsOverride) {
    var list;
    if (rowsOverride) {
      list = rowsOverride;
    } else {
      list = reviewFilterItems(collectReviewItems(review.scope), review.opts.filter);
      if (review.opts.shuffle) shuffleArr(list);
      if (review.opts.limit > 0) list = list.slice(0, review.opts.limit);
    }
    if (!list.length) return;
    Object.keys(review.opts).forEach(function (k) { lastReviewOpts[k] = review.opts[k]; });
    review.queue = list.map(function (it) {
      return { row: it.row, tbl: it.tbl, tab: it.tab, practice: false };
    });
    review.index = 0;
    review.results = { good: 0, easy: 0, again: 0, ticks: 0 };
    review.missed = [];
    review.phase = 'card';
    prepareCard();
    renderReview();
  }

  function prepareCard() {
    review.flipped = false;
    review.flipAnimation = null;
    review.answered = null;
    review.q = null;
    var card = currentCard();
    if (card && review.opts.mode === 'quiz') review.q = buildQuestion(card);
  }

  function advance() {
    review.index++;
    if (review.index >= review.queue.length) review.phase = 'summary';
    else prepareCard();
    renderReview();
  }

  function rateCard(card, rating) {
    var inc = 0;
    if (!card.practice) {
      card.row.srs = nextSrs(card.row.srs, rating);
      if (rating > 1) inc = addProcessTicks(card.row, rating === 3 ? 2 : 1);
      var key = rating === 1 ? 'again' : (rating === 2 ? 'good' : 'easy');
      review.results[key]++;
      review.results.ticks += inc;
      if (rating === 1) review.missed.push(card);
      saveState();
    }
    if (rating === 1) review.queue.push({ row: card.row, tbl: card.tbl, tab: card.tab, practice: true });
  }

  /* ----- Quiz ----- */
  function exampleBlank(row) {
    var word = String(row.vocabulary || '').trim();
    var ex = String(row.example || '');
    if (!word || !ex) return '';
    var re = new RegExp(escapeRegExp(word), 'gi');
    return re.test(ex) ? ex.replace(re, '_____') : '';
  }

  function availableQTypes(card) {
    var row = card.row, out = [];
    if (String(row.meaning || '').trim()) out.push('meaning');
    if (String(row.definition || row.meaning || '').trim()) out.push('def');
    if (exampleBlank(row)) out.push('cloze');
    return out;
  }

  function pickDistractors(card, field, correct, want) {
    var seen = {};
    seen[correct.toLowerCase()] = true;
    var out = [];
    function take(items) {
      shuffleArr(items.slice()).forEach(function (it) {
        if (out.length >= want || it.row === card.row) return;
        var text = String(it.row[field] || '').trim();
        if (!text || seen[text.toLowerCase()]) return;
        seen[text.toLowerCase()] = true;
        out.push(text);
      });
    }
    var sameTable = collectReviewItems({ type: 'table', tid: card.tbl.id });
    take(sameTable);
    return out;
  }

  function buildQuestion(card) {
    var avail = availableQTypes(card);
    var type = null;
    if (review.opts.qtype === 'mixed') type = avail.length ? avail[Math.floor(Math.random() * avail.length)] : null;
    else if (avail.indexOf(review.opts.qtype) !== -1) type = review.opts.qtype;
    if (!type) return null;
    var row = card.row;
    var field = type === 'meaning' ? 'meaning' : 'vocabulary';
    var correct = String(row[field] || '').trim();
    var distract = pickDistractors(card, field, correct, 3);
    if (!distract.length) return null;
    var options = shuffleArr([correct].concat(distract));
    var label, prompt;
    if (type === 'meaning') {
      label = 'Nghĩa của từ này là gì?';
      prompt = rvWordHtml(row);
    } else if (type === 'def') {
      label = 'Từ nào có nghĩa này?';
      prompt = '<div class="vocab-rv-prompt-text">' + fmt(row.definition || row.meaning) + '</div>';
    } else {
      label = 'Điền từ còn thiếu vào câu';
      prompt = '<div class="vocab-rv-prompt-text">' + fmt(exampleBlank(row)) + '</div>';
    }
    return { type: type, label: label, promptHtml: prompt, options: options, correctIndex: options.indexOf(correct) };
  }

  function answerQuiz(i) {
    if (review.answered != null || !review.q) return;
    var card = currentCard();
    review.answered = i;
    rateCard(card, i === review.q.correctIndex ? 2 : 1);
    renderReview();
  }

  /* ----- Giao diện ----- */
  function rvWordHtml(row) {
    var meta = [];
    if (row.phonetic) meta.push(esc(row.phonetic));
    if (row.pos) meta.push(esc(row.pos));
    return '<div class="vocab-rv-word">' + fmt(row.vocabulary) + '</div>'
      + (meta.length ? '<div class="vocab-rv-meta">' + meta.join(' · ') + '</div>' : '');
  }

  function rvDetailsHtml(row) {
    var lines = [
      ['Nghĩa', row.meaning], ['Định nghĩa', row.definition],
      ['Đồng nghĩa', row.synonym], ['Trái nghĩa', row.antonym], ['Ví dụ', row.example]
    ];
    var parts = lines.filter(function (l) { return String(l[1] || '').trim(); }).map(function (l) {
      return '<div class="vocab-rv-line' + (l[0] === 'Ví dụ' ? ' is-example' : '') + '"><span>' + l[0] + '</span><div>' + fmt(l[1]) + '</div></div>';
    });
    return '<div class="vocab-rv-details">'
      + (parts.length ? parts.join('') : '<div class="vocab-rv-line"><div>Từ này chưa có nghĩa hay ví dụ trong bảng.</div></div>')
      + '</div>';
  }

  function rvSeg(key, items, cur) {
    return '<div class="vocab-rv-seg" role="group">' + items.map(function (it) {
      return '<button type="button" class="vocab-rv-seg-btn' + (String(it.v) === String(cur) ? ' active' : '') + '" data-rv="opt" data-k="' + key + '" data-v="' + it.v + '">' + esc(it.t) + '</button>';
    }).join('') + '</div>';
  }

  function rvShell(title, body) {
    return '<div class="modal-overlay vocab-review-overlay" style="display:flex;" data-rv="backdrop">'
      + '<div class="modal-panel vocab-review-panel" data-rv="noop">'
      + '<div class="modal-head"><span class="modal-title">' + esc(title) + '</span>'
      + '<button type="button" class="modal-close-btn" data-rv="close" aria-label="Đóng">✕</button></div>'
      + body + '</div></div>';
  }

  function rvIntervalLabel(card, rating) {
    if (card.practice) return 'ôn luyện';
    var d = nextSrs(card.row.srs, rating).interval;
    return d === 0 ? 'ôn lại ngay' : d + ' ngày';
  }

  function renderSetupHtml() {
    var o = review.opts;
    var items = collectReviewItems(review.scope);
    var st = reviewStats(items);
    var planned = reviewPlannedCount();
    var title = 'Ôn tập · ' + (review.scope.title || '');
    var h = '';
    h += '<div class="vocab-rv-sub">Chọn cách ôn cho bảng này</div>';
    h += '<div class="vocab-rv-stats">'
      + '<span class="vocab-rv-chip">Tổng <b>' + st.total + '</b></span>'
      + '<span class="vocab-rv-chip">Đến hạn <b>' + st.due + '</b></span>'
      + '<span class="vocab-rv-chip">Mới <b>' + st.fresh + '</b></span>'
      + '<span class="vocab-rv-chip">Chưa hoàn thành <b>' + st.incomplete + '</b></span>'
      + '</div>';
    h += '<div class="vocab-rv-group"><div class="vocab-rv-label">Chế độ</div>'
      + rvSeg('mode', [{ v: 'flash', t: 'Flashcard' }, { v: 'quiz', t: 'Quiz trắc nghiệm' }], o.mode) + '</div>';
    h += '<div class="vocab-rv-group"><div class="vocab-rv-label">Phạm vi</div>'
      + rvSeg('filter', [
        { v: 'due', t: 'Đến hạn (' + st.due + ')' },
        { v: 'incomplete', t: 'Chưa hoàn thành (' + st.incomplete + ')' },
        { v: 'all', t: 'Tất cả (' + st.total + ')' }
      ], o.filter) + '</div>';
    if (o.mode === 'flash') {
      h += '<div class="vocab-rv-group"><div class="vocab-rv-label">Mặt trước của thẻ</div>'
        + rvSeg('dir', [{ v: 'wm', t: 'Từ → Nghĩa' }, { v: 'mw', t: 'Nghĩa → Từ' }], o.dir) + '</div>';
    } else {
      h += '<div class="vocab-rv-group"><div class="vocab-rv-label">Kiểu câu hỏi</div>'
        + rvSeg('qtype', [
          { v: 'mixed', t: 'Hỗn hợp' }, { v: 'meaning', t: 'Đoán nghĩa' },
          { v: 'def', t: 'Đoán từ' }, { v: 'cloze', t: 'Điền từ' }
        ], o.qtype) + '</div>';
    }
    h += '<div class="vocab-rv-group"><div class="vocab-rv-label">Số thẻ mỗi lượt</div>'
      + rvSeg('limit', [{ v: 10, t: '10' }, { v: 20, t: '20' }, { v: 50, t: '50' }, { v: 0, t: 'Tất cả' }], o.limit) + '</div>';
    h += '<label class="vocab-rv-check"><input type="checkbox" data-rv="shuffle"' + (o.shuffle ? ' checked' : '') + ' /> Xáo trộn thứ tự</label>';
    h += '<p class="vocab-rv-hint">Nhớ: +1 ô Process, ôn lại sau vài ngày. Dễ: +2 ô, khoảng cách ôn dài hơn. Quên: ôn lại ngay trong lượt này. Quiz đúng tính là Nhớ, sai tính là Quên.</p>';
    h += '<div class="vocab-rv-foot"><span class="vocab-rv-count">' + planned + ' thẻ</span>'
      + '<button type="button" class="vocab-rv-primary" data-rv="start"' + (planned ? '' : ' disabled') + '>Bắt đầu</button></div>';
    return rvShell(title, h);
  }

  function rvProgressHtml() {
    var total = review.queue.length;
    var pct = Math.round(review.index / total * 100);
    var r = review.results;
    return '<div class="vocab-rv-progress"><div class="vocab-rv-progress-bar" style="width:' + pct + '%"></div></div>'
      + '<div class="vocab-rv-topline"><span>' + (review.index + 1) + ' / ' + total + '</span>'
      + '<span><b class="is-ok">✓ ' + (r.good + r.easy) + '</b> &nbsp; <b class="is-bad">✗ ' + r.again + '</b></span></div>';
  }

  function renderCardHtml() {
    var card = currentCard();
    var row = card.row;
    var quiz = review.opts.mode === 'quiz' && review.q;
    var h = rvProgressHtml();
    if (card.practice) h += '<div class="vocab-rv-badge">Ôn luyện lại (không tính lịch)</div>';
    if (quiz) {
      var q = review.q;
      h += '<div class="vocab-rv-qlabel">' + esc(q.label) + '</div>';
      h += '<div class="vocab-rv-card is-static">' + q.promptHtml + '</div>';
      h += '<div class="vocab-rv-options">' + q.options.map(function (opt, i) {
        var cls = 'vocab-rv-option';
        if (review.answered != null) {
          if (i === q.correctIndex) cls += ' is-correct';
          else if (i === review.answered) cls += ' is-wrong';
          cls += ' is-locked';
        }
        return '<button type="button" class="' + cls + '" data-rv="answer" data-i="' + i + '"><span class="k">' + (i + 1) + '</span><span class="t">' + fmt(opt) + '</span></button>';
      }).join('') + '</div>';
      if (review.answered != null) {
        var ok = review.answered === q.correctIndex;
        h += '<div class="vocab-rv-feedback ' + (ok ? 'is-ok' : 'is-bad') + '">' + (ok ? 'Chính xác!' : 'Chưa đúng') + '</div>';
        h += '<div class="vocab-rv-card is-static is-answer">' + (q.type === 'meaning' ? '' : rvWordHtml(row)) + rvDetailsHtml(row) + '</div>';
        h += '<div class="vocab-rv-foot"><button type="button" class="vocab-rv-primary" data-rv="next">'
          + (review.index + 1 >= review.queue.length ? 'Xem kết quả' : 'Tiếp tục') + '</button></div>';
      }
      return h;
    }
    var front = review.opts.dir === 'mw'
      ? '<div class="vocab-rv-prompt-text">' + fmt(row.meaning || row.definition || '(chưa có nghĩa)') + '</div>'
      : rvWordHtml(row);
    var flipLabel = review.flipped ? 'Lật về mặt câu hỏi' : 'Lật để xem đáp án';
    h += '<div class="vocab-rv-card' + (review.flipped ? ' is-flipped' : '')
      + (review.flipAnimation ? ' ' + review.flipAnimation : '')
      + '" data-rv="flip" role="button" tabindex="0" aria-label="' + flipLabel
      + '" aria-pressed="' + (review.flipped ? 'true' : 'false') + '">'
      + '<div class="vocab-rv-face vocab-rv-front" aria-hidden="' + (review.flipped ? 'true' : 'false') + '">'
      + front + (!review.flipped ? '<div class="vocab-rv-tap">Chạm để xem đáp án</div>' : '')
      + '</div>'
      + '<div class="vocab-rv-face vocab-rv-back" aria-hidden="' + (review.flipped ? 'false' : 'true') + '">'
      + (review.opts.dir === 'mw' ? rvWordHtml(row) : '')
      + rvDetailsHtml(row)
      + '</div>';
    h += '</div>';
    if (!review.flipped) {
      h += '<div class="vocab-rv-foot"><button type="button" class="vocab-rv-primary" data-rv="flip">Hiện đáp án</button></div>';
    } else {
      h += '<div class="vocab-rv-rates">'
        + '<button type="button" class="vocab-rv-rate is-again" data-rv="rate" data-r="1"><span class="t">Quên</span><span class="s">' + esc(rvIntervalLabel(card, 1)) + '</span></button>'
        + '<button type="button" class="vocab-rv-rate is-good" data-rv="rate" data-r="2"><span class="t">Nhớ</span><span class="s">' + esc(rvIntervalLabel(card, 2)) + '</span></button>'
        + '<button type="button" class="vocab-rv-rate is-easy" data-rv="rate" data-r="3"><span class="t">Dễ</span><span class="s">' + esc(rvIntervalLabel(card, 3)) + '</span></button>'
        + '</div>';
    }
    return h;
  }

  function renderSummaryHtml() {
    var r = review.results;
    var done = r.good + r.easy + r.again;
    var pct = done ? Math.round((r.good + r.easy) / done * 100) : 0;
    var today = todayStr(), tomorrow = addDaysStr(today, 1);
    var tableScopeItems = collectReviewItems(review.scope);
    var dueNow = 0, dueTomorrow = 0;
    tableScopeItems.forEach(function (it) {
      if (rowIsDue(it.row, today)) dueNow++;
      if (it.row.srs && it.row.srs.due === tomorrow) dueTomorrow++;
    });
    var missedRows = [];
    review.missed.forEach(function (c) { if (missedRows.indexOf(c) === -1) missedRows.push(c); });
    var h = '<div class="vocab-rv-sub">Hoàn thành ' + done + ' thẻ</div>';
    h += '<div class="vocab-rv-result"><div class="vocab-rv-pct">' + pct + '%</div><div class="vocab-rv-pct-label">nhớ / trả lời đúng</div></div>';
    h += '<div class="vocab-rv-stats">'
      + '<span class="vocab-rv-chip">Nhớ <b>' + r.good + '</b></span>'
      + '<span class="vocab-rv-chip">Dễ <b>' + r.easy + '</b></span>'
      + '<span class="vocab-rv-chip">Quên <b>' + r.again + '</b></span>'
      + '<span class="vocab-rv-chip">Process <b>+' + r.ticks + '</b></span>'
      + '</div>';
    h += '<p class="vocab-rv-hint">Còn đến hạn hôm nay: <b>' + dueNow + '</b> từ. Đến hạn ngày mai: <b>' + dueTomorrow + '</b> từ.</p>';
    if (missedRows.length) {
      h += '<div class="vocab-rv-label">Từ cần ôn lại</div><div class="vocab-rv-missed">'
        + missedRows.map(function (c) { return '<span class="vocab-rv-missed-item">' + fmt(c.row.vocabulary) + '</span>'; }).join('')
        + '</div>';
    }
    h += '<div class="vocab-rv-foot">'
      + (missedRows.length ? '<button type="button" class="vocab-rv-secondary" data-rv="retry">Ôn lại ' + missedRows.length + ' từ chưa nhớ</button>' : '')
      + '<button type="button" class="vocab-rv-primary" data-rv="close">Xong</button></div>';
    return h;
  }

  function renderReview() {
    if (!reviewRootEl || !review) return;
    var html;
    if (review.phase === 'setup') html = renderSetupHtml();
    else if (review.phase === 'summary') html = rvShell('Kết quả', renderSummaryHtml());
    else {
      var t = 'Ôn tập · ' + (review.scope.title || '');
      html = rvShell(t, renderCardHtml());
    }
    reviewRootEl.innerHTML = html;
    review.flipAnimation = null;
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetPromise([reviewRootEl]).catch(function () { /* bỏ qua */ });
    }
  }

  function onReviewClick(ev) {
    if (!review) return;
    var el = ev.target.closest ? ev.target.closest('[data-rv]') : null;
    if (!el) return;
    var act = el.getAttribute('data-rv');
    if (act === 'backdrop') {
      if (ev.target === el && review.phase !== 'card') closeReview();
    } else if (act === 'close') {
      closeReview();
    } else if (act === 'opt') {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      review.opts[k] = k === 'limit' ? parseInt(v, 10) : v;
      renderReview();
    } else if (act === 'shuffle') {
      review.opts.shuffle = !!el.checked;
    } else if (act === 'start') {
      startSession();
    } else if (act === 'flip') {
      if (review.phase === 'card') {
        review.flipped = !review.flipped;
        review.flipAnimation = review.flipped ? 'is-flipping-to-back' : 'is-flipping-to-front';
        renderReview();
      }
    } else if (act === 'rate') {
      if (review.phase === 'card' && review.flipped) {
        rateCard(currentCard(), parseInt(el.getAttribute('data-r'), 10));
        advance();
      }
    } else if (act === 'answer') {
      answerQuiz(parseInt(el.getAttribute('data-i'), 10));
    } else if (act === 'next') {
      if (review.phase === 'card' && review.answered != null) advance();
    } else if (act === 'retry') {
      var seen = [], list = [];
      review.missed.forEach(function (c) { if (seen.indexOf(c.row) === -1) { seen.push(c.row); list.push({ row: c.row, tbl: c.tbl, tab: c.tab }); } });
      startSession(list);
    }
  }

  function reviewKeydown(ev) {
    if (!review) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var key = ev.key;
    if (key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeReview(); return; }
    if (review.phase !== 'card') return;
    var quiz = review.opts.mode === 'quiz' && review.q;
    if (quiz) {
      if (review.answered == null) {
        var n = parseInt(key, 10);
        if (n >= 1 && n <= review.q.options.length) { ev.preventDefault(); answerQuiz(n - 1); }
      } else if (key === 'Enter' || key === ' ' || key === 'ArrowRight') {
        ev.preventDefault();
        advance();
      }
    } else if (key === ' ' || key === 'Enter') {
      ev.preventDefault();
      review.flipped = !review.flipped;
      review.flipAnimation = review.flipped ? 'is-flipping-to-back' : 'is-flipping-to-front';
      renderReview();
    } else if (review.flipped && (key === '1' || key === '2' || key === '3')) {
      ev.preventDefault();
      rateCard(currentCard(), parseInt(key, 10));
      advance();
    }
  }

  function render() {
    var scrollEl = root.querySelector('.vocab-tabs-scroll');
    var prevScroll = scrollEl ? scrollEl.scrollLeft : 0;
    /* Giữ vị trí cuộn của menu "Cột" và của vùng bảng qua lần render lại */
    var prevMenuEl = root.querySelector('.vocab-column-menu');
    var prevMenuScroll = prevMenuEl ? prevMenuEl.scrollTop : 0;
    var prevTableScroll = {};
    var prevScrollers = root.querySelectorAll('.vocab-table-card');
    for (var ps = 0; ps < prevScrollers.length; ps++) {
      var psEl = prevScrollers[ps].querySelector('.vocab-table-scroll');
      if (psEl) prevTableScroll[prevScrollers[ps].getAttribute('data-tid')] = { l: psEl.scrollLeft, t: psEl.scrollTop };
    }
    var activeTab = ensureActiveTab();
    var visibleTables = activeTab ? activeTab.tables : [];
    if (activeTab && activeTab.id === 'ielts') {
      visibleTables = activeTab.tables.filter(function (tbl) {
        return tbl.ieltsCategory === activeIeltsCategory && tbl.ieltsUnit === getIeltsUnit();
      });
    }

    var tabsHtml = state.tabs.map(function (t) {
      var isActive = activeTab && t.id === activeTab.id;
      var isEditing = editingId === t.id;
      var inner = isEditing
        ? '<input type="text" class="vocab-tab-input" id="vocab-rename-input" value="' + esc(t.name) + '" maxlength="40" autocomplete="off" aria-label="Đổi tên mục" />'
        : '<span class=\"vocab-tab-label\" title=\"' + esc(t.name) + ' (nhấp đúp để đổi tên)\">' + esc(t.name) + '</span>'
          + '<button type="button" class="vocab-tab-caret" data-vb="open-menu" data-id="' + esc(t.id) + '" title="Tùy chỉnh mục" aria-label="Tùy chỉnh mục ' + esc(t.name) + '" aria-haspopup="menu" aria-expanded="' + (menuState && menuState.id === t.id ? 'true' : 'false') + '">▾</button>';

      return '<div class="vocab-tab' + (isActive ? ' active' : '') + (isEditing ? ' is-editing' : '') + '" role="tab" tabindex="' + (isEditing ? '-1' : '0') + '" aria-selected="' + (isActive ? 'true' : 'false') + '" data-vb="select-tab" data-id="' + esc(t.id) + '" style="--tab-color:' + esc(t.color) + ';">'
        + inner
        + '</div>';
    }).join('');

    var bodyHtml;
    if (!activeTab) {
      bodyHtml = '<div class="card section-empty">'
        + '<div class="section-empty-title">Chưa có mục nào</div>'
        + '<p class="section-empty-text">Bấm “+ Thêm mục” để tạo mục mới hoặc khôi phục danh sách mặc định.</p>'
        + '<div class="vocab-empty-actions">'
        + '<button type="button" class="modal-btn modal-btn-primary" data-vb="open-add">+ Thêm mục</button>'
        + '<button type="button" class="modal-btn" data-vb="restore-defaults">Khôi phục mặc định</button>'
        + '</div>'
        + '</div>';
    } else {
      bodyHtml = '<div class="vocab-panel" id="vocab-panel" style="--tab-color:' + esc(activeTab.color) + ';">'
        + '<div class="card vocab-panel-head">'
        + '<div class="vocab-panel-title-wrap">'
        + '<span class="vocab-panel-dot" style="background:' + esc(activeTab.color) + ';"></span>'
        + '<h2 class="vocab-panel-title">' + esc(activeTab.name) + '</h2>'
        + (visibleTables.length ? '<span class="vocab-panel-count">' + visibleTables.length + ' bảng</span>' : '')
        + '</div>'
        + '<div class="vocab-panel-actions">'
        + '<button type="button" class="vocab-action-btn is-accent" data-vb="create-table">+ Tạo bảng</button>'
        + '<button type="button" class="vocab-action-btn" data-vb="open-import" data-id="' + esc(activeTab.id) + '">Nhập dữ liệu</button>'
        + '<button type="button" class="vocab-action-btn" data-vb="start-rename" data-id="' + esc(activeTab.id) + '">Đổi tên</button>'
        + '<button type="button" class="vocab-action-btn is-danger" data-vb="delete-tab" data-id="' + esc(activeTab.id) + '">Xóa mục</button>'
        + '</div>'
        + '</div>'
        + (activeTab.id === 'ielts'
          ? '<div class="card vocab-ielts-categories"><div class="week-tabs vocab-ielts-category-tabs">'
            + IELTS_CATEGORIES.map(function (category) {
                return '<button type="button" class="week-tab vocab-ielts-category' + (category.id === activeIeltsCategory ? ' active' : '') + '" data-vb="select-ielts-category" data-category="' + esc(category.id) + '">' + esc(category.name) + '</button>';
              }).join('')
            + '</div></div>'
          + renderIeltsCompletionHtml()
          : '')
        + renderTablesAreaHtml(activeTab, visibleTables)
        + (activeTab.id === 'ielts' ? renderIeltsActionsHtml() : '')
        + renderPosMenuHtml()
        + '</div>';
    }

    root.innerHTML = '<div class="vocab-tabs-wrap" id="vocab-tabs-wrap">'
      + '<div class="vocab-tabs-bar">'
      + '<button type="button" class="vocab-list-btn' + (listOpen ? ' active' : '') + '" data-vb="toggle-list" title="Danh sách các mục" aria-label="Danh sách các mục" aria-expanded="' + (listOpen ? 'true' : 'false') + '">☰</button>'
      + '<div class="vocab-tabs-scroll" role="tablist" aria-label="Các mục Vocabulary">'
      + (tabsHtml || '<div class="vocab-tabs-placeholder">Chưa có mục Vocabulary</div>')
      + '</div>'
      + '<button type="button" class="vocab-add-btn" data-vb="toggle-add" title="Thêm mục mới" aria-label="Thêm mục mới" aria-expanded="' + (addOpen ? 'true' : 'false') + '">+</button>'
      + '</div>'
      + renderListPopoverHtml()
      + renderMenuHtml()
      + renderAddPopoverHtml()
      + '</div>'
      + bodyHtml
      + renderImportModalHtml();

    typesetDefinitions();
    autoResizeAllCellTextareas();

    var newScrollEl = root.querySelector('.vocab-tabs-scroll');
    if (newScrollEl) newScrollEl.scrollLeft = prevScroll;
    var newMenuEl = root.querySelector('.vocab-column-menu');
    if (newMenuEl && prevMenuScroll) newMenuEl.scrollTop = prevMenuScroll;
    var newCards = root.querySelectorAll('.vocab-table-card');
    for (var ns = 0; ns < newCards.length; ns++) {
      var saved = prevTableScroll[newCards[ns].getAttribute('data-tid')];
      var nsEl = newCards[ns].querySelector('.vocab-table-scroll');
      if (saved && nsEl) { nsEl.scrollLeft = saved.l; nsEl.scrollTop = saved.t; }
    }

    if (editingId) {
      var renameInput = document.getElementById('vocab-rename-input');
      if (renameInput) { renameInput.focus(); renameInput.select(); }
    } else if (editingTableId) {
      var tblInput = document.getElementById('vocab-table-title-input');
      if (tblInput) { tblInput.focus(); tblInput.select(); }
    } else if (addOpen) {
      var addInput = document.getElementById('vocab-add-input');
      if (addInput) addInput.focus();
    }
  }

  function scrollTabIntoView(id) {
    var scrollEl = root.querySelector('.vocab-tabs-scroll');
    var tabEl = scrollEl && scrollEl.querySelector('[data-id="' + id + '"]');
    if (tabEl && tabEl.scrollIntoView) {
      tabEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }

  function openMenuFor(id, anchorEl) {
    if (menuState && menuState.id === id) {
      menuState = null;
      render();
      return;
    }
    addOpen = false;
    listOpen = false;
    editingId = null;
    editingTableId = null;
    posMenuState = null;
    var wrap = document.getElementById('vocab-tabs-wrap');
    if (!wrap || !anchorEl) return;
    var scale = zoomScale(wrap);
    var wrapRect = wrap.getBoundingClientRect();
    var btnRect = anchorEl.getBoundingClientRect();
    var menuW = 196;
    var wrapW = wrap.offsetWidth || (wrapRect.width / scale);
    var left = (btnRect.right - wrapRect.left) / scale - menuW;
    left = Math.max(0, Math.min(left, wrapW - menuW));
    var top = (btnRect.bottom - wrapRect.top) / scale + 6;
    menuState = { id: id, left: Math.round(left), top: Math.round(top) };
    render();
  }

  function openPosMenu(tid, rowIdx, anchorEl) {
    if (posMenuState && posMenuState.tid === tid && posMenuState.rowIdx === rowIdx) {
      posMenuState = null;
      render();
      return;
    }
    menuState = null;
    addOpen = false;
    listOpen = false;
    var panel = document.getElementById('vocab-panel');
    if (!panel || !anchorEl) return;
    var scale = zoomScale(panel);
    var panelRect = panel.getBoundingClientRect();
    var btnRect = anchorEl.getBoundingClientRect();
    var menuW = 160;
    var panelW = panel.offsetWidth || (panelRect.width / scale);
    var left = (btnRect.left - panelRect.left) / scale;
    left = Math.max(4, Math.min(left, panelW - menuW - 4));
    var top = (btnRect.bottom - panelRect.top) / scale + 4;
    posMenuState = { tid: tid, rowIdx: rowIdx, left: Math.round(left), top: Math.round(top), addMode: false };
    render();
  }

  function startRename(id) {
    if (findTabIndex(id) === -1) return;
    menuState = null;
    posMenuState = null;
    addOpen = false;
    listOpen = false;
    editingTableId = null;
    editingId = id;
    saveActiveId(id);
    render();
    scrollTabIntoView(id);
  }

  function commitRename(commit) {
    if (!editingId) return;
    var id = editingId;
    var input = document.getElementById('vocab-rename-input');
    var nextName = input ? input.value.trim() : '';
    editingId = null;
    if (commit && nextName) {
      var idx = findTabIndex(id);
      if (idx !== -1 && state.tabs[idx].name !== nextName) {
        state.tabs[idx].name = nextName;
        saveState();
      }
    }
    render();
  }

  function startTableRename(tableId) {
    var tab = ensureActiveTab();
    if (!tab || findTableIndex(tab, tableId) === -1) return;
    menuState = null;
    posMenuState = null;
    addOpen = false;
    listOpen = false;
    editingId = null;
    editingTableId = tableId;
    render();
  }

  function commitTableRename(commit) {
    if (!editingTableId) return;
    var tid = editingTableId;
    var input = document.getElementById('vocab-table-title-input');
    var nextTitle = input ? input.value.trim() : '';
    editingTableId = null;
    if (commit && nextTitle) {
      var tab = ensureActiveTab();
      var tIdx = findTableIndex(tab, tid);
      if (tIdx !== -1 && tab.tables[tIdx].title !== nextTitle) {
        tab.tables[tIdx].title = nextTitle;
        saveState();
      }
    }
    render();
  }

  function openAdd() {
    menuState = null;
    posMenuState = null;
    listOpen = false;
    editingId = null;
    editingTableId = null;
    addColor = nextDefaultColor();
    addOpen = true;
    render();
  }

  function addTab(name, color) {
    var trimmed = String(name || '').trim();
    if (!trimmed) return false;
    var id = makeId(trimmed);
    state.tabs.push({ id: id, name: trimmed, color: color || nextDefaultColor(), tables: [] });
    saveState();
    saveActiveId(id);
    addOpen = false;
    render();
    scrollTabIntoView(id);
    return true;
  }

  function deleteTab(id) {
    var idx = findTabIndex(id);
    if (idx === -1) return;
    state.tabs.splice(idx, 1);
    menuState = null;
    posMenuState = null;
    if (activeId === id) {
      var nextTab = state.tabs[idx] || state.tabs[idx - 1] || null;
      saveActiveId(nextTab ? nextTab.id : null);
    }
    saveState();
    render();
  }

  function moveTab(id, dir) {
    var idx = findTabIndex(id);
    var target = idx + dir;
    if (idx === -1 || target < 0 || target >= state.tabs.length) return;
    var item = state.tabs.splice(idx, 1)[0];
    state.tabs.splice(target, 0, item);
    menuState = null;
    saveState();
    render();
    scrollTabIntoView(id);
  }

  function createEmptyTable() {
    var tab = ensureActiveTab();
    if (!tab) return;
    var tid = makeTableId();
    var categoryTableCount = tab.id === 'ielts'
      ? tab.tables.filter(function (table) { return table.ieltsCategory === activeIeltsCategory && table.ieltsUnit === getIeltsUnit(); }).length
      : tab.tables.length;
    tab.tables.push({
      id: tid,
      title: 'Bảng ' + (categoryTableCount + 1),
      rows: [createEmptyRow()],
      columnWidths: {},
      hiddenColumns: {},
      ieltsCategory: tab.id === 'ielts' ? activeIeltsCategory : '',
      ieltsUnit: tab.id === 'ielts' ? getIeltsUnit() : 1
    });
    saveState();
    editingTableId = tid;
    render();
    var card = root.querySelector('.vocab-table-card[data-tid="' + tid + '"]');
    if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function openImportModal(tabId, targetTableId) {
    var idx = findTabIndex(tabId);
    if (idx === -1) return;
    var tab = state.tabs[idx];
    var categoryTableCount = tab.id === 'ielts'
      ? tab.tables.filter(function (table) { return table.ieltsCategory === activeIeltsCategory && table.ieltsUnit === getIeltsUnit(); }).length
      : tab.tables.length;
    menuState = null;
    posMenuState = null;
    addOpen = false;
    listOpen = false;
    editingId = null;
    editingTableId = null;
    importModal = {
      tabId: tabId,
      targetTableId: targetTableId || '',
      newTitle: 'Bảng ' + (categoryTableCount + 1),
      rawRows: null,
      sourceLabel: '',
      sheetUrl: '',
      firstRowHeader: true,
      mode: 'replace',
      loading: false,
      error: ''
    };
    render();
  }

  function commitImport() {
    if (!importModal || !importModal.rawRows || !importModal.rawRows.length) return;
    var idx = findTabIndex(importModal.tabId);
    if (idx === -1) return;
    var tab = state.tabs[idx];
    var importSections = splitImportSections(importModal.rawRows, importModal.firstRowHeader);
    var tIdx = importModal.targetTableId ? findTableIndex(tab, importModal.targetTableId) : -1;

    if (tIdx !== -1) {
      var tbl = tab.tables[tIdx];
      importSections.forEach(function (section, sectionIndex) {
        var mappedRows = convertImportRows(section, importModal.firstRowHeader);
        if (sectionIndex === 0) {
          tbl.rows = importModal.mode === 'append' ? tbl.rows.concat(mappedRows) : mappedRows;
        } else {
          tab.tables.push({
            id: makeTableId(),
            title: getImportSectionTitle(section, sectionIndex, importModal.sourceLabel),
            rows: mappedRows,
            columnWidths: {},
            hiddenColumns: {},
            ieltsCategory: tab.id === 'ielts' ? activeIeltsCategory : '',
            ieltsUnit: tab.id === 'ielts' ? getIeltsUnit() : 1
          });
        }
      });
    } else {
      var titleEl = document.getElementById('vocab-import-title');
      var titleVal = titleEl ? titleEl.value.trim() : importModal.newTitle.trim();
      importSections.forEach(function (section, sectionIndex) {
        var mappedRows = convertImportRows(section, importModal.firstRowHeader);
        tab.tables.push({
          id: makeTableId(),
          title: importSections.length === 1
            ? (titleVal || ('Bảng ' + (tab.tables.length + 1)))
            : getImportSectionTitle(section, sectionIndex, importModal.sourceLabel),
          rows: mappedRows,
          columnWidths: {},
          hiddenColumns: {},
          ieltsCategory: tab.id === 'ielts' ? activeIeltsCategory : '',
          ieltsUnit: tab.id === 'ielts' ? getIeltsUnit() : 1
        });
      });
    }

    if (saveState()) {
      importModal = null;
      render();
    }
  }

  function clearTableDragMarkers() {
    var cards = root.querySelectorAll('.vocab-table-card');
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.remove('is-dragging', 'is-drag-before', 'is-drag-after');
    }
  }

  function markTableDropTarget(card, clientY) {
    clearTableDragMarkers();
    if (!card) return null;
    var cards = root.querySelectorAll('.vocab-table-card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-tid') === draggedTableId) {
        cards[i].classList.add('is-dragging');
        break;
      }
    }
    var rect = card.getBoundingClientRect();
    var position = clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    card.classList.add(position === 'before' ? 'is-drag-before' : 'is-drag-after');
    return position;
  }

  function moveTable(sourceId, targetId, position) {
    if (!sourceId || !targetId || sourceId === targetId) return false;
    var tab = ensureActiveTab();
    if (!tab) return false;
    var sourceIndex = findTableIndex(tab, sourceId);
    var targetIndex = findTableIndex(tab, targetId);
    if (sourceIndex === -1 || targetIndex === -1) return false;

    var moved = tab.tables.splice(sourceIndex, 1)[0];
    targetIndex = findTableIndex(tab, targetId);
    var insertIndex = targetIndex + (position === 'after' ? 1 : 0);
    tab.tables.splice(insertIndex, 0, moved);
    saveState();
    render();
    return true;
  }

  root.addEventListener('dragstart', function (ev) {
    var handle = ev.target.closest ? ev.target.closest('[data-vb-table-drag-handle]') : null;
    if (!handle) return;
    draggedTableId = handle.getAttribute('data-tid');
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', draggedTableId);
    }
  });

  root.addEventListener('dragover', function (ev) {
    if (!draggedTableId) return;
    var card = ev.target.closest ? ev.target.closest('.vocab-table-card[data-tid]') : null;
    if (!card) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    card.setAttribute('data-vb-drop-position', markTableDropTarget(card, ev.clientY) || '');
  });

  root.addEventListener('dragleave', function (ev) {
    var card = ev.target.closest ? ev.target.closest('.vocab-table-card[data-tid]') : null;
    if (card) card.classList.remove('is-drag-before', 'is-drag-after');
  });

  root.addEventListener('drop', function (ev) {
    if (!draggedTableId) return;
    var card = ev.target.closest ? ev.target.closest('.vocab-table-card[data-tid]') : null;
    if (!card) return;
    ev.preventDefault();
    var targetId = card.getAttribute('data-tid');
    var position = markTableDropTarget(card, ev.clientY) || card.getAttribute('data-vb-drop-position') || 'before';
    moveTable(draggedTableId, targetId, position);
    draggedTableId = null;
    clearTableDragMarkers();
  });

  root.addEventListener('dragend', function () {
    draggedTableId = null;
    clearTableDragMarkers();
  });

  root.addEventListener('pointerdown', function (ev) {
    var handle = ev.target.closest ? ev.target.closest('[data-vb-table-drag-handle]') : null;
    if (!handle || (ev.pointerType !== 'touch' && ev.pointerType !== 'pen')) return;
    tableDragPointer = {
      pointerId: ev.pointerId,
      sourceId: handle.getAttribute('data-tid'),
      targetId: null,
      position: 'before',
      active: false,
      startX: ev.clientX,
      startY: ev.clientY
    };
    draggedTableId = tableDragPointer.sourceId;
  });

  document.addEventListener('pointermove', function (ev) {
    if (!tableDragPointer || ev.pointerId !== tableDragPointer.pointerId) return;
    var dx = ev.clientX - tableDragPointer.startX;
    var dy = ev.clientY - tableDragPointer.startY;
    if (!tableDragPointer.active && Math.sqrt(dx * dx + dy * dy) < 6) return;
    tableDragPointer.active = true;
    ev.preventDefault();
    var card = document.elementFromPoint(ev.clientX, ev.clientY);
    card = card && card.closest ? card.closest('.vocab-table-card[data-tid]') : null;
    tableDragPointer.targetId = card ? card.getAttribute('data-tid') : null;
    tableDragPointer.position = card ? markTableDropTarget(card, ev.clientY) : 'before';
  }, { passive: false });

  document.addEventListener('pointerup', function (ev) {
    if (!tableDragPointer || ev.pointerId !== tableDragPointer.pointerId) return;
    if (tableDragPointer.active && tableDragPointer.targetId) {
      moveTable(tableDragPointer.sourceId, tableDragPointer.targetId, tableDragPointer.position);
    }
    tableDragPointer = null;
    draggedTableId = null;
    clearTableDragMarkers();
  });

  document.addEventListener('pointercancel', function (ev) {
    if (!tableDragPointer || ev.pointerId !== tableDragPointer.pointerId) return;
    tableDragPointer = null;
    draggedTableId = null;
    clearTableDragMarkers();
  });

  root.addEventListener('click', function (ev) {
    var actEl = ev.target.closest ? ev.target.closest('[data-vb]') : null;
    if (!actEl) return;
    var act = actEl.getAttribute('data-vb');
    var id = actEl.getAttribute('data-id');
    var tid = actEl.getAttribute('data-tid');

    if (act === 'noop') return;
    if (act === 'open-menu') {
      ev.stopPropagation();
      openMenuFor(id, actEl);
    } else if (act === 'open-pos') {
      ev.stopPropagation();
      openPosMenu(tid, parseInt(actEl.getAttribute('data-r'), 10), actEl);
    } else if (act === 'toggle-add-pos') {
      if (posMenuState) {
        posMenuState.addMode = true;
        render();
        setTimeout(function () {
          var input = document.getElementById('vocab-pos-add-input');
          if (input) input.focus();
        }, 0);
      }
    } else if (act === 'set-pos') {
      var tabPos = ensureActiveTab();
      var ptIdx = findTableIndex(tabPos, tid);
      var prIdx = parseInt(actEl.getAttribute('data-r'), 10);
      if (ptIdx !== -1 && tabPos.tables[ptIdx].rows[prIdx]) {
        tabPos.tables[ptIdx].rows[prIdx].pos = actEl.getAttribute('data-pos') || '';
        posMenuState = null;
        saveState();
        render();
      }
    } else if (act === 'select-tab') {
      if (editingId === id) return;
      if (editingId) commitRename(true);
      if (editingTableId) commitTableRename(true);
      menuState = null;
      posMenuState = null;
      listOpen = false;
      addOpen = false;
      mergeModeTid = null;
      mergeSelected = {};
      saveActiveId(id);
      render();
      scrollTabIntoView(id);
    } else if (act === 'toggle-list') {
      menuState = null;
      posMenuState = null;
      addOpen = false;
      listOpen = !listOpen;
      render();
    } else if (act === 'jump-tab') {
      if (editingId) commitRename(true);
      if (editingTableId) commitTableRename(true);
      menuState = null;
      posMenuState = null;
      listOpen = false;
      addOpen = false;
      mergeModeTid = null;
      mergeSelected = {};
      saveActiveId(id);
      render();
      scrollTabIntoView(id);
    } else if (act === 'select-ielts-category') {
      var categoryId = actEl.getAttribute('data-category');
      if (IELTS_CATEGORIES.some(function (category) { return category.id === categoryId; })) {
        saveActiveIeltsCategory(categoryId);
        editingTableId = null;
        mergeModeTid = null;
        mergeSelected = {};
        render();
      }
    } else if (act === 'select-ielts-completion') {
      setIeltsCompletionActive(actEl.getAttribute('data-category'), parseInt(actEl.getAttribute('data-number'), 10));
      render();
    } else if (act === 'toggle-ielts-done') {
      var doneKey = activeIeltsCategory + ':' + getIeltsUnit();
      if (state.ieltsDone[doneKey]) delete state.ieltsDone[doneKey];
      else state.ieltsDone[doneKey] = true;
      saveState();
      render();
    } else if (act === 'inc-ielts-completion') {
      adjustIeltsCompletionMax(actEl.getAttribute('data-category'), 1);
      render();
    } else if (act === 'dec-ielts-completion') {
      var decCategory = actEl.getAttribute('data-category');
      var lastStatus = getIeltsCompletionStatus(decCategory, getIeltsCompletionMax(decCategory));
      var lastHasTable = state.tabs[findTabIndex('ielts')].tables.some(function (tbl) {
        return tbl.ieltsCategory === decCategory && tbl.ieltsUnit === getIeltsCompletionMax(decCategory);
      });
      if (lastStatus.done || lastHasTable) return;
      adjustIeltsCompletionMax(decCategory, -1);
      var decMax = getIeltsCompletionMax(decCategory);
      if (getIeltsCompletionActive(decCategory) > decMax) setIeltsCompletionActive(decCategory, decMax);
      render();
    } else if (act === 'start-rename') {
      startRename(id);
    } else if (act === 'move-left') {
      moveTab(id, -1);
    } else if (act === 'move-right') {
      moveTab(id, 1);
    } else if (act === 'set-color') {
      var idx = findTabIndex(id);
      if (idx !== -1) {
        state.tabs[idx].color = actEl.getAttribute('data-color');
        saveState();
        render();
      }
    } else if (act === 'delete-tab') {
      deleteTab(id);
    } else if (act === 'toggle-add') {
      if (addOpen) { addOpen = false; render(); }
      else openAdd();
    } else if (act === 'open-add') {
      openAdd();
    } else if (act === 'close-add') {
      addOpen = false;
      render();
    } else if (act === 'pick-add-color') {
      addColor = actEl.getAttribute('data-color');
      var form = document.getElementById('vocab-add-form');
      var input = document.getElementById('vocab-add-input');
      var curVal = input ? input.value : '';
      if (form) {
        form.querySelectorAll('.vocab-swatch').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-color').toLowerCase() === addColor.toLowerCase());
        });
      }
      if (input) { input.value = curVal; input.focus(); }
    } else if (act === 'restore-defaults') {
      state.tabs = cloneDefaults();
      saveState();
      saveActiveId(state.tabs[0].id);
      render();
    } else if (act === 'create-table') {
      createEmptyTable();
    } else if (act === 'reset-column-widths') {
      var resetTab = ensureActiveTab();
      var resetIdx = findTableIndex(resetTab, tid);
      if (resetIdx !== -1) {
        resetTab.tables[resetIdx].columnWidths = {};
        saveState();
        render();
      }
    } else if (act === 'toggle-column-menu') {
      columnMenuTid = columnMenuTid === tid ? null : tid;
      render();
    } else if (act === 'show-all-columns') {
      var showTab = ensureActiveTab();
      var showIdx = findTableIndex(showTab, tid);
      if (showIdx !== -1) {
        showTab.tables[showIdx].hiddenColumns = {};
        saveState();
        render();
      }
    } else if (act === 'open-review') {
      openReview({ type: 'table', tid: tid });
    } else if (act === 'toggle-collapse') {
      var colTab = ensureActiveTab();
      var colIdx = findTableIndex(colTab, tid);
      if (colIdx !== -1) {
        colTab.tables[colIdx].collapsed = !colTab.tables[colIdx].collapsed;
        if (columnMenuTid === tid) columnMenuTid = null;
        saveState();
        render();
      }
    } else if (act === 'rename-table') {
      startTableRename(tid);
    } else if (act === 'delete-table') {
      var curT = ensureActiveTab();
      var delIdx = findTableIndex(curT, tid);
      if (delIdx !== -1) {
        curT.tables.splice(delIdx, 1);
        delete filterQueries[tid];
        if (editingTableId === tid) editingTableId = null;
        if (posMenuState && posMenuState.tid === tid) posMenuState = null;
        if (mergeModeTid === tid) { mergeModeTid = null; mergeSelected = {}; }
        saveState();
        render();
      }
    } else if (act === 'open-import') {
      openImportModal(id, tid || '');
    } else if (act === 'close-import') {
      importModal = null;
      render();
    } else if (act === 'close-import-backdrop') {
      if (ev.target === actEl) { importModal = null; render(); }
    } else if (act === 'pick-file') {
      var fi = document.getElementById('vocab-import-file');
      if (fi) fi.click();
    } else if (act === 'pick-doc') {
      var fd = document.getElementById('vocab-import-doc');
      if (fd) fd.click();
    } else if (act === 'fetch-sheet') {
      if (!importModal) return;
      var urlEl = document.getElementById('vocab-sheet-url');
      importModal.sheetUrl = urlEl ? urlEl.value.trim() : importModal.sheetUrl;
      importModal.loading = true;
      importModal.error = '';
      render();
      fetchGoogleSheetRows(importModal.sheetUrl).then(function (rows) {
        if (!importModal) return;
        importModal.loading = false;
        importModal.rawRows = rows;
        importModal.sourceLabel = 'Google Sheet';
        importModal.error = '';
        render();
      }).catch(function (err) {
        if (!importModal) return;
        importModal.loading = false;
        importModal.error = err && err.message ? err.message : 'Không tải được dữ liệu.';
        render();
      });
    } else if (act === 'commit-import') {
      commitImport();
    } else if (act === 'batch-lookup') {
      batchLookupTable(tid);
    } else if (act === 'add-row') {
      var tab = ensureActiveTab();
      var tIdx = findTableIndex(tab, tid);
      if (tIdx === -1) return;
      var newIdx = tab.tables[tIdx].rows.length;
      tab.tables[tIdx].rows.push(createEmptyRow());
      filterQueries[tid] = '';
      saveState();
      render();
      var newVocab = root.querySelector('tr[data-tid="' + tid + '"][data-r="' + newIdx + '"] [data-vb-field="vocabulary"]');
      if (newVocab) newVocab.focus();
    } else if (act === 'clear-revision') {
      var revTab = ensureActiveTab();
      var revIdx = findTableIndex(revTab, tid);
      if (revIdx !== -1) {
        var revRows = revTab.tables[revIdx].rows;
        var clearedAny = false;
        for (var rr = 0; rr < revRows.length; rr++) {
          if (revRows[rr].revision !== '') {
            revRows[rr].revision = '';
            clearedAny = true;
          }
        }
        if (clearedAny) {
          saveState();
          render();
        }
      }
    } else if (act === 'del-row') {
      var curTab = ensureActiveTab();
      var drIdx = findTableIndex(curTab, tid);
      var rIdx = parseInt(actEl.getAttribute('data-r'), 10);
      if (drIdx !== -1 && !isNaN(rIdx) && curTab.tables[drIdx].rows[rIdx]) {
        var tblRows = curTab.tables[drIdx].rows;
        var wasHead = !tblRows[rIdx].mergeWithPrev;
        tblRows.splice(rIdx, 1);
        if (wasHead && tblRows[rIdx]) tblRows[rIdx].mergeWithPrev = false;
        if (tblRows[0]) tblRows[0].mergeWithPrev = false;
        mergeSelected = {};
        posMenuState = null;
        saveState();
        render();
      }
    } else if (act === 'toggle-merge-mode') {
      if (mergeModeTid === tid) {
        mergeModeTid = null;
        mergeSelected = {};
      } else {
        mergeModeTid = tid;
        mergeSelected = {};
      }
      render();
    } else if (act === 'exit-merge') {
      mergeModeTid = null;
      mergeSelected = {};
      render();
    } else if (act === 'toggle-merge-row') {
      var mrIdx = parseInt(actEl.getAttribute('data-r'), 10);
      var mSpan = parseInt(actEl.getAttribute('data-span'), 10) || 1;
      if (!isNaN(mrIdx)) {
        var checked = !!actEl.checked;
        for (var k = 0; k < mSpan; k++) {
          if (checked) mergeSelected[mrIdx + k] = true;
          else delete mergeSelected[mrIdx + k];
        }
        render();
      }
    } else if (act === 'merge-selected') {
      var mTab = ensureActiveTab();
      var mIdx = findTableIndex(mTab, tid);
      if (mIdx === -1) return;
      var mRows = mTab.tables[mIdx].rows;
      var picks = Object.keys(mergeSelected)
        .map(function (k) { return parseInt(k, 10); })
        .filter(function (n) { return !isNaN(n) && mergeSelected[n] && n >= 0 && n < mRows.length; })
        .sort(function (a, b) { return a - b; });
      if (picks.length >= 2) {
        var minR = picks[0];
        var maxR = picks[picks.length - 1];
        for (var r = minR + 1; r <= maxR; r++) {
          mRows[r].mergeWithPrev = true;
        }
        if (maxR + 1 < mRows.length) {
          mRows[maxR + 1].mergeWithPrev = false;
        }
        if (mRows[0]) mRows[0].mergeWithPrev = false;
        mergeSelected = {};
        saveState();
        render();
      }
    } else if (act === 'merge-all') {
      var maTab = ensureActiveTab();
      var maIdx = findTableIndex(maTab, tid);
      if (maIdx !== -1 && maTab.tables[maIdx].rows.length >= 2) {
        var maRows = maTab.tables[maIdx].rows;
        maRows[0].mergeWithPrev = false;
        for (var a = 1; a < maRows.length; a++) maRows[a].mergeWithPrev = true;
        mergeSelected = {};
        mergeModeTid = null;
        saveState();
        render();
      }
    } else if (act === 'unmerge-group') {
      var ugTab = ensureActiveTab();
      var ugIdx = findTableIndex(ugTab, tid);
      var startR = parseInt(actEl.getAttribute('data-r'), 10);
      if (ugIdx !== -1 && !isNaN(startR)) {
        var ugRows = ugTab.tables[ugIdx].rows;
        for (var u = startR + 1; u < ugRows.length; u++) {
          if (!ugRows[u].mergeWithPrev) break;
          ugRows[u].mergeWithPrev = false;
        }
        mergeSelected = {};
        saveState();
        render();
      }
    } else if (act === 'unmerge-all') {
      var uaTab = ensureActiveTab();
      var uaIdx = findTableIndex(uaTab, tid);
      if (uaIdx !== -1) {
        uaTab.tables[uaIdx].rows.forEach(function (rw) { rw.mergeWithPrev = false; });
        mergeSelected = {};
        saveState();
        render();
      }
    } else if (act === 'toggle-proc') {
      var pTab = ensureActiveTab();
      var pt = findTableIndex(pTab, tid);
      var pr = parseInt(actEl.getAttribute('data-r'), 10);
      var pp = parseInt(actEl.getAttribute('data-p'), 10);
      if (pt !== -1 && !isNaN(pr) && !isNaN(pp) && pTab.tables[pt].rows[pr]) {
        var rowObj = pTab.tables[pt].rows[pr];
        rowObj.process[pp] = !rowObj.process[pp];
        var isOn = rowObj.process[pp];
        actEl.classList.toggle('is-done', isOn);
        actEl.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        actEl.textContent = isOn ? '✓' : '';
        var pct = computeCompletePct(rowObj);
        var tr = actEl.closest('tr');
        if (tr) {
          var pctCell = tr.querySelector('[data-vb-pct]');
          var barCell = tr.querySelector('[data-vb-bar]');
          if (pctCell) pctCell.textContent = pct + '%';
          if (barCell) barCell.innerHTML = renderBarHtml(pct);
        }
        saveState();
      }
    }
  });

  root.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t) return;
    if (t.hasAttribute && t.hasAttribute('data-vb-toggle-column')) {
      var visibilityTid = t.getAttribute('data-vb-toggle-column');
      var visibilityCol = t.getAttribute('data-col');
      var visibilityTab = ensureActiveTab();
      var visibilityIdx = findTableIndex(visibilityTab, visibilityTid);
      if (visibilityIdx !== -1 && visibilityCol) {
        var visibilityTable = visibilityTab.tables[visibilityIdx];
        visibilityTable.hiddenColumns = visibilityTable.hiddenColumns || {};
        if (t.checked) delete visibilityTable.hiddenColumns[visibilityCol];
        else visibilityTable.hiddenColumns[visibilityCol] = true;
        saveState();
        render();
      }
      return;
    }
    if (t.id === 'vocab-import-file' || t.id === 'vocab-import-doc') {
      var f = t.files && t.files[0];
      t.value = '';
      if (!f || !importModal) return;
      importModal.loading = true;
      importModal.docLoading = (t.id === 'vocab-import-doc');
      importModal.error = '';
      render();
      parseFile(f, function (err, rows, meta) {
        if (!importModal) return;
        importModal.loading = false;
        importModal.docLoading = false;
        if (!err && meta && typeof meta.firstRowHeader === 'boolean') importModal.firstRowHeader = meta.firstRowHeader;
        if (err) {
          importModal.error = err.message || 'Không đọc được file.';
        } else if (!rows || !rows.length) {
          importModal.error = 'File không có dữ liệu.';
        } else {
          importModal.rawRows = rows;
          importModal.sourceLabel = f.name;
          if (!importModal.targetTableId && /^Bảng \d+$/.test(importModal.newTitle)) {
            var baseName = f.name.replace(/\.[^.]+$/, '');
            if (baseName) importModal.newTitle = baseName;
          }
          importModal.error = '';
        }
        render();
      });
    } else if (t.id === 'vocab-import-target' && importModal) {
      importModal.targetTableId = t.value;
      render();
    } else if (t.id === 'vocab-first-header' && importModal) {
      importModal.firstRowHeader = !!t.checked;
      render();
    } else if (t.name === 'vocab-import-mode' && importModal) {
      importModal.mode = t.value === 'append' ? 'append' : 'replace';
    }
  });

  root.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t) return;
    if (t.id === 'vocab-sheet-url' && importModal) {
      importModal.sheetUrl = t.value;
    } else if (t.id === 'vocab-import-title' && importModal) {
      importModal.newTitle = t.value;
    } else if (t.hasAttribute('data-vb-filter')) {
      var ftid = t.getAttribute('data-vb-filter');
      var pos = t.selectionStart;
      filterQueries[ftid] = t.value;
      render();
      var fi = root.querySelector('[data-vb-filter="' + ftid + '"]');
      if (fi) { fi.focus(); if (pos != null) fi.setSelectionRange(pos, pos); }
    } else if (t.hasAttribute('data-vb-field')) {
      var curTab = ensureActiveTab();
      var tid = t.getAttribute('data-vb-tid');
      var tIdx = findTableIndex(curTab, tid);
      var r = parseInt(t.getAttribute('data-vb-r'), 10);
      var field = t.getAttribute('data-vb-field');
      if (tIdx === -1 || isNaN(r) || !curTab.tables[tIdx].rows[r]) return;
      var row = curTab.tables[tIdx].rows[r];
      var val = (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') ? t.value : t.textContent;
      if (t.tagName === 'TEXTAREA') autoResizeCellTextarea(t);
      row[field] = val;
      saveState();

      var tr = t.closest('tr');
      if (field === 'meaning' && tr) {
        var wordCell = tr.querySelector('[data-vb-word]');
        if (wordCell) {
          wordCell.innerHTML = val ? esc(val) : '<span class="vocab-check-empty">—</span>';
        }
      }
      if ((field === 'vocabulary' || field === 'revision') && tr) {
        var checkCell = tr.querySelector('[data-vb-check]');
        if (checkCell) checkCell.innerHTML = renderCheckBadgeHtml(row);
      }
      if (field === 'vocabulary') {
        if (!val.trim()) {
          clearRowDependentFields(tid, r, tr);
          return;
        }
        scheduleRowLookup(tid, r);
      }
    }
  });

  root.addEventListener('mousedown', function (ev) {
    var cell = ev.target.closest ? ev.target.closest('[data-vb-field="definition"]') : null;
    if (cell) restoreDefinitionSource(cell);
  });

  root.addEventListener('focusin', function (ev) {
    var cell = ev.target.closest ? ev.target.closest('[data-vb-field="definition"]') : null;
    if (cell && cell.getAttribute && cell.getAttribute('data-vb-field') === 'definition') {
      restoreDefinitionSource(cell);
    }
  });

  root.addEventListener('focusout', function (ev) {
    var cell = ev.target.closest ? ev.target.closest('[data-vb-field="definition"]') : null;
    if (cell && cell.getAttribute && cell.getAttribute('data-vb-field') === 'definition') {
      typesetDefinition(cell);
    }
  });

  document.addEventListener('mathjax-ready', typesetDefinitions);

  /* Dán vào ô văn bản chỉ lấy chữ thuần, tránh chèn HTML rác */
  root.addEventListener('paste', function (ev) {
    var t = ev.target;
    if (t && t.classList && t.classList.contains('vocab-cell-area')) {
      ev.preventDefault();
      var text = (ev.clipboardData || window.clipboardData).getData('text/plain');
      if (document.queryCommandSupported && document.queryCommandSupported('insertText')) {
        document.execCommand('insertText', false, text);
      } else {
        t.textContent = text;
      }
    }
  });

  /* Nhấp đúp vào mép cột: tự chỉnh độ rộng cột vừa với nội dung dài nhất (như Excel).
     Trả về 0 với cột không có chữ để đo (Process, Bar) để dùng độ rộng mặc định. */
  /* Ghi lại độ rộng thực của mọi cột đang hiện (cột nào chưa có độ rộng riêng), để khi đổi
     một cột thì các cột còn lại đứng yên, viền không bị nhảy. Trả về true nếu có thay đổi. */
  function freezeColumnWidths(table, tbl) {
    tbl.columnWidths = tbl.columnWidths || {};
    var changed = false;
    var ths = table.querySelectorAll('thead th[data-vb-col]');
    for (var i = 0; i < ths.length; i++) {
      var c = ths[i].getAttribute('data-vb-col');
      if (ths[i].style.display === 'none' || parseInt(tbl.columnWidths[c], 10) > 0) continue;
      var w = Math.round(ths[i].getBoundingClientRect().width / zoomScale(ths[i]));
      if (!w) continue;
      tbl.columnWidths[c] = w;
      changed = true;
      var cells = table.querySelectorAll('[data-vb-col="' + c + '"]');
      for (var j = 0; j < cells.length; j++) {
        cells[j].style.width = w + 'px';
        cells[j].style.minWidth = w + 'px';
      }
    }
    return changed;
  }

  var fitCanvas = null;
  function measureColumnFit(table, col) {
    if (col === 'process' || col === 'bar') return 0;
    var cells = table.querySelectorAll('[data-vb-col="' + col + '"]');
    if (!cells.length) return 0;
    if (!fitCanvas) fitCanvas = document.createElement('canvas');
    var ctx = fitCanvas.getContext('2d');
    var best = 0;
    function px(v) { return parseFloat(v) || 0; }
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var isHead = cell.tagName === 'TH';
      var target = cell.querySelector('input.vocab-cell-input, textarea.vocab-cell-input, .vocab-cell-area');
      var el = target || cell;
      var cs = window.getComputedStyle(el);
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var lines;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) lines = String(target.value || '').split('\n');
      else if (target) lines = (target.innerText || target.textContent || '').split('\n');
      else if (isHead) { var lab = cell.querySelector('span'); lines = [lab ? lab.textContent : cell.textContent]; }
      else lines = [cell.textContent || ''];
      var textW = 0;
      for (var j = 0; j < lines.length; j++) {
        var w = ctx.measureText(lines[j].replace(/\s+$/, '')).width;
        if (w > textW) textW = w;
      }
      var ccs = window.getComputedStyle(cell);
      var extra = px(ccs.paddingLeft) + px(ccs.paddingRight) + 4;
      if (target) extra += px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth);
      if (isHead) extra += 10;
      if (col === 'pos') extra += 30;
      if (textW + extra > best) best = textW + extra;
    }
    var minWidth = col === 'action' ? 40 : (col === 'id' ? 56 : 70);
    return Math.round(Math.min(520, Math.max(minWidth, best + 6)));
  }

  root.addEventListener('dblclick', function (ev) {
    var resizeHandle = ev.target.closest ? ev.target.closest('[data-vb="resize-col"]') : null;
    if (resizeHandle) {
      ev.preventDefault();
      ev.stopPropagation();
      var fitTid = resizeHandle.getAttribute('data-tid');
      var fitCol = resizeHandle.getAttribute('data-col');
      var fitTab = ensureActiveTab();
      var fitTableIdx = findTableIndex(fitTab, fitTid);
      var fitTableEl = resizeHandle.closest('table');
      if (fitTableIdx !== -1 && fitTableEl) {
        var fitTable = fitTab.tables[fitTableIdx];
        fitTable.columnWidths = fitTable.columnWidths || {};
        freezeColumnWidths(fitTableEl, fitTable);
        var fitWidth = measureColumnFit(fitTableEl, fitCol);
        if (fitWidth) fitTable.columnWidths[fitCol] = fitWidth;
        saveState();
        render();
      }
      return;
    }
    var tabEl = ev.target.closest ? ev.target.closest('.vocab-tab') : null;
    if (!tabEl || (ev.target.closest && ev.target.closest('.vocab-tab-caret'))) return;
    startRename(tabEl.getAttribute('data-id'));
  });

  /* Chiều rộng bảng = tổng chiều rộng các cột đã đặt, không tự giãn ra. */
  function syncTableWidths() {
    var tables = root.querySelectorAll('.vocab-table');
    for (var t = 0; t < tables.length; t++) {
      var ths = tables[t].querySelectorAll('thead th');
      var sum = 0;
      for (var i = 0; i < ths.length; i++) {
        if (ths[i].style.display === 'none') continue;
        sum += parseFloat(ths[i].style.width) || parseFloat(window.getComputedStyle(ths[i]).width) || 0;
      }
      if (sum) tables[t].style.width = Math.round(sum) + 'px';
    }
  }
  /* Thu nhỏ chữ của các tab cho đến khi thấy đủ tên (tối thiểu 8px),
     chỉ khi vẫn không đủ chỗ mới rút gọn bằng dấu "…". */
  var TAB_FS_MAX = 12, TAB_FS_MIN = 8;
  function fitTabLabels() {
    var scroll = root.querySelector('.vocab-tabs-scroll');
    if (!scroll || !scroll.clientWidth) return;
    if (scroll.querySelector('.vocab-tab input')) return; /* đang đổi tên */
    var labels = scroll.querySelectorAll('.vocab-tab-label');
    if (!labels.length) return;
    function truncated() {
      for (var i = 0; i < labels.length; i++) {
        if (labels[i].scrollWidth > labels[i].clientWidth + 0.5) return true;
      }
      return false;
    }
    scroll.classList.remove('is-wrapped');
    var size = TAB_FS_MAX;
    scroll.style.setProperty('--vocab-tab-fs', size + 'px');
    while (size > TAB_FS_MIN && truncated()) {
      size -= 0.5;
      scroll.style.setProperty('--vocab-tab-fs', size + 'px');
    }
    /* Chừa thêm một chút chỗ trống để không bị cắt lại khi thanh cuộn dọc của trang xuất hiện
       hoặc trình duyệt làm tròn khác nhau */
    if (size < TAB_FS_MAX && size > TAB_FS_MIN) {
      size -= 0.5;
      scroll.style.setProperty('--vocab-tab-fs', size + 'px');
    }
    /* Vẫn không đủ chỗ trên một hàng: cho các tab xuống hàng, giữ chữ đọc được */
    if (truncated()) {
      scroll.classList.add('is-wrapped');
      scroll.style.setProperty('--vocab-tab-fs', '11px');
    }
  }
  var fitQueued = false, fitTimers = [], tabsResizeObs = null, observedScroll = null;
  function queueFitTabs() {
    if (fitQueued) return;
    fitQueued = true;
    window.requestAnimationFrame(function () {
      fitQueued = false;
      try { fitTabLabels(); } catch (e) { /* bỏ qua */ }
      /* Đo thêm sau khi bố cục ổn định (thanh cuộn trang, bảng lớn, font tải xong) */
      fitTimers.forEach(clearTimeout);
      fitTimers = [120, 500].map(function (ms) {
        return setTimeout(function () { try { fitTabLabels(); } catch (e) { /* bỏ qua */ } }, ms);
      });
      var sc = root.querySelector('.vocab-tabs-scroll');
      if (tabsResizeObs && sc && sc !== observedScroll) {
        if (observedScroll) tabsResizeObs.unobserve(observedScroll);
        tabsResizeObs.observe(sc);
        observedScroll = sc;
      }
    });
  }
  window.addEventListener('resize', queueFitTabs);
  if (window.ResizeObserver) {
    tabsResizeObs = new ResizeObserver(queueFitTabs);
    tabsResizeObs.observe(root);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFitTabs);
  queueFitTabs();

  if (window.MutationObserver) {
    var syncQueued = false;
    new MutationObserver(function () {
      if (syncQueued) return;
      syncQueued = true;
      window.requestAnimationFrame(function () {
        syncQueued = false;
        syncTableWidths();
        if (!colResize) queueFitTabs();
      });
    }).observe(root, { childList: true, subtree: true });
  }

  function getColumnMinWidth(col) {
    return col === 'action' ? 40 : (col === 'id' ? 56 : 70);
  }

  function applyResizingFrame() {
    if (!colResize) return;
    colResize.rafId = 0;
    if (!colResize.moved) {
      if (Math.abs(colResize.lastClientX - colResize.startX) < 3) return; /* chỉ nhấp, chưa kéo: giữ nguyên */
      colResize.moved = true;
      colResize.table.classList.add('is-resizing-columns');
      document.body.classList.add('vocab-is-resizing-columns');
    }
    var width = Math.round(
      Math.max(colResize.minWidth, colResize.startWidth + (colResize.lastClientX - colResize.startX) / colResize.scale)
    );
    colResize.currentWidth = width;
    var cells = colResize.table.querySelectorAll('[data-vb-col="' + colResize.col + '"]');
    for (var i = 0; i < cells.length; i++) {
      cells[i].style.width = width + 'px';
      cells[i].style.minWidth = width + 'px';
      cells[i].style.maxWidth = 'none';
    }
    if (colResize.col === 'id') {
      colResize.table.style.setProperty('--vocab-id-width', width + 'px');
    }
    syncTableWidths();
    autoResizeAllCellTextareas(colResize.table);
  }

  root.addEventListener('pointerdown', function (ev) {
    var handle = ev.target.closest ? ev.target.closest('[data-vb="resize-col"]') : null;
    if (!handle) return;
    ev.preventDefault();
    ev.stopPropagation();
    var th = handle.closest('th');
    var table = handle.closest('table');
    var tid = handle.getAttribute('data-tid');
    var col = handle.getAttribute('data-col');
    if (!th || !table || !tid || !col) return;
    var downTab = ensureActiveTab();
    var downIdx = findTableIndex(downTab, tid);
    var frozen = false;
    if (downIdx !== -1) frozen = freezeColumnWidths(table, downTab.tables[downIdx]);
    var scale = zoomScale(th); /* body có zoom: 1.5, chuột (px màn hình) phải chia cho hệ số này */
    var startWidth = th.getBoundingClientRect().width / scale;
    colResize = {
      tid: tid,
      col: col,
      table: table,
      startX: ev.clientX,
      lastClientX: ev.clientX,
      scale: scale,
      minWidth: getColumnMinWidth(col),
      startWidth: startWidth,
      currentWidth: Math.round(startWidth),
      moved: false,
      frozen: frozen,
      rafId: 0
    };
  });

  document.addEventListener('pointermove', function (ev) {
    if (!colResize) return;
    ev.preventDefault();
    colResize.lastClientX = ev.clientX;
    if (!colResize.rafId) {
      colResize.rafId = window.requestAnimationFrame(applyResizingFrame);
    }
  });

  function finishColumnResize(commit) {
    if (!colResize) return;
    if (colResize.rafId) {
      window.cancelAnimationFrame(colResize.rafId);
      colResize.rafId = 0;
    }
    if (commit && colResize.moved) {
      applyResizingFrame();
    }
    var tid = colResize.tid;
    var col = colResize.col;
    var table = colResize.table;
    var wasMoved = colResize.moved;
    var wasFrozen = colResize.frozen;
    var width = colResize.currentWidth;
    table.classList.remove('is-resizing-columns');
    document.body.classList.remove('vocab-is-resizing-columns');
    colResize = null;
    if (!commit || (!wasMoved && !wasFrozen)) return;
    var tab = ensureActiveTab();
    var tableIdx = findTableIndex(tab, tid);
    if (tableIdx === -1) return;
    var tbl = tab.tables[tableIdx];
    tbl.columnWidths = tbl.columnWidths || {};
    if (wasMoved && width) tbl.columnWidths[col] = width;
    saveState();
  }

  document.addEventListener('pointerup', function () {
    finishColumnResize(true);
  });

  document.addEventListener('pointercancel', function () {
    finishColumnResize(false);
  });

  root.addEventListener('submit', function (ev) {
    if (ev.target && ev.target.id === 'vocab-add-form') {
      ev.preventDefault();
      var input = document.getElementById('vocab-add-input');
      if (input && !addTab(input.value, addColor)) input.focus();
    } else if (ev.target && ev.target.id === 'vocab-pos-add-form') {
      ev.preventDefault();
      var posInput = document.getElementById('vocab-pos-add-input');
      var value = posInput ? posInput.value.trim() : '';
      if (!value || !posMenuState) return;
      state.customPosOptions = Array.isArray(state.customPosOptions) ? state.customPosOptions : [];
      var exists = getPosOptions().some(function (opt) {
        return opt.value.toLowerCase() === value.toLowerCase();
      });
      if (!exists) state.customPosOptions.push(value);
      var tab = ensureActiveTab();
      var tableIdx = findTableIndex(tab, posMenuState.tid);
      if (tableIdx !== -1 && tab.tables[tableIdx].rows[posMenuState.rowIdx]) {
        tab.tables[tableIdx].rows[posMenuState.rowIdx].pos = value;
      }
      posMenuState = null;
      saveState();
      render();
    }
  });

  root.addEventListener('keydown', function (ev) {
    if (ev.target && ev.target.id === 'vocab-rename-input') {
      if (ev.key === 'Enter') { ev.preventDefault(); commitRename(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); commitRename(false); }
      return;
    }

    if (ev.target && ev.target.id === 'vocab-table-title-input') {
      if (ev.key === 'Enter') { ev.preventDefault(); commitTableRename(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); commitTableRename(false); }
      return;
    }

    if (ev.target && ev.target.tagName === 'TEXTAREA' && ev.target.classList && ev.target.classList.contains('vocab-cell-input') && ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      if (ev.target.getAttribute('data-vb-field') === 'vocabulary') {
        var tidV = ev.target.getAttribute('data-vb-tid');
        var rV = parseInt(ev.target.getAttribute('data-vb-r'), 10);
        if (tidV && !isNaN(rV)) {
          var k = tidV + ':' + rV;
          if (lookupTimers[k]) { clearTimeout(lookupTimers[k]); delete lookupTimers[k]; }
          triggerRowLookup(tidV, rV, true);
        }
      }
      ev.target.blur();
      return;
    }

    if (ev.target && ev.target.id === 'vocab-sheet-url' && ev.key === 'Enter') {
      ev.preventDefault();
      var btn = root.querySelector('[data-vb="fetch-sheet"]');
      if (btn) btn.click();
      return;
    }

    if (ev.target && ev.target.id === 'vocab-add-input' && ev.key === 'Escape') {
      ev.preventDefault();
      addOpen = false;
      render();
      return;
    }

    var tabEl = ev.target.closest ? ev.target.closest('.vocab-tab') : null;
    if (!tabEl || ev.target !== tabEl) return;
    var id = tabEl.getAttribute('data-id');
    var idx = findTabIndex(id);
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      saveActiveId(id);
      render();
    } else if (ev.key === 'F2') {
      ev.preventDefault();
      startRename(id);
    } else if ((ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') && state.tabs.length > 1) {
      ev.preventDefault();
      var step = ev.key === 'ArrowRight' ? 1 : -1;
      var next = state.tabs[(idx + step + state.tabs.length) % state.tabs.length];
      saveActiveId(next.id);
      render();
      var nextEl = root.querySelector('.vocab-tab[data-id="' + next.id + '"]');
      if (nextEl) nextEl.focus();
      scrollTabIntoView(next.id);
    }
  });

  root.addEventListener('focusout', function (ev) {
    if (ev.target && ev.target.id === 'vocab-rename-input') {
      setTimeout(function () { if (editingId) commitRename(true); }, 0);
    } else if (ev.target && ev.target.id === 'vocab-table-title-input') {
      setTimeout(function () { if (editingTableId) commitTableRename(true); }, 0);
    } else if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-vb-field') === 'vocabulary') {
      var tid = ev.target.getAttribute('data-vb-tid');
      var r = parseInt(ev.target.getAttribute('data-vb-r'), 10);
      var k = tid + ':' + r;
      if (lookupTimers[k]) {
        clearTimeout(lookupTimers[k]);
        delete lookupTimers[k];
        triggerRowLookup(tid, r, true);
      }
    }
  });

  /* Lăn chuột lên thanh tab để cuộn ngang mượt mà như Google Sheets */
  root.addEventListener('wheel', function (ev) {
    var scrollEl = ev.target.closest ? ev.target.closest('.vocab-tabs-scroll') : null;
    if (!scrollEl || scrollEl.scrollWidth <= scrollEl.clientWidth) return;
    if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) {
      ev.preventDefault();
      scrollEl.scrollLeft += ev.deltaY;
      if (menuState) { menuState = null; render(); }
    }
  }, { passive: false });

  document.addEventListener('mousedown', function (ev) {
    if (menuState) {
      var menu = document.getElementById('vocab-menu');
      var caret = ev.target.closest ? ev.target.closest('[data-vb="open-menu"]') : null;
      if (menu && !menu.contains(ev.target) && !caret) {
        menuState = null;
        render();
      }
    }
    if (posMenuState) {
      var pmenu = document.getElementById('vocab-pos-menu');
      var pbtn = ev.target.closest ? ev.target.closest('[data-vb="open-pos"]') : null;
      if (pmenu && !pmenu.contains(ev.target) && !pbtn) {
        posMenuState = null;
        render();
      }
    }
    if (addOpen) {
      var form = document.getElementById('vocab-add-form');
      var addBtn = ev.target.closest ? ev.target.closest('[data-vb="toggle-add"]') : null;
      if (form && !form.contains(ev.target) && !addBtn) {
        addOpen = false;
        render();
      }
    }
    if (listOpen) {
      var lpop = document.getElementById('vocab-list-popover');
      var lbtn = ev.target.closest ? ev.target.closest('[data-vb="toggle-list"]') : null;
      if (lpop && !lpop.contains(ev.target) && !lbtn) {
        listOpen = false;
        render();
      }
    }
  });

  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && String(ev.key || '').toLowerCase() === 'z') {
      var vocabSection = document.getElementById('section-vocab');
      if (vocabSection && vocabSection.hidden) return;
      var activeEl = document.activeElement;
      if (activeEl && root.contains(activeEl) && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
        // Nếu đang gõ trực tiếp trong ô thì vẫn cho phép undo thao tác bảng nếu người dùng nhấn Ctrl+Z khi ô chưa đổi hoặc để trình duyệt undo text trước, sau đó undo bảng
        var curVal = (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') ? activeEl.value : activeEl.textContent;
        if (activeEl.dataset && activeEl.dataset.vbInitialVal !== undefined && activeEl.dataset.vbInitialVal !== curVal) {
          return;
        }
      }
      if (undoStack.length) {
        ev.preventDefault();
        undoLastAction();
        return;
      }
    }
    if (ev.key === 'Escape' && (menuState || posMenuState || listOpen || addOpen || importModal)) {
      menuState = null;
      posMenuState = null;
      listOpen = false;
      addOpen = false;
      importModal = null;
      render();
    }
  });

  root.addEventListener('focusin', function (ev) {
    var el = ev.target;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
      el.dataset.vbInitialVal = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') ? el.value : el.textContent;
    }
  });

  window.addEventListener('ielts-categories-changed', function () {
    IELTS_CATEGORIES = getIeltsCategories();
    var activeValid = IELTS_CATEGORIES.some(function (category) {
      return category.id === activeIeltsCategory;
    });
    if (!activeValid) {
      saveActiveIeltsCategory(IELTS_CATEGORIES[0] ? IELTS_CATEGORIES[0].id : '');
    }
    render();
  });

  render();
})();
