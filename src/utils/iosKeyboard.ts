/**
 * iOS (especially Home Screen web apps) sometimes leaves an input "focused" without
 * showing the keyboard; tapping it again then does nothing. When the user taps an
 * input that already has focus, blur and refocus it inside the tap so iOS opens the keyboard.
 */
export function installIOSKeyboardFix() {
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIOS) return;
  document.addEventListener('touchend', (e) => {
    const el = e.target as HTMLElement | null;
    if (!el || !el.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea')) return;
    if (document.activeElement === el) {
      (el as HTMLInputElement).blur();
      (el as HTMLInputElement).focus();
    }
  }, { passive: true });
}
