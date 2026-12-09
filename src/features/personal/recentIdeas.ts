export function recentIdeas(key:string):string[] {
  try {
    const ids:unknown=JSON.parse(sessionStorage.getItem(key) || '[]')
    return Array.isArray(ids)?ids.filter((id):id is string=>typeof id==='string').slice(0,5):[]
  } catch {return []}
}
export function rememberIdea(key:string,id:string) {
  try {sessionStorage.setItem(key,JSON.stringify([id,...recentIdeas(key).filter(v=>v!==id)].slice(0,5)))} catch {/* Optional when storage is disabled. */}
}
