import { base44 } from "@/api/base44Client";

const SHARED_GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY;

/**
 * Parses a CV file using Gemini 1.5 Pro with robust error handling and recursive data extraction.
 * @param {File} file - The file object to upload and parse.
 * @param {Function} onProgress - Callback for progress updates (string).
 * @returns {Promise<Object>} - Standardized data object or throws error.
 */
export async function parseCVWithGemini(file, onProgress = () => { }) {
    if (!SHARED_GEMINI_KEY) {
        return {
            success: false,
            error: "Gemini API key is not configured. Please set VITE_GEMINI_API_KEY in your environment."
        };
    }

    try {
        // 1. Upload
        onProgress("Uploading CV...");
        const { file_url } = await base44.integrations.Core.UploadFile({ file });

        // 2. Invoke AI
        onProgress("Analyzing with Gemini 1.5 Pro...");
        const apiKey = SHARED_GEMINI_KEY;

        const prompt = `EXTRACT DATA from this CV into a raw JSON object.

        STRICT INSTRUCTIONS:
        1. Return ONLY valid JSON.
        2. Do NOT wrap in markdown (no \`\`\`json).
        3. Do NOT include any intro/outro text.
        4. Use this EXACT structure:
        
        {
          "skills": ["List of strings (Technical skills, Soft skills, Languages, AND Hobbies/Sports like 'Running', 'Cinema')"],
          "preferred_industries": ["List of strings"],
          "bio": "Summary string",
          "education": [
            { "degree": "String", "institution": "String", "field_of_study": "String", "start_year": "String", "end_year": "String", "description": "String" }
          ],
          "professional_experience": [
            { "title": "Job Title", "company": "Company/Project Name", "location": "City, Country", "start_date": "YYYY-MM", "end_date": "YYYY-MM", "current": true/false, "description": "Summary of duties. INCLUDE significant Projects, Volunteering, or Association roles here." }
          ],
          "certifications": ["List of strings"],
          "language": "en"
        }`;

        const llmResponse = await base44.integrations.Core.InvokeLLM({
            apiKey,
            model: "gemini-1.5-flash",
            prompt: prompt,
            file_urls: [file_url]
        });

        // 3. Robust JSON Parsing
        let params = {};
        if (typeof llmResponse === 'object' && llmResponse !== null) {
            params = llmResponse;
        } else {
            const str = String(llmResponse);
            // Try to find JSON block if wrapped in text
            const start = str.indexOf('{');
            const end = str.lastIndexOf('}');
            if (start !== -1 && end !== -1) {
                params = JSON.parse(str.slice(start, end + 1));
            } else {
                throw new Error("Invalid AI Response: No JSON found.");
            }
        }


        // 4. Recursive Extraction (The "Silver Bullet")
        const findDataRecursively = (obj, targetKeys) => {
            if (!obj || typeof obj !== 'object') return null;
            const foundKey = Object.keys(obj).find(k => targetKeys.includes(k.toLowerCase().replace(/[\s-_]+/g, '')));
            if (foundKey) return obj[foundKey];
            for (const key of Object.keys(obj)) {
                const found = findDataRecursively(obj[key], targetKeys);
                if (found) return found;
            }
            return null;
        };

        const forceArray = (input) => {
            if (Array.isArray(input)) return input;
            if (input && typeof input === 'object') return Object.values(input);
            return [];
        };

        // 5. Map to Standard Fields
        const rawSkills = findDataRecursively(params, ['skills', 'technologies', 'competencies', 'technicalskills', 'corecompetencies']);
        const rawJobs = findDataRecursively(params, ['professionalexperience', 'experience', 'workexperience', 'jobhistory', 'employmenthistory', 'careerhistory', 'jobs', 'work']);
        const rawEdu = findDataRecursively(params, ['education', 'academicbackground', 'academics', 'degrees', 'studies']);
        const rawIndustries = findDataRecursively(params, ['preferredindustries', 'industries', 'sectors']);
        const rawCerts = findDataRecursively(params, ['certifications', 'licences', 'courses']);
        const rawBio = findDataRecursively(params, ['bio', 'summary', 'profilesummary', 'about']);

        return {
            success: true,
            data: {
                skills: forceArray(rawSkills),
                professional_experience: forceArray(rawJobs),
                education: forceArray(rawEdu),
                preferred_industries: forceArray(rawIndustries),
                certifications: forceArray(rawCerts),
                bio: typeof rawBio === 'string' ? rawBio : "",
                cv_file_url: file_url
            },
            raw: params // Return raw for debugging
        };

    } catch (error) {
        console.error("AI Parser Error:", error);
        return {
            success: false,
            error: error.message || "Unknown error during parsing"
        };
    }
}
