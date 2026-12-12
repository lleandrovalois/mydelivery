import React, { useState } from 'react';
import { Store, AlertCircle, LogIn, Eye, EyeOff } from 'lucide-react';
import { api } from '../services/api.ts';
import { PublicBranding } from '../types/index.ts';

interface LoginScreenProps {
  branding: PublicBranding;
  onLoginSuccess: (user: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ branding, onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      onLoginSuccess(res.user || username.trim());
    } catch (err: any) {
      setError(err?.message || 'Usuário ou senha incorretos.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-offwhite flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-warmborder p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-chocolate-700 to-caramel-600 flex items-center justify-center shadow-lg shadow-chocolate-700/20 text-white">
            <Store className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-chocolate-900">{branding.nomeLoja}</h1>
          <p className="text-xs text-stone-500">
            {branding.subtituloLoja || 'Área restrita para gestão de pedidos, cozinha e atendimento WhatsApp'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-username" className="text-xs font-bold text-stone-600 block mb-1">
              Usuário
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
              placeholder="Digite seu usuário"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="text-xs font-bold text-stone-600 block mb-1">
              Senha
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                placeholder="Digite sua senha"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-2.5 p-1 text-stone-400 hover:text-stone-600"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-xl bg-chocolate-700 hover:bg-chocolate-800 disabled:opacity-60 text-white text-sm font-bold shadow-md transition-all"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Entrando...' : 'Entrar no Painel'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
