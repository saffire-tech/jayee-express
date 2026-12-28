import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Store } from 'lucide-react';

interface Link { id: string; status: string; store_id: string; store_name?: string }

const RiderInvites = ({ onChange }: { onChange?: () => void }) => {
  const { user } = useAuth();
  const [links, setLinks] = useState<Link[]>([]);

  const load = async () => {
    if (!user) return;
    const { data } = await (supabase as any)
      .from('store_riders')
      .select('id, status, store_id')
      .eq('rider_user_id', user.id)
      .in('status', ['invited', 'active']);
    const rows = (data || []) as Link[];
    const ids = [...new Set(rows.map((r) => r.store_id))];
    const { data: stores } = ids.length
      ? await supabase.from('stores').select('id, name').in('id', ids)
      : { data: [] as any[] };
    const names = new Map((stores || []).map((s: any) => [s.id, s.name]));
    setLinks(rows.map((r) => ({ ...r, store_name: names.get(r.store_id) || 'A shop' })));
  };

  useEffect(() => { load(); }, [user]);

  const respond = async (id: string, accept: boolean) => {
    const { error } = await (supabase.rpc as any)('respond_rider_invite', { _id: id, _accept: accept });
    if (error) { toast.error(error.message); return; }
    toast.success(accept ? 'You are now a rider for this shop' : 'Invite declined');
    await load();
    onChange?.();
  };

  if (links.length === 0) return null;

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <h3 className="font-semibold text-sm">My shops</h3>
        {links.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2"><Store className="h-4 w-4 text-primary" />{l.store_name}</span>
            {l.status === 'invited' ? (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => respond(l.id, true)}>Accept</Button>
                <Button size="sm" variant="outline" onClick={() => respond(l.id, false)}>Decline</Button>
              </div>
            ) : (
              <Badge variant="outline" className="border-green-600 text-green-600">Signed on</Badge>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default RiderInvites;
