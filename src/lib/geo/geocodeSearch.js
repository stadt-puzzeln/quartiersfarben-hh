import { searchHamburgAddresses } from "$lib/geo/hamburgGeocode.js";

/**
 * Address search (Hamburg — Zentraler AdressService / gages_vereinfacht).
 *
 * @param {string} term
 * @param {{ limit?: number, signal?: AbortSignal }} [opts]
 * @returns {Promise<Array<{ display_name: string, lon: number, lat: number }>>}
 */
export async function searchAddresses(term, opts) {
  return searchHamburgAddresses(term, opts);
}
