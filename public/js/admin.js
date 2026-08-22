const msg = document.getElementById('msg');
const backLink = document.getElementById('backLink');

function money(n) {
  return '$ ' + Number(n).toLocaleString('es-AR');
}

function showMsg(text, kind) {
  msg.innerHTML = text ? `<div class="${kind}">${text}</div>` : '';
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

backLink.addEventListener('click', () => {
  window.location.href = '/app.html';
});

// ---------- Section tabs ----------
const sections = {
  sessions: document.getElementById('section-sessions'),
  courts: document.getElementById('section-courts'),
  members: document.getElementById('section-members'),
  plans: document.getElementById('section-plans'),
  coupons: document.getElementById('section-coupons'),
  bar: document.getElementById('section-bar'),
};

document.querySelectorAll('.tabs button[data-section]').forEach((btn) => {
  btn.addEventListener('click', () => switchSection(btn.dataset.section));
});

async function switchSection(name) {
  document.querySelectorAll('.tabs button[data-section]').forEach((b) => {
    b.classList.toggle('active', b.dataset.section === name);
  });
  Object.entries(sections).forEach(([key, el]) => {
    el.style.display = key === name ? 'block' : 'none';
  });
  showMsg('', '');
  if (name === 'sessions') await loadSessions();
  if (name === 'courts') {
    await loadCourts();
    await loadReservationsDay();
  }
  if (name === 'members') await loadMembers();
  if (name === 'plans') await loadPlansAdmin();
  if (name === 'coupons') await loadCoupons();
  if (name === 'bar') {
    await loadProducts();
    await loadSales();
  }
}

// ================= SESIONES =================
const sessType = document.getElementById('sessType');
const instructorField = document.getElementById('instructorField');
sessType.addEventListener('change', () => {
  instructorField.style.display = sessType.value === 'clase' ? 'block' : 'none';
});

async function loadSessions() {
  const res = await fetch('/api/events');
  const data = await res.json();
  const events = data.events || [];
  const list = document.getElementById('sessionsList');

  if (events.length === 0) {
    list.innerHTML = '<div class="card empty">Todavía no creaste ninguna sesión.</div>';
    return;
  }

  list.innerHTML = events
    .map(
      (ev) => `
      <div class="card">
        <div class="event-title">
          ${ev.dayLabel} - ${ev.title}
          <span class="badge ${ev.type === 'clase' ? 'mine' : 'ok'}">${ev.type === 'clase' ? 'Clase' : 'Cancha abierta'}</span>
        </div>
        <div class="event-meta">
          Horario: ${ev.timeRange} hs &bull; Valor: ${money(ev.price)} &bull;
          Anotados: ${ev.inscritos}/${ev.cuposTotal}
          ${ev.instructor ? ` &bull; Profe: ${ev.instructor}` : ''}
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
    const r = await fetch(`/api/events/${ev.id}/signups`);
    if (!r.ok) continue;
    const d = await r.json();
    const rows = d.signups || [];
    ul.innerHTML = rows.length
      ? rows.map((s) => `<li>${s.name} (@${s.username})</li>`).join('')
      : '<li>Nadie anotado todavía.</li>';
  }

  list.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const isOpen = btn.dataset.open === '1';
      await fetch(`/api/events/${btn.dataset.toggle}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOpen: !isOpen }),
      });
      await loadSessions();
    });
  });

  list.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta sesión y todas sus inscripciones?')) return;
      await fetch(`/api/events/${btn.dataset.delete}`, { method: 'DELETE' });
      await loadSessions();
    });
  });
}

document.getElementById('createForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showMsg('', '');
  const body = {
    type: sessType.value,
    dayLabel: document.getElementById('dayLabel').value,
    title: document.getElementById('title').value,
    courts: document.getElementById('courts').value,
    instructor: document.getElementById('instructor').value,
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
  e.target.reset();
  instructorField.style.display = 'none';
  showMsg('Sesión creada.', 'success');
  await loadSessions();
});

// ================= CANCHAS =================
async function loadCourts() {
  const res = await fetch('/api/courts');
  const data = await res.json();
  const courts = data.courts || [];
  const list = document.getElementById('courtsList');
  list.innerHTML = courts.length
    ? courts
        .map(
          (c) => `
      <div class="card">
        <div class="signup-row">
          <div>
            <div class="event-title">${c.name}</div>
            <div class="event-meta">${c.category || ''}</div>
          </div>
          <div class="row" style="width:auto;">
            <button class="secondary small" data-toggle-court="${c.id}" data-active="${c.active ? 1 : 0}">
              ${c.active ? 'Desactivar' : 'Activar'}
            </button>
            <button class="danger small" data-delete-court="${c.id}">Eliminar</button>
          </div>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no cargaste canchas.</div>';

  list.querySelectorAll('[data-toggle-court]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const active = btn.dataset.active === '1';
      await fetch(`/api/courts/${btn.dataset.toggleCourt}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !active }),
      });
      await loadCourts();
    });
  });
  list.querySelectorAll('[data-delete-court]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta cancha y sus reservas?')) return;
      await fetch(`/api/courts/${btn.dataset.deleteCourt}`, { method: 'DELETE' });
      await loadCourts();
    });
  });
}

document.getElementById('courtForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    name: document.getElementById('courtName').value,
    category: document.getElementById('courtCategory').value,
  };
  const res = await fetch('/api/courts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json();
    showMsg(data.error || 'No se pudo crear la cancha.', 'error');
    return;
  }
  e.target.reset();
  await loadCourts();
});

const reservationsDate = document.getElementById('reservationsDate');
reservationsDate.addEventListener('change', loadReservationsDay);

async function loadReservationsDay() {
  if (!reservationsDate.value) reservationsDate.value = todayStr();
  const res = await fetch(`/api/reservations?date=${reservationsDate.value}`);
  const list = document.getElementById('reservationsList');
  if (!res.ok) {
    list.innerHTML = '<div class="card empty">No se pudieron cargar las reservas.</div>';
    return;
  }
  const data = await res.json();
  const rows = data.reservations || [];
  list.innerHTML = rows.length
    ? rows
        .map(
          (r) => `
      <div class="card">
        <div class="signup-row">
          <div>
            <div class="event-title">${r.courtName} — ${r.startTime} a ${r.endTime}</div>
            <div class="event-meta">${r.memberName} (@${r.username})</div>
          </div>
          <button class="danger small" data-cancel-reservation="${r.id}">Cancelar</button>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">No hay reservas para ese día.</div>';

  list.querySelectorAll('[data-cancel-reservation]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await fetch(`/api/reservations/${btn.dataset.cancelReservation}`, { method: 'DELETE' });
      await loadReservationsDay();
    });
  });
}

// ================= SOCIOS =================
async function loadMembers() {
  const res = await fetch('/api/members');
  const data = await res.json();
  const members = data.members || [];
  const list = document.getElementById('membersList');

  const medicalBadge = {
    vigente: '<span class="badge ok">Ficha OK</span>',
    por_vencer: '<span class="badge low">Ficha por vencer</span>',
    vencida: '<span class="badge full">Ficha vencida</span>',
    sin_ficha: '',
  };
  const membershipBadge = {
    activa: '<span class="badge ok">Socio activo</span>',
    vencida: '<span class="badge full">Membresía vencida</span>',
    sin_membresia: '<span class="badge low">Sin membresía</span>',
  };

  list.innerHTML = members
    .map(
      (m) => `
    <div class="card">
      <div class="event-title">${m.name} (@${m.username})${m.isAdmin ? ' <span class="badge mine">Admin</span>' : ''}</div>
      <div style="margin:6px 0;">${membershipBadge[m.membershipStatus] || ''} ${medicalBadge[m.medicalStatus] || ''}</div>
      <div class="row">
        <div class="field">
          <label>Teléfono</label>
          <input data-field="phone" data-member="${m.id}" value="${m.phone || ''}" />
        </div>
        <div class="field">
          <label>DNI</label>
          <input data-field="dni" data-member="${m.id}" value="${m.dni || ''}" />
        </div>
      </div>
      <div class="row">
        <div class="field">
          <label>Vto. ficha médica</label>
          <input type="date" data-field="medicalExpiry" data-member="${m.id}" value="${m.medicalExpiry || ''}" />
        </div>
        <div class="field">
          <label>Vto. membresía</label>
          <input type="date" data-field="membershipExpiresAt" data-member="${m.id}" value="${m.membershipExpiresAt || ''}" />
        </div>
      </div>
      <div class="field">
        <label>Notas internas</label>
        <textarea rows="2" data-field="notes" data-member="${m.id}">${m.notes || ''}</textarea>
      </div>
      <button class="secondary small" data-save-member="${m.id}">Guardar</button>
    </div>
  `
    )
    .join('');

  list.querySelectorAll('[data-save-member]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.saveMember;
      const fields = list.querySelectorAll(`[data-member="${id}"]`);
      const body = {};
      fields.forEach((f) => {
        body[f.dataset.field] = f.value;
      });
      btn.disabled = true;
      const res2 = await fetch(`/api/members/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      btn.disabled = false;
      if (!res2.ok) {
        const d = await res2.json();
        showMsg(d.error || 'No se pudo guardar.', 'error');
        return;
      }
      showMsg('Socio actualizado.', 'success');
      await loadMembers();
    });
  });
}

// ================= MEMBRESÍAS =================
async function loadPlansAdmin() {
  const res = await fetch('/api/plans');
  const data = await res.json();
  const plans = data.plans || [];
  const list = document.getElementById('plansAdminList');
  list.innerHTML = plans.length
    ? plans
        .map(
          (p) => `
      <div class="card">
        <div class="signup-row">
          <div>
            <div class="event-title">${p.name}</div>
            <div class="event-meta">${money(p.price)} &bull; ${p.durationDays} días</div>
            ${p.description ? `<div class="event-meta">${p.description}</div>` : ''}
          </div>
          <div class="row" style="width:auto;">
            <button class="secondary small" data-toggle-plan="${p.id}" data-active="${p.active ? 1 : 0}">
              ${p.active ? 'Desactivar' : 'Activar'}
            </button>
            <button class="danger small" data-delete-plan="${p.id}">Eliminar</button>
          </div>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no creaste planes.</div>';

  list.querySelectorAll('[data-toggle-plan]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const active = btn.dataset.active === '1';
      await fetch(`/api/plans/${btn.dataset.togglePlan}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !active }),
      });
      await loadPlansAdmin();
    });
  });
  list.querySelectorAll('[data-delete-plan]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este plan?')) return;
      await fetch(`/api/plans/${btn.dataset.deletePlan}`, { method: 'DELETE' });
      await loadPlansAdmin();
    });
  });
}

document.getElementById('planForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    name: document.getElementById('planName').value,
    price: document.getElementById('planPrice').value,
    durationDays: document.getElementById('planDuration').value,
    description: document.getElementById('planDescription').value,
  };
  const res = await fetch('/api/plans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json();
    showMsg(data.error || 'No se pudo crear el plan.', 'error');
    return;
  }
  e.target.reset();
  document.getElementById('planDuration').value = 30;
  showMsg('Plan creado.', 'success');
  await loadPlansAdmin();
});

// ================= CUPONES =================
async function loadCoupons() {
  const res = await fetch('/api/coupons');
  const data = await res.json();
  const coupons = data.coupons || [];
  const list = document.getElementById('couponsList');
  list.innerHTML = coupons.length
    ? coupons
        .map(
          (c) => `
      <div class="card">
        <div class="signup-row">
          <div>
            <div class="event-title">${c.code}</div>
            <div class="event-meta">
              ${c.discountValue}${c.discountType === 'percent' ? '%' : '$'} de descuento &bull;
              usado ${c.usedCount}${c.maxUses ? '/' + c.maxUses : ''} veces
              ${c.validUntil ? ` &bull; vence ${c.validUntil}` : ''}
            </div>
            ${c.description ? `<div class="event-meta">${c.description}</div>` : ''}
          </div>
          <div class="row" style="width:auto;">
            <button class="secondary small" data-toggle-coupon="${c.id}" data-active="${c.active ? 1 : 0}">
              ${c.active ? 'Desactivar' : 'Activar'}
            </button>
            <button class="danger small" data-delete-coupon="${c.id}">Eliminar</button>
          </div>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no creaste cupones.</div>';

  list.querySelectorAll('[data-toggle-coupon]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const active = btn.dataset.active === '1';
      await fetch(`/api/coupons/${btn.dataset.toggleCoupon}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !active }),
      });
      await loadCoupons();
    });
  });
  list.querySelectorAll('[data-delete-coupon]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este cupón?')) return;
      await fetch(`/api/coupons/${btn.dataset.deleteCoupon}`, { method: 'DELETE' });
      await loadCoupons();
    });
  });
}

document.getElementById('couponForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    code: document.getElementById('couponCodeInput').value,
    discountType: document.getElementById('couponType').value,
    discountValue: document.getElementById('couponValue').value,
    maxUses: document.getElementById('couponMaxUses').value,
    validUntil: document.getElementById('couponValidUntil').value,
    description: document.getElementById('couponDescription').value,
  };
  const res = await fetch('/api/coupons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json();
    showMsg(data.error || 'No se pudo crear el cupón.', 'error');
    return;
  }
  e.target.reset();
  showMsg('Cupón creado.', 'success');
  await loadCoupons();
});

// ================= BARRA =================
let productsCache = [];

async function loadProducts() {
  const res = await fetch('/api/products');
  const data = await res.json();
  productsCache = data.products || [];
  const list = document.getElementById('productsList');
  list.innerHTML = productsCache.length
    ? productsCache
        .map(
          (p) => `
      <div class="card">
        <div class="signup-row">
          <div>
            <div class="event-title">${p.name}</div>
            <div class="event-meta">${p.category || 'Sin categoría'} &bull; ${money(p.price)} &bull; stock: ${p.stock}</div>
          </div>
          <button class="danger small" data-delete-product="${p.id}">Eliminar</button>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no cargaste productos.</div>';

  list.querySelectorAll('[data-delete-product]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este producto?')) return;
      await fetch(`/api/products/${btn.dataset.deleteProduct}`, { method: 'DELETE' });
      await loadProducts();
    });
  });

  renderSaleItemOptions();
}

document.getElementById('productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    name: document.getElementById('productName').value,
    category: document.getElementById('productCategory').value,
    price: document.getElementById('productPrice').value,
    stock: document.getElementById('productStock').value,
  };
  const res = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json();
    showMsg(data.error || 'No se pudo crear el producto.', 'error');
    return;
  }
  e.target.reset();
  showMsg('Producto agregado.', 'success');
  await loadProducts();
});

const saleItems = document.getElementById('saleItems');

function renderSaleItemOptions() {
  saleItems.querySelectorAll('select[data-sale-product]').forEach((sel) => {
    const current = sel.value;
    sel.innerHTML = productsCache
      .filter((p) => p.active)
      .map((p) => `<option value="${p.id}">${p.name} (${money(p.price)})</option>`)
      .join('');
    if (current) sel.value = current;
  });
  updateSaleTotal();
}

function addSaleItemRow() {
  const row = document.createElement('div');
  row.className = 'row';
  row.style.marginBottom = '8px';
  row.innerHTML = `
    <div class="field" style="flex:2;">
      <select data-sale-product>
        ${productsCache.filter((p) => p.active).map((p) => `<option value="${p.id}">${p.name} (${money(p.price)})</option>`).join('')}
      </select>
    </div>
    <div class="field" style="flex:1;">
      <input type="number" min="1" value="1" data-sale-qty />
    </div>
    <button type="button" class="danger small" style="width:auto;" data-remove-row>×</button>
  `;
  row.querySelector('[data-remove-row]').addEventListener('click', () => {
    row.remove();
    updateSaleTotal();
  });
  row.querySelector('[data-sale-product]').addEventListener('change', updateSaleTotal);
  row.querySelector('[data-sale-qty]').addEventListener('input', updateSaleTotal);
  saleItems.appendChild(row);
  updateSaleTotal();
}

document.getElementById('addSaleItemBtn').addEventListener('click', addSaleItemRow);

function updateSaleTotal() {
  let total = 0;
  saleItems.querySelectorAll('.row').forEach((row) => {
    const productId = Number(row.querySelector('[data-sale-product]').value);
    const qty = Number(row.querySelector('[data-sale-qty]').value) || 0;
    const product = productsCache.find((p) => p.id === productId);
    if (product) total += product.price * qty;
  });
  document.getElementById('saleTotal').textContent = 'Total: ' + money(total);
}

document.getElementById('registerSaleBtn').addEventListener('click', async () => {
  const items = Array.from(saleItems.querySelectorAll('.row')).map((row) => ({
    productId: Number(row.querySelector('[data-sale-product]').value),
    quantity: Number(row.querySelector('[data-sale-qty]').value) || 0,
  }));
  if (items.length === 0) {
    showMsg('Agregá al menos un producto.', 'error');
    return;
  }
  const body = { items, paymentMethod: document.getElementById('paymentMethod').value };
  const res = await fetch('/api/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    showMsg(data.error || 'No se pudo registrar la venta.', 'error');
    return;
  }
  saleItems.innerHTML = '';
  updateSaleTotal();
  showMsg(`Venta registrada por ${money(data.sale.total)}.`, 'success');
  await loadProducts();
  await loadSales();
});

async function loadSales() {
  const res = await fetch('/api/sales');
  const data = await res.json();
  const sales = data.sales || [];
  const list = document.getElementById('salesList');
  list.innerHTML = sales.length
    ? sales
        .map(
          (s) => `
      <div class="card">
        <div class="signup-row">
          <div>
            <div class="event-title">${money(s.total)}</div>
            <div class="event-meta">${s.items.map((it) => `${it.quantity}× ${it.productName}`).join(', ')}</div>
            <div class="event-meta">${s.paymentMethod} &bull; ${s.memberName || 'Consumidor final'} &bull; ${s.staffName}</div>
          </div>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="card empty">Todavía no se registraron ventas.</div>';
}

// ================= Bootstrap =================
(async () => {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  if (!data.user || !data.user.isAdmin) {
    window.location.href = '/app.html';
    return;
  }
  reservationsDate.value = todayStr();
  await loadSessions();
})();
