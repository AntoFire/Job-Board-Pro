const functions = require("firebase-functions");
const admin = require("firebase-admin");
const axios = require("axios");
const cors = require("cors")({ origin: true });
const { Resend } = require("resend");

// Initialize Resend with API Key (Best practice: use functions.config().resend.key)
// For dev, you can use a placeholder or process.env
const resend = new Resend(process.env.RESEND_API_KEY || "re_123456789");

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

        console.log(`Setting up watcher for: ${watcher.target_url}`);

        try {
            // MOCK INTEGRATION: In a real app, you would use your API Key here.
            // Example for Browse.ai:
            // const response = await axios.post('https://api.browse.ai/v2/robots', { ... });

            // For now, we just update the document to say "Active" and "Linked"
            await db.collection("job_watchers").doc(watcherId).update({
                integration_status: "linked",
                external_id: "mock_browse_ai_" + Date.now(),
                last_log: "Successfully registered with scraper (Mock)"
            });

        } catch (error) {
            console.error("Failed to setup external watcher", error);
            await db.collection("job_watchers").doc(watcherId).update({
                status: "error",
                last_log: `Error: ${error.message}`
            });
        }
    });

/**
 * 2. WEBHOOK: Incoming Job Alert
 * The External Service calls this URL when it finds new jobs.
 * URL: https://us-central1-YOUR-PROJECT.cloudfunctions.net/incomingJobWebhook
 */
exports.incomingJobWebhook = functions.https.onRequest(async (req, res) => {
    // Enable CORS
    cors(req, res, async () => {
        if (req.method !== 'POST') {
            return res.status(405).send('Method Not Allowed');
        }

        const data = req.body;
        console.log("Received Webhook Data:", data);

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
                if (keywords.length === 0) return true; // No keywords = match all
                const text = (job.title + " " + job.description).toLowerCase();
                return keywords.some(kw => text.includes(kw.toLowerCase()));
            });

            if (matchedJobs.length > 0) {
                // 3. ACTION: Save to "Notifications" collection or Send Email
                // For this demo, we'll create a simple notification record
                const userSnapshot = await db.collection("users").doc(watcher.uid).get();
                const userEmail = userSnapshot.exists ? userSnapshot.data().email : null;

                if (userEmail) {
                    await resend.emails.send({
                        from: 'Job Board Pro <alerts@yourdomain.com>',
                        to: userEmail,
                        subject: `🎯 ${matchedJobs.length} New Jobs Found: ${watcher.name}`,
                        html: `
                          <h1>New Opportunities Found!</h1>
                          <p>We found <strong>${matchedJobs.length}</strong> new jobs matching your watcher <em>${watcher.name}</em>.</p>
                          <ul>
                            ${matchedJobs.map(job => `<li><a href="${job.url}">${job.title}</a></li>`).join('')}
                          </ul>
                          <p>Good luck!<br/>Job Board Pro Team</p>
                        `
                    });
                    console.log(`Email sent to ${userEmail}`);
                }

                await db.collection("notifications").add({
                    uid: watcher.uid,
                    type: "job_alert",
                    title: `Found ${matchedJobs.length} new jobs for ${watcher.name}`,
                    jobs: matchedJobs.map(j => ({ title: j.title, url: j.url })),
                    created_at: admin.firestore.FieldValue.serverTimestamp(),
                    read: false
                });

                // Trigger Email via extension or another function here
                console.log(`Alerted user ${watcher.uid} about ${matchedJobs.length} jobs.`);
            }

            // Update timestamp
            await db.collection("job_watchers").doc(watcherId).update({
                last_checked: new Date().toISOString()
            });

            return res.status(200).json({ success: true, matches: matchedJobs.length });

        } catch (error) {
            console.error("Webhook Error:", error);
            return res.status(500).send("Internal Error");
        }
    });
});
