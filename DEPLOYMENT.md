# Chandan Marketplace public hosting

The Dockerfile builds the React site and serves it with the Express API on one HTTPS domain provided by your host. Local development still uses separate Vite and API servers.

## Hosting setup

1. Create a MongoDB Atlas cluster and database user. Use a replica set capable of transactions. Set the network access rules to allow your hosting provider's outbound addresses. Obtain the connection URI for chandan_marketplace.
2. Put this project in a private Git repository, keeping .env, node_modules and uploads out of Git. Connect the repository to a Docker-capable web hosting service and select the project root as the build context.
3. Set MONGO_URI to the Atlas connection URI and JWT_SECRET to a new long random secret in the hosting dashboard. The host should set PORT if required. Leave VITE_API_URL unset for the single-domain deployment. Set CORS_ORIGINS only if a separate frontend needs access.
4. Configure a persistent disk for uploaded product images and set UPLOADS_DIR to its writable mount path. Without persistent storage, uploads can disappear on redeploy. For multiple instances use shared object storage with a suitable integration.
5. Deploy and check /api/health and the website root. Create an admin using createAdmin.js with MARKETPLACE_ADMIN_NAME, MARKETPLACE_ADMIN_EMAIL and MARKETPLACE_ADMIN_PASSWORD set temporarily in the server environment. Remove the password environment variable afterward.
6. Existing local MongoDB data and uploaded images are not automatically copied. Back up and migrate only the data you intend to publish. Demo catalog assets in backend/assets are included in the build.

Do not commit or share secrets. Configure backups, HTTPS and production security controls before accepting real customer orders. Razorpay remains in test mode if configured with test keys. Hosting and database providers may charge for usage.
