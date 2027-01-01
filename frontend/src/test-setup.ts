import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Without Vitest's global functions, React Testing Library cannot clean up by itself.
afterEach(cleanup);
