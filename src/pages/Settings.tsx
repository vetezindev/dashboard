import { useState } from 'react';
import { api, Header, Seg, toCents, useForm, type User } from '../lib';

type Props = { user: User; theme: string; onTheme: (theme: string) => void; onUser: (user: User) => void };

export default function Settings({ user, theme, onTheme, onUser }: Props) {
  const [saved, setSaved] = useState('');
  const profile = useForm(async (values) => {
    const result = await api<{ user: User }>('/me', 'PUT', Object.fromEntries(values));
    onUser(result.user);
  }, () => setSaved('profile'));
  const goal = useForm((values) => api('/goal', 'PUT', { value: toCents(values.get('value')) }), () => setSaved('goal'));
  const secret = useForm((values) => api('/password', 'PUT', Object.fromEntries(values)), () => setSaved('password'));

  return (
    <>
      <Header title="Ajustes" subtitle={user.email} />
      <section className="settings">
        <h2>Aparência</h2>
        <div><Seg value={theme} options={[['dark', 'Escuro'], ['light', 'Claro']]} onChange={onTheme} /></div>
      </section>

      <section className="settings">
        <h2>Perfil</h2>
        <form className="inline" onSubmit={profile.submit}>
          <label>Nome<input key={user.name} name="name" defaultValue={user.name} required /></label>
          <button className="btn" disabled={profile.busy}>Salvar nome</button>
          {profile.error && <p className="down" role="alert">{profile.error}</p>}
          {saved === 'profile' && <p className="up" role="status">Nome salvo.</p>}
        </form>
      </section>

      <section className="settings">
        <h2>Meta do mês</h2>
        <form className="inline" onSubmit={goal.submit}>
          <label>Valor em reais<input name="value" inputMode="decimal" placeholder="150000" required /></label>
          <button className="btn" disabled={goal.busy}>Salvar meta</button>
          {goal.error && <p className="down" role="alert">{goal.error}</p>}
          {saved === 'goal' && <p className="up" role="status">Meta salva.</p>}
        </form>
      </section>

      <section className="settings">
        <h2>Senha</h2>
        <form className="inline" onSubmit={secret.submit}>
          <label>Senha atual<input name="current" type="password" autoComplete="current-password" required /></label>
          <label>Senha nova<input name="next" type="password" autoComplete="new-password" minLength={8} required /></label>
          <button className="btn" disabled={secret.busy}>Trocar senha</button>
          {secret.error && <p className="down" role="alert">{secret.error}</p>}
          {saved === 'password' && <p className="up" role="status">Senha trocada.</p>}
        </form>
      </section>
    </>
  );
}
