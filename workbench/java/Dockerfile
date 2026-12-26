FROM codercom/code-server:4.151.0
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends openjdk-21-jdk-headless maven \
    && rm -rf /var/lib/apt/lists/*
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension redhat.java --install-extension vscjava.vscode-java-debug \
      --install-extension vscjava.vscode-java-test --install-extension vscjava.vscode-maven \
    && rm -rf /tmp/setup /usr/lib/code-server/lib/vscode/extensions/copilot
RUN mkdir -p /workspace /opt/stackquest/data && chown -R coder:coder /opt/stackquest /workspace
USER coder
# Dependencias de los ejercicios convertidos: las sesiones trabajan con Maven sin conexión.
# Se ejecuta un test real porque Surefire descarga su motor de JUnit al usarlo.
COPY --chown=coder:coder lab-10-leetcode-interview/algorithms-java/pom.xml /tmp/lab-10/pom.xml
COPY --chown=coder:coder lab-01-java-spring-debugging/pom.xml /tmp/lab-01/pom.xml
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-10/src/test/java/WarmupTest.java
COPY --chown=coder:coder workbench/java/WarmupTest.java /tmp/lab-01/src/test/java/WarmupTest.java
RUN for lab in lab-10 lab-01; do (cd /tmp/$lab && mvn -B -ntp -q test dependency:go-offline) || exit 1; done; rm -rf /tmp/lab-*
COPY --chown=coder:coder workbench/common/settings.json /opt/stackquest/data/Machine/settings.json
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-telemetry", "--disable-update-check", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
