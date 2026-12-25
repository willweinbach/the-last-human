/** Per-material scan, physical footprint in metres and photographed reflectance treatment.
 * relief is a slope multiplier. variation is the amplitude of roughness change.
 * neutral uses an exposure-normalized grey scan as the base for a pigment.
 */
export const scans={
 porcelain:[1.20,.17,.135,false], concrete:[2,.7,.095,false],paint:[1.2,.37,.102,false],powder:[1,.29,.106,false],
 steel:[.60,.19,.12,false], wood:[1.40,.18,.115,false],epoxy:[2,.19,.19,false],rubber:[1,.73,.083,false],
 servers:[.48,.52,.107,false],accelerators:[.48,.528,.113,false],switches:[.48,.55,.116,false],
 rackback:[.52,.6,.122,false],drives:[.51,.48,.112,false],distribution:[1.05,1.1,.15,false],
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
 pebble:[.60,.058,.148,false],servicemetal:[1.2,.14,.14,false],packing:[.39,.46,.15,false],
 fingerprint:[.18,.024,.26,true],swirls:[.24,.092,.18,true],ventDust:[.34,.23,.14,true],
 casting:[.36,.515,.168,false],scuff:[1.28,.162,.27,true],residue:[.42,.15,.157,false],
 clothTape:[.08,.487,.158,true],copperBraid:[.04,.69,.135,false],rubberBoot:[.044,.52,.125,true],
 ribbon:[.041,.41,.126,false],varnish:[.16,.141,.147,true],joist:[.65,.486,.145,false],
 vaultDrives:[.48,.46,.125,false],patchframe:[.48,.475,.14,false],powerShelf:[.48,.48,.115,false],
 cooling:[.48,.51,.137,false],busbar:[.51,.494,.13,false],circuitBoard:[.51,.615,.158,false],
 airBank:[.16,.542,.136,false],patchRear:[.49,.435,.129,false],
 coffee:[.09,.081,.21,false],mug:[.14,.15,.118,false],mechanic:[.26,.47,.135,true],
 repairCloth:[.16,.88,.109,false],sticking:[.08,.37,.113,false],keycap:[.03,.12,.19,true],
 jacket:[.21,.65,.152,true],foam:[.03,.88,.128,true],carry:[.019,.63,.122,true],
 foil:[.32,.594,.163,false],floorWear:[1.4,.11,.22,true],matting:[.47,.77,.15,false]
} as const
export type Sheet=keyof typeof scans
export const sheets=Object.keys(scans) as Sheet[]
