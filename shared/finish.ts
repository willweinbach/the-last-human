import {isPrint,sheetID,sheetIndex} from './surface-id.ts'
/** A genuine second scan for every surface. The colour scan determines pigment
 * and relief. This independent film carries handling, polishing and fibre wear.
 * Values are field width in metres and peak change in perceptual roughness. */
import {sheets,type Sheet} from './library.ts'
import {plates,PRINT,type Plate} from './plates.ts'
import {ACTOR,AMBIENT,DISPLAY,LETTERS,SKY,TAPE,WINDOW} from './level.ts'
export type Finish={image:Sheet,span:number,strength:number}
export type MaterialKey=Sheet|Plate
const finishes=new Map<MaterialKey,Finish>()
function use(image:Sheet,span:number,strength:number,names:MaterialKey[]){
 for(const name of names){
  if(image===name||finishes.has(name))throw Error('Ambiguous finish for '+name)
  finishes.set(name,{image,span,strength})
 }
}
// Floor polish follows traffic. At lower angles the scuff track is visible in the reflected luminaires.
use('floorWear',1.47,.135,['groundSlate','porcelain','epoxy','pebble','diamond','matting','oilScuff','asphalt'])
use('scuff',.635,.096,['floorWear','rubber','paint','zinc','pigment','lead','packing','tripPatina','wallGuard','deskWear','intakeStone'])
use('grime',.89,.085,['concrete','batt','ceiling','scuff','joist','ventDust'])
use('ventDust',.328,.098,['servers','accelerators','switches','rackback','drives','distribution','transformer','heatexchanger','grille','mesh','filter','vaultDrives','patchframe','powerShelf','cooling','busbar','airBank','patchRear','bayPerforated','bayLoops','wiringBay','dustJacket','deskRear'])
use('swirls',.224,.088,['steel','blackCeramic','iron','drawnCopper','chrome','titan','aluminum','induction','copperPipe','servicemetal','casting','copperBraid','foil','brassPull','annealed','wallRiser','wallService','wallBreaker'])
use('fingerprint',.185,.101,['plexi','glass','screen','optical','keycap','swirls','vinyl','mug','readerPad','serviceKeycaps','talkPanel','phoneShell','feedMeter','gaugeFace'])
use('varnish',.237,.079,['wood','circuitBoard','mouse','beechDesk','counterTop','pearlCeramic'])
use('rubberBoot',.096,.076,['grip','conduit','abs','ribbon','chair','hide','mechanic','fingerprint','grime'])
use('nylon',.092,.075,['fabric','clothTape','jacket','repairCloth','foam','carry','cubicleWeave','wristStrap','textileSeat','pocketDetail','coffeeRings'])
use('charcoal',.142,.069,['nylon','rubberBoot','sticking','paper','enamel','varnish','powder','residue'])
use('optical',.097,.056,['frost','rain','coffee'])
use('abs',.102,.054,['charcoal'])
use('vinyl',.459,.064,['capsuleLabel','tapeSpines','servicePass','deskPhoto'])
use('paper',.31,.055,['officeCork','dispatchCork'])
use('coffee',.09,.082,['trivetGranules'])
use('paper',.194,.058,['longNote','heldNote','fixNote','juneArt','order041','consentForm','shiftLog','deskForms','testNote','dutyCard','hearingStub','shelfFiles','streetGrid','meal','crewWall'])
use('paper',.229,.056,['serviceDocket'])
use('nylon',.082,.11,['siltMat','caseWeave'])
use('frost',.092,.084,['lampPrism'])
use('scuff',.492,.138,['plinthRub'])
use('fingerprint',.048,.092,['fingerCap'])
use('ventDust',.26,.107,['radioFoam','vaultGpuA','vaultGpuB','vaultCache','vaultPowerDoor','bladeMesh','fanRotor','powerModule','printerShell','sledFront'])
use('paper',.123,.078,['archiveBox','shiftSlip','counterForms','vaultLedger'])
use('fingerprint',.133,.089,['multiFace','bagFilm','beveragePanel','pushBoot','copperLug'])
use('swirls',.26,.119,['trayPolish','cduBacking','reelCan'])
use('scuff',.34,.12,['workPad','kickWear','lockerSkin'])
use('nylon',.077,.085,['thermalVest','bagShell'])
use('scuff',.19,.105,['repairBlue'])
use('varnish',.121,.068,['repairMask'])
use('ventDust',.155,.113,['repairDrive'])
use('swirls',.044,.116,['repairShield'])
use('swirls',.247,.099,['ductFold','riserBack'])
use('optical',.049,.076,['irisGlass'])
use('ventDust',.148,.138,['cameraPlate','breakerDuct'])
use('grime',.49,.082,['breakerDoor','serviceWing'])
use('scuff',.62,.156,['serviceKick'])
use('nylon',.058,.104,['clothSpines'])
use('paper',.089,.087,['foldEdges','derwent'])
use('glass',.771,.081,['wetTracks'])
use('ventDust',.179,.127,['vaultBack','vaultFeed'])
use('fingerprint',.15,.127,['handlingMarks'])
use('scuff',.266,.133,['rubberWear','caseScratch'])
use('paper',.147,.085,['dutySlip'])
use('nylon',.091,.11,['chairWear'])
use('swirls',.24,.117,['perfoZinc'])
use('ventDust',.307,.133,['loomStand'])
use('fingerprint',.105,.101,['outletFace'])
use('scuff',.092,.118,['outletMould'])
use('ventDust',.193,.111,['paperFeed','repairPsu'])
use('swirls',.228,.106,['repairSide','repairBillet'])
use('fingerprint',.093,.104,['printerResin','phoneGrip','repairGrip'])
use('scuff',.319,.139,['repairSkin','repairFloor','repairCase'])
use('swirls',.108,.086,['fieldPlate','rackStile'])
use('grip',.049,.052,['cordFilm','inletBank'])
use('ventDust',.082,.079,['tapePile','rackBezel','portBank','louverReturn'])
use('fingerprint',.072,.081,['socketDetail','socketAqua','copperBrick'])
use('fingerprint',.148,.078,['consoleCream','digitizer','laptopLid'])
use('nylon',.083,.12,['cleanPad'])
use('hide',.16,.128,['satchelLeather'])
use('paper',.146,.086,['baggageSlip','cartonKraft'])
use('swirls',.114,.054,['resistFilm'])
use('resistFilm',.089,.042,['edgeLaminate'])
use('swirls',.079,.058,['magneticOxide'])
use('magneticOxide',.16,.06,['oxideWind'])
use('ventDust',.339,.038,['machineSatin'])
use('swirls',.313,.046,['serviceEnamel'])
use('fingerprint',.113,.068,['toughCase'])
use('fleetGrime',2.27,.115,['fleetTopcoat'])
use('rain',.951,.069,['fleetGrime'])
use('wokOil',.027,.114,['saltRice','riceStarch','peaSkin','carrotFibre'])
use('riceStarch',.023,.03,['wokOil'])
use('optical',.078,.074,['lightCell','turningLens','controlFacet'])
// Cut one large scuffed skin per leaf. Handled metal has a separate
// short-range grease layer. The fingerprint does not tile down the hall.
use('fingerprint',.38,.165,['pocketWear'])
use('scuff',1.441,.16,['doorPorcelain','gearDoor','baySkin','steelDoor'])
use('scuff',.419,.097,['walkPlate'])
use('swirls',.124,.069,['hubGold','hubRails'])
use('fingerprint',.109,.115,['hubPlate','latchBakelite','relayPBT','vaultBumper'])
use('grime',.368,.081,['hubEnamel','hubFoot','vaultPad'])
use('residue',.159,.086,['hubSeal','hubCoil','vaultFace'])
use('varnish',.158,.082,['hubCuTrace','hubLaminate'])
use('ventDust',.097,.149,['repairDust','brushFilament','returnPerforation','rectifierSlim'])
use('fingerprint',.143,.092,['repairMould','repairCups','libraryDeck','rackLibrary'])
use('swirls',.078,.095,['rackScrews','repairCover'])
const banks:Record<number,Finish>={
 [LETTERS]:{image:'vinyl',span:.272,strength:.076},
 [DISPLAY]:{image:'screen',span:.321,strength:.086},
 [AMBIENT]:{image:'screen',span:.321,strength:.086},
 [ACTOR]:{image:'screen',span:.321,strength:.086},
 [WINDOW]:{image:'glass',span:1.43,strength:.09},
 [SKY]:{image:'rain',span:.56,strength:.052},
 [TAPE]:{image:'vinyl',span:.08,strength:.07}
}
export function finish(layer:number):Finish{
 if(banks[layer])return banks[layer]
 const name=isPrint(layer)?plates[layer-PRINT]:sheets[sheetIndex(layer)]
 const f=finishes.get(name)
 if(!f)throw Error('Missing second texture on '+(name||String(layer)))
 return f
}
export function finishIndex(layer:number){
 return sheetID(sheets.indexOf(finish(layer).image))
}
