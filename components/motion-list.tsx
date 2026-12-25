'use client'
import { useListMotion } from '@/lib/use-list-motion'

/** A plain box whose rows glide when they move and fade in when they're new. */
export function MotionList({ ids, className, children }: { ids: string[]; className?: string; children: React.ReactNode }) {
  const ref = useListMotion<HTMLDivElement>(ids.join())
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
