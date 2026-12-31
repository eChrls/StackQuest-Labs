# The context is the root of the repository. Two targets:
# - launcher: for a clone, which mounts its files in /repo (compose.yml).
# - published: also carries the files of the repository, so that nobody has to clone. See docs/PUBLISHING.md.
FROM node:24-alpine AS launcher
RUN apk upgrade --no-cache && apk add --no-cache docker-cli docker-cli-buildx git tar
WORKDIR /app
COPY launcher/package.json launcher/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY launcher/src ./src
COPY launcher/public ./public
COPY launcher/bin ./bin
EXPOSE 17300
HEALTHCHECK --interval=30s --start-period=30s --start-interval=1s CMD ["nc", "-z", "127.0.0.1", "17300"]
CMD ["node", "src/server.js"]

FROM launcher AS published
LABEL stackquest=1 \
  org.opencontainers.image.title="StackQuest Labs" \
  org.opencontainers.image.description="Practise coding interviews with real projects, in a full VS Code in your browser" \
  org.opencontainers.image.url=https://github.com/eChrls/StackQuest-Labs \
  org.opencontainers.image.documentation=https://github.com/eChrls/StackQuest-Labs/blob/main/docs/HOW-IT-WORKS.md \
  org.opencontainers.image.source=https://github.com/eChrls/StackQuest-Labs \
  org.opencontainers.image.licenses=MIT
ENV STACKQUEST_PUBLISHED=1 STACKQUEST_REGISTRY=ghcr.io/echrls
COPY . /repo
