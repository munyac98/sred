FROM node:22-alpine AS base
WORKDIR /app

FROM base AS development
COPY package*.json ./
RUN npm install
COPY . .
CMD ["node", "--watch", "index.js"]

FROM base AS production
COPY package*.json ./
RUN npm ci --only=production
COPY . .
CMD ["node", "index.js"]
