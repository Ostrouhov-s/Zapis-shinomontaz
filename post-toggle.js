/* post-toggle.js — переключение ширины Поста 1 / Поста 2 */
(function () {
  'use strict';

  var wrap = document.querySelector('.schedule-wrap');
  if (!wrap) return;

  var head = wrap.querySelector('.schedule-head');
  var body = document.getElementById('scheduleBody');
  if (!head || !body) return;

  var p1Head = head.children[1];
  var p2Head = head.children[2];
  if (!p1Head || !p2Head) return;

  var COLLAPSED = '12px';
  var NORMAL = 'minmax(0, 1fr)';
  var state = 'both'; // both | post1 | post2

  function hasBooking(postNumber) {
    var rows = body.querySelectorAll('.schedule-row');
    for (var i = 0; i < rows.length; i++) {
      var cells = rows[i].querySelectorAll('.slot-cell');
      var cell = cells[postNumber - 1];
      if (cell && cell.querySelector('.busy-slot, .cont-slot')) return true;
    }
    return false;
  }

  function applyState() {
    var p1Busy = hasBooking(1);
    var p2Busy = hasBooking(2);

    if ((state === 'post1' && p1Busy) ||
        (state === 'post2' && p2Busy) ||
        (p1Busy && p2Busy)) {
      state = 'both';
    }

    wrap.style.setProperty('--post1-width', state === 'post2' ? COLLAPSED : NORMAL);
    wrap.style.setProperty('--post2-width', state === 'post1' ? COLLAPSED : NORMAL);

    p1Head.classList.toggle('collapsed', state === 'post2');
    p2Head.classList.toggle('collapsed', state === 'post1');

    p1Head.title = p1Busy
      ? 'Пост 1 нельзя свернуть: на этот день есть запись'
      : (state === 'post2' ? 'Нажмите, чтобы вернуть оба поста' : 'Нажмите, чтобы свернуть Пост 1');

    p2Head.title = p2Busy
      ? 'Пост 2 нельзя свернуть: на этот день есть запись'
      : (state === 'post1' ? 'Нажмите, чтобы вернуть оба поста' : 'Нажмите, чтобы свернуть Пост 2');
  }

  function clickPost(postNumber) {
    if (postNumber === 1) {
      if (state === 'post2') {
        state = 'both';
      } else {
        if (hasBooking(1)) return;
        state = 'post1';
      }
    } else {
      if (state === 'post1') {
        state = 'both';
      } else {
        if (hasBooking(2)) return;
        state = 'post2';
      }
    }
    applyState();
  }

  [p1Head, p2Head].forEach(function (el, index) {
    var postNumber = index + 1;
    el.classList.add('post-toggle-head');
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.addEventListener('click', function () {
      clickPost(postNumber);
    });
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
    new MutationObserver(function () {
      applyState();
    }).observe(body, { childList: true, subtree: true });
  }

  var dateInput = document.getElementById('selectedDate');
  if (dateInput) {
    dateInput.addEventListener('change', function () {
      state = 'both';
      setTimeout(applyState, 0);
    });
  }

  applyState();
})();
