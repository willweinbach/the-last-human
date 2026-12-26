/** Photographed manufactured faces. No text is re-typeset when it belongs to the photograph.
 * The same imagery is sampled for the browser, Cycles and the reflection volumes.
 */
export const PRINT=128
export const plates=[
 'wallService','wallGuard','wallBreaker','wallRiser',
 'longNote','heldNote','fixNote','juneArt',
 'readerPad','capsuleLabel',
 'order041','consentForm','tapeSpines','shiftLog',
 'servicePass','feedMeter','deskForms','testNote','dutyCard','deskPhoto','hearingStub','shelfFiles','streetGrid','meal','crewWall',
 'baySkin','bayPerforated','bayLoops','steelDoor','wiringBay','gearDoor','oilScuff',
 'gaugeFace','serviceKeycaps','coffeeRings','talkPanel','deskRear','phoneShell','counterTop','pocketDetail',
 'serviceDocket','siltMat','caseWeave','lampPrism','plinthRub','fingerCap',
 'printerShell','beveragePanel','lockerSkin','workPad','shiftSlip','multiFace','kickWear','thermalVest','copperLug','bagShell','counterForms','reelCan',
 'vaultGpuA','vaultGpuB','vaultCache','vaultPowerDoor','vaultLedger',
 'sledFront','bladeMesh','powerModule','cduBacking','fanRotor',
 'repairBlue','repairMask','repairDrive','repairShield',
 'ductFold','irisGlass','cameraPlate','breakerDoor','breakerDuct','riserBack','serviceWing','serviceKick',
 'clothSpines','foldEdges','derwent','wetTracks',
 'vaultBack','vaultFeed','handlingMarks','rubberWear','dutySlip','chairWear','caseScratch',
 'perfoZinc','loomStand',
 'outletFace','outletMould',
 'paperFeed','phoneGrip','repairSide','repairPsu','repairSkin','repairFloor','repairBillet','repairGrip','repairCase',
 'socketDetail','copperBrick','inletBank','rackStile','rackBezel','louverReturn','portBank',
 'socketAqua',
 'cartonKraft','cleanPad','saltRice','satchelLeather','laptopLid','digitizer','baggageSlip',
 'lightCell','turningLens','controlFacet','pocketWear','walkPlate','doorPorcelain',
 'vaultPad','vaultBumper','vaultFace','hubEnamel','hubRails','hubPlate','hubCuTrace','hubLaminate','hubFoot',
 'repairDust','repairCover','repairMould','repairCups','returnPerforation',
 'rackScrews','rackLibrary','libraryDeck','rectifierSlim'
] as const
export type Plate=typeof plates[number]
