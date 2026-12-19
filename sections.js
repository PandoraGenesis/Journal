/* Chuyển giữa 5 mục chính: Home · IELTS · SAT · Vocabulary · Movies.
   Trạng thái mục đang mở chỉ là giao diện nên dùng khóa không có tiền tố
   'ielts-tracker-' để không bị đưa vào sao lưu / đồng bộ. */
(function () {
  var NAV_KEY = 'journal-active-section';
  var SECTIONS = ['home', 'ielts', 'sat', 'vocab', 'movies'];
  var nav = document.getElementById('section-nav');
  if (!nav) return;

  function readSaved() {
    try {
      var v = localStorage.getItem(NAV_KEY);
      return SECTIONS.indexOf(v) !== -1 ? v : 'home';
    } catch (e) { return 'home'; }
  }

  function show(name, persist) {
    if (SECTIONS.indexOf(name) === -1) name = 'home';
    SECTIONS.forEach(function (id) {
      var panel = document.getElementById('section-' + id);
      if (panel) panel.hidden = id !== name;
    });
    nav.querySelectorAll('[data-section]').forEach(function (btn) {
      var on = btn.getAttribute('data-section') === name;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    /* Nút ⚙ (mục tiêu band) chỉ dành cho IELTS */
    var goalsBtn = document.querySelector('[data-action="open-goals"]');
    if (goalsBtn) goalsBtn.style.display = name === 'ielts' ? '' : 'none';
    if (persist) {
      try { localStorage.setItem(NAV_KEY, name); } catch (e) { /* bỏ qua */ }
    }
    /* Thanh tìm kiếm của IELTS tự căn theo bề rộng tab, cần đo lại khi mục IELTS hiện ra */
    if (name === 'ielts') {
      requestAnimationFrame(function () { window.dispatchEvent(new Event('resize')); });
    }
    document.dispatchEvent(new CustomEvent('journal:section', { detail: { name: name } }));
    window.scrollTo(0, 0);
  }

  nav.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-section]') : null;
    if (btn) show(btn.getAttribute('data-section'), true);
  });

  show(readSaved(), false);
})();
