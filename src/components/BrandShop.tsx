import {useState} from 'react'
import {approvedListings} from '../brandShop.js'
import {recordEvent} from '../experiment.js'
import './NightLab.css'

// Supply verified listings after registration. Never accept URLs from query parameters.
const listings=approvedListings([], '')
export default function BrandShop() {
  const [notice,set]=useState('')
  if(!listings.length)return null
  async function gift(title:string,url:string) {
    try {
      if(navigator.share) await navigator.share({title,url})
      else {await navigator.clipboard.writeText(url);set('선물 링크를 복사했어요.')}
    }catch(error){if(!(error instanceof Error && error.name==='AbortError'))set('상품 페이지에서 직접 공유해 주세요.')}
  }
  return <section className="night-lab"><h2>포근이 만든 침실 선물</h2>
    {listings.map(({name,won,url})=><article key={url}>
      <h3>{name}</h3><p>{won.toLocaleString('ko-KR')}원 · 최종 가격과 배송은 네이버 스마트스토어에서 확인해 주세요.</p>
      <a href={url} rel="noopener noreferrer" target="_blank" onClick={()=>recordEvent('product')}>상품 보러 가기</a>
      <div><button onClick={()=>gift(name,url)}>선물 링크 공유</button></div>
    </article>)}
    <p role="status">{notice}</p>
  </section>
}
