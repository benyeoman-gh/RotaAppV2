/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    text: '#253b39',
    tint: '#28645c',
    background: '#f4f5ef',
    foreground: '#253b39',
    card: '#fffefa',
    cardForeground: '#253b39',
    primary: '#28645c',
    primaryForeground: '#fffefa',
    secondary: '#e7eee8',
    secondaryForeground: '#294d47',
    muted: '#e9ece6',
    mutedForeground: '#596c67',
    accent: '#dce8e1',
    accentForeground: '#294d47',
    destructive: '#9a4038',
    destructiveForeground: '#fffefa',
    border: '#d4ddd5',
    input: '#b9c9c0',
    surfaceWarm: '#f1e9dc',
    highlight: '#84572f',
    shiftEarly: '#3478b8',
    shiftMid: '#3f875b',
    shiftMiddle: '#a87614',
    shiftLate: '#ad4f48',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 8,
};

export default colors;
