// frontend/src/pages/settings/SettingsPage.tsx
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Save, Upload, Trash2, Store, Receipt, Percent, Bell, Image as ImageIcon,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useSettings,
  useUpdateSettings,
  useUploadLogo,
  useDeleteLogo,
} from "../../hooks/useSettings";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

const schema = z.object({
  shop_name: z.string().min(2, "Min 2 chars").max(200),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  receipt_footer: z.string().optional(),
  receipt_prefix: z.string().min(1, "Required").max(20),
  tax_enabled: z.boolean(),
  tax_name: z.string().min(1, "Required").max(50),
  tax_rate: z.string().refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0 && parseFloat(v) <= 100, "0–100"),
  low_stock_alerts_enabled: z.boolean(),
});
type FormData = z.infer<typeof schema>;

export function SettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMINISTRATOR";
  const { toast } = useToast();
  const { data, isLoading } = useSettings();
  const updateMut = useUpdateSettings();
  const uploadMut = useUploadLogo();
  const deleteMut = useDeleteLogo();

  const fileRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      shop_name: "",
      address: "",
      phone: "",
      email: "",
      receipt_footer: "",
      receipt_prefix: "SL",
      tax_enabled: false,
      tax_name: "VAT",
      tax_rate: "0",
      low_stock_alerts_enabled: true,
    },
  });

  useEffect(() => {
    if (data) {
      form.reset({
        shop_name: data.shop_name,
        address: data.address ?? "",
        phone: data.phone ?? "",
        email: data.email ?? "",
        receipt_footer: data.receipt_footer ?? "",
        receipt_prefix: data.receipt_prefix,
        tax_enabled: data.tax_enabled,
        tax_name: data.tax_name,
        tax_rate: data.tax_rate,
        low_stock_alerts_enabled: data.low_stock_alerts_enabled,
      });
      setLogoPreview(data.logo_url ? `${API_URL}${data.logo_url}` : null);
    }
  }, [data, form]);

  async function onSubmit(d: FormData) {
    try {
      await updateMut.mutateAsync({
        ...d,
        address: d.address || null,
        phone: d.phone || null,
        email: d.email || null,
        receipt_footer: d.receipt_footer || null,
      });
      toast("success", "Settings saved");
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function onLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const updated = await uploadMut.mutateAsync(f);
      setLogoPreview(updated.logo_url ? `${API_URL}${updated.logo_url}` : null);
      toast("success", "Logo updated");
    } catch (err) {
      toast("error", getErrorMessage(err));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeLogo() {
    if (!confirm("Remove your logo?")) return;
    try {
      await deleteMut.mutateAsync();
      setLogoPreview(null);
      toast("success", "Logo removed");
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading settings..." />;

  const taxEnabled = form.watch("tax_enabled");
  const alertsEnabled = form.watch("low_stock_alerts_enabled");
  const disabled = !isAdmin;

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Business Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure your shop identity, receipts, tax, and alerts.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {/* Shop Logo */}
        <Card>
          <CardHeader title="Shop Logo" subtitle="Shown in the sidebar and on receipts" />
          <CardBody className="flex items-center gap-6">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Logo"
                className="h-24 w-24 rounded-lg object-contain bg-gray-50 border border-gray-200 p-2"
              />
            ) : (
              <div className="h-24 w-24 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center">
                <ImageIcon className="h-8 w-8 text-gray-400" />
              </div>
            )}
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/svg+xml"
                onChange={onLogoChange}
                className="hidden"
                disabled={disabled}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileRef.current?.click()}
                  loading={uploadMut.isPending}
                  disabled={disabled}
                >
                  <Upload className="h-4 w-4" /> Upload Logo
                </Button>
                {logoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={removeLogo}
                    loading={deleteMut.isPending}
                    disabled={disabled}
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                JPG, PNG, WebP, or SVG. Max 2 MB. Square format works best.
              </p>
            </div>
          </CardBody>
        </Card>

        {/* Shop Identity */}
        <Card>
          <CardHeader title="Shop Information" subtitle="Appears on all receipts" />
          <CardBody className="space-y-4">
            <Input
              label="Shop Name *"
              {...form.register("shop_name")}
              error={form.formState.errors.shop_name?.message}
              disabled={disabled}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Address
              </label>
              <textarea
                {...form.register("address")}
                rows={2}
                disabled={disabled}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200 disabled:bg-gray-100"
                placeholder="e.g. Shop 12, Balogun Market, Lagos"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Phone" {...form.register("phone")} disabled={disabled} />
              <Input
                label="Email"
                type="email"
                {...form.register("email")}
                error={form.formState.errors.email?.message}
                disabled={disabled}
              />
            </div>
          </CardBody>
        </Card>

        {/* Receipt Settings */}
        <Card>
          <CardHeader title="Receipt Settings" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Receipt Prefix *"
                {...form.register("receipt_prefix")}
                error={form.formState.errors.receipt_prefix?.message}
                hint="Prefixes sale references (e.g. SL-20261201-0001)"
                disabled={disabled}
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Receipt Footer
                </label>
                <textarea
                  {...form.register("receipt_footer")}
                  rows={2}
                  disabled={disabled}
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200 disabled:bg-gray-100"
                  placeholder="Thank you for your business!"
                />
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Tax Settings */}
        <Card>
          <CardHeader title="Tax Configuration" subtitle="Optional — disabled by default" />
          <CardBody className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                {...form.register("tax_enabled")}
                disabled={disabled}
                className="h-4 w-4 rounded"
              />
              <span className="text-sm font-medium text-gray-700">
                Enable tax on sales
              </span>
            </label>

            {taxEnabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-7">
                <Input
                  label="Tax Name"
                  {...form.register("tax_name")}
                  error={form.formState.errors.tax_name?.message}
                  placeholder="e.g. VAT, GST, Sales Tax"
                  disabled={disabled}
                />
                <Input
                  label="Tax Rate (%)"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  {...form.register("tax_rate")}
                  error={form.formState.errors.tax_rate?.message}
                  disabled={disabled}
                />
              </div>
            )}
          </CardBody>
        </Card>

        {/* Low Stock Alerts */}
        <Card>
          <CardHeader title="Low Stock Alerts" />
          <CardBody>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                {...form.register("low_stock_alerts_enabled")}
                disabled={disabled}
                className="h-4 w-4 rounded"
              />
              <div>
                <span className="text-sm font-medium text-gray-700">
                  Show low-stock alerts on dashboard
                </span>
                <p className="text-xs text-gray-500">
                  Warn when product stock falls below minimum
                </p>
              </div>
            </label>
          </CardBody>
        </Card>

        {/* Save button */}
        {isAdmin && (
          <div className="flex justify-end">
            <Button type="submit" loading={updateMut.isPending} size="lg">
              <Save className="h-4 w-4" /> Save Settings
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}