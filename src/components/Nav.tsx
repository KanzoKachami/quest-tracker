import Link from 'next/link'

const LINKS = [
  ['/', 'Шаг'],
  ['/quests', 'Квесты'],
  ['/goals', 'Цели'],
  ['/chronicle', 'Летопись'],
  ['/triage', 'Разбор'],
  ['/profile', 'Профиль'],
] as const

export function Nav({ active }: { active: string }) {
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto pb-1 text-sm">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href}
          className={`shrink-0 rounded-full px-3 py-1.5 ${active === href ? 'bg-yellow-400 font-semibold text-zinc-950' : 'bg-zinc-900 text-zinc-400'}`}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
