(function() {
  const moveControls = document.getElementById('moveControls');
  const moveDateEl = document.getElementById('moveDate');
  const moveTimeEl = document.getElementById('moveTime');
  const movePostEl = document.getElementById('movePost');
  const extraServiceEl = document.getElementById('extraService');

  // Добавляем пустой пункт в начало списка размеров, если его ещё нет
  if (!wheelSizeEl.querySelector('option[value="-1"]')) {
    const emptyOpt = document.createElement('option');
    emptyOpt.value = '-1';
    emptyOpt.textContent = '— Без шиномонтажа —';
    wheelSizeEl.insertBefore(emptyOpt, wheelSizeEl.firstChild);
  }

  function resetWheelSelection() {
    wheelSizeEl.value = '-1';
    selectedType = '';
    ['stamp', 'alloy', 'runflat'].forEach(function(type) {
      const btn = document.querySelector('#wheelTypes .wt-btn[data-type="' + type + '"]');
      const priceSpan = document.getElementById('p-' + type);
      if (btn) {
        btn.disabled = true;
        btn.classList.remove('active');
      }
      if (priceSpan) priceSpan.textContent = '—';
    });
    totalEl.value = 0;
  }

  wheelSizeEl.addEventListener('change', function(e) {
    if (wheelSizeEl.value === '-1') {
      e.stopImmediatePropagation();
      resetWheelSelection();
    } else if (!selectedType) {
      const item = PRICE_LIST[Number(wheelSizeEl.value)];
      selectedType = item && item.alloy !== null ? 'alloy' : (item && item.stamp !== null ? 'stamp' : 'runflat');
    }
  }, true);

   function fillMoveTimes(dateStr, selectedTime) {
    const editIdEl = document.getElementById('editId');
    const ignoreId = editIdEl ? editIdEl.value : '';
    const post = movePostEl.value || formPost.value;
    const slots = getSlotsForDate(dateStr);
    const all = loadBookings();

    const freeSlots = slots.filter(function(t) {
      return !all.some(function(b) {
        if (ignoreId && (String(b.id) === String(ignoreId) || String(b.parentId) === String(ignoreId))) {
          return false;
        }
        return b.date === dateStr && String(b.post) === String(post) && b.time === t;
      });
    });

    moveTimeEl.innerHTML = freeSlots.map(function(t) {
      return '<option value="' + t + '"' + (t === selectedTime ? ' selected' : '') + '>' + t + '</option>';
    }).join('');
  }


    function refreshDur60ForTarget(ignoreId) {
    const targetDate = moveControls && moveControls.style.display !== 'none' ? moveDateEl.value : dateInput.value;
    const targetTime = moveControls && moveControls.style.display !== 'none' ? moveTimeEl.value : formTime.value;
    const targetPost = moveControls && moveControls.style.display !== 'none' ? movePostEl.value : formPost.value;

    const slots = getSlotsForDate(targetDate);
    const nextTime = addMinutes(targetTime, 30);
    const all = loadBookings();

    const canBook60 = slots.includes(nextTime) && !all.some(function(b) {
      if (ignoreId && (b.id === ignoreId || b.parentId === ignoreId)) return false;
      return b.date === targetDate && String(b.post) === String(targetPost) && b.time === nextTime;
    });

    if (dur60Btn) dur60Btn.disabled = !canBook60;
    if (!canBook60 && selectedDuration === 60) {
      setDuration(30);
    }
  }


  if (moveDateEl) {
    moveDateEl.addEventListener('change', function() {
      fillMoveTimes(moveDateEl.value, moveTimeEl.value);
      const editIdEl = document.getElementById('editId');
      refreshDur60ForTarget(editIdEl ? editIdEl.value : '');
    });
  }

  if (moveTimeEl) {
    moveTimeEl.addEventListener('change', function() {
      formTime.value = moveTimeEl.value;
      const editIdEl = document.getElementById('editId');
      refreshDur60ForTarget(editIdEl ? editIdEl.value : '');
    });
  }

  if (movePostEl) {
    movePostEl.addEventListener('change', function() {
      formPost.value = movePostEl.value;
      fillMoveTimes(moveDateEl.value, moveTimeEl.value);
      const editIdEl = document.getElementById('editId');
      refreshDur60ForTarget(editIdEl ? editIdEl.value : '');
    });
  }


  window.openEditModal = function(id) {
    const all = loadBookings();
    const booking = all.find(function(b) { return b.id === id; });
    if (!booking) return;

    const editIdEl = document.getElementById('editId');
    const modalTitle = document.querySelector('.modal-head h2');
    const submitBtn = document.getElementById('submitBtn') || bookingForm.querySelector('button[type="submit"]');

    if (editIdEl) editIdEl.value = booking.id;
    if (modalTitle) modalTitle.textContent = 'Редактирование / Перенос записи';
    if (submitBtn) submitBtn.textContent = 'Сохранить изменения';

    formTime.value = booking.time;
    formPost.value = booking.post;
    slotBanner.textContent = 'Текущий слот: ' + booking.date + ' • ' + booking.time + ' • Пост №' + booking.post;

    if (moveControls) {
      moveControls.style.display = 'grid';
      moveDateEl.value = booking.date;
      movePostEl.value = String(booking.post);
      fillMoveTimes(booking.date, booking.time);
    }


    const sizeIdx = PRICE_LIST.findIndex(function(p) { return p.size === booking.radius; });
    if (sizeIdx >= 0) {
      wheelSizeEl.value = String(sizeIdx);
      selectedType = booking.wheelType || 'alloy';
      updatePriceUI();
    } else {
      resetWheelSelection();
    }

    if (extraServiceEl) {
      const extra = (booking.services || []).find(function(s) {
        return !s.startsWith('Комплекс') && s !== 'Без уточнения услуг';
      });
      extraServiceEl.value = extra || '';
    }

    document.getElementById('carModel').value = booking.car || '';
    document.getElementById('clientName').value = booking.name || '';
    document.getElementById('clientPhone').value = booking.phone || '';

    setDuration(booking.duration === 60 ? 60 : 30);
    refreshDur60ForTarget(booking.id);
    totalEl.value = booking.total;

    modalBackdrop.classList.add('open');
    document.getElementById('carModel').focus();
  };

  window.openBookingModal = function(time, post) {
    const dateStr = dateInput.value;
    if (isSlotPast(dateStr, time)) {
      alert('Нельзя записать на прошедшее время.');
      renderSchedule();
      return;
    }

    const editIdEl = document.getElementById('editId');
    const modalTitle = document.querySelector('.modal-head h2');
    const submitBtn = document.getElementById('submitBtn') || bookingForm.querySelector('button[type="submit"]');

    if (editIdEl) editIdEl.value = '';
    if (modalTitle) modalTitle.textContent = 'Запись клиента';
    if (submitBtn) submitBtn.textContent = 'Записать на этот слот';
    if (moveControls) moveControls.style.display = 'none';

    formTime.value = time;
    formPost.value = post;
    slotBanner.textContent = 'Дата: ' + dateStr + ' • Время: ' + time + ' • Пост №' + post;

    // Полный сброс всех полей
    document.getElementById('carModel').value = '';
    document.getElementById('clientName').value = '';
    document.getElementById('clientPhone').value = '';
    if (extraServiceEl) extraServiceEl.value = '';
    resetWheelSelection();

    refreshDur60ForTarget(null);
    setDuration(30);

    modalBackdrop.classList.add('open');
    document.getElementById('carModel').focus();
  };

  bookingForm.addEventListener('submit', function(e) {
    e.preventDefault();
    e.stopImmediatePropagation();

    const editIdEl = document.getElementById('editId');
    const editingId = editIdEl ? editIdEl.value : '';

    const targetDate = (editingId && moveDateEl) ? moveDateEl.value : dateInput.value;
    const targetTime = (editingId && moveTimeEl) ? moveTimeEl.value : formTime.value;
    const targetPost = (editingId && movePostEl) ? movePostEl.value : formPost.value;
    const nextTime = addMinutes(targetTime, 30);

    if (!editingId && isSlotPast(targetDate, targetTime)) {
      alert('Это время уже прошло.');
      modalBackdrop.classList.remove('open');
      renderSchedule();
      return;
    }

    let all = loadBookings();
    const existing = editingId ? all.find(function(b) { return b.id === editingId; }) : null;
    const wasDone = existing ? Boolean(existing.done) : false;

       const rest = editingId
      ? all.filter(function(b) { return String(b.id) !== String(editingId) && String(b.parentId) !== String(editingId); })
      : all;


    const isFirstBusy = rest.some(function(b) {
      return b.date === targetDate && b.time === targetTime && String(b.post) === String(targetPost);
    });
    const isSecondBusy = selectedDuration === 60 && rest.some(function(b) {
      return b.date === targetDate && b.time === nextTime && String(b.post) === String(targetPost);
    });

    if (isFirstBusy || isSecondBusy) {
      alert('Выбранное время на Посту №' + targetPost + ' уже занято!');
      return;
    }

    const sizeIdx = Number(wheelSizeEl.value);
    const hasTires = sizeIdx >= 0 && PRICE_LIST[sizeIdx];
    const radiusLabel = hasTires ? PRICE_LIST[sizeIdx].size : 'Сервис';

    const services = [];
    if (hasTires && selectedType) {
      services.push('Комплекс (' + TYPE_NAMES[selectedType] + ')');
    }
    if (extraServiceEl && extraServiceEl.value) {
      services.push(extraServiceEl.value);
    }
    if (!services.length) {
      services.push('Без уточнения услуг');
    }

    const mainId = editingId || String(Date.now());
    const carVal = document.getElementById('carModel').value.trim();
    const nameVal = document.getElementById('clientName').value.trim();
    const phoneVal = document.getElementById('clientPhone').value.trim();
    const totalVal = Number(totalEl.value) || 0;

    rest.push({
      id: mainId,
      date: targetDate,
      time: targetTime,
      post: targetPost,
      duration: selectedDuration,
      wheelType: hasTires ? selectedType : '',
      radius: radiusLabel,
      car: carVal,
      name: nameVal,
      phone: phoneVal,
      services: services,
      total: totalVal,
      done: wasDone
    });

    if (selectedDuration === 60) {
      rest.push({
        id: mainId + '_2',
        parentId: mainId,
        isContinuation: true,
        date: targetDate,
        time: nextTime,
        post: targetPost,
        duration: 60,
        wheelType: hasTires ? selectedType : '',
        radius: radiusLabel,
        car: carVal,
        name: nameVal,
        phone: phoneVal,
        services: services,
        total: 0,
        done: wasDone
      });
    }

    saveBookings(rest);
    if (editIdEl) editIdEl.value = '';
    dateInput.value = targetDate;
    modalBackdrop.classList.remove('open');
    renderSchedule();
  }, true);
  scheduleBody.addEventListener('click', function(e) {
    if (e.target.closest('button')) return;
    const card = e.target.closest('.busy-slot, .cont-slot');
    if (!card) return;

    const row = card.closest('.schedule-row');
    const time = row.querySelector('.time-cell').textContent.trim();
    const post = Array.from(row.querySelectorAll('.slot-cell')).indexOf(card.parentElement) === 0 ? '1' : '2';

    const found = loadBookings().find(function(b) {
      return b.date === dateInput.value && b.time === time && String(b.post) === post;
    });
    if (found) {
      window.openEditModal(found.isContinuation ? found.parentId : found.id);
    }
  });
})();

// --- ЧАСТЬ 1: ДАННЫЕ И ИНТЕРФЕЙС КАЛЬКУЛЯТОРА ---
(function() {

  const DETAILED_PRICES = new Array(
    { size: 'R 12, 13, 14', steel: new Array(130, 130, 130, 135), alloy: new Array(130, 130, 180, 135), rf: null },
    { size: 'R 15', steel: new Array(140, 140, 150, 145), alloy: new Array(140, 140, 200, 145), rf: null },
    { size: 'R 16', steel: new Array(150, 150, 165, 160), alloy: new Array(150, 150, 215, 160), rf: null },
    { size: 'R 15, 16 SUV, Паркетник после 215/65 R16', steel: new Array(165, 165, 175, 170), alloy: new Array(165, 165, 225, 170), rf: null },
    { size: 'R 17', steel: new Array(170, 170, 180, 180), alloy: new Array(170, 170, 230, 180), rf: new Array(195, 195, 240, 195) },
    { size: 'R 17 Паркетник после 215/60 R17', steel: new Array(190, 190, 185, 185), alloy: new Array(190, 190, 235, 185), rf: null },
    { size: 'R 17 SUV', steel: new Array(200, 200, 195, 205), alloy: new Array(200, 200, 245, 205), rf: null },
    { size: 'R 18', steel: null, alloy: new Array(205, 205, 250, 215), rf: new Array(220, 220, 265, 220) },
    { size: 'R 18 Паркетник', steel: null, alloy: new Array(210, 210, 255, 225), rf: new Array(240, 240, 280, 240) },
    { size: 'R 18 SUV', steel: null, alloy: new Array(225, 225, 265, 235), rf: new Array(240, 240, 280, 240) },
    { size: 'R 19', steel: null, alloy: new Array(230, 230, 270, 245), rf: new Array(255, 255, 285, 255) },
    { size: 'R 19 Паркетник, SUV', steel: null, alloy: new Array(245, 245, 285, 250), rf: null },
    { size: 'УАЗ, Газель', steel: new Array(175, 175, 235, 190), alloy: new Array(175, 175, 260, 190), rf: null },
    { size: 'R 20', steel: null, alloy: new Array(265, 265, 300, 270), rf: new Array(270, 270, 330, 280) },
    { size: 'R 21', steel: null, alloy: new Array(275, 275, 320, 280), rf: new Array(280, 280, 350, 290) },
    { size: 'R 22', steel: null, alloy: new Array(285, 285, 335, 295), rf: null },
    { size: 'R 23', steel: null, alloy: new Array(300, 300, 385, 315), rf: null }
  );

  const EXTRA_WORKS = new Array(
    { name: 'Балансировка чёрными грузами (1 колесо)', price: 200 },
    { name: 'Обработка ступицы медной смазкой (1 шт.)', price: 100 },
    { name: 'Съём секретки экстрактором (1 шт.)', price: 300 },
    { name: 'Балансировка на шпильках + (1 шт.)', price: 100 },
    { name: 'Ремонт бескамерной шины — жгут', price: 250 },
    { name: 'Ремонт протектора простой — латка', price: 600 },
    { name: 'Ремонт камерного колеса — камера', price: 250 },
    { name: 'Ремонт бокового пореза — мелкий', price: 900 },
    { name: 'Ремонт бокового пореза — средний', price: 1200 },
    { name: 'Ремонт бокового пореза — сложный', price: 1500 },
    { name: 'Герметизация бортов R12–14 (1 сторона)', price: 100 },
    { name: 'Герметизация бортов R15–16 (1 сторона)', price: 130 },
    { name: 'Герметизация бортов R17+ (1 сторона)', price: 150 },
    { name: 'Зачистка диска (1 сторона)', price: 150 },
    { name: 'Установка датчика давления (1 шт.)', price: 100 },
    { name: 'Диагностика колеса (1 шт.)', price: 100 }
  );

  const TYPE_MAP = { stamp: 'steel', alloy: 'alloy', runflat: 'rf' };
  const TYPE_RU = { stamp: 'Штамп.', alloy: 'Литые', runflat: 'RunFlat' };

  let calcMode = 'full';
  let addedExtras = new Array();
  let studsQty = 0;

  wheelSizeEl.innerHTML = '<option value="-1">— Без шиномонтажа —</option>';
  DETAILED_PRICES.forEach(function(item, idx) {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = item.size;
    wheelSizeEl.appendChild(opt);
  });

  const wheelTypesContainer = document.getElementById('wheelTypes');
  const calcBox = document.createElement('div');
  calcBox.id = 'inlineCalcBox';
  calcBox.style.cssText = 'margin:10px 0; padding:10px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; font-size:13px;';
  calcBox.innerHTML =
    '<div id="calcModesRow" style="display:none; margin-bottom:10px;">' +
      '<div style="font-weight:600; margin-bottom:5px; color:#334155;">Объём работ (за 4 колеса):</div>' +
            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:5px;" id="calcModeBtns">' +
        '<button type="button" class="cm-btn active" data-mode="full" style="grid-column: 1 / -1; padding:6px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; text-align:center;">' +
          '<div style="font-weight:600;">Полный комплекс</div>' +
          '<div class="cm-price" style="font-size:12px; color:#0f172a;">0 ₽</div>' +
        '</button>' +
        '<button type="button" class="cm-btn" data-mode="mon_bal_rem" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; text-align:left;">' +
          '<div style="font-weight:600;">Монтаж + Баланс. + Сн./уст.</div>' +
          '<div class="cm-price" style="font-size:12px; color:#0f172a;">0 ₽</div>' +
        '</button>' +
        '<button type="button" class="cm-btn" data-mode="bal_rem" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; text-align:left;">' +
          '<div style="font-weight:600;">Баланс. + Сн./уст.</div>' +
          '<div class="cm-price" style="font-size:12px; color:#0f172a;">0 ₽</div>' +
        '</button>' +
        '<button type="button" class="cm-btn" data-mode="mon_bal" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; text-align:left;">' +
          '<div style="font-weight:600;">Монтаж + Баланс.</div>' +
          '<div class="cm-price" style="font-size:12px; color:#0f172a;">0 ₽</div>' +
        '</button>' +
        '<button type="button" class="cm-btn" data-mode="bal_only" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; text-align:left;">' +
          '<div style="font-weight:600;">Только балансировка</div>' +
          '<div class="cm-price" style="font-size:12px; color:#0f172a;">0 ₽</div>' +
        '</button>' +
      '</div>' +

    '</div>' +
    '<div style="font-weight:600; margin-bottom:5px; color:#334155;">Доп. работы (ремонт, герметизация, пакеты):</div>' +
    '<div style="display:flex; gap:5px; margin-bottom:6px;">' +
      '<select id="modalExtraSel" style="flex:1; padding:6px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px;"></select>' +
      '<button type="button" id="modalAddExtraBtn" style="padding:6px 10px; background:#2563eb; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:600;">+ Добавить</button>' +
    '</div>' +
    '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px; padding:5px 8px; background:#fff; border:1px solid #e2e8f0; border-radius:6px;">' +
      '<span>Дошиповка (17 ₽/шип):</span>' +
      '<div style="display:flex; align-items:center; gap:6px;">' +
        '<input type="number" id="modalStudsQty" min="0" value="0" style="width:65px; padding:4px; border:1px solid #cbd5e1; border-radius:4px; text-align:center;">' +
        '<strong id="modalStudsSum" style="min-width:55px; text-align:right;">0 ₽</strong>' +
      '</div>' +
    '</div>' +
    '<div id="modalReceiptList" style="display:flex; flex-direction:column; gap:4px; margin-top:6px;"></div>';

  wheelTypesContainer.parentNode.insertBefore(calcBox, wheelTypesContainer.nextSibling);

  if (addBagsEl && addBagsEl.parentElement) {
    addBagsEl.parentElement.style.display = 'none';
  }

  const modalExtraSel = document.getElementById('modalExtraSel');
  EXTRA_WORKS.forEach(function(ex, i) {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = ex.name + ' — ' + ex.price + ' ₽';
    modalExtraSel.appendChild(o);
  });
   function getBaseCalc() {
    const idx = Number(wheelSizeEl.value);
    if (idx < 0 || !DETAILED_PRICES.at(idx)) return null;
    const item = DETAILED_PRICES.at(idx);
    const key = TYPE_MAP[selectedType];
    const p = key ? item[key] : null;
    if (!p) return null;

    const dem = p.at(0), mon = p.at(1), bal = p.at(2), rem = p.at(3);
    const sums = {
      full: (dem + mon + bal + rem) * 4,
      mon_bal_rem: (mon + bal + rem) * 4,
      bal_rem: (bal + rem) * 4,
      mon_bal: (mon + bal) * 4,
      bal_only: bal * 4
    };
    const names = {
      full: 'Комплекс 4 кол.',
      mon_bal_rem: 'Монтаж+Баланс.+Сн./уст. 4 кол.',
      bal_rem: 'Баланс.+Сн./уст. 4 кол.',
      mon_bal: 'Монтаж+Баланс. 4 кол.',
      bal_only: 'Балансировка 4 кол.'
    };
    return { item: item, sums: sums, currentSum: sums[calcMode], currentLabel: names[calcMode] };
  }


  function recalcModalTotal() {
    const idx = Number(wheelSizeEl.value);
    const modesRow = document.getElementById('calcModesRow');

    if (idx < 0 || !DETAILED_PRICES[idx]) {
      modesRow.style.display = 'none';
      new Array('stamp', 'alloy', 'runflat').forEach(function(t) {
        const btn = document.querySelector('#wheelTypes .wt-btn[data-type="' + t + '"]');
        const span = document.getElementById('p-' + t);
        if (btn) { btn.disabled = true; btn.classList.remove('active'); }
        if (span) span.textContent = '—';
      });
    } else {
           const item = DETAILED_PRICES[idx];
      new Array('stamp', 'alloy', 'runflat').forEach(function(t) {
        const btn = document.querySelector('#wheelTypes .wt-btn[data-type="' + t + '"]');
        const span = document.getElementById('p-' + t);
        const arr = item[TYPE_MAP[t]];
        if (span) span.textContent = '';
        if (!arr) {
          btn.disabled = true;
        } else {
          btn.disabled = false;
        }
      });


      if (!selectedType || !item[TYPE_MAP[selectedType]]) {
        selectedType = item.alloy ? 'alloy' : (item.steel ? 'stamp' : 'runflat');
      }

      wtButtons.forEach(function(b) {
        b.classList.toggle('active', b.dataset.type === selectedType);
      });

      const base = getBaseCalc();
      if (base) {
        modesRow.style.display = 'block';
        document.querySelectorAll('#calcModeBtns .cm-btn').forEach(function(btn) {
          const m = btn.dataset.mode;
          const isAct = m === calcMode;
          btn.style.borderColor = isAct ? '#2563eb' : '#cbd5e1';
          btn.style.background = isAct ? '#eff6ff' : '#fff';
          btn.querySelector('.cm-price').textContent = base.sums[m].toLocaleString('ru-RU') + ' ₽';
        });
      }
    }

    const receiptEl = document.getElementById('modalReceiptList');
    let extrasSum = 0;
    const htmlLines = addedExtras.map(function(ex, i) {
      const rowSum = ex.price * ex.qty;
      extrasSum += rowSum;
      return (
        '<div style="display:flex; justify-content:space-between; align-items:center; background:#fff; padding:4px 8px; border:1px solid #e2e8f0; border-radius:5px;">' +
          '<span style="flex:1; padding-right:6px;">' + ex.name + ' × ' + ex.qty + '</span>' +
          '<span style="white-space:nowrap;">' +
            '<button type="button" data-act="dec" data-idx="' + i + '" style="padding:0 6px; cursor:pointer;">−</button> ' +
            '<button type="button" data-act="inc" data-idx="' + i + '" style="padding:0 6px; cursor:pointer;">+</button>' +
            '<strong style="margin:0 6px;">' + rowSum.toLocaleString('ru-RU') + ' ₽</strong>' +
            '<button type="button" data-act="del" data-idx="' + i + '" style="color:#dc2626; border:none; background:none; cursor:pointer; font-weight:bold;">×</button>' +
          '</span>' +
        '</div>'
      );
    });
    receiptEl.innerHTML = htmlLines.join('');

    const studsTotal = studsQty * 17;
    document.getElementById('modalStudsSum').textContent = studsTotal.toLocaleString('ru-RU') + ' ₽';

    const baseInfo = getBaseCalc();
    const baseSum = baseInfo ? baseInfo.currentSum : 0;
    totalEl.value = baseSum + extrasSum + studsTotal;
  }

  wheelSizeEl.addEventListener('change', function(e) {
    e.stopImmediatePropagation();
    if (wheelSizeEl.value === '-1') selectedType = '';
    recalcModalTotal();
  }, true);

  wtButtons.forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopImmediatePropagation();
      if (btn.disabled) return;
      selectedType = btn.dataset.type;
      recalcModalTotal();
    }, true);
  });

  document.getElementById('calcModeBtns').addEventListener('click', function(e) {
    const btn = e.target.closest('.cm-btn');
    if (!btn) return;
    calcMode = btn.dataset.mode;
    recalcModalTotal();
  });

  document.getElementById('modalAddExtraBtn').addEventListener('click', function() {
    const item = EXTRA_WORKS[Number(modalExtraSel.value)];
    const found = addedExtras.find(function(x) { return x.name === item.name; });
    if (found) found.qty += 1;
    else addedExtras.push({ name: item.name, price: item.price, qty: 1 });
    recalcModalTotal();
  });

  document.getElementById('modalReceiptList').addEventListener('click', function(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const act = btn.dataset.act;
    if (act === 'inc') addedExtras[idx].qty += 1;
    if (act === 'dec') {
      addedExtras[idx].qty -= 1;
      if (addedExtras[idx].qty <= 0) addedExtras.splice(idx, 1);
    }
    if (act === 'del') addedExtras.splice(idx, 1);
    recalcModalTotal();
  });

  document.getElementById('modalStudsQty').addEventListener('input', function(e) {
    studsQty = Math.max(0, Number(e.target.value) || 0);
    recalcModalTotal();
  });

  const prevOpenBooking = window.openBookingModal;
  window.openBookingModal = function(time, post) {
    calcMode = 'full';
    addedExtras = new Array();
    studsQty = 0;
    document.getElementById('modalStudsQty').value = '0';
    prevOpenBooking(time, post);
    wheelSizeEl.value = '-1';
    selectedType = '';
    recalcModalTotal();
  };

  const prevOpenEdit = window.openEditModal;
  window.openEditModal = function(id) {
    const booking = loadBookings().find(function(b) { return b.id === id; });
    calcMode = (booking && booking.calcMode) ? booking.calcMode : 'full';
    addedExtras = (booking && booking.addedExtras) ? JSON.parse(JSON.stringify(booking.addedExtras)) : new Array();
    studsQty = (booking && booking.studsQty) ? Number(booking.studsQty) : 0;
    document.getElementById('modalStudsQty').value = String(studsQty);

    prevOpenEdit(id);

    if (booking) {
      const idx = DETAILED_PRICES.findIndex(function(p) { return p.size === booking.radius; });
      if (idx >= 0) {
        wheelSizeEl.value = String(idx);
        selectedType = booking.wheelType || 'alloy';
      } else {
        wheelSizeEl.value = '-1';
        selectedType = '';
      }
      recalcModalTotal();
      totalEl.value = booking.total;
    }
  };

  bookingForm.addEventListener('submit', function() {
    setTimeout(function() {
      const all = loadBookings();
      if (!all.length) return;
      const last = all[all.length - 1];
      const targetId = last.parentId || last.id;

      const baseInfo = getBaseCalc();
      const extraServiceEl = document.getElementById('extraService');
      const servicesList = new Array();

      if (baseInfo) {
        servicesList.push(baseInfo.currentLabel + ' (' + TYPE_RU[selectedType] + ')');
      }
      if (extraServiceEl && extraServiceEl.value) {
        servicesList.push(extraServiceEl.value);
      }
      addedExtras.forEach(function(ex) {
        servicesList.push(ex.name + (ex.qty > 1 ? ' ×' + ex.qty : ''));
      });
      if (studsQty > 0) {
        servicesList.push('Дошиповка (' + studsQty + ' шт.)');
      }
      if (!servicesList.length) {
        servicesList.push('Без уточнения услуг');
      }

      const radiusLabel = baseInfo ? baseInfo.item.size : 'Сервис';

      all.forEach(function(b) {
        if (b.id === targetId || b.parentId === targetId) {
          b.radius = radiusLabel;
          b.services = servicesList;
          b.calcMode = calcMode;
          b.addedExtras = addedExtras;
          b.studsQty = studsQty;
        }
      });

      saveBookings(all);
      renderSchedule();
    }, 0);
  });
})();

// --- ИСПРАВЛЕНИЕ ВЫСОТЫ И ПРОКРУТКИ МОДАЛЬНОГО ОКНА ---
(function() {
  const style = document.createElement('style');
  style.textContent =
    '#modalBackdrop { align-items: flex-start !important; overflow-y: auto !important; padding: 20px 10px !important; }' +
    '#modalBackdrop > div { max-height: none !important; height: auto !important; overflow: visible !important; margin: auto !important; }' +
    '#bookingForm { max-height: none !important; height: auto !important; overflow: visible !important; }';
  document.head.appendChild(style);
})();
// --- АВТОМАТИЧЕСКОЕ ВОССТАНОВЛЕНИЕ ФОРМЫ В ОКНЕ ЗАПИСИ ---
(function() {
  const modal = document.querySelector('.modal');
  const form = document.getElementById('bookingForm');
  if (modal && form) {
    modal.appendChild(form);
    form.style.display = 'block';
    form.style.visibility = 'visible';
    form.style.opacity = '1';
  }
})();
// --- ВИЗУАЛЬНАЯ ГРУППИРОВКА БЛОКОВ В ОКНЕ ЗАПИСИ ---
(function() {
  const form = document.getElementById('bookingForm');
  if (!form) return;

  const sizeField = document.getElementById('wheelSize')?.closest('.field');
  const typesField = document.getElementById('wheelTypes')?.closest('.field');
  const calcBox = document.getElementById('inlineCalcBox');
  const serviceField = document.getElementById('extraService')?.closest('.field');
  const carField = document.getElementById('carModel')?.closest('.field');
  const clientGrid = document.getElementById('clientName')?.closest('.grid-2');

  function wrapInCard(elements, bg, border) {
    const valid = elements.filter(Boolean);
    if (!valid.length) return;
    const card = document.createElement('div');
    card.style.cssText =
      'background:' + bg + ';' +
      'border:1px solid ' + border + ';' +
      'border-radius:10px;' +
      'padding:10px 12px;' +
      'margin-bottom:10px;';
    valid[0].parentNode.insertBefore(card, valid[0]);
    valid.forEach(function(el) {
      card.appendChild(el);
    });
    const last = valid[valid.length - 1];
    if (last) last.style.marginBottom = '0';
  }

  // 1. Блок «Шиномонтаж» (размер + тип дисков + объём и доп. работы)
  wrapInCard([sizeField, typesField, calcBox], '#f8fafc', '#cbd5e1');
  if (calcBox) {
    calcBox.style.background = '#ffffff';
    calcBox.style.marginBottom = '0';
  }

  // 2. Блок «Услуги сервиса»
  wrapInCard([serviceField], '#f0f9ff', '#bae6fd');

  // 3. Блок «Авто и клиент» (госномер + имя + телефон)
  wrapInCard([carField, clientGrid], '#f8fafc', '#cbd5e1');
  if (clientGrid) {
    clientGrid.querySelectorAll('.field').forEach(function(f) {
      f.style.marginBottom = '0';
    });
  }
})();

// --- ИЗОЛИРОВАННАЯ НЕЗАВИСИМАЯ ПАНЕЛЬ ПОДРАЗДЕЛЕНИЙ ---
(function() {
  const dayLabelEl = document.getElementById('dayLabel');
  if (!dayLabelEl) return;
  
  // Ищем корневую панель-обертку всего блока
  const mainWrapper = dayLabelEl.parentElement?.parentElement; 
  if (!mainWrapper) return;

  // Принудительно сбрасываем любые экспериментальные стили с оригинальной строки, возвращая её в исходное состояние
  dayLabelEl.parentElement.style.cssText = '';
  dayLabelEl.style.cssText = '';

  // Создаем абсолютно автономную отдельную строчку снизу
  const customRow = document.createElement('div');
  customRow.id = 'customBranchRow';
  customRow.style.cssText = 'display: flex; gap: 15px; margin-top: 12px; padding-top: 10px; border-top: 1px dashed #cbd5e1; justify-content: center; width: 100%;';

  const btnRabochaya = document.createElement('button');
  btnRabochaya.type = 'button';
  btnRabochaya.textContent = 'Рабочая';
  btnRabochaya.style.cssText = 'flex: 1; max-width: 200px; height: 34px; font-weight: bold; font-size: 13px; border: none; border-radius: 6px; cursor: pointer; transition: all 0.15s; text-align: center;';

  const btnKotovskogo = document.createElement('button');
  btnKotovskogo.type = 'button';
  btnKotovskogo.textContent = 'Котовского';
  btnKotovskogo.style.cssText = 'flex: 1; max-width: 200px; height: 34px; font-weight: bold; font-size: 13px; border: none; border-radius: 6px; cursor: pointer; transition: all 0.15s; text-align: center;';

  customRow.appendChild(btnRabochaya);
  customRow.appendChild(btnKotovskogo);

  // Добавляем строчку вниз плашки управления
  mainWrapper.appendChild(customRow);

  const themes = {
    rabochaya: {
      primary: '#2563eb', // Синий цвет
      bg: '#eff6ff'
    },
    kotovskogo: {
      primary: '#10b981', // Зеленый цвет
      bg: '#ecfdf5'
    }
  };

  function updateBranchUI() {
    const currentBranch = localStorage.getItem('tire_shop_current_branch') || 'rabochaya';
    
    if (currentBranch === 'rabochaya') {
      btnRabochaya.style.background = themes.rabochaya.primary;
      btnRabochaya.style.color = '#ffffff';
      
      btnKotovskogo.style.background = '#e2e8f0';
      btnKotovskogo.style.color = '#475569';

      mainWrapper.style.background = themes.rabochaya.bg;
      mainWrapper.style.borderColor = themes.rabochaya.primary;
    } else {
      btnKotovskogo.style.background = themes.kotovskogo.primary;
      btnKotovskogo.style.color = '#ffffff';
      
      btnRabochaya.style.background = '#e2e8f0';
      btnRabochaya.style.color = '#475569';

      mainWrapper.style.background = themes.kotovskogo.bg;
      mainWrapper.style.borderColor = themes.kotovskogo.primary;
    }
  }

  btnRabochaya.addEventListener('click', function() {
    localStorage.setItem('tire_shop_current_branch', 'rabochaya');
    updateBranchUI();
    if (typeof renderSchedule === 'function') renderSchedule();
  });

  btnKotovskogo.addEventListener('click', function() {
    localStorage.setItem('tire_shop_current_branch', 'kotovskogo');
    updateBranchUI();
    if (typeof renderSchedule === 'function') renderSchedule();
  });

  setTimeout(updateBranchUI, 50);
})();
