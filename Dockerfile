FROM node:18-alpine

WORKDIR /app

# Copy root package files first (for shared dependencies)
COPY package.json package-lock.json* ./
RUN npm install --omit=dev 2>/dev/null || npm install

# Copy all services
COPY services/ ./services/
COPY frontend/ ./frontend/
COPY db-init.js ./

# Install dependencies for all services
RUN for dir in services/*; do if [ -d "$dir" ] && [ -f "$dir/package.json" ]; then cd "$dir" && npm install --omit=dev && cd ../..; fi; done

EXPOSE 3001 3002 3003 3004 3005 3006

# Start script will be overridden by Kubernetes
CMD ["node", "src/index.js"]
