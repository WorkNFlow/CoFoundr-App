import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Network, ShieldCheck, Zap } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

type AuthMode = 'login' | 'register';

function formatUsersLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  let word = 'пользователей';
  if (mod10 === 1 && mod100 !== 11) {
    word = 'пользователь';
  } else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    word = 'пользователя';
  }
  return `${count.toLocaleString('ru-RU')} ${word}`;
}

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, register } = useApp();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usersCount, setUsersCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getStats()
      .then((res) => {
        if (!cancelled && typeof res.users_count === 'number') {
          setUsersCount(res.users_count);
        }
      })
      .catch(() => {
        // Keep null fallback if backend is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isLogin = mode === 'login';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Введите корректный email');
      return;
    }

    if (password.length < 6) {
      setError('Пароль должен содержать минимум 6 символов');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const authenticatedUser = isLogin
        ? await login(trimmedEmail, password)
        : await register(trimmedEmail, password);

      if (!authenticatedUser.is_onboarded) {
        navigate('/onboarding', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Не удалось подключиться к серверу');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col lg:flex-row items-center justify-center px-4 lg:px-8 py-6 bg-background">
      <main className="w-full max-w-[440px] lg:max-w-[1040px] flex flex-col lg:grid lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Mobile Brand Header (< lg) */}
        <header className="flex lg:hidden flex-col items-center gap-3 text-center">
          <BrandLogo size="lg" />
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-md text-on-background">CoFoundr</h1>
            <p className="font-body text-body-sm text-muted-foreground">
              Поиск сооснователей и ключевых участников стартап-команд
            </p>
          </div>
        </header>

        {/* Desktop Editorial Pitch Column (lg+) */}
        <section className="hidden lg:flex lg:col-span-6 flex-col gap-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <span className="font-headline text-title-md text-on-background">CoFoundr</span>
            <span className="font-mono text-mono-sm text-primary bg-primary-container/50 border border-primary/30 px-3 py-1 rounded-full">
              v2.4
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <h1 className="font-headline text-headline-lg text-on-background text-balance">
              Собирайте сильную стартап-команду по совпадению навыков и целей
            </h1>
            <p className="font-body text-body-md text-muted-foreground max-w-[52ch] text-pretty">
              Закрытая сеть для фаундеров, разработчиков, продактов и маркетологов. Без случайных чатов — только релевантные мэтчи по стеку и стадии продукта.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-xl bg-surface border border-outline p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Network className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-surface">
                  Точный скоринг совместимости по доменам и ролям
                </span>
              </div>
              <span className="font-mono text-mono-sm text-primary tabular-nums shrink-0">
                85%+ Match
              </span>
            </div>

            <div className="rounded-xl bg-surface border border-outline p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-surface">
                  Мгновенный переход в диалог при взаимном интересе
                </span>
              </div>
              <span className="font-mono text-mono-sm text-muted-foreground tabular-nums shrink-0">
                Real-time
              </span>
            </div>

            <div className="rounded-xl bg-surface border border-outline p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-surface">
                  Активные основатели и инженеры в сети
                </span>
              </div>
              <span className="font-mono text-mono-sm text-muted-foreground tabular-nums shrink-0">
                {usersCount !== null ? usersCount.toLocaleString('ru-RU') : '—'}
              </span>
            </div>
          </div>
        </section>

        {/* Right Auth Card Column (Double Bezel) */}
        <section className="w-full lg:col-span-6 flex justify-center lg:justify-end">
          <article className="w-full max-w-[440px] rounded-3xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04] p-6 flex flex-col gap-5">
            <header className="hidden lg:flex flex-col gap-1">
              <h2 className="font-headline text-headline-md text-on-surface">Добро пожаловать</h2>
              <p className="font-body text-body-sm text-muted-foreground">
                Войдите в аккаунт или создайте профиль фаундера
              </p>
            </header>

            {/* Mode Switcher */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-background border border-outline"
              role="tablist"
              aria-label="Режим аутентификации"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-lg py-2 px-3 font-label text-label-lg transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                  isLogin
                    ? 'bg-surface-elevated border border-outline text-on-surface'
                    : 'border border-transparent text-muted-foreground hover:text-on-surface'
                }`}
              >
                Вход
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-lg py-2 px-3 font-label text-label-lg transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                  !isLogin
                    ? 'bg-surface-elevated border border-outline text-on-surface'
                    : 'border border-transparent text-muted-foreground hover:text-on-surface'
                }`}
              >
                Регистрация
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <label className="flex flex-col gap-2 w-full">
                <span className="font-label text-label-lg text-on-surface">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="founder@startup.io"
                  inputMode="email"
                  autoComplete="email"
                  className="w-full rounded-xl bg-background border border-outline px-4 py-3 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-2 w-full">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-lg text-on-surface">Пароль</span>
                  {isLogin && (
                    <button
                      type="button"
                      onClick={() => setError('Восстановление пароля доступно в следующей версии')}
                      className="font-body text-body-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                    >
                      Забыли пароль?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  className="w-full rounded-xl bg-background border border-outline px-4 py-3 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              {!isLogin && (
                <div className="rounded-xl bg-surface-elevated border border-outline px-3 py-2 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span className="font-mono text-mono-sm text-muted-foreground">
                    После создания аккаунта вы выберете роль и теги
                  </span>
                </div>
              )}

              {error && (
                <p role="alert" className="font-body text-body-sm text-destructive">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-on-primary px-5 py-3 font-label text-label-lg hover:opacity-90 active:scale-[0.96] transition-transform duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <span>{isLogin ? 'Войти в CoFoundr' : 'Создать аккаунт'}</span>
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </form>

            {/* Footer status */}
            <div className="pt-3 border-t border-outline-subtle flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-muted-foreground">
                v2.4 · BUILDER NETWORK
              </span>
              <span className="font-mono text-mono-sm text-primary tabular-nums">
                {usersCount !== null ? formatUsersLabel(usersCount) : '—'}
              </span>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
};
