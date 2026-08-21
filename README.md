# 🎾 Cancha Abierta

App web para que los jugadores del club se anoten a las "canchas abiertas" (los partidos abiertos tipo los que hoy se organizan por Google Forms), eligiendo día y horario, con cupos limitados por evento.

## Qué hace

- **Login / registro de usuario**: cada jugador crea su cuenta (usuario + contraseña) y entra con ella.
- **Listado de canchas abiertas**: igual que el formulario actual, cada fila muestra día, horario, canchas/categoría, cupos disponibles y valor. El jugador tilda las que le interesan y confirma la inscripción.
- **Control de cupos**: no te podés anotar dos veces al mismo evento ni entrar si ya está completo. Los cupos se actualizan en el momento.
- **Mis inscripciones**: cada jugador puede ver a qué canchas se anotó y cancelar si no puede ir.
- **Panel de administración**: quien administra el club puede crear nuevas canchas abiertas (día, horario, cupos, valor, notas), cerrarlas/reabrirlas, ver quién se anotó a cada una, y eliminarlas.

El primer usuario que se registra queda como administrador automáticamente. También podés definir usuarios admin adicionales con la variable de entorno `ADMIN_USERNAMES`.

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
3. Asegurate de que la carpeta `data/` persista entre despliegues (ahí vive la base SQLite con usuarios, canchas abiertas e inscripciones).
4. Comando de arranque: `npm start`.

## Estructura del proyecto

```
server/
  index.js        # servidor Express, sesiones, rutas estáticas
  db.js           # conexión SQLite y esquema de tablas
  middleware.js   # auth (requireAuth / requireAdmin)
  routes/
    auth.js       # registro, login, logout, usuario actual
    events.js     # CRUD de canchas abiertas (admin) + listado
    signups.js    # inscripción / cancelación de jugadores
public/
  index.html      # login / registro
  app.html        # listado de canchas abiertas + mis inscripciones
  admin.html      # panel de administración
  css/style.css
  js/             # lógica de cada pantalla
```

## Próximos pasos posibles

- Notificaciones (WhatsApp/email) cuando se abre una nueva cancha o cuando se libera un cupo.
- Recordatorio automático antes del horario del partido.
- Exportar la lista de anotados a PDF/Excel desde el panel de admin.
