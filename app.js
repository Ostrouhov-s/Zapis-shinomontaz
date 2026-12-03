// Инициализируем филиал по умолчанию ('rabochaya'), если он еще не выбран
if (!localStorage.getItem('tire_shop_current_branch')) {
  localStorage.setItem('tire_shop_current_branch', 'rabochaya');
}

// Динамическое получение ключа в зависимости от выбранного подразделения
function getStorageKey() {
  const branch = localStorage.getItem('tire_shop_current_branch') || 'rabochaya';
  return 'tire_shop_offline_bookings_v3_' + branch;
}

const DAYS_RU = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];


const PRICE_LIST = [
  { size: 'R14', stamp: 2100, alloy: 2300, runflat: null },
  { size: 'R15', stamp: 2300, alloy: 2500, runflat: null },
  { size: 'R16', stamp: 2500, alloy: 2700, runflat: null },
  { size: 'R16 паркетник SUV 215/65', stamp: 2700, alloy: 2900, runflat: null },
  { size: 'R17', stamp: 2800, alloy: 3000, runflat: null },
  { size: 'R17 паркетник', stamp: 3000, alloy: 3200, runflat: null },
  { size: 'R17 SUV', stamp: 3200, alloy: 3400, runflat: null },
  { size: 'R18', stamp: null, alloy: 3500, runflat: 3700 },
  { size: 'R18 паркетник', stamp: null, alloy: 3600, runflat: null },
  { size: 'R18 SUV', stamp: null, alloy: 3800, runflat: 4000 },
  { size: 'R19', stamp: null, alloy: 3900, runflat: 4200 },
  { size: 'R19 SUV', stamp: null, alloy: 4100, runflat: null },
  { size: 'R20', stamp: null, alloy: 4400, runflat: 4600 },
  { size: 'R21', stamp: null, alloy: 4600, runflat: 4800 },
  { size: 'R22', stamp: null, alloy: 4800, runflat: null },
  { size: 'R23', stamp: null, alloy: 5200, runflat: null }
];

const TYPE_NAMES = { stamp: 'Штамп.', alloy: 'Литые', runflat: 'RunFlat' };

const dateInput = document.getElementById('selectedDate');
const dayLabel = document.getElementById('dayLabel');
const statsText = document.getElementById('statsText');
const scheduleBody = document.getElementById('scheduleBody');
const modalBackdrop = document.getElementById('modalBackdrop');
const slotBanner = document.getElementById('slotBanner');
const formTime = document.getElementById('formTime');
const formPost = document.getElementById('formPost');
const wheelSizeEl = document.getElementById('wheelSize');
const wtButtons = document.querySelectorAll('#wheelTypes .wt-btn');
const durButtons = document.querySelectorAll('.dur-btn');
const dur60Btn = document.getElementById('dur60Btn');
const addBagsEl = document.getElementById('addBags');
const totalEl = document.getElementById('totalPrice');
const bookingForm = document.getElementById('bookingForm');

let selectedType = 'alloy';
let selectedDuration = 30;

PRICE_LIST.forEach(function(item, idx) {
  const opt = document.createElement('option');
  opt.value = String(idx);
  opt.textContent = item.size;
  if (item.size === 'R16') opt.selected = true;
  wheelSizeEl.appendChild(opt);
});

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

dateInput.value = toDateStr(new Date());

// --- БЕСПЛАТНАЯ СИНХРОНИЗАЦИЯ ЧЕРЕЗ GITHUB API ---
const GH_TOKEN = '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'; 
const GH_USER = 'Ostrouhov-s';
const GH_REPO = 'Zapis-shinomontazh';

let globalBookingsCache = [];
let currentFileSha = null; 

// Загрузка данных из репозитория GitHub
function loadBookingsFromGitHub() {
  const branch = localStorage.getItem('tire_shop_current_branch') || 'rabochaya';
  const filename = 'db_' + branch + '.json';
  const url = `https://github.com{GH_USER}/${GH_REPO}/contents/${filename}`;

  fetch(url, {
    headers: { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json' }
  })
  .then(response => {
    if (response.status === 404) {
      currentFileSha = null;
      return [];
    }
    return response.json();
  })
  .then(data => {
    if (Array.isArray(data)) {
      globalBookingsCache = data;
    } else if (data && data.content) {
      currentFileSha = data.sha; 
      const decodedText = decodeURIComponent(atob(data.content).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      globalBookingsCache = JSON.parse(decodedText || '[]');
    }
    if (typeof renderSchedule === 'function') renderSchedule();
  })
  .catch(err => console.error('Ошибка загрузки базы с GitHub:', err));
}

// Перенаправляем стандартный вызов на кэш гитхаба
function loadBookings() {
  return globalBookingsCache;
}

// Сохранение файла db_rabochaya.json или db_kotovskogo.json в ваш репозиторий
function saveBookings(list) {
  const branch = localStorage.getItem('tire_shop_current_branch') || 'rabochaya';
  const filename = 'db_' + branch + '.json';
  const url = `https://github.com{GH_USER}/${GH_REPO}/contents/${filename}`;

  globalBookingsCache = list;

  const jsonText = JSON.stringify(list);
  const base64Content = btoa(encodeURIComponent(jsonText).replace(/%([0-9A-F]{2})/g, function(match, p1) {
    return String.fromCharCode(parseInt(p1, 16));
  }));

  const bodyData = {
    message: `Update database for ${branch}`,
    content: base64Content
  };
  
  if (currentFileSha) {
    bodyData.sha = currentFileSha; 
  }

  fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': `token ${GH_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(bodyData)
  })
  .then(res => res.json())
  .then(data => {
    if (data && data.content) currentFileSha = data.content.sha;
    console.log('База данных успешно сохранена на GitHub!');
  })
  .catch(err => console.error('Ошибка сохранения на GitHub:', err));
}

// Автопроверка обновлений каждые 15 секунд
setInterval(loadBookingsFromGitHub, 15000);
loadBookingsFromGitHub();




function getSlotsForDate(dateStr) {
  const d = parseDateStr(dateStr);
  const isSunday = d.getDay() === 0;
  const startHour = isSunday ? 10 : 9;
  const endHour = isSunday ? 18 : 19;
  const slots = [];
  for (let mins = startHour * 60; mins < endHour * 60; mins += 30) {
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    slots.push(hh + ':' + mm);
  }
  return slots;
}

function setDuration(dur) {
  selectedDuration = dur;
  durButtons.forEach(function(b) {
    b.classList.toggle('active', Number(b.dataset.dur) === dur);
  });
}

durButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.disabled) return;
    setDuration(Number(btn.dataset.dur));
  });
});

function updatePriceUI() {
  const item = PRICE_LIST[Number(wheelSizeEl.value)];
  if (!item) return;
  ['stamp', 'alloy', 'runflat'].forEach(function(type) {
    const btn = document.querySelector('#wheelTypes .wt-btn[data-type="' + type + '"]');
    const priceSpan = document.getElementById('p-' + type);
    const val = item[type];
    if (val === null) {
      btn.disabled = true;
      priceSpan.textContent = '—';
    } else {
      btn.disabled = false;
      priceSpan.textContent = val.toLocaleString('ru-RU') + ' ₽';
    }
  });

  if (item[selectedType] === null) selectedType = 'alloy';

  wtButtons.forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.type === selectedType);
  });

  const base = item[selectedType] || 0;
  const bags = addBagsEl.checked ? 400 : 0;
  totalEl.value = base + bags;
}

wtButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.disabled) return;
    selectedType = btn.dataset.type;
    updatePriceUI();
  });
});

wheelSizeEl.addEventListener('change', updatePriceUI);
addBagsEl.addEventListener('change', updatePriceUI);

function renderCell(dateStr, time, post, booking) {
  const past = isSlotPast(dateStr, time);
  if (!booking) {
    return past
      ? '<div class="past-slot">Время прошло</div>'
      : '<button type="button" class="free-slot" onclick="openBookingModal(\'' + time + '\', \'' + post + '\')">+ Свободно (записать)</button>';
  }

  const doneClass = (booking.done || past) ? ' done' : '';

  if (booking.isContinuation) {
    const endTime = addMinutes(time, 30);
    return '<div class="cont-slot' + doneClass + '">↑ Продолжение записи (до ' + endTime + ')</div>';
  }

  const doneText = booking.done ? 'Вернуть' : '✓ Выполнено';
  const clientInfo = [booking.name, booking.phone].filter(Boolean).join(' • ') || 'Клиент не указан';
  const durBadge = booking.duration === 60 ? ' [1 час]' : '';

  return (
    '<div class="busy-slot' + doneClass + '">' +
      '<div>' +
        '<div class="busy-top">' +
          '<span>' + (booking.car || 'Авто без номера') + ' • ' + booking.radius + durBadge + '</span>' +
          '<span class="busy-price">' + Number(booking.total).toLocaleString('ru-RU') + ' ₽</span>' +
        '</div>' +
        '<div class="busy-info">' + clientInfo + '</div>' +
        '<div class="busy-services">' + booking.services.join(', ') + '</div>' +
      '</div>' +
      '<div class="busy-actions">' +
        '<button type="button" class="mini-btn" onclick="toggleDone(\'' + booking.id + '\')">' + doneText + '</button>' +
        '<button type="button" class="mini-btn del" onclick="deleteBooking(\'' + booking.id + '\')">Отменить</button>' +
      '</div>' +
    '</div>'
  );
}

function renderSchedule() {
  const dateStr = dateInput.value;
  if (!dateStr) return;

  const d = parseDateStr(dateStr);
  dayLabel.textContent = DAYS_RU[d.getDay()] + ' (' + (d.getDay() === 0 ? '10:00–18:00' : '09:00–19:00') + ')';

  const slots = getSlotsForDate(dateStr);
  const dayBookings = loadBookings().filter(function(b) { return b.date === dateStr; });

  let availableCount = 0;
  slots.forEach(function(time) {
    if (!isSlotPast(dateStr, time)) {
      if (!dayBookings.some(function(b) { return b.time === time && String(b.post) === '1'; })) availableCount++;
      if (!dayBookings.some(function(b) { return b.time === time && String(b.post) === '2'; })) availableCount++;
    }
  });
  const branchNames = { 'rabochaya': 'ул. Рабочая', 'kotovskogo': 'ул. Котовского' };
  const currentBranchName = branchNames[localStorage.getItem('tire_shop_current_branch') || 'rabochaya'];
  
  statsText.innerHTML = 'Подразделение: <strong>' + currentBranchName + '</strong> | Доступно для записи: <strong>' + availableCount + '</strong>';


  scheduleBody.innerHTML = slots.map(function(time) {
    const p1 = dayBookings.find(function(b) { return b.time === time && String(b.post) === '1'; });
    const p2 = dayBookings.find(function(b) { return b.time === time && String(b.post) === '2'; });
    return (
      '<div class="schedule-row">' +
        '<div class="time-cell">' + time + '</div>' +
        '<div class="slot-cell">' + renderCell(dateStr, time, '1', p1) + '</div>' +
        '<div class="slot-cell">' + renderCell(dateStr, time, '2', p2) + '</div>' +
      '</div>'
    );
  }).join('');
}

window.openBookingModal = function(time, post) {
  const dateStr = dateInput.value;
  if (isSlotPast(dateStr, time)) {
    alert('Нельзя записать на прошедшее время.');
    renderSchedule();
    return;
  }

  formTime.value = time;
  formPost.value = post;
  slotBanner.textContent = 'Дата: ' + dateStr + ' • Время: ' + time + ' • Пост №' + post;

  const slots = getSlotsForDate(dateStr);
  const nextTime = addMinutes(time, 30);
  const dayBookings = loadBookings().filter(function(b) { return b.date === dateStr && String(b.post) === String(post); });
  const canBook60 = slots.includes(nextTime) && !dayBookings.some(function(b) { return b.time === nextTime; });

  dur60Btn.disabled = !canBook60;
  setDuration(30);

  updatePriceUI();
  modalBackdrop.classList.add('open');
  document.getElementById('carModel').focus();
};

function closeModal() { modalBackdrop.classList.remove('open'); }
document.getElementById('closeModal').addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', function(e) { if (e.target === modalBackdrop) closeModal(); });

window.toggleDone = function(id) {
  saveBookings(loadBookings().map(function(b) {
    return (b.id === id || b.parentId === id) ? Object.assign({}, b, { done: !b.done }) : b;
  }));
  renderSchedule();
};

window.deleteBooking = function(id) {
  if (!confirm('Отменить запись и освободить пост?')) return;
  saveBookings(loadBookings().filter(function(b) {
    return b.id !== id && b.parentId !== id;
  }));
  renderSchedule();
};

function shiftDay(delta) {
  const d = parseDateStr(dateInput.value);
  d.setDate(d.getDate() + delta);
  dateInput.value = toDateStr(d);
  renderSchedule();
}

document.getElementById('prevDay').addEventListener('click', function() { shiftDay(-1); });
document.getElementById('nextDay').addEventListener('click', function() { shiftDay(1); });
document.getElementById('todayBtn').addEventListener('click', function() { dateInput.value = toDateStr(new Date()); renderSchedule(); });
dateInput.addEventListener('change', renderSchedule);

const printBtn = document.getElementById('printDay');
if (printBtn) {
  printBtn.addEventListener('click', function() { window.print(); });
}

document.getElementById('exportCsv').addEventListener('click', function() {
  const all = loadBookings().filter(function(b) { return !b.isContinuation; });
  if (!all.length) { alert('База записей пока пуста.'); return; }
  const rows = [['Дата', 'Время', 'Длительность', 'Пост', 'Авто', 'Размер', 'Клиент', 'Телефон', 'Услуги', 'Сумма', 'Статус']]
    .concat(all.map(function(b) {
      return [b.date, b.time, (b.duration || 30) + ' мин', 'Пост ' + b.post, b.car, b.radius, b.name, b.phone, b.services.join(' / '), b.total, b.done ? 'Выполнено' : 'В очереди'];
    }));
  const csv = '\uFEFF' + rows.map(function(r) { return r.map(function(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const branchKey = localStorage.getItem('tire_shop_current_branch') || 'rabochaya';
  link.download = 'shinomontazh_' + branchKey + '_' + dateInput.value + '.csv';

  link.click();
});
setInterval(renderSchedule, 60000);

// --- ИЗОЛИРОВАННАЯ НЕЗАВИСИМАЯ ПАНЕЛЬ ПОДРАЗДЕЛЕНИЙ ---
(function() {
  const dayLabelEl = document.getElementById('dayLabel');
  if (!dayLabelEl) return;
  
  const mainWrapper = dayLabelEl.parentElement?.parentElement; 
  if (!mainWrapper) return;

  dayLabelEl.parentElement.style.cssText = '';
  dayLabelEl.style.cssText = '';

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
  mainWrapper.appendChild(customRow);

  const themes = {
    rabochaya: { primary: '#2563eb', bg: '#eff6ff' },
    kotovskogo: { primary: '#10b981', bg: '#ecfdf5' }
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
    if (typeof loadBookingsFromGitHub === 'function') loadBookingsFromGitHub();
  });

  btnKotovskogo.addEventListener('click', function() {
    localStorage.setItem('tire_shop_current_branch', 'kotovskogo');
    updateBranchUI();
    if (typeof loadBookingsFromGitHub === 'function') loadBookingsFromGitHub();
  });

  setTimeout(updateBranchUI, 50);
})();

