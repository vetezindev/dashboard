# painel

Dashboard de vendas minimalista, com login próprio, API e banco de dados. Feito para acompanhar receita, pedidos, clientes e produtos em um só lugar.

![Visão geral no tema escuro](docs/visao-geral.jpg)

## O que dá para fazer

| Página | Recursos |
|---|---|
| Visão geral | Indicadores comparados ao período anterior, gráfico interativo, mapa de horários e meta do mês |
| Vendas | Receita acumulada, por produto e por dia da semana |
| Relatórios | Resultado mês a mês e exportação em CSV |
| Pedidos | Criar, buscar, filtrar, mudar status e excluir |
| Clientes | Cadastro, busca e total gasto por cliente |
| Produtos | Cadastro, edição de preço e pausa |
| Ajustes | Tema claro e escuro, perfil, meta e senha |

## Telas

### Pedidos
![Lista de pedidos com busca e filtros](docs/pedidos.jpg)

### Vendas no tema claro
![Página de vendas no tema claro](docs/vendas.jpg)

### Primeiro acesso
![Criação da conta de administrador](docs/login.jpg)

## Tecnologias

- **Front-end:** React, TypeScript e Vite, com gráficos em SVG feitos à mão
- **Back-end:** Node.js e Express
- **Banco:** SQLite

## Segurança

- Senhas guardadas com scrypt e salt
- Sessão em cookie `HttpOnly` e `SameSite=Strict`, válida por 7 dias
- Bloqueio depois de 10 tentativas de login
- Só a primeira conta pode ser criada

## Como rodar

Precisa do Node.js 20 ou mais recente.

```bash
npm install
npm run dev
```

Abra http://localhost:5174 e crie a conta de administrador. Os dados iniciais são de exemplo.

## Testes da API

```bash
npm test
```

## Produção

```bash
npm run build
NODE_ENV=production npm start
```

Em produção o cookie de sessão exige HTTPS. O servidor escuta só em `127.0.0.1`, então coloque um proxy na frente.
