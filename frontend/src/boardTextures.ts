// Board textures drawn in code: an SVG "noise" filter (feTurbulence) makes the veins of marble
// or the grain of wood, coloured with feColorMatrix. Turned into a data: URL, it becomes a CSS
// background image for the WHOLE board, so the pattern runs across squares like real stone.
// The squares on top are semi-transparent, letting the texture show through.

/**
 * @param base   colour under everything
 * @param veins  rgb (0-1) of the veins / grain
 * @param freq   noise frequency "x y" (unequal = stretched, e.g. wood grain)
 * @param gain   contrast of the veins (alpha = gain × noise − cut: higher = bolder)
 * @param cut    noise below cut/gain stays invisible, so only the "ridges" become veins
 */
function noise(base: string, veins: [number, number, number], freq: string, gain: number, cut: number,
               type: 'turbulence' | 'fractalNoise', seed: number): string {
  const [r, g, b] = veins
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='640'>`
    + `<filter id='n' x='0' y='0' width='100%' height='100%'>`
    + `<feTurbulence type='${type}' baseFrequency='${freq}' numOctaves='5' seed='${seed}' stitchTiles='stitch'/>`
    // Keep the vein colour; take the alpha from the noise's red channel (strong where the noise is high).
    + `<feColorMatrix values='0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${gain} 0 0 0 -${cut}'/>`
    + `</filter><rect width='100%' height='100%' fill='${base}'/><rect width='100%' height='100%' filter='url(#n)'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

export const TEXTURES = {
  ice: noise('#e8eff5', [0.42, 0.55, 0.68], '0.006 0.014', 3.2, 0.55, 'turbulence', 7),
  marble: noise('#efede8', [0.38, 0.38, 0.40], '0.006 0.011', 3.0, 0.55, 'turbulence', 3),
  wood: noise('#c8955c', [0.36, 0.2, 0.09], '0.003 0.09', 2.6, 0.9, 'fractalNoise', 11),
} as const

export type TextureName = keyof typeof TEXTURES
