# 🎾 Cancha Abierta

App web de gestión para el club: los jugadores se anotan a canchas abiertas y clases, reservan cancha, y gestionan su membresía; el club administra todo eso más socios y la barra, desde un mismo panel.

## Qué hace

**Para el jugador:**

- **Login / registro de usuario**: cada jugador crea su cuenta (usuario + contraseña) y entra con ella.
- **Canchas abiertas**: igual que el formulario actual, cada fila muestra día, horario, canchas/categoría, cupos disponibles y valor. El jugador tilda las que le interesan y confirma la inscripción.
- **Clases**: mismo mecanismo que canchas abiertas, con profe y cupo propio.
- **Reservar cancha**: elige cancha y fecha, ve los horarios libres (turnos fijos de 90 minutos) y reserva o cancela.
- **Mis actividades**: ve y cancela sus inscripciones a canchas abiertas/clases y sus reservas de cancha.
- **Membresía**: ve su plan y vencimiento, activa un plan disponible, y puede canjear cupones por código.
- **Mi perfil**: carga teléfono, DNI, fecha de nacimiento y vencimiento de la ficha médica.

**Para la administración** (panel con seis secciones):

- **Sesiones**: crear canchas abiertas o clases (día, horario, cupos, valor, profe, notas), cerrarlas/reabrirlas, ver quién se anotó, eliminarlas.
- **Canchas**: alta/baja de canchas del club y vista de todas las reservas de un día, con opción de cancelarlas.
- **Socios**: listado de todos los usuarios con su estado de membresía y de ficha médica (vigente / por vencer / vencida), editable desde ahí (teléfono, DNI, vencimientos, notas internas).
- **Membresías**: alta de planes (nombre, precio, duración) que después los socios activan desde su perfil.
- **Cupones**: alta de cupones de descuento (% o monto fijo, con tope de usos y vencimiento) y ver cuántas veces se usó cada uno.
- **Barra**: catálogo de productos con stock, y una caja simple para registrar ventas (descuenta stock, calcula total, guarda medio de pago).

El primer usuario que se registra queda como administrador automáticamente. También podés definir usuarios admin adicionales con la variable de entorno `ADMIN_USERNAMES`.

> **Cobros automáticos / débitos recurrentes** todavía no están conectados: la activación de membresías y el registro de ventas en la barra son manuales (se cobra por caja/transferencia y se carga en el sistema), a la espera de definir qué pasarela de pago usar (por ejemplo Mercado Pago).

## Stack

- Backend: Node.js + Express
- Base de datos: SQLite (archivo local, vía `better-sqlite3`), no requiere ningún servicio externo
- Sesiones: `express-session` con almacenamiento en SQLite (persisten aunque se reinicie el servidor)
- Frontend: HTML + CSS + JavaScript simple (sin frameworks), pensado mobile-first

## Cómo correrlo localmente

Requisitos: [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install
npm start
```

La app queda disponible en `http://localhost:3000`.

Variables de entorno opcionales (ver `.env.example`): `PORT`, `SESSION_SECRET`, `ADMIN_USERNAMES`, `NODE_ENV`. Configuralas en tu shell o en el panel de tu hosting; el proyecto no depende de un archivo `.env` para funcionar (usa valores por defecto en desarrollo).

## Deploy

Al ser un proyecto Node.js estándar con una base SQLite en disco, funciona en cualquier hosting que dé un filesystem persistente para la carpeta `data/`, por ejemplo:

- [Railway](https://railway.app)
- [Render](https://render.com) (con un *persistent disk* montado en `data/`)
- Un VPS propio corriendo `npm start` detrás de `pm2` o `systemd`

Pasos generales:

1. Subí el repo al servicio elegido.
2. Definí `SESSION_SECRET` con un valor propio y `NODE_ENV=production`.
3. Asegurate de que la carpeta `data/` persista entre despliegues (ahí vive la base SQLite con usuarios, sesiones, canchas, reservas, socios, membresías, cupones y productos).
4. Comando de arranque: `npm start`.

## Estructura del proyecto

```
server/
  index.js          # servidor Express, sesiones, rutas estáticas
  db.js             # conexión SQLite y esquema de tablas
  middleware.js     # auth (requireAuth / requireAdmin)
  routes/
    auth.js         # registro, login, logout, usuario actual, editar mi perfil
    events.js       # CRUD de canchas abiertas / clases (admin) + listado
    signups.js      # inscripción / cancelación de jugadores a sesiones
    courts.js       # CRUD de canchas del club
    reservations.js # turnos disponibles, reservar/cancelar cancha
    members.js      # listado y edición de socios (admin)
    plans.js        # CRUD de planes de membresía + activación por el jugador
    coupons.js       # CRUD de cupones + canje
    products.js      # CRUD de productos de la barra
    sales.js         # registrar venta (caja) + log de ventas
public/
  index.html        # login / registro
  app.html          # canchas abiertas, clases, reservas, mis actividades, membresía, perfil
  admin.html        # panel de administración (6 secciones)
  css/style.css      # identidad de marca (verde + dorado)
  js/                # lógica de cada pantalla
```

## Próximos pasos posibles

- Conectar una pasarela de pago (Mercado Pago u otra) para cobros automáticos de membresías y ventas de barra.
- Notificaciones (WhatsApp/email) cuando se abre una nueva cancha, se libera un cupo, o vence la ficha médica.
- Recordatorio automático antes del horario del partido o la clase.
- Exportar listados (anotados, ventas, socios) a PDF/Excel desde el panel de admin.
