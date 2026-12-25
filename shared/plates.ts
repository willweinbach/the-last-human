/** Photographed manufactured faces. No text is re-typeset when it belongs to the photograph.
 * The same imagery is sampled for the browser, Cycles and the reflection volumes.
 */
export const PRINT=128
export const plates=[
 'caseA02','caseB02','dirShift','dirPlant','dirArchive','dirCompute',
 'caseA01','caseB01','caseA03','caseB03','wallService','wallGuard','wallBreaker','wallRiser',
 'roomsOne','roomsTwo','rack21','rack1','rack7','rack13','rack19','annunciator','warningSet',
 'longNote','heldNote','fixNote','juneArt'
] as const
export type Plate=typeof plates[number]
