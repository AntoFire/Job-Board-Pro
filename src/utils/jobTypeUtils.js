/**
 * Normalizes a raw job type string into standard categories:
 * - Alternance
 * - CDI
 * - CDD
 * - Stage
 * - Freelance
 * - Other
 * 
 * @param {string} typeStr - The raw job type string (e.g. "Internship", "Full-time", "Apprenticeship")
 * @returns {string} - The normalized category
 */
export const normalizeJobType = (typeStr) => {
    if (!typeStr) return "Other";
    const lower = typeStr.toLowerCase().trim();

    // Stage / Internship
    if (
        lower.includes('intern') ||
        lower.includes('stage') ||
        lower.includes('trainee')
    ) {
        return "Stage";
    }

    // Alternance / Apprenticeship
    if (
        lower.includes('alternance') ||
        lower.includes('apprenti') ||
        lower.includes('apprentice') ||
        lower.includes('contrat pro') ||
        lower.includes('professionalization')
    ) {
        return "Alternance";
    }

    // CDI / Full-time
    if (
        lower.includes('cdi') ||
        lower.includes('full-time') ||
        lower.includes('full time') ||
        lower.includes('permanent')
    ) {
        return "CDI";
    }

    // CDD / Fixed-term
    if (
        lower.includes('cdd') ||
        lower.includes('fixed-term') ||
        lower.includes('fixed term') ||
        lower.includes('temporary') ||
        lower.includes('temp') ||
        lower.includes('contract')
    ) {
        return "CDD";
    }

    // Freelance
    if (
        lower.includes('freelance') ||
        lower.includes('independant') ||
        lower.includes('contractor') ||
        lower.includes('b2b')
    ) {
        return "Freelance";
    }

    // Return original if it matches one of our clean types, otherwise "Other"
    const validTypes = ["Stage", "Alternance", "CDI", "CDD", "Freelance"];
    // Capitalize first letter just in case
    const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1);

    if (validTypes.includes(capitalized)) return capitalized;

    return "Other";
};

export const JOB_TYPES = ["All Types", "CDI", "CDD", "Alternance", "Stage", "Freelance", "Other"];
