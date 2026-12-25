/** Per-material scan, physical footprint in metres and photographed reflectance treatment.
 * relief is a slope multiplier. variation is the amplitude of roughness change.
 * neutral uses an exposure-normalized grey scan as the base for a pigment.
 */
export const scans={
 porcelain:[1.20,.17,.135,false], concrete:[2,.7,.095,false],paint:[1.2,.37,.102,false],powder:[1,.29,.106,false],
 steel:[.60,.19,.12,false], wood:[1.40,.18,.115,false],epoxy:[2,.19,.19,false],rubber:[1,.73,.083,false],
 servers:[.48,1.9,.17,false],accelerators:[.48,1.4,.17,false],switches:[.48,1.6,.18,false],
 rackback:[.52,1.24,.13,false],drives:[.51,.9,.14,false],distribution:[1.05,1.1,.15,false],
 transformer:[.84,1.2,.169,false],heatexchanger:[.55,.89,.132,false],
 grime:[1,.02,.25,true],fabric:[.28,.94,.14,false],paper:[.24,.15,.127,false],grille:[.18,1.8,.17,false],asphalt:[1.6,1.4,.24,false],
 blackCeramic:[.12,.125,.087,true],pearlCeramic:[.12,.232,.08,true],iron:[.18,.29,.109,true],
 drawnCopper:[.12,.176,.115,true],lead:[.12,.38,.102,true],chrome:[.08,.155,.078,true],titan:[.14,.28,.134,true],
 plexi:[.13,.043,.163,true],frost:[.15,.208,.124,true],charcoal:[.1,.53,.093,true],nylon:[.06,1,.094,true],
 aluminum:[.22,.13,.096,true],abs:[.14,.31,.11,true],vinyl:[.22,.24,.141,true],enamel:[.4,.33,.14,true],
 grip:[.11,1,.12,true],glass:[1.4,.021,.19,true],rain:[.55,2.72,.12,false],mouse:[.41,.675,.15,true],
 chair:[.20,1.1,.114,true],hide:[.15,.62,.14,true],diamond:[.75,1.57,.136,false],ceiling:[.6,.89,.164,false],
 pigment:[.4,.58,.16,true],
 zinc:[.68,.17,.14,false], batt:[.34,.98,.096,false], mesh:[.09,1.78,.22,false],
 filter:[.27,.68,.12,false], induction:[.16,.11,.13,true],screen:[.32,.014,.135,true],
 optical:[.05,.048,.154,true],conduit:[.10,.12,.14,true],copperPipe:[.22,.26,.135,false],
 pebble:[.60,.058,.148,false],servicemetal:[1.2,.14,.14,false],packing:[.39,.46,.15,false]
} as const
export type Sheet=keyof typeof scans
export const sheets=Object.keys(scans) as Sheet[]
