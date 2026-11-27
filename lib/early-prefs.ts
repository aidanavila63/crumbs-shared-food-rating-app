// Plain (server-safe) module: inlined into <head> by app/layout.tsx.
/**
 * Runs before the page paints (inlined in <head>) so a saved theme, accent, text size, accessibility setting or
 * "animations off" never flashes the default first.
 */
export const EARLY_PREFS_SCRIPT = `try{var t=JSON.parse(localStorage.getItem('crumbs-theme')||'{}'),r=document.documentElement;if(t.theme==='light'||t.theme==='dark')r.dataset.theme=t.theme;if(t.accent&&t.accent!=='plum')r.dataset.accent=t.accent;if(t.text&&t.text!=='default')r.dataset.text=t.text;['bold','contrast','solid','underline','readable','saver'].forEach(function(f){if(t[f])r.dataset[f]='on'});var m=JSON.parse(localStorage.getItem('crumbs-motion')||'{}');r.dataset.motion=m.animations===false?'off':'on'}catch(e){}`
