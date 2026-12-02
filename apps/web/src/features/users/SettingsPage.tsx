import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { updateProfileSchema } from '@quorum/shared';
import type { z } from 'zod';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input, Textarea } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/states';
import { applyServerErrors } from '@/lib/forms';
import { useLogoutAll, useUser } from '@/features/auth/api';
import { useRemoveAvatar, useUpdateProfile, useUploadAvatar } from './api';

type FormValues = z.input<typeof updateProfileSchema>;
const MAX_BYTES = 2 * 1024 * 1024;

export function SettingsPage() {
  const user = useUser();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const update = useUpdateProfile();
  const upload = useUploadAvatar();
  const removeAvatar = useRemoveAvatar();
  const logoutAll = useLogoutAll();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: user.name, bio: user.bio, location: user.location },
  });

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) return toast.error('Images must be 2 MB or smaller');
    upload.mutate(file, {
      onSuccess: () => toast.success('Profile photo updated'),
      onError: (err) => toast.error(err.message),
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Settings" description={`Signed in as ${user.email}`} />

      <Card>
        <CardHeader>
          <CardTitle>Profile photo</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-5">
          <Avatar user={user} size="lg" />
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              aria-label="Upload profile photo"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              loading={upload.isPending}
              onClick={() => fileInput.current?.click()}
            >
              Upload photo
            </Button>
            {user.avatarUrl && (
              <Button
                variant="ghost"
                size="sm"
                loading={removeAvatar.isPending}
                onClick={() => removeAvatar.mutate()}
              >
                Remove
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((values) =>
              update.mutate(updateProfileSchema.parse(values), {
                onSuccess: ({ user: u }) => {
                  toast.success('Profile saved');
                  reset({ name: u.name, bio: u.bio, location: u.location });
                },
                onError: (err) => applyServerErrors(err, setError),
              }),
            )}
            className="space-y-4"
            noValidate
          >
            <FormField label="Name" error={errors.name?.message}>
              <Input {...register('name')} />
            </FormField>
            <FormField label="Location" error={errors.location?.message}>
              <Input {...register('location')} />
            </FormField>
            <FormField label="Bio" error={errors.bio?.message} hint="Up to 280 characters">
              <Textarea rows={3} {...register('bio')} />
            </FormField>
            <div className="flex justify-end">
              <Button type="submit" loading={update.isPending} disabled={!isDirty}>
                Save profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Sign out of Quorum on every device, including this one.
          </p>
          <Button
            variant="secondary"
            loading={logoutAll.isPending}
            onClick={() => logoutAll.mutate(undefined, { onSuccess: () => navigate('/login') })}
          >
            Sign out everywhere
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
