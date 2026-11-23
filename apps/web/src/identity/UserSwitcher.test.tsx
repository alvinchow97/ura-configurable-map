// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserSwitcher } from "./UserSwitcher.tsx";

afterEach(cleanup);

const USERS = [
  { id: "11111111-1111-4111-8111-111111111111", displayName: "Alice" },
  { id: "22222222-2222-4222-8222-222222222222", displayName: "Bob" },
];

const setup = (value: string | null = null) => {
  const onChange = vi.fn();
  render(<UserSwitcher users={USERS} value={value} onChange={onChange} isLoading={false} />);
  return { onChange, select: screen.getByLabelText("Viewing as") as HTMLSelectElement };
};

describe("UserSwitcher", () => {
  it("offers Anonymous plus the demo users", () => {
    const { select } = setup();
    expect([...select.options].map((o) => o.text)).toEqual(["Anonymous", "Alice", "Bob"]);
    expect(select.value).toBe("");
  });

  it("reports the chosen user's id, and null for Anonymous", () => {
    const { select, onChange } = setup(USERS[0]!.id);
    expect(select.value).toBe(USERS[0]!.id);
    fireEvent.change(select, { target: { value: USERS[1]!.id } });
    expect(onChange).toHaveBeenLastCalledWith(USERS[1]!.id);
    fireEvent.change(select, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("says plainly that it's a demo identity, not a secure sign-in", () => {
    const { select } = setup();
    const note = document.getElementById(select.getAttribute("aria-describedby")!);
    expect(note?.textContent).toBe("demo, not secure");
    expect(note?.getAttribute("title")).toMatch(/not a secure sign-in/);
  });
});
