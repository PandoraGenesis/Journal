/* Mục Vocabulary:
   - Thanh mục con kiểu sheet (thêm, xóa, đổi tên, đổi màu, sắp xếp).
   - Mỗi mục tạo được nhiều bảng và đổi tựa đề từng bảng.
   - Cấu trúc 15 cột chuẩn: ID (tự động), Vocabulary, Phonetic (tự động IPA), Part of Speech (7 lựa chọn),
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

  var COLOR_PALETTE = [
    '#7F1D1D', '#EF4444', '#F97316', '#B4693E',
    '#FACC15', '#16A34A', '#06B6D4', '#2563EB',
    '#4F46E5', '#D946EF', '#111827', '#6B7690'
  ];

  var POS_OPTIONS = [
    { value: 'Noun',         bg: '#DBEAFE', fg: '#1D4ED8' },
    { value: 'Verb',         bg: '#EDE9FE', fg: '#6D28D9' },
    { value: 'Adjective',    bg: '#FEE2E2', fg: '#B91C1C' },
    { value: 'Adverb',       bg: '#ECFCCB', fg: '#3F6212' },
    { value: 'Idiom',        bg: '#FEF3C7', fg: '#92400E' },
    { value: 'Phrasal verb', bg: '#E5E7EB', fg: '#374151' },
    { value: 'Phrasal',      bg: '#F87171', fg: '#111827' }
  ];

  var state = loadState();
  var activeId = loadActiveId();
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
    return {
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
      collapsed: !!(tbl && tbl.collapsed)
    };
  }

  function sanitizeTab(t, idx) {
    var tables = [];
    if (Array.isArray(t.tables)) {
      tables = t.tables.map(sanitizeTable);
    } else if ((Array.isArray(t.headers) && t.headers.length) || (Array.isArray(t.rows) && t.rows.length)) {
      tables = [sanitizeTable({ id: 'tbl-1', title: 'Bảng 1', headers: t.headers, rows: t.rows }, 0)];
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
            ? parsed.customPosOptions.map(function (value) { return String(value || '').trim(); })
              .filter(function (value, index, arr) {
                return value && arr.indexOf(value) === index;
              })
            : [];
          return { tabs: tabs, customPosOptions: customPosOptions };
        }
      }
    } catch (e) { /* bỏ qua dữ liệu lỗi */ }
    return { tabs: cloneDefaults(), customPosOptions: [] };
  }

  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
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

  async function lookupWord(rawWord) {
    var word = String(rawWord || '').trim().toLowerCase();
    if (!word) return null;
    if (dictCache[word]) return dictCache[word];

    var out = { phonetic: '', definition: '', synonym: '', antonym: '' };
    var enc = encodeURIComponent(word);

    try {
      var res = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + enc);
      if (res.ok) {
        var data = await res.json();
        if (Array.isArray(data) && data.length) {
          var entry = data[0];
          if (entry.phonetic) {
            out.phonetic = entry.phonetic;
          } else if (Array.isArray(entry.phonetics)) {
            for (var i = 0; i < entry.phonetics.length; i++) {
              if (entry.phonetics[i] && entry.phonetics[i].text) {
                out.phonetic = entry.phonetics[i].text;
                break;
              }
            }
          }
          var defs = [];
          var syns = [];
          var ants = [];
          (entry.meanings || []).forEach(function (m) {
            if (Array.isArray(m.synonyms)) syns = syns.concat(m.synonyms);
            if (Array.isArray(m.antonyms)) ants = ants.concat(m.antonyms);
            (m.definitions || []).forEach(function (d) {
              if (d && d.definition && defs.length < 1) defs.push(d.definition);
              if (d && Array.isArray(d.synonyms)) syns = syns.concat(d.synonyms);
              if (d && Array.isArray(d.antonyms)) ants = ants.concat(d.antonyms);
            });
          });
          out.definition = defs[0] || '';
          out.synonym = uniqueList(syns).slice(0, 4).join(', ');
          out.antonym = uniqueList(ants).slice(0, 4).join(', ');
        }
      }
    } catch (e) { /* bỏ qua lỗi mạng */ }

    try {
      var tasks = [];
      if (!out.synonym) {
        tasks.push(
          fetch('https://api.datamuse.com/words?rel_syn=' + enc + '&max=4')
            .then(function (r) { return r.ok ? r.json() : []; })
            .then(function (arr) {
              if (Array.isArray(arr) && arr.length) {
                out.synonym = arr.map(function (x) { return x.word; }).filter(Boolean).slice(0, 4).join(', ');
              }
            }).catch(function () {})
        );
      }
      if (!out.antonym) {
        tasks.push(
          fetch('https://api.datamuse.com/words?rel_ant=' + enc + '&max=4')
            .then(function (r) { return r.ok ? r.json() : []; })
            .then(function (arr) {
              if (Array.isArray(arr) && arr.length) {
                out.antonym = arr.map(function (x) { return x.word; }).filter(Boolean).slice(0, 4).join(', ');
              }
            }).catch(function () {})
        );
      }
      if (!out.definition) {
        tasks.push(
          fetch('https://api.datamuse.com/words?sp=' + enc + '&md=d&max=1')
            .then(function (r) { return r.ok ? r.json() : []; })
            .then(function (arr) {
              if (Array.isArray(arr) && arr[0] && Array.isArray(arr[0].defs) && arr[0].defs.length) {
                out.definition = String(arr[0].defs[0]).replace(/^[a-z]+\t/i, '');
              }
            }).catch(function () {})
        );
      }
      if (tasks.length) await Promise.all(tasks);
    } catch (e) { /* bỏ qua lỗi mạng */ }

    dictCache[word] = out;
    return out;
  }

  function applyAutoLookupToRowDom(tid, rowIdx, row) {
    var tr = root.querySelector('tr[data-tid="' + tid + '"][data-r="' + rowIdx + '"]');
    if (!tr) return;
    ['phonetic', 'definition', 'synonym', 'antonym'].forEach(function (field) {
      var el = tr.querySelector('[data-vb-field="' + field + '"]');
      if (el && document.activeElement !== el) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.value = row[field];
        else el.textContent = row[field];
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
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.value = '';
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
    for (var i = 0; i < headers.length; i++) {
      var h = String(headers[i] || '').trim().toLowerCase();
      var val = String(arr[i] == null ? '' : arr[i]).trim();
      if (h === 'vocabulary' || h === 'từ vựng' || h === 'tu vung' || h === 'vocab') {
        row.vocabulary = val; matchedAny = true;
      } else if (h === 'phonetic' || h === 'ipa' || h === 'phiên âm') {
        row.phonetic = val; matchedAny = true;
      } else if (h === 'part of speech' || h === 'pos' || h === 'loại từ' || h === 'type') {
        row.pos = normalizePos(val); matchedAny = true;
      } else if (h === 'meaning' || h === 'nghĩa' || h === 'nghia') {
        row.meaning = val; matchedAny = true;
      } else if (h === 'definition' || h === 'denifition' || h === 'def') {
        row.definition = val; matchedAny = true;
      } else if (h === 'synonym' || h === 'synonyms') {
        row.synonym = val; matchedAny = true;
      } else if (h === 'antonym' || h === 'antonyms') {
        row.antonym = val; matchedAny = true;
      } else if (h === 'example' || h === 'examples' || h === 'ví dụ') {
        row.example = val; matchedAny = true;
      } else if (h === 'revision' || h === 'ôn tập') {
        row.revision = val; matchedAny = true;
      } else if (h === 'process' || h === 'processing') {
        processIndices.push(i);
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
      return mapRowByHeaders(headers, arr);
    }).filter(function (r) {
      return r.vocabulary || r.meaning || r.definition || r.example;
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
    if (tab.tables.length) {
      var options = '<option value=""' + (!targetTbl ? ' selected' : '') + '>+ Tạo bảng mới</option>'
        + tab.tables.map(function (tb) {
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
        + '<input type="text" class="vocab-add-input" id="vocab-import-title" value="' + esc(importModal.newTitle) + '" placeholder="Bảng ' + (tab.tables.length + 1) + '" maxlength="80" autocomplete="off" />'
        + '</div>'
      : '';

    var previewHtml = '';
    if (importModal.rawRows && importModal.rawRows.length) {
      var mappedPreview = convertImportRows(importModal.rawRows, importModal.firstRowHeader);
      var sampleRows = mappedPreview.slice(0, 4);
      previewHtml = '<div class="vocab-import-preview">'
        + '<div class="vocab-import-stats">'
        + '<strong>' + esc(importModal.sourceLabel || 'Dữ liệu đã đọc') + '</strong>'
        + ' · ' + mappedPreview.length + ' từ'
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
      + '<button type="button" class="modal-btn modal-btn-primary" data-vb="fetch-sheet"' + (importModal.loading ? ' disabled' : '') + '>' + (importModal.loading ? 'Đang tải…' : 'Tải') + '</button>'
      + '</div>'
      + '<p class="vocab-import-hint">Google Sheet cần bật chia sẻ “Bất kỳ ai có đường liên kết đều có thể xem” hoặc “Xuất bản lên web”.</p>'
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
    return '<th class="' + cls + '"' + columnWidthStyle(tbl, col) + ' data-vb-col="' + col + '">'
      + '<span>' + label + '</span>'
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
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'vocabulary') + ' data-vb-col="vocabulary"><input type="text" class="vocab-cell-input vocab-cell-vocab" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="vocabulary" value="' + esc(r.vocabulary) + '" placeholder="Nhập từ…" autocomplete="off" /></td>'
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'phonetic') + ' data-vb-col="phonetic"><input type="text" class="vocab-cell-input vocab-cell-ipa" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="phonetic" value="' + esc(r.phonetic) + '" placeholder="/ipa/" autocomplete="off" /></td>'
            + '<td class="vocab-td-pos"' + columnWidthStyle(tbl, 'pos') + ' data-vb-col="pos"><button type="button" class="vocab-pos-btn" data-vb="open-pos" data-tid="' + esc(tbl.id) + '" data-r="' + ri + '">' + renderPosCellHtml(r.pos) + '</button></td>'
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'meaning') + ' data-vb-col="meaning"><input type="text" class="vocab-cell-input" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="meaning" value="' + esc(r.meaning) + '" placeholder="Nghĩa…" autocomplete="off" /></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'definition') + ' data-vb-col="definition"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="definition" data-placeholder="English definition…">' + esc(r.definition) + '</div></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'synonym') + ' data-vb-col="synonym"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="synonym" data-placeholder="Synonyms…">' + esc(r.synonym) + '</div></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'antonym') + ' data-vb-col="antonym"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="antonym" data-placeholder="Antonyms…">' + esc(r.antonym) + '</div></td>'
            + '<td class="vocab-td-area"' + columnWidthStyle(tbl, 'example') + ' data-vb-col="example"><div class="vocab-cell-area" contenteditable="true" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="example" data-placeholder="Example sentence…">' + esc(r.example) + '</div></td>'
            + '<td class="vocab-td-word"' + columnWidthStyle(tbl, 'word') + ' data-vb-col="word" data-vb-word="' + ri + '">' + (r.meaning ? esc(r.meaning) : '<span class="vocab-check-empty">—</span>') + '</td>'
            + '<td class="vocab-td-input"' + columnWidthStyle(tbl, 'revision') + ' data-vb-col="revision"><input type="text" class="vocab-cell-input" data-vb-tid="' + esc(tbl.id) + '" data-vb-r="' + ri + '" data-vb-field="revision" value="' + esc(r.revision) + '" placeholder="Ôn lại từ…" autocomplete="off" /></td>'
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
    return '<div class="card vocab-table-card' + (isCollapsed ? ' is-collapsed' : '') + '" data-tid="' + esc(tbl.id) + '">'
      + '<div class="vocab-table-card-head">'
      + '<div class="vocab-table-title-wrap">'
      + '<button type="button" class="vocab-collapse-btn" data-vb="toggle-collapse" data-tid="' + esc(tbl.id) + '" aria-expanded="' + (isCollapsed ? 'false' : 'true') + '" title="' + (isCollapsed ? 'Mở rộng bảng' : 'Thu gọn bảng') + '" aria-label="' + (isCollapsed ? 'Mở rộng bảng' : 'Thu gọn bảng') + '">' + (isCollapsed ? '▸' : '▾') + '</button>'
      + titleHtml
      + '<span class="vocab-panel-count">' + tbl.rows.length + ' từ</span>'
      + '</div>'
      + '<div class="vocab-table-tools-right">'
      + '<button type="button" class="vocab-action-btn" data-vb="rename-table" data-tid="' + esc(tbl.id) + '">Đổi tựa đề</button>'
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

  function renderTablesAreaHtml(tab) {
    if (!tab.tables.length) {
      return '<div class="card section-empty vocab-panel-empty">'
        + '<p class="section-empty-text">Mục <strong>' + esc(tab.name) + '</strong> chưa có bảng nào. Bấm <strong>+ Tạo bảng</strong> để tạo bảng mới hoặc <strong>Nhập dữ liệu</strong> từ file / Google Sheet.</p>'
        + '</div>';
    }
    return '<div class="vocab-tables-list">'
      + tab.tables.map(function (tbl) { return renderSingleTableCardHtml(tab, tbl); }).join('')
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

  function render() {
    var scrollEl = root.querySelector('.vocab-tabs-scroll');
    var prevScroll = scrollEl ? scrollEl.scrollLeft : 0;
    var activeTab = ensureActiveTab();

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
        + (activeTab.tables.length ? '<span class="vocab-panel-count">' + activeTab.tables.length + ' bảng</span>' : '')
        + '</div>'
        + '<div class="vocab-panel-actions">'
        + '<button type="button" class="vocab-action-btn is-accent" data-vb="create-table">+ Tạo bảng</button>'
        + '<button type="button" class="vocab-action-btn" data-vb="open-import" data-id="' + esc(activeTab.id) + '">Nhập dữ liệu</button>'
        + '<button type="button" class="vocab-action-btn" data-vb="start-rename" data-id="' + esc(activeTab.id) + '">Đổi tên</button>'
        + '<button type="button" class="vocab-action-btn is-danger" data-vb="delete-tab" data-id="' + esc(activeTab.id) + '">Xóa mục</button>'
        + '</div>'
        + '</div>'
        + renderTablesAreaHtml(activeTab)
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

    var newScrollEl = root.querySelector('.vocab-tabs-scroll');
    if (newScrollEl) newScrollEl.scrollLeft = prevScroll;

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
    tab.tables.push({
      id: tid,
      title: 'Bảng ' + (tab.tables.length + 1),
      rows: [createEmptyRow()],
      columnWidths: {},
      hiddenColumns: {}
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
    menuState = null;
    posMenuState = null;
    addOpen = false;
    listOpen = false;
    editingId = null;
    editingTableId = null;
    importModal = {
      tabId: tabId,
      targetTableId: targetTableId || '',
      newTitle: 'Bảng ' + (tab.tables.length + 1),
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
    var mappedRows = convertImportRows(importModal.rawRows, importModal.firstRowHeader);
    var tIdx = importModal.targetTableId ? findTableIndex(tab, importModal.targetTableId) : -1;

    if (tIdx !== -1) {
      var tbl = tab.tables[tIdx];
      if (importModal.mode === 'append') tbl.rows = tbl.rows.concat(mappedRows);
      else tbl.rows = mappedRows;
    } else {
      var titleEl = document.getElementById('vocab-import-title');
      var titleVal = titleEl ? titleEl.value.trim() : importModal.newTitle.trim();
      tab.tables.push({
        id: makeTableId(),
        title: titleVal || ('Bảng ' + (tab.tables.length + 1)),
        rows: mappedRows,
        columnWidths: {},
        hiddenColumns: {}
      });
    }

    if (saveState()) {
      importModal = null;
      render();
    }
  }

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
    if (t.id === 'vocab-import-file') {
      var f = t.files && t.files[0];
      t.value = '';
      if (!f || !importModal) return;
      importModal.loading = true;
      importModal.error = '';
      render();
      parseFile(f, function (err, rows) {
        if (!importModal) return;
        importModal.loading = false;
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
      var target = cell.querySelector('input.vocab-cell-input, .vocab-cell-area');
      var el = target || cell;
      var cs = window.getComputedStyle(el);
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var lines;
      if (target && target.tagName === 'INPUT') lines = [target.value || ''];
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
        var fitWidth = measureColumnFit(fitTableEl, fitCol);
        if (fitWidth) fitTable.columnWidths[fitCol] = fitWidth;
        else delete fitTable.columnWidths[fitCol];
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
        try { fitTabLabels(); } catch (e) { /* bỏ qua */ }
        syncTableWidths();
        queueFitTabs();
      });
    }).observe(root, { childList: true, subtree: true });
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
    colResize = {
      tid: tid,
      col: col,
      table: table,
      startX: ev.clientX,
      startWidth: th.getBoundingClientRect().width
    };
    table.classList.add('is-resizing-columns');
    document.body.classList.add('vocab-is-resizing-columns');
  });

  document.addEventListener('pointermove', function (ev) {
    if (!colResize) return;
    ev.preventDefault();
    var minWidth = colResize.col === 'action' ? 40 : (colResize.col === 'id' ? 56 : 70);
    var width = Math.round(Math.max(minWidth, colResize.startWidth + ev.clientX - colResize.startX));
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
  });

  document.addEventListener('pointerup', function () {
    if (!colResize) return;
    var tid = colResize.tid;
    var col = colResize.col;
    var table = colResize.table;
    var th = table.querySelector('th[data-vb-col="' + col + '"]');
    var width = th ? Math.round(th.getBoundingClientRect().width) : 0;
    table.classList.remove('is-resizing-columns');
    document.body.classList.remove('vocab-is-resizing-columns');
    colResize = null;
    if (!width) return;
    var tab = ensureActiveTab();
    var tableIdx = findTableIndex(tab, tid);
    if (tableIdx === -1) return;
    var tbl = tab.tables[tableIdx];
    tbl.columnWidths = tbl.columnWidths || {};
    tbl.columnWidths[col] = width;
    saveState();
  });

  document.addEventListener('pointercancel', function () {
    if (!colResize) return;
    colResize.table.classList.remove('is-resizing-columns');
    document.body.classList.remove('vocab-is-resizing-columns');
    colResize = null;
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

    if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-vb-field') === 'vocabulary' && ev.key === 'Enter') {
      var tidV = ev.target.getAttribute('data-vb-tid');
      var rV = parseInt(ev.target.getAttribute('data-vb-r'), 10);
      if (tidV && !isNaN(rV)) {
        var k = tidV + ':' + rV;
        if (lookupTimers[k]) { clearTimeout(lookupTimers[k]); delete lookupTimers[k]; }
        triggerRowLookup(tidV, rV, true);
      }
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
    if (ev.key === 'Escape' && (menuState || posMenuState || listOpen || addOpen || importModal)) {
      menuState = null;
      posMenuState = null;
      listOpen = false;
      addOpen = false;
      importModal = null;
      render();
    }
  });

  render();
})();
