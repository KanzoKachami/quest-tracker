'use client'
import { useFormStatus } from 'react-dom'

export function SubmitButton({ children, pendingText = 'Думаю…', className = '', name, value }: {
  children: React.ReactNode
  pendingText?: string
  className?: string
  name?: string
  value?: string
}) {
  const { pending } = useFormStatus()
  return (
    <button name={name} value={value} disabled={pending} className={`${className} disabled:opacity-60`}>
      {pending ? pendingText : children}
    </button>
  )
}
