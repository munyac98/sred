FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM base AS development
RUN npm ci
COPY . .
CMD ["node", "--watch", "index.js"]

FROM base AS production
COPY . .
CMD ["node", "index.js"]
