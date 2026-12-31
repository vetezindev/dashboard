import { count, Header, money, Table, useApi, type Order } from '../lib';

const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

function download(orders: Order[]) {
  const lines = [
    ['Data', 'Cliente', 'Produto', 'Status', 'Valor'],
    ...orders.map((o) => [new Date(o.at).toLocaleDateString('pt-BR'), o.customer, o.product, o.status, (o.amount / 100).toFixed(2).replace('.', ',')]),
  ];
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((line) => line.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pedidos.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const { data = [], error } = useApi<Order[]>('/orders');
  const months = new Map<string, { orders: number; revenue: number }>();
  for (const order of data.filter((o) => o.status === 'Pago')) {
    const key = new Date(order.at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const month = months.get(key) || { orders: 0, revenue: 0 };
    months.set(key, { orders: month.orders + 1, revenue: month.revenue + order.amount });
  }

  return (
    <>
      <Header title="Relatórios" subtitle="Resultado mês a mês">
        <button className="btn" type="button" disabled={!data.length} onClick={() => download(data)}>Exportar CSV</button>
      </Header>
      {error && <p className="down block">{error}</p>}
      <section>
        <Table head={['Mês', 'Pedidos pagos', 'Ticket médio', 'Receita']} rows={months.size} empty="Nenhuma venda paga ainda.">
          {[...months].map(([month, value]) => (
            <tr key={month}>
              <td className="capital">{month}</td>
              <td>{count(value.orders)}</td>
              <td>{money(value.revenue / value.orders)}</td>
              <td>{money(value.revenue)}</td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}
