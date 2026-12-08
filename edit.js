(function() {
  const moveControls = document.getElementById('moveControls');
  const moveDateEl = document.getElementById('moveDate');
  const moveTimeEl = document.getElementById('moveTime');
  const movePostEl = document.getElementById('movePost');
  const extraServiceEl = document.getElementById('extraService');

  // Функция изменения длительности работы слота
  window.setDuration = function(mins) {
    selectedDuration = mins;
    if (durButtons) {
      durButtons.forEach(function(b) {
        b.classList.toggle('active', Number(b.dataset.mins) === mins);
      });
    }
  };

  // Добавляем пустой пункт в начало списка размеров колёс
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
      if (btn) {
        btn.disabled = true;
        btn.classList.remove('active');
      }
    });
    if (totalEl) totalEl.value = 0;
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

  // Динамический поиск свободных мест для переноса клиента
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

  if (durButtons) {
    durButtons.forEach(function(btn) {
      btn.addEventListener('click', function() {
        setDuration(Number(btn.dataset.mins));
        refreshDur60ForTarget(document.getElementById('editId')?.value || null);
      });
    });
  }
  // Открытие окна редактирования существующей записи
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
    if (totalEl) totalEl.value = booking.total;

    modalBackdrop.classList.add('open');
    document.getElementById('carModel').focus();
  };

  // Открытие окна новой записи на свободный слот
  window.openBookingModal = function(time, post) {
    const dateStr = dateInput.value;
    if (isSlotPast(dateStr, time)) {
      alert('Нельзя записать на прошедшее время.');
      if (typeof renderSchedule === 'function') renderSchedule();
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
      if (typeof renderSchedule === 'function') renderSchedule();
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
    const totalVal = totalEl ? Number(totalEl.value) : 0;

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
    if (typeof renderSchedule === 'function') renderSchedule();
  });

  if (scheduleBody) {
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
  }
})();
// --- ДЕТАЛЬНЫЙ КАЛЬКУЛЯТОР ЦЕН И ДОП. РАБОТ ---
(function() {
        const DETAILED_PRICES = [
    { size: 'R 12, 13, 14', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 15', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 16', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 15, 16 SUV, Паркетник после 215/65 R16', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 17', steel: [0,0,0,0], alloy: [0,0,0,0], rf: [195, 195, 240, 195] },
    { size: 'R 17 Паркетник после 215/60 R17', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 17 SUV', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 18', steel: null, alloy: [0,0,0,0], rf: [220, 220, 265, 220] },
    { size: 'R 18 Паркетник', steel: null, alloy: [0,0,0,0], rf: [240, 240, 280, 240] },
    { size: 'R 18 SUV', steel: null, alloy: [0,0,0,0], rf: [240, 240, 280, 240] },
    { size: 'R 19', steel: null, alloy: [0,0,0,0], rf: [255, 255, 285, 255] },
    { size: 'R 19 Паркетник, SUV', steel: null, alloy: [0,0,0,0], rf: null },
    { size: 'УАЗ, Газель', steel: [0,0,0,0], alloy: [0,0,0,0], rf: null },
    { size: 'R 20', steel: null, alloy: [0,0,0,0], rf: [270, 270, 330, 280] },
    { size: 'R 21', steel: null, alloy: [0,0,0,0], rf: [280, 280, 350, 290] },
    { size: 'R 22', steel: null, alloy: [0,0,0,0], rf: null },
    { size: 'R 23', steel: null, alloy: [0,0,0,0], rf: null }
  ];

  const EXTRA_WORKS = [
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
  ];

  const TYPE_MAP = { stamp: 'steel', alloy: 'alloy', runflat: 'rf' };
  const TYPE_RU = { stamp: 'Штамп.', alloy: 'Литые', runflat: 'RunFlat' };

  let calcMode = 'full';
  let addedExtras = [];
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
    /* Карточка Варианта А (Комплекс) */
    '<div class="calc-block active-mode" id="blockFull">' +
      '<div class="variant-header">' +
        '<span class="variant-title">Вариант А: Полный комплекс (4 операции)</span>' +
        '<button type="button" class="select-variant-btn active" id="btnModeFull">✓ Выбрано в итог</button>' +
      '</div>' +
      '<div id="descFull" style="font-size:11px; color:#64748b; margin-bottom:6px; min-height:16px;">Загрузка...</div>' +
      '<div class="variant-price-grid">' +
        '<div><div class="price-box-title">За 1 колесо:</div><div class="price-box-value" id="full1">0 ₽</div></div>' +
        '<div style="text-align:right;"><div class="price-box-title">Итого за 4 колеса:</div><div class="price-box-value" id="full4">0 ₽</div></div>' +
      '</div>' +
    '</div>' +

    /* Карточка Варианта Б (Отдельные операции) */
    '<div class="calc-block" id="blockSwap">' +
      '<div class="variant-header">' +
        '<span class="variant-title">Вариант Б: Отдельные операции</span>' +
        '<button type="button" class="select-variant-btn" id="btnModeSwap">Выбрать в итог</button>' +
      '</div>' +
      '<div class="calc-sub-modes" id="swapSubBtns">' +
        '<button type="button" class="sub-mode-btn active" data-sub="bal_rem">Баланс. + Сн./уст.</button>' +
        '<button type="button" class="sub-mode-btn" data-sub="mon_bal">Монтаж + Баланс.</button>' +
        '<button type="button" class="sub-mode-btn" data-sub="bal_only">Только баланс.</button>' +
      '</div>' +
      '<div id="descSwap" style="font-size:11px; color:#64748b; margin-bottom:6px; min-height:16px;">Загрузка...</div>' +
      '<div class="variant-price-grid">' +
        '<div><div class="price-box-title">За 1 колесо:</div><div class="price-box-value" id="swap1">0 ₽</div></div>' +
        '<div style="text-align:right;"><div class="price-box-title">Итого за 4 колеса:</div><div class="price-box-value" id="swap4">0 ₽</div></div>' +
      '</div>' +
    '</div>' +

    /* Дополнительные работы */
    '<div style="font-weight:600; margin:12px 0 6px 0; color:#334155; font-size:13px;">2. Дополнительные работы (ремонт, герметизация и др.)</div>' +
    '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; padding:6px 10px; background:#fff; border:1px solid #cbd5e1; border-radius:8px;">' +
      '<span>Дошиповка ремонтным шипом (17 ₽/шт.):</span>' +
      '<div style="display:flex; align-items:center; gap:6px;">' +
        '<input type="number" id="modalStudsQty" min="0" value="0" style="width:60px; padding:4px; border:1px solid #cbd5e1; border-radius:4px; text-align:center; height:30px !important;">' +
        '<strong id="modalStudsSum" style="min-width:50px; text-align:right;">0 ₽</strong>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex; gap:6px; margin-bottom:10px;">' +
      '<select id="modalExtraSel" style="flex:1; padding:6px; border:1px solid #cbd5e1; border-radius:8px; height:34px !important;"></select>' +
      '<button type="button" id="modalAddExtraBtn" style="padding:0 12px; background:#0f172a; color:#fff; border:none; border-radius:8px; cursor:pointer; font-weight:600; font-size:12px;">+ Добавить</button>' +
    '</div>' +
    '<div id="modalReceiptList" style="display:flex; flex-direction:column; gap:4px; margin-top:8px;"></div>';

  if (wheelTypesContainer && wheelTypesContainer.parentNode) {
    wheelTypesContainer.parentNode.insertBefore(calcBox, wheelTypesContainer.nextSibling);
  }

  const modalExtraSel = document.getElementById('modalExtraSel');
  if (modalExtraSel) {
    EXTRA_WORKS.forEach(function(ex, i) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = ex.name + ' — ' + ex.price + ' ₽';
      modalExtraSel.appendChild(o);
    });
  }
  function getBaseCalc() {
    const idx = Number(wheelSizeEl.value);
    if (idx < 0 || !DETAILED_PRICES[idx]) return null;
    const item = DETAILED_PRICES[idx];
    const key = TYPE_MAP[selectedType];
    const p = key ? item[key] : null;
    if (!p) return null;

    const dem = p[0]||0, mon = p[1]||0, bal = p[2]||0, rem = p[3]||0;
    const sums = {
      full: (dem + mon + bal + rem) * 4,
      bal_rem: (bal + rem) * 4,
      mon_bal: (mon + bal) * 4,
      bal_only: bal * 4
    };
    
    return { item: item, sums: sums };
  }

  function recalcModalTotal() {
    const idx = Number(wheelSizeEl.value);
    const blockFull = document.getElementById('blockFull');
    const blockSwap = document.getElementById('blockSwap');

    if (idx < 0 || !DETAILED_PRICES[idx]) {
      if (blockFull) blockFull.style.display = 'none';
      if (blockSwap) blockSwap.style.display = 'none';
      ['stamp', 'alloy', 'runflat'].forEach(function(t) {
        const btn = document.querySelector('#wheelTypes .wt-btn[data-type="' + t + '"]');
        if (btn) { btn.disabled = true; btn.classList.remove('active'); }
      });
    } else {
      if (blockFull) blockFull.style.display = 'block';
      if (blockSwap) blockSwap.style.display = 'block';

      const item = DETAILED_PRICES[idx];
      ['stamp', 'alloy', 'runflat'].forEach(function(t) {
        const btn = document.querySelector('#wheelTypes .wt-btn[data-type="' + t + '"]');
        if (btn) btn.disabled = item[TYPE_MAP[t]] === null;
      });

      if (selectedType === '' || item[TYPE_MAP[selectedType]] === null) {
        selectedType = item.alloy !== null ? 'alloy' : (item.steel !== null ? 'stamp' : 'runflat');
      }

      if (wtButtons) {
        wtButtons.forEach(function(b) { b.classList.toggle('active', b.dataset.type === selectedType); });
      }

      const p = item[TYPE_MAP[selectedType]];
      if (p) {
        const dem = p[0]||0, mon = p[1]||0, bal = p[2]||0, rem = p[3]||0;
        const oneFull = dem + mon + bal + rem;

        let oneSwap = 0;
        let swapDesc = '';
        if (calcMode === 'bal_rem' || calcMode === 'full') {
          oneSwap = bal + rem;
          swapDesc = 'Балансировка ' + bal + ' ₽ + Сн./уст. ' + rem + ' ₽';
        } else if (calcMode === 'mon_bal') {
          oneSwap = mon + bal;
          swapDesc = 'Монтаж ' + mon + ' ₽ + Балансировка ' + bal + ' ₽';
        } else if (calcMode === 'bal_only') {
          oneSwap = bal;
          swapDesc = 'Только балансировка ' + bal + ' ₽';
        }

        if (document.getElementById('descFull')) {
          document.getElementById('descFull').textContent = 'Демонтаж ' + dem + ' ₽ + Монтаж ' + mon + ' ₽ + Баланс. ' + bal + ' ₽ + Сн./уст. ' + rem + ' ₽';
        }
        if (document.getElementById('full1')) document.getElementById('full1').textContent = oneFull + ' ₽';
        if (document.getElementById('full4')) document.getElementById('full4').textContent = (oneFull * 4) + ' ₽';

        if (document.getElementById('descSwap')) document.getElementById('descSwap').textContent = swapDesc;
        if (document.getElementById('swap1')) document.getElementById('swap1').textContent = oneSwap + ' ₽';
        if (document.getElementById('swap4')) document.getElementById('swap4').textContent = (oneSwap * 4) + ' ₽';
      }

      const isFull = calcMode === 'full';
      if (blockFull) blockFull.classList.toggle('active-mode', isFull);
      if (blockSwap) blockSwap.classList.toggle('active-mode', !isFull);
      
      const btnFull = document.getElementById('btnModeFull');
      const btnSwap = document.getElementById('btnModeSwap');
      if (btnFull) btnFull.textContent = isFull ? '✓ Выбрано в итог' : 'Выбрать в итог';
      if (btnSwap) btnSwap.textContent = !isFull ? '✓ Выбрано в итог' : 'Выбрать в итог';
    }

    // Подсчет доп. услуг
    const receiptEl = document.getElementById('modalReceiptList');
    let extrasSum = 0;
    if (receiptEl) {
      const htmlLines = addedExtras.map(function(ex, i) {
        const rowSum = ex.price * ex.qty;
        extrasSum += rowSum;
        return (
          '<div style="display:flex; justify-content:space-between; align-items:center; background:#fff; padding:4px 8px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; font-size:12px;">' +
            '<span>' + ex.name + ' × ' + ex.qty + '</span>' +
            '<span>' +
              '<button type="button" class="q-btn" data-act="dec" data-idx="' + i + '">−</button> ' +
              '<button type="button" class="q-btn" data-act="inc" data-idx="' + i + '">+</button>' +
              '<strong style="margin:0 6px;">' + rowSum + ' ₽</strong>' +
              '<button type="button" class="del-x" data-act="del" data-idx="' + i + '">×</button>' +
            '</span>' +
          '</div>'
        );
      });
      receiptEl.innerHTML = htmlLines.join('');
    }

    const studsTotal = studsQty * 17;
    const studsSumEl = document.getElementById('modalStudsSum');
    if (studsSumEl) studsSumEl.textContent = studsTotal + ' ₽';

    const baseCalc = getBaseCalc();
    let baseSum = 0;
    if (baseCalc) {
      const p = baseCalc.item[TYPE_MAP[selectedType]];
      if (p) {
        if (calcMode === 'full') baseSum = (p[0] + p[1] + p[2] + p[3]) * 4;
        else if (calcMode === 'bal_rem') baseSum = (p[2] + p[3]) * 4;
        else if (calcMode === 'mon_bal') baseSum = (p[1] + p[2]) * 4;
        else if (calcMode === 'bal_only') baseSum = p[2] * 4;
      }
    }

    if (totalEl) totalEl.value = baseSum + extrasSum + studsTotal;
  }

  wheelSizeEl.addEventListener('change', function(e) {
    e.stopImmediatePropagation();
    if (wheelSizeEl.value === '-1') selectedType = '';
    recalcModalTotal();
  }, true);

  if (wtButtons) {
    wtButtons.forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopImmediatePropagation();
        if (btn.disabled) return;
        selectedType = btn.dataset.type;
        recalcModalTotal();
      }, true);
    });
  }

  document.getElementById('btnModeFull')?.addEventListener('click', function() { calcMode = 'full'; recalcModalTotal(); });
  document.getElementById('btnModeSwap')?.addEventListener('click', function() { if(calcMode === 'full') calcMode = 'bal_rem'; recalcModalTotal(); });
  
  document.getElementById('blockFull')?.addEventListener('click', function(e) { if (!e.target.closest('button')) { calcMode = 'full'; recalcModalTotal(); } });
  document.getElementById('blockSwap')?.addEventListener('click', function(e) { 
    if (!e.target.closest('button')) { 
      if(calcMode === 'full') calcMode = 'bal_rem';
      recalcModalTotal(); 
    } 
  });

  document.getElementById('swapSubBtns')?.addEventListener('click', function(e) {
    const btn = e.target.closest('.sub-mode-btn');
    if (!btn) return;
    document.querySelectorAll('#swapSubBtns .sub-mode-btn').forEach(function(b) { b.classList.remove('active'); });
    btn.classList.add('active');
    calcMode = btn.dataset.sub;
    recalcModalTotal();
  });

  document.getElementById('modalAddExtraBtn')?.addEventListener('click', function() {
    const item = EXTRA_WORKS[Number(modalExtraSel.value)];
    const found = addedExtras.find(function(x) { return x.name === item.name; });
    if (found) found.qty += 1;
    else addedExtras.push({ name: item.name, price: item.price, qty: 1 });
    recalcModalTotal();
  });

  document.getElementById('modalReceiptList')?.addEventListener('click', function(e) {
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

  const studsQtyInput = document.getElementById('modalStudsQty');
  if (studsQtyInput) {
    studsQtyInput.addEventListener('input', function(e) {
      studsQty = Math.max(0, Number(e.target.value) || 0);
      recalcModalTotal();
    });
  }

  const prevOpenBooking = window.openBookingModal;
  window.openBookingModal = function(time, post) {
    calcMode = 'full';
    addedExtras = [];
    studsQty = 0;
    const studsInput = document.getElementById('modalStudsQty');
    if (studsInput) studsInput.value = '0';
    prevOpenBooking(time, post);
    wheelSizeEl.value = '2'; // По умолчанию R16
    selectedType = 'alloy';
    recalcModalTotal();
  };

  const prevOpenEdit = window.openEditModal;
  window.openEditModal = function(id) {
    const booking = loadBookings().find(function(b) { return b.id === id; });
    calcMode = (booking && booking.calcMode) ? booking.calcMode : 'full';
    addedExtras = (booking && booking.addedExtras) ? JSON.parse(JSON.stringify(booking.addedExtras)) : [];
    studsQty = (booking && booking.studsQty) ? Number(booking.studsQty) : 0;
    const studsInput = document.getElementById('modalStudsQty');
    if (studsInput) studsInput.value = String(studsQty);

    prevOpenEdit(id);
    recalcModalTotal();
  };

  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) {
    backdrop.addEventListener('click', function(e) {
      if (e.target === backdrop) {
        backdrop.classList.remove('open');
        const editIdEl = document.getElementById('editId');
        if (editIdEl) editIdEl.value = '';
      }
    });
  }
})();
