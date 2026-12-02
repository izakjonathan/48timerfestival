export const sectionColors = {
  '#ff533d': 'Coral',
  '#f43372': 'Pink',
  '#fff642': 'Yellow',
  '#47c2c3': 'Turquoise',
  '#222453': 'Dark blue',
};

const isHexColor = color => typeof color === 'string' && /^#[0-9a-f]{6}$/.test(color);

export function validCustomColors(colors) {
  return Array.isArray(colors) && new Set(colors).size === colors.length &&
    colors.every(color => isHexColor(color) && !Object.hasOwn(sectionColors, color));
}

export function brandColorChoices(customColors = []) {
  return { ...sectionColors, ...Object.fromEntries(customColors.map(color => [color, color.toUpperCase()])) };
}

export const sectionColorRoles = {
  content: 'Content color',
  buttonBackground: 'Button background',
  buttonText: 'Button text color',
};

export const sectionDetailColors = {
  sponsorLogo: { label: 'Sponsor logo color' },
  pressTile: { label: 'Press logo tile background', variable: '--fn-press-tile' },
  formPanel: { label: 'Form panel background', variable: '--fn-form-panel' },
  formField: { label: 'Field background', variable: '--fn-form-field' },
  formFieldText: { label: 'Field text color', variable: '--fn-form-field-text' },
  formBorder: { label: 'Form and field border color', variable: '--fn-form-border' },
  formAccent: { label: 'Checkbox color', variable: '--fn-form-accent' },
};

export const navigationColorRoles = {
  languageBackground: 'Background color',
  languageActiveBackground: 'Selected language background',
  languageText: 'Text color',
  menuIcon: 'Icon color',
};

export function validNavigationColors(edits, colors) {
  return Object.entries(edits).every(([role, color]) =>
    Object.hasOwn(navigationColorRoles, role) && typeof color === 'string' && Object.hasOwn(colors, color)
  );
}

export function validSectionAppearance(appearance, colors = sectionColors, detailRoles = []) {
  return appearance && typeof appearance === 'object' && !Array.isArray(appearance) &&
    Object.entries(appearance).every(([role, color]) =>
      (Object.hasOwn(sectionColorRoles, role) || detailRoles.includes(role)) && typeof color === 'string' && Object.hasOwn(colors, color)
    );
}

export function sectionColorStyle(appearance = {}) {
  const {content, buttonBackground, buttonText, formPanel} = appearance;
  const detail = Object.entries(sectionDetailColors)
    .filter(([role, { variable }]) => variable && appearance[role])
    .map(([role, { variable }]) => [variable, appearance[role]]);

  return {
    ...(content ? {color: content, '--fn-section-content': content} : {}),
    ...(buttonBackground ? {'--fn-section-button-bg': buttonBackground} : {}),
    ...(buttonText ? {'--fn-section-button-text': buttonText} : {}),
    ...Object.fromEntries(detail),
    ...(formPanel ? {'--fn-registration-padding': 'clamp(18px, 4vw, 40px)'} : {}),
  };
}

export function paletteContrast(first, second) {
  if (!isHexColor(first) || !isHexColor(second)) return null;
  const luminance = color => [1, 3, 5].reduce((total, start, index) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    const linear = channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    return total + linear * [.2126, .7152, .0722][index];
  }, 0);
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

export const fontRoles = {
  h1: { label: 'H1 · Main headings', defaultFamily: 'Fjalla One', lineHeight: 1.12, letterSpacing: .005 },
  h2: { label: 'H2 · Subheadings', defaultFamily: 'Fjalla One', lineHeight: 1.2, letterSpacing: .01 },
  buttons: { label: 'Buttons and menu links', defaultFamily: 'Fjalla One', lineHeight: 1.18, letterSpacing: .025 },
  body: { label: 'Body text', defaultFamily: 'Noto Sans', lineHeight: 1.6, letterSpacing: 0 },
};

const weights = (min, max) => Array.from({ length: (max - min) / 100 + 1 }, (_, index) => min + index * 100);

// Available upright weights and whether Google Fonts also supplies an italic face.
export const googleFonts = {
  'Anton': { weights: [400] },
  'Archivo Black': { weights: [400] },
  'Bebas Neue': { weights: [400] },
  'Archivo': { weights: weights(100, 900), italic: true },
  'Barlow Condensed': { weights: weights(100, 900), italic: true },
  'Bricolage Grotesque': { weights: weights(200, 800) },
  'DM Sans': { weights: weights(100, 900), italic: true },
  'Fjalla One': { weights: [400] },
  'Inter': { weights: weights(100, 900), italic: true },
  'Lexend': { weights: weights(100, 900) },
  'Manrope': { weights: weights(200, 800) },
  'Montserrat': { weights: weights(100, 900), italic: true },
  'Noto Sans': { weights: weights(100, 900), italic: true },
  'Oswald': { weights: weights(200, 700) },
  'Outfit': { weights: weights(100, 900) },
  'Playfair Display': { weights: weights(400, 900), italic: true },
  'Roboto': { weights: weights(100, 900), italic: true },
  'Rubik': { weights: weights(300, 900), italic: true },
  'Source Sans 3': { weights: weights(200, 900), italic: true },
  'Space Grotesk': { weights: weights(300, 700) },
  'Work Sans': { weights: weights(100, 900), italic: true },
};

export const typographyLimits = {
  sizeScale: { min: .85, max: 1.25 },
  lineHeight: { min: .85, max: 2.5 },
  letterSpacing: { min: -.1, max: .25 },
};

export function resolveTypography(role, choices = {}, typography = {}) {
  const defaults = fontRoles[role];
  const family = Object.hasOwn(googleFonts, choices[role]) ? choices[role] : defaults.defaultFamily;
  const settings = typography[role] ?? {};
  const available = googleFonts[family].weights;
  const weight = available.includes(settings.weight) ? settings.weight : 400;
  return {
    family, weight, sizeScale: settings.sizeScale ?? 1,
    lineHeight: settings.lineHeight ?? defaults.lineHeight,
    letterSpacing: settings.letterSpacing ?? defaults.letterSpacing,
  };
}

export function validTypography(choices, typography) {
  return Object.entries(typography).every(([role, settings]) => {
    if (!Object.hasOwn(fontRoles, role) || !settings || typeof settings !== 'object' || Array.isArray(settings)) return false;
    const { family } = resolveTypography(role, choices);
    return Object.entries(settings).every(([key, value]) => {
      if (key === 'weight') return googleFonts[family].weights.includes(value);
      const limits = typographyLimits[key];
      return Object.hasOwn(typographyLimits, key) && Number.isFinite(value) && value >= limits.min && value <= limits.max;
    });
  });
}

export const fontSlug = family => family.toLowerCase().replaceAll(' ', '-');

export function fontSettings(choices = {}, typography = {}) {
  const roles = Object.fromEntries(Object.keys(fontRoles).map(role => [role, resolveTypography(role, choices, typography)]));
  const families = new Set(Object.values(roles).map(role => role.family));
  return {
    hrefs: [...families].map(family => '/festival-fonts/' + fontSlug(family) + '/index.css'),
    css: ':root{' + Object.entries(roles).map(([role, settings]) =>
      '--festival-font-' + role + ':"' + settings.family + '";' +
      '--festival-weight-' + role + ':' + settings.weight + ';' +
      '--festival-size-' + role + ':' + settings.sizeScale + ';' +
      '--festival-line-height-' + role + ':' + settings.lineHeight + ';' +
      '--festival-letter-spacing-' + role + ':' + settings.letterSpacing + 'em;'
    ).join('') + '}',
  };
}
