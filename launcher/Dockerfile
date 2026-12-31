FROM node:24-alpine
RUN apk upgrade --no-cache && apk add --no-cache docker-cli docker-cli-buildx git tar
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY public ./public
COPY bin ./bin
CMD ["node", "src/server.js"]
