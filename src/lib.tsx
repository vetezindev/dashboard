import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';

export type User = { id: number; name: string; email: string };
export type Order = { id: number; amount: number; status: string; at: number; customer: string; product: string };
export type Customer = { id: number; name: string; email: string; created: number; orders: number; total: number };
export type Product = { id: number; name: string; price: number; active: number; sold: number };

export const STATUS = ['Pago', 'Pendente', 'Cancelado'];
const COLORS: Record<string, string> = { Pago: 'var(--good)', Pendente: 'var(--accent)', Cancelado: 'var(--bad)' };

export const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const count = (value: number) => value.toLocaleString('pt-BR');
export const date = (time: number) => new Date(time).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
export const toCents = (value: FormDataEntryValue | string | null) => Math.round(Number(String(value).replace(/\./g, '').replace(',', '.')) * 100);
export const initials = (name: string) => name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? (method === 'GET' ? undefined : '{}') : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== '/login') window.dispatchEvent(new Event('signed-out'));
    throw new Error(data.error || 'Sem resposta do servidor. Confira se ele está rodando.');
  }
  return data as T;
}

export function useApi<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    api<T>(path).then((value) => { setData(value); setError(''); }, (problem: Error) => setError(problem.message));
  }, [path]);
  useEffect(reload, [reload]);
  return { data, error, reload };
}

export function useForm(action: (data: FormData) => Promise<unknown>, done?: () => void) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      await action(new FormData(form));
      form.reset();
      done?.();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { submit, error, busy };
}

export function Header({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <div className="row">
      <div>
        <h1>{title}</h1>
        <span className="muted">{subtitle}</span>
      </div>
      <div className="row">{children}</div>
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div className="seg">
      {options.map(([key, label]) => (
        <button key={key} type="button" className={key === value ? 'on' : ''} aria-pressed={key === value} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Status({ value }: { value: string }) {
  return <span className="st" style={{ ['--c' as string]: COLORS[value] }}>{value}</span>;
}

export function Person({ name, detail }: { name: string; detail?: string }) {
  return (
    <div className="who">
      <span className="av">{initials(name)}</span>
      <div>
        {name}
        {detail && <div className="muted">{detail}</div>}
      </div>
    </div>
  );
}

export function Table({ head, empty, children, rows }: { head: string[]; empty: string; rows: number; children: ReactNode }) {
  return (
    <div className="table">
      <table>
        <thead>
          <tr>{head.map((label) => <th key={label}>{label}</th>)}</tr>
        </thead>
        <tbody>{rows ? children : <tr><td colSpan={head.length} className="muted">{empty}</td></tr>}</tbody>
      </table>
    </div>
  );
}

export function Bars({ items, format }: { items: [string, number][]; format: (value: number) => string }) {
  const max = Math.max(1, ...items.map(([, value]) => value));
  return (
    <>
      {items.map(([label, value]) => (
        <div key={label}>
          <div className="row"><span>{label}</span><span className="muted">{format(value)}</span></div>
          <div className="line"><b style={{ width: `${(value / max) * 100}%` }} /></div>
        </div>
      ))}
      {!items.length && <p className="muted">Sem vendas no período.</p>}
    </>
  );
}

export function Chart({ now, before, format }: { now: number[]; before?: number[]; format: (value: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...now, ...(before || [])) * 1.1;
  const step = 1000 / Math.max(1, now.length - 1);
  const path = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${(240 - (v / max) * 240).toFixed(1)}`).join(' ');
  const active = hover === null ? null : Math.min(hover, now.length - 1);
  return (
    <div className="chart">
      <svg
        viewBox="0 0 1000 240"
        preserveAspectRatio="none"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setHover(Math.max(0, Math.round(((event.clientX - box.left) / box.width) * (now.length - 1))));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {[0, 80, 160, 240].map((y) => <path key={y} d={`M0 ${y}H1000`} className="grid" />)}
        {before && <path d={path(before)} className="before" />}
        <path d={path(now)} className="now" />
        {active !== null && <path d={`M${active * step} 0V240`} className="guide" />}
      </svg>
      {active !== null && (
        <div className="tip" style={{ left: `clamp(80px, ${(active * step) / 10}%, calc(100% - 80px))` }}>
          <b>{format(now[active])}</b> {before && <span className="muted">antes {format(before[active])}</span>}
        </div>
      )}
    </div>
  );
}
