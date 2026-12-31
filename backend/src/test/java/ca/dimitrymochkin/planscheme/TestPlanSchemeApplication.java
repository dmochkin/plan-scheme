package ca.dimitrymochkin.planscheme;

import org.springframework.boot.SpringApplication;

public class TestPlanSchemeApplication {

  public static void main(String[] args) {
    SpringApplication.from(PlanSchemeApplication::main)
        .with(TestcontainersConfiguration.class)
        .run(args);
  }
}
