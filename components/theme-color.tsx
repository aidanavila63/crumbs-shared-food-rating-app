'use client'
// Round 153: the phone's status bar takes the app's colour. The page says light or dark by the
// phone's own setting; when Crumbs is set to Light or Dark in Settings, follow that instead.
import { useEffect } from 'react'
import { useThemePrefs } from '@/lib/theme'

export const THEME_COLOR = { light: '#F3F1EC', dark: '#111A15' }

export function ThemeColor() {
  const { theme } = useThemePrefs()
  useEffect(() => {
    const tags = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    tags.forEach((tag) => {
      const own = tag.media.includes('dark') ? THEME_COLOR.dark : THEME_COLOR.light
      tag.content = theme === 'auto' ? own : THEME_COLOR[theme]
    })
  }, [theme])
  return null
}
