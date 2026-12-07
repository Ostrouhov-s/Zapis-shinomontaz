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
const GH_USER = 'Ostrouhov-s';
const GH_REPO = 'Zapis-shinomontazh';

// Безопасное получение токена из localStorage
function getGitHubToken() {
  let token = localStorage.getItem('tire_shop_gh_token');
  if (!token) {
    token = prompt('Пожалуйста, введите ваш личный токен GitHub (ghp_...) для синхронизации базы данных:');
    if (token) {
      token = token.trim();
      localStorage.setItem('tire_shop_gh_token', token);
    }
  }
  return token;
}


let globalBookingsCache = [];
let currentFileSha = null; 

// Загрузка данных из репозитория GitHub
function loadBookingsFromGitHub() {
  const branch = localStorage.getItem('tire_shop_current_branch') || 'rabochaya';
  const filename = 'db_' + branch + '.json';
  const url = `https://github.com{GH_USER}/${GH_REPO}/contents/${filename}`;


    const token = getGitHubToken();
  if (!token) return;

  fetch(url, {
    headers: { 'Authorization': `token ${token}`, 'Accept': 'application/vnd.github.v3+json' }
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

  const token = getGitHubToken();
  if (!token) return;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': `token ${token}`,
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


