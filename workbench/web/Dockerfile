# Vue with PHP (lab 05) and frontend with browser tests (lab 09).
FROM composer:2.11 AS vendor
WORKDIR /app
COPY lab-05-vue-php/backend/composer.json lab-05-vue-php/backend/composer.lock ./
RUN composer install --no-interaction --prefer-dist --no-progress --ignore-platform-reqs

FROM codercom/code-server:4.151.0
USER root
# The libraries of the headless browser by hand: "playwright install --with-deps" adds 130 MB of fonts and an X server.
RUN apt-get update && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends php-cli php-mbstring php-mysql php-sqlite3 php-xdebug php-xml \
      fonts-liberation fonts-noto-color-emoji libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 libgbm1 libnss3 \
      libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2 \
    && rm -rf /var/lib/apt/lists/* \
    && printf 'xdebug.mode=debug\nxdebug.start_with_request=trigger\nxdebug.log_level=0\n' > /etc/php/$(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;')/cli/conf.d/99-stackquest.ini
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension Vue.volar --install-extension Angular.ng-template --install-extension xdebug.php-debug \
    && rm -rf /tmp/setup && chown -R coder:coder /opt/stackquest
# code-server already brings Node 24: only npm is missing.
COPY --from=node:24-trixie-slim /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s /usr/lib/code-server/lib/node /usr/local/bin/node \
    && ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && mkdir -p /opt/stackquest/modules && chown coder:coder /opt/stackquest/modules
USER coder
# Dependencies of the exercises: sessions download nothing.
COPY --chown=coder:coder lab-05-vue-php/frontend/package.json lab-05-vue-php/frontend/package-lock.json /opt/stackquest/modules/lab-05/frontend/
COPY --chown=coder:coder --from=vendor /app/vendor /opt/stackquest/modules/lab-05/backend/vendor
COPY --chown=coder:coder lab-09-frontend-experience-engineering/package.json lab-09-frontend-experience-engineering/package-lock.json /opt/stackquest/modules/lab-09/
COPY --chown=coder:coder lab-09-frontend-experience-engineering/apps/landing-vue/package.json /opt/stackquest/modules/lab-09/apps/landing-vue/
COPY --chown=coder:coder lab-09-frontend-experience-engineering/apps/catalog-angular/package.json /opt/stackquest/modules/lab-09/apps/catalog-angular/
COPY --chown=coder:coder lab-09-frontend-experience-engineering/apps/product-vue/package.json /opt/stackquest/modules/lab-09/apps/product-vue/
COPY --chown=coder:coder lab-09-frontend-experience-engineering/services/cms-api/package.json /opt/stackquest/modules/lab-09/services/cms-api/
COPY --chown=coder:coder lab-09-frontend-experience-engineering/qa/playwright/package.json /opt/stackquest/modules/lab-09/qa/playwright/
# Composer finds the classes next to vendor/, which here is outside the workspace.
RUN ln -s /workspace/backend/app /opt/stackquest/modules/lab-05/backend/app \
    && for lab in lab-05/frontend lab-09; do (cd /opt/stackquest/modules/$lab && npm ci --no-audit --no-fund --cache /tmp/npm) || exit 1; done; rm -rf /tmp/npm
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/stackquest/browsers
USER root
# Only the headless browser that the tests use, in the version that Playwright expects.
RUN cd /opt/stackquest/modules/lab-09 && npx --no playwright install --only-shell chromium && rm -rf /root/.npm
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
COPY workbench/common/app/stackquest-app /usr/local/bin/stackquest-app
RUN sh /tmp/setup.sh && chmod 755 /usr/local/bin/stackquest-app
USER coder
ENV NG_CLI_ANALYTICS=false NPM_CONFIG_OFFLINE=true NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-workspace-trust", "--disable-telemetry", "--disable-update-check", "--disable-proxy", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
