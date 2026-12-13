export interface Place {
  name: string;
  region: string;
  country: string; // code de notre liste (FR, BE, CH, CA, LU, MC, AUTRE)
  lat: number;
  lng: number;
}

const FRANCOPHONE = ['FR', 'BE', 'CH', 'CA', 'LU', 'MC'];

/**
 * Recherche de ville (service gratuit Open-Meteo, sans clé).
 * Seul le centre de la ville est conservé : jamais la position exacte du membre.
 */
export async function searchCity(query: string): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=fr&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('La recherche de ville est indisponible pour le moment.');
  const json = (await res.json()) as {
    results?: { name: string; latitude: number; longitude: number; country_code?: string; admin1?: string; admin2?: string; feature_code?: string }[];
  };
  const places = (json.results ?? []).map((r) => {
    const cc = (r.country_code ?? '').toUpperCase();
    return {
      name: r.name,
      region: [r.admin2, r.admin1].filter(Boolean).join(', '),
      country: FRANCOPHONE.includes(cc) ? cc : 'AUTRE',
      lat: Math.round(r.latitude * 100) / 100,
      lng: Math.round(r.longitude * 100) / 100,
    };
  });
  // Les pays francophones d'abord
  return places.sort((a, b) => Number(b.country !== 'AUTRE') - Number(a.country !== 'AUTRE'));
}
