FROM maven:3.10-eclipse-temurin-21-alpine
RUN apk upgrade --no-cache
WORKDIR /workspace
COPY pom.xml .
RUN mvn -q -DskipTests dependency:go-offline
COPY . .
CMD ["mvn", "test", "--no-transfer-progress"]
