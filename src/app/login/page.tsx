import { signIn } from '../actions'

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <div className="pt-20">
      <div className="mb-8 text-center">
        <div className="text-6xl font-black text-yellow-400">?</div>
        <h1 className="mt-2 text-2xl font-bold">Квест-трекер</h1>
      </div>
      <form action={signIn} className="space-y-3">
        <input name="email" type="email" required placeholder="Email" autoComplete="email"
          className="w-full rounded-xl bg-zinc-900 px-4 py-3 outline-none ring-1 ring-zinc-800 focus:ring-yellow-400" />
        <input name="password" type="password" required placeholder="Пароль" autoComplete="current-password"
          className="w-full rounded-xl bg-zinc-900 px-4 py-3 outline-none ring-1 ring-zinc-800 focus:ring-yellow-400" />
        {searchParams.error && <p className="text-sm text-red-400">Неверный email или пароль</p>}
        <button className="w-full rounded-xl bg-yellow-400 py-3 font-semibold text-zinc-950 active:scale-[0.98]">
          Войти
        </button>
      </form>
    </div>
  )
}
