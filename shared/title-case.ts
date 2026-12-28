const words = /[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/gu
const minor = /^(a|an|and|as|at|but|by|for|in|nor|of|on|or|the|to|via|vs|yet)$/
const abbreviations = /^(AI|AIs|DC|GPU|HD|ID|MW|UI|USB|VHF)$/

export function titleCase(value: string) {
  const count = value.match(words)?.length ?? 0
  let index = 0
  return value.replace(words, (word: string, offset: number) => {
    const edge = index++ === 0 || index === count || /[:/·–—]\s*$/.test(value.slice(0, offset))
    if (abbreviations.test(word) || /\d|\p{Ll}\p{Lu}/u.test(word)) return word
    const lower = word.toLowerCase()
    return !edge && minor.test(lower) ? lower : lower[0].toUpperCase() + lower.slice(1)
  })
}
