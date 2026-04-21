import { type ReactNode } from 'react'

function cn(...classes: (string | undefined | false | null)[]) {
  return classes.filter(Boolean).join(' ')
}

export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-lg bg-[#E8E0D8]/70',
        className,
      )}
      style={style}
      aria-hidden
    />
  )
}

export function SkeletonText({ className, width }: { className?: string; width?: string }) {
  return (
    <Skeleton
      className={cn('h-4 rounded-md', className)}
      style={{ width: width ?? '100%' } as React.CSSProperties}
    />
  )
}

export function SkeletonCard({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm', className)}>
      {children}
    </div>
  )
}

export function SkeletonAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-16 w-16' : 'h-12 w-12'
  return (
    <Skeleton className={cn('rounded-2xl shrink-0', sizeClass)} />
  )
}

export function SkeletonBadge({ className }: { className?: string }) {
  return (
    <Skeleton className={cn('h-6 w-20 rounded-full', className)} />
  )
}
