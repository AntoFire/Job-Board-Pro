const functions = require("firebase-functions");
const admin = require("firebase-admin");
const axios = require("axios");
const ALLOWED_ORIGINS = [
    "https://jobboardpro-410a9.web.app",
    "https://jobboardpro-410a9.firebaseapp.com",
];

// Allow localhost when running in the Firebase emulator
if (process.env.FUNCTIONS_EMULATOR === "true") {
    ALLOWED_ORIGINS.push("http://localhost:5173", "http://localhost:3000");
}

const cors = require("cors")({ origin: ALLOWED_ORIGINS, credentials: true });
const { Resend } = require("resend");

// Validate required environment variables at cold start
const REQUIRED_ENV_VARS = ["RESEND_API_KEY", "WEBHOOK_SECRET"];
REQUIRED_ENV_VARS.forEach((key) => {
    if (!process.env[key]) {
        console.error(`Missing required environment variable: ${key}`);
    }
});

const resend = new Resend(process.env.RESEND_API_KEY);

admin.initializeApp();
const db = admin.firestore();

/**
 * 1. TRIGGER: Setup Watcher
 * When a new document is added to 'job_watchers', this runs.
 * It calls the External Service (e.g., Browse.ai/Apify) to start monitoring the URL.
 */
exports.setupWatcher = functions.firestore
    .document("job_watchers/{watcherId}")
    .onCreate(async (snap, context) => {
        const watcher = snap.data();
        const watcherId = context.params.watcherId;

        try {
            // MOCK INTEGRATION: In a real app, you would use your API Key here.
            // Example for Browse.ai:
            // const response = await axios.post('https://api.browse.ai/v2/robots', { ... });

            await db.collection("job_watchers").doc(watcherId).update({
                integration_status: "linked",
                external_id: "mock_browse_ai_" + Date.now(),
                last_log: "Successfully registered with scraper (Mock)"
            });

        } catch (error) {
            functions.logger.error("Failed to setup external watcher", error);
            await db.collection("job_watchers").doc(watcherId).update({
                status: "error",
                last_log: `Error: ${error.message}`
            });
        }
    });

/**
 * 2. WEBHOOK: Incoming Job Alert
 * The External Service calls this URL when it finds new jobs.
 * Requires a Bearer token matching the WEBHOOK_SECRET env variable.
 * URL: https://us-central1-YOUR-PROJECT.cloudfunctions.net/incomingJobWebhook
 */
exports.incomingJobWebhook = functions.https.onRequest(async (req, res) => {
    cors(req, res, async () => {
        if (req.method !== 'POST') {
            return res.status(405).send('Method Not Allowed');
        }

        // Authenticate the webhook request
        const webhookSecret = process.env.WEBHOOK_SECRET;
        const authHeader = req.headers['authorization'];
        if (!webhookSecret || !authHeader || authHeader !== `Bearer ${webhookSecret}`) {
            return res.status(401).send('Unauthorized');
        }

        const data = req.body;

        // Expecting data format: { watcherId: "...", newJobs: [...] }
        const { watcherId, newJobs } = data;

        if (!watcherId || !newJobs || !newJobs.length) {
            return res.status(400).send("Missing data");
        }

        try {
            // 1. Get the Watcher config to check keywords
            const watcherDoc = await db.collection("job_watchers").doc(watcherId).get();
            if (!watcherDoc.exists) return res.status(404).send("Watcher not found");

            const watcher = watcherDoc.data();
            const keywords = watcher.keywords || [];

            // 2. Filter Jobs
            const matchedJobs = newJobs.filter(job => {
                if (keywords.length === 0) return true;
                const text = (job.title + " " + job.description).toLowerCase();
                return keywords.some(kw => text.includes(kw.toLowerCase()));
            });

            if (matchedJobs.length > 0) {
                const userSnapshot = await db.collection("users").doc(watcher.uid).get();
                const userEmail = userSnapshot.exists ? userSnapshot.data().email : null;

                if (userEmail) {
                    await resend.emails.send({
                        from: 'Job Board Pro <onboarding@resend.dev>',
                        to: userEmail,
                        subject: `${matchedJobs.length} New Jobs Found: ${watcher.name}`,
                        html: `
                          <h1>New Opportunities Found!</h1>
                          <p>We found <strong>${matchedJobs.length}</strong> new jobs matching your watcher <em>${watcher.name}</em>.</p>
                          <ul>
                            ${matchedJobs.map(job => `<li><a href="${job.url}">${job.title}</a></li>`).join('')}
                          </ul>
                          <p>Good luck!<br/>Job Board Pro Team</p>
                        `
                    });
                }

                await db.collection("notifications").add({
                    uid: watcher.uid,
                    type: "job_alert",
                    title: `Found ${matchedJobs.length} new jobs for ${watcher.name}`,
                    jobs: matchedJobs.map(j => ({ title: j.title, url: j.url })),
                    created_at: admin.firestore.FieldValue.serverTimestamp(),
                    read: false
                });
            }

            // Update timestamp
            await db.collection("job_watchers").doc(watcherId).update({
                last_checked: new Date().toISOString()
            });

            return res.status(200).json({ success: true, matches: matchedJobs.length });

        } catch (error) {
            functions.logger.error("Webhook Error:", error);
            return res.status(500).send("Internal Error");
        }
    });
});


/**
 * 3. CRON: Daily Watcher Health Check
 * Runs every day at 9:00 AM to ensure scrapers are active.
 * Note: Requires Firebase Blaze Plan (Pay-as-you-go) to use Scheduled Functions.
 */
exports.checkDailyWatchers = functions.pubsub.schedule('every day 09:00').onRun(async (context) => {
    const snapshot = await db.collection("job_watchers").where("status", "==", "active").get();

    if (snapshot.empty) {
        return null;
    }

    const checks = snapshot.docs.map(async (docSnap) => {
        const watcher = docSnap.data();
        const lastChecked = watcher.last_checked ? new Date(watcher.last_checked) : new Date(0);
        const hoursSinceCheck = (new Date() - lastChecked) / (1000 * 60 * 60);

        if (hoursSinceCheck > 24) {
            functions.logger.warn(`Watcher ${docSnap.id} hasn't updated in ${Math.round(hoursSinceCheck)} hours.`);
            // Here you would call the External Service API to force-run the robot
            // await axios.post(`https://api.browse.ai/v2/robots/${watcher.external_id}/run`, ...);
        }
    });

    await Promise.all(checks);
    return null;
});
