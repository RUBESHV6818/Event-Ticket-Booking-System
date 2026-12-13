# 10 – Netlify deployment

## Prepare the MERN application
Inspect the actual repository layout before changing deployment configuration. Configure the React SPA build and Express API function for same-origin Netlify deployment, preserving existing `/api/...` routes. Verify build command, publish directory, functions directory, API rewrite, and React route fallback. Do not replace the MERN application with a static-only deployment.

## Diagnose a failed deploy
Inspect the complete Netlify deploy log and identify the first real build error. Do not rely only on an AI-generated diagnosis or truncated log. Check which commit Netlify deployed and whether required changes were pushed. Make the smallest deployment-specific fix.

## Production environment
List required Netlify environment variable names and where to configure them. Never invent or expose secret values. Use the production MongoDB Atlas URI and a strong JWT secret. Keep credentials out of Git and never use a local MongoDB URI in production.

## Live verification
After Netlify reports Published, verify the site, API health endpoint, and MongoDB connectivity. Test registration/login, event loading, booking, booking history, cancellation, and admin access. A successful frontend build alone does not prove the API or database works.
