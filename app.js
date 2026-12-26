(function () {
  var DATA = window.HOME_COMPARE;
  var UNITS = DATA.units;
  var COMMON = DATA.common;
  var ROWS = DATA.measureRows;
  var B = DATA.building;

  var FAV_KEY = 'hangil-tower-compare-favs-v1';
  var state = { filter: 'all', favs: new Set(loadFavs()) };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function loadFavs() {
    try {
      var raw = localStorage.getItem(FAV_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (e) { return []; }
  }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(state.favs))); } catch (e) {}
  }
  function unitById(id) {
    for (var i = 0; i < UNITS.length; i++) if (UNITS[i].id === id) return UNITS[i];
    return null;
  }

  /* ---------- stats ---------- */
  $('#statPhotoUnits').textContent = B.photoUnits;
  $('#statPhotos').textContent = B.photos;

  /* ---------- comparison table ---------- */
  var cmpBody = $('#compareBody');
  cmpBody.innerHTML = UNITS.map(function (u) {
    return '<tr data-id="' + u.id + '">' +
      '<td class="u"><a href="#u' + u.id + '">' + esc(u.no) + '</a><span class="floor">' + esc(u.floor) + '</span></td>' +
      '<td><span class="tname">' + esc(u.type) + '</span><span class="tline">' + esc(u.line) + '</span></td>' +
      '<td class="light">' + esc(u.area) + '㎡</td>' +
      '<td>' + esc(u.rooms.replace(/ · /g, '·')) + '</td>' +
      '<td class="memo">' + esc(u.summary) + '</td>' +
      '<td class="pc">' + (u.photos.length ? u.photos.length + '장' : '—') + '</td>' +
      '</tr>';
  }).join('');

  cmpBody.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;
    var tr = a.closest('tr');
    var id = tr && tr.getAttribute('data-id');
    if (!id) return;
    e.preventDefault();
    setFilter('all');
    var card = document.getElementById('u' + id);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- measurement table ---------- */
  $('#measureBody').innerHTML = ROWS.map(function (r) {
    return '<tr><td class="m-unit">' + esc(r.unit) + '</td><td class="m-space">' + esc(r.space) + '</td>' +
      '<td class="m-value">' + esc(r.value) + '</td><td class="m-note">' + esc(r.note || '—') + '</td></tr>';
  }).join('');

  /* ---------- unit cards ---------- */
  function pointsHtml(u) {
    if (!u.points || !u.points.length) return '';
    return '<ul class="pts">' + u.points.map(function (p) {
      var label = p.t === 'good' ? '강점' : (p.t === 'check' ? '체크' : '참고');
      return '<li><span class="pt-tag t-' + p.t + '">' + label + '</span><span>' + esc(p.text) + '</span></li>';
    }).join('') + '</ul>';
  }
  function measureHtml(u) {
    if (!u.measure || !u.measure.length) return '';
    return '<div class="measure"><div class="measure-title">실측</div>' + u.measure.map(function (m) {
      return '<div class="measure-row"><span class="m-label">' + esc(m.label) + '</span>' +
        '<span class="m-value">' + esc(m.value) + '</span>' +
        (m.note ? '<span class="m-note">' + esc(m.note) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function photosHtml(u) {
    if (!u.photos.length) {
      return '<div class="nophoto"><b>현장 사진 없음</b>실측 메모만 기록돼 있어요</div>';
    }
    var cls = u.photos.length === 1 ? ' single' : (u.photos.length === 2 ? ' two' : '');
    return '<div class="photo-head"><span><b>사진</b> ' + u.photos.length + '장</span><span>눌러서 크게 보기</span></div>' +
      '<div class="strip' + cls + '" data-unit="' + u.id + '">' + u.photos.map(function (p, i) {
        return '<button type="button" class="shot" data-u="' + u.id + '" data-i="' + i + '" aria-label="' + esc(u.no + ' ' + p.cap + ' 사진 크게 보기') + '">' +
          '<img src="' + esc(p.src) + '" alt="' + esc(u.no + ' ' + p.cap) + '" loading="lazy" decoding="async">' +
          '<span class="cap">' + esc(p.cap) + '</span></button>';
      }).join('') + '</div>';
  }
  function cardHtml(u) {
    var quotes = '';
    if (u.quotes && u.quotes.length) {
      quotes = '<div class="quotes">' + u.quotes.map(function (q, i) {
        return '<blockquote class="q">' + (i === 0 ? '<span class="q-label">방문 메모</span>' : '') + '“' + esc(q) + '”</blockquote>';
      }).join('') + '</div>';
    }
    return '<article class="card" id="u' + u.id + '" data-id="' + u.id + '">' +
      '<div class="card-top"><div>' +
        '<h3 class="unit-name">' + esc(u.id) + '<small>호</small></h3>' +
        '<div class="pills">' +
          '<span class="pill">' + esc(u.type) + '</span>' +
          '<span class="pill line">' + esc(u.line) + '</span>' +
          (u.big ? '<span class="pill big">가장 큰 타입</span>' : '') +
          '<span class="pill rooms">' + esc(u.rooms) + '</span>' +
        '</div>' +
        '<p class="meta"><b>' + esc(u.floor) + '</b> · 전용 <b>' + esc(u.area) + '㎡</b> (전체 ' + esc(u.areaTotal) + '㎡)</p>' +
      '</div>' +
      '<button type="button" class="fav-btn" data-fav="' + u.id + '" aria-pressed="false" aria-label="' + esc(u.no) + ' 찜하기">♡</button>' +
      '</div>' +
      quotes + pointsHtml(u) + measureHtml(u) + photosHtml(u) +
      '</article>';
  }

  var cardsRoot = $('#cards');
  cardsRoot.innerHTML = UNITS.map(cardHtml).join('');

  /* ---------- common facilities ---------- */
  $('#commonList').innerHTML = COMMON.map(function (p, i) {
    return '<div class="common-item">' +
      '<button type="button" class="shot" data-common="' + i + '" aria-label="' + esc(p.cap) + ' 사진 크게 보기">' +
      '<img src="' + esc(p.src) + '" alt="' + esc(p.cap) + '" loading="lazy" decoding="async"></button>' +
      '<div class="common-info"><b>' + esc(p.cap) + '</b><p>' + esc(p.note) + '</p></div></div>';
  }).join('');

  /* ---------- filtering ---------- */
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var favChip = $('.chip-fav');

  function matches(u, f) {
    if (f === 'all') return true;
    if (f === 'room3') return u.roomCount === 3;
    if (f === 'room2') return u.roomCount === 2;
    if (f === 'photos') return u.photos.length > 0;
    if (f === 'measure') return u.measure && u.measure.length > 0;
    if (f === 'fav') return state.favs.has(u.id);
    return true;
  }

  function applyFilter() {
    var any = false;
    UNITS.forEach(function (u) {
      var show = matches(u, state.filter);
      if (show) any = true;
      var card = document.getElementById('u' + u.id);
      if (card) card.hidden = !show;
      var row = cmpBody.querySelector('tr[data-id="' + u.id + '"]');
      if (row) row.hidden = !show;
    });
    $('#empty').hidden = any;
    chips.forEach(function (c) {
      c.classList.toggle('is-on', c.getAttribute('data-filter') === state.filter);
    });
    favChip.hidden = state.favs.size === 0;
  }

  function setFilter(f) {
    state.filter = f;
    applyFilter();
  }

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      setFilter(c.getAttribute('data-filter'));
    });
  });

  /* ---------- favourites ---------- */
  function syncFavs() {
    UNITS.forEach(function (u) {
      var on = state.favs.has(u.id);
      var card = document.getElementById('u' + u.id);
      if (card) {
        card.classList.toggle('is-fav', on);
        var btn = card.querySelector('.fav-btn');
        if (btn) {
          btn.classList.toggle('is-on', on);
          btn.textContent = on ? '♥' : '♡';
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
          btn.setAttribute('aria-label', on ? u.no + ' 찜 해제' : u.no + ' 찜하기');
        }
      }
      var row = cmpBody.querySelector('tr[data-id="' + u.id + '"]');
      if (row) row.classList.toggle('fav', on);
    });
    $('#statFav').textContent = state.favs.size;
    favChip.hidden = state.favs.size === 0;
    favChip.querySelector('span').textContent = state.favs.size;

    var line = $('#favLine');
    var picks = UNITS.filter(function (u) { return state.favs.has(u.id); });
    if (!picks.length) {
      line.hidden = true;
      line.innerHTML = '';
    } else {
      line.hidden = false;
      line.innerHTML = '♥ 찜한 세대 — ' + picks.map(function (u) {
        return '<button type="button" data-jump="' + u.id + '">' + esc(u.no) + '</button>';
      }).join(' · ');
    }
    if (state.filter === 'fav' && state.favs.size === 0) state.filter = 'all';
    applyFilter();
  }

  document.addEventListener('click', function (e) {
    var fav = e.target.closest('.fav-btn');
    if (fav) {
      var id = fav.getAttribute('data-fav');
      if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
      saveFavs();
      syncFavs();
      return;
    }
    var jump = e.target.closest('[data-jump]');
    if (jump) {
      var jid = jump.getAttribute('data-jump');
      setFilter('all');
      var card = document.getElementById('u' + jid);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  /* ---------- lightbox ---------- */
  var lb = $('#lightbox');
  var lbImg = $('#lbImg');
  var lbCount = $('#lbCount');
  var lbTitle = $('#lbTitle');
  var lbNote = $('#lbNote');
  var lbPrev = $('#lbPrev');
  var lbNext = $('#lbNext');
  var lbStage = $('#lbStage');
  var lbState = { open: false, list: [], idx: 0, title: '' };

  function renderLb() {
    var p = lbState.list[lbState.idx];
    if (!p) return;
    lbImg.src = p.src;
    lbImg.alt = lbState.title + ' ' + p.cap;
    lbCount.textContent = (lbState.idx + 1) + ' / ' + lbState.list.length;
    lbTitle.textContent = lbState.title + (p.cap ? ' · ' + p.cap : '');
    lbNote.textContent = p.note || '';
    var many = lbState.list.length > 1;
    lbPrev.hidden = !many;
    lbNext.hidden = !many;
  }
  function openLightbox(list, idx, title) {
    lbState.list = list;
    lbState.idx = idx;
    lbState.title = title;
    lb.hidden = false;
    document.body.classList.add('lb-open');
    renderLb();
    if (!lbState.open) {
      lbState.open = true;
      try { history.pushState({ lb: 1 }, ''); } catch (e) {}
    }
  }
  function hideLightbox() {
    if (!lbState.open) return;
    lbState.open = false;
    lb.hidden = true;
    document.body.classList.remove('lb-open');
    lbImg.src = '';
  }
  function closeLightbox() {
    if (!lbState.open) return;
    hideLightbox();
    if (history.state && history.state.lb) {
      try { history.back(); } catch (e) {}
    }
  }
  function stepLb(d) {
    var n = lbState.list.length;
    if (n < 2) return;
    lbState.idx = (lbState.idx + d + n) % n;
    renderLb();
  }

  document.addEventListener('click', function (e) {
    var shot = e.target.closest('.shot');
    if (shot && shot.hasAttribute('data-u')) {
      var u = unitById(shot.getAttribute('data-u'));
      if (!u) return;
      openLightbox(u.photos, parseInt(shot.getAttribute('data-i'), 10) || 0, u.no);
      return;
    }
    if (shot && shot.hasAttribute('data-common')) {
      openLightbox(COMMON, parseInt(shot.getAttribute('data-common'), 10) || 0, '공용 시설');
    }
  });

  $('#lbClose').addEventListener('click', closeLightbox);
  lbPrev.addEventListener('click', function () { stepLb(-1); });
  lbNext.addEventListener('click', function () { stepLb(1); });
  lbStage.addEventListener('click', function (e) {
    if (e.target === lbStage) closeLightbox();
  });

  document.addEventListener('keydown', function (e) {
    if (!lbState.open) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') stepLb(-1);
    else if (e.key === 'ArrowRight') stepLb(1);
  });

  var touchX = 0, touchY = 0;
  lbStage.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) return;
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  }, { passive: true });
  lbStage.addEventListener('touchend', function (e) {
    if (!lbState.open || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      stepLb(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  window.addEventListener('popstate', function () {
    if (lbState.open) hideLightbox();
  });

  /* ---------- init ---------- */
  syncFavs();
})();
