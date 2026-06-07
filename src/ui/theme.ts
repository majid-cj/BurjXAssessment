// Minimal design tokens — neutral black + white with a lime accent, matched to the BURJX
// logo. Intentionally small: the assessment is not about UI polish (labelled inputs +
// error text suffice).

export const colors = {
  bg: '#000000',        // logo background — true black
  surface: '#101012',   // cards/sheets lifted just off black
  inputBg: '#18181B',
  border: '#2A2A2E',
  text: '#FFFFFF',      // logo wordmark — pure white
  muted: '#8C8C94',     // neutral grey (no blue tint)
  primary: '#C6F135',   // logo accent — lime/chartreuse
  primaryTint: '#22270D', // dark lime fill behind a primary border (banner, active chip)
  onPrimary: '#0A0A0A', // black text/icons on the lime
  danger: '#F6465D',
  success: '#0ECB81',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 8, md: 12 } as const;
