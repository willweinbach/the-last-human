// Only for matching. The caption, quote offsets and radio receipt must use
// the actual transmission. Keep the leading zero so “forty one” alone (a
// duration, for example) cannot name a file.
const spoken=/\b(?:(?:zero|oh|o|0)[\s‐‑-]+(?:41|(?:four|forty|4)[\s‐‑-]+(?:one|1))|04[\s‐‑-]+(?:one|1))\b/gi
export const normalizeCaseNumber=(line:string)=>line.replace(spoken,'041')
