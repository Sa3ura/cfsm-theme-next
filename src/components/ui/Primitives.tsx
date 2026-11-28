import React from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function Card({
  className,
  blur = true,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { blur?: boolean }) {
  return (
    <div
      data-slot="card"
      data-blur-card={blur ? 'true' : undefined}
      className={cn('rounded-xl border bg-card text-card-foreground shadow-sm', className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function Badge({
  className,
  variant = 'secondary',
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default' | 'secondary' | 'outline' }) {
  const styles =
    variant === 'default'
      ? 'bg-primary text-primary-foreground border-transparent'
      : variant === 'outline'
        ? 'border-border text-foreground bg-transparent'
        : 'bg-secondary text-secondary-foreground border-transparent'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
        styles,
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

export function Button({
  className,
  variant = 'outline',
  size = 'default',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'default' | 'sm' | 'icon'
}) {
  const v =
    variant === 'default'
      ? 'bg-primary text-primary-foreground hover:opacity-90 border-transparent'
      : variant === 'ghost'
        ? 'border-transparent bg-transparent hover:bg-accent text-foreground'
        : 'border-border bg-card hover:bg-accent text-foreground'
  const s = size === 'icon' ? 'h-8 w-8 p-0' : size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-9 px-3.5 text-sm'
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none',
        v,
        s,
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Switch({
  checked,
  onCheckedChange,
  id
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  id?: string
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors',
        checked ? 'bg-primary' : 'bg-muted-foreground/30'
      )}
    >
      <span
        className={cn(
          'pointer-events-none block h-4 w-4 rounded-full bg-background shadow-sm transition-transform',
          checked ? 'translate-x-4' : 'translate-x-0'
        )}
      />
    </button>
  )
}
