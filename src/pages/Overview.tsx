import { useState } from 'react';
import { Bars, Chart, count, date, Header, money, Person, Seg, Status, Table, useApi, type Order } from '../lib';

export type Metric = { value: number; delta: number | null; series: number[]; previous: number[] };
export type Stats = {
  metrics: Record<'revenue' | 'orders' | 'customers' | 'ticket', Metric>;
  byProduct: [string, number][];
  heat: number[][];
  goal: { target: number; current: number; daysLeft: number };
};

const metrics = [
  ['revenue', 'Receita', money],
  ['orders', 'Pedidos pagos', count],
  ['customers', 'Clientes novos', count],
  ['ticket', 'Ticket médio', money],
] as const;

export const periods: [number, string][] = [[7, '7 dias'], [30, '30 dias'], [90, '90 dias']];

export default function Overview() {
  const [days, setDays] = useState(30);
  const [selected, setSelected] = useState(0);
  const { data, error } = useApi<Stats>(`/stats?days=${days}`);
  const orders = useApi<Order[]>('/orders');
  const recent = orders.data?.slice(0, 6) || [];

  const header = (
    <Header title="Visão geral" subtitle={`Últimos ${days} dias, comparados ao período anterior`}>
      <Seg value={days} options={periods} onChange={setDays} />
    </Header>
  );
  if (!data) return <>{header}<p className="muted block">{error || 'Carregando…'}</p></>;

  const [key, name, format] = metrics[selected];
  const max = Math.max(1, ...data.heat.flat());
  const percent = Math.round((data.goal.current / data.goal.target) * 100);
  const missing = data.goal.target - data.goal.current;

  return (
    <>
      {header}
      <div className="kpis">
        {metrics.map(([id, label, show], index) => {
          const { value, delta } = data.metrics[id];
          return (
            <button key={id} type="button" className={index === selected ? 'on' : ''} onClick={() => setSelected(index)}>
              <span className="muted">{label}</span>
              <div className="val">{show(value)}</div>
              <span className={delta !== null && delta < 0 ? 'down' : 'up'}>
                {delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toLocaleString('pt-BR')}%`}
              </span>
            </button>
          );
        })}
      </div>

      <section>
        <div className="row">
          <h2>{name} por dia</h2>
          <span className="muted"><span className="dot" /> Período atual &nbsp; ┄ Anterior</span>
        </div>
        <Chart now={data.metrics[key].series} before={data.metrics[key].previous} format={format} />
      </section>

      <section className="three">
        <div>
          <h2>Receita por produto</h2>
          <Bars items={data.byProduct} format={money} />
        </div>
        <div>
          <h2>Pedidos por dia e hora</h2>
          <div className="heat">
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day, row) => [
              <span key={day}>{day}</span>,
              ...data.heat[row].map((value, column) => (
                <i key={`${day}${column}`} style={{ ['--v' as string]: `${Math.round((value / max) * 100)}%` }} title={`${day}, ${column * 2}h: ${value} pedidos`} />
              )),
            ])}
            <span />
            {Array.from({ length: 12 }, (_, i) => <span key={i}>{i % 3 ? '' : `${i * 2}h`}</span>)}
          </div>
        </div>
        <div>
          <h2>Meta do mês</h2>
          <div className="goal">{percent}%</div>
          <div className="line accent"><b style={{ width: `${Math.min(100, percent)}%` }} /></div>
          <p className="muted">
            {money(data.goal.current)} de {money(data.goal.target)}. {missing > 0 ? `Faltam ${money(missing)} em ${data.goal.daysLeft} ${data.goal.daysLeft === 1 ? 'dia' : 'dias'}.` : 'Meta batida.'}
          </p>
        </div>
      </section>

      <section>
        <div className="row">
          <h2>Pedidos recentes</h2>
          <a className="muted" href="#/pedidos">Ver todos</a>
        </div>
        <Table head={['Cliente', 'Produto', 'Data', 'Status', 'Valor']} rows={recent.length} empty="Nenhum pedido ainda.">
          {recent.map((order) => (
            <tr key={order.id}>
              <td><Person name={order.customer} /></td>
              <td>{order.product}</td>
              <td className="muted">{date(order.at)}</td>
              <td><Status value={order.status} /></td>
              <td>{money(order.amount)}</td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}
