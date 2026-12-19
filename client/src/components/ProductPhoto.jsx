import { useState } from 'react';

export const productPhotoUrl = (sku) => `/products/${encodeURIComponent(sku)}.jpg`;

// Real photo (public/products/<SKU>.jpg) with a lettered fallback when there is none.
export default function ProductPhoto({ product, className = 'product-thumb' }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={className}>{product.name.slice(0, 1)}</div>;
  return <div className={`${className} has-photo`}><img src={productPhotoUrl(product.sku)} alt={product.name} loading="lazy" onError={() => setFailed(true)} /></div>;
}
