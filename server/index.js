const path = require('path');
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);

const { loadUser } = require('./middleware');
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const signupRoutes = require('./routes/signups');
const courtRoutes = require('./routes/courts');
const reservationRoutes = require('./routes/reservations');
const memberRoutes = require('./routes/members');
const planRoutes = require('./routes/plans');
const couponRoutes = require('./routes/coupons');
const productRoutes = require('./routes/products');
const saleRoutes = require('./routes/sales');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json());
app.use(
  session({
    store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, '..', 'data') }),
    name: 'cancha.sid',
    secret: process.env.SESSION_SECRET || 'cambia-este-secreto-en-produccion',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 24 * 30,
    },
  })
);
app.use(loadUser);

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/signups', signupRoutes);
app.use('/api/courts', courtRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', saleRoutes);

app.get('/app.html', (req, res, next) => {
  if (!req.user) return res.redirect('/index.html');
  next();
});
app.get('/admin.html', (req, res, next) => {
  if (!req.user) return res.redirect('/index.html');
  if (!req.user.is_admin) return res.redirect('/app.html');
  next();
});

app.use(express.static(path.join(__dirname, '..', 'public')));

app.listen(PORT, () => {
  console.log(`Cancha abierta escuchando en http://localhost:${PORT}`);
});
