import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Settings as SettingsIcon, Save, Building2, Smartphone, Calendar, Cloud, Shield, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ACADEMY_CONFIG, getAcademicYear } from '@/config/academy';
import BrandLoader from '@/components/BrandLoader';

const Settings = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [merchantName, setMerchantName] = useState<string>(ACADEMY_CONFIG.name);
  const [upiId, setUpiId] = useState<string>('');
  const [phone, setPhone] = useState<string>(ACADEMY_CONFIG.primaryPhone);
  const [address, setAddress] = useState<string>(ACADEMY_CONFIG.addressFull);
  const [saving, setSaving] = useState(false);
  const [r2Bucket, setR2Bucket] = useState('');
  const [savingStorage, setSavingStorage] = useState(false);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);

  const { data: settingsRow, isLoading } = useQuery({
    queryKey: ['institution-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('institution_settings')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (settingsRow) {
      setMerchantName(settingsRow.merchant_name || ACADEMY_CONFIG.name);
      setUpiId(settingsRow.upi_id || '');
      setPhone(settingsRow.phone || ACADEMY_CONFIG.primaryPhone);
      setAddress(settingsRow.address || ACADEMY_CONFIG.addressFull);
      setR2Bucket(((settingsRow as Record<string, unknown>).r2_bucket as string) || '');
    }
  }, [settingsRow]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!merchantName.trim() || !upiId.trim()) {
      toast({
        title: 'Missing Required Fields',
        description: 'Institution name and UPI ID are required.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        merchant_name: merchantName.trim(),
        upi_id: upiId.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        r2_bucket: r2Bucket.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (settingsRow?.id) {
        const { error } = await supabase
          .from('institution_settings')
          .update(payload)
          .eq('id', settingsRow.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('institution_settings')
          .insert([payload]);
        if (error) throw error;
      }

      await queryClient.invalidateQueries({ queryKey: ['institution-settings'] });
      toast({
        title: 'Settings Saved',
        description: 'Institution profile and UPI configuration updated successfully.',
      });
    } catch (error) {
      toast({
        title: 'Failed to Save Settings',
        description: error instanceof Error ? error.message : 'Please check permissions and try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const { data: staffUsers = [], refetch: refetchStaff } = useQuery({
    queryKey: ['authorized-users-list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('authorized_users')
        .select('id, email, name, role, is_active')
        .order('created_at', { ascending: true });
      if (error) return [];
      return data || [];
    },
  });

  const handleToggleStaffRole = async (staffId: string, currentRole: string) => {
    const nextRole = currentRole === 'admin' ? 'teacher' : 'admin';
    const { error } = await supabase
      .from('authorized_users')
      .update({ role: nextRole })
      .eq('id', staffId);

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return;
    }

    toast({
      title: 'Role Updated',
      description: `Changed staff access to ${nextRole === 'admin' ? 'Super Admin' : 'Teacher'}.`,
    });
    await refetchStaff();
  };

  const handleSaveStorage = async () => {
    if (!settingsRow?.id) {
      toast({
        title: 'Save the profile first',
        description: 'Storage settings need an existing institution record.',
        variant: 'destructive',
      });
      return;
    }
    setSavingStorage(true);
    try {
      const { error } = await supabase
        .from('institution_settings')
        .update({ r2_bucket: r2Bucket.trim() || null, updated_at: new Date().toISOString() })
        .eq('id', settingsRow.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['institution-settings'] });
      toast({ title: 'Storage Saved', description: 'Document storage bucket updated.' });
    } catch (error) {
      toast({
        title: 'Failed to Save Storage',
        description: error instanceof Error ? error.message : 'Please check permissions and try again.',
        variant: 'destructive',
      });
    } finally {
      setSavingStorage(false);
    }
  };

  const handleAddStaff = async () => {
    const email = staffEmail.trim().toLowerCase();
    if (!email) {
      toast({ title: 'Email required', description: 'Enter the staff email address.', variant: 'destructive' });
      return;
    }
    setSavingStaff(true);
    try {
      const { error } = await supabase.from('authorized_users').insert([{
        email,
        name: staffName.trim() || email,
        role: 'teacher',
        is_active: true,
      }]);
      if (error) throw error;
      setStaffEmail('');
      setStaffName('');
      await refetchStaff();
      toast({ title: 'Staff Added', description: `${email} can now sign in as a Teacher.` });
    } catch (error) {
      toast({
        title: 'Failed to Add Staff',
        description: error instanceof Error ? error.message : 'Please check permissions and try again.',
        variant: 'destructive',
      });
    } finally {
      setSavingStaff(false);
    }
  };

  const handleRemoveStaff = async (staffId: string, email: string) => {
    const { error } = await supabase.from('authorized_users').delete().eq('id', staffId);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return;
    }
    await refetchStaff();
    toast({ title: 'Staff Removed', description: `${email} can no longer sign in.` });
  };

  if (isLoading) {
    return <BrandLoader size="md" label="Loading academy settings…" />;
  }

  return (
    <div className="space-y-5 animate-in">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-[12px] bg-tertiary-container/15 text-tertiary">
            <SettingsIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Institution Settings
            </h1>
            <p className="text-sm text-on-surface-variant">
              Configure campus details, receipt headers, and UPI merchant credentials
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-outline-variant bg-surface-container-low">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-primary" />
              Academy Profile & Payment Details
            </CardTitle>
            <CardDescription>
              Used on student fee payment sheets, official A5 PDF receipts, and admission headers.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="merchantName">Institution / Merchant Name *</Label>
                  <Input
                    id="merchantName"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Visiona Education Academy"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="upiId">Merchant UPI ID *</Label>
                  <div className="relative">
                    <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                    <Input
                      id="upiId"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="merchant@upi"
                      className="pl-9 font-numeric"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Contact Phone</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 73494 20496"
                  className="font-numeric"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">Campus Address</Label>
                <Textarea
                  id="address"
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="21st Cross, Vidyagiri, Bagalkot, Karnataka"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button type="submit" disabled={saving} className="gap-2 w-full sm:w-auto">
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving changes…' : 'Save Settings'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Active Academic Year
              </span>
              <Calendar className="h-4 w-4 text-primary" />
            </div>
            <p className="font-numeric text-2xl font-bold text-on-surface">
              {getAcademicYear(false)}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              Calculated automatically on the April–March academic cycle.
            </p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Object Storage
              </span>
              <Cloud className="h-4 w-4 text-primary" />
            </div>
            <div className="flex items-center gap-2 mb-1">
              <p className="font-bold text-base text-on-surface">Cloudflare R2</p>
              <Badge variant={r2Bucket.trim() ? 'success' : 'outline'} className="text-[10px]">
                {r2Bucket.trim() ? 'Configured' : 'Not set'}
              </Badge>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r2Bucket">Bucket name</Label>
              <Input
                id="r2Bucket"
                value={r2Bucket}
                onChange={(e) => setR2Bucket(e.target.value)}
                placeholder="visiona-documents"
                className="font-numeric"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleSaveStorage()}
                disabled={savingStorage}
                className="w-full h-9 gap-2"
              >
                <Save className="h-3.5 w-3.5" />
                {savingStorage ? 'Saving…' : 'Save storage'}
              </Button>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Staff Roles
              </span>
              <Shield className="h-4 w-4 text-tertiary" />
            </div>
            <div className="space-y-2 rounded-lg border border-dashed border-outline-variant p-2.5">
              <div className="grid grid-cols-1 gap-2">
                <Input
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Staff name (optional)"
                  className="h-9 text-xs"
                />
                <Input
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="h-9 text-xs"
                />
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleAddStaff()}
                disabled={savingStaff}
                className="w-full h-9 gap-2"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingStaff ? 'Adding…' : 'Add staff account'}
              </Button>
            </div>
            {staffUsers.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                No staff accounts found in authorized_users.
              </p>
            ) : (
              <div className="space-y-2">
                {staffUsers.map((staff: any) => (
                  <div
                    key={staff.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-outline-variant bg-surface-container-low"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-on-surface truncate">
                        {staff.name || staff.email}
                      </p>
                      <p className="text-[11px] text-on-surface-variant truncate">
                        {staff.email}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={staff.role === 'admin' ? 'default' : 'outline'}
                      onClick={() => void handleToggleStaffRole(staff.id, staff.role)}
                      className="h-7 px-2.5 text-[11px] shrink-0"
                    >
                      {staff.role === 'admin' ? 'Super Admin' : 'Teacher'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${staff.email}`}
                      onClick={() => void handleRemoveStaff(staff.id, staff.email)}
                      className="h-7 w-7 p-0 shrink-0 text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Settings;
