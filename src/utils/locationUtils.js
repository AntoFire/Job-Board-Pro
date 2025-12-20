export const MAJORS_CITIES = [
    "Paris",
    "Lyon",
    "Marseille",
    "Bordeaux",
    "Lille",
    "Toulouse",
    "Nantes",
    "Strasbourg",
    "Montpellier",
    "Nice",
    "Rennes",
    "Remote",
    "Teletravail",
    "Télétravail"
];

export const normalizeLocation = (location) => {
    if (!location) return "Unknown";

    const lowerLoc = String(location).toLowerCase().trim();

    // 1. Check for specific major cities
    for (const city of MAJORS_CITIES) {
        if (lowerLoc.includes(city.toLowerCase())) {
            // Map French remote terms to standard "Remote"
            if (city === "Télétravail" || city === "Teletravail") return "Remote";
            return city;
        }
    }

    // 2. Fallback: Title Case
    return String(location)
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ')
        .trim();
};
