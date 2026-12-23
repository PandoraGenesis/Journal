/* Mục Movies: mỗi phim là một ô gồm STT, ảnh, tên phim, ngày xem (ngày/tháng/năm) và đánh giá 5 sao.
   Dữ liệu lưu ở khóa có tiền tố 'ielts-tracker-' nên được sao lưu và đồng bộ cùng phần còn lại. */
(function () {
  var root = document.getElementById('movies-root');
  if (!root) return;

  var KEY = 'ielts-tracker-movies';
  var IMG_W = 320, IMG_H = 180; /* ảnh nhỏ để dữ liệu đồng bộ không vượt giới hạn */
  var movies = [];
  var GENRES = [
    ['Action', '#E11D48'], ['Adventure', '#16A34A'], ['Animation', '#7C3AED'],
    ['Comedy', '#D97706'], ['Crime', '#1D4ED8'], ['Drama', '#475569'],
    ['Fantasy', '#9333EA'], ['History', '#A16207'], ['Horror', '#7F1D1D'],
    ['Musical', '#DB2777'], ['Mystery', '#0891B2'], ['Romance', '#C13F68'],
    ['Sci-Fi', '#2563EB'], ['Thriller', '#0F766E'],
    ['War', '#57534E'], ['Western', '#B45309']
  ];

  try {
    var parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(parsed)) {
      var legacyGenres = {
        'Hành động': 'Action',
        'Tình cảm': 'Romance',
        'Hài': 'Comedy',
        'Kinh dị': 'Horror',
        'Hoạt hình': 'Animation',
        'Viễn tưởng': 'Sci-Fi',
        'Tâm lý': 'Drama',
        'Phiêu lưu': 'Adventure',
        'Historical / Period': 'History',
        'Science Fiction (Sci-Fi)': 'Sci-Fi',
        'Khác': ''
      };
      var changed = false;
      movies = parsed.map(function (m) {
        if (m && legacyGenres.hasOwnProperty(m.genre)) {
          m.genre = legacyGenres[m.genre];
          changed = true;
        }
        return m;
      });
      if (changed) {
        try { localStorage.setItem(KEY, JSON.stringify(movies)); } catch (e) { /* bỏ qua */ }
      }
    }
  } catch (e) { movies = []; }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(movies)); return true; }
    catch (e) {
      console.error(e);
      alert('Không lưu được dữ liệu (bộ nhớ trình duyệt đầy). Hãy thử xóa bớt ảnh.');
      return false;
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function starsHtml(rating, idx) {
    var out = '';
    for (var n = 1; n <= 5; n++) {
      out += '<button type="button" class="mv-star' + (n <= rating ? ' on' : '') + '" data-mv="star" data-i="' + idx + '" data-n="' + n + '" aria-label="' + n + ' sao">★</button>';
    }
    return out;
  }

  function summaryCardHtml(label, color, count) {
    return '<div class="stat-card mv-stat"><div class="mv-stat-label">' + label + '</div>'
      + '<div class="mv-stat-circle" style="border-color:' + color + ';color:' + color + '">' + count + '</div></div>';
  }

  function summaryHtml() {
    return GENRES.map(function (g) {
      return summaryCardHtml(g[0], g[1], movies.filter(function (m) { return m.genre === g[0]; }).length);
    }).join('');
  }

  function genreHtml(m, i) {
    return '<select class="mv-genre" data-mv="genre" data-i="' + i + '" aria-label="Thể loại">'
      + '<option value="" hidden' + (m.genre === '' ? ' selected' : '') + '>Chọn thể loại</option>'
      + GENRES.map(function (g) {
        return '<option value="' + g[0] + '"' + (m.genre === g[0] ? ' selected' : '') + '>' + g[0] + '</option>';
      }).join('')
      + '</select>';
  }

  function watchedTitle(m) {
    return m.watched ? 'Đã xem xong (bấm để chuyển về đang xem)' : 'Đang xem (bấm để đánh dấu đã xem xong)';
  }

  function cardHtml(m, i) {
    var img = m.img
      ? '<img src="' + esc(m.img) + '" alt="" />'
      : '<div class="mv-img-empty"><span class="mv-img-plus">+</span><span>Tải ảnh lên</span><span class="mv-img-paste">Ctrl+V hoặc kéo thả ảnh</span></div>';
    return '<div class="card mv-card' + (m.collapsed ? ' is-collapsed' : '') + (m.watched ? ' is-watched' : '') + '" data-i="' + i + '">'
      + '<div class="mv-head">'
      + '<input type="text" inputmode="numeric" maxlength="4" class="mv-stt" data-mv="stt" data-i="' + i + '" value="' + (i + 1) + '" title="Sửa số thứ tự để chuyển phim sang vị trí đó" aria-label="Số thứ tự" autocomplete="off" />'
      + '<div class="mv-head-actions">'
      + '<button type="button" class="mv-watched' + (m.watched ? ' on' : '') + '" data-mv="watched" data-i="' + i + '" role="checkbox" aria-checked="' + (m.watched ? 'true' : 'false') + '" title="' + watchedTitle(m) + '" aria-label="' + watchedTitle(m) + '">✓</button>'
      + '<button type="button" class="mv-collapse" data-mv="collapse" data-i="' + i + '" title="' + (m.collapsed ? 'Mở rộng phim' : 'Thu gọn phim') + '" aria-label="' + (m.collapsed ? 'Mở rộng phim' : 'Thu gọn phim') + '">' + (m.collapsed ? '▸' : '▾') + '</button>'
      + '<button type="button" class="mv-del" data-mv="delete" data-i="' + i + '" title="Xóa phim này" aria-label="Xóa phim">✕</button>'
      + '</div>'
      + '</div>'
      + '<div class="mv-img" data-mv="pick-img" data-i="' + i + '" role="button" tabindex="0" title="Chọn, dán bằng Ctrl+V hoặc kéo thả ảnh">' + img
      + (m.img ? '<button type="button" class="mv-img-remove" data-mv="remove-img" data-i="' + i + '" title="Gỡ ảnh" aria-label="Gỡ ảnh">✕</button>' : '')
      + '</div>'
      + '<input type="text" class="mv-title" data-mv="title" data-i="' + i + '" value="' + esc(m.title) + '" placeholder="Tên phim" autocomplete="off" />'
      + genreHtml(m, i)
      + '<div class="mv-date" role="group" aria-label="Ngày xem">'
      + '<input type="text" inputmode="numeric" maxlength="2" class="mv-d" data-mv="d" data-i="' + i + '" value="' + esc(m.d) + '" placeholder="DD" aria-label="Ngày" />'
      + '<span class="mv-sep">/</span>'
      + '<input type="text" inputmode="numeric" maxlength="2" class="mv-m" data-mv="m" data-i="' + i + '" value="' + esc(m.m) + '" placeholder="MM" aria-label="Tháng" />'
      + '<span class="mv-sep">/</span>'
      + '<input type="text" inputmode="numeric" maxlength="4" class="mv-y" data-mv="y" data-i="' + i + '" value="' + esc(m.y) + '" placeholder="YYYY" aria-label="Năm" />'
      + '</div>'
      + '<div class="mv-stars" data-i="' + i + '" role="radiogroup" aria-label="Đánh giá">' + starsHtml(m.rating || 0, i) + '</div>'
      + '</div>';
  }

  function render() {
    var html = '<div class="mv-summary">' + summaryHtml() + '</div>';

    if (!movies.length) {
      html += '<div class="card section-empty"><div class="section-empty-title">Chưa có phim nào</div>'
        + '<p class="section-empty-text">Bấm “Thêm phim” để tạo ô đầu tiên.</p></div>';
    } else {
      html += '<div class="mv-grid">' + movies.map(cardHtml).join('') + '</div>';
    }
    html += '<div class="mv-actions">'
      + '<button type="button" class="week-tab action-add" data-mv="add">+ Thêm phim</button>'
      + '</div>';
    root.innerHTML = html;
  }

  /* Cắt ảnh theo tỉ lệ 16:9 rồi thu nhỏ để lưu gọn */
  function compress(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas');
        c.width = IMG_W; c.height = IMG_H;
        var ctx = c.getContext('2d');
        var scale = Math.max(IMG_W / im.width, IMG_H / im.height);
        var w = im.width * scale, h = im.height * scale;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, IMG_W, IMG_H);
        ctx.drawImage(im, (IMG_W - w) / 2, (IMG_H - h) / 2, w, h);
        cb(c.toDataURL('image/jpeg', 0.7));
      };
      im.onerror = function () { alert('Không đọc được file ảnh này.'); };
      im.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  var fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);
  var pickIdx = -1;

  function setMovieImage(idx, file) {
    if (!file || idx < 0 || !movies[idx]) return;
    if (file.type && file.type.indexOf('image/') !== 0) {
      alert('Chỉ có thể dán hoặc tải lên file ảnh.');
      return;
    }
    compress(file, function (dataUrl) {
      var prev = movies[idx].img;
      movies[idx].img = dataUrl;
      if (!save()) movies[idx].img = prev;
      render();
      setPasteTarget(idx);
    });
  }

  fileInput.addEventListener('change', function () {
    var f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!f || pickIdx < 0 || !movies[pickIdx]) return;
    var idx = pickIdx;
    setMovieImage(idx, f);
  });

  function openPicker(idx) {
    pickIdx = idx;
    setPasteTarget(idx);
    fileInput.click();
  }

  function setPasteTarget(idx) {
    pickIdx = idx;
    root.querySelectorAll('.mv-img.is-paste-target').forEach(function (el) {
      el.classList.remove('is-paste-target');
    });
    var target = root.querySelector('.mv-img[data-i="' + idx + '"]');
    if (target) target.classList.add('is-paste-target');
  }

  document.addEventListener('paste', function (ev) {
    var section = root.closest('.app-section');
    if (section && section.hidden) return;
    var clipboard = ev.clipboardData;
    if (!clipboard) return;
    var file = null;
    var items = clipboard.items || [];
    for (var n = 0; n < items.length; n++) {
      if (items[n].kind === 'file' && /^image\//i.test(items[n].type)) {
        file = items[n].getAsFile();
        break;
      }
    }
    if (!file && clipboard.files && clipboard.files.length) {
      for (var f = 0; f < clipboard.files.length; f++) {
        if (/^image\//i.test(clipboard.files[f].type)) {
          file = clipboard.files[f];
          break;
        }
      }
    }
    if (!file) return;

    var imgArea = ev.target && ev.target.closest ? ev.target.closest('.mv-img[data-i]') : null;
    var idx = imgArea ? parseInt(imgArea.getAttribute('data-i'), 10) : pickIdx;
    if (idx < 0 || !movies[idx]) return;
    ev.preventDefault();
    setMovieImage(idx, file);
  });

  root.addEventListener('click', function (ev) {
    var card = ev.target.closest ? ev.target.closest('.mv-card[data-i]') : null;
    if (card) setPasteTarget(parseInt(card.getAttribute('data-i'), 10));
    var t = ev.target.closest ? ev.target.closest('[data-mv]') : null;
    if (!t) return;
    var act = t.getAttribute('data-mv');
    var i = parseInt(t.getAttribute('data-i'), 10);
    if (act === 'add') {
      movies.push({ img: '', title: '', d: '', m: '', y: '', rating: 0, genre: '', collapsed: false, watched: false });
      save(); render();
      var cards = root.querySelectorAll('.mv-card');
      var last = cards[cards.length - 1];
      if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'center' }); var ti = last.querySelector('.mv-title'); if (ti) ti.focus({ preventScroll: true }); }
    } else if (act === 'collapse') {
      if (!movies[i]) return;
      movies[i].collapsed = !movies[i].collapsed;
      save(); render();
    } else if (act === 'watched') {
      if (!movies[i]) return;
      movies[i].watched = !movies[i].watched;
      save();
      t.classList.toggle('on', !!movies[i].watched);
      t.setAttribute('aria-checked', movies[i].watched ? 'true' : 'false');
      t.title = watchedTitle(movies[i]);
      t.setAttribute('aria-label', watchedTitle(movies[i]));
      var wc = t.closest('.mv-card');
      if (wc) wc.classList.toggle('is-watched', !!movies[i].watched);
    } else if (act === 'delete') {
      if (!movies[i]) return;
      movies.splice(i, 1); save(); render();
    } else if (act === 'remove-img') {
      ev.stopPropagation();
      movies[i].img = ''; save(); render();
    } else if (act === 'pick-img') {
      openPicker(i);
    } else if (act === 'star') {
      var n = parseInt(t.getAttribute('data-n'), 10);
      movies[i].rating = movies[i].rating === n ? 0 : n; /* bấm lại đúng sao đang chọn để bỏ đánh giá */
      save();
      var box = root.querySelector('.mv-stars[data-i="' + i + '"]');
      if (box) box.innerHTML = starsHtml(movies[i].rating, i);
    }
  });

  /* Sửa số thứ tự: phim được chuyển tới vị trí mới, các phim còn lại dồn theo và số thứ tự đánh lại từ 1 */
  function moveMovie(from, toPos) {
    var to = Math.min(movies.length, Math.max(1, toPos)) - 1;
    if (to === from) return from;
    var item = movies.splice(from, 1)[0];
    movies.splice(to, 0, item);
    save(); render();
    setPasteTarget(to);
    var card = root.querySelector('.mv-card[data-i="' + to + '"]');
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('search-flash');
      setTimeout(function () { card.classList.remove('search-flash'); }, 2000);
    }
    return to;
  }

  root.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.getAttribute && t.getAttribute('data-mv') === 'stt') {
      var from = parseInt(t.getAttribute('data-i'), 10);
      var v = parseInt(t.value, 10);
      if (!movies[from]) return;
      if (isNaN(v)) { t.value = from + 1; return; }
      moveMovie(from, v);
      return;
    }
    if (!t.getAttribute || t.getAttribute('data-mv') !== 'genre') return;
    var i = parseInt(t.getAttribute('data-i'), 10);
    if (!movies[i]) return;
    movies[i].genre = t.value;
    save();
    root.querySelector('.mv-summary').innerHTML = summaryHtml();
  });

  root.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.getAttribute && ev.target.getAttribute('data-mv') === 'stt') {
      ev.preventDefault();
      ev.target.blur();
      return;
    }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.getAttribute && ev.target.getAttribute('data-mv') === 'pick-img') {
      ev.preventDefault();
      openPicker(parseInt(ev.target.getAttribute('data-i'), 10));
    }
  });

  root.addEventListener('focusin', function (ev) {
    if (ev.target.getAttribute && ev.target.getAttribute('data-mv') === 'stt' && ev.target.select) ev.target.select();
    var card = ev.target.closest ? ev.target.closest('.mv-card[data-i]') : null;
    if (card) setPasteTarget(parseInt(card.getAttribute('data-i'), 10));
  });

  root.addEventListener('dragover', function (ev) {
    var target = ev.target.closest ? ev.target.closest('.mv-img[data-i]') : null;
    if (!target) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    setPasteTarget(parseInt(target.getAttribute('data-i'), 10));
    target.classList.add('is-drag-over');
  });

  root.addEventListener('dragleave', function (ev) {
    var target = ev.target.closest ? ev.target.closest('.mv-img[data-i]') : null;
    if (target) target.classList.remove('is-drag-over');
  });

  root.addEventListener('drop', function (ev) {
    var target = ev.target.closest ? ev.target.closest('.mv-img[data-i]') : null;
    if (!target) return;
    ev.preventDefault();
    target.classList.remove('is-drag-over');
    var idx = parseInt(target.getAttribute('data-i'), 10);
    var files = ev.dataTransfer && ev.dataTransfer.files;
    if (!files || !files.length) return;
    setPasteTarget(idx);
    setMovieImage(idx, files[0]);
  });

  root.addEventListener('input', function (ev) {
    var t = ev.target;
    var f = t.getAttribute && t.getAttribute('data-mv');
    if (!f || f === 'genre') return;
    var i = parseInt(t.getAttribute('data-i'), 10);
    if (!movies[i]) return;
    if (f === 'stt') {
      var only = t.value.replace(/\D/g, '');
      if (only !== t.value) t.value = only;
      return;
    }
    if (f === 'title') {
      movies[i].title = t.value;
    } else if (f === 'd' || f === 'm' || f === 'y') {
      var digits = t.value.replace(/\D/g, '');
      if (digits !== t.value) t.value = digits;
      movies[i][f] = digits;
    } else return;
    save();
  });

  /* Rời ô ngày/tháng thì chỉnh về khoảng hợp lệ (ngày 1–31, tháng 1–12) */
  root.addEventListener('focusout', function (ev) {
    var t = ev.target;
    var f = t.getAttribute && t.getAttribute('data-mv');
    if (f !== 'd' && f !== 'm') return;
    var i = parseInt(t.getAttribute('data-i'), 10);
    if (!movies[i] || t.value === '') return;
    var max = f === 'd' ? 31 : 12;
    var v = Math.min(max, Math.max(1, parseInt(t.value, 10) || 1));
    var s = (v < 10 ? '0' : '') + v;
    t.value = s; movies[i][f] = s; save();
  });


  /* ===== Thanh tìm kiếm: giống bên IELTS (khớp đầu từ, không phân biệt dấu, gợi ý thả xuống) ===== */
  (function () {
    var input = document.getElementById('movies-search');
    var clearBtn = document.getElementById('movies-search-clear');
    var resultsEl = document.getElementById('movies-search-results');
    var barEl = document.getElementById('movies-search-bar');
    if (!input || !resultsEl) return;
    var MAX_RESULTS = 60;
    var current = [];
    var activeIdx = -1;

    function nfc(v) { return String(v === undefined || v === null ? '' : v).normalize('NFC'); }
    /* Bỏ dấu + hạ chữ thường, giữ nguyên độ dài chuỗi để tô sáng đúng vị trí */
    function fold(v) {
      var str = nfc(v), out = '';
      for (var i = 0; i < str.length; i++) {
        var ch = str.charAt(i);
        if (ch === 'đ' || ch === 'Đ') { out += 'd'; continue; }
        var base = ch.normalize('NFD').charAt(0).toLowerCase().charAt(0);
        out += base || ch;
      }
      return out;
    }

    function dateText(m) {
      if (!m.d && !m.m && !m.y) return '';
      return (m.d || '--') + '/' + (m.m || '--') + '/' + (m.y || '----');
    }

    function buildIndex() {
      return movies.map(function (m, i) {
        var date = dateText(m);
        /* thêm dạng ngày không có số 0 đầu (5/12/2026) để gõ "5" vẫn ra */
        var dateAlt = [parseInt(m.d, 10) || '', parseInt(m.m, 10) || '', m.y || ''].filter(Boolean).join('/');
        return {
          idx: i,
          label: String(i + 1),
          title: m.title || '',
          date: date,
          hay: fold(['STT ' + (i + 1), m.title || '', m.genre || '', date, dateAlt, m.rating ? m.rating + ' sao' : '', m.watched ? 'đã xem xong' : 'đang xem'].join(' ')),
          has: !!(m.title || m.img || date || m.rating)
        };
      });
    }

    /* Từ khóa khớp theo ĐẦU TỪ; số khớp nguyên con số */
    function tokenRegex(tk) {
      var e = tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return /^\d+$/.test(tk)
        ? new RegExp('(^|[^0-9])(' + e + ')(?![0-9])', 'g')
        : new RegExp('(^|[^a-z0-9])(' + e + ')', 'g');
    }
    function hits(re, folded) { re.lastIndex = 0; return re.test(folded); }

    function runSearch(q) {
      var tokens = fold(q).split(/\s+/).filter(Boolean);
      if (!tokens.length) return { regs: [], list: [] };
      var regs = tokens.map(tokenRegex);
      var list = buildIndex().filter(function (it) {
        return regs.every(function (re) { return hits(re, it.hay); });
      });
      list.sort(function (a, b) { return (b.has ? 1 : 0) - (a.has ? 1 : 0); });
      return { regs: regs, list: list };
    }

    function highlight(text, regs) {
      var raw = nfc(text), f = fold(raw), ranges = [];
      regs.forEach(function (re) {
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(f)) !== null) {
          var st = m.index + m[1].length;
          ranges.push([st, st + m[2].length]);
        }
      });
      if (!ranges.length) return esc(raw);
      ranges.sort(function (a, b) { return a[0] - b[0]; });
      var merged = [ranges[0].slice()];
      for (var i = 1; i < ranges.length; i++) {
        var last = merged[merged.length - 1];
        if (ranges[i][0] <= last[1]) last[1] = Math.max(last[1], ranges[i][1]);
        else merged.push(ranges[i].slice());
      }
      var out = '', pos = 0;
      merged.forEach(function (m) {
        out += esc(raw.slice(pos, m[0])) + '<mark>' + esc(raw.slice(m[0], m[1])) + '</mark>';
        pos = m[1];
      });
      return out + esc(raw.slice(pos));
    }

    var ICON = '<svg class="si-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';

    function isOpen() { return resultsEl.style.display !== 'none'; }
    function closeDropdown() { resultsEl.style.display = 'none'; activeIdx = -1; }

    function setActive(i, scroll) {
      activeIdx = i;
      var rows = resultsEl.querySelectorAll('.si');
      rows.forEach(function (row, k) { row.classList.toggle('active', k === i); });
      if (scroll && rows[i] && rows[i].scrollIntoView) rows[i].scrollIntoView({ block: 'nearest' });
    }

    function update() {
      var q = input.value;
      clearBtn.hidden = !q;
      if (!fold(q).trim()) { current = []; resultsEl.innerHTML = ''; closeDropdown(); return; }
      var res = runSearch(q);
      current = res.list.slice(0, MAX_RESULTS);
      resultsEl.style.display = '';
      if (!res.list.length) {
        resultsEl.innerHTML = '<div class="search-empty">Không tìm thấy phim nào khớp “' + esc(q.trim()) + '”</div>';
        activeIdx = -1;
        return;
      }
      resultsEl.innerHTML = current.map(function (it, i) {
        return '<div class="si' + (it.has ? '' : ' is-empty') + '" role="option" data-si="' + i + '">' + ICON
          + '<div class="si-body"><div class="si-main">' + highlight(it.label + (it.title ? ' · ' + it.title : ''), res.regs) + '</div></div>'
          + (it.date ? '<span class="si-meta">' + esc(it.date) + '</span>' : '')
          + '</div>';
      }).join('') + (res.list.length > MAX_RESULTS
        ? '<div class="search-more">Còn ' + (res.list.length - MAX_RESULTS) + ' phim nữa, gõ thêm để lọc</div>' : '');
      setActive(0, false);
      resultsEl.scrollTop = 0;
    }

    function clearSearch() { input.value = ''; update(); }

    function openResult(i) {
      var it = current[i];
      if (!it) return;
      input.value = '';
      clearBtn.hidden = true;
      current = [];
      resultsEl.innerHTML = '';
      closeDropdown();
      input.blur();
      var card = root.querySelector('.mv-card[data-i="' + it.idx + '"]');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('search-flash');
        setTimeout(function () { card.classList.remove('search-flash'); }, 2000);
      }
    }

    input.addEventListener('input', update);
    input.addEventListener('focus', function () { if (input.value.trim()) update(); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!isOpen()) { update(); return; }
        if (!current.length) return;
        var step = ev.key === 'ArrowDown' ? 1 : -1;
        setActive((activeIdx + step + current.length) % current.length, true);
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (current.length) openResult(activeIdx >= 0 ? activeIdx : 0);
      } else if (ev.key === 'Escape') {
        if (isOpen()) closeDropdown(); else clearSearch();
      }
    });
    clearBtn.addEventListener('click', function () { clearSearch(); input.focus(); });
    resultsEl.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    resultsEl.addEventListener('mousemove', function (ev) {
      var row = ev.target.closest ? ev.target.closest('.si') : null;
      if (row) { var i = parseInt(row.dataset.si, 10); if (i !== activeIdx) setActive(i, false); }
    });
    resultsEl.addEventListener('click', function (ev) {
      var row = ev.target.closest ? ev.target.closest('.si') : null;
      if (row) openResult(parseInt(row.dataset.si, 10));
    });
    document.addEventListener('mousedown', function (ev) {
      if (barEl && !barEl.contains(ev.target)) closeDropdown();
    });
  })();

  render();
})();
