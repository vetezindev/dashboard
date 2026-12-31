import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkPassword, currentUser, endSession, hashPassword, limitAttempts, requireUser, startSession } from './auth.js';
import { db } from './db.js';

const app = express();
const DAY = 86400000;
const STATUS = ['Pago', 'Pendente', 'Cancelado'];

app.use(express.json({ limit: '20kb' }));
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && !req.is('application/json')) return res.status(415).json({ error: 'Envie os dados em JSON.' });
  next();
});

const safe = (handler) => (req, res, next) => handler(req, res).catch(next);

class Invalid extends Error {}
const fail = (message) => { throw new Invalid(message); };
const text = (value, label) => (typeof value === 'string' && value.trim() && value.length <= 120 ? value.trim() : fail(`Preencha o campo ${label}.`));
const email = (value) => {
  const clean = text(value, 'e-mail').toLowerCase();
  return /^\S+@\S+\.\S+$/.test(clean) ? clean : fail('E-mail inválido.');
};
const password = (value) => (typeof value === 'string' && value.length >= 8 && value.length <= 200 ? value : fail('A senha precisa ter pelo menos 8 caracteres.'));
const cents = (value) => (Number.isInteger(value) && value > 0 && value <= 1e10 ? value : fail('Informe um valor maior que zero.'));
const publicUser = ({ id, name, email }) => ({ id, name, email });
const hasUsers = () => Boolean(db.prepare('SELECT 1 FROM users').get());

app.get('/api/me', (req, res) => res.json({ user: currentUser(req), needsSetup: !hasUsers() }));

app.post('/api/setup', limitAttempts, safe(async (req, res) => {
  const name = text(req.body.name, 'nome');
  const address = email(req.body.email);
  const hash = await hashPassword(password(req.body.password));
  if (hasUsers()) return res.status(409).json({ error: 'A conta já foi criada. Faça login.' });
  const { lastInsertRowid } = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name, address, hash);
  startSession(res, lastInsertRowid);
  res.json({ user: { id: lastInsertRowid, name, email: address } });
}));

app.post('/api/login', limitAttempts, safe(async (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email(req.body.email));
  if (!user || !(await checkPassword(String(req.body.password || ''), user.password))) {
    return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  }
  startSession(res, user.id);
  res.json({ user: publicUser(user) });
}));

app.post('/api/logout', (req, res) => {
  endSession(req, res);
  res.json({});
});

app.use('/api', requireUser);

app.put('/api/me', (req, res) => {
  const name = text(req.body.name, 'nome');
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  res.json({ user: { ...req.user, name } });
});

app.put('/api/password', limitAttempts, safe(async (req, res) => {
  const { password: stored } = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id);
  if (!(await checkPassword(String(req.body.current || ''), stored))) return res.status(400).json({ error: 'A senha atual está incorreta.' });
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(await hashPassword(password(req.body.next)), req.user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
  startSession(res, req.user.id);
  res.json({});
}));

app.get('/api/stats', (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const end = new Date().setHours(24, 0, 0, 0);
  const start = end - days * DAY;
  const orders = db.prepare('SELECT o.*, p.name product FROM orders o JOIN products p ON p.id = o.product_id WHERE o.at >= ?').all(start - days * DAY);
  const customers = db.prepare('SELECT created FROM customers WHERE created >= ?').all(start - days * DAY);

  const bucket = (rows, from, time, value) => {
    const list = Array(days).fill(0);
    for (const row of rows) {
      const index = Math.floor((row[time] - from) / DAY);
      if (index >= 0 && index < days) list[index] += value(row);
    }
    return list;
  };
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const paid = orders.filter((order) => order.status === 'Pago');
  const build = (from) => {
    const revenue = bucket(paid, from, 'at', (o) => o.amount);
    const count = bucket(paid, from, 'at', () => 1);
    return { revenue, orders: count, customers: bucket(customers, from, 'created', () => 1), ticket: revenue.map((v, i) => (count[i] ? Math.round(v / count[i]) : 0)) };
  };
  const now = build(start);
  const before = build(start - days * DAY);
  const total = (data, key) => (key === 'ticket' ? Math.round(sum(data.revenue) / (sum(data.orders) || 1)) : sum(data[key]));
  const metrics = Object.fromEntries(
    Object.keys(now).map((key) => {
      const value = total(now, key);
      const previous = total(before, key);
      return [key, { value, delta: previous ? Math.round((value / previous - 1) * 1000) / 10 : null, series: now[key], previous: before[key] }];
    }),
  );

  const current = paid.filter((order) => order.at >= start);
  const byProduct = {};
  const heat = Array.from({ length: 7 }, () => Array(12).fill(0));
  for (const order of current) {
    byProduct[order.product] = (byProduct[order.product] || 0) + order.amount;
    const date = new Date(order.at);
    heat[(date.getDay() + 6) % 7][Math.floor(date.getHours() / 2)] += 1;
  }

  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const month = db.prepare("SELECT COALESCE(SUM(amount), 0) total FROM orders WHERE status = 'Pago' AND at >= ?").get(monthStart).total;
  res.json({
    metrics,
    byProduct: Object.entries(byProduct).sort((a, b) => b[1] - a[1]),
    heat,
    goal: {
      target: Number(db.prepare("SELECT value FROM settings WHERE key = 'goal'").get().value),
      current: month,
      daysLeft: new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate(),
    },
  });
});

app.put('/api/goal', (req, res) => {
  db.prepare("UPDATE settings SET value = ? WHERE key = 'goal'").run(String(cents(req.body.value)));
  res.json({});
});

app.get('/api/orders', (req, res) => {
  res.json(db.prepare('SELECT o.id, o.amount, o.status, o.at, c.name customer, p.name product FROM orders o JOIN customers c ON c.id = o.customer_id JOIN products p ON p.id = o.product_id ORDER BY o.at DESC').all());
});

app.post('/api/orders', (req, res) => {
  const customer = db.prepare('SELECT id FROM customers WHERE id = ?').get(Number(req.body.customerId)) || fail('Escolha um cliente.');
  const product = db.prepare('SELECT id, price FROM products WHERE id = ? AND active = 1').get(Number(req.body.productId)) || fail('Escolha um produto ativo.');
  const status = STATUS.includes(req.body.status) ? req.body.status : fail('Status inválido.');
  db.prepare('INSERT INTO orders (customer_id, product_id, amount, status, at) VALUES (?, ?, ?, ?, ?)').run(customer.id, product.id, product.price, status, Date.now());
  res.json({});
});

app.patch('/api/orders/:id', (req, res) => {
  const status = STATUS.includes(req.body.status) ? req.body.status : fail('Status inválido.');
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  res.json({});
});

app.delete('/api/orders/:id', (req, res) => {
  db.prepare('DELETE FROM orders WHERE id = ?').run(Number(req.params.id));
  res.json({});
});

app.get('/api/customers', (req, res) => {
  res.json(db.prepare("SELECT c.id, c.name, c.email, c.created, COUNT(o.id) orders, COALESCE(SUM(CASE WHEN o.status = 'Pago' THEN o.amount END), 0) total FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id ORDER BY total DESC, c.name").all());
});

app.post('/api/customers', (req, res) => {
  db.prepare('INSERT INTO customers (name, email, created) VALUES (?, ?, ?)').run(text(req.body.name, 'nome'), email(req.body.email), Date.now());
  res.json({});
});

app.get('/api/products', (req, res) => {
  res.json(db.prepare("SELECT p.id, p.name, p.price, p.active, COUNT(o.id) sold FROM products p LEFT JOIN orders o ON o.product_id = p.id AND o.status = 'Pago' GROUP BY p.id ORDER BY p.name").all());
});

app.post('/api/products', (req, res) => {
  db.prepare('INSERT INTO products (name, price) VALUES (?, ?)').run(text(req.body.name, 'nome'), cents(req.body.price));
  res.json({});
});

app.patch('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  if (req.body.price !== undefined) db.prepare('UPDATE products SET price = ? WHERE id = ?').run(cents(req.body.price), id);
  if (req.body.active !== undefined) db.prepare('UPDATE products SET active = ? WHERE id = ?').run(req.body.active ? 1 : 0, id);
  res.json({});
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

const dist = fileURLToPath(new URL('../dist', import.meta.url));
if (existsSync(dist)) app.use(express.static(dist));

app.use((error, req, res, next) => {
  const known = error instanceof Invalid;
  if (!known) console.error(error);
  res.status(known ? 400 : error.status || 500).json({ error: known ? error.message : 'Algo falhou no servidor. Tente de novo.' });
});

const port = Number(process.env.API_PORT) || 3001;
app.listen(port, '127.0.0.1', () => console.log(`API em http://127.0.0.1:${port}`));
