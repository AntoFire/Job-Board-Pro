# How to Modify and Update Your App

This guide explains how to make changes to your project and publish them to the live website.

## 1. Local Development (Making Changes)
To modify the "Web App" (React Frontend) or the "Backend" (Functions), you should always start **locally**.

### Start the Dev Server
Run this in your terminal. It will likely stay running while you work.
```bash
npm run dev
```
*   Opens your app at `http://localhost:5173`.
*   Any change you save in `src/` will instantly reload the page.

### Where to Edit?
*   **Pages & UI**: Edit files in `src/Pages/` or `src/components/`.
*   **Styling**: Edit `src/index.css` or use Tailwind classes.
*   **Backend Logic**: Edit `functions/index.js`. (Note: Backend changes require a redeploy to be tested "live", or you can use emulators).

---

## 2. Deploying Changes (Publishing)
Once you are happy with your changes locally, you need to send them to Firebase.

### Step 1: Build the Frontend
This compresses your React code into the `dist` folder.
```bash
npm run build
```

### Step 2: Deploy to Firebase
This sends both your `dist` folder (Hosting) and `functions` (Backend) to Google's servers.
```bash
firebase deploy
```
*   **Success**: It will give you the Hosting URL again.
*   **Note**: If you only changed the frontend, you can run `firebase deploy --only hosting` to save time.

---

## 3. Useful Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run build` | Compile frontend for production |
| `firebase deploy` | Deploy everything (App + Backend) |
| `firebase deploy --only hosting` | Deploy only the web app updates |
| `firebase deploy --only functions` | Deploy only backend logic updates |
