/** Keep the action that ended one scene out of the next. A deliberate
 * Tab to a visible control still works, as do a pointer and Escape. */
export function carriedKey(stage:string, elapsedMs:number, key:string, selectedButton=false){
 if(key!=='Enter'&&key!=='NumpadEnter'&&key!=='Space')return false
 if(stage==='opening'||stage==='epilogue')return elapsedMs<1500
 if(stage==='outro')return !selectedButton
 if(stage==='ending')return elapsedMs<1000
 return false
}

