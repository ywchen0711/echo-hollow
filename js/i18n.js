// Two languages: 中文 and English. The browser's language picks one at first; the button on the title screen
// switches, and the choice is remembered. L(x) gives x in the current language when x is a { zh, en } pair.
export let LANG = (() => {
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'zh' || q === 'en') return q; const s = localStorage.getItem('echo_lang'); if (s === 'zh' || s === 'en') return s; } catch (e) {}
  return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
})();
export const L = (o) => (o == null || typeof o === 'string' ? o : o[LANG] ?? o.zh);
export function setLang(l) { LANG = l; try { localStorage.setItem('echo_lang', l); } catch (e) {} applyStatic(); }
// the page's fixed words: every element with data-en carries its English, its Chinese is kept on first sight
export function applyStatic() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-Hant' : 'en';
  for (const el of document.querySelectorAll('[data-en]')) { if (el.dataset.zh == null) el.dataset.zh = el.textContent; el.textContent = LANG === 'en' ? el.dataset.en : el.dataset.zh; }
}
