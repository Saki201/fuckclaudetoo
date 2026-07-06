import { describe, expect, it } from "vitest";
import { buildWebEnvironmentItems } from "./webEnvironment";
import type { WebEnvironmentSnapshot } from "./types";

function snapshot(overrides: Partial<WebEnvironmentSnapshot> = {}): WebEnvironmentSnapshot {
  return {
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
    actualUserAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/126 Safari/537.36",
    isSimulatedUserAgent: true,
    language: "zh-CN",
    languages: ["zh-CN", "en-US"],
    intlLocale: "zh-CN",
    timeZone: "Asia/Shanghai",
    timezoneOffsetMinutes: -480,
    emojiProbe: {
      supported: true,
      sample: "😀",
      width: 20,
      baselineWidth: 12,
      rendererHint: "colored-or-composed",
    },
    ...overrides,
  };
}

describe("buildWebEnvironmentItems", () => {
  it("marks a simulated UA as low impact without changing the actual UA", () => {
    const items = buildWebEnvironmentItems(snapshot());
    const ua = items.find((item) => item.id === "webview-ua");

    expect(ua?.impactLevel).toBe("low");
    expect(ua?.value).toContain("Chrome/126");
    expect(ua?.reason).toContain("内置 UA 模拟");
    expect(ua?.evidence).toContain(
      "实际 WebView UA: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/126 Safari/537.36",
    );
  });

  it("marks Chinese WebView language as high impact", () => {
    const items = buildWebEnvironmentItems(snapshot());
    const language = items.find((item) => item.id === "webview-language");

    expect(language?.impactLevel).toBe("high");
    expect(language?.value).toContain("zh-CN");
    expect(language?.settingsKey).toBe("language");
  });

  it("marks Asia Shanghai timezone as high impact", () => {
    const items = buildWebEnvironmentItems(snapshot());
    const timeZone = items.find((item) => item.id === "webview-timezone");

    expect(timeZone?.impactLevel).toBe("high");
    expect(timeZone?.reason).toContain("Asia/Shanghai");
    expect(timeZone?.settingsKey).toBe("timezone");
  });

  it("keeps emoji as a weak renderer signal", () => {
    const items = buildWebEnvironmentItems(snapshot());
    const emoji = items.find((item) => item.id === "webview-emoji");

    expect(emoji?.impactLevel).toBe("low");
    expect(emoji?.value).toContain("colored-or-composed");
    expect(emoji?.evidence).toContain("emoji width: 20");
  });
});
