import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = process.env.DB_FILE || fileURLToPath(new URL('../data/app.db', import.meta.url));
mkdirSync(dirname(file), { recursive: true });

export const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), product_id INTEGER NOT NULL REFERENCES products(id), amount INTEGER NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

function seed() {
  const day = 86400000;
  let n = 7;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(random() * list.length)];

  const products = [['Plano mensal', 12900], ['Plano anual', 129000], ['Consultoria', 84000], ['Suporte avulso', 24000]];
  for (const [name, price] of products) db.prepare('INSERT INTO products (name, price) VALUES (?, ?)').run(name, price);

  const names = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Diego Reis', 'Elisa Rocha', 'Felipe Nunes', 'Gabriela Melo', 'Heitor Alves', 'Isabela Prado', 'João Castro', 'Karina Lopes', 'Lucas Teixeira', 'Marina Couto', 'Nicolas Braga', 'Olívia Sales', 'Pedro Amaral', 'Rafaela Pinto', 'Samuel Rios', 'Talita Freitas', 'Vitor Hugo'];
  names.forEach((name, i) => {
    const email = `${name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(' ', '.')}@example.com`;
    db.prepare('INSERT INTO customers (name, email, created) VALUES (?, ?, ?)').run(name, email, Date.now() - (200 - i * 10) * day);
  });

  const insert = db.prepare('INSERT INTO orders (customer_id, product_id, amount, status, at) VALUES (?, ?, ?, ?, ?)');
  for (let i = 0; i < 700; i++) {
    const product = Math.floor(random() * products.length);
    const age = Math.pow(random(), 1.25) * 190 * day;
    insert.run(1 + Math.floor(random() * names.length), product + 1, products[product][1], pick(['Pago', 'Pago', 'Pago', 'Pago', 'Pago', 'Pendente', 'Cancelado']), Math.round(Date.now() - age));
  }
  db.prepare("INSERT INTO settings VALUES ('goal', '15000000')").run();
}

if (!db.prepare('SELECT 1 FROM products').get()) db.transaction(seed)();
