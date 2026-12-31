import { useState } from 'react';
import { api, count, Header, money, Table, toCents, useApi, useForm, type Product } from '../lib';

export default function Products() {
  const { data = [], error, reload } = useApi<Product[]>('/products');
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState('');
  const form = useForm(
    (values) => api('/products', 'POST', { name: values.get('name'), price: toCents(values.get('price')) }),
    () => { setAdding(false); reload(); },
  );
  const change = (id: number, body: object) => api(`/products/${id}`, 'PATCH', body).then(() => { setProblem(''); reload(); }, (e: Error) => setProblem(e.message));

  return (
    <>
      <Header title="Produtos" subtitle="O preço novo vale para os próximos pedidos">
        <button className="primary" type="button" onClick={() => setAdding(!adding)}>{adding ? 'Cancelar' : 'Novo produto'}</button>
      </Header>
      {adding && (
        <form className="inline" onSubmit={form.submit}>
          <label>Nome<input name="name" required autoFocus /></label>
          <label>Preço em reais<input name="price" inputMode="decimal" placeholder="129,00" required /></label>
          <button className="primary" disabled={form.busy}>Salvar produto</button>
          {form.error && <p className="down" role="alert">{form.error}</p>}
        </form>
      )}
      <section>
        {(problem || error) && <p className="down" role="alert">{problem || error}</p>}
        <Table head={['Produto', 'Preço (R$)', 'Vendas pagas', 'Situação']} rows={data.length} empty="Nenhum produto cadastrado.">
          {data.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>
                <input
                  key={p.price}
                  className="price"
                  inputMode="decimal"
                  aria-label={`Preço de ${p.name}`}
                  defaultValue={money(p.price).replace(/[^\d.,]/g, '')}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  onBlur={(e) => toCents(e.target.value) !== p.price && change(p.id, { price: toCents(e.target.value) })}
                />
              </td>
              <td>{count(p.sold)}</td>
              <td>
                <button className="btn" type="button" onClick={() => change(p.id, { active: !p.active })}>{p.active ? 'Ativo' : 'Pausado'}</button>
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}
