# Shared by every work image: VS Code in the browser without AI, Node with npm and everyday tools.
# System packages are frozen once published. To renew them, change this date: 2026-12-31
FROM codercom/code-server:4.151.0 AS editor
USER root
COPY workbench/base/trim-editor.sh /tmp/
RUN sh /tmp/trim-editor.sh

FROM debian:trixie-slim
RUN apt-get update && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends ca-certificates curl git less nano postgresql-client procps unzip \
    && rm -rf /var/lib/apt/lists/* /var/cache/debconf/*-old /var/log/* \
    && useradd --uid 1000 --create-home --shell /bin/bash coder
COPY --from=editor /usr/lib/code-server /usr/lib/code-server
COPY --from=node:24-trixie-slim /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
# code-server already brings Node 24: only npm was missing.
RUN ln -s /usr/lib/code-server/bin/code-server /usr/local/bin/code-server \
    && ln -s /usr/lib/code-server/lib/node /usr/local/bin/node \
    && ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && mkdir -p /opt/stackquest/modules /opt/stackquest/extensions /opt/stackquest/data /workspace \
    && chown -R coder:coder /opt/stackquest /workspace
ENV LANG=C.UTF-8 NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-workspace-trust", "--disable-telemetry", "--disable-update-check", "--disable-proxy", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
