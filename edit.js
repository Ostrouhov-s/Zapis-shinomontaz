(function () {
  // Элементы модального окна редактирования/переноса
  const moveControls = document.getElementById('moveControls');
  const moveDateEl = document.getElementById('moveDate');
  const moveTimeEl = document.getElementById('moveTime');
  const movePostEl = document.getElementById('movePost');
  const extraServiceEl = document.getElementById('extraService');

  // Вспомогательные функции даты (дублируем для независимости файла)
  function toDateStr(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function parseDateStr(str) {
    const p = str.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }

  function addMinutes(timeStr, minsToAdd) {
    const p = timeStr.split(':').map(Number);
    const total = p[0] * 60 + p[1] + minsToAdd;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  function isSlotPast(dateStr, timeStr) {
    const now = new Date();
    const todayStr = toDateStr(now);
    if (dateStr < todayStr) return true;
    if (dateStr > todayStr) return false;
    const parts = timeStr.split(':').map(Number);
    return (parts[0] * 60 + parts[1]) < (now.getHours() * 60 + now.getMinutes());
  }

  function getSlotsForDate(dateStr) {
    const d = parseDateStr(dateStr);
    const dayIdx = d.getDay();
    let startHour = 9;
    let endHour = 19;
    if (dayIdx === 0) { startHour = 10; endHour = 18; }
    const slots = [];
    let current = String(startHour).padStart(2, '0') + ':00';
    const endStr = String(endHour).padStart(2, '0') + ':00';
    while (current < endStr) {
      slots.push(current);
      current = addMinutes(current, 30);
    }
    return slots;
  }

  function loadBookings() {
    if (typeof globalBookingsCache !== 'undefined') return globalBookingsCache;
    const raw = localStorage.getItem('tire_shop_offline_bookings_v3_rabochaya');
    return raw ? JSON.parse(raw) : [];
  }

  async function saveBookings(list) {
    const token = localStorage.getItem('tire_shop_gh_token');
    if (!token) return;

    const DB_FILENAME = 'db_rabochaya.json';
    const GH_USER = 'Ostrouhov-s';
    const GH_REPO = 'Zapis-shinomontaz';

    const jsonText = JSON.stringify(list);
    const base64Content = btoa(unescape(encodeURIComponent(jsonText)));

    const bodyData = {
      message: `Update database for ${DB_FILENAME}`,
      content: base64Content,
      sha: window.currentFileSha || null
    };

    const url = `https://api.github.com/repos/${GH_USER}/${GH_REPO}/contents/${DB_FILENAME}`;
    try {
      const response = await fetch(url, {
        method: 'PUT',
        headers: { 'Authorization': `token ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData)
      });
      const result = await response.json();
      if (result && result.content) window.currentFileSha = result.content.sha;
      console.log('База успешно сохранена на GitHub');
    } catch (err) {
      console.error('Ошибка сохранения:', err);
      alert('Не удалось сохранить изменения.');
    }
  }
  // Заполнение списка свободных слотов для перемещения записи
  function fillMoveTimes(dateStr, selectedTime) {
    const editIdEl = document.getElementById('editId');
    const ignoreId = editIdEl ? editIdEl.value : '';
    const post = movePostEl.value || formPost.value;
    const slots = getSlotsForDate(dateStr);
    const all = loadBookings();

    const freeSlots = slots.filter(t => {
      return !all.some(b => {
        if (ignoreId && (String(b.id) === String(ignoreId) || String(b.parentId) === String(ignoreId))) return false;
        return b.date === dateStr && String(b.post) === String(post) && b.time === t;
      });
    });

    moveTimeEl.innerHTML = freeSlots.map(t =>
      `<option value="${t}"${t === selectedTime ? ' selected' : ''}>${t}</option>`
    ).join('');
  }

  // Проверка возможности записи на 60 минут (занят ли следующий слот)
  function refreshDur60ForTarget(ignoreId) {
    const targetDate = moveControls && moveControls.style.display !== 'none' ? moveDateEl.value : dateInput.value;
    const targetTime = moveControls && moveControls.style.display !== 'none' ? moveTimeEl.value : formTime.value;
    const targetPost = moveControls && moveControls.style.display !== 'none' ? movePostEl.value : formPost.value;

    const slots = getSlotsForDate(targetDate);
    const nextTime = addMinutes(targetTime, 30);
    const all = loadBookings();

    const canBook60 = slots.includes(nextTime) && !all.some(b => {
      if (ignoreId && (b.id === ignoreId || b.parentId === ignoreId)) return false;
      return b.date === targetDate && String(b.post) === String(targetPost) && b.time === nextTime;
    });

    if (dur60Btn) dur60Btn.disabled = !canBook60;
    if (!canBook60 && selectedDuration === 60) setDuration(30);
  }

  // Слушатели изменений даты/времени/поста в блоке переноса
  if (moveDateEl) {
    moveDateEl.addEventListener('change', () => {
      fillMoveTimes(moveDateEl.value, moveTimeEl.value);
      const editIdEl = document.getElementById('editId');
      refreshDur60ForTarget(editIdEl ? editIdEl.value : '');
    });
  }

  if (moveTimeEl) {
    moveTimeEl.addEventListener('change', () => {
      formTime.value = moveTimeEl.value;
      const editIdEl = document.getElementById('editId');
      refreshDur60ForTarget(editIdEl ? editIdEl.value : '');
    });
  }

  if (movePostEl) {
    movePostEl.addEventListener('change', () => {
      formPost.value = movePostEl.value;
      fillMoveTimes(moveDateEl.value, moveTimeEl.value);
      const editIdEl = document.getElementById('editId');
      refreshDur60ForTarget(editIdEl ? editIdEl.value : '');
    });
  }
  // Длительность слота (30/60 минут)
  if (durButtons) {
    durButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        setDuration(Number(btn.dataset.mins));
        refreshDur60ForTarget(document.getElementById('editId')?.value || null);
      });
    });
  }

  // Открытие окна редактирования существующей записи
  window.openEditModal = function (id) {
    const all = loadBookings();
    const booking = all.find(b => b.id === id);
    if (!booking) return;

    const editIdEl = document.getElementById('editId');
    const modalTitle = document.querySelector('.modal-head h2');
    const submitBtn = document.getElementById('submitBtn') || bookingForm.querySelector('button[type="submit"]');

    if (editIdEl) editIdEl.value = booking.id;
    if (modalTitle) modalTitle.textContent = 'Редактирование / Перенос записи';
    if (submitBtn) submitBtn.textContent = 'Сохранить изменения';

    formTime.value = booking.time;
    formPost.value = booking.post;
    slotBanner.textContent = `Текущий слот: ${booking.date} • ${booking.time} • Пост №${booking.post}`;

    if (moveControls) {
      moveControls.style.display = 'grid';
      moveDateEl.value = booking.date;
      movePostEl.value = String(booking.post);
      fillMoveTimes(booking.date, booking.time);
    }

    const sizeIdx = PRICE_LIST.findIndex(p => p.size === booking.radius);
    if (sizeIdx >= 0) {
      wheelSizeEl.value = String(sizeIdx);
      selectedType = booking.wheelType || 'alloy';
    } else {
      resetWheelSelection();
    }

    if (extraServiceEl) {
      const extra = (booking.services || []).find(s => !s.startsWith('Комплекс') && s !== 'Без уточнения услуг');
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
  window.openBookingModal = function (time, post) {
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
    slotBanner.textContent = `Дата: ${dateStr} • Время: ${time} • Пост №${post}`;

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

  // Отправка формы записи или редактирования
  if (bookingForm) {
    bookingForm.addEventListener('submit', async function (e) {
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
      const existing = editingId ? all.find(b => b.id === editingId) : null;
      const wasDone = existing ? Boolean(existing.done) : false;

      const rest = editingId
        ? all.filter(b => String(b.id) !== String(editingId) && String(b.parentId) !== String(editingId))
        : all;

      const isFirstBusy = rest.some(b => b.date === targetDate && b.time === targetTime && String(b.post) === String(targetPost));
      const isSecondBusy = selectedDuration === 60 && rest.some(b => b.date === targetDate && b.time === nextTime && String(b.post) === String(targetPost));

      if (isFirstBusy || isSecondBusy) {
        alert(`Выбранное время на Посту №${targetPost} уже занято!`);
        return;
      }

      const sizeIdx = Number(wheelSizeEl.value);
      const hasTires = sizeIdx >= 0 && PRICE_LIST[sizeIdx];
      const radiusLabel = hasTires ? PRICE_LIST[sizeIdx].size : 'Сервис';

      const services = [];
      if (hasTires && selectedType) services.push(`Комплекс (${TYPE_NAMES[selectedType]})`);
      if (extraServiceEl && extraServiceEl.value) services.push(extraServiceEl.value);
      if (!services.length) services.push('Без уточнения услуг');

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

      await saveBookings(rest);
      if (editIdEl) editIdEl.value = '';
      dateInput.value = targetDate;
      modalBackdrop.classList.remove('open');
      renderSchedule();
    }, true);
  }

  // Клик по занятому слоту — открыть редактирование этой записи
  if (scheduleBody) {
    scheduleBody.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      const card = e.target.closest('.busy-slot, .cont-slot');
      if (!card) return;

      const row = card.closest('.schedule-row');
      const time = row.querySelector('.time-cell').textContent.trim();
      const post = Array.from(row.querySelectorAll('.slot-cell')).indexOf(card.parentElement) === 0 ? '1' : '2';

      const found = loadBookings().find(b => b.date === dateInput.value && b.time === time && String(b.post) === post);
      if (found) {
        window.openEditModal(found.isContinuation ? found.parentId : found.id);
      }
    });
  }
})();