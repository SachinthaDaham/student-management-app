FROM node:18-alpine

WORKDIR /app

# Copy root package files first (for shared dependencies)
COPY package.json package-lock.json* ./
RUN npm install --omit=dev 2>/dev/null || npm install

# Copy all services
COPY services/ ./services/
COPY frontend/ ./frontend/
COPY db-init.js ./

# Default to auth-service entrypoint
WORKDIR /app/services/auth-service
COPY services/auth-service/package.json ./
RUN npm install --omit=dev

EXPOSE 3001

CMD ["node", "src/index.js"]
