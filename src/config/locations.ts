export interface LocationGroup {
  id: string;
  name: string;
  city?: string | undefined;
  locations: string[];
}

// Jayee Express serves Accra only.
export const DEFAULT_CITY = 'Accra';

// Communities grouped by zone in Accra.
export const LOCATION_GROUPS: LocationGroup[] = [
  { id: "smsh", name: "SMSH", city: "Accra", locations: ["SMSH"] },
  {
    id: 'accra-central',
    name: 'Accra Central',
    city: 'Accra',
    locations: [
      'Osu', 'Adabraka', 'Asylum Down', 'Ridge', 'Kokomlemle', 'North Ridge',
      'Tudu', 'Jamestown', 'Korle Gonno',
    ],
  },
  {
    id: 'accra-east',
    name: 'Accra East',
    city: 'Accra',
    locations: [
      'East Legon', 'Adenta', 'Madina', 'Ashaley Botwe', 'Teshie', 'Nungua',
      'Spintex', 'Baatsona', 'Airport Residential', 'Cantonments', 'Labone',
    ],
  },
  {
    id: 'accra-west',
    name: 'Accra West',
    city: 'Accra',
    locations: [
      'Dansoman', 'Kaneshie', 'Odorkor', 'Mallam', 'Weija', 'Gbawe',
      'Darkuman', 'Lapaz', 'Achimota',
    ],
  },
  {
    id: 'accra-north',
    name: 'Accra North',
    city: 'Accra',
    locations: [
      'Tesano', 'Dome', 'Kwabenya', 'Haatso', 'Agbogba', 'Ashongman',
      'Legon', 'Abelemkpe', 'Dzorwulu',
    ],
  },
  {
    id: 'tema-outskirts',
    name: 'Tema & Outskirts',
    city: 'Accra',
    locations: [
      'Tema Community 1', 'Tema Community 25', 'Ashaiman', 'Sakumono',
      'Kasoa', 'Amasaman', 'Pokuase', 'Oyibi', 'Katamanso',
    ],
  },
];

// Kenya is open to every city and town: areas are grouped by region for picking, never for hiding shops.
export const KENYA_LOCATION_GROUPS: LocationGroup[] = [
  { id: 'ke-nairobi', name: 'Nairobi', locations: ['Nairobi CBD', 'Westlands', 'Kilimani', 'Karen', 'Langata', 'Kasarani', 'Embakasi', 'Eastleigh', 'Ruaraka', 'Dagoretti', 'Kibera', 'Roysambu'] },
  { id: 'ke-central', name: 'Central', locations: ['Thika', 'Kiambu', 'Ruiru', 'Juja', 'Limuru', 'Nyeri', "Murang'a", 'Kerugoya', 'Nyahururu', 'Ol Kalou', 'Nanyuki'] },
  { id: 'ke-coast', name: 'Coast', locations: ['Mombasa', 'Nyali', 'Likoni', 'Malindi', 'Kilifi', 'Diani', 'Ukunda', 'Kwale', 'Lamu', 'Voi', 'Taveta', 'Hola'] },
  { id: 'ke-rift', name: 'Rift Valley', locations: ['Nakuru', 'Naivasha', 'Eldoret', 'Kitale', 'Kericho', 'Bomet', 'Narok', 'Kajiado', 'Ngong', 'Kitengela', 'Ongata Rongai', 'Kapsabet', 'Iten', 'Kabarnet', 'Lodwar', 'Maralal', 'Kapenguria'] },
  { id: 'ke-western', name: 'Western', locations: ['Kakamega', 'Bungoma', 'Busia', 'Mumias', 'Webuye', 'Vihiga', 'Mbale'] },
  { id: 'ke-nyanza', name: 'Nyanza', locations: ['Kisumu', 'Kisii', 'Homa Bay', 'Migori', 'Siaya', 'Bondo', 'Nyamira', 'Rongo'] },
  { id: 'ke-eastern', name: 'Eastern', locations: ['Machakos', 'Athi River', 'Kitui', 'Wote', 'Embu', 'Meru', 'Chuka', 'Isiolo', 'Marsabit', 'Mwingi'] },
  { id: 'ke-north-eastern', name: 'North Eastern', locations: ['Garissa', 'Wajir', 'Mandera'] },
];

// Get groups for a specific city (returns all groups when no city given)
export const getGroupsByCity = (city?: string | null, country?: string | null): LocationGroup[] =>
  country === 'KE'
    ? KENYA_LOCATION_GROUPS
    : city ? LOCATION_GROUPS.filter(g => !g.city || g.city === city) : LOCATION_GROUPS;

// Get all locations as a flat array
export const getAllLocations = (): string[] => {
  return LOCATION_GROUPS.flatMap(group => group.locations);
};

// Get group by location name
export const getGroupByLocation = (location: string): LocationGroup | undefined => {
  return LOCATION_GROUPS.find(group => group.locations.includes(location));
};

// Get group by ID
export const getGroupById = (groupId: string): LocationGroup | undefined => {
  return LOCATION_GROUPS.find(group => group.id === groupId);
};

// Get all group names
export const getGroupNames = (): string[] => {
  return LOCATION_GROUPS.map(group => group.name);
};

// Check if a location exists
export const isLocationValid = (location: string): boolean => {
  return getAllLocations().includes(location);
};
