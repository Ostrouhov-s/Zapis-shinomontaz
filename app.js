/* app.js — Supabase version
   Таблица Supabase: public."Zapis"
   Realtime включён, RLS/политики уже настроены.
*/
const SUPABASE_URL = 'https://zfcdtogfqwinoaoyccsy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_1oMki_gfWI81ZYs21xKzYQ_FxGpW12A';
const SUPABASE_TABLE = 'Zapis';

const STORAGE_KEY = 'tire_shop_offline_bookings_v3';
const SELECTED_BRANCH_KEY = STORAGE_KEY + '__selected_branch';

const BRANCHES = {
  rabochaya: 'Рабочая',
  kotovskogo: 'Котовского'
};

let currentBranch = localStorage.getItem(SELECTED_BRANCH_KEY) || 'rabochaya';
if (!BRANCHES[currentBranch]) currentBranch = 'rabochaya';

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
  { size: 'R22', stamp: 4800, alloy: null, runflat: null },
  { size: 'R23', stamp: 5200, alloy: null, runflat: null }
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
const branchButtons = document.querySelectorAll('.branch-btn');
const branchLabel = document.getElementById('branchLabel');

let selectedType = 'alloy';
let selectedDuration = 30;
let bookingsCache = [];
let supabaseClient = null;
let realtimeChannel = null;
let dbReady = false;
let refreshTimer = null;

function loadSupabaseScript() {
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    return Promise.resolve();
  }
  if (window.__supabaseScriptPromise) return window.__supabaseScriptPromise;

  window.__supabaseScriptPromise = new Promise(function(resolve, reject) {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    script.onload = resolve;
    script.onerror = function() { reject(new Error('Не удалось загрузить библиотеку Supabase.')); };
    document.head.appendChild(script);
  });
  return window.__supabaseScriptPromise;
}

function dbToBooking(row) {
  return {
    id: row.id,
    date: row.date,
    time: row.time ? String(row.time).slice(0, 5) : '',
    post: String(row.post ?? ''),
    duration: Number(row.duration || 30),
    wheelType: row.wheel_type || '',
    radius: row.radius || '',
    car: row.car || '',
    name: row.name || '',
    phone: row.phone || '',
    services: Array.isArray(row.services) ? row.services : [],
    total: Number(row.total || 0),
    done: Boolean(row.done),
    parentId: row.parent_id == null ? '' : String(row.parent_id),
    isContinuation: Boolean(row.is_continuation),
    calcMode: row.calc_mode || 'full',
    addedExtras: Array.isArray(row.added_extras) ? row.added_extras : [],
    studsQty: Number(row.studs_qty || 0),
    branch: row.branch || ''
  };
}

function bookingToRow(b, includeId) {
  const row = {
    date: b.date || null,
    time: b.time ? String(b.time).slice(0, 5) : null,
    post: Number(b.post) || 0,
    wheel_type: b.wheelType || '',
    radius: b.radius || '',
    car: b.car || '',
    name: b.name || '',
    phone: b.phone || '',
    services: Array.isArray(b.services) ? b.services : [],
    total: Number(b.total || 0),
    done: Boolean(b.done),
    parent_id: b.parentId ? String(b.parentId) : null,
    is_continuation: Boolean(b.isContinuation),
    calc_mode: b.calcMode || 'full',
    added_extras: Array.isArray(b.addedExtras) ? b.addedExtras : [],
    studs_qty: Number(b.studsQty || 0),
    branch: currentBranch,
    duration: Number(b.duration || 30)
  };
  if (includeId && b.id != null && /^\d+$/.test(String(b.id))) {
    row.id = Number(b.id);
  }
  return row;
}

function loadBookings() {
  return bookingsCache.slice();
}

async function refreshBookingsFromSupabase() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .select('*')
    .eq('branch', currentBranch)
    .order('date', { ascending: true })
    .order('time', { ascending: true })
    .order('id', { ascending: true });

  if (error) {
    console.error('Supabase SELECT:', error);
    return;
  }

  bookingsCache = (data || []).map(dbToBooking);
  renderSchedule();
}

async function insertBooking(b) {
  const row = bookingToRow(b, false);
  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .insert(row)
    .select()
    .single();

  if (error) throw error;
  return dbToBooking(data);
}

async function updateBooking(id, b) {
  const row = bookingToRow(b, false);
  delete row.id;
  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .update(row)
    .eq('id', Number(id))
    .eq('branch', currentBranch)
    .select()
    .single();

  if (error) throw error;
  return dbToBooking(data);
}

async function deleteBookingRows(ids) {
  const numericIds = ids.map(Number).filter(Number.isFinite);
  if (!numericIds.length) return;
  const { error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .delete()
    .in('id', numericIds)
    .eq('branch', currentBranch);

  if (error) throw error;
}

async function saveBookings(list) {
  /* Совместимость с прежним API: синхронизируем cache с Supabase.
     Новый edit.js использует более точечные операции, но toggle/delete
     могут вызывать эту функцию. */
  if (!supabaseClient) {
    bookingsCache = list.slice();
    return;
  }

  const oldIds = new Set(bookingsCache.map(function(b) { return String(b.id); }));
  const newIds = new Set(list.filter(function(b) { return /^\d+$/.test(String(b.id)); }).map(function(b) { return String(b.id); }));

  const toDelete = bookingsCache
    .filter(function(b) { return oldIds.has(String(b.id)) && !newIds.has(String(b.id)); })
    .map(function(b) { return b.id; });

  if (toDelete.length) await deleteBookingRows(toDelete);

  for (const b of list) {
    if (/^\d+$/.test(String(b.id))) {
      await updateBooking(b.id, b);
    } else {
      await insertBooking(b);
    }
  }

  await refreshBookingsFromSupabase();
}

function updateBranchUI() {
  branchButtons.forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.branch === currentBranch);
  });
  if (branchLabel) branchLabel.textContent = BRANCHES[currentBranch];
  document.title = 'Шиномонтаж — ' + BRANCHES[currentBranch] + ' — График постов';
}

async function subscribeRealtime() {
  if (!supabaseClient) return;
  if (realtimeChannel) {
    try { await supabaseClient.removeChannel(realtimeChannel); } catch (e) {}
  }

  realtimeChannel = supabaseClient
    .channel('zapis-' + currentBranch + '-' + Math.random().toString(36).slice(2))
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: SUPABASE_TABLE },
      function() {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(refreshBookingsFromSupabase, 100);
      }
    )
    .subscribe();
}

async function switchBranch(branch) {
  if (!BRANCHES[branch] || branch === currentBranch) return;
  closeModal();
  currentBranch = branch;
  localStorage.setItem(SELECTED_BRANCH_KEY, currentBranch);
  updateBranchUI();
  await subscribeRealtime();
  await refreshBookingsFromSupabase();
}

branchButtons.forEach(function(btn) {
  btn.addEventListener('click', function() { switchBranch(btn.dataset.branch); });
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

function getSlotsForDate(dateStr) {
  const d = parseDateStr(dateStr);
  const isSunday = d.getDay() === 0;
  const startHour = isSunday ? 10 : 9;
  const endHour = isSunday ? 18 : 19;
  const slots = [];
  for (let mins = startHour * 60; mins < endHour * 60; mins += 30) {
    slots.push(String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'));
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
    if (!btn.disabled) setDuration(Number(btn.dataset.dur));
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
  if (item[selectedType] === null) selectedType = item.alloy !== null ? 'alloy' : 'stamp';
  wtButtons.forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.type === selectedType);
  });
  totalEl.value = (item[selectedType] || 0) + (addBagsEl.checked ? 400 : 0);
}
wtButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (!btn.disabled) {
      selectedType = btn.dataset.type;
      updatePriceUI();
    }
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
  const services = Array.isArray(booking.services) ? booking.services : [];
  return '<div class="busy-slot' + doneClass + '" style="cursor:pointer" title="Нажмите, чтобы изменить запись" onclick="openEditModal(\'' + booking.id + '\')">' +
    '<div><div class="busy-top"><span>' + (booking.car || 'Авто без номера') + ' • ' + (booking.radius || 'Сервис') + '</span>' + durBadge + '</span>' +
    '<span class="busy-price">' + Number(booking.total || 0).toLocaleString('ru-RU') + ' ₽</span></div>' +
    '<div class="busy-info">' + clientInfo + '</div>' +
    '<div class="busy-services">' + services.join(', ') + '</div></div>' +
    '<div class="busy-actions">' +
    '<button type="button" class="mini-btn" onclick="event.stopPropagation();toggleDone(\'' + booking.id + '\')">' + doneText + '</button>' +
    '<button type="button" class="mini-btn del" onclick="event.stopPropagation();deleteBooking(\'' + booking.id + '\')">Отменить</button>' +
    '</div></div>';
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
  statsText.innerHTML = 'Доступно для записи: <strong>' + availableCount + '</strong>';
  scheduleBody.innerHTML = slots.map(function(time) {
    const p1 = dayBookings.find(function(b) { return b.time === time && String(b.post) === '1'; });
    const p2 = dayBookings.find(function(b) { return b.time === time && String(b.post) === '2'; });
    return '<div class="schedule-row"><div class="time-cell">' + time + '</div>' +
      '<div class="slot-cell">' + renderCell(dateStr, time, '1', p1) + '</div>' +
      '<div class="slot-cell">' + renderCell(dateStr, time, '2', p2) + '</div></div>';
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
  slotBanner.textContent = BRANCHES[currentBranch] + ' • Дата: ' + dateStr + ' • Время: ' + time + ' • Пост №' + post;
  const slots = getSlotsForDate(dateStr);
  const nextTime = addMinutes(time, 30);
  const dayBookings = loadBookings().filter(function(b) { return b.date === dateStr && String(b.post) === String(post); });
  dur60Btn.disabled = !(slots.includes(nextTime) && !dayBookings.some(function(b) { return b.time === nextTime; }));
  setDuration(30);
  updatePriceUI();
  modalBackdrop.classList.add('open');
  document.getElementById('carModel').focus();
};

function closeModal() { modalBackdrop.classList.remove('open'); }
window.closeBookingModal = closeModal;
document.getElementById('closeModal').addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', function(e) { if (e.target === modalBackdrop) closeModal(); });

window.toggleDone = async function(id) {
  const booking = loadBookings().find(function(b) { return String(b.id) === String(id); });
  if (!booking) return;
  const targetId = booking.parentId || booking.id;
  const related = loadBookings().filter(function(b) {
    return String(b.id) === String(targetId) || String(b.parentId) === String(targetId);
  });
  const newDone = !Boolean(booking.done);
  try {
    for (const b of related) {
      await supabaseClient.from(SUPABASE_TABLE).update({ done: newDone }).eq('id', Number(b.id)).eq('branch', currentBranch);
    }
    await refreshBookingsFromSupabase();
  } catch (e) {
    console.error(e);
    alert('Не удалось изменить статус записи.');
  }
};

window.deleteBooking = async function(id) {
  if (!confirm('Отменить запись и освободить пост?')) return;
  const booking = loadBookings().find(function(b) { return String(b.id) === String(id); });
  if (!booking) return;
  const targetId = booking.parentId || booking.id;
  const ids = loadBookings()
    .filter(function(b) { return String(b.id) === String(targetId) || String(b.parentId) === String(targetId); })
    .map(function(b) { return b.id; });
  try {
    await deleteBookingRows(ids);
    await refreshBookingsFromSupabase();
  } catch (e) {
    console.error(e);
    alert('Не удалось удалить запись.');
  }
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
if (printBtn) printBtn.addEventListener('click', function() { window.print(); });

document.getElementById('exportCsv').addEventListener('click', function() {
  const all = loadBookings().filter(function(b) { return !b.isContinuation; });
  if (!all.length) { alert('База записей пока пуста.'); return; }
  const rows = [['Дата', 'Время', 'Длительность', 'Пост', 'Авто', 'Размер', 'Клиент', 'Телефон', 'Услуги', 'Сумма', 'Статус']]
    .concat(all.map(function(b) {
      return [b.date, b.time, (b.duration || 30) + ' мин', 'Пост ' + b.post, b.car, b.radius, b.name, b.phone,
        (b.services || []).join(' / '), b.total, b.done ? 'Выполнено' : 'В очереди'];
    }));
  const csv = '\uFEFF' + rows.map(function(r) {
    return r.map(function(v) { return '"' + String(v ?? '').replace(/"/g, '""') + '"'; }).join(';');
  }).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  link.download = 'shinomontazh_' + currentBranch + '_' + dateInput.value + '.csv';
  link.click();
  setTimeout(function() { URL.revokeObjectURL(link.href); }, 1000);
});

function setOnlineBadge(text) {
  const candidates = document.querySelectorAll('*');
  candidates.forEach(function(el) {
    if (el.children.length === 0 && /Офлайн-база/.test(el.textContent || '')) {
      el.textContent = text;
    }
  });
}

async function initSupabase() {
  try {
    await loadSupabaseScript();
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    dbReady = true;
    setOnlineBadge('● Онлайн-база');
    await refreshBookingsFromSupabase();
    await subscribeRealtime();
  } catch (e) {
    console.error('Supabase init:', e);
    setOnlineBadge('● Ошибка подключения');
    alert('Не удалось подключиться к онлайн-базе Supabase. Проверь интернет.');
  }
}

updateBranchUI();
renderSchedule();
window.supabaseReady = initSupabase();
setInterval(function() {
  if (dbReady) refreshBookingsFromSupabase();
}, 60000);
