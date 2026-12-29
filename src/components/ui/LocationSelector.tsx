import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getGroupsByCity, type LocationGroup } from '@/config/locations';
import { Select, SelectContent, SelectTrigger } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, X, MapPin } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';

interface LocationSelectorProps {
  value: string;
  onChange: (location: string) => void;
  placeholder?: string | undefined;
  showAllOption?: boolean | undefined;
  allOptionLabel?: string | undefined;
  className?: string | undefined;
  disabled?: boolean | undefined;
  /** Limit the areas shown to a single city (Accra). */
  city?: string | null | undefined;
}

const GhanaLocationSelector = ({
  value,
  onChange,
  placeholder = 'Select area',
  showAllOption = false,
  allOptionLabel = 'All Areas',
  className = '',
  disabled = false,
  city,
}: LocationSelectorProps) => {
  // Areas follow the viewer's country; Kenya has no city split.
  const { country: viewer } = useAuth();
  const country = viewer ?? 'GH';
  const [groups, setGroups] = useState<LocationGroup[]>(() => getGroupsByCity(city, country));
  const [selectedGroup, setSelectedGroup] = useState<LocationGroup | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch admin-managed locations
  useEffect(() => {
    let cancelled = false;
    setGroups(getGroupsByCity(city, country));
    (async () => {
      let query = supabase
        .from('locations')
        .select('zone, name, display_order, city')
        .eq('is_active', true)
        .eq('country', country);
      if (city && country === 'GH') query = query.eq('city', city);
      const { data, error } = await query
        .order('zone', { ascending: true })
        .order('display_order', { ascending: true });
      if (cancelled || error || !data || data.length === 0) return;
      const byZone = new Map<string, { locations: string[]; city?: string | undefined }>();
      for (const row of data) {
        const entry: { locations: string[]; city?: string | undefined } = byZone.get(row.zone) || { locations: [], city: row.city };
        entry.locations.push(row.name);
        byZone.set(row.zone, entry);
      }
      const next: LocationGroup[] = Array.from(byZone.entries()).map(([zone, entry]) => ({
        id: zone.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: zone,
        city: entry.city,
        locations: entry.locations,
      }));
      setGroups(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [city, country]);

  const getGroupByLocation = (loc: string) =>
    groups.find((g) => g.locations.includes(loc));

  useEffect(() => {
    if (value && value !== 'All') {
      const group = getGroupByLocation(value);
      if (group) setSelectedGroup(group);
    }
  }, [value, groups]);

  const currentGroup = useMemo(
    () => (value && value !== 'All' ? getGroupByLocation(value) : null),
    [value, groups]
  );

  const handleClear = () => {
    onChange(showAllOption ? 'All' : '');
    setSelectedGroup(null);
  };

  const getDisplayValue = () => {
    if (!value || value === 'All') return showAllOption ? allOptionLabel : placeholder;
    return value;
  };

  return (
    <div className={`relative ${className}`}>
      <Select open={isOpen} onOpenChange={setIsOpen} value={value} disabled={disabled}>
        <SelectTrigger className="w-full">
          <div className="flex items-center gap-2 truncate">
            <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="truncate">{getDisplayValue()}</span>
            {currentGroup && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 hidden sm:inline-flex shrink-0">
                {currentGroup.name.split(' ')[0]}
              </Badge>
            )}
          </div>
        </SelectTrigger>
        <SelectContent className="bg-background border border-border min-w-[280px] max-h-[300px]">
          {!selectedGroup ? (
            <div className="py-1">
              {showAllOption && (
                <div
                  onClick={() => { onChange('All'); setIsOpen(false); }}
                  className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-accent rounded-sm transition-colors"
                >
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{allOptionLabel}</span>
                </div>
              )}
              {showAllOption && <div className="h-px bg-border my-1" />}
              <p className="px-3 py-1.5 text-xs text-muted-foreground font-medium">Select Zone</p>
              {groups.map((group) => (
                <div
                  key={group.id}
                  onClick={() => setSelectedGroup(group)}
                  className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-accent rounded-sm transition-colors"
                >
                  <span className="text-sm">{group.name}</span>
                  <Badge variant="outline" className="text-[10px] px-1.5">
                    {group.locations.length}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-1">
              <div className="flex items-center gap-2 px-2 py-1.5 border-b border-border mb-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 gap-1"
                  onClick={(e) => { e.stopPropagation(); setSelectedGroup(null); }}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Button>
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {selectedGroup.name}
                </span>
              </div>
              <div className="max-h-[200px] overflow-y-auto">
                {selectedGroup.locations.map((location) => (
                  <div
                    key={location}
                    onClick={() => { onChange(location); setIsOpen(false); }}
                    className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-accent rounded-sm transition-colors ${
                      value === location ? 'bg-accent' : ''
                    }`}
                  >
                    <span className="text-sm">{location}</span>
                    {value === location && (
                      <Badge className="text-[10px] px-1.5 py-0 ml-auto">Selected</Badge>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </SelectContent>
      </Select>

      {value && value !== 'All' && !showAllOption && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-8 top-1/2 -translate-y-1/2 p-1 hover:bg-accent rounded transition-colors"
        >
          <X className="h-3 w-3 text-muted-foreground" />
        </button>
      )}
    </div>
  );
};

const LocationSelector = (props: LocationSelectorProps) => {
  const { country } = useAuth();
  return country === "KE" ? (
    <Input value={props.value === "All" ? "" : props.value} onChange={(e) => props.onChange(e.target.value)}
      placeholder="Your town or neighbourhood in Kenya" disabled={props.disabled} className={props.className} />
  ) : <GhanaLocationSelector {...props} />;
};
export default LocationSelector;
