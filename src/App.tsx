import { useEffect, useState, type ReactNode } from 'react';
import { api, initials, type User } from './lib';
import Customers from './pages/Customers';
import Login from './pages/Login';
import Orders from './pages/Orders';
import Overview from './pages/Overview';
import Products from './pages/Products';
import Reports from './pages/Reports';
import Sales from './pages/Sales';
import Settings from './pages/Settings';

const menu = [
  { group: 'Análise', items: [['', 'Visão geral'], ['vendas', 'Vendas'], ['relatorios', 'Relatórios']] },
  { group: 'Gestão', items: [['pedidos', 'Pedidos'], ['clientes', 'Clientes'], ['produtos', 'Produtos'], ['ajustes', 'Ajustes']] },
];

const route = () => window.location.hash.replace(/^#\/?/, '');

export default function App() {
  const [session, setSession] = useState<{ user: User | null; needsSetup: boolean }>();
  const [page, setPage] = useState(route);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [offline, setOffline] = useState('');

  useEffect(() => {
    api<{ user: User | null; needsSetup: boolean }>('/me').then(setSession, (error: Error) => setOffline(error.message));
    const navigate = () => setPage(route());
    const signOut = () => setSession({ user: null, needsSetup: false });
    window.addEventListener('hashchange', navigate);
    window.addEventListener('signed-out', signOut);
    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('signed-out', signOut);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  if (offline) return <p className="center muted">{offline}</p>;
  if (!session) return <p className="center muted">Carregando…</p>;
  if (!session.user) return <Login setup={session.needsSetup} onEnter={(user) => setSession({ user, needsSetup: false })} />;

  const user = session.user;
  const views: Record<string, ReactNode> = {
    '': <Overview />,
    vendas: <Sales />,
    relatorios: <Reports />,
    pedidos: <Orders />,
    clientes: <Customers />,
    produtos: <Products />,
    ajustes: <Settings user={user} theme={theme} onTheme={setTheme} onUser={(next) => setSession({ user: next, needsSetup: false })} />,
  };

  async function logout() {
    await api('/logout', 'POST');
    window.location.hash = '';
    setSession({ user: null, needsSetup: false });
  }

  return (
    <div className="shell">
      <aside>
        <div className="logo">painel<i /></div>
        {menu.map(({ group, items }) => (
          <nav key={group} aria-label={group}>
            <p>{group}</p>
            {items.map(([path, label]) => (
              <a key={path} href={`#/${path}`} className={page === path ? 'on' : ''}>{label}</a>
            ))}
          </nav>
        ))}
        <div className="user">
          <span className="av">{initials(user.name)}</span>
          <div>
            {user.name}
            <br />
            <button className="link muted" type="button" onClick={logout}>Sair</button>
          </div>
        </div>
      </aside>
      <main>{views[page] || views['']}</main>
    </div>
  );
}
