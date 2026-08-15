/* Derives Penpot library assets (colors + typographies) from the kit's
 * shared tokens, plus the lookup maps used to link generated shapes back to
 * those assets so editing a library color/typography updates every
 * component that uses it. */

import { fontVariant, typographyKey } from './to-penpot.mjs';

const uuid = () => crypto.randomUUID();

const WEIGHT_NAME = { 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold' };

/**
 * One library color per unique hex value in the kit's `T` token table
 * (some names like `white`/`surface` share a hex, so they collapse onto a
 * single asset). Returns the add-color payload list and a hex -> id map
 * used to attach fillColorRefId/strokeColorRefId to shapes.
 */
export function buildColorAssets(T) {
  const list = [];
  const idByHex = new Map();
  for (const [name, value] of Object.entries(T)) {
    if (typeof value !== 'string') continue;
    const hex = value.toUpperCase();
    if (idByHex.has(hex)) continue;
    const id = uuid();
    idByHex.set(hex, id);
    list.push({ id, name, path: '', color: hex, opacity: 1 });
  }
  return { list, idByHex };
}

export function colorChanges(colorAssets) {
  return colorAssets.list.map((color) => ({ type: 'add-color', color }));
}

/**
 * Turns a key -> usage-count map (built by scanning every recorded text
 * shape) into a curated typography scale: only styles used at least
 * `minUses` times become library assets, so the panel stays a scale instead
 * of 50-odd one-off headline sizes. Returns the add-typography payload list
 * and a key -> id map for linking text shapes.
 */
export function buildTypographyAssets(usageByKey, { minUses = 5 } = {}) {
  const entries = [...usageByKey.entries()]
    .filter(([, count]) => count >= minUses)
    .sort((a, b) => {
      const [sizeA, weightA] = a[0].split('|').map(Number);
      const [sizeB, weightB] = b[0].split('|').map(Number);
      return sizeA - sizeB || weightA - weightB;
    });

  const list = [];
  const idByTuple = new Map();
  const usedNames = new Map();
  for (const [key] of entries) {
    const [size, weight, lineHeight, letterSpacing] = key.split('|');
    const variant = fontVariant(weight);
    let name = `Text/${size} ${WEIGHT_NAME[Number(weight)] || weight}`;
    const dupes = usedNames.get(name) || 0;
    usedNames.set(name, dupes + 1);
    if (dupes) name += ` (${dupes + 1})`;

    const id = uuid();
    idByTuple.set(key, id);
    list.push({
      id,
      name,
      path: '',
      fontId: 'sourcesanspro',
      fontFamily: 'sourcesanspro',
      fontVariantId: variant.id,
      fontSize: size,
      fontStyle: 'normal',
      fontWeight: variant.weight,
      lineHeight,
      letterSpacing,
      textTransform: 'none'
    });
  }
  return { list, idByTuple };
}

export function typographyChanges(typographyAssets) {
  return typographyAssets.list.map((typography) => ({ type: 'add-typography', typography }));
}

/** Scan every recorded shape tree for text nodes and count typography keys. */
export function collectTypographyUsage(roots) {
  const usage = new Map();
  const walk = (shape) => {
    if (shape.kind === 'text') {
      const key = typographyKey(shape);
      usage.set(key, (usage.get(key) || 0) + 1);
    }
    for (const child of shape.children || []) walk(child);
  };
  for (const root of roots) walk(root);
  return usage;
}
