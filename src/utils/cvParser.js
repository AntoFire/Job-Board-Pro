import * as pdfjsLib from 'pdfjs-dist';

// Initialize PDF worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.mjs`;

const SECTIONS = {
    CONTACT: ["contact", "coordonnées", "personal info", "address", "phone", "email"],
    SKILLS: ["skills", "competences", "compétences", "technical skills", "technologies"],
    EXPERIENCE: ["experience", "work history", "employment", "parcours professionnel", "expériences"],
    EDUCATION: ["education", "formation", "academic", "diplomas", "certifications", "études"],
    SUMMARY: ["profile", "summary", "about me", "profil"]
};

const SKILL_KEYWORDS = [
    "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Go", "Rust", "Swift", "Kotlin", "PHP", "Ruby",
    "React", "Angular", "Vue", "Next.js", "Node.js", "Express", "Django", "Flask", "Spring", "Laravel",
    "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Firebase", "AWS", "Azure", "GCP", "Docker", "Kubernetes",
    "Git", "CI/CD", "Linux", "Html", "Css", "Sass", "Tailwind", "Bootstrap", "Redux", "Webpack", "Vite",
    "Agile", "Scrum", "Jira", "Figma", "Photoshop", "Excel", "PowerPoint", "English", "French", "Spanish"
];

const INDUSTRIES = [
    "Technology", "Finance", "Healthcare", "Education", "Manufacturing", "Retail", "Consulting", "Media"
];

const GlobalKeywords = { EDUCATION: ["education", "formation", "academic", "diploma", "master", "bachelor"] };

export async function extractTextFromPDF(url) {
    try {
        const loadingTask = pdfjsLib.getDocument(url);
        const pdf = await loadingTask.promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            // Preserve rough structure by joining items with space
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n';
        }
        return fullText;
    } catch (error) {
        console.error("PDF Parsing Error:", error);
        throw new Error("Failed to parse PDF file.");
    }
}

export function analyzeCVText(rawText) {
    // 1. Clean Text
    const text = rawText.replace(/\r\n/g, '\n').replace(/\t/g, ' ');

    // 2. Extract Basics
    const email = extractEmail(text);
    const phone = extractPhone(text);
    const links = extractLinks(text);

    // 3. Segment Text
    const sections = segmentTextIntoSections(text);

    // 4. Parse Sections with Fallback to Full Text
    // Use heuristic: if explicit section is < 100 chars, it's likely empty/failed split.
    const expText = sections.EXPERIENCE.length > 100 ? sections.EXPERIENCE : text;
    const eduText = sections.EDUCATION.length > 100 ? sections.EDUCATION : text;

    // Bio from Summary or top of text
    const bioCandidate = sections.SUMMARY.length > 50 ? sections.SUMMARY : text.substring(0, 800);
    const bio = extractBio(bioCandidate, email);

    // 5. Extract Entities
    const skills = extractSkills(text);
    const experience = extractExperience(expText);
    const education = extractEducation(eduText);
    const industries = guessIndustries(text, skills);

    return {
        email, phone, links, bio, skills,
        preferred_industries: industries,
        professional_experience: experience,
        education: education,
        certifications: []
    };
}

/** SEGMENTATION ENGINE */
function segmentTextIntoSections(text) {
    const lines = text.split('\n');
    const sections = { EXPERIENCE: "", EDUCATION: "", SKILLS: "", SUMMARY: "", CONTACT: "" };
    let currentKey = "SUMMARY";

    // Build map
    const map = {};
    Object.keys(SECTIONS).forEach(k => SECTIONS[k].forEach(w => map[w] = k));

    for (let line of lines) {
        let clean = line.trim().toLowerCase();
        // Robust Header Detection:
        // 1. Short line (<50 chars)
        // 2. Contains keyword in a prominent way (Equals, StartsWith, or separated by space/colon)
        if (clean.length < 50 && clean.length > 2) {
            let match = Object.keys(map).find(kw =>
                clean === kw ||
                clean.startsWith(kw + ":") ||
                clean === kw + ":" ||
                clean.includes(` ${kw} `) // "My Experience Section"
            );
            if (match) {
                currentKey = map[match];
                continue;
            }
        }
        sections[currentKey] += line + "\n";
    }
    return sections;
}

/** ENTITY EXTRACTORS */

function extractEmail(text) {
    const match = text.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/);
    return match ? match[0] : "";
}

function extractPhone(text) {
    const match = text.match(/(?:(?:\+|00)33|0)\s*[1-9](?:[\s.-]*\d{2}){4}|\+?[0-9]{1,3}[-. ]?\(?[0-9]{3}\)?[-. ]?[0-9]{3}[-. ]?[0-9]{4}/);
    return match ? match[0] : "";
}

function extractLinks(text) {
    const urls = text.match(/(https?:\/\/[^\s]+)/g) || [];
    return urls.filter(u => /linkedin|github|portfolio|gitlab/.test(u));
}

function extractSkills(text) {
    const found = new Set();
    SKILL_KEYWORDS.forEach(skill => {
        const regex = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (regex.test(text)) found.add(skill);
    });
    return Array.from(found);
}

function guessIndustries(text, skills) {
    const found = INDUSTRIES.filter(ind => new RegExp(`\\b${ind}\\b`, 'i').test(text));
    if (skills.some(s => /React|Java|Python|AWS/.test(s)) && !found.includes("Technology")) found.push("Technology");
    return found;
}

function extractBio(text, email) {
    let clean = text.replace(email, "").trim();
    clean = clean.replace(/summary|profile|about me|objective/gi, ""); // Remove headers
    return clean.substring(0, 300).trim() + (clean.length > 300 ? "..." : "");
}

/** COMPLEX PARSERS (Experience & Education) */

function extractExperience(text) {
    const entries = [];
    const lines = text.split('\n').filter(l => l.trim().length > 0);

    // Improved Date Regex: MM/YYYY, YYYY, Month YYYY, Key Terms
    const dateRegex = /\b(?:(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(?:19|20)\d{2}|\d{1,2}\/\d{4}|Present|Current|Now|Aujourd'hui|En cours)\b/i;

    let currentBlock = null;

    lines.forEach((line, i) => {
        // Safety: If analyzing full text, avoid adding valid Education lines as Jobs
        if (text.length > 2000 && GlobalKeywords.EDUCATION.some(kw => line.toLowerCase().includes(kw))) {
            return;
        }

        const hasDate = dateRegex.test(line);
        // Header detection: Line must NOT contain an email, longer than 4 chars, shorter than 100
        const looksLikeTitle = line.length < 100 && line.length > 4 && !line.includes("@");

        if (hasDate || (looksLikeTitle && lines[i + 1] && dateRegex.test(lines[i + 1]))) {
            if (currentBlock) entries.push(formatEntry(currentBlock));
            currentBlock = { lines: [line] };
        } else if (currentBlock) {
            if (currentBlock.lines.length < 15) currentBlock.lines.push(line);
        }
    });

    if (currentBlock) entries.push(formatEntry(currentBlock));
    return entries.slice(0, 8);
}

function formatEntry(block) {
    const full = block.lines.join(" ");
    const years = full.match(/\b(?:20|19)\d{2}\b/g) || [];

    // Find first valid line that is NOT a date and NOT an email and NOT purely symbolic
    const validLines = block.lines.filter(l =>
        !l.match(/^[0-9\-\/\.\s]+$/) &&
        !l.includes("@") &&
        l.length > 3
    );

    let title = (validLines[0] && validLines[0].length < 100) ? validLines[0] : "Position";
    let company = (validLines[1] && validLines[1].length < 50) ? validLines[1] : "";

    return {
        title: title.substring(0, 60),
        company: company,
        location: "",
        start_date: years[0] ? `${years[0]}-01` : "",
        end_date: years[1] ? `${years[1]}-01` : "",
        current: /present|now|current|aujourd'hui|en cours/i.test(full),
        description: validLines.slice(2).join("\n").substring(0, 500)
    };
}

function extractEducation(text) {
    const entries = [];
    const lines = text.split('\n');
    // Stronger Regex: match exact words to avoid partial matches inside Bio
    const degreeRegex = /\b(Bsc|Msc|BA|MA|Bachelor|Master|Licence|BTS|DUT|Diploma|Degree|Ingénieur|PhD|MBA|Bac|Baccalauréat)\b/i;

    let currentBlock = null;

    lines.forEach(line => {
        // Only accept if line contains keyword AND NO email AND is reasonable length
        if (degreeRegex.test(line) && !line.includes("@") && line.length < 150) {
            if (currentBlock) entries.push(formatEduEntry(currentBlock));
            currentBlock = { lines: [line] };
        } else if (currentBlock) {
            if (currentBlock.lines.length < 6) currentBlock.lines.push(line);
        }
    });

    if (currentBlock) entries.push(formatEduEntry(currentBlock));
    return entries;
}

function formatEduEntry(block) {
    const full = block.lines.join(" ");
    const years = full.match(/\b(?:20|19)\d{2}\b/g) || [];

    // Clean up degree title
    let degree = block.lines[0]?.substring(0, 80) || "Degree";
    // If degree line contains email, it's garbage -> fix it
    if (degree.includes("@")) degree = "Detected Degree";

    return {
        degree: degree,
        institution: block.lines[1]?.substring(0, 60) || "Institution",
        start_year: years[0] || "",
        end_year: years[1] || "",
        description: "",
        field_of_study: ""
    }
}
