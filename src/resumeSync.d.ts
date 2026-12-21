export function observeSync<T>(options:{
  target:Window; page:Document; busy:()=>boolean; read:()=>Promise<T>
  accept:(value:T)=>void; fail:(error:unknown)=>void
}):()=>void
