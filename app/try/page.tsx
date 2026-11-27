import type { Metadata } from 'next'
import { TryApp } from '@/components/try-app'

// #310 (Round 122): a sample group anyone can tap around in before joining the waitlist.
export const metadata: Metadata = {
  title: 'Try Crumbs · a sample group',
  description: 'Tap around a sample Crumbs group: places, dishes, lists, deciding where to eat and plans.',
  robots: { index: false },
}

export default function Try() {
  return <TryApp />
}
