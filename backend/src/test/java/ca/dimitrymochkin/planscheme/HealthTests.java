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

  @Test
  void healthAnswersUpWithStatus200() throws Exception {
    mockMvc
        .perform(get("/health"))
        .andExpect(status().isOk())
        .andExpect(content().json("{\"status\":\"UP\"}", JsonCompareMode.STRICT));
  }

  @Test
  void healthHasNoLivenessEndpoint() throws Exception {
    mockMvc.perform(get("/health/liveness")).andExpect(status().isNotFound());
  }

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
