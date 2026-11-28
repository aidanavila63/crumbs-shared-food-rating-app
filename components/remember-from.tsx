'use client'
// #386 (Round 147): keep the "Bring a group" link's group while someone signs up.
import { useEffect } from 'react'
import { rememberGroupFrom } from '@/lib/group-from'

export function RememberGroupFrom() {
  useEffect(() => {
    rememberGroupFrom(new URLSearchParams(window.location.search).get('from'))
  }, [])
  return null
}
