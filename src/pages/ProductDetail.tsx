import { cur } from "@/lib/money";
import { UNTRACKED_STOCK, defaultFoodOrderDate, foodOrderDates, formatMenuDate } from "@/lib/menuDays";
import { getCdnImageUrl } from "@/lib/cdn";
import { useState, useEffect, useMemo, useRef, type PointerEvent } from 'react';
import { Link, useNavigate } from '@/lib/router-compat';
import { useProductIdFromParam } from '@/hooks/useProductIdFromParam';
import SEO from '@/components/SEO';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { useProductViewTracking } from '@/hooks/useViewTracking';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Star, ShoppingCart, Store, ChevronLeft, ChevronRight, Minus, Plus, Play } from 'lucide-react';
import { toast } from 'sonner';
import ShareButton from '@/components/ui/ShareButton';
import ContactSellerDialog from '@/components/messaging/ContactSellerDialog';
import SimilarProducts from '@/components/sections/SimilarProducts';
import ProductReviews from '@/components/product/ProductReviews';

interface ProductVariant {
  id: string;
  product_id: string;
  color: string | null;
  size: string | null;
  material: string | null;
  stock: number;
  price?: number | null;
  description?: string | null;
  image_url?: string | null;
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  images: string[] | null;
  video_url?: string | null;
  category: string;
  stock: number | null;
  is_service: boolean | null;
  store_id: string;
  menu_days?: number[] | null;
  store: {
    id: string;
    name: string;
    logo_url: string | null;
    description: string | null;
    location: string | null;
    user_id: string;
    store_type?: string;
    is_scs_corner?: boolean;
    slug?: string;
  };
}

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  user_id: string;
  profile?: {
    full_name: string | null;
    avatar_url: string | null;
  };
}

const norm = (v: string | null | undefined) => (v == null ? null : String(v).trim());

const ProductDetail = () => {
  const navigate = useNavigate();
  const { id, isUuid: isUuidParam } = useProductIdFromParam();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const swipeStartX = useRef<number | null>(null);

  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<string | null>(null);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [newReview, setNewReview] = useState({ rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [browsingGallery, setBrowsingGallery] = useState(false);
  const [showVideo, setShowVideo] = useState(true);
  const [chosenMenuDate, setChosenMenuDate] = useState<string | null>(null);
  const isFood = product?.store?.store_type === 'restaurant' || !!product?.menu_days?.length;
  const automaticMenuDate = defaultFoodOrderDate(product?.menu_days);
  const availableMenuDates = foodOrderDates(product?.menu_days);
  const menuDate = automaticMenuDate || (availableMenuDates.some(d => d.date === chosenMenuDate) ? chosenMenuDate : null);

  useEffect(() => { setChosenMenuDate(null); }, [id]);

  useProductViewTracking(id);

  const getGalleryImages = () => {
    if (product?.images && product.images.length > 0) {
      return product.images;
    }
    if (product?.image_url) {
      return [product.image_url];
    }
    return [];
  };

  const galleryImages = getGalleryImages();

  const goToImage = (direction: 1 | -1) => {
    const hasVideo = Boolean(product?.video_url && !selectedVariant?.image_url);
    const totalSlides = galleryImages.length + (hasVideo ? 1 : 0);
    if (totalSlides <= 1) return;

    if (hasVideo && showVideo) {
      setShowVideo(false);
      setBrowsingGallery(true);
      setCurrentImageIndex(direction === 1 ? 0 : galleryImages.length - 1);
      return;
    }

    if (hasVideo && galleryImages.length > 0) {
      if (direction === 1 && currentImageIndex === galleryImages.length - 1) {
        setShowVideo(true);
        return;
      }
      if (direction === -1 && currentImageIndex === 0) {
        setShowVideo(true);
        return;
      }
    }

    if (galleryImages.length <= 1) return;

    setShowVideo(false);
    setBrowsingGallery(true);
    setCurrentImageIndex(prev => {
      const total = galleryImages.length;
      return (prev + direction + total) % total;
    });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    swipeStartX.current = event.clientX;
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null) return;

    const diff = event.clientX - swipeStartX.current;

    if (Math.abs(diff) > 50) {
      goToImage(diff < 0 ? 1 : -1);
    }

    swipeStartX.current = null;
  };

  useEffect(() => {
    if (id) {
      fetchProduct();
      fetchVariants();
      fetchReviews();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const refresh = () => { void fetchProduct(); void fetchVariants(); };
    window.addEventListener('inventory-updated', refresh);
    return () => window.removeEventListener('inventory-updated', refresh);
  }, [id]);

  const fetchProduct = async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        store:stores(id, name, logo_url, description, location, user_id, store_type, is_scs_corner, slug)
      `)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      console.error('Error fetching product:', error);
    } else if (data) {
      if (isUuidParam && (data as any).slug) navigate(`/products/${(data as any).slug}`, { replace: true });
      const shop = Array.isArray(data.store) ? data.store[0] : data.store;
      if (shop?.is_scs_corner) { navigate(`/store/${shop.slug || shop.id}`, { replace: true }); return; }
      setProduct({
        ...data,
        store: Array.isArray(data.store) ? data.store[0] : data.store
      });
    }
    setLoading(false);
  };

  const fetchVariants = async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from('product_variants')
      .select('id, product_id, color, size, material, stock, price, description, image_url')
      .eq('product_id', id);

    if (error) {
      console.error('Error fetching product variants:', error);
      setVariants([]);
      setSelectedColor(null);
      setSelectedSize(null);
      setSelectedMaterial(null);
      return;
    }

    if (data && data.length > 0) {
      const normalized = (data as ProductVariant[]).map(v => ({
        ...v,
        color: norm(v.color),
        size: norm(v.size),
        material: norm(v.material),
      }));

      setVariants(normalized);
      setSelectedColor(null);
      setSelectedSize(null);
      setSelectedMaterial(null);
    } else {
      setVariants([]);
      setSelectedColor(null);
      setSelectedSize(null);
      setSelectedMaterial(null);
    }
  };

  const fetchReviews = async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('product_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching reviews:', error);
    } else {
      const userIds = [...new Set((data || []).map(r => r.user_id))];
      const { data: profiles } = await (supabase as any)
        .from('public_profiles')
        .select('user_id, full_name, avatar_url')
        .in('user_id', userIds);

      const reviewsWithProfiles = (data || []).map(review => ({
        ...review,
        profile: profiles?.find((p: any) => p.user_id === review.user_id)
      })) as Review[];

      setReviews(reviewsWithProfiles);

      if (user) {
        const mine = reviewsWithProfiles.find(r => r.user_id === user.id);
        if (mine) {
          setNewReview({ rating: mine.rating, comment: mine.comment || '' });
        }
      }
    }
  };

  const unique = (arr: Array<string | null>) => Array.from(new Set(arr.filter(Boolean))) as string[];

  const colors = useMemo(() => unique(variants.map(v => norm(v.color))), [variants]);
  const sizes = useMemo(() => unique(variants.map(v => norm(v.size))), [variants]);
  const materials = useMemo(() => unique(variants.map(v => norm(v.material))), [variants]);

  const findVariant = (color?: string | null, size?: string | null, material?: string | null) => {
    return variants.find(v =>
      (color ? v.color === color : true) &&
      (size ? v.size === size : true) &&
      (material ? v.material === material : true)
    ) || null;
  };

  const selectedVariant = useMemo(() => {
    return findVariant(selectedColor, selectedSize, selectedMaterial) || null;
  }, [variants, selectedColor, selectedSize, selectedMaterial]);

  const availableStock = variants.length > 0
    ? (selectedVariant?.stock ?? 0)
    : (product?.stock ?? 0);

  const onSelectColor = (color: string) => {
    const c = norm(color);
    setSelectedColor(prev => (prev === c ? null : c));
    setCurrentImageIndex(0);
    setBrowsingGallery(false);
  };

  const onSelectSize = (size: string) => {
    const s = norm(size);
    setSelectedSize(prev => (prev === s ? null : s));
    setCurrentImageIndex(0);
    setBrowsingGallery(false);
  };

  const onSelectMaterial = (material: string) => {
    const m = norm(material);
    setSelectedMaterial(prev => (prev === m ? null : m));
    setCurrentImageIndex(0);
    setBrowsingGallery(false);
  };

  const handleAddToCart = async () => {
    if (!product) return;
    if (isFood && !menuDate) {
      toast.error('Please select an available menu day.');
      return;
    }

    if (variants.length > 0) {
      const needColor = colors.length > 0 && !selectedColor;
      const needSize = sizes.length > 0 && !selectedSize;
      const needMaterial = materials.length > 0 && !selectedMaterial;
      if (needColor || needSize || needMaterial) {
        const missing = [needColor && 'color', needSize && 'size', needMaterial && 'material'].filter(Boolean).join(', ');
        toast.error(`Please select your preferred ${missing} before adding to cart.`);
        return;
      }
      if (!selectedVariant) {
        toast.error('Please select a valid variant combination.');
        return;
      }
    }

    await addToCart(
      product.id,
      quantity,
      {
        ...(selectedVariant ? {
            variantId: selectedVariant.id,
            color: selectedVariant.color,
            size: selectedVariant.size,
            material: selectedVariant.material,
          } : {}),
        ...(isFood ? { menuDate } : {}),
      }
    );
  };

  const myReview = user ? reviews.find(r => r.user_id === user.id) : undefined;

  const handleSubmitReview = async () => {
    if (!user || !id) {
      toast.error('Please login to submit a review');
      return;
    }

    setSubmittingReview(true);

    const { error } = myReview
      ? await supabase
          .from('reviews')
          .update({
            rating: newReview.rating,
            comment: newReview.comment || null,
          })
          .eq('id', myReview.id)
      : await supabase
          .from('reviews')
          .insert({
            product_id: id,
            user_id: user.id,
            rating: newReview.rating,
            comment: newReview.comment || null,
          });

    if (error) {
      if ((error as any).code === '23505') {
        toast.error("You've already reviewed this product");
      } else {
        toast.error('Failed to submit review');
      }
    } else {
      toast.success(myReview ? 'Review updated' : 'Review submitted');
      if (!myReview) setNewReview({ rating: 5, comment: '' });
      fetchReviews();
    }
    setSubmittingReview(false);
  };

  const averageRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold">Product not found</h1>
          <Link to="/">
            <Button className="mt-4">Back to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const displayedImage = (browsingGallery ? galleryImages[currentImageIndex] : selectedVariant?.image_url) || galleryImages[currentImageIndex] || product.image_url || null;
  const displayedPrice = Number(selectedVariant?.price ?? product.price);
  const displayedDescription = selectedVariant?.description ?? product.description;

  const productImage = displayedImage ?? 'https://jayeeexpress.com/icons/icon-512x512.png';
  const productDescription = (displayedDescription
    ? displayedDescription.slice(0, 155)
    : `Buy ${product.name} from ${product.store?.name ?? 'a local seller'} on Jayee Express.`);

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`${product.name} — ${cur()}${displayedPrice.toLocaleString()} | Jayee Express`}
        description={productDescription}
        canonicalPath={`/products/${(product as any).slug || product.id}`}
        image={productImage}
        type="product"
      />
      <Navbar />

      <main className="container mx-auto px-4 pt-24 pb-8">
        <div className="mb-4 md:mb-6">
          <Link to="/" className="text-muted-foreground hover:text-primary text-sm md:text-base">Home</Link>
          <span className="mx-2 text-muted-foreground">/</span>
          <span className="text-foreground text-sm md:text-base line-clamp-1">{product.name}</span>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 md:gap-8 mb-8 md:mb-12">
          <div className="space-y-4">
            <div
              className="relative aspect-square bg-muted rounded-lg overflow-hidden cursor-grab touch-pan-y active:cursor-grabbing"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => { swipeStartX.current = null; }}
            >
              {product.video_url && showVideo && !selectedVariant?.image_url ? (
                <video
                  src={getCdnImageUrl(product.video_url)}
                  poster={galleryImages[0] ? getCdnImageUrl(galleryImages[0]) : undefined}
                  className="w-full h-full object-contain bg-muted pointer-events-none select-none"
                  autoPlay
                  muted
                  loop
                  playsInline
                />
              ) : displayedImage ? (
                <img
                  src={getCdnImageUrl(displayedImage)}
                  alt={product.name}
                  draggable={false}
                  className="w-full h-full object-contain select-none"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  No image available
                </div>
              )}

              {(galleryImages.length + (product.video_url && !selectedVariant?.image_url ? 1 : 0)) > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background"
                    onClick={() => goToImage(-1)}
                    aria-label="Previous media"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background"
                    onClick={() => goToImage(1)}
                    aria-label="Next media"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-background/75 px-2.5 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur-sm">
                    <ChevronLeft className="h-3 w-3" />
                    <span>Swipe</span>
                    <ChevronRight className="h-3 w-3" />
                  </div>
                </>
              )}
            </div>

            {(galleryImages.length > 1 || (product.video_url && galleryImages.length > 0)) && (
              <div className="flex gap-2 flex-wrap">
                {product.video_url && (
                  <button
                    onClick={() => setShowVideo(true)}
                    aria-label="Play product video"
                    className={`relative w-20 h-20 rounded-md overflow-hidden border-2 bg-muted flex items-center justify-center ${
                      showVideo ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <Play className="h-8 w-8 text-primary" />
                  </button>
                )}
                {galleryImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setShowVideo(false); setBrowsingGallery(true); setCurrentImageIndex(idx); }}
                    className={`w-20 h-20 rounded-md overflow-hidden border-2 ${
                      !(product.video_url && showVideo) && idx === currentImageIndex ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <img loading="lazy" src={getCdnImageUrl(img)} alt="" className="w-full h-full object-contain bg-muted" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 md:space-y-6">
            <div>
              <Badge variant="secondary" className="mb-2">{product.category}</Badge>
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">{product.name}</h1>

              <a href="#reviews" className="inline-flex items-center gap-2 mt-2 hover:opacity-80 transition-opacity">
                <div className="flex">
                  {[1, 2, 3, 4, 5].map(star => (
                    <Star
                      key={star}
                      className={`h-5 w-5 ${star <= averageRating ? 'fill-primary text-primary' : 'text-muted-foreground'}`}
                    />
                  ))}
                </div>
                <span className="text-sm text-muted-foreground">
                  ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                </span>
              </a>
            </div>

            <p className="text-3xl md:text-4xl font-bold text-primary">
              {cur()}{displayedPrice.toLocaleString()}
            </p>

            <p className="text-muted-foreground leading-relaxed">
              {displayedDescription || 'No description available.'}
            </p>

            {colors.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Color: <span className="text-muted-foreground">{selectedColor || 'Not selected'}</span></label>
                <div className="flex gap-2 flex-wrap">
                  {colors.map(color => (
                    <Button
                      key={color}
                      type="button"
                      variant={selectedColor === color ? "default" : "outline"}
                      size="sm"
                      onClick={() => onSelectColor(color)}
                    >
                      {color}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {sizes.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Size: <span className="text-muted-foreground">{selectedSize || 'Not selected'}</span></label>
                <div className="flex gap-2 flex-wrap">
                  {sizes.map(size => (
                    <Button
                      key={size}
                      type="button"
                      variant={selectedSize === size ? "default" : "outline"}
                      size="sm"
                      onClick={() => onSelectSize(size)}
                    >
                      {size}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {materials.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Material: <span className="text-muted-foreground">{selectedMaterial || 'Not selected'}</span></label>
                <div className="flex gap-2 flex-wrap">
                  {materials.map(mat => (
                    <Button
                      key={mat}
                      type="button"
                      variant={selectedMaterial === mat ? "default" : "outline"}
                      size="sm"
                      onClick={() => onSelectMaterial(mat)}
                    >
                      {mat}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {!product.is_service && (
              <p className="text-sm">
                <span className="text-muted-foreground">Stock: </span>
                <span className={availableStock > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}>
                  {availableStock >= UNTRACKED_STOCK ? 'Available' : availableStock > 0 ? `${availableStock} available` : 'Out of stock'}
                </span>
              </p>
            )}

            <Separator />

            <div className="space-y-4">
              {isFood && (
                automaticMenuDate ? (
                  <p className="text-sm font-medium">For today · {formatMenuDate(automaticMenuDate)}</p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Available menu days</p>
                    <div className="flex flex-wrap gap-2">
                      {availableMenuDates.map(day => (
                        <Button key={day.date} size="sm" variant={menuDate === day.date ? 'default' : 'outline'}
                          onClick={() => setChosenMenuDate(day.date)}>
                          {formatMenuDate(day.date)}
                        </Button>
                      ))}
                    </div>
                    {!availableMenuDates.length && <p className="text-sm text-muted-foreground">Not available this week.</p>}
                  </div>
                )
              )}
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium">Quantity:</span>
                <div className="flex items-center border rounded-md">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-12 text-center">{quantity}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setQuantity(q => q + 1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex gap-3 flex-wrap">
                <Button
                  size="lg"
                  className="flex-1"
                  onClick={handleAddToCart}
                  disabled={(!product.is_service && availableStock <= 0) || (isFood && !menuDate)}
                >
                  <ShoppingCart className="mr-2 h-5 w-5" />
                  Add to Cart
                </Button>
                <ContactSellerDialog
                  sellerId={product.store.user_id}
                  sellerName={product.store.name}
                  storeId={product.store.id}
                  storeName={product.store.name}
                  productId={product.id}
                  productName={product.name}
                />
                <ShareButton
                  url={`/products/${(product as any).slug || product.id}`}
                  title={product.name}
                  description={displayedDescription || undefined}
                  size="lg"
                />
              </div>
            </div>

            <Separator />

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <Avatar className="h-14 w-14">
                    <AvatarImage src={getCdnImageUrl(product.store?.logo_url)} />
                    <AvatarFallback>
                      <Store className="h-6 w-6" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <h3 className="font-semibold">{product.store?.name}</h3>
                    <p className="text-sm text-muted-foreground">{product.store?.location || 'Local Store'}</p>
                  </div>
                  <Link to={`/store/${product.store?.id}`}>
                    <Button variant="outline" size="sm">Visit Store</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <section id="reviews" className="mb-10 scroll-mt-24">
          <ProductReviews productId={product.id} onReviewChange={fetchReviews} />
        </section>

        <SimilarProducts
          currentProductId={product.id}
          category={product.category}
          price={product.price}
        />
      </main>

      <Footer />
    </div>
  );
};

export default ProductDetail;
