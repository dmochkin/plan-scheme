package ca.dimitrymochkin.planscheme;

import java.util.Objects;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

@TestConfiguration(proxyBeanMethods = false)
class TestcontainersConfiguration {

  @Bean
  @ServiceConnection
  PostgreSQLContainer postgresContainer() {
    String image = postgresImage();
    DockerImageName imageName = DockerImageName.parse(image);
    return new PostgreSQLContainer(imageName);
  }

  // scripts/test-in-vm.sh passes on the image that compose.yaml pins.
  private static String postgresImage() {
    String image = System.getenv("POSTGRES_IMAGE");
    return Objects.requireNonNull(image, "POSTGRES_IMAGE is not set; run scripts/check.sh");
  }
}
