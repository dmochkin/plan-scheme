# One build turns the page (frontend/) and the Java app (backend/) into one image.
# The "checks" stages are what scripts/test-in-vm.sh runs; the last stage is the app.

ARG TEMURIN_VERSION=25.0.5.1_2
ARG JDK_IMAGE=eclipse-temurin:${TEMURIN_VERSION}-jdk-resolute
# The checksum in maven-wrapper.properties is the .zip's. These images have no unzip, so the
# wrapper downloads the .tar.gz here.
ARG MAVEN_TAR_GZ_SHA256=b1700e1b386c37af31b844749c33b478b7074646af6bd7f399eede47538176a1

FROM node:26.15.1-trixie-slim AS page-dependencies
WORKDIR /page
# npm and the checks write here, as the image's normal user.
RUN chown node:node /page
USER node
COPY --chown=node:node frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM page-dependencies AS page-checks
COPY --chown=node:node frontend/ ./
# The scripts written in JavaScript are checked with the page's code style rules. The smoke test
# also runs from this image.
COPY --chown=node:node scripts/smoke-test.mjs scripts/guard-tests.mjs ./
CMD ["npm", "run", "check"]

FROM page-dependencies AS page-build
COPY --chown=node:node frontend/ ./
RUN npm run build

FROM ${JDK_IMAGE} AS maven-wrapper-with-tar-gz-checksum
WORKDIR /wrapper
COPY backend/.mvn/wrapper/maven-wrapper.properties ./
ARG MAVEN_TAR_GZ_SHA256
# Fails the build when there is no line to replace: without one Maven would run unverified.
RUN grep -q '^distributionSha256Sum=' maven-wrapper.properties \
  && sed -i "s/^distributionSha256Sum=.*/distributionSha256Sum=${MAVEN_TAR_GZ_SHA256}/" \
    maven-wrapper.properties

FROM ${JDK_IMAGE} AS java-checks
WORKDIR /app
# The folders exist before the tests run so that the non-root user can write into them. A new
# volume mounted on .m2 takes over its owner.
RUN mkdir /home/ubuntu/.m2 && chown ubuntu:ubuntu /app /home/ubuntu/.m2
USER ubuntu
COPY --chown=ubuntu:ubuntu backend/ ./
COPY --chown=ubuntu:ubuntu --from=maven-wrapper-with-tar-gz-checksum /wrapper/ .mvn/wrapper/
CMD ["./mvnw", "--batch-mode", "spotless:check", "verify"]

FROM ${JDK_IMAGE} AS app-build
WORKDIR /app
COPY backend/mvnw backend/pom.xml ./
COPY backend/.mvn .mvn
COPY --from=maven-wrapper-with-tar-gz-checksum /wrapper/ .mvn/wrapper/
COPY backend/src src
COPY --from=page-build /page/dist src/main/resources/static
# The tests need Docker, so they run in the java-checks stage instead. The cache mount keeps the
# downloaded packages from one build to the next, outside the image.
RUN --mount=type=cache,target=/root/.m2 ./mvnw --batch-mode package -Dmaven.test.skip=true

FROM eclipse-temurin:${TEMURIN_VERSION}-jre-resolute AS app
# Not root, so that someone who breaks into the app can do less in the container.
ARG APP_USER_ID=999
RUN useradd --system --uid "${APP_USER_ID}" app
COPY --from=app-build /app/target/*.jar /app/app.jar
# By number, because Kubernetes cannot tell from a name that the user is not root.
USER ${APP_USER_ID}
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
