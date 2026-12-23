/**
 * Color and styling utilities for HTML table color extraction (row + cell level) and Excel export.
 * Supports inline CSS styles, bgcolor attributes, <style> sheet rules, and semantic class names.
 */

const NAMED_COLORS: Record<string, string> = {
  red: 'FF0000',
  darkred: '8B0000',
  lightcoral: 'F08080',
  salmon: 'FA8072',
  darksalmon: 'E9967A',
  lightsalmon: 'FFA07A',
  crimson: 'DC143C',
  firebrick: 'B22222',
  pink: 'FFC0CB',
  lightpink: 'FFB6C1',
  orange: 'FFA500',
  darkorange: 'FF8C00',
  coral: 'FF7F50',
  tomato: 'FF6347',
  orangered: 'FF4500',
  gold: 'FFD700',
  yellow: 'FFFF00',
  lightyellow: 'FFFFE0',
  lemonchiffon: 'FFFACD',
  khaki: 'F0E68C',
  green: '008000',
  darkgreen: '006400',
  lightgreen: '90EE90',
  palegreen: '98FB98',
  limegreen: '32CD32',
  lime: '00FF00',
  forestgreen: '228B22',
  seagreen: '2E8B57',
  mediumseagreen: '3CB371',
  olive: '808000',
  olivedrab: '6B8E23',
  teal: '008080',
  darkcyan: '008B8B',
  cyan: '00FFFF',
  lightcyan: 'E0FFFF',
  lightblue: 'ADD8E6',
  skyblue: '87CEEB',
  blue: '0000FF',
  navy: '000080',
  purple: '800080',
  magenta: 'FF00FF',
  violet: 'EE82EE',
  plum: 'DDA0DD',
  gray: '808080',
  grey: '808080',
  lightgray: 'D3D3D3',
  lightgrey: 'D3D3D3',
  silver: 'C0C0C0',
  darkgray: 'A9A9A9',
  darkgrey: 'A9A9A9',
  whitesmoke: 'F5F5F5',
  beige: 'F5F5DC',
  mistyrose: 'FFE4E1',
  lavender: 'E6E6FA',
  honeydew: 'F0FFF0',
  aliceblue: 'F0F8FF',
  white: 'FFFFFF',
  black: '000000',
};

const SEMANTIC_HIGHLIGHTS: { regex: RegExp; hexBg: string; hexColor: string; tag: string }[] = [
  {
    regex: /(notrecommended|not-recommended|not_recommended|not\s*recommended|nrnd)/i,
    hexBg: 'FCE4D6',
    hexColor: 'C00000',
    tag: 'Not Recommended',
  },
  {
    regex: /(obsolete|deprecated|eol|end-of-life|discontinued|phaseout|phase-out)/i,
    hexBg: 'F8CBAD',
    hexColor: '833C0C',
    tag: 'Obsolete / EOL',
  },
  {
    regex: /(danger|error|critical|alert|fail|failed|table-danger|bg-red|bg-rose)/i,
    hexBg: 'FFC7CE',
    hexColor: '9C0006',
    tag: 'Danger / Error',
  },
  {
    regex: /(warning|warn|caution|pending|table-warning|bg-yellow|bg-amber|bg-orange)/i,
    hexBg: 'FFF2CC',
    hexColor: '7F6000',
    tag: 'Warning',
  },
  {
    regex: /(success|active|approved|recommended|instock|in-stock|available|table-success|bg-green|bg-emerald)/i,
    hexBg: 'C6EFCE',
    hexColor: '006100',
    tag: 'Active / Success',
  },
  {
    regex: /(info|primary|highlight|selected|table-info|bg-blue|bg-sky|bg-indigo)/i,
    hexBg: 'D9E1F2',
    hexColor: '1F4E78',
    tag: 'Highlighted',
  },
  {
    regex: /(inactive|disabled|muted|unavailable|table-secondary|table-active|bg-gray|bg-slate)/i,
    hexBg: 'E7E6E6',
    hexColor: '595959',
    tag: 'Inactive',
  },
];

export interface ParsedCssColorRule {
  hexBg?: string;
  hexColor?: string;
}

/**
 * Normalizes any color representation into 6-character uppercase HEX (without #)
 */
export function normalizeToHex(input: string | undefined | null): string | null {
  if (!input) return null;
  const clean = input.replace(/!important/gi, '').trim().toLowerCase();
  if (!clean || clean === 'transparent' || clean === 'inherit' || clean === 'initial' || clean === 'none') {
    return null;
  }

  if (NAMED_COLORS[clean]) {
    return NAMED_COLORS[clean];
  }

  const hex3Match = clean.match(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (hex3Match) {
    const [, r, g, b] = hex3Match;
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  const hex6Match = clean.match(/^#?([0-9a-f]{6})$/i);
  if (hex6Match) {
    return hex6Match[1].toUpperCase();
  }

  const hex8Match = clean.match(/^#?([0-9a-f]{6})([0-9a-f]{2})$/i);
  if (hex8Match) {
    const alpha = parseInt(hex8Match[2], 16);
    if (alpha < 10) return null;
    return hex8Match[1].toUpperCase();
  }

  const rgbMatch = clean.match(/rgba?\s*\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*([0-9.]+))?/i);
  if (rgbMatch) {
    const alpha = rgbMatch[4] !== undefined ? parseFloat(rgbMatch[4]) : 1;
    if (alpha <= 0.05) return null;
    const r = Math.min(255, parseInt(rgbMatch[1], 10));
    const g = Math.min(255, parseInt(rgbMatch[2], 10));
    const b = Math.min(255, parseInt(rgbMatch[3], 10));
    const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  return null;
}

/**
 * Extracts simple class-based background/text color definitions from inline <style> blocks
 * e.g. ".NotRecommended { background-color: #ffe0b2; }" or "tr.eol { background: red; }"
 */
export function parseStyleTagColorRules(cssTexts: string[]): Map<string, ParsedCssColorRule> {
  const map = new Map<string, ParsedCssColorRule>();
  if (!cssTexts || cssTexts.length === 0) return map;

  const combined = cssTexts
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, ''); // strip CSS comments

  const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = ruleRegex.exec(combined)) !== null) {
    const selectorGroup = match[1].trim();
    const body = match[2].trim();

    // Skip @media / @keyframes headers
    if (selectorGroup.startsWith('@')) continue;

    const bgMatch = body.match(/background(?:-color)?\s*:\s*([^;]+)/i);
    const colorMatch = body.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);

    let hexBg: string | undefined;
    if (bgMatch) {
      // Extract first valid color token (handles shorthand like "background: #fcc no-repeat")
      const tokens = bgMatch[1].trim().split(/\s+/);
      for (const tok of tokens) {
        const candidate = normalizeToHex(tok);
        if (candidate && candidate !== 'FFFFFF') {
          hexBg = candidate;
          break;
        }
      }
      if (!hexBg) {
        const full = normalizeToHex(bgMatch[1]);
        if (full && full !== 'FFFFFF') hexBg = full;
      }
    }
    const hexColor = colorMatch ? normalizeToHex(colorMatch[1]) || undefined : undefined;

    if (!hexBg && !hexColor) continue;

    // Extract class names from selector list
    const selectors = selectorGroup.split(',');
    for (const sel of selectors) {
      const classMatches = sel.match(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g);
      if (!classMatches) continue;
      // Use the last class in a simple chain (e.g., "table.x tr.NotRecommended" -> "notrecommended")
      const lastClass = classMatches[classMatches.length - 1].slice(1).toLowerCase();
      if (lastClass) {
        const existing = map.get(lastClass) || {};
        map.set(lastClass, {
          hexBg: hexBg || existing.hexBg,
          hexColor: hexColor || existing.hexColor,
        });
      }
    }
  }

  return map;
}

/**
 * Computes a readable foreground text color (dark or light) for a given hex background
 */
export function getReadableTextColor(hexBg: string): string {
  if (!hexBg || hexBg.length !== 6) return '1E293B';
  const r = parseInt(hexBg.slice(0, 2), 16);
  const g = parseInt(hexBg.slice(2, 4), 16);
  const b = parseInt(hexBg.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '1E293B' : 'FFFFFF';
}

/**
 * Evaluates HTML element class, style, bgcolor attributes, and optional parsed <style> rules
 * to determine if a color or semantic highlight applies.
 */
export function detectColorAndHighlight(
  className?: string,
  styleAttr?: string,
  bgcolorAttr?: string,
  cssRules?: Map<string, ParsedCssColorRule>
): {
  hexBg?: string;
  hexColor?: string;
  tag?: string;
  source: 'inline-style' | 'bgcolor' | 'stylesheet' | 'semantic-class' | 'none';
} {
  // 1. Direct bgcolor attribute
  if (bgcolorAttr) {
    const hex = normalizeToHex(bgcolorAttr);
    if (hex && hex !== 'FFFFFF') {
      return { hexBg: hex, tag: `Color: #${hex}`, source: 'bgcolor' };
    }
  }

  // 2. Inline style background / background-color
  if (styleAttr) {
    const bgMatch = styleAttr.match(/background(?:-color)?\s*:\s*([^;!]+)/i);
    const colorMatch = styleAttr.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/i);

    let hexBg: string | null = null;
    if (bgMatch) {
      hexBg = normalizeToHex(bgMatch[1]);
      if (!hexBg) {
        const tokens = bgMatch[1].trim().split(/\s+/);
        for (const tok of tokens) {
          const found = normalizeToHex(tok);
          if (found) {
            hexBg = found;
            break;
          }
        }
      }
    }
    const hexColor = colorMatch ? normalizeToHex(colorMatch[1]) : null;

    if (hexBg && hexBg !== 'FFFFFF') {
      // Check if class also gives a better semantic tag name
      let semanticTag: string | undefined;
      if (className) {
        for (const h of SEMANTIC_HIGHLIGHTS) {
          if (h.regex.test(className)) {
            semanticTag = h.tag;
            break;
          }
        }
      }
      return {
        hexBg,
        hexColor: hexColor || undefined,
        tag: semanticTag || `Color: #${hexBg}`,
        source: 'inline-style',
      };
    }
  }

  // 3. Semantic class matching (NotRecommended, warning, danger, etc.)
  if (className) {
    for (const h of SEMANTIC_HIGHLIGHTS) {
      if (h.regex.test(className)) {
        // Prefer exact stylesheet color if defined for this class
        let sheetBg: string | undefined;
        let sheetColor: string | undefined;
        if (cssRules) {
          for (const cls of className.split(/\s+/)) {
            const rule = cssRules.get(cls.trim().toLowerCase());
            if (rule?.hexBg && rule.hexBg !== 'FFFFFF') sheetBg = rule.hexBg;
            if (rule?.hexColor) sheetColor = rule.hexColor;
          }
        }
        return {
          hexBg: sheetBg || h.hexBg,
          hexColor: sheetColor || h.hexColor,
          tag: h.tag,
          source: sheetBg ? 'stylesheet' : 'semantic-class',
        };
      }
    }

    // 4. General <style> sheet rule lookup for non-semantic class names
    if (cssRules && cssRules.size > 0) {
      const classes = className.split(/\s+/);
      for (const cls of classes) {
        const clean = cls.trim().toLowerCase();
        if (!clean) continue;
        const rule = cssRules.get(clean);
        if (rule?.hexBg && rule.hexBg !== 'FFFFFF') {
          return {
            hexBg: rule.hexBg,
            hexColor: rule.hexColor,
            tag: cls.trim(),
            source: 'stylesheet',
          };
        }
      }
    }
  }

  return { source: 'none' };
}
