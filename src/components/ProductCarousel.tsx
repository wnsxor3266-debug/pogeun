import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Product } from '../products'
import ProductCard from './ProductCard'

type ProductCarouselProps = {
  products: Product[]
  location: string
}

function ProductCarousel({ products, location }: ProductCarouselProps) {
  const rail = useRef<HTMLDivElement>(null)
  const id = useId()
  const [range, setRange] = useState({ first: 1, last: products.length })

  useLayoutEffect(() => {
    const row = rail.current
    if (!row?.firstElementChild) return

    function measure() {
      if (!row?.firstElementChild) return
      const width = row.firstElementChild.getBoundingClientRect().width
      const gap = parseFloat(getComputedStyle(row).columnGap)
      if (!width) return
      const visible = Math.min(products.length, Math.round((row.clientWidth + gap) / (width + gap)))
      const offset = Math.max(0, Math.min(products.length - visible, Math.round(row.scrollLeft / (width + gap))))
      setRange(previous => previous.first === offset + 1 && previous.last === offset + visible
        ? previous : { first: offset + 1, last: offset + visible })
    }

    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(row)
    resize.observe(row.firstElementChild)
    row.addEventListener('scroll', measure, { passive: true })
    return () => {
      resize.disconnect()
      row.removeEventListener('scroll', measure)
    }
  }, [products.length])

  function move(direction: 1 | -1) {
    const row = rail.current
    if (!row?.firstElementChild) return
    const width = row.firstElementChild.getBoundingClientRect().width
    const gap = parseFloat(getComputedStyle(row).columnGap)
    row.scrollBy({ left: direction * (width + gap) })
  }

  return (
    <div role="group" aria-roledescription="캐러셀" aria-label="추천 상품">
      <div id={id} className="product-rail" ref={rail}>
        {products.map(product => (
          <ProductCard key={product.id} product={product} location={location} />
        ))}
      </div>
      {(range.first > 1 || range.last < products.length) && (
        <div className="product-controls">
          <button type="button" aria-label="이전 상품" aria-controls={id}
            disabled={range.first === 1} onClick={() => move(-1)}>
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <span aria-live="polite" aria-atomic="true">
            {range.first}–{range.last} / {products.length}
          </span>
          <button type="button" aria-label="다음 상품" aria-controls={id}
            disabled={range.last === products.length} onClick={() => move(1)}>
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

export default ProductCarousel
