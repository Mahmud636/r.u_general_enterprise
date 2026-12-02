// frontend/src/pages/products/ProductsPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Package, Edit, Trash2, AlertTriangle, Image as ImageIcon } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useProducts,
  useDeactivateProduct,
  useUploadProductImage,
} from "../../hooks/useProducts";
import { useCategories } from "../../hooks/useCategories";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Pagination } from "../../components/Pagination";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Card, CardBody } from "../../components/Card";
import { ProductThumb } from "../../components/ProductThumb";
import { formatNaira, formatQty } from "../../utils/format";
import type { Product } from "../../api/products";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

export function ProductsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [stockFilter, setStockFilter] = useState<"" | "low" | "out" | "in">("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  const { data: categoriesData } = useCategories({ active_only: true, per_page: 100 });

  const params = {
    page,
    per_page: 20,
    q: search.trim() || undefined,
    category_id: categoryId === "" ? undefined : Number(categoryId),
    stock: stockFilter || undefined,
  };

  const { data, isLoading, isError, error } = useProducts(params);
  const deleteMut = useDeactivateProduct();
  const uploadMut = useUploadProductImage();

  function askDelete(p: Product) {
    setPendingDelete(p);
    setConfirmOpen(true);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteMut.mutateAsync(pendingDelete.id);
      toast("success", "Product deactivated");
      setConfirmOpen(false);
      setPendingDelete(null);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function onImageSelected(p: Product, file: File) {
    try {
      await uploadMut.mutateAsync({ id: p.id, file });
      toast("success", "Image uploaded");
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your inventory items and units.
          </p>
        </div>
        {isAdmin && (
          <Link to="/products/new">
            <Button>
              <Plus className="h-4 w-4" /> Add Product
            </Button>
          </Link>
        )}
      </div>

      {/* Filters */}
      <Card>
        <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, SKU, or barcode..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value === "" ? "" : Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
          >
            <option value="">All categories</option>
            {categoriesData?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value as any);
              setPage(1);
            }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
          >
            <option value="">All stock levels</option>
            <option value="in">In stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load products: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Package className="h-7 w-7" />}
              title="No products yet"
              description={
                search || categoryId || stockFilter
                  ? "No products match your filters."
                  : "Add your first product to start tracking inventory."
              }
              action={
                isAdmin && !search && !categoryId && !stockFilter ? (
                  <Link to="/products/new">
                    <Button>
                      <Plus className="h-4 w-4" /> Add Product
                    </Button>
                  </Link>
                ) : null
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-3 w-16" />
                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Price</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((p) => {
                    const imgSrc = p.image_url ? `${API_URL}${p.image_url}` : null;
                    return (
                      <tr key={p.id} className="hover:bg-gray-50">
                        <td className="px-3 py-3">
                          <ProductThumb src={imgSrc} alt={p.name} size={40} />
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-sm font-medium text-gray-900">{p.name}</div>
                          {p.sku && <div className="text-xs text-gray-500">SKU: {p.sku}</div>}
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-600">{p.category_name}</td>
                        <td className="px-3 py-3 text-sm text-right text-gray-800 font-medium">
                          {formatNaira(p.selling_price)}
                        </td>
                        <td className="px-3 py-3 text-sm text-right">
                          <div className="font-medium text-gray-800">
                            {formatQty(p.current_stock)} {p.base_unit}
                          </div>
                          {p.is_out_of_stock ? (
                            <Badge variant="danger">Out of stock</Badge>
                          ) : p.is_low_stock ? (
                            <Badge variant="warning">Low stock</Badge>
                          ) : (
                            <span className="text-xs text-gray-400">In stock</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-sm">
                          {p.is_active ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="neutral">Inactive</Badge>
                          )}
                        </td>
                        <td className="px-3 py-3 text-sm text-right whitespace-nowrap space-x-2">
                          {isAdmin && (
                            <>
                              <Link
                                to={`/products/${p.id}/edit`}
                                className="text-brand-600 hover:text-brand-800"
                                title="Edit"
                              >
                                <Edit className="h-4 w-4 inline" />
                              </Link>
                              {p.is_active && (
                                <button
                                  onClick={() => askDelete(p)}
                                  className="text-red-600 hover:text-red-800"
                                  title="Deactivate"
                                >
                                  <Trash2 className="h-4 w-4 inline" />
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>

        {data && data.items.length > 0 && (
          <div className="px-5 py-3 border-t border-gray-200">
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              total={data.pagination.total}
              perPage={data.pagination.per_page}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setPendingDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Deactivate Product"
        message={`Deactivate "${pendingDelete?.name}"? It will be hidden from POS and product lists.`}
        confirmLabel="Deactivate"
        destructive
        loading={deleteMut.isPending}
      />
    </div>
  );
}