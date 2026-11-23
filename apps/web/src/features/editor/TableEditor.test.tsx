// @vitest-environment jsdom
import type { DatasetField } from "@configurable-map/config-schema";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { TableEditor } from "./TableEditor.tsx";

afterEach(cleanup);

const FIELDS: DatasetField[] = [
  { name: "FID", type: "esriFieldTypeOID", alias: "FID" },
  { name: "Cmn_Name", type: "esriFieldTypeString", alias: "Common name" },
  { name: "Height", type: "esriFieldTypeInteger", alias: "Height" },
  { name: "LAI", type: "esriFieldTypeDouble", alias: "LAI" },
];

const setup = (initial: string[], issues: Record<string, string> = {}) => {
  let latest = initial;
  const Harness = () => {
    const [columns, setColumns] = useState(initial);
    latest = columns;
    return (
      <TableEditor
        columns={columns}
        fields={FIELDS}
        issues={issues}
        onChange={(update) => setColumns((c) => update(c))}
      />
    );
  };
  render(<Harness />);
  return { columns: () => latest };
};

const rowNames = () =>
  within(screen.getByRole("list", { name: "Table columns" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent?.replace(/[↑↓]/g, "").trim());

describe("TableEditor", () => {
  it("lists visible columns first, in order, then hidden fields", () => {
    setup(["Height", "Cmn_Name"]);
    expect(rowNames()).toEqual(["Height", "Common name (Cmn_Name)", "FID", "LAI"]);
    expect(
      screen.getByText("2 of 4 fields shown. The table shows them in this order."),
    ).toBeTruthy();
  });

  it("shows and hides fields with the checkboxes", () => {
    const { columns } = setup(["Height"]);
    fireEvent.click(screen.getByLabelText("LAI"));
    expect(columns()).toEqual(["Height", "LAI"]);
    fireEvent.click(screen.getByLabelText("Height"));
    expect(columns()).toEqual(["LAI"]);
  });

  it("reorders with up/down and disables them at the ends", () => {
    const { columns } = setup(["Height", "LAI", "FID"]);
    expect((screen.getByLabelText("Move Height up") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText("Move FID down") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Move LAI up"));
    expect(columns()).toEqual(["LAI", "Height", "FID"]);
    fireEvent.click(screen.getByLabelText("Move LAI down"));
    expect(columns()).toEqual(["Height", "LAI", "FID"]);
  });

  it("keeps keyboard focus on the button that moved the row", () => {
    setup(["Height", "LAI", "FID"]);
    const down = screen.getByLabelText("Move Height down");
    down.focus();
    fireEvent.click(down);
    expect(document.activeElement).toBe(screen.getByLabelText("Move Height down"));
    expect(document.activeElement).toBe(down); // the same element, now one row lower
  });

  it("shows all fields", () => {
    const { columns } = setup(["LAI"]);
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(columns()).toEqual(["LAI", "FID", "Cmn_Name", "Height"]);
    expect((screen.getByRole("button", { name: "Show all" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("filters the list by name or alias without changing the columns", () => {
    const { columns } = setup(["Height"]);
    fireEvent.change(screen.getByLabelText("Filter fields"), { target: { value: "common" } });
    expect(rowNames()).toEqual(["Common name (Cmn_Name)"]);
    fireEvent.change(screen.getByLabelText("Filter fields"), { target: { value: "zzz" } });
    expect(screen.getByText("No fields match “zzz”.")).toBeTruthy();
    expect(columns()).toEqual(["Height"]);
  });

  it("shows list-level and per-column validation messages", () => {
    setup(["Gone"], {
      "": "At least one column must be shown",
      "[0]": "Unknown field 'Gone'",
    });
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      "At least one column must be shown",
      "Unknown field 'Gone'",
    ]);
    expect(screen.getByText("(not in the layer)")).toBeTruthy();
  });
});
