const whoName = document.getElementById('whoName');
const logoutBtn = document.getElementById('logoutBtn');
const msg = document.getElementById('msg');
const adminLinkWrap = document.getElementById('adminLinkWrap');
const adminLink = document.getElementById('adminLink');

const views = {
  open: document.getElementById('view-open'),
  classes: document.getElementById('view-classes'),
  reserve: document.getElementById('view-reserve'),
  mine: document.getElementById('view-mine'),
  membership: document.getElementById('view-membership'),
  profile: document.getElementById('view-profile'),
};

let currentUser = null;
let currentProfile = null;
const selectedOpen = new Set();
const selectedClasses = new Set();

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

// ---------- Tabs ----------
document.querySelectorAll('.tabs button[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

async function switchTab(name) {
  document.querySelectorAll('.tabs button[data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === name);
  });
  Object.entries(views).forEach(([key, el]) => {
    el.style.display = key === name ? 'block' : 'none';
  });
  showMsg('', '');
  if (name === 'open') await loadEvents('cancha_abierta');
  if (name === 'classes') await loadEvents('clase');
  if (name === 'reserve') await loadReserveView();
  if (name === 'mine') await loadMine();
  if (name === 'membership') await loadMembership();
  if (name === 'profile') loadProfileForm();
}

// ---------- Canchas abiertas & Clases (shared events pattern) ----------
async function loadEvents(type) {
  const res = await fetch(`/api/events?type=${type}`);
  const data = await res.json();
  const events = data.events || [];
  const isClass = type === 'clase';
  const listEl = isClass ? document.getElementById('classesList') : document.getElementById('eventsList');
  const confirmBtn = isClass ? document.getElementById('confirmClassBtn') : document.getElementById('confirmBtn');
  const selected = isClass ? selectedClasses : selectedOpen;
  selected.clear();
  confirmBtn.disabled = true;

  if (events.length === 0) {
    listEl.innerHTML = `<div class="card empty">${isClass ? 'No hay clases publicadas por ahora.' : 'No hay canchas abiertas publicadas por ahora.'}</div>`;
    return;
  }

  listEl.innerHTML = events
    .map((ev) => {
      const disabled = ev.yoAnotado || ev.cuposDisponibles <= 0 || !ev.isOpen;
      const courts = ev.courts ? ` (${ev.courts})` : '';
      const category = ev.category ? ` ${ev.category}` : '';
      const instructor = ev.instructor ? `<div class="event-meta">Profe: ${ev.instructor}</div>` : '';
      return `
        <label class="card event-card" for="ev-${ev.id}">
          <input type="checkbox" id="ev-${ev.id}" data-id="${ev.id}" ${disabled ? 'disabled' : ''} />
          <div class="details">
            <div class="event-title">${ev.dayLabel} - ${ev.title}${category}${courts}</div>
            <div class="event-meta">Horario: ${ev.timeRange} hs &bull; Valor: ${money(ev.price)}</div>
            ${instructor}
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

  listEl.querySelectorAll('input[type="checkbox"]').forEach((box) => {
    box.addEventListener('change', () => {
      const id = Number(box.dataset.id);
      if (box.checked) selected.add(id);
      else selected.delete(id);
      confirmBtn.disabled = selected.size === 0;
    });
  });
}

async function confirmSignups(type) {
  const isClass = type === 'clase';
  const selected = isClass ? selectedClasses : selectedOpen;
  if (selected.size === 0) return;
  const res = await fetch('/api/signups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventIds: Array.from(selected) }),
  });
  const data = await res.json();
  const results = data.results || {};
  const errors = Object.values(results).filter((r) => !r.ok);
  await loadEvents(type);
  if (errors.length === 0) {
    showMsg('¡Listo! Quedaste anotado.', 'success');
  } else if (errors.length < Object.keys(results).length) {
    showMsg('Te anotaste a algunas, pero otras no se pudieron confirmar (revisá los cupos).', 'success');
  } else {
    showMsg(errors[0].error || 'No se pudo completar la inscripción.', 'error');
  }
}

document.getElementById('confirmBtn').addEventListener('click', () => confirmSignups('cancha_abierta'));
document.getElementById('confirmClassBtn').addEventListener('click', () => confirmSignups('clase'));

// ---------- Reservar cancha ----------
const reserveCourt = document.getElementById('reserveCourt');
const reserveDate = document.getElementById('reserveDate');
const slotsList = document.getElementById('slotsList');

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

async function loadReserveView() {
  if (!reserveDate.value) reserveDate.value = todayStr();
  reserveDate.min = todayStr();
  if (!reserveCourt.dataset.loaded) {
    const res = await fetch('/api/courts');
    const data = await res.json();
    const courts = data.courts || [];
    reserveCourt.innerHTML = courts.map((c) => `<option value="${c.id}">${c.name}${c.category ? ' — ' + c.category : ''}</option>`).join('');
    reserveCourt.dataset.loaded = '1';
    if (courts.length === 0) {
      slotsList.innerHTML = '<div class="card empty">Todavía no hay canchas cargadas.</div>';
      return;
    }
  }
  await loadSlots();
}

async function loadSlots() {
  if (!reserveCourt.value || !reserveDate.value) return;
  const res = await fetch(`/api/reservations/slots?courtId=${reserveCourt.value}&date=${reserveDate.value}`);
  if (!res.ok) {
    slotsList.innerHTML = '<div class="card empty">No se pudieron cargar los horarios.</div>';
    return;
  }
  const data = await res.json();
  slotsList.innerHTML = data.slots
    .map((slot) => {
      const label = `${slot.startTime} a ${slot.endTime}`;
      if (slot.mine) {
        return `<div class="card"><div class="signup-row"><div class="event-title">${label}</div><span class="badge mine">Tu reserva</span></div></div>`;
      }
      if (!slot.available) {
        return `<div class="card"><div class="signup-row"><div class="event-title" style="color:var(--muted);">${label}</div><span class="badge full">Ocupado</span></div></div>`;
      }
      return `
        <div class="card">
          <div class="signup-row">
            <div class="event-title">${label}</div>
            <button class="small" data-book="${slot.startTime}" style="width:auto;">Reservar</button>
          </div>
        </div>
      `;
    })
    .join('');

  slotsList.querySelectorAll('[data-book]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const res2 = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courtId: reserveCourt.value, date: reserveDate.value, startTime: btn.dataset.book }),
      });
      const data2 = await res2.json();
      if (!res2.ok) {
        showMsg(data2.error || 'No se pudo reservar.', 'error');
        btn.disabled = false;
        return;
      }
      showMsg('Reserva confirmada.', 'success');
      await loadSlots();
    });
  });
}

reserveCourt.addEventListener('change', loadSlots);
reserveDate.addEventListener('change', loadSlots);

// ---------- Mis actividades ----------
async function loadMine() {
  const mineList = document.getElementById('mineList');
  const res = await fetch('/api/signups/mine');
  const data = await res.json();
  const rows = data.signups || [];
  mineList.innerHTML = rows.length
    ? rows
        .map(
          (s) => `
      <div class="card">
        <div class="event-title">${s.dayLabel} - ${s.title}</div>
        <div class="event-meta">Horario: ${s.timeRange} hs</div>
        <button class="danger small" style="margin-top:10px;" data-cancel="${s.id}">Cancelar inscripción</button>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no te anotaste a ninguna cancha abierta ni clase.</div>';

  mineList.querySelectorAll('[data-cancel]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const r = await fetch(`/api/signups/${btn.dataset.cancel}`, { method: 'DELETE' });
      if (r.ok) await loadMine();
      else btn.disabled = false;
    });
  });

  const mineRes = document.getElementById('mineReservationsList');
  const rres = await fetch('/api/reservations/mine');
  const rdata = await rres.json();
  const reservations = rdata.reservations || [];
  mineRes.innerHTML = reservations.length
    ? reservations
        .map(
          (r) => `
      <div class="card">
        <div class="event-title">${r.courtName} — ${r.date}</div>
        <div class="event-meta">Horario: ${r.startTime} a ${r.endTime}</div>
        <button class="danger small" style="margin-top:10px;" data-cancel-res="${r.id}">Cancelar reserva</button>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">No tenés reservas de cancha.</div>';

  mineRes.querySelectorAll('[data-cancel-res]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const r = await fetch(`/api/reservations/${btn.dataset.cancelRes}`, { method: 'DELETE' });
      if (r.ok) await loadMine();
      else btn.disabled = false;
    });
  });
}

// ---------- Membresía ----------
async function loadMembership() {
  const card = document.getElementById('currentMembershipCard');
  const meRes = await fetch('/api/auth/me');
  const meData = await meRes.json();
  currentProfile = meData.profile;
  const statusLabel = {
    activa: '<span class="badge ok">Activa</span>',
    vencida: '<span class="badge full">Vencida</span>',
    sin_membresia: '<span class="badge low">Sin membresía</span>',
  }[currentProfile.membershipStatus];
  card.innerHTML = `
    <div class="event-title">Mi membresía</div>
    <div class="event-meta">
      ${currentProfile.membershipPlanName ? `Plan ${currentProfile.membershipPlanName}` : 'Sin plan activo'}
      ${currentProfile.membershipExpiresAt ? ` &bull; vence ${currentProfile.membershipExpiresAt}` : ''}
    </div>
    <div style="margin-top:6px;">${statusLabel}</div>
  `;

  const plansRes = await fetch('/api/plans');
  const plansData = await plansRes.json();
  const plansList = document.getElementById('plansList');
  const plans = plansData.plans || [];
  plansList.innerHTML = plans.length
    ? plans
        .map(
          (p) => `
      <div class="card">
        <div class="event-title">${p.name}</div>
        <div class="event-meta">${money(p.price)} &bull; ${p.durationDays} días</div>
        ${p.description ? `<div class="event-meta">${p.description}</div>` : ''}
        <button class="secondary small" style="margin-top:10px;" data-subscribe="${p.id}">Activar plan</button>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no hay planes de membresía publicados.</div>';

  plansList.querySelectorAll('[data-subscribe]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const res = await fetch(`/api/plans/${btn.dataset.subscribe}/subscribe`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        showMsg(data.error || 'No se pudo activar el plan.', 'error');
        btn.disabled = false;
        return;
      }
      showMsg(`Listo, activaste el plan ${data.membershipPlanName}. ${data.note}`, 'success');
      await loadMembership();
    });
  });
}

document.getElementById('redeemCouponBtn').addEventListener('click', async () => {
  const code = document.getElementById('couponCode').value.trim();
  if (!code) return;
  const res = await fetch('/api/coupons/redeem', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await res.json();
  if (!res.ok) {
    showMsg(data.error || 'No se pudo canjear el cupón.', 'error');
    return;
  }
  document.getElementById('couponCode').value = '';
  showMsg(`Cupón ${data.coupon.code} canjeado: ${data.coupon.discountValue}${data.coupon.discountType === 'percent' ? '%' : '$'} de descuento. ${data.note}`, 'success');
});

// ---------- Mi perfil ----------
function loadProfileForm() {
  if (!currentProfile) return;
  document.getElementById('profilePhone').value = currentProfile.phone || '';
  document.getElementById('profileDni').value = currentProfile.dni || '';
  document.getElementById('profileBirth').value = currentProfile.birthDate || '';
  document.getElementById('profileMedical').value = currentProfile.medicalExpiry || '';
}

document.getElementById('saveProfileBtn').addEventListener('click', async () => {
  const body = {
    phone: document.getElementById('profilePhone').value.trim(),
    dni: document.getElementById('profileDni').value.trim(),
    birthDate: document.getElementById('profileBirth').value,
    medicalExpiry: document.getElementById('profileMedical').value,
  };
  const res = await fetch('/api/auth/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    showMsg(data.error || 'No se pudo guardar.', 'error');
    return;
  }
  currentProfile = data.profile;
  showMsg('Perfil actualizado.', 'success');
});

// ---------- Bootstrap ----------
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
  currentProfile = data.profile;
  whoName.textContent = `${currentUser.name} (@${currentUser.username})`;
  if (currentUser.isAdmin) adminLinkWrap.style.display = 'block';
  await switchTab('open');
})();
