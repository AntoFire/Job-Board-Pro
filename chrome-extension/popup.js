document.addEventListener('DOMContentLoaded', async () => {
    // Get current tab info to pre-fill
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab) {
        const url = tab.url;
        const isProfile = url.includes('linkedin.com/in/');
        const isLinkedInJob = url.includes('linkedin.com/jobs');
        const isWTTJ = url.includes('welcometothejungle.com');

        // UI Adaptation
        if (isProfile) {
            document.querySelector('h2').innerText = "Save Candidate Profile";
            document.querySelector('.info').innerText = "Track this recruiter/candidate.";
            document.querySelector('label[for="title"]').innerText = "Name";

            // Show Headline field
            document.getElementById('headline-field').style.display = 'block';

            document.querySelector('label[for="company"]').innerText = "Current Company";
            document.getElementById('title').placeholder = "e.g. Jane Doe";
            document.getElementById('company').placeholder = "e.g. Google";
        }

        // EXECUTE SCRAPER
        try {
            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: (isProfile, isWTTJ, isLinkedInJob) => {
                    const getText = (selector) => document.querySelector(selector)?.innerText?.trim() || "";
                    const getAllText = (selector) => Array.from(document.querySelectorAll(selector)).map(el => el.innerText.trim()).filter(Boolean);
                    const getMeta = (prop) => document.querySelector(`meta[property="${prop}"]`)?.content ||
                        document.querySelector(`meta[name="${prop}"]`)?.content || "";

                    // HELPER: Recursive key search in object
                    const findKey = (obj, key) => {
                        if (!obj || typeof obj !== 'object') return null;
                        if (obj[key]) return obj[key];
                        for (const k in obj) {
                            const found = findKey(obj[k], key);
                            if (found) return found;
                        }
                        return null;
                    };

                    // HELPER: Schema.org Location Extraction (Recursive)
                    const getSchemaLocation = () => {
                        try {
                            const scripts = document.querySelectorAll('script[type="application/ld+json"]');
                            for (const script of scripts) {
                                try {
                                    const json = JSON.parse(script.innerText);

                                    // 1. Direct JobPosting Check
                                    const jobNode = Array.isArray(json) ? json.find(n => n['@type'] === 'JobPosting') :
                                        (json['@type'] === 'JobPosting' ? json : null);

                                    // 2. Recursive Search for "jobLocation" if not found directly
                                    const jobLoc = jobNode ? jobNode.jobLocation : findKey(json, 'jobLocation');

                                    if (jobLoc && jobLoc.address) {
                                        const addr = jobLoc.address;
                                        const parts = [];
                                        if (addr.addressLocality) parts.push(addr.addressLocality);
                                        if (addr.addressRegion) parts.push(addr.addressRegion);
                                        if (addr.addressCountry) {
                                            const country = typeof addr.addressCountry === 'object' ? addr.addressCountry.name : addr.addressCountry;
                                            if (country) parts.push(country);
                                        }
                                        if (parts.length > 0) return parts.join(', ');
                                    }
                                } catch (e) { /* ignore parse error */ }
                            }
                        } catch (e) { /* ignore general error */ }
                        return "";
                    };

                    // HELPER: Meta Tag Location Extraction
                    const getMetaLocation = () => {
                        const label1 = getMeta('twitter:label1');
                        if (label1 && label1.toLowerCase().includes('location')) return getMeta('twitter:data1') || "";

                        const label2 = getMeta('twitter:label2');
                        if (label2 && label2.toLowerCase().includes('location')) return getMeta('twitter:data2') || "";

                        return "";
                    };

                    // 1. LINKEDIN PROFILE
                    if (isProfile) {
                        const name = getText('h1.text-heading-xlarge') ||
                            getText('.pv-text-details__left-panel h1') ||
                            getText('.artdeco-entity-lockup__title') ||
                            document.title.split(' | ')[0];

                        const headline = getText('.text-body-medium') || getText('[data-generated-suggestion-target="headline"]');

                        const location = getText('.text-body-small.inline.t-black--light.break-words') ||
                            getText('.pv-text-details__left-panel .text-body-small');

                        // Try to extract company from aria-label
                        let company = "";
                        const currentCompanyBtn = document.querySelector('button[aria-label*="Current company:"]') ||
                            document.querySelector('button[aria-label*="Entreprise actuelle"]') ||
                            document.querySelector('.TSAVRavVCLAeFoYWcCaDaGwXHqdPSfLc');

                        if (currentCompanyBtn) {
                            let label = currentCompanyBtn.getAttribute('aria-label') || "";
                            company = label.replace(/^Entreprise actuelle\s*:\s*/i, '')
                                .replace(/^Current company:\s*/i, '')
                                .replace(/\. Click to skip.*$/i, '')
                                .replace(/\. Cliquez pour passer.*$/i, '')
                                .trim();
                        }
                        return { name, headline, location, company };
                    }

                    // For Jobs, try generic/schema first
                    const schemaLoc = getSchemaLocation();

                    // VARIABLES TO POPULATE
                    let title = "";
                    let company = "";
                    let location = schemaLoc;

                    // 2. LINKEDIN JOB
                    if (isLinkedInJob) {
                        title = getText('.job-details-jobs-unified-top-card__job-title') ||
                            getText('h1') ||
                            document.title.split(' | ')[0];

                        company = getText('.job-details-jobs-unified-top-card__company-name') ||
                            getText('.jobs-unified-top-card__company-name') ||
                            (document.title.includes(' hiring ') ? document.title.split(' hiring ')[0] : "");

                        // LinkedIn Location Strategy: Schema first, then fallback
                        if (!location) {
                            // "Paris, France · Reposted 2 weeks ago · 100 applicants"
                            // Text is usually in a span inside the primary description container
                            // We try to grab the whole line and split it.
                            let metaText = getText('.job-details-jobs-unified-top-card__primary-description-container') ||
                                getText('.jobs-unified-top-card__primary-description-container'); // Legacy

                            // If container text is empty, try specific children
                            if (!metaText) {
                                const metaDiv = document.querySelector('.job-details-jobs-unified-top-card__primary-description') ||
                                    document.querySelector('.jobs-unified-top-card__primary-description');
                                if (metaDiv) metaText = metaDiv.innerText;
                            }

                            if (metaText) {
                                // "Paris, France · Reposted 2 week ago"
                                // We take the first part.
                                const parts = metaText.split(/[·•]/);
                                if (parts.length > 0) location = parts[0].trim();
                            }

                            // Fallback 2: Look for specific bullet class (unreliable but sometimes present)
                            if (!location) {
                                location = getText('.job-details-jobs-unified-top-card__bullet') ||
                                    getText('.jobs-unified-top-card__bullet');
                            }

                            // Fallback 3: Look for *any* text node in the top card that looks like a location (city, country)
                            // This is hard to do without geocoding, but we can try to find the element *after* company name?
                            if (!location && company) {
                                // Sometimes structure is Company Name · Location
                                // But usually it's different lines.
                            }

                            // Fallback 4: "Generic" LinkedIn list scan (similar to WTTJ/Generic)
                            // LinkedIn Mobile/Simplified view might use UL/LI
                            if (!location) {
                                const listItems = getAllText('ul li');
                                // Filter validation...
                                const candidates = listItems.filter(t =>
                                    t.length > 2 &&
                                    !t.match(/job|applicant|entry|associate|director|full-time/i) &&
                                    t.includes(',') // "City, Country" often has comma
                                );
                                if (candidates.length > 0) location = candidates[0];
                            }
                        }

                        // Fallback: Check if location is just the company name repeated (bad scrape)
                        if (location === company) location = "";

                    } else if (isWTTJ) {
                        // 3. WELCOME TO THE JUNGLE
                        // Start with meta title default
                        const metaTitle = getMeta('og:title') || document.title;
                        const rawTitle = getText('h1') || metaTitle;

                        title = rawTitle;

                        // Try to parse company/location from title if meaningful
                        if (metaTitle.includes(' - ')) {
                            const parts = metaTitle.split(' - ').map(s => s.trim());
                            if (parts.length >= 2) company = parts[1];
                            if (parts.length >= 3 && !parts[2].toLowerCase().includes('welcome')) location = parts[2];
                        }

                        if (!location) {
                            // Strategy 1: Test IDs
                            location = getText('[data-testid="job-header-location"]') ||
                                getText('[data-testid="job-location"]');

                            // Strategy 2: List Items
                            if (!location) {
                                const listItems = getAllText('main ul li');
                                const candidates = listItems.filter(t =>
                                    t.length > 2 &&
                                    !t.match(/full\s*time|part\s*time|cdi|cdd|stage|alternance|internship|freelance|teletravail|remote|télétravail/i) &&
                                    !t.match(/^\d+/)
                                );
                                if (candidates.length > 0) location = candidates[0];
                            }

                            // Strategy 3: "Lieu" label
                            if (!location) {
                                // ... existing span header strategy ...
                                const allSpans = Array.from(document.querySelectorAll('main span, main div'));
                                for (const el of allSpans) {
                                    if (el.innerText.match(/^(Lieu|Location)\s*$/i)) {
                                        if (el.nextElementSibling) {
                                            location = el.nextElementSibling.innerText;
                                            break;
                                        }
                                    }
                                }
                            }
                        }
                        if (!location) location = getText('[name="location"]');

                    } else {
                        // 4. GENERIC FALLBACK
                        title = getText('h1') || getMeta('og:title') || document.title;
                        company = getMeta('og:site_name') || "";

                        // Try to extract from title if company is missing
                        if (title.includes(' at ') && !company) {
                            const parts = title.split(' at ');
                            if (parts.length > 1) {
                                company = parts[1].trim();
                            }
                        }

                        if (!location) location = getMetaLocation();
                        if (!location) {
                            const locEl = document.querySelector('[class*="location"]:not([class*="icon"]), [id*="location"]');
                            if (locEl) location = locEl.innerText.trim();
                        }
                    }

                    // --- UNIVERSAL CLEANUP (Applies to ALL job boards) ---

                    // 1. Clean Title (Remove "F/H", "M/F", "(H/F)")
                    if (title) {
                        title = title.replace(/\s*[(\-]?\s*[FH]\/[FH]\s*[)\-]?/gi, '')
                            .replace(/\s*\(?\s*(Male\/Female|Female\/Male)\s*\)?/gi, '')
                            .trim();
                    }

                    // 2. Remove Company from Title
                    // "Software Engineer at Google" -> "Software Engineer"
                    // "Software Engineer - Google" -> "Software Engineer"
                    if (company && title) {
                        // " at Company"
                        const atRegex = new RegExp(`\\s+at\\s+${company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
                        if (atRegex.test(title)) title = title.replace(atRegex, '');

                        // " - Company"
                        const dashRegex = new RegExp(`\\s*[-|]\\s*${company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
                        if (dashRegex.test(title)) title = title.replace(dashRegex, '');

                        // " | Company"
                        const pipeRegex = new RegExp(`\\s*\\|\\s*${company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
                        if (pipeRegex.test(title)) title = title.replace(pipeRegex, '');
                    }

                    // 3. Remove Location from Title
                    // "Software Engineer - Paris" -> "Software Engineer"
                    // "Software Engineer in Paris" -> "Software Engineer"
                    if (location && title) {
                        const locEscaped = location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

                        // " in Location"
                        const inRegex = new RegExp(`\\s+in\\s+${locEscaped}$`, 'i');
                        if (inRegex.test(title)) title = title.replace(inRegex, '');

                        // " - Location" / " | Location" / ", Location"
                        const sepRegex = new RegExp(`[-|•·, ]+\\s*${locEscaped}$`, 'i');
                        if (sepRegex.test(title)) title = title.replace(sepRegex, '');
                    }

                    // Final whitespace trim
                    title = title ? title.trim().replace(/[-|]$/, '').trim() : "";

                    // HELPER: Job Type Extraction & Normalization
                    const getJobType = () => {
                        let rawType = "";

                        // 1. Schema.org
                        try {
                            const scripts = document.querySelectorAll('script[type="application/ld+json"]');
                            for (const script of scripts) {
                                try {
                                    const json = JSON.parse(script.innerText);
                                    const jobNode = Array.isArray(json) ? json.find(n => n['@type'] === 'JobPosting') :
                                        (json['@type'] === 'JobPosting' ? json : null);

                                    const empType = jobNode ? jobNode.employmentType : findKey(json, 'employmentType');
                                    if (empType) {
                                        rawType = Array.isArray(empType) ? empType.join(', ') : empType;
                                        break;
                                    }
                                } catch (e) { }
                            }
                        } catch (e) { }

                        // 2. Heuristics (Text Search) if Schema failed or returned "OTHER"
                        if (!rawType || rawType === "OTHER") {
                            const bodyText = document.body.innerText.toLowerCase();
                            // Priority Order: Alternance > Internship > CDI/CDD > Freelance
                            if (bodyText.includes('alternance') || bodyText.includes('apprenticeship') || bodyText.includes('contrat de professionnalisation')) rawType = 'APPRENTICE';
                            else if (bodyText.includes('stage') || bodyText.includes('internship') || bodyText.includes('intern')) rawType = 'INTERN';
                            else if (bodyText.includes('cdi')) rawType = 'CDI';
                            else if (bodyText.includes('cdd')) rawType = 'CDD';
                            else if (bodyText.includes('freelance') || bodyText.includes('free-lance') || bodyText.includes('contract')) rawType = 'CONTRACTOR';
                            else if (bodyText.includes('full-time') || bodyText.includes('temps plein')) rawType = 'FULL_TIME';
                            else if (bodyText.includes('part-time') || bodyText.includes('temps partiel')) rawType = 'PART_TIME';
                        }

                        // NORMALIZE
                        rawType = rawType.toUpperCase().replace('_', ' ');
                        if (rawType.includes('INTERN')) return 'Stage';
                        if (rawType.includes('FULL TIME')) return 'CDI'; // Mapping Full Time to CDI for FR context usually safe, or 'Full-time'
                        if (rawType.includes('TEMPORARY')) return 'CDD';
                        if (rawType.includes('PART TIME')) return 'Part-time';
                        if (rawType.includes('CONTRACT') || rawType.includes('FREE-LANCE')) return 'Freelance';
                        if (rawType.includes('APPRENTICE')) return 'Alternance';

                        return rawType.charAt(0).toUpperCase() + rawType.slice(1).toLowerCase(); // Fallback Capitalize
                    };

                    const jobType = getJobType();

                    // WTTJ SPECIFIC CLEANUP (Post-extraction)
                    if (isWTTJ && title.includes(' - ')) {
                        // Title often: "Job Title - Contract - Company - Location"
                        // Or: "Job Title - Company - Location"
                        // The previous logic was naive.
                        const parts = title.split(' - ').map(p => p.trim());

                        // Heuristic: If part contains "Stage", "CDI", "H/F", it's likely Job Type, NOT Company
                        // Heuristic: If part matches the extracted location, it is Location.

                        // Reset and re-assign based on parts
                        // Assuming Part 0 is ALWAYS Title
                        title = parts[0];

                        // Scan remaining parts for Company candidate
                        // Skip parts that look like Job Type or Location
                        for (let i = 1; i < parts.length; i++) {
                            const p = parts[i];
                            const pUpper = p.toUpperCase();

                            // Skip known non-company patterns
                            if (pUpper.includes('STAGE') || pUpper.includes('CDI') || pUpper.includes('CDD') || pUpper.includes('ALTERNANCE') || pUpper === 'H/F' || pUpper === 'F/H') {
                                continue;
                            }

                            // Skip if it matches the extracted Location closely
                            if (location && (location.includes(p) || p.includes(location))) {
                                continue;
                            }

                            // Skip "Welcome to the Jungle" tag
                            if (p.includes('Welcome to the Jungle')) continue;

                            // If we survived, this is likely the company
                            company = p;
                            break; // Stop after finding first valid company candidate
                        }
                    }

                    return { title, company, location, jobType };
                },
                args: [isProfile, isWTTJ, isLinkedInJob]
            });

            if (results && results[0] && results[0].result) {
                const data = results[0].result;

                if (isProfile) {
                    if (data.name) document.getElementById('title').value = data.name;
                    if (data.headline) document.getElementById('headline').value = data.headline;
                    if (data.company) document.getElementById('company').value = data.company;
                    if (data.location) document.getElementById('location').value = data.location;
                } else {
                    if (data.title) document.getElementById('title').value = data.title;
                    if (data.company) document.getElementById('company').value = data.company;
                    if (data.location) document.getElementById('location').value = data.location;
                    if (data.jobType) document.getElementById('jobType').value = data.jobType;
                }
            }

        } catch (e) {
            console.error("Scraping failed:", e);
        } // End Try-Catch


        // SAVE BUTTON ACTION
        document.getElementById('saveBtn').addEventListener('click', () => {
            const field1 = document.getElementById('title').value; // Title OR Name
            const company = document.getElementById('company').value; // Company
            const headline = document.getElementById('headline').value; // Headline (Profile only)
            const location = document.getElementById('location').value;
            const jobType = document.getElementById('jobType') ? document.getElementById('jobType').value : "";

            if (!field1) {
                alert('Please fill in the required fields.');
                return;
            }

            // CORRECT URL: /extension-job
            const baseUrl = `http://localhost:5173/extension-job`;
            let params;

            if (isProfile) {
                params = new URLSearchParams({
                    type: 'linkedin',
                    name: field1,
                    headline: headline,
                    company: company,
                    url: url,
                    location: location
                });
            } else {
                params = new URLSearchParams({
                    type: 'job',
                    title: field1,
                    company: company,
                    url: url,
                    location: location,
                    jobType: jobType
                });
            }

            chrome.tabs.create({ url: `${baseUrl}?${params.toString()}` });
            window.close();
        });
    }
});
