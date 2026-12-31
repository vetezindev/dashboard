import { useState } from 'react';
import { api, count, date, Header, money, Person, Table, useApi, useForm, type Customer } from '../lib';

export default function Customers() {
  const { data = [], error, reload } = useApi<Customer[]>('/customers');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const form = useForm((values) => api('/customers', 'POST', Object.fromEntries(values)), () => { setAdding(false); reload(); });
  const query = search.trim().toLowerCase();
  const list = data.filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(query));

  return (
    <>
      <Header title="Clientes" subtitle={`${data.length} clientes, por valor gasto`}>
        <button className="primary" type="button" onClick={() => setAdding(!adding)}>{adding ? 'Cancelar' : 'Novo cliente'}</button>
      </Header>
      {adding && (
        <form className="inline" onSubmit={form.submit}>
          <label>Nome<input name="name" required autoFocus /></label>
          <label>E-mail<input name="email" type="email" required /></label>
          <button className="primary" disabled={form.busy}>Salvar cliente</button>
          {form.error && <p className="down" role="alert">{form.error}</p>}
        </form>
      )}
      <section>
        <input className="search" placeholder="Buscar nome ou e-mail" aria-label="Buscar cliente" value={search} onChange={(e) => setSearch(e.target.value)} />
        {error && <p className="down">{error}</p>}
        <Table head={['Cliente', 'Desde', 'Pedidos', 'Total pago']} rows={list.length} empty="Nenhum cliente encontrado.">
          {list.map((c) => (
            <tr key={c.id}>
              <td><Person name={c.name} detail={c.email} /></td>
              <td className="muted">{date(c.created)}</td>
              <td>{count(c.orders)}</td>
              <td>{money(c.total)}</td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}
