(function() {
  const moveControls = document.getElementById('moveControls');
  const moveDateEl = document.getElementById('moveDate');
  const moveTimeEl = document.getElementById('moveTime');
  const movePostEl = document.getElementById('movePost');
  const extraServiceEl = document.getElementById('extraService');

  // Функция изменения длительности слота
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
      const priceSpan = document.getElementById('p-' + type);
      if (btn) {
        btn.disabled = true;
        btn.classList.remove('active');
      }
      if (priceSpan) priceSpan.textContent = '—';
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

  // Заполнение списка свободных слотов для перемещения записи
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

// Клик по занятому слоту — открыть редактирование этой записи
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
})();