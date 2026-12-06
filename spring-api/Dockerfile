FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/trufynd-api-1.0.0.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=70", "-jar", "/app/app.jar"]
