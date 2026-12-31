import { api, useForm, type User } from '../lib';

export default function Login({ setup, onEnter }: { setup: boolean; onEnter: (user: User) => void }) {
  const { submit, error, busy } = useForm(async (form) => {
    const { user } = await api<{ user: User }>(setup ? '/setup' : '/login', 'POST', Object.fromEntries(form));
    onEnter(user);
  });

  return (
    <div className="login">
      <form onSubmit={submit}>
        <div className="logo">painel<i /></div>
        <div>
          <h1>{setup ? 'Criar sua conta' : 'Entrar'}</h1>
          <p className="muted">{setup ? 'É o primeiro acesso. Esta será a conta de administrador.' : 'Use seu e-mail e sua senha.'}</p>
        </div>
        {setup && <label>Nome<input name="name" autoComplete="name" required /></label>}
        <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <label>
          Senha
          <input name="password" type="password" minLength={setup ? 8 : undefined} autoComplete={setup ? 'new-password' : 'current-password'} required />
        </label>
        {error && <p className="down" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Aguarde…' : setup ? 'Criar conta' : 'Entrar'}</button>
      </form>
    </div>
  );
}
