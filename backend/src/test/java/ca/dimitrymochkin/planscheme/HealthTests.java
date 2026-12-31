package ca.dimitrymochkin.planscheme;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class HealthTests {

  @Autowired private MockMvc mockMvc;

  // Kubernetes and monitoring tools go by the status code, so a running app must answer 200.
  @Test
  void healthAnswersUpWithStatus200() throws Exception {
    mockMvc
        .perform(get("/health"))
        .andExpect(status().isOk())
        .andExpect(content().json("{\"status\":\"UP\"}", JsonCompareMode.STRICT));
  }

  // No liveness group, which would show up in the /health answer: Kubernetes uses /health itself.
  @Test
  void healthHasNoLivenessEndpoint() throws Exception {
    mockMvc.perform(get("/health/liveness")).andExpect(status().isNotFound());
  }

  // No readiness group either, which would show up in the /health answer too.
  @Test
  void healthHasNoReadinessEndpoint() throws Exception {
    mockMvc.perform(get("/health/readiness")).andExpect(status().isNotFound());
  }

  @Nested
  @Import(WithFailingHealthIndicator.FailingHealthIndicatorConfiguration.class)
  class WithFailingHealthIndicator {

    @TestConfiguration(proxyBeanMethods = false)
    static class FailingHealthIndicatorConfiguration {

      @Bean
      HealthIndicator failingHealthIndicator() {
        return () -> Health.down().build();
      }
    }

    @Autowired private MockMvc mockMvc;

    // A status of 200 would hide a failed check from tools that go by the status code alone.
    // The app has no check that can fail yet, so the test adds one.
    @Test
    void failingHealthIndicatorMakesHealthAnswerDownWithStatus503() throws Exception {
      mockMvc
          .perform(get("/health"))
          .andExpect(status().isServiceUnavailable())
          .andExpect(content().json("{\"status\":\"DOWN\"}", JsonCompareMode.STRICT));
    }
  }

  @Nested
  // The stopped database must not be handed to other tests.
  @DirtiesContext
  class WithoutDatabase {

    @Autowired private MockMvc mockMvc;
    @Autowired private PostgreSQLContainer database;

    // Kubernetes restarts the app when /health fails,
    // and a restart does not repair an unreachable database.
    @Test
    void healthStaysUpWithoutDatabase() throws Exception {
      database.stop();

      mockMvc
          .perform(get("/health"))
          .andExpect(status().isOk())
          .andExpect(content().json("{\"status\":\"UP\"}", JsonCompareMode.STRICT));
    }
  }
}
