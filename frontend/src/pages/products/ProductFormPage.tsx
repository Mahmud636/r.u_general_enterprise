// frontend/src/pages/products/ProductFormPage.tsx
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Plus, Trash2, Upload, X } from "lucide-react";

import { useToast } from "../../components/Toast";
import { useCategories } from "../../hooks/useCategories";
import {
  useProduct,
  useCreateProduct,
  useUpdateProduct,
  useUploadProductImage,
} from "../../hooks/useProducts";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { formatNaira } from "../../utils/format";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

const unitRowSchema = z.object({
  unit_name: z.string().min(1, "Required"),
  conversion_factor: z
    .string()
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, "> 0"),
});

const schema = z.object({
  name: z.string().min(2, "Min 2 chars").max(200),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  description: z.string().optional(),
  category_id: z.coerce.number().int().positive("Choose a category"),
  purchase_cost: z
    .string()
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, "Invalid"),
  selling_price: z
    .string()
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, "Invalid"),
  base_unit: z.string().min(1, "Required").max(30),
  minimum_stock: z
    .string()
    .refine((v) => v === "" || (!isNaN(parseFloat(v)) && parseFloat(v) >= 0), "Invalid"),
  units: z.array(unitRowSchema).default([]),
});

type FormData = z.infer<typeof schema>;

export function ProductFormPage() {
  const { id } = useParams();
  const productId = id ? parseInt(id, 10) : null;
  const isEdit = !!productId;
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: product, isLoading } = useProduct(productId);
  const { data: categories } = useCategories({ active_only: true, per_page: 100 });
  const createMut = useCreateProduct();
  const updateMut = useUpdateProduct();
  const uploadMut = useUploadProductImage();

  const fileRef = useRef<HTMLInputElement>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      sku: "",
      barcode: "",
      description: "",
      category_id: 0,
      purchase_cost: "0.00",
      selling_price: "0.00",
      base_unit: "piece",
      minimum_stock: "0",
      units: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "units",
  });

  // Hydrate the form when editing
  useEffect(() => {
    if (isEdit && product) {
      form.reset({
        name: product.name,
        sku: product.sku ?? "",
        barcode: product.barcode ?? "",
        description: product.description ?? "",
        category_id: product.category_id,
        purchase_cost: product.purchase_cost,
        selling_price: product.selling_price,
        base_unit: product.base_unit,
        minimum_stock: product.minimum_stock,
        units: product.units.map((u) => ({
          unit_name: u.unit_name,
          conversion_factor: u.conversion_factor,
        })),
      });
      if (product.image_url) setImagePreview(`${API_URL}${product.image_url}`);
    }
  }, [isEdit, product, form]);

  async function onSubmit(data: FormData) {
    const payload = {
      ...data,
      sku: data.sku || null,
      barcode: data.barcode || null,
      description: data.description || null,
      minimum_stock: data.minimum_stock || "0",
      units: data.units.map((u) => ({
        unit_name: u.unit_name.trim(),
        conversion_factor: u.conversion_factor,
      })),
    };
    try {
      if (isEdit && productId) {
        await updateMut.mutateAsync({ id: productId, payload });
        toast("success", "Product updated");
        if (imageFile) {
          try {
            await uploadMut.mutateAsync({ id: productId, file: imageFile });
          } catch (err) {
            toast("error", "Product saved, but image upload failed: " + getErrorMessage(err));
          }
        }
        navigate("/products");
      } else {
        const created = await createMut.mutateAsync(payload);
        if (imageFile) {
          try {
            await uploadMut.mutateAsync({ id: created.id, file: imageFile });
          } catch (err) {
            toast("error", "Product saved, but image upload failed: " + getErrorMessage(err));
          }
        }
        toast("success", "Product created");
        navigate("/products");
      }
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  function onImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  }

  function clearImage() {
    setImageFile(null);
    setImagePreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  if (isEdit && isLoading) {
    return <LoadingSpinner label="Loading product..." />;
  }

  const purchaseCost = parseFloat(form.watch("purchase_cost") || "0");
  const sellingPrice = parseFloat(form.watch("selling_price") || "0");
  const margin = sellingPrice - purchaseCost;
  const marginPct = purchaseCost > 0 ? (margin / purchaseCost) * 100 : 0;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/products" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit ? "Edit Product" : "Add Product"}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isEdit ? "Update product details and units" : "Create a new product with units"}
          </p>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {/* Basic info */}
        <Card>
          <CardHeader title="Basic Information" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Product Name *"
                {...form.register("name")}
                error={form.formState.errors.name?.message}
                placeholder="e.g. Maggi Cubes"
              />
              <Select
                label="Category *"
                {...form.register("category_id")}
                error={form.formState.errors.category_id?.message}
              >
                <option value={0}>Select category...</option>
                {categories?.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Input
                label="SKU"
                {...form.register("sku")}
                placeholder="Optional internal code"
              />
              <Input
                label="Barcode"
                {...form.register("barcode")}
                placeholder="Optional scan code"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                {...form.register("description")}
                rows={2}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
                placeholder="Optional description"
              />
            </div>
          </CardBody>
        </Card>

        {/* Pricing & stock */}
        <Card>
          <CardHeader title="Pricing & Stock" subtitle="Prices in Nigerian Naira (₦)" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Purchase Cost (₦) *"
                type="number"
                step="0.01"
                min="0"
                {...form.register("purchase_cost")}
                error={form.formState.errors.purchase_cost?.message}
              />
              <Input
                label="Selling Price (₦) *"
                type="number"
                step="0.01"
                min="0"
                {...form.register("selling_price")}
                error={form.formState.errors.selling_price?.message}
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Base Unit *
                </label>
                <Input
                  {...form.register("base_unit")}
                  error={form.formState.errors.base_unit?.message}
                  placeholder="sachet, piece, kg..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <Input
                label="Minimum Stock (alert threshold)"
                type="number"
                step="0.001"
                min="0"
                {...form.register("minimum_stock")}
                error={form.formState.errors.minimum_stock?.message}
                hint="Low-stock alert triggers below this"
              />
              <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-sm">
                <div className="text-xs text-gray-500">Gross Margin</div>
                <div className={`font-semibold ${margin >= 0 ? "text-green-700" : "text-red-700"}`}>
                  {formatNaira(margin)} {purchaseCost > 0 && `(${marginPct.toFixed(1)}%)`}
                </div>
              </div>
              <div className="text-xs text-gray-500 self-end pb-2">
                Margin = selling price − purchase cost
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Units */}
        <Card>
          <CardHeader
            title="Unit Conversions"
            subtitle="E.g. 1 carton = 100 sachets. Stock is tracked in the base unit."
          />
          <CardBody className="space-y-3">
            {fields.length === 0 && (
              <p className="text-sm text-gray-500">
                No extra units yet. Add one to sell in cartons, bags, or packs.
              </p>
            )}

            {fields.map((field, idx) => (
              <div key={field.id} className="flex items-end gap-2">
                <div className="w-32">
                  <label className="block text-xs text-gray-500 mb-1">1</label>
                  <Input
                    {...form.register(`units.${idx}.unit_name` as const)}
                    placeholder="carton"
                    error={form.formState.errors.units?.[idx]?.unit_name?.message}
                  />
                </div>
                <div className="text-sm text-gray-500 pb-2">=</div>
                <div className="w-32">
                  <Input
                    type="number"
                    step="0.001"
                    min="0.001"
                    {...form.register(`units.${idx}.conversion_factor` as const)}
                    placeholder="100"
                    error={form.formState.errors.units?.[idx]?.conversion_factor?.message}
                  />
                </div>
                <div className="text-sm text-gray-500 pb-2">
                  {form.watch("base_unit") || "base units"}
                </div>
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  className="text-red-500 hover:text-red-700 pb-2"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => append({ unit_name: "", conversion_factor: "1" })}
            >
              <Plus className="h-4 w-4" /> Add Unit
            </Button>
          </CardBody>
        </Card>

        {/* Image */}
        <Card>
          <CardHeader title="Product Image" subtitle="JPG, PNG, or WebP — max 2 MB" />
          <CardBody>
            <div className="flex items-center gap-4">
              {imagePreview ? (
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="preview"
                    className="h-24 w-24 rounded-lg object-cover border border-gray-200"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 shadow"
                    title="Remove"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div className="h-24 w-24 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400">
                  <Upload className="h-6 w-6" />
                </div>
              )}
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={onImageChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileRef.current?.click()}
                >
                  Choose Image
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Link to="/products">
            <Button type="button" variant="secondary">
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={createMut.isPending || updateMut.isPending || uploadMut.isPending}>
            {isEdit ? "Save Changes" : "Create Product"}
          </Button>
        </div>
      </form>
    </div>
  );
}