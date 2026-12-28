import {GlobalFonts} from '@napi-rs/canvas'
import {fileURLToPath} from 'node:url'

const faces = {
  anton: 400,
  'barlow-condensed': 600,
  'bebas-neue': 400,
  'chakra-petch': 600,
  'ibm-plex-mono': 500
}

export function registerLevelFonts() {
  for (const [family, weight] of Object.entries(faces)) {
    const asset = new URL(`../../node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`, import.meta.url)
    if (!GlobalFonts.registerFromPath(fileURLToPath(asset), family)) {
      throw new Error(`Could not load the lettering font ${family}`)
    }
  }
}
