/**
 * Keep the 32-byte vertex layout intact. The low 8 bits of the image id
 * live with the normal. The upper three share the circuit byte, whose
 * remaining five bits address 32 individually switched lighting buses.
 * The original 111 tile indices, seven banks and first 128 photographs
 * are byte-for-byte compatible with existing reels.
 */
export const SURFACE_CAPACITY=2048
export const FIRST_EXTRA_TILE=1024
export const surfaceID=(low:number,circuit:number)=>low|((circuit&224)<<3)
export const encodedBus=(layer:number,circuit:number)=>(layer>>8)<<5|circuit
export const isSheet=(layer:number)=>layer<112||layer>=FIRST_EXTRA_TILE
export const sheetID=(index:number)=>index<111?index+1:FIRST_EXTRA_TILE+index-111
export const sheetIndex=(layer:number)=>layer<FIRST_EXTRA_TILE?layer-1:layer-FIRST_EXTRA_TILE+111
export const isPrint=(layer:number)=>layer>=128&&layer<FIRST_EXTRA_TILE
