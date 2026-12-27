FROM maven:3.10-eclipse-temurin-21-alpine
RUN apk upgrade --no-cache
WORKDIR /workspace
COPY pom.xml ./
RUN mvn -q -DskipTests dependency:go-offline
COPY src ./src
EXPOSE 8080
CMD ["mvn", "spring-boot:run"]
