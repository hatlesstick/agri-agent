import { describe, expect, it } from "vitest";
import { escapeHtml, localeFromCookie, renderOAuthPage } from "@/modules/mcp/oauth/oauth-page-shell";

describe("oauth page shell", () => {
  it("escapes the characters that break out of text and attributes", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });

  it("reads the locale cookie and defaults to Ukrainian", () => {
    expect(localeFromCookie("theme=dark; agri-locale=en")).toBe("en");
    expect(localeFromCookie("agri-locale=uk; theme=light")).toBe("uk");
    expect(localeFromCookie("agri-locale=de")).toBe("uk");
    expect(localeFromCookie(undefined)).toBe("uk");
  });

  it("renders the page with the language, the referrer policy and escaped title", () => {
    const html = renderOAuthPage({ locale: "en", title: "A <b>", body: "<p>body</p>" });
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta name="referrer" content="same-origin">');
    expect(html).toContain("<title>A &lt;b&gt;</title>");
    expect(html).toContain("<p>body</p>");
  });
});
