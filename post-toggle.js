/* post-toggle.js — fix 2 */
(function () {
  'use strict';
  var wrap = document.querySelector('.schedule-wrap');
  if (!wrap) return;
  var head = wrap.querySelector('.schedule-head');
  var body = document.getElementById('scheduleBody');
  if (!head || !body) return;

  var p1Head = head.children[1], p2Head = head.children[2];
  if (!p1Head || !p2Head) return;

  var NORMAL = 'minmax(0, 1fr)';
  var state = 'both';

  function hasBooking(postNumber) {
    var rows = body.querySelectorAll('.schedule-row');
    for (var i = 0; i < rows.length; i++) {
      var cells = rows[i].querySelectorAll('.slot-cell');
      var cell = cells[postNumber - 1];
      if (cell && cell.querySelector('.busy-slot, .cont-slot')) return true;
    }
    return false;
  }

  function measureHeaderWidth(el) {
    var cs = getComputedStyle(el);
    var canvas = measureHeaderWidth.canvas ||
      (measureHeaderWidth.canvas = document.createElement('canvas'));
    var ctx = canvas.getContext('2d');
    ctx.font = cs.font;
    var text = (el.textContent || '').trim();
    var w = ctx.measureText(text).width;
    w += (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    w += (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
    return Math.ceil(w + 2);
  }

  function collapsedWidth() {
    return Math.max(measureHeaderWidth(p1Head), measureHeaderWidth(p2Head)) + 'px';
  }

  function applyState() {
    var p1Busy = hasBooking(1), p2Busy = hasBooking(2);

    if ((state === 'post1' && p2Busy) ||
        (state === 'post2' && p1Busy) ||
        (p1Busy && p2Busy)) state = 'both';

    var cw = collapsedWidth();
    wrap.style.setProperty('--post1-width', state === 'post2' ? cw : NORMAL);
    wrap.style.setProperty('--post2-width', state === 'post1' ? cw : NORMAL);

    p1Head.classList.toggle('collapsed', state === 'post2');
    p2Head.classList.toggle('collapsed', state === 'post1');
  }

  function clickPost(postNumber) {
    var currentNarrow = state === 'post1' ? 2 : state === 'post2' ? 1 : 0;

    // Нажали на узкий пост — вернуть оба.
    if (currentNarrow === postNumber) {
      state = 'both';
      applyState();
      return;
    }

    // Будет свернут другой пост — именно его и проверяем.
    var targetToCollapse = postNumber === 1 ? 2 : 1;
    if (hasBooking(targetToCollapse)) return;

    state = postNumber === 1 ? 'post1' : 'post2';
    applyState();
  }

  [p1Head, p2Head].forEach(function (el, index) {
    var postNumber = index + 1;
    el.classList.add('post-toggle-head');
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.addEventListener('click', function () { clickPost(postNumber); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        clickPost(postNumber);
      }
    });
  });

  var style = document.createElement('style');
  style.textContent =
    '.schedule-wrap{--post1-width:minmax(0,1fr);--post2-width:minmax(0,1fr)}' +
    '.schedule-head{grid-template-columns:70px var(--post1-width) var(--post2-width)!important}' +
    '.schedule-row{grid-template-columns:70px var(--post1-width) var(--post2-width)!important}' +
    '.post-toggle-head{cursor:pointer;user-select:none;transition:background .15s,opacity .15s}' +
    '.post-toggle-head:hover{background:#334155}' +
    '.post-toggle-head:focus{outline:2px solid #93c5fd;outline-offset:-2px}' +
    '.post-toggle-head.collapsed{padding-left:1px!important;padding-right:1px!important;white-space:nowrap;overflow:hidden;font-size:10px!important;text-align:center}';
  document.head.appendChild(style);

  if (window.MutationObserver) {
    new MutationObserver(applyState).observe(body, {childList:true, subtree:true});
  }

  var dateInput = document.getElementById('selectedDate');
  if (dateInput) dateInput.addEventListener('change', function () {
    state = 'both';
    setTimeout(applyState, 0);
  });

  window.addEventListener('resize', applyState);
  applyState();
})();
