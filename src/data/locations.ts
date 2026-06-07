// Country -> cities lookup, loaded from a JSON file. Drives the dependent Country/City
// dropdowns on the Address step.

import data from './locations.json';

const LOCATIONS = data as Record<string, string[]>;

export const COUNTRIES: string[] = Object.keys(LOCATIONS);

/** Cities for a country, or [] when no country is selected / it is unknown. */
export function citiesForCountry(country: string | undefined): string[] {
  if (!country) return [];
  return LOCATIONS[country] ?? [];
}
