# React or Angular with Spring (labs 03 and 04).
FROM workbench-jvm
USER root
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension Angular.ng-template@22.3.0 \
    && rm -rf /tmp/setup && chown -R coder:coder /opt/stackquest/extensions
USER coder
# Dependencies of the exercises: sessions download nothing.
COPY --chown=coder:coder lab-03-react-spring-fullstack/backend/pom.xml /tmp/lab-03/pom.xml
COPY --chown=coder:coder lab-04-angular-spring-enterprise/backend/pom.xml /tmp/lab-04/pom.xml
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-03/src/test/java/WarmupTest.java
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-04/src/test/java/WarmupTest.java
RUN for lab in lab-03 lab-04; do (cd /tmp/$lab && mvn -B -ntp -q test dependency:go-offline dependency:build-classpath) || exit 1; done; rm -rf /tmp/lab-*
COPY --chown=coder:coder lab-03-react-spring-fullstack/frontend/package.json lab-03-react-spring-fullstack/frontend/package-lock.json /opt/stackquest/modules/lab-03/
COPY --chown=coder:coder lab-04-angular-spring-enterprise/frontend/package.json lab-04-angular-spring-enterprise/frontend/package-lock.json /opt/stackquest/modules/lab-04/
RUN for lab in lab-03 lab-04; do (cd /opt/stackquest/modules/$lab && npm ci --no-audit --no-fund --cache /tmp/npm) || exit 1; done; rm -rf /tmp/npm
USER root
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
COPY workbench/common/app/stackquest-app workbench/java/stackquest-mvn workbench/web-java/stackquest-spring /usr/local/bin/
RUN sh /tmp/setup.sh && chmod 755 /usr/local/bin/stackquest-*
USER coder
ENV NG_CLI_ANALYTICS=false NPM_CONFIG_OFFLINE=true
