import { useState } from 'react'
import { PRODUCT_CATEGORIES, PRODUCTS, type ProductCategory } from '../products'
import ProductCard from './ProductCard'
import CoupangDisclosure from './CoupangDisclosure'

const FILTERS = ['all', 'sleepGoods', 'aroma', 'bedding'] as const

function StoreScreen() {
  const [category, setCategory] = useState<'all' | ProductCategory>('all')
  const items = PRODUCTS.filter(item => category === 'all' || item.category === category)

  return (
    <div className="store-screen fade-in">
      <div className="store-toolbar">
        <div>
          <h1>수면 스토어</h1>
          <p>안대부터 침구까지, 내 방에 맞는 아이템을 골라보세요.</p>
        </div>
        <div className="store-filters" role="group" aria-label="상품 분류">
          {FILTERS.map(filter => (
            <button
              key={filter}
              type="button"
              aria-pressed={category === filter}
              onClick={() => setCategory(filter)}
            >
              {filter === 'all' ? '전체' : PRODUCT_CATEGORIES[filter].label}
            </button>
          ))}
        </div>
      </div>
      <CoupangDisclosure />
      <div className="store-grid" aria-live="polite">
        {items.map(product => (
          <ProductCard key={product.id} product={product} location="store_tab" />
        ))}
      </div>
    </div>
  )
}

export default StoreScreen
