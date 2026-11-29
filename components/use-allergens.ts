'use client'
import { useSyncExternalStore } from 'react'
import { readAllergens, serverAllergens, subscribeAllergens } from '@/lib/allergens'

/** #409: the diner's allergen setting on this phone (off on the server). */
export const useAllergens = () => useSyncExternalStore(subscribeAllergens, readAllergens, serverAllergens)
