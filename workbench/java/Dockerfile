FROM codercom/code-server:4.151.0
USER root
RUN apt-get update && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends openjdk-21-jdk-headless maven postgresql-client \
    && rm -rf /var/lib/apt/lists/*
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension redhat.java --install-extension vscjava.vscode-java-debug \
      --install-extension vscjava.vscode-java-test --install-extension vscjava.vscode-maven \
    && rm -rf /tmp/setup && chown -R coder:coder /opt/stackquest
USER coder
# Dependencies of the converted exercises: sessions run Maven offline.
# A real test runs because Surefire downloads its JUnit engine on first use.
COPY --chown=coder:coder lab-10-leetcode-interview/algorithms-java/pom.xml /tmp/lab-10/pom.xml
COPY --chown=coder:coder lab-01-java-spring-debugging/pom.xml /tmp/lab-01/pom.xml
COPY --chown=coder:coder lab-02-java-legacy-refactoring/pom.xml /tmp/lab-02/pom.xml
COPY --chown=coder:coder lab-10-leetcode-interview/track-java/pom.xml /tmp/lab-10-advanced/pom.xml
COPY --chown=coder:coder lab-12-write-the-tests/java/pom.xml /tmp/lab-12/pom.xml
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-12/src/test/java/WarmupTest.java
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-10/src/test/java/WarmupTest.java
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-01/src/test/java/WarmupTest.java
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-02/src/test/java/WarmupTest.java
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-10-advanced/src/test/java/WarmupTest.java
RUN for lab in lab-10 lab-10-advanced lab-01 lab-02 lab-12; do (cd /tmp/$lab && mvn -B -ntp -q test dependency:go-offline) || exit 1; done; rm -rf /tmp/lab-*
USER root
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
COPY workbench/java/stackquest-mvn /usr/local/bin/stackquest-mvn
RUN sh /tmp/setup.sh && chmod 755 /usr/local/bin/stackquest-mvn
USER coder
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-workspace-trust", "--disable-telemetry", "--disable-update-check", "--disable-proxy", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
