// Инициализируем филиал по умолчанию (для совместимости с localStorage)
if (!localStorage.getItem('tire_shop_current_branch')) {
  localStorage.setItem('tire_shop_current_branch', 'rabochaya');
}

// Всегда используем один файл базы данных
const DB_FILENAME = 'db_rabochaya.json';

// Константы GitHub и прайс-листа
const GH_USER = 'Ostrouhov-s';
const GH_REPO = 'Zapis-shinomontaz';
const DAYS_RU = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

// Точные массивы цен за 4 операции: [демонтаж, монтаж, балансировка, снятие/установка]
const PRICE_LIST = [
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


const TYPE_MAP = { stamp: 'steel', alloy: 'alloy', runflat: 'rf' };
const TYPE_LABELS = { stamp: 'Стальные', alloy: 'Литые', runflat: 'RunFlat' };
const TYPE_NAMES = { stamp: 'Штамп.', alloy: 'Литые', runflat: 'RunFlat' };

// Элементы DOM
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
let globalBookingsCache = [];
let currentFileSha = null;
// Вспомогательные функции даты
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

// Генерация временных слотов для расписания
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

// Получение токена GitHub
function getGitHubToken() {
  let token = localStorage.getItem('tire_shop_gh_token');
  if (!token) {
    token = prompt('Введите ваш личный токен GitHub (ghp_...) для синхронизации базы:');
    if (token) {
      token = token.trim();
      localStorage.setItem('tire_shop_gh_token', token);
    }
  }
  return token;
}

// Загрузка базы из репозитория GitHub
async function loadBookingsFromGitHub() {
  const url = `https://raw.githubusercontent.com/${GH_USER}/${GH_REPO}/main/${DB_FILENAME}`;
  
try {
  const response = await fetch(url);
  
  if (response.status === 404) {
    // Файл ещё не создан — база пустая
    globalBookingsCache = [];
    currentFileSha = null;
    renderSchedule();
    return;
  }

  if (!response.ok) throw new Error(`Ошибка ${response.status}`);

  const data = await response.json();
  currentFileSha = data.sha;
  const decodedText = atob(data.content.replace(/-/g, '+').replace(/_/g, '/'));
  globalBookingsCache = JSON.parse(decodedText || '[]');
  renderSchedule();
} catch (err) {
  console.error('Ошибка загрузки базы:', err);
  showError('Не удалось загрузить базу бронирований. Проверьте интернет.');
  renderSchedule([]);
}

    if (!response.ok) throw new Error(`Ошибка ${response.status}`);

    const data = await response.json();
    currentFileSha = data.sha;
    const decodedText = atob(data.content.replace(/-/g, '+').replace(/_/g, '/'));
    globalBookingsCache = JSON.parse(decodedText || '[]');
    renderSchedule();
  } catch (err) {
    console.error('Ошибка загрузки базы:', err);
    showError('Не удалось загрузить базу бронирований. Проверьте интернет.');
    renderSchedule([]);
  }
}
    if (!response.ok) throw new Error(`Ошибка ${response.status}`);

    const data = await response.json();
    currentFileSha = data.sha;
    const decodedText = decodeURIComponent(atob(data.content).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    globalBookingsCache = JSON.parse(decodedText || '[]');
    renderSchedule();
  } catch (err) {
    console.error('Ошибка загрузки базы:', err);
    showError('Не удалось загрузить базу бронирований. Проверьте интернет и токен.');
    renderSchedule([]);
  }
}

// Сохранение базы в репозиторий GitHub
async function saveBookings(list) {
  const token = getGitHubToken();
  if (!token) return;

  const jsonText = JSON.stringify(list);
  const base64Content = btoa(unescape(encodeURIComponent(jsonText)));

  const bodyData = {
    message: `Update database for ${DB_FILENAME}`,
    content: base64Content,
    sha: currentFileSha
  };

    const url = 'https://github.com';
  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: { 'Authorization': `token ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyData)
    });
    const result = await response.json();
    if (result && result.content) currentFileSha = result.content.sha;
    console.log('База успешно сохранена на GitHub');
  } catch (err) {
    console.error('Ошибка сохранения:', err);
    alert('Не удалось сохранить изменения. Проверьте токен и права доступа.');
  }
}
// Показ ошибок пользователю
function showError(msg) {
  if (statsText) {
    statsText.textContent = msg;
    statsText.style.color = '#dc2626';
    statsText.style.fontWeight = '600';
  }
}

// Отображение расписания постов
function renderSchedule(bookings = globalBookingsCache) {
  if (!scheduleBody) return;
  const dateStr = dateInput.value;

  if (dayLabel) {
    const d = parseDateStr(dateStr);
    dayLabel.textContent = DAYS_RU[d.getDay()];
  }

  const slots = getSlotsForDate(dateStr);
  let html = '';

  slots.forEach(time => {
    const b1 = bookings.find(b => b.date === dateStr && b.time === time && String(b.post) === '1');
    const b2 = bookings.find(b => b.date === dateStr && b.time === time && String(b.post) === '2');

    html += `<div class="schedule-row">`;
    html += `<div class="time-cell">${time}</div>`;

    // Пост 1
    html += `<div class="slot-cell">`;
    if (b1) {
      const cls = b1.isContinuation ? 'cont-slot' : 'busy-slot';
      const text = b1.isContinuation ? '...' : `${b1.car || 'Авто'} (${b1.radius})`;
      html += `<div class="${cls}" data-id="${b1.id}">${text}</div>`;
    } else {
      html += `<div class="free-slot" onclick="window.openBookingModal('${time}', '1')">Свободно</div>`;
    }
    html += `</div>`;

    // Пост 2
    html += `<div class="slot-cell">`;
    if (b2) {
      const cls = b2.isContinuation ? 'cont-slot' : 'busy-slot';
      const text = b2.isContinuation ? '...' : `${b2.car || 'Авто'} (${b2.radius})`;
      html += `<div class="${cls}" data-id="${b2.id}">${text}</div>`;
    } else {
      html += `<div class="free-slot" onclick="window.openBookingModal('${time}', '2')">Свободно</div>`;
    }
    html += `</div>`;

    html += `</div>`;
  });

  scheduleBody.innerHTML = html;
}

// Инициализация страницы
if (dateInput) {
  dateInput.value = toDateStr(new Date());
  dateInput.addEventListener('change', () => renderSchedule());
}

// Навешиваем обработчики на кнопки навигации по датам
document.getElementById('prevDay')?.addEventListener('click', () => {
  const d = new Date(dateInput.value);
  d.setDate(d.getDate() - 1);
  dateInput.value = toDateStr(d);
  renderSchedule();
});

document.getElementById('nextDay')?.addEventListener('click', () => {
  const d = new Date(dateInput.value);
  d.setDate(d.getDate() + 1);
  dateInput.value = toDateStr(d);
  renderSchedule();
});

document.getElementById('todayBtn')?.addEventListener('click', () => {
  dateInput.value = toDateStr(new Date());
  renderSchedule();
});

// Кэш-функция для связи с калькулятором в файле edit.js
function loadBookings() {
  return globalBookingsCache;
}

// Автозагрузка базы каждые 15 секунд
setInterval(loadBookingsFromGitHub, 15000);
loadBookingsFromGitHub();
