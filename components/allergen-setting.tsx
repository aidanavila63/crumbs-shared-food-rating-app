'use client'
// #409 (Round 156): the diner's own allergen setting, off until they turn it on. Menus from
// restaurants with an allergen chart then say what each dish contains (only what the restaurant
// checked), and fade dishes with what you avoid. Kept on this phone.
import { ALLERGENS } from '@/lib/menu-design'
import { saveAllergens } from '@/lib/allergens'
import { haptic } from '@/lib/motion'
import { Switch } from './switch'
import { useAllergens } from './use-allergens'

export function AllergenSetting() {
  const setting = useAllergens()
  return (
    <section className="surface settings-card" aria-labelledby="allergen-heading">
      <h3 id="allergen-heading" className="settings-heading">Allergens</h3>
      <div className="settings-row">
        <span>
          <span className="font-semibold">Show allergens on menus</span>
          <span className="block text-sm text-muted-foreground">On table menus from restaurants that checked their dishes. Kept on this phone.</span>
        </span>
        <Switch label="Show allergens on menus" checked={setting.on} onChange={(on) => { haptic('tap'); saveAllergens({ ...setting, on }) }} />
      </div>
      {setting.on && (
        <div className="flex flex-col gap-2">
          <span className="font-semibold">What you avoid</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="What you avoid">
            {ALLERGENS.map((a) => {
              const on = setting.avoid.includes(a)
              return (
                <button key={a} type="button" aria-pressed={on} className={`chip ${on ? 'chip-active' : ''}`}
                  onClick={() => saveAllergens({ ...setting, avoid: on ? setting.avoid.filter((x) => x !== a) : [...setting.avoid, a] })}>
                  {a}
                </button>
              )
            })}
          </div>
          <p className="m-0 text-sm text-muted-foreground">Dishes with these fade out. Always tell your server about allergies.</p>
        </div>
      )}
    </section>
  )
}
