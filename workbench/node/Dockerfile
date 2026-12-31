# Node.js and TypeScript (lab 13 and the service of lab 14): much smaller than the web image.
FROM codercom/code-server:4.151.0
USER root
# psql and pg_isready, to look at the database of an exercise.
RUN apt-get update && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends postgresql-client \
    && rm -rf /var/lib/apt/lists/*
# code-server already brings Node 24: only npm is missing.
COPY --from=node:24-trixie-slim /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s /usr/lib/code-server/lib/node /usr/local/bin/node \
    && ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && mkdir -p /opt/stackquest/modules /opt/stackquest/extensions && chown -R coder:coder /opt/stackquest
USER coder
# Dependencies of the exercises: sessions download nothing.
COPY --chown=coder:coder lab-13-node-typescript-backend/package.json lab-13-node-typescript-backend/package-lock.json /opt/stackquest/modules/lab-13/
RUN cd /opt/stackquest/modules/lab-13 && npm ci --no-audit --no-fund --cache /tmp/npm && rm -rf /tmp/npm
USER root
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
RUN sh /tmp/setup.sh
USER coder
ENV NPM_CONFIG_OFFLINE=true NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-workspace-trust", "--disable-telemetry", "--disable-update-check", "--disable-proxy", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
