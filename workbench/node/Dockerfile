# Node.js and TypeScript (lab 13 and the service of lab 14): much smaller than the web image.
FROM workbench-base
USER coder
# Dependencies of the exercises: sessions download nothing.
COPY --chown=coder:coder lab-13-node-typescript-backend/package.json lab-13-node-typescript-backend/package-lock.json /opt/stackquest/modules/lab-13/
RUN cd /opt/stackquest/modules/lab-13 && npm ci --no-audit --no-fund --cache /tmp/npm && rm -rf /tmp/npm
USER root
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
RUN sh /tmp/setup.sh
USER coder
ENV NPM_CONFIG_OFFLINE=true
