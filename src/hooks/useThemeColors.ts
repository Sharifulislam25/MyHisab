import { useEffect, useState } from 'react';

export interface ThemeColors { fg: string; muted: string; border: string; card: string; elevated: string; primary: string; income: string; expense: string }

function read(): ThemeColors {
  const cs = getComputedStyle(document.documentElement);
  const c = (n: string) => `rgb(${cs.getPropertyValue(`--${n}`).trim().split(/\s+/).join(',')})`;
  return { fg: c('fg'), muted: c('muted'), border: c('border'), card: c('card'), elevated: c('elevated'), primary: c('primary'), income: c('income'), expense: c('expense') };
}

/** Resolved theme colours for SVG charts; updates when the theme changes. */
export function useThemeColors(): ThemeColors {
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setColors(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-contrast'] });
    return () => mo.disconnect();
  }, []);
  return colors;
}
