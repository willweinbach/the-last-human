/** Only these static images are resolved through the build's revision table. */
export function startupImage(path:string){
 return /^\/(?:materials\/[\w-]+\.(?:color|detail|sky)|site\/(?:lettering|gloss|irradiance(?:-half)?)|instruments\/(?:relay|studio))\.webp$/.test(path)
}
