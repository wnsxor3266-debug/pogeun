import { useState } from 'react'
import { ArrowUpRight, AudioLines, BedDouble, Coffee, EyeClosed, Flower2, Glasses, Lamp } from 'lucide-react'
import { PRODUCT_CATEGORIES, type Product } from '../products'
import { trackCustom } from '../metaPixel'
import './Store.css'

type ProductCardProps = {
  product: Product
  location: string
}

const illustrations: Record<string, typeof Lamp> = {
  'eye-mask': EyeClosed,
  'mood-light': Lamp,
  'white-noise': AudioLines,
  'blue-light-glasses': Glasses,
  'aroma-diffuser': Flower2,
  'sleep-tea': Coffee,
  'weighted-blanket': BedDouble,
}

function ProductCard({ product, location }: ProductCardProps) {
  const [imageStatus, setImageStatus] = useState<'pending' | 'loaded' | 'failed'>('pending')
  const Icon = illustrations[product.id] ?? PRODUCT_CATEGORIES[product.category].Icon

  return (
    <article className="product-card">
      <div className="product-card__image" aria-hidden="true" data-product={product.id}>
        <Icon className="product-art" />
        {product.imageUrl && imageStatus !== 'failed' && (
          <img
            src={product.imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className={imageStatus === 'loaded' ? 'is-loaded' : undefined}
            onLoad={() => setImageStatus('loaded')}
            onError={() => setImageStatus('failed')}
          />
        )}
      </div>
      <div className="product-card__body">
        <h3 className="product-card__name">{product.name}</h3>
        <p className="product-card__desc">{product.description}</p>
        {product.affiliateUrl.trim() ? (
          <a
            className="product-card__cta"
            aria-label={`${product.name} 쿠팡에서 보기 (새 탭)`}
            href={product.affiliateUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackCustom('ClickStore', { product: product.name, location })}
          >
            쿠팡에서 보기 <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ) : (
          <span className="product-card__cta is-pending">링크 준비 중</span>
        )}
      </div>
    </article>
  )
}

export default ProductCard
