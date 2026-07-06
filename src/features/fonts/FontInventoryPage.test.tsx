import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FontInventoryPage } from "./FontInventoryPage";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("FontInventoryPage", () => {
  it("renders the initial scan screen", () => {
    render(<FontInventoryPage />);

    expect(screen.getByRole("heading", { name: "字体扫描" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "开始扫描" })).toBeInTheDocument();
    expect(screen.getByText(/扫描 Windows 字体注册表/)).toBeInTheDocument();
  });
});
