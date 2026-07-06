import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EnvironmentDashboard } from "./EnvironmentDashboard";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("EnvironmentDashboard", () => {
  it("renders the one-click scan entry, UA preset test control, and page tabs", () => {
    render(<EnvironmentDashboard />);

    expect(screen.getByRole("heading", { name: "环境一致性扫描" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "一键扫描" })).toBeInTheDocument();
    expect(screen.getByLabelText("UA 预设测试")).toBeInTheDocument();
    expect(screen.getByText("仅用于本应用内部诊断，不修改真实浏览器")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /总览/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /系统/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /WebView/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /字体/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "总览" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "系统环境" })).not.toBeInTheDocument();
  });

  it("switches from overview to the system page", async () => {
    render(<EnvironmentDashboard />);

    fireEvent.click(screen.getByRole("tab", { name: /系统/ }));

    expect(screen.getByRole("tab", { name: /系统/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "系统环境" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "总览" })).not.toBeInTheDocument();
  });
});
