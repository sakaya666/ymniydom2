'use strict';

/* ============================================================
   EcoTrack Home — SPA. Состояние + роутер + страницы + логика.
   ============================================================ */

const STORAGE_KEY = 'ecotrack_home_v2';

/* ---------- КОНФИГ ---------- */
const ROOMS = [
  { id:'living',   name:'Гостиная', icon:'🛋️' },
  { id:'kitchen',  name:'Кухня',    icon:'🍳' },
  { id:'bedroom',  name:'Спальня',  icon:'🛏️' },
  { id:'bathroom', name:'Ванная',   icon:'🛁' },
  { id:'hallway',  name:'Коридор',  icon:'🚪' },
  { id:'office',   name:'Кабинет',  icon:'💼' },
];

const APPLIANCES = [
  { id:'fridge',  name:'Холодильник', room:'Кухня',    icon:'🧊', base:1.1 },
  { id:'washer',  name:'Стиральная машина', room:'Ванная', icon:'🧺', base:0.9 },
  { id:'tv',      name:'Телевизор', room:'Гостиная', icon:'📺', base:0.3 },
  { id:'kettle',  name:'Чайник',    room:'Кухня',    icon:'☕', base:0.7 },
  { id:'boiler',  name:'Бойлер',    room:'Ванная',   icon:'🚿', base:1.4 },
  { id:'dishwasher', name:'Посудомоечная', room:'Кухня', icon:'🍽️', base:1.0 },
  { id:'ac',      name:'Кондиционер', room:'Гостиная', icon:'❄️', base:1.2 },
  { id:'router',  name:'Роутер',    room:'Кабинет',  icon:'📶', base:0.2 },
];

const SENSORS = [
  { id:'smoke',  name:'Датчик дыма',     room:'Кухня',    icon:'🔥', battery:94 },
  { id:'leak',   name:'Датчик протечки', room:'Ванная',   icon:'💧', battery:87 },
  { id:'door',   name:'Входная дверь',   room:'Прихожая', icon:'🚪', battery:78 },
  { id:'motion', name:'Датчик движения', room:'Коридор',  icon:'👁️', battery:65 },
  { id:'window', name:'Датчик окна',     room:'Спальня',  icon:'🪟', battery:81 },
  { id:'gas',    name:'Датчик газа',     room:'Кухня',    icon:'💨', battery:90 },
];

const SCENES = {
  morning: { title:'Доброе утро', icon:'🌅', desc:'Свет на кухне, кофе, 23°C', color:'var(--warning)' },
  night:   { title:'Спокойной ночи', icon:'🌙', desc:'Весь свет выкл, охрана', color:'var(--blue)' },
  movie:   { title:'Кино', icon:'🎬', desc:'Приглушённый свет, шторы', color:'var(--purple)' },
  away:    { title:'Ухожу', icon:'🚪', desc:'Всё выкл + охрана', color:'var(--danger)' },
  vacation:{ title:'Отпуск', icon:'🏖️', desc:'Имитация присутствия', color:'var(--accent-2)' },
  reading: { title:'Чтение', icon:'📖', desc:'Тёплый свет 40%', color:'var(--accent)' },
  eco:     { title:'Эко-режим', icon:'🌿', desc:'Снижение на 30%', color:'var(--accent)' },
  focus:   { title:'Концентрация', icon:'🎯', desc:'Свет 100% в кабинете', color:'var(--blue)' },
  party:   { title:'Вечеринка', icon:'🎉', desc:'Яркий свет, музыка', color:'var(--purple)' },
};

/* ---------- СОСТОЯНИЕ ---------- */
const DEFAULT_STATE = {
  theme: 'dark',
  lights: Object.fromEntries(ROOMS.map(r => [r.id, r.id === 'living' ? 75 : r.id === 'kitchen' ? 60 : 0])),
  devices: Object.fromEntries(APPLIANCES.map(a => [a.id, a.id === 'fridge' || a.id === 'router'])),
  sensors: Object.fromEntries(SENSORS.map(s => [s.id, { online:true, alarm:false }])),
  temp: 22.5,
  targetTemp: 23,
  humidity: 48,
  mode: 'auto', // auto | eco | comfort | away
  presence: 'home', // home | away
  security: 'off', // off | home | away
  eco: true,
  peak: false,
  leakProtect: true,
  vacation: false,
  scheduled: [
    { id:'s1', time:'07:30', title:'Свет на кухне', desc:'Будни · 100%', days:['Пн','Вт','Ср','Чт','Пт'], enabled:true },
    { id:'s2', time:'23:00', title:'Выключить весь свет', desc:'Ежедневно', days:['Пн','Вт','Ср','Чт','Пт','Сб','Вс'], enabled:true },
    { id:'s3', time:'09:00', title:'Полив цветов', desc:'Сб, Вс · 5 мин', days:['Сб','Вс'], enabled:true },
    { id:'s4', time:'23:30', title:'Стирка в ночном тарифе', desc:'Пн, Ср, Пт', days:['Пн','Ср','Пт'], enabled:true },
  ],
  history: [],
  events: [],
  budget: { spent: 1670, limit: 2000, daysLeft: 8 },
  energy: { today: 4.2, week: 28.5, month: 120 },
  water: { today: 120, week: 840, month: 3400 },
  saved: { energy: 1.2, trees: 0.5, co2: 0.4 },
  activeScene: null,
  chartMetric: 'energy',
  chartPeriod: 'day',
};

let state = JSON.parse(JSON.stringify(DEFAULT_STATE));

/* ---------- PERSIST ---------- */
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e) {}
}
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = deepMerge(JSON.parse(JSON.stringify(DEFAULT_STATE)), parsed);
    }
  } catch(e) {}
}
function deepMerge(base, over) {
  for (const k in over) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k])) {
      base[k] = deepMerge(base[k] || {}, over[k]);
    } else base[k] = over[k];
  }
  return base;
}

/* ---------- УТИЛИТЫ ---------- */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const nowTime = () => new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const roomName = id => ROOMS.find(r=>r.id===id)?.name || id;

function addHistory(device, event, result, type='info') {
  state.history.unshift({ time: nowTime(), device, event, result, type });
  if (state.history.length > 50) state.history.pop();
  save();
  if (App.currentPage === 'history') renderHistoryPage();
}
function addEvent(icon, text) {
  state.events.unshift({ time: nowTime().slice(0,5), icon, text });
  if (state.events.length > 20) state.events.pop();
  save();
}

/* ---------- TOAST ---------- */
let toastTimer;
function notify(title, msg) {
  const t = $('#toast');
  $('#toast-t').textContent = title;
  $('#toast-m').textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 4000);
}

/* ============================================================
   РОУТЕР И НАВИГАЦИЯ
   ============================================================ */

const PAGES = {
  dashboard: { title:'Панель управления', sub:'Обзор дома', icon:'🏠', render: renderDashboard },
  devices:   { title:'Устройства', sub:'Свет и приборы', icon:'💡', render: renderDevices },
  climate:   { title:'Климат', sub:'Температура и влажность', icon:'🌡️', render: renderClimate },
  security:  { title:'Безопасность', sub:'Датчики и охрана', icon:'🛡️', render: renderSecurity },
  scenes:    { title:'Сценарии', sub:'Одна кнопка — весь дом', icon:'🎬', render: renderScenes },
  analytics: { title:'Аналитика', sub:'Графики и отчёты', icon:'📊', render: renderAnalytics },
  energy:    { title:'Энергия', sub:'Потребление ресурсов', icon:'⚡', render: renderEnergy },
  schedules: { title:'Расписание', sub:'Автоматизация', icon:'⏰', render: renderSchedules },
  history:   { title:'История', sub:'Журнал событий', icon:'📋', render: renderHistoryPage },
  settings:  { title:'Настройки', sub:'Система', icon:'⚙️', render: renderSettings },
};

const NAV_GROUPS = [
  { label:'Обзор',    items:['dashboard','devices','climate','security'] },
  { label:'Управление', items:['scenes','schedules','energy'] },
  { label:'Данные',   items:['analytics','history'] },
  { label:'Система',  items:['settings'] },
];

const App = {
  currentPage: 'dashboard',
  currentScene: null,

  init() {
    load();
    if (state.theme === 'light') document.body.classList.add('light-theme');
    $('#theme-ico').textContent = state.theme === 'light' ? '☀️' : '🌙';
    this.buildNav();
    this.route();
    window.addEventListener('hashchange', () => this.route());
    setInterval(() => this.tickClock(), 1000);
    this.tickClock();
    this.startLiveSensors();
    addHistory('Система', 'Запуск', 'В сети', 'info');
    setInterval(()=>save(), 5000);
  },

  buildNav() {
    const nav = $('#nav');
    nav.innerHTML = NAV_GROUPS.map(g => `
      <div class="nav-label">${g.label}</div>
      ${g.items.map(id => {
        const p = PAGES[id];
        return `<button class="nav-item" data-page="${id}" onclick="App.go('${id}')">
          <span class="ico">${p.icon}</span><span>${p.title}</span>
        </button>`;
      }).join('')}
    `).join('');
  },

  go(id) {
    location.hash = '#' + id;
    this.toggleSidebar(false);
  },

  route() {
    const id = (location.hash || '#dashboard').slice(1);
    if (!PAGES[id]) { location.hash = '#dashboard'; return; }
    this.currentPage = id;
    const p = PAGES[id];
    $('#topbar-title').innerHTML = `${p.title}<small>${p.sub}</small>`;
    $$('.nav-item[data-page]').forEach(el => el.classList.toggle('active', el.dataset.page === id));
    const c = $('#content');
    c.innerHTML = `<div class="page active" id="page-${id}"></div>`;
    p.render($('#page-'+id));
    c.scrollTop = 0;
  },

  toggleSidebar(force) {
    const sb = $('#sidebar');
    const open = force !== undefined ? force : !sb.classList.contains('open');
    sb.classList.toggle('open', open);
  },

  toggleTheme() {
    const light = !document.body.classList.contains('light-theme');
    document.body.classList.toggle('light-theme', light);
    state.theme = light ? 'light' : 'dark';
    $('#theme-ico').textContent = light ? '☀️' : '🌙';
    save();
  },

  tickClock() {
    const d = new Date();
    $('#live-clock').innerHTML = `${d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}<small>${d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'})}</small>`;
  },

  notify,

  openPanic() {
    $('#modal-content').innerHTML = `
      <h3>🚨 Ушёл из дома?</h3>
      <p>Будет выключен весь свет, розетки, перекрыта вода. Включится охрана.</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="App.closeModal()">Отмена</button>
        <button class="btn btn-danger" onclick="App.confirmPanic()">Да, выключить всё</button>
      </div>`;
    $('#modal-overlay').classList.add('show');
  },
  closeModal() { $('#modal-overlay').classList.remove('show'); },
  confirmPanic() {
    this.closeModal();
    ROOMS.forEach(r => state.lights[r.id] = 0);
    APPLIANCES.forEach(a => state.devices[a.id] = (a.id==='fridge'||a.id==='router'));
    state.security = 'away';
    state.presence = 'away';
    addHistory('Система', 'Режим "Всё выключить"', 'Активирован', 'warning');
    addEvent('🚨', 'Активирована охрана');
    notify('🚨 Дом обесточен', 'Свет и приборы выключены, охрана активна.');
    save();
    this.route();
  },

  startLiveSensors() {
    setInterval(() => {
      if (Math.random() > 0.7) {
        addEvent('👁️', 'Движение в коридоре');
        state.sensors.motion.alarm = true;
        save();
        if (this.currentPage === 'security') this.route();
        setTimeout(() => { state.sensors.motion.alarm = false; save(); }, 4000);
      }
    }, 15000);
  }
};

window.App = App;

/* ============================================================
   СТРАНИЦА: DASHBOARD
   ============================================================ */
function renderDashboard(root) {
  const activeDevices = Object.values(state.devices).filter(Boolean).length;
  const lightsOn = Object.values(state.lights).filter(v=>v>0).length;
  const temp = state.temp.toFixed(1);
  const power = (state.energy.today).toFixed(1);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Привет, Алексей 👋</h1>
        <p>Дом в порядке. ${activeDevices} устройств активно, ${lightsOn} ламп включено.</p>
      </div>
      <div class="actions">
        <button class="btn btn-ghost" onclick="App.go('analytics')">📊 Аналитика</button>
        <button class="btn" onclick="App.go('scenes')">⚡ Сценарии</button>
      </div>
    </div>

    <div class="kpi-row">
      ${kpiCard('⚡','Энергия',`${power}<span>кВт·ч</span>`,'↓ 6.7%','down')}
      ${kpiCard('💧','Вода',`${state.water.today}<span>л</span>`,'↓ 4%','down')}
      ${kpiCard('🌡️','Температура',`${temp}<span>°C</span>`,state.mode==='eco'?'Эко':'Комфорт','neutral')}
      ${kpiCard('🛡️','Безопасность', securityLabel(), securityLabel()==='Норма'?'Всё ок':'Внимание', securityLabel()==='Норма'?'down':'up')}
    </div>

    <div class="grid g-2" style="margin-bottom:16px">
      <div class="card">
        <div class="panel-title"><h3>⚡ Быстрые сценарии</h3><span class="sub">${Object.keys(SCENES).length} доступно</span></div>
        <div class="scene-grid" style="grid-template-columns:repeat(2,1fr)">
          ${Object.entries(SCENES).slice(0,4).map(([k,s]) => `
            <button class="scene-card ${state.activeScene===k?'active':''}" onclick="activateScene('${k}')">
              <div class="scene-emoji">${s.icon}</div>
              <div class="scene-info"><h4>${s.title}</h4><p>${s.desc}</p></div>
            </button>`).join('')}
        </div>
        <button class="btn btn-ghost btn-sm" style="margin-top:12px;width:100%" onclick="App.go('scenes')">Все сценарии →</button>
      </div>

      <div class="card">
        <div class="panel-title"><h3>🌡️ Климат</h3><span class="tag ${state.mode==='eco'?'ok':'info'}"><span class="dot-i"></span>${state.mode}</span></div>
        <div class="thermostat">
          <div class="thermo-dial" style="--p:${((state.targetTemp-16)/14)*100}">
            <div class="thermo-value">${state.temp.toFixed(1)}<small>°C</small></div>
          </div>
          <div class="thermo-ctrl">
            <button class="thermo-btn" onclick="changeTemp(-0.5)">−</button>
            <button class="thermo-btn" onclick="changeTemp(0.5)">+</button>
          </div>
          <div style="display:flex;gap:16px;font-size:12px;color:var(--muted);margin-top:6px">
            <span>💧 ${state.humidity}% влажность</span>
            <span>🎯 цель ${state.targetTemp}°C</span>
          </div>
        </div>
      </div>
    </div>

    <div class="grid g-3">
      <div class="card">
        <div class="panel-title"><h3>💰 Копилочка</h3><span class="sub">${state.budget.daysLeft} дн</span></div>
        <div style="font-family:'Space Grotesk';font-size:22px;font-weight:700;color:var(--accent);margin-bottom:10px">${state.budget.spent} / ${state.budget.limit} ₽</div>
        <div style="height:9px;background:rgba(128,128,128,.15);border-radius:100px;overflow:hidden;margin-bottom:10px">
          <div style="height:100%;width:${(state.budget.spent/state.budget.limit*100).toFixed(1)}%;background:var(--accent-grad);border-radius:100px"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted)">
          <span>Прогноз: <b style="color:var(--text)">1950 ₽</b></span>
          <span>Осталось: <b style="color:var(--text)">${state.budget.limit-state.budget.spent} ₽</b></span>
        </div>
      </div>

      <div class="card">
        <div class="panel-title"><h3>🌿 Эко-эффект</h3><span class="tag ok"><span class="dot-i"></span>активен</span></div>
        <div class="grid g-3" style="gap:8px;text-align:center">
          <div><div style="font-family:'Space Grotesk';font-size:20px;font-weight:700;color:var(--accent)">${state.saved.energy}</div><div style="font-size:11px;color:var(--muted)">кВт·ч</div></div>
          <div><div style="font-family:'Space Grotesk';font-size:20px;font-weight:700;color:var(--accent)">${state.saved.trees}</div><div style="font-size:11px;color:var(--muted)">🌳 дерева</div></div>
          <div><div style="font-family:'Space Grotesk';font-size:20px;font-weight:700;color:var(--accent)">${state.saved.co2}</div><div style="font-size:11px;color:var(--muted)">кг CO₂</div></div>
        </div>
      </div>

      <div class="card">
        <div class="panel-title"><h3>👀 Пока вас не было</h3><button class="btn btn-ghost btn-sm" onclick="state.events=[];save();App.route()">Очистить</button></div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:140px;overflow-y:auto">
          ${state.events.length ? state.events.slice(0,4).map(e => `
            <div style="display:flex;gap:10px;align-items:center;padding:8px 10px;background:rgba(128,128,128,.05);border-radius:8px;font-size:12px">
              <span style="font-family:'Space Grotesk';font-weight:700;color:var(--muted)">${e.time}</span>
              <span>${e.icon}</span><span>${e.text}</span>
            </div>`).join('') : '<div style="text-align:center;color:var(--muted);padding:20px;font-size:12px">✨ Всё спокойно</div>'}
        </div>
      </div>
    </div>
  `;
}

function kpiCard(icon, label, value, trend, dir) {
  return `<div class="kpi">
    <div class="kpi-label"><span>${icon}</span>${label}</div>
    <div class="kpi-value">${value}</div>
    <div class="kpi-trend ${dir}">${trend}</div>
  </div>`;
}

function securityLabel() {
  const alarms = Object.values(state.sensors).filter(s=>s.alarm).length;
  if (alarms) return 'Тревога';
  return state.security === 'away' ? 'Охрана' : 'Норма';
}

/* ============================================================
   СТРАНИЦА: УСТРОЙСТВА
   ============================================================ */
function renderDevices(root) {
  const appliancesOn = Object.values(state.devices).filter(Boolean).length;

  root.innerHTML = `
    <div class="page-head">
      <div><h1>Устройства</h1><p>${ROOMS.length} комнат · ${APPLIANCES.length} приборов · ${appliancesOn} активны</p></div>
      <div class="actions">
        <button class="btn btn-ghost" onclick="allLightsOff()">Выключить весь свет</button>
        <button class="btn" onclick="allLightsOn()">Включить всё</button>
      </div>
    </div>

    <h3 style="margin-bottom:12px;font-size:16px">💡 Освещение</h3>
    <div class="grid g-3" style="margin-bottom:24px">
      ${ROOMS.map(r => {
        const v = state.lights[r.id];
        return `<div class="card device-card ${v>0?'on':''}">
          <div class="device-top">
            <div style="display:flex;gap:10px;align-items:center">
              <div class="device-icon">${r.icon}</div>
              <div><h4>${r.name}</h4><div class="room">${v>0?'Включено':'Выключено'}</div></div>
            </div>
            <label class="switch"><input type="checkbox" ${v>0?'checked':''} onchange="toggleLight('${r.id}',this.checked)"><span class="slider"></span></label>
          </div>
          <div class="range-row">
            <label><span>Яркость</span><strong>${v}%</strong></label>
            <input type="range" min="0" max="100" value="${v}" style="--val:${v}%" oninput="setLight('${r.id}',this.value)">
          </div>
        </div>`;
      }).join('')}
    </div>

    <h3 style="margin-bottom:12px;font-size:16px">🔌 Приборы</h3>
    <div class="grid g-4">
      ${APPLIANCES.map(a => {
        const on = state.devices[a.id];
        return `<div class="card device-card ${on?'on':''}">
          <div class="device-top">
            <div style="display:flex;gap:10px;align-items:center">
              <div class="device-icon">${a.icon}</div>
              <div><h4>${a.name}</h4><div class="room">${a.room}</div></div>
            </div>
            <label class="switch"><input type="checkbox" ${on?'checked':''} ${a.id==='fridge'?'disabled':''} onchange="toggleDevice('${a.id}',this.checked)"><span class="slider"></span></label>
          </div>
          <div style="font-size:11px;color:var(--muted)">${on ? (a.base).toFixed(1)+' кВт·ч/сут' : 'Не потребляет'}</div>
        </div>`;
      }).join('')}
    </div>
  `;
}

function toggleLight(id, on) {
  state.lights[id] = on ? (state.lights[id] || 75) : 0;
  addHistory(`Свет (${roomName(id)})`, on?'Включено':'Выключено', on?'Успешно':'Успешно', on?'success':'warning');
  notify(on?'Свет включён':'Свет выключен', roomName(id));
  save(); App.route();
}
function setLight(id, val) {
  state.lights[id] = +val;
  save();
  const el = document.querySelector(`input[oninput="setLight('${id}',this.value)"]`);
  if (el) el.style.setProperty('--val', val+'%');
  const card = el?.closest('.device-card');
  if (card) {
    card.classList.toggle('on', +val>0);
    card.querySelector('.room').textContent = +val>0 ? 'Включено' : 'Выключено';
    card.querySelector('.range-row strong').textContent = val+'%';
  }
}
function toggleDevice(id, on) {
  state.devices[id] = on;
  const a = APPLIANCES.find(x=>x.id===id);
  addHistory(`Прибор (${a.name})`, on?'Включён':'Выключен', 'Успешно', on?'success':'info');
  notify(a.name, on?'Включён':'Выключен');
  save(); App.route();
}
function allLightsOff() {
  ROOMS.forEach(r => state.lights[r.id]=0);
  addHistory('Освещение', 'Все выключены', 'Успешно', 'warning');
  notify('Свет', 'Все лампы выключены'); save(); App.route();
}
function allLightsOn() {
  ROOMS.forEach(r => state.lights[r.id]=100);
  addHistory('Освещение', 'Все включены', 'Успешно', 'success');
  notify('Свет', 'Все лампы включены'); save(); App.route();
}

/* ============================================================
   СТРАНИЦА: КЛИМАТ
   ============================================================ */
function renderClimate(root) {
  root.innerHTML = `
    <div class="page-head">
      <div><h1>Климат-контроль</h1><p>Температура, влажность и качество воздуха</p></div>
      <div class="actions">
        <div class="tabs">
          <button class="${state.mode==='auto'?'active':''}" onclick="setMode('auto')">Авто</button>
          <button class="${state.mode==='eco'?'active':''}" onclick="setMode('eco')">Эко</button>
          <button class="${state.mode==='comfort'?'active':''}" onclick="setMode('comfort')">Комфорт</button>
        </div>
      </div>
    </div>

    <div class="grid g-2">
      <div class="card">
        <div class="panel-title"><h3>🌡️ Термостат</h3><span class="tag ok"><span class="dot-i"></span>${state.mode}</span></div>
        <div class="thermostat">
          <div class="thermo-dial" style="--p:${((state.targetTemp-16)/14)*100}">
            <div class="thermo-value">${state.temp.toFixed(1)}<small>°C</small></div>
          </div>
          <div class="thermo-ctrl">
            <button class="thermo-btn" onclick="changeTemp(-0.5)">−</button>
            <button class="thermo-btn" onclick="changeTemp(0.5)">+</button>
          </div>
          <div style="font-size:13px;color:var(--muted);margin-top:6px">Цель: <b style="color:var(--text)">${state.targetTemp}°C</b></div>
        </div>
      </div>

      <div class="card">
        <div class="panel-title"><h3>💧 Микроклимат</h3><span class="sub">4 датчика</span></div>
        <div class="grid g-2" style="gap:12px">
          ${climateTile('💧','Влажность',state.humidity+'%',state.humidity>30&&state.humidity<60?'ok':'warn')}
          ${climateTile('🌬️','CO₂','540 ppm','ok')}
          ${climateTile('🌡️','Точка росы',(state.temp-3).toFixed(1)+'°C','ok')}
          ${climateTile('☀️','Освещённость','320 лк','ok')}
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="panel-title"><h3>🕒 История температуры</h3><span class="sub">последние 8 часов</span></div>
      <div class="chart-area" style="height:160px">
        ${[21.2,21.5,21.8,22.1,22.4,22.5,22.3,22.5].map((v,i)=>`
          <div class="bar" style="height:${((v-20)/4*100).toFixed(0)}%;background:linear-gradient(to top,var(--blue),rgba(77,171,255,.15))">
            <span class="bar-tip">${v}°C</span>
            <span class="bar-label">${(new Date().getHours()-7+i+24)%24}:00</span>
          </div>`).join('')}
      </div>
    </div>
  `;
}
function climateTile(icon, label, val, tag) {
  return `<div style="padding:14px;background:rgba(128,128,128,.05);border-radius:12px;text-align:center">
    <div style="font-size:22px">${icon}</div>
    <div style="font-size:11px;color:var(--muted);margin:4px 0">${label}</div>
    <div style="font-family:'Space Grotesk';font-size:18px;font-weight:700">${val}</div>
    <span class="tag ${tag}" style="margin-top:6px"><span class="dot-i"></span>${tag==='ok'?'норма':'внимание'}</span>
  </div>`;
}
function changeTemp(d) {
  state.temp = Math.round((state.temp + d)*2)/2;
  state.targetTemp = state.temp;
  addHistory('Климат', 'Изменение температуры', state.temp.toFixed(1)+'°C', 'info');
  save(); App.route();
}
function setMode(m) {
  state.mode = m;
  if (m==='eco') { state.lights && Object.keys(state.lights).forEach(k => { if (state.lights[k]>60) state.lights[k]=60; }); }
  notify('Режим', m.toUpperCase()); save(); App.route();
}

/* ============================================================
   СТРАНИЦА: БЕЗОПАСНОСТЬ
   ============================================================ */
function renderSecurity(root) {
  root.innerHTML = `
    <div class="page-head">
      <div><h1>Безопасность</h1><p>${SENSORS.length} датчиков · режим охраны: <b style="color:var(--accent)">${state.security}</b></p></div>
      <div class="actions">
        <button class="btn btn-ghost" onclick="toggleLeak()">${state.leakProtect?'🔓 Отключить защиту':'🔒 Включить защиту'}</button>
        <button class="btn ${state.security==='away'?'btn-danger':''}" onclick="toggleSecurity()">
          ${state.security==='away'?'Снять с охраны':'Поставить на охрану'}
        </button>
      </div>
    </div>

    <div class="grid g-3" style="margin-bottom:16px">
      ${SENSORS.map(s => {
        const st = state.sensors[s.id];
        const cls = st.alarm ? 'alarm' : (s.battery<70?'warn':'ok');
        const label = st.alarm ? 'Тревога' : (s.battery<70?'Заряд низкий':'Норма');
        return `<div class="card">
          <div class="device-top" style="margin-bottom:10px">
            <div class="device-icon" style="background:${st.alarm?'rgba(255,84,112,.12)':'rgba(128,128,128,.08)'}">${s.icon}</div>
            <span class="tag ${cls}"><span class="dot-i"></span>${label}</span>
          </div>
          <h4 style="font-size:14px;margin-bottom:2px">${s.name}</h4>
          <div style="font-size:11px;color:var(--muted);margin-bottom:10px">${s.room}</div>
          <div class="range-row">
            <label><span>Батарея</span><strong>${s.battery}%</strong></label>
            <input type="range" min="0" max="100" value="${s.battery}" disabled style="--val:${s.battery}%;opacity:.5">
          </div>
        </div>`;
      }).join('')}
    </div>

    <div class="card">
      <div class="panel-title"><h3>👀 Лента событий "пока вас не было"</h3><span class="sub">${state.events.length} событий</span></div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto">
        ${state.events.length ? state.events.map(e => `
          <div style="display:flex;gap:12px;align-items:center;padding:10px 12px;background:rgba(128,128,128,.05);border-radius:9px">
            <span style="font-family:'Space Grotesk';font-weight:700;color:var(--muted);min-width:48px">${e.time}</span>
            <span style="font-size:18px">${e.icon}</span>
            <span style="flex:1;font-size:13px">${e.text}</span>
            <span style="font-size:11px;color:var(--muted)">только что</span>
          </div>`).join('') : '<div style="text-align:center;padding:30px;color:var(--muted)">✨ Пока событий нет</div>'}
      </div>
    </div>
  `;
}
function toggleSecurity() {
  state.security = state.security==='away' ? 'off' : 'away';
  state.presence = state.security==='away' ? 'away' : 'home';
  addHistory('Охрана', state.security==='away'?'Включена':'Выключена', 'OK', 'info');
  notify('Охрана', state.security==='away'?'Дом под охраной':'Охрана снята');
  save(); App.route();
}
function toggleLeak() {
  state.leakProtect = !state.leakProtect;
  notify('Защита от протечек', state.leakProtect?'Включена':'Отключена');
  addHistory('Защита', state.leakProtect?'Вкл':'Выкл', 'OK', 'info');
  save(); App.route();
}

function renderScenes(root) {
  root.innerHTML = `
    <div class="page-head">
      <div><h1>Сценарии</h1><p>Одна кнопка — и весь дом настраивается под ситуацию</p></div>
    </div>
    <div class="grid g-3">
      ${Object.entries(SCENES).map(([k,s]) => `
        <button class="scene-card ${state.activeScene===k?'active':''}" onclick="activateScene('${k}')" style="flex-direction:column;align-items:flex-start;text-align:left;padding:22px">
          <div style="font-size:44px;margin-bottom:10px">${s.icon}</div>
          <h4 style="font-size:17px;margin-bottom:4px">${s.title}</h4>
          <p style="font-size:13px;color:var(--muted)">${s.desc}</p>
        </button>
      `).join('')}
    </div>
  `;
}
function activateScene(name) {
  const s = SCENES[name];
  if (!s) return;
  switch(name) {
    case 'morning':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      state.lights.kitchen = 100; state.lights.bathroom = 80;
      state.temp = 23; state.targetTemp = 23;
      break;
    case 'night':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      state.security = 'away';
      break;
    case 'movie':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      state.lights.living = 15;
      break;
    case 'away':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      APPLIANCES.forEach(a => state.devices[a.id] = (a.id==='fridge'||a.id==='router'));
      state.security = 'away';
      break;
    case 'vacation':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      state.lights.living = 30;
      break;
    case 'reading':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      state.lights.bedroom = 40;
      break;
    case 'eco':
      state.eco = true;
      state.energy.today = 2.8; state.water.today = 85;
      state.mode = 'eco';
      break;
    case 'focus':
      Object.keys(state.lights).forEach(k => state.lights[k]=0);
      state.lights.office = 100;
      break;
    case 'party':
      Object.keys(state.lights).forEach(k => state.lights[k]=100);
      break;
  }
  state.activeScene = name;
  addHistory('Сценарий', s.title, 'Активирован', 'success');
  addEvent('✨', `Сценарий «${s.title}»`);
  notify(s.icon+' '+s.title, s.desc);
  save(); App.route();
}

function renderAnalytics(root) {
  const metric = state.chartMetric, period = state.chartPeriod;
  const data = getChartData(metric, period);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>Аналитика</h1><p>Расход ресурсов и сравнение с прошлыми периодами</p></div>
      <div class="actions">
        <div class="tabs">
          <button class="${metric==='energy'?'active':''}" onclick="setChartMetric('energy')">⚡ Электричество</button>
          <button class="${metric==='water'?'active':''}" onclick="setChartMetric('water')">💧 Вода</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="panel-title">
        <h3>📊 Расход</h3>
        <div class="tabs">
          <button class="${period==='day'?'active':''}" onclick="setChartPeriod('day')">День</button>
          <button class="${period==='week'?'active':''}" onclick="setChartPeriod('week')">Неделя</button>
          <button class="${period==='month'?'active':''}" onclick="setChartPeriod('month')">Месяц</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-radius:12px;background:rgba(128,128,128,.05);margin-bottom:20px">
        <span style="font-size:12px;color:var(--muted);text-transform:uppercase;font-weight:700;letter-spacing:.05em">Итого за ${period==='day'?'день':period==='week'?'неделю':'месяц'}</span>
        <span style="font-family:'Space Grotesk';font-size:24px;font-weight:700;color:${metric==='water'?'var(--blue)':'var(--accent)'}">${data.total.toFixed(1)} ${metric==='water'?'л':'кВт·ч'}</span>
      </div>
      <div class="chart-area">
        ${data.values.map((v,i) => {
          const max = Math.max(...data.values);
          return `<div class="bar" style="height:${(v/max*100).toFixed(0)}%;${metric==='water'?'background:linear-gradient(to top,var(--blue),rgba(77,171,255,.12))':''}">
            <span class="bar-tip">${v} ${metric==='water'?'л':'кВт·ч'}</span>
            <span class="bar-label">${data.labels[i]}</span>
          </div>`;
        }).join('')}
      </div>

      <div style="padding:16px 20px;border-radius:14px;background:rgba(0,230,118,.06);border:1px dashed rgba(0,230,118,.35);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:20px">
        <div style="font-size:14px">Расход <b style="color:var(--accent)">на ${data.diff}% ниже</b> прошлого периода и на <b style="color:var(--accent)">${data.avg}%</b> ниже среднего по дому</div>
        <div style="font-family:'Space Grotesk';font-size:24px;font-weight:700;color:var(--accent)">📉 −${data.diff}%</div>
      </div>

      <div class="grid g-3" style="padding:20px;border-radius:14px;background:rgba(0,230,118,.04);border:1px dashed rgba(0,230,118,.25);text-align:center">
        <div><div style="font-size:12px;color:var(--muted)">Сэкономлено энергии</div><div style="font-family:'Space Grotesk';font-size:22px;font-weight:700;color:var(--accent)">${state.saved.energy} кВт·ч</div></div>
        <div><div style="font-size:12px;color:var(--muted)">Спасено деревьев</div><div style="font-family:'Space Grotesk';font-size:22px;font-weight:700;color:var(--accent)">${state.saved.trees} 🌳</div></div>
        <div><div style="font-size:12px;color:var(--muted)">Снижение CO₂</div><div style="font-family:'Space Grotesk';font-size:22px;font-weight:700;color:var(--accent)">${state.saved.co2} кг</div></div>
      </div>
    </div>
  `;
}
function getChartData(metric, period) {
  const base = {
    energy: { day:[0.8,1.2,0.6,1.6,1.0,1.8,1.4], week:[7.2,9.8,5.6,12.1,8.4,13.5,11.0], month:[32,42,26,48,36,52,44] },
    water:  { day:[12,18,22,16,26,32,24], week:[180,200,160,230,210,280,240], month:[820,940,760,980,900,1100,960] },
  };
  const labels = {
    day:['00:00','04:00','08:00','12:00','16:00','20:00','23:00'],
    week:['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],
    month:['Нед 1','Нед 2','Нед 3','Нед 4','Нед 5','Нед 6','Нед 7'],
  };
  const values = base[metric][period];
  return { values, labels: labels[period], total: values.reduce((a,b)=>a+b,0), diff: (Math.random()*8+3).toFixed(1), avg: (Math.random()*15+10).toFixed(0) };
}
function setChartMetric(m) { state.chartMetric = m; save(); App.route(); }
function setChartPeriod(p) { state.chartPeriod = p; save(); App.route(); }

function renderEnergy(root) {
  const activeList = APPLIANCES.filter(a => state.devices[a.id]);
  const totalNow = activeList.reduce((s,a)=>s+a.base,0);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>Энергопотребление</h1><p>Сейчас потребляется <b style="color:var(--accent)">${totalNow.toFixed(1)} кВт·ч</b></p></div>
      <div class="actions">
        <label class="switch" style="width:auto;display:flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid var(--border);border-radius:10px;height:42px">
          <input type="checkbox" ${state.eco?'checked':''} onchange="toggleEco(this.checked)">
          <span style="font-size:13px;font-weight:700">🌿 Эко-режим</span>
        </label>
      </div>
    </div>

    <div class="grid g-2">
      <div class="card">
        <div class="panel-title"><h3>🏆 Топ потребителей</h3><span class="sub">${activeList.length} активны</span></div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${APPLIANCES.map(a => {
            const v = state.devices[a.id] ? a.base : 0;
            const pct = (v/2.0*100).toFixed(0);
            return `<div>
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px">
                <span>${a.icon} ${a.name}</span>
                <b style="color:${v>0?'var(--accent)':'var(--muted)'}">${v.toFixed(1)} кВт·ч</b>
              </div>
              <div style="height:7px;background:rgba(128,128,128,.15);border-radius:100px;overflow:hidden">
                <div style="height:100%;width:${pct}%;background:${v>0?'var(--accent-grad)':'transparent'};border-radius:100px;transition:width .5s"></div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="panel-title"><h3>💰 Бюджет и прогноз</h3></div>
        <div style="text-align:center;padding:16px 0">
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px">Потрачено в этом месяце</div>
          <div style="font-family:'Space Grotesk';font-size:38px;font-weight:700;color:var(--accent);line-height:1">${state.budget.spent}<span style="font-size:18px;color:var(--muted)"> / ${state.budget.limit} ₽</span></div>
        </div>
        <div style="height:12px;background:rgba(128,128,128,.15);border-radius:100px;overflow:hidden;margin-bottom:14px">
          <div style="height:100%;width:${(state.budget.spent/state.budget.limit*100).toFixed(1)}%;background:var(--accent-grad);border-radius:100px"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12px;text-align:center">
          <div style="padding:10px;background:rgba(128,128,128,.05);border-radius:9px"><div style="color:var(--muted)">Осталось дней</div><div style="font-family:'Space Grotesk';font-size:18px;font-weight:700">${state.budget.daysLeft}</div></div>
          <div style="padding:10px;background:rgba(128,128,128,.05);border-radius:9px"><div style="color:var(--muted)">Прогноз</div><div style="font-family:'Space Grotesk';font-size:18px;font-weight:700;color:var(--accent)">1950 ₽</div></div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="panel-title"><h3>💡 Персональные советы</h3><span class="tag ok"><span class="dot-i"></span>3 совета</span></div>
      <div class="grid g-3" style="gap:10px">
        ${[
          ['🧊','Холодильник +15%','Проверьте уплотнитель дверцы — экономия ~120 ₽/мес'],
          ['💡','Забываете свет','Поставьте датчик движения в ванной — экономия ~80 ₽/мес'],
          ['🌙','Стирка в ночном тарифе','Перенесите на 23:00–7:00 — экономия 40% на стирке'],
        ].map(([i,t,d])=>`
          <div style="padding:14px;background:rgba(128,128,128,.05);border-radius:10px">
            <div style="font-size:20px;margin-bottom:6px">${i}</div>
            <b style="font-size:13px;display:block;margin-bottom:3px">${t}</b>
            <span style="font-size:12px;color:var(--muted)">${d}</span>
          </div>`).join('')}
      </div>
    </div>
  `;
}
function toggleEco(on) {
  state.eco = on;
  state.mode = on ? 'eco' : 'auto';
  notify('Эко-режим', on?'Включён — экономия 30%':'Выключен');
  addHistory('Эко', on?'Вкл':'Выкл', 'OK', 'info');
  save(); App.route();
}

function renderSchedules(root) {
  const allDays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  root.innerHTML = `
    <div class="page-head">
      <div><h1>Расписание</h1><p>${state.scheduled.length} правил автоматизации</p></div>
      <div class="actions">
        <button class="btn" onclick="openScheduleModal()">+ Добавить правило</button>
      </div>
    </div>

    <div class="grid" style="gap:10px">
      ${state.scheduled.map(s => `
        <div class="card" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
          <div style="font-family:'Space Grotesk';font-size:22px;font-weight:700;color:var(--accent);min-width:70px">${s.time}</div>
          <div style="flex:1;min-width:150px">
            <b style="font-size:14px">${s.title}</b>
            <div style="font-size:12px;color:var(--muted)">${s.desc}</div>
          </div>
          <div style="display:flex;gap:3px;flex-wrap:wrap">
            ${allDays.map(d => `<span style="font-size:11px;padding:3px 7px;border-radius:5px;${s.days.includes(d)?'background:rgba(0,230,118,.1);color:var(--accent);font-weight:700':'color:var(--muted)'}">${d}</span>`).join('')}
          </div>
          <label class="switch"><input type="checkbox" ${s.enabled?'checked':''} onchange="toggleSched('${s.id}',this.checked)"><span class="slider"></span></label>
          <button class="btn btn-ghost btn-sm" onclick="removeSched('${s.id}')">🗑️</button>
        </div>
      `).join('')}
    </div>
  `;
}
function toggleSched(id, on) {
  const s = state.scheduled.find(x=>x.id===id);
  if (s) { s.enabled = on; notify('Правило', s.title+(on?' включено':' выключено')); addHistory('Расписание', s.title, on?'Вкл':'Выкл', 'info'); save(); }
}
function removeSched(id) {
  state.scheduled = state.scheduled.filter(s=>s.id!==id);
  notify('Удалено', 'Правило удалено'); save(); App.route();
}
function openScheduleModal() {
  $('#modal-content').innerHTML = `
    <h3>⏰ Новое правило</h3>
    <p>Задайте время и действие</p>
    <div class="form-grid">
      <input type="time" id="ns-time" value="08:00">
      <input type="text" id="ns-title" placeholder="Что сделать? (включить свет)">
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">Отмена</button>
      <button class="btn" onclick="saveSched()">Добавить</button>
    </div>`;
  $('#modal-overlay').classList.add('show');
  setTimeout(()=>$('#ns-title')?.focus(),100);
}
function saveSched() {
  const time = $('#ns-time').value, title = $('#ns-title').value.trim();
  if (!title) { notify('Ошибка','Введите название'); return; }
  state.scheduled.push({ id:'s'+Date.now(), time, title, desc:'Пользовательское', days:['Пн','Вт','Ср','Чт','Пт','Сб','Вс'], enabled:true });
  App.closeModal();
  notify('Правило добавлено', title+' в '+time);
  addHistory('Расписание', title, 'Добавлено', 'success');
  save(); App.route();
}

function renderHistoryPage() {
  const root = $('#page-history');
  if (!root) return;
  root.innerHTML = `
    <div class="page-head">
      <div><h1>История событий</h1><p>Журнал действий и изменений состояния</p></div>
      <div class="actions"><button class="btn btn-ghost" onclick="clearHistory()">Очистить</button></div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Время</th><th>Устройство</th><th>Событие</th><th>Результат</th></tr></thead>
          <tbody>
            ${state.history.length ? state.history.slice(0,30).map(h=>`
              <tr><td>${h.time}</td><td>${h.device}</td><td>${h.event}</td><td><span class="tag ${h.type}"><span class="dot-i"></span>${h.result}</span></td></tr>
            `).join('') : '<tr><td colspan="4" style="text-align:center;padding:30px;color:var(--muted)">Журнал пуст</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function clearHistory() { state.history = []; save(); App.route(); }

function renderSettings(root) {
  root.innerHTML = `
    <div class="page-head"><div><h1>Настройки</h1><p>Параметры системы и профиль</p></div></div>

    <div class="grid g-2">
      <div class="card">
        <div class="panel-title"><h3>👤 Профиль</h3></div>
        <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">
          <div style="width:60px;height:60px;border-radius:50%;background:var(--accent-grad);display:grid;place-items:center;font-size:24px;font-weight:800;color:#04120a">A</div>
          <div><b style="font-size:16px">Алексей Иванов</b><div style="font-size:12px;color:var(--muted)">Администратор · admin@ecotrack.ru</div></div>
        </div>
        <div class="form-grid">
          <input type="text" placeholder="Имя" value="Алексей">
          <input type="email" placeholder="Email" value="admin@ecotrack.ru">
        </div>
      </div>

      <div class="card">
        <div class="panel-title"><h3>🎨 Внешний вид</h3></div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px;background:rgba(128,128,128,.05);border-radius:10px;margin-bottom:10px">
          <div><b style="font-size:14px">Тёмная тема</b><div style="font-size:12px;color:var(--muted)">Сейчас: ${state.theme}</div></div>
          <label class="switch"><input type="checkbox" ${state.theme==='light'?'checked':''} onchange="App.toggleTheme()"><span class="slider"></span></label>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px;background:rgba(128,128,128,.05);border-radius:10px">
          <div><b style="font-size:14px">Уведомления</b><div style="font-size:12px;color:var(--muted)">Push о тревогах</div></div>
          <label class="switch"><input type="checkbox" checked><span class="slider"></span></label>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="panel-title"><h3>🛡️ Безопасность</h3></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div style="padding:14px;background:rgba(128,128,128,.05);border-radius:10px">
          <b style="font-size:13px">🔐 Двухфакторная аутентификация</b>
          <div style="font-size:12px;color:var(--muted);margin:3px 0 8px">Дополнительная защита входа</div>
          <span class="tag ok"><span class="dot-i"></span>Включена</span>
        </div>
        <div style="padding:14px;background:rgba(128,128,128,.05);border-radius:10px">
          <b style="font-size:13px">🔒 Шифрование HTTPS/TLS</b>
          <div style="font-size:12px;color:var(--muted);margin:3px 0 8px">Все соединения защищены</div>
          <span class="tag ok"><span class="dot-i"></span>Активно</span>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="panel-title"><h3>📞 Связаться с нами</h3></div>
      <form class="form-grid" onsubmit="submitContact(event)">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <input type="text" id="cf-name" placeholder="Ваше имя" required>
          <input type="tel" id="cf-phone" placeholder="Телефон" required>
        </div>
        <input type="email" id="cf-email" placeholder="Email" required>
        <textarea id="cf-msg" placeholder="Сообщение" required minlength="10"></textarea>
        <div class="form-error" id="cf-err"></div>
        <button type="submit" class="btn">Отправить заявку</button>
      </form>
    </div>
  `;
}
function submitContact(e) {
  e.preventDefault();
  const name = $('#cf-name').value.trim(), phone = $('#cf-phone').value.trim(),
        email = $('#cf-email').value.trim(), msg = $('#cf-msg').value.trim();
  const err = $('#cf-err');
  if (name.length < 2) { err.textContent='⚠ Имя минимум 2 символа'; return; }
  if (!/^[\+\d\s\(\)\-]{10,}$/.test(phone)) { err.textContent='⚠ Телефон минимум 10 цифр'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent='⚠ Некорректный email'; return; }
  if (msg.length < 10) { err.textContent='⚠ Сообщение минимум 10 символов'; return; }
  err.textContent='';
  notify('Заявка отправлена ✓', 'Менеджер свяжется с вами');
  addHistory('Форма', 'Отправка заявки', 'Успешно', 'success');
  e.target.reset();
}

document.addEventListener('DOMContentLoaded', () => App.init());
