import { Nav } from '@/components/Nav'
import { ImportClient } from './ImportClient'

export const maxDuration = 60

export default function ImportPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Импорт из Trello</h1>
      <Nav active="" />
      <ol className="mb-5 list-decimal space-y-1 pl-5 text-sm text-zinc-400">
        <li>Trello → доска → меню «…» → Печать, экспорт и публикация → Экспорт в JSON</li>
        <li>Загрузи файл сюда и выбери, что это за доска</li>
      </ol>
      <ImportClient />
    </div>
  )
}
