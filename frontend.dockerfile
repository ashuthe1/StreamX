FROM node:22-alpine AS builder

WORKDIR /app

COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY client .
ARG REACT_APP_API_URL=http://localhost:3000/api
ARG REACT_APP_WS_URL=ws://localhost:3001
RUN npm run build

FROM node:22-alpine

WORKDIR /app

RUN npm install -g serve@14
COPY --from=builder /app/build build

EXPOSE 4000
CMD ["serve", "-s", "build", "-l", "4000"]
