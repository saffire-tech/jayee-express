import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import MultiImageUpload from "./MultiImageUpload";
import ProductVideoUpload from "./ProductVideoUpload";
import ImageUpload from "./ImageUpload";
import type { Product } from "@/hooks/useStore";
import { WEEKDAYS, UNTRACKED_STOCK } from "@/lib/menuDays";

const FOOD_SIZES = ["Small", "Medium", "Large"];

const categories = [
  "Food",
  "Fashion",
  "Electronics",
  "Water",
  "Stationary",
  "Cosmetics",
  "Photography",
  "Pharmacy",
];

export interface ProductVariantInput {
  color: string;
  size: string;
  material: string;
  stock: number;
  imageUrl?: string | null;
  price?: number | null;
  description?: string | null;
}

interface ProductFormProps {
  product?: Product;
  /** Restaurants pick which weekdays a dish is on the menu. */
  isRestaurant?: boolean;
  onSubmit: (data: Omit<Product, "id" | "store_id" | "views" | "created_at" | "updated_at"> & { variants?: ProductVariantInput[] }) => Promise<void>;
  onCancel: () => void;
}

const ProductForm = ({ product, isRestaurant, onSubmit, onCancel }: ProductFormProps) => {
  const [loading, setLoading] = useState(false);
  
  // Variants state management
  const [variants, setVariants] = useState<ProductVariantInput[]>([]);
  const [newColor, setNewColor] = useState("");
  const [newSize, setNewSize] = useState("");
  const [newMaterial, setNewMaterial] = useState("");
  const [newStock, setNewStock] = useState(0);
  const [newImageUrl, setNewImageUrl] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState<string>("");
  const [newDescription, setNewDescription] = useState<string>("");

  // Fetch existing variants when editing a product
  useEffect(() => {
    if (product?.id) {
      const fetchExistingVariants = async () => {
        const { data, error } = await supabase
          .from('product_variants')
          .select('id, color, size, material, stock, image_url, price, description')
          .eq('product_id', product.id);

        if (!error && data) {
          setVariants(
            data.map(v => ({
              color: v.color || "",
              size: v.size || "",
              material: v.material || "",
              stock: v.stock || 0,
              imageUrl: (v as any).image_url || null,
              price: (v as any).price ?? null,
              description: (v as any).description ?? null,
            }))
          );
        }
      };
      fetchExistingVariants();
    }
  }, [product?.id]);

  // Initialize images from product.images or fallback to image_url
  const getInitialImages = () => {
    if (product?.images && product.images.length > 0) {
      return product.images;
    }
    if (product?.image_url) {
      return [product.image_url];
    }
    return [];
  };

  const [formData, setFormData] = useState({
    name: product?.name || "",
    description: product?.description || "",
    price: product?.price?.toString() || "",
    category: isRestaurant ? "Food" : product?.category || "",
    images: getInitialImages(),
    video_url: (product as any)?.video_url || null as string | null,
    is_service: product?.is_service || false,
    is_active: product?.is_active ?? true,
    stock: product?.stock?.toString() || "0",
    menu_days: ((product as any)?.menu_days as number[] | null) || [],
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit({
        name: formData.name,
        description: formData.description || null,
        price: parseFloat(formData.price),
        category: formData.category,
        image_url: formData.images[0] || null,
        images: formData.images,
        video_url: formData.video_url || null,
        is_service: formData.is_service,
        is_active: formData.is_active,
        stock: isRestaurant ? UNTRACKED_STOCK : parseInt(formData.stock) || 0,
        ...(isRestaurant ? { menu_days: formData.menu_days.length ? [...formData.menu_days].sort() : null } : {}),
        variants: isRestaurant ? variants.map((v) => ({ ...v, material: "", stock: UNTRACKED_STOCK })) : variants,
      });
    } finally {
      setLoading(false);
    }
  };

  const isValid = formData.name && formData.price && formData.category;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">
          {product ? "Edit Product" : "Add New Product"}
        </h3>
        <button type="button" onClick={onCancel} className="p-2 hover:bg-muted rounded-lg">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Image Upload - Full width */}
        <div className="md:col-span-2">
          <Label>Product Images (Max 5)</Label>
          <div className="mt-1">
            <MultiImageUpload
              currentImages={formData.images}
              onImagesChanged={(urls) => setFormData({ ...formData, images: urls })}
              maxImages={5}
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <Label>Product Video (optional)</Label>
          <div className="mt-1">
            <ProductVideoUpload
              value={formData.video_url}
              onChange={(url) => setFormData((f) => ({ ...f, video_url: url }))}
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <Label htmlFor="name">Product Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Homemade Chin-Chin"
            className="mt-1"
            required
          />
        </div>

        <div className="md:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Describe your product or service..."
            className="mt-1"
          />
        </div>

        <div>
          <Label htmlFor="price">Price (₵) *</Label>
          <Input
            id="price"
            type="number"
            step="0.01"
            min="0"
            value={formData.price}
            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
            placeholder="0.00"
            className="mt-1"
            required
          />
        </div>

        {!isRestaurant && <div>
          <Label htmlFor="category">Category *</Label>
          <Select 
            value={formData.category} 
            onValueChange={(value) => setFormData({ ...formData, category: value })}
          >
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent className="bg-background border border-border">
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>}

        {!isRestaurant && <div>
          <Label htmlFor="stock">Base Stock Quantity</Label>
          <Input
            id="stock"
            type="number"
            min="0"
            value={formData.stock}
            onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
            placeholder="0"
            className="mt-1"
            disabled={formData.is_service}
          />
        </div>}

        {isRestaurant ? (
        <div className="md:col-span-2 border p-4 rounded-lg space-y-4 bg-card">
          <div>
            <h4 className="font-medium">Food Varieties</h4>
            <p className="text-sm text-muted-foreground">Add each variety with its size, price and picture.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
            <Input placeholder="Variety name (e.g. Jollof with chicken)" aria-label="Variety name" value={newColor} onChange={(e) => setNewColor(e.target.value)} />
            <Select value={newSize} onValueChange={setNewSize}>
              <SelectTrigger aria-label="Size"><SelectValue placeholder="Size" /></SelectTrigger>
              <SelectContent className="bg-background border border-border">
                {FOOD_SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input type="number" step="0.01" min="0" placeholder="Price (₵)" aria-label="Variety price" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
            <ImageUpload currentImageUrl={newImageUrl || undefined} onImageUploaded={(url) => setNewImageUrl(url)} onImageRemoved={() => setNewImageUrl(null)} />
          </div>
          <Button type="button" variant="outline" disabled={!newColor.trim() || !newSize || !newPrice}
            onClick={() => {
              setVariants([...variants, { color: newColor.trim(), size: newSize, material: "", stock: UNTRACKED_STOCK, imageUrl: newImageUrl || null, price: parseFloat(newPrice), description: null }]);
              setNewColor(""); setNewSize(""); setNewPrice(""); setNewImageUrl(null);
            }}>
            + Add Variety
          </Button>
          {variants.length > 0 && (
            <div className="space-y-2 mt-2">
              {variants.map((v, index) => (
                <div key={index} className="flex justify-between items-center bg-muted p-2 rounded text-sm gap-2">
                  <div className="flex items-center gap-3">
                    {v.imageUrl && <img src={v.imageUrl} alt={v.color} className="h-12 w-12 rounded object-cover" />}
                    <span><strong>{v.color}</strong>{v.size ? ` · ${v.size}` : ""}{v.price != null ? ` · ₵${Number(v.price).toLocaleString()}` : ""}</span>
                  </div>
                  <button type="button" onClick={() => setVariants(variants.filter((_, i) => i !== index))} className="text-destructive text-xs hover:underline">Remove</button>
                </div>
              ))}
            </div>
          )}
        </div>
        ) : (
        <>
        {/* Product Variants Section with Image Upload, Price & Description */}
        <div className="md:col-span-2 border p-4 rounded-lg space-y-4 bg-card">
          <div>
            <h4 className="font-medium">Product Specifications & Variations</h4>
            <p className="text-sm text-muted-foreground">Add sizes, colors, materials, stock options, variant price/description and a specific image per variant.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center">
            <Input
              placeholder="Color (e.g. Black)"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
            />
            <Input
              placeholder="Size (e.g. 42)"
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
            />
            <Input
              placeholder="Material"
              value={newMaterial}
              onChange={(e) => setNewMaterial(e.target.value)}
            />
            <Input
              type="number"
              min="0"
              placeholder="Stock Qty"
              value={newStock}
              onChange={(e) => setNewStock(Number(e.target.value))}
            />
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="Variant Price (optional)"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
            <div>
              <ImageUpload
                currentImageUrl={newImageUrl || undefined}
                onImageUploaded={(url) => setNewImageUrl(url)}
                onImageRemoved={() => setNewImageUrl(null)}
              />
            </div>
          </div>

          <div>
            <Label>Variant Description (optional)</Label>
            <Textarea
              placeholder="Optional variant description"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className="mt-1"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (!newColor && !newSize && !newMaterial) return;
              setVariants([...variants, { 
                color: newColor, 
                size: newSize, 
                material: newMaterial, 
                stock: newStock,
                imageUrl: newImageUrl || null,
                price: newPrice ? parseFloat(newPrice) : null,
                description: newDescription || null,
              }]);
              setNewColor("");
              setNewSize("");
              setNewMaterial("");
              setNewStock(0);
              setNewImageUrl(null);
              setNewPrice("");
              setNewDescription("");
            }}
          >
            + Add Variant Combination
          </Button>

          {variants.length > 0 && (
            <div className="space-y-2 mt-2">
              {variants.map((v, index) => (
                <div key={index} className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-muted p-2 rounded text-sm gap-2">
                  <div className="flex items-center gap-3">
                    {v.imageUrl && (
                      <img src={v.imageUrl} alt="Variant" className="h-12 w-12 rounded object-cover" />
                    )}
                    <div className="text-sm">
                      <div>
                        <strong>{v.color || 'N/A'}</strong> {v.size ? `• ${v.size}` : ''} {v.material ? `• ${v.material}` : ''}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Stock: {v.stock} {v.price != null && <>• ₵{Number(v.price).toLocaleString()}</>}
                      </div>
                      {v.description && <div className="mt-1 text-xs">{v.description}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVariants(variants.filter((_, i) => i !== index))}
                      className="text-destructive text-xs hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        </>
        )}

        {isRestaurant && (
          <div className="p-4 bg-muted rounded-lg space-y-3">
            <div>
              <p className="font-medium">Days on the menu</p>
              <p className="text-sm text-muted-foreground">Pick the days customers can order this dish. Leave all off if it's not a menu dish.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => {
                const on = formData.menu_days.includes(d.iso);
                return (
                  <Button key={d.iso} type="button" size="sm" variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    onClick={() => setFormData({ ...formData, menu_days: on ? formData.menu_days.filter((x) => x !== d.iso) : [...formData.menu_days, d.iso] })}>
                    {d.short}
                  </Button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">On other days this dish is hidden from the homepage and products page.</p>
          </div>
        )}

        <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
          <div>
            <p className="font-medium">This is a service</p>
            <p className="text-sm text-muted-foreground">No stock tracking needed</p>
          </div>
          <Switch
            checked={formData.is_service}
            onCheckedChange={(checked) => setFormData({ ...formData, is_service: checked })}
          />
        </div>

        <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
          <div>
            <p className="font-medium">Active listing</p>
            <p className="text-sm text-muted-foreground">Visible to customers</p>
          </div>
          <Switch
            checked={formData.is_active}
            onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
          />
        </div>
      </div>

      <div className="flex gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" variant="hero" disabled={!isValid || loading} className="flex-1">
          {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
          {product ? "Update" : "Add Product"}
        </Button>
      </div>
    </form>
  );
};

export default ProductForm;
