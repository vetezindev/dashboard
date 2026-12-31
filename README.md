# painel

Dashboard de vendas com login, feito em React, TypeScript, Express e SQLite. Os dados iniciais são de exemplo.

## Rodar

    npm install
    npm run dev

Abra http://localhost:5174. No primeiro acesso você cria a conta de administrador.

## Testar a API

    npm test

## Produção

    npm run build
    $env:NODE_ENV = 'production'
    npm start

Em produção o cookie de sessão exige HTTPS.
