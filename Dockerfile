# Dockerfile – development container for the Clothes Shop POS
# Runs the Vite dev server (React) and can be used with Electron for UI rendering.
# Exposes port 5173 for localhost access only.

FROM node:20-alpine AS base

WORKDIR /app

# Copy package.json (and lock file if present) and install dependencies
COPY package.json ./
# If you have a package-lock.json, copy it as well – optional
COPY package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy the rest of the source code
COPY . .

# Vite dev server should listen on all interfaces (host:true in vite.config.js)
EXPOSE 5173

# Default command runs the Vite dev server; you can start Electron separately
CMD ["npm", "run", "dev"]
