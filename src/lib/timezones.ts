/**
 * Timezones an organiser can pick from, named by places they know.
 *
 * Curated rather than all four hundred IANA zones: nobody planning a festival
 * in Lwandle should have to know it is "Africa/Johannesburg". Grouped by
 * region, festival countries first. A festival saved with a zone not listed
 * here keeps it; the form shows it as its own option.
 */
export const TIMEZONE_GROUPS: { region: string; zones: [string, string][] }[] = [
  {
    region: "Europe",
    zones: [
      ["Europe/Amsterdam", "Amsterdam, the Netherlands"],
      ["Europe/Brussels", "Brussels, Belgium"],
      ["Europe/Berlin", "Berlin, Germany"],
      ["Europe/Paris", "Paris, France"],
      ["Europe/London", "London, United Kingdom"],
      ["Europe/Dublin", "Dublin, Ireland"],
      ["Europe/Lisbon", "Lisbon, Portugal"],
      ["Europe/Madrid", "Madrid, Spain"],
      ["Europe/Rome", "Rome, Italy"],
      ["Europe/Zurich", "Zurich, Switzerland"],
      ["Europe/Vienna", "Vienna, Austria"],
      ["Europe/Copenhagen", "Copenhagen, Denmark"],
      ["Europe/Stockholm", "Stockholm, Sweden"],
      ["Europe/Oslo", "Oslo, Norway"],
      ["Europe/Helsinki", "Helsinki, Finland"],
      ["Europe/Warsaw", "Warsaw, Poland"],
      ["Europe/Prague", "Prague, Czechia"],
      ["Europe/Athens", "Athens, Greece"],
      ["Europe/Istanbul", "Istanbul, Türkiye"],
      ["Europe/Kyiv", "Kyiv, Ukraine"],
    ],
  },
  {
    region: "Africa",
    zones: [
      ["Africa/Johannesburg", "Cape Town, Johannesburg, South Africa"],
      ["Africa/Maputo", "Maputo, Mozambique"],
      ["Africa/Harare", "Harare, Zimbabwe"],
      ["Africa/Windhoek", "Windhoek, Namibia"],
      ["Africa/Nairobi", "Nairobi, Kenya"],
      ["Africa/Kampala", "Kampala, Uganda"],
      ["Africa/Dar_es_Salaam", "Dar es Salaam, Tanzania"],
      ["Africa/Addis_Ababa", "Addis Ababa, Ethiopia"],
      ["Africa/Kigali", "Kigali, Rwanda"],
      ["Africa/Lagos", "Lagos, Nigeria"],
      ["Africa/Accra", "Accra, Ghana"],
      ["Africa/Dakar", "Dakar, Senegal"],
      ["Africa/Cairo", "Cairo, Egypt"],
      ["Africa/Casablanca", "Casablanca, Morocco"],
    ],
  },
  {
    region: "Americas",
    zones: [
      ["America/New_York", "New York, Toronto (Eastern)"],
      ["America/Chicago", "Chicago (Central)"],
      ["America/Denver", "Denver (Mountain)"],
      ["America/Los_Angeles", "Los Angeles, Vancouver (Pacific)"],
      ["America/Mexico_City", "Mexico City, Mexico"],
      ["America/Bogota", "Bogotá, Colombia"],
      ["America/Lima", "Lima, Peru"],
      ["America/Santiago", "Santiago, Chile"],
      ["America/Argentina/Buenos_Aires", "Buenos Aires, Argentina"],
      ["America/Sao_Paulo", "São Paulo, Brazil"],
      ["America/Paramaribo", "Paramaribo, Suriname"],
      ["America/Curacao", "Curaçao, Aruba, Bonaire"],
    ],
  },
  {
    region: "Asia and Oceania",
    zones: [
      ["Asia/Dubai", "Dubai, United Arab Emirates"],
      ["Asia/Jerusalem", "Jerusalem"],
      ["Asia/Kolkata", "Mumbai, Delhi, India"],
      ["Asia/Jakarta", "Jakarta, Indonesia"],
      ["Asia/Singapore", "Singapore"],
      ["Asia/Manila", "Manila, Philippines"],
      ["Asia/Hong_Kong", "Hong Kong"],
      ["Asia/Shanghai", "Shanghai, Beijing, China"],
      ["Asia/Tokyo", "Tokyo, Japan"],
      ["Australia/Perth", "Perth, Australia"],
      ["Australia/Sydney", "Sydney, Melbourne, Australia"],
      ["Pacific/Auckland", "Auckland, New Zealand"],
    ],
  },
];

/** Is this a zone the runtime knows? Guards the saved value, listed or not. */
export function isTimezone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
