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

const PRICE_LIST = [
  { size: 'R14', stamp: 2100, alloy: 2300, runflat: null },
  { size: 'R15', stamp: 2300, alloy: 2500, runflat: null },
  { size: 'R16', stamp: 2500, alloy: 2700, runflat: null },
  { size: 'R16 parketnik SUV 215/65', stamp: 2700, alloy: 2900, runflat: null },
  { size: 'R17', stamp: 2800, alloy: 3000, runflat: null },
  { size: 'R17 parketnik', stamp: 3000, alloy: 3200, runflat: null },
  { size: 'R17 SUV', stamp: 3200, alloy: 3400, runflat: null },
  { size: 'R18', stamp: null, alloy: 3500, runflat: 3700 },
  { size: 'R18 parketnik', stamp: null, alloy: 3600, runflat: null },
  { size: 'R18 SUV', stamp: null, alloy: 3800, runflat: 4000 },
  { size: 'R19', stamp: null, alloy: 3900, runflat: 4200 },
  { size: 'R19 SUV', stamp: null, alloy: 4100, runflat: null },
  { size: 'R20', stamp: null, alloy: 4400, runflat: 4600 },
  { size: 'R21', stamp: null, alloy: 4600, runflat: 4800 },
  { size: 'R22', stamp: null, alloy: 4800, runflat: null },
  { size: 'R23', stamp: null, alloy: 5200, runflat: null }
];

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
  const token = getGitHubToken();
  if (!token) {
    showError('Для работы с базой нужен токен GitHub.');
    renderSchedule();
    return;
  }

  const url = `https://api.github.com/repos/${GH_USER}/${GH_REPO}/contents/${DB_FILENAME}`;
  try {
    const response = await fetch(url, {
      headers: { 'Authorization': `token ${token}`, 'Accept': 'application/vnd.github.v3+json' }
    });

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
    // Декодируем Base64 от GitHub API с правильной поддержкой русского языка (UTF-8)
    const decodedText = decodeURIComponent(atob(data.content).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    globalBookingsCache = JSON.parse(decodedText || '[]');
    renderSchedule();
// Возвращаем кэш для калькулятора и проверок переноса
function loadBookings() {
  return globalBookingsCache;
}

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

  const url = `https://api.github.com/repos/${GH_USER}/${GH_REPO}/contents/${DB_FILENAME}`;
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

// Автозагрузка базы каждые 15 секунд
setInterval(loadBookingsFromGitHub, 15000);
loadBookingsFromGitHub();
// Возвращаем сохраненный кэш для проверок в калькуляторе
function loadBookings() {
  return globalBookingsCache;
}
