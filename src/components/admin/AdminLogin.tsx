import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { AuthStatus } from '../../types/store';
import { apiFetch } from '../../utils/api';

interface AdminLoginProps {
  authStatus: AuthStatus;
  onAuthenticated: (username: string) => void;
  onBackToStore: () => void;
}

export function AdminLogin({
  authStatus,
  onAuthenticated,
  onBackToStore,
}: AdminLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isBootstrap = authStatus.needsBootstrap;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (isBootstrap) {
      if (username.trim().length < 3) {
        setError('Informe um nome de usuário com pelo menos 3 caracteres.');
        return;
      }
      if (password.length < 8) {
        setError('A senha deve ter no mínimo 8 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('A confirmação de senha não confere.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = isBootstrap ? '/api/auth/bootstrap' : '/api/auth';
      const payload = isBootstrap
        ? { username, password }
        : { action: 'login', username, password };

      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        username?: string;
        error?: string;
      };

      if (!res.ok || !data.username) {
        setError(data.error || 'Não foi possível validar o acesso.');
      } else {
        onAuthenticated(data.username);
      }
    } catch {
      setError('Erro de comunicação com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E8DFD1] p-7 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voltar para a loja</span>
          </button>

          <div className="flex items-center gap-2.5 pt-2">
            <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/40 flex items-center justify-center text-[#D97706]">
              {isBootstrap ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#1F1C18]">
                {isBootstrap ? 'Primeiro Acesso ao Painel' : 'Acesso Administrativo'}
              </h1>
              <p className="text-xs text-[#6E6559]">
                {isBootstrap
                  ? 'Crie a senha inicial do proprietário da loja'
                  : 'Sessão protegida por cookie seguro (HttpOnly)'}
              </p>
            </div>
          </div>
        </div>

        {isBootstrap && (
          <div className="rounded-xl bg-[#F0F9FF] border border-[#0284C7]/25 p-3.5 text-xs text-[#1F1C18] leading-relaxed flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Nenhuma senha administrativa foi definida ainda neste ambiente. Defina o usuário e a senha iniciais ou configure <code className="bg-white px-1 rounded">ADMIN_PASSWORD</code> nas variáveis de ambiente.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {(isBootstrap || authStatus.envHasUsername) && (
            <div>
              <label htmlFor="admin-username" className="block text-sm font-medium text-[#1F1C18] mb-1">
                Usuário ou e-mail
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={isBootstrap ? 'Ex.: admin ou seu e-mail' : 'Seu usuário'}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="admin-password" className="block text-sm font-medium text-[#1F1C18]">
                {isBootstrap ? 'Nova senha (mínimo 8 caracteres)' : 'Senha administrativa'}
              </label>
              {!isBootstrap && (
                <button
                  type="button"
                  onClick={() => setShowForgotHelp((prev) => !prev)}
                  className="text-xs font-medium text-[#0284C7] hover:underline whitespace-nowrap shrink-0"
                >
                  Esqueci a senha
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={isBootstrap ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite a senha do painel"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6E6559] hover:text-[#1F1C18]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!isBootstrap && showForgotHelp && (
            <div className="rounded-xl bg-[#F0F9FF] border border-[#0284C7]/25 p-3.5 text-xs text-[#1F1C18] leading-relaxed space-y-2">
              <p className="font-semibold text-[#0369A1]">Como redefinir a senha com segurança</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>No painel da <strong>Vercel</strong>, acesse <strong>Settings &gt; Environment Variables</strong>.</li>
                <li>Atualize o valor de <code className="bg-white px-1 rounded">ADMIN_PASSWORD</code>.</li>
                <li>Faça um novo deploy para aplicar a nova senha.</li>
              </ol>
            </div>
          )}

          {isBootstrap && (
            <div>
              <label htmlFor="admin-confirm-password" className="block text-sm font-medium text-[#1F1C18] mb-1">
                Confirmar senha
              </label>
              <input
                id="admin-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
              />
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white font-semibold text-sm transition-colors"
          >
            {loading
              ? 'Verificando...'
              : isBootstrap
                ? 'Salvar senha inicial e entrar'
                : 'Entrar no painel'}
          </button>
        </form>
      </div>
    </div>
  );
}
