const msg = document.getElementById('msg');
const createForm = document.getElementById('createForm');
const eventsList = document.getElementById('eventsList');
const backLink = document.getElementById('backLink');

function money(n) {
  return '$ ' + Number(n).toLocaleString('es-AR');
}

function showMsg(text, kind) {
  msg.innerHTML = text ? `<div class="${kind}">${text}</div>` : '';
}

backLink.addEventListener('click', () => {
  window.location.href = '/app.html';
});

async function loadEvents() {
  const res = await fetch('/api/events');
  const data = await res.json();
  const events = data.events || [];

  if (events.length === 0) {
    eventsList.innerHTML = '<div class="card empty">Todavía no creaste ninguna cancha abierta.</div>';
    return;
  }

  eventsList.innerHTML = events
    .map(
      (ev) => `
      <div class="card">
        <div class="event-title">${ev.dayLabel} - ${ev.title}</div>
        <div class="event-meta">
          Horario: ${ev.timeRange} hs &bull; Valor: ${money(ev.price)} &bull;
          Anotados: ${ev.inscritos}/${ev.cuposTotal}
        </div>
        <div class="event-meta" style="margin-top:4px;">${ev.isOpen ? 'Abierta' : 'Cerrada'}</div>
        <ul class="signup-list" id="signups-${ev.id}"></ul>
        <div class="row" style="margin-top:12px;">
          <button class="secondary small" data-toggle="${ev.id}" data-open="${ev.isOpen ? 1 : 0}">
            ${ev.isOpen ? 'Cerrar inscripción' : 'Reabrir inscripción'}
          </button>
          <button class="danger small" data-delete="${ev.id}">Eliminar</button>
        </div>
      </div>
    `
    )
    .join('');

  for (const ev of events) {
    const ul = document.getElementById(`signups-${ev.id}`);
    const res = await fetch(`/api/events/${ev.id}/signups`);
    if (!res.ok) continue;
    const data = await res.json();
    const rows = data.signups || [];
    ul.innerHTML = rows.length
      ? rows.map((s) => `<li>${s.name} (@${s.username})</li>`).join('')
      : '<li>Nadie anotado todavía.</li>';
  }

  eventsList.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const isOpen = btn.dataset.open === '1';
      await fetch(`/api/events/${btn.dataset.toggle}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOpen: !isOpen }),
      });
      await loadEvents();
    });
  });

  eventsList.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta cancha abierta y todas sus inscripciones?')) return;
      await fetch(`/api/events/${btn.dataset.delete}`, { method: 'DELETE' });
      await loadEvents();
    });
  });
}

createForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showMsg('', '');
  const body = {
    dayLabel: document.getElementById('dayLabel').value,
    title: document.getElementById('title').value,
    courts: document.getElementById('courts').value,
    category: document.getElementById('category').value,
    timeRange: document.getElementById('timeRange').value,
    cuposTotal: document.getElementById('cuposTotal').value,
    price: document.getElementById('price').value,
    notes: document.getElementById('notes').value,
  };
  const res = await fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    showMsg(data.error || 'No se pudo crear.', 'error');
    return;
  }
  createForm.reset();
  showMsg('Cancha abierta creada.', 'success');
  await loadEvents();
});

(async () => {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  if (!data.user || !data.user.isAdmin) {
    window.location.href = '/app.html';
    return;
  }
  await loadEvents();
})();
