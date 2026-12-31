import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { App } from "./App";

it("shows an empty page", () => {
	render(<App />);

	const mainArea = screen.getByRole("main");
	expect(mainArea.childElementCount).toBe(0);
});
