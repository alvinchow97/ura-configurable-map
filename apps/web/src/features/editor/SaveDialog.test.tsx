// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../api/client.ts";
import { SaveDialog } from "./SaveDialog.tsx";

afterEach(cleanup);

const setup = (
  onSave: (values: { name: string; description: string | null }) => Promise<unknown> = vi.fn(
    async () => undefined,
  ),
  blockedReason: string | null = null,
) => {
  const onCancel = vi.fn();
  render(
    <SaveDialog
      initialName="Standard view (copy)"
      onSave={onSave}
      onCancel={onCancel}
      blockedReason={blockedReason}
    />,
  );
  return { onSave, onCancel };
};

const submit = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};

describe("SaveDialog", () => {
  it("prefills the name and saves trimmed values (empty description → null)", async () => {
    const { onSave } = setup();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Standard view (copy)");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  Carbon view  " } });
    fireEvent.change(screen.getByLabelText(/Description/), { target: { value: "   " } });
    await submit();
    expect(onSave).toHaveBeenCalledWith({ name: "Carbon view", description: null });
  });

  it("focuses the name with the suggestion selected, so typing replaces it", () => {
    setup();
    const input = screen.getByLabelText("Name") as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, input.value.length]);
  });

  it("requires a name without calling the API", async () => {
    const { onSave } = setup();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "   " } });
    await submit();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Give the configuration a name.");
    expect(screen.getByLabelText("Name").getAttribute("aria-invalid")).toBe("true");
  });

  it("shows a 409 from the API next to the name and lets the user retry", async () => {
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError({
          status: 409,
          title: "Conflict",
          detail: "You already have a configuration named 'Standard view (copy)' for this dataset.",
          errors: [{ path: "body.name", message: "Name already in use" }],
        }),
      )
      .mockResolvedValueOnce(undefined);
    setup(onSave);
    await submit();
    expect(screen.getByRole("alert").textContent).toMatch(/already have a configuration named/);
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(
      false,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Another name" } });
    await submit();
    expect(onSave).toHaveBeenLastCalledWith({ name: "Another name", description: null });
  });

  it("disables Save while saving", async () => {
    let finish: () => void = () => {};
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    setup(onSave);
    await submit();
    expect(screen.getByRole("button", { name: "Saving…" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveProperty("disabled", true);
    await act(async () => finish());
  });

  it("explains why saving is blocked and doesn't submit", async () => {
    const { onSave } = setup(undefined, "Choose a user to save.");
    expect(screen.getByText("Choose a user to save.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("cancels", () => {
    const { onCancel } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
