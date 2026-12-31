package ca.dimitrymochkin.planscheme;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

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
}
