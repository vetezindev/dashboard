import { useState } from 'react';
import { api, date, Header, money, Person, Seg, STATUS, Table, useApi, useForm, type Customer, type Order, type Product } from '../lib';

const SIZE = 12;

export default function Orders() {
  const orders = useApi<Order[]>('/orders');
  const customers = useApi<Customer[]>('/customers');
  const products = useApi<Product[]>('/products');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState('');
  const form = useForm(
    (data) => api('/orders', 'POST', Object.fromEntries(data)),
    () => { setAdding(false); setPage(0); orders.reload(); },
  );

  const query = search.trim().toLowerCase();
  const list = (orders.data || []).filter((o) => o.customer.toLowerCase().includes(query) && (!status || o.status === status));
  const pages = Math.max(1, Math.ceil(list.length / SIZE));
  const current = Math.min(page, pages - 1);
  const rows = list.slice(current * SIZE, (current + 1) * SIZE);

  const change = (action: Promise<unknown>) => action.then(() => { setProblem(''); orders.reload(); }, (e: Error) => setProblem(e.message));

  return (
    <>
      <Header title="Pedidos" subtitle={`${list.length} pedidos`}>
        <button className="primary" type="button" onClick={() => setAdding(!adding)}>{adding ? 'Cancelar' : 'Novo pedido'}</button>
      </Header>

      {adding && (
        <form className="inline" onSubmit={form.submit}>
          <label>Cliente
            <select name="customerId" required>
              {customers.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Produto
            <select name="productId" required>
              {products.data?.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name} ({money(p.price)})</option>)}
            </select>
          </label>
          <label>Status
            <select name="status">{STATUS.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <button className="primary" disabled={form.busy}>Salvar pedido</button>
          {form.error && <p className="down" role="alert">{form.error}</p>}
        </form>
      )}

      <section>
        <div className="row">
          <input className="search" placeholder="Buscar cliente" aria-label="Buscar cliente" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
          <Seg value={status} options={[['', 'Todos'], ['Pago', 'Pagos'], ['Pendente', 'Pendentes'], ['Cancelado', 'Cancelados']]} onChange={(v) => { setStatus(v); setPage(0); }} />
        </div>
        {(problem || orders.error) && <p className="down" role="alert">{problem || orders.error}</p>}
        <Table head={['Cliente', 'Produto', 'Data', 'Status', 'Valor', '']} rows={rows.length} empty="Nenhum pedido encontrado. Limpe a busca ou troque o filtro.">
          {rows.map((order) => (
            <tr key={order.id}>
              <td><Person name={order.customer} /></td>
              <td>{order.product}</td>
              <td className="muted">{date(order.at)}</td>
              <td>
                <select aria-label={`Status do pedido de ${order.customer}`} value={order.status} onChange={(e) => change(api(`/orders/${order.id}`, 'PATCH', { status: e.target.value }))}>
                  {STATUS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </td>
              <td>{money(order.amount)}</td>
              <td>
                <button className="link muted" type="button" onClick={() => window.confirm(`Excluir o pedido de ${order.customer}? Não dá para desfazer.`) && change(api(`/orders/${order.id}`, 'DELETE'))}>
                  Excluir
                </button>
              </td>
            </tr>
          ))}
        </Table>
        <div className="row pager">
          <span className="muted">Página {current + 1} de {pages}</span>
          <div className="row">
            <button className="btn" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Anterior</button>
            <button className="btn" type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Próxima</button>
          </div>
        </div>
      </section>
    </>
  );
}
