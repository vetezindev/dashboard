import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.js';

const derive = promisify(scrypt);
const WEEK = 7 * 86400000;
const digest = (token) => createHash('sha256').update(token).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

export async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const given = await derive(password, Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(given, Buffer.from(hash, 'hex'));
}

const readToken = (req) => /(?:^|;\s*)session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];

const cookie = (value, maxAge) =>
  `session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

export function startSession(res, userId) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), userId, Date.now() + WEEK);
  res.setHeader('Set-Cookie', cookie(token, WEEK / 1000));
}

export function endSession(req, res) {
  const token = readToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(digest(token));
  res.setHeader('Set-Cookie', cookie('', 0));
}

export function currentUser(req) {
  const token = readToken(req);
  if (!token) return null;
  return db.prepare('SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?').get(digest(token), Date.now()) || null;
}

export function requireUser(req, res, next) {
  req.user = currentUser(req);
  if (!req.user) return res.status(401).json({ error: 'Entre na sua conta para continuar.' });
  next();
}

const attempts = new Map();

export function limitAttempts(req, res, next) {
  const now = Date.now();
  const recent = (attempts.get(req.ip) || []).filter((time) => now - time < 15 * 60000);
  if (recent.length >= 10) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
  attempts.set(req.ip, [...recent, now]);
  res.on('finish', () => res.statusCode < 400 && attempts.delete(req.ip));
  next();
}
