import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { App } from "./App";

// The project skeleton has no features yet, so the page must render with nothing on it.
it("shows an empty page", () => {
	render(<App />);

	const mainArea = screen.getByRole("main");
	expect(mainArea.innerHTML).toBe("");
});
