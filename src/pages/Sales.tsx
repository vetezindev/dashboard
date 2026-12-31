import { useState } from 'react';
import { Bars, Chart, count, Header, money, Seg, useApi } from '../lib';
import { periods, type Stats } from './Overview';

export default function Sales() {
  const [days, setDays] = useState(30);
  const { data, error } = useApi<Stats>(`/stats?days=${days}`);

  return (
    <>
      <Header title="Vendas" subtitle="Somente pedidos pagos">
        <Seg value={days} options={periods} onChange={setDays} />
      </Header>
      {!data ? (
        <p className="muted block">{error || 'Carregando…'}</p>
      ) : (
        <>
          <section>
            <h2>Receita acumulada: {money(data.metrics.revenue.value)}</h2>
            <Chart
              now={data.metrics.revenue.series.map((_, i, list) => list.slice(0, i + 1).reduce((a, b) => a + b, 0))}
              before={data.metrics.revenue.previous.map((_, i, list) => list.slice(0, i + 1).reduce((a, b) => a + b, 0))}
              format={money}
            />
          </section>
          <section className="two">
            <div>
              <h2>Receita por produto</h2>
              <Bars items={data.byProduct} format={money} />
            </div>
            <div>
              <h2>Pedidos por dia da semana</h2>
              <Bars
                items={['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'].map((day, i) => [day, data.heat[i].reduce((a, b) => a + b, 0)])}
                format={count}
              />
            </div>
          </section>
        </>
      )}
    </>
  );
}
