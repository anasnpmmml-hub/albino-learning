# Albino Learning – free web app (PWA)

Pre-KG to Class 10 (Kerala State / CBSE), 1:1 and weekend batches, K-TET coaching.
Live classes use a Google Meet / Jitsi link that the teacher pastes when scheduling.
Runs entirely on free tiers: Firebase Spark (Auth + Firestore) and free static hosting.

## Setup (about 20 minutes)
1. console.firebase.google.com > Add project (no Google Analytics needed).
2. Build > Authentication > Get started > enable **Email/Password**.
3. Build > Firestore Database > Create database (production mode).
4. Firestore > Rules > paste `firestore.rules` > Publish.
5. Project settings > Your apps > Web (</>) > copy the config into `firebase-config.js`.
6. Host the folder free: Firebase Hosting (`firebase deploy`) or GitHub Pages (upload the files, enable Pages).
   Authentication > Settings > Authorized domains: add your hosting domain.
7. Open the site, **sign up** with your own email, then in Firestore > `users` > your document change `role` to `admin`.
8. Sign in again. Under Users, set teachers' role to `teacher`. Students sign up themselves.

## Notes
- Homework submissions are links (Drive/Photos) because Firebase Storage needs a paid plan for new projects.
- Fees are a manual "Fees paid" tick (UPI / bank transfer outside the app).
- Join button is active from 10 minutes before start to 2 hours after.
- Firebase free tier limits are generous for a small team; monitor usage in the console.
- Children's data: collect only name and email, get parent consent, and share class links only inside the app.
