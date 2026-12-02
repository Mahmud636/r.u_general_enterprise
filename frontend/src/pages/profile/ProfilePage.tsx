import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import { changePasswordRequest, updateProfileRequest, uploadAvatarRequest } from "../../api/auth";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { Camera, UserCircle } from "lucide-react";

const profileSchema = z.object({
  username: z.string().min(3, "Min 3 chars"),
  email: z.string().email("Invalid email"),
  full_name: z.string().optional(),
  phone: z.string().optional(),
});
type ProfileForm = z.infer<typeof profileSchema>;

const passwordSchema = z.object({
  current_password: z.string().min(1, "Required"),
  new_password: z.string().min(8, "Min 8 chars"),
});
type PasswordForm = z.infer<typeof passwordSchema>;

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: user?.username ?? "",
      email: user?.email ?? "",
      full_name: user?.full_name ?? "",
      phone: user?.phone ?? "",
    },
  });

  const passwordForm = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  async function onProfileSubmit(data: ProfileForm) {
    try {
      const updated = await updateProfileRequest(data);
      setUser(updated);
      toast("success", "Profile updated");
    } catch (err) { toast("error", getErrorMessage(err)); }
  }

  async function onPasswordSubmit(data: PasswordForm) {
    try {
      await changePasswordRequest(data.current_password, data.new_password);
      toast("success", "Password changed");
      passwordForm.reset();
    } catch (err) { toast("error", getErrorMessage(err)); }
  }

  async function onAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    try {
      const updated = await uploadAvatarRequest(file);
      setUser(updated);
      toast("success", "Avatar updated");
    } catch (err) { toast("error", getErrorMessage(err)); }
    finally { setAvatarBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your account, password and photo.</p>
      </div>

      <Card>
        <CardHeader title="Profile photo" />
        <CardBody className="flex items-center gap-4">
          {user?.avatar_url ? (
            <img src={`${import.meta.env.VITE_API_URL}${user.avatar_url}`} alt="avatar" className="h-20 w-20 rounded-full object-cover border" />
          ) : (
            <UserCircle className="h-20 w-20 text-brand-600" />
          )}
          <div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onAvatarChange} />
            <Button type="button" variant="secondary" loading={avatarBusy} onClick={() => fileRef.current?.click()}>
              <Camera className="h-4 w-4" /> Change photo
            </Button>
            <p className="text-xs text-gray-500 mt-2">JPG, PNG or WebP. Max 2 MB.</p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Account details" />
        <CardBody>
          <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Username" {...profileForm.register("username")} error={profileForm.formState.errors.username?.message} />
              <Input label="Email" type="email" {...profileForm.register("email")} error={profileForm.formState.errors.email?.message} />
              <Input label="Full name" {...profileForm.register("full_name")} error={profileForm.formState.errors.full_name?.message} />
              <Input label="Phone" {...profileForm.register("phone")} error={profileForm.formState.errors.phone?.message} />
            </div>
            <Button type="submit" loading={profileForm.formState.isSubmitting}>Save changes</Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Change password" subtitle="Your current password is required." />
        <CardBody>
          <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
            <Input label="Current password" type="password" {...passwordForm.register("current_password")} error={passwordForm.formState.errors.current_password?.message} />
            <Input label="New password" type="password" {...passwordForm.register("new_password")} error={passwordForm.formState.errors.new_password?.message} hint="At least 8 characters" />
            <Button type="submit" loading={passwordForm.formState.isSubmitting}>Update password</Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}