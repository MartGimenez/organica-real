const whoName = document.getElementById('whoName');
const logoutBtn = document.getElementById('logoutBtn');
const tabOpen = document.getElementById('tabOpen');
const tabMine = document.getElementById('tabMine');
const openView = document.getElementById('openView');
const mineView = document.getElementById('mineView');
const eventsList = document.getElementById('eventsList');
const mineList = document.getElementById('mineList');
const confirmBtn = document.getElementById('confirmBtn');
const msg = document.getElementById('msg');
const adminLinkWrap = document.getElementById('adminLinkWrap');
const adminLink = document.getElementById('adminLink');

let currentUser = null;
let events = [];
const selected = new Set();

function money(n) {
  return '$ ' + Number(n).toLocaleString('es-AR');
}

function showMsg(text, kind) {
  msg.innerHTML = text ? `<div class="${kind}">${text}</div>` : '';
}

function cuposBadge(ev) {
  if (ev.cuposDisponibles <= 0) return '<span class="badge full">Completo</span>';
  if (ev.cuposDisponibles <= 3) return `<span class="badge low">${ev.cuposDisponibles} cupos</span>`;
  return `<span class="badge ok">${ev.cuposDisponibles} cupos</span>`;
}

function renderEvents() {
  if (events.length === 0) {
    eventsList.innerHTML = '<div class="card empty">No hay canchas abiertas publicadas por ahora.</div>';
    confirmBtn.disabled = true;
    return;
  }

  eventsList.innerHTML = events
    .map((ev) => {
      const disabled = ev.yoAnotado || ev.cuposDisponibles <= 0 || !ev.isOpen;
      const checked = selected.has(ev.id) ? 'checked' : '';
      const courts = ev.courts ? ` (${ev.courts})` : '';
      const category = ev.category ? ` ${ev.category}` : '';
      return `
        <label class="card event-card" for="ev-${ev.id}">
          <input type="checkbox" id="ev-${ev.id}" data-id="${ev.id}" ${checked} ${disabled ? 'disabled' : ''} />
          <div class="details">
            <div class="event-title">${ev.dayLabel} - ${ev.title}${category}${courts}</div>
            <div class="event-meta">Horario: ${ev.timeRange} hs &bull; Valor: ${money(ev.price)}</div>
            <div style="margin-top:6px;">
              ${cuposBadge(ev)}
              ${ev.yoAnotado ? '<span class="badge mine">Ya estás anotado</span>' : ''}
              ${!ev.isOpen ? '<span class="badge full">Cerrada</span>' : ''}
            </div>
            ${ev.notes ? `<div class="event-meta" style="margin-top:6px;">${ev.notes}</div>` : ''}
          </div>
        </label>
      `;
    })
    .join('');

  eventsList.querySelectorAll('input[type="checkbox"]').forEach((box) => {
    box.addEventListener('change', () => {
      const id = Number(box.dataset.id);
      if (box.checked) selected.add(id);
      else selected.delete(id);
      confirmBtn.disabled = selected.size === 0;
    });
  });
}

async function loadEvents() {
  const res = await fetch('/api/events');
  const data = await res.json();
  events = data.events || [];
  renderEvents();
}

async function loadMine() {
  const res = await fetch('/api/signups/mine');
  const data = await res.json();
  const rows = data.signups || [];
  if (rows.length === 0) {
    mineList.innerHTML = '<div class="card empty">Todavía no te anotaste a ninguna cancha abierta.</div>';
    return;
  }
  mineList.innerHTML = rows
    .map(
      (s) => `
      <div class="card">
        <div class="event-title">${s.dayLabel} - ${s.title}</div>
        <div class="event-meta">Horario: ${s.timeRange} hs</div>
        <button class="danger small" style="margin-top:10px;" data-cancel="${s.id}">Cancelar inscripción</button>
      </div>
    `
    )
    .join('');

  mineList.querySelectorAll('[data-cancel]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const res = await fetch(`/api/signups/${btn.dataset.cancel}`, { method: 'DELETE' });
      if (res.ok) {
        await loadMine();
        await loadEvents();
      } else {
        btn.disabled = false;
      }
    });
  });
}

confirmBtn.addEventListener('click', async () => {
  if (selected.size === 0) return;
  confirmBtn.disabled = true;
  showMsg('', '');
  const res = await fetch('/api/signups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventIds: Array.from(selected) }),
  });
  const data = await res.json();
  const results = data.results || {};
  const errors = Object.values(results).filter((r) => !r.ok);
  selected.clear();
  await loadEvents();
  if (errors.length === 0) {
    showMsg('¡Listo! Quedaste anotado.', 'success');
  } else if (errors.length < Object.keys(results).length) {
    showMsg('Te anotaste a algunas canchas, pero otras no se pudieron confirmar (revisá los cupos).', 'success');
  } else {
    showMsg(errors[0].error || 'No se pudo completar la inscripción.', 'error');
  }
});

tabOpen.addEventListener('click', () => {
  tabOpen.classList.add('active');
  tabMine.classList.remove('active');
  openView.style.display = 'block';
  mineView.style.display = 'none';
});

tabMine.addEventListener('click', async () => {
  tabMine.classList.add('active');
  tabOpen.classList.remove('active');
  openView.style.display = 'none';
  mineView.style.display = 'block';
  await loadMine();
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/index.html';
});

adminLink.addEventListener('click', () => {
  window.location.href = '/admin.html';
});

(async () => {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  if (!data.user) {
    window.location.href = '/index.html';
    return;
  }
  currentUser = data.user;
  whoName.textContent = `${currentUser.name} (@${currentUser.username})`;
  if (currentUser.isAdmin) adminLinkWrap.style.display = 'block';
  await loadEvents();
})();
