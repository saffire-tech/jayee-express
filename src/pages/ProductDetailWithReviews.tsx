import { useProductIdFromParam } from '@/hooks/useProductIdFromParam';
import ProductDetail from './ProductDetail';
import ProductReviews from '@/components/product/ProductReviews';

export default function ProductDetailWithReviews() {
  const { id } = useProductIdFromParam();

  return (
    <>
      <ProductDetail />
      {id && <ProductReviews productId={id} />}
    </>
  );
}
