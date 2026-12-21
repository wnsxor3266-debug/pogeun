// Only approved Smart Store listings may be linked. No dummy prices or stock.
export function approvedListings(items, seller) {
  if(!/^[a-z0-9_-]{2,50}$/.test(seller) || !Array.isArray(items)) return []
  const seen=new Set()
  const result=[]
  for(const item of items) {
    if(!item || item.approved!==true || typeof item.name!=='string' || !item.name.trim() ||
      item.name.length>64 || typeof item.id!=='string' || !/^[1-9][0-9]{0,14}$/.test(item.id) ||
      seen.has(item.id) || !Number.isSafeInteger(item.won) || item.won<=0) continue
    seen.add(item.id)
    result.push({name:item.name,won:item.won,url:'https://smartstore.naver.com/'+seller+'/products/'+item.id})
  }
  return result
}
