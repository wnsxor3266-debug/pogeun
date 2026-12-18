import { ChevronRight } from 'lucide-react'
import { PRODUCTS } from '../products'
import ProductCard from './ProductCard'
import ProductCarousel from './ProductCarousel'
import CoupangDisclosure from './CoupangDisclosure'

type ContextProductRecommendProps = {
  hook: string
  productIds: string[]
  location: string
  carousel?: boolean
}

function ContextProductRecommend({ hook, productIds, location, carousel = false }: ContextProductRecommendProps) {
  const products = PRODUCTS.filter(product => productIds.includes(product.id))
  if (products.length === 0) return null

  return (
    <section className="context-promo" aria-label={hook}>
      <div className="store-toolbar">
        <h2>{hook}</h2>
        <a href="#store">스토어 전체보기<ChevronRight size={17} aria-hidden="true" /></a>
      </div>
      <CoupangDisclosure />
      {carousel ? (
        <ProductCarousel products={products} location={location} />
      ) : (
        <div className="store-grid">
          {products.map(product => (
            <ProductCard key={product.id} product={product} location={location} />
          ))}
        </div>
      )}
    </section>
  )
}

export default ContextProductRecommend
