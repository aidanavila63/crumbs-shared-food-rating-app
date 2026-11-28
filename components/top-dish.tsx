'use client'
// #372 (Round 143): a restaurant's top dish on Crumbs, once members of 3 or more groups rate it
// 4.2 or better. On the place page, for everyone.
import { useEffect, useState } from 'react'

type TopDish = { name: string; score: number; groups: number }

export function TopDishChip({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [dish, setDish] = useState<TopDish | null>(demo ? { name: 'Tonkotsu', score: 4.7, groups: 5 } : null)
  useEffect(() => {
    if (demo || !restaurantId) return
    let live = true
    supabase.rpc('restaurant_top_dish', { target: restaurantId }).then(({ data }: any) => live && setDish(data ?? null))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  if (!dish) return null
  return (
    <p className="top-dish">
      <span aria-hidden="true">🏆</span>
      <span>
        <strong>Top dish on Crumbs:</strong> {dish.name} · {dish.score.toFixed(1)} from {dish.groups} groups
      </span>
    </p>
  )
}
