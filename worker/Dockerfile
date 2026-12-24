# Tests need a database, so they run in CI; the image build only compiles and packages.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/reminders-worker.jar ./
RUN useradd --create-home worker
USER worker
CMD ["java", "-XX:MaxRAMPercentage=75", "-jar", "reminders-worker.jar"]
