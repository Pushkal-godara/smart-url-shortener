FROM node:20-alpine AS builder
RUN sed -i 's/https/http/g' /etc/apk/repositories && apk add --no-cache openssl
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN NODE_TLS_REJECT_UNAUTHORIZED=0 npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
RUN sed -i 's/https/http/g' /etc/apk/repositories && apk add --no-cache openssl
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY package*.json ./

EXPOSE 3011
CMD ["node", "dist/main"]
