import { describe, expect, it } from "vitest";
import {
  detectLanguage,
  fixtureWalkthrough,
  OFFLINE_FIXTURES,
  OfflineTranslationProvider,
  verifyIntegrity,
} from "@prime-soapbox/translation-engine";

const NAMES = ["Kain", "Alexièn", "Thorne", "Keras", "Kimi"];
const provider = new OfflineTranslationProvider();

async function translate(source: string, sourceLanguage: "en" | "it", targetLanguage: "en" | "it") {
  return provider.translate({ text: source, sourceLanguage, targetLanguage });
}

describe("language detection", () => {
  it("detects English", () => {
    expect(detectLanguage("Hello, how are you today?")).toBe("en");
  });
  it("detects Italian, including diacritics", () => {
    expect(detectLanguage("Non capisco perché il server è spento.")).toBe("it");
    expect(detectLanguage("Ciao, andiamo stasera?")).toBe("it");
  });
  it("numbers and names do not confuse detection", () => {
    expect(detectLanguage("Kain sent 3 plates to Thorne.")).toBe("en");
  });
});

describe("offline fixture translations — integrity rules", () => {
  it("preserves names verbatim", async () => {
    const result = await translate("Kain sent 3 plates to Thorne.", "en", "it");
    expect(result.text).toContain("Kain");
    expect(result.text).toContain("Thorne");
    const issues = verifyIntegrity("Kain sent 3 plates to Thorne.", "en", result, { preservedNames: NAMES });
    expect(issues.filter((i) => i.rule === "names")).toEqual([]);
  });

  it("preserves numbers verbatim", async () => {
    const result = await translate("We start the furnace at 18:00 on Friday.", "en", "it");
    expect(result.text).toContain("18:00");
    const issues = verifyIntegrity("We start the furnace at 18:00 on Friday.", "en", result, { preservedNames: NAMES });
    expect(issues.filter((i) => i.rule === "numbers")).toEqual([]);
  });

  it("preserves negation in both directions", async () => {
    const en = await translate("I did not sleep at all.", "en", "it");
    expect(en.text).toContain("Non");
    const itNeg = await translate("Non è vero quello che hai sentito.", "it", "en");
    expect(itNeg.text.toLowerCase()).toContain("not");
  });

  it("preserves profanity without sanitizing", async () => {
    const result = await translate("This is bullshit and you know it.", "en", "it");
    expect(result.text).toContain("stronzata");
    const issues = verifyIntegrity("This is bullshit and you know it.", "en", result, { preservedNames: NAMES });
    expect(issues.filter((i) => i.rule === "profanity")).toEqual([]);

    const italian = await translate("Che cazzo stai facendo con il forno?", "it", "en");
    expect(italian.text).toContain("fuck");
  });

  it("keeps possibility distinct from intention", async () => {
    const result = await translate("I might come to Rome next month.", "en", "it");
    expect(result.text).toContain("Potrei");
    expect(result.uncertaintyNote).toBeTruthy(); // ambiguity surfaced, not resolved
    expect(result.alternatives?.length).toBeGreaterThan(0);
  });

  it("keeps 'magari' wish/possibility ambiguity annotated", async () => {
    const result = await translate("Magari veniamo domani, non lo so ancora.", "it", "en");
    expect(result.text).toContain("Maybe");
    expect(result.uncertaintyNote?.toLowerCase()).toContain("magari");
  });
});

describe("offline gloss fallback", () => {
  it("is deterministic for unknown sentences", async () => {
    const a = await translate("the fire tomorrow", "en", "it");
    const b = await translate("the fire tomorrow", "en", "it");
    expect(a.text).toBe(b.text);
    expect(a.status).toBe("gloss");
  });

  it("labels glosses as not verified with an uncertainty note", async () => {
    const result = await translate("the fire tomorrow", "en", "it");
    expect(result.status).toBe("gloss");
    expect(result.uncertaintyNote).toBeTruthy();
  });

  it("preserves numbers and brackets unknown words", async () => {
    const result = await translate("zorp 47 plates", "en", "it");
    expect(result.text).toContain("47");
    expect(result.text).toContain("[zorp]");
  });

  it("never returns a verified status for non-fixture input", async () => {
    const result = await translate("a completely unknown sentence appears here", "en", "it");
    expect(result.status).not.toBe("verified");
  });
});

describe("fixture corpus sanity", () => {
  it("every fixture round-trips through the provider unchanged", async () => {
    for (const fixture of OFFLINE_FIXTURES) {
      const sourceLanguage = fixture.target === "it" ? "en" : "it";
      const result = await translate(fixture.source, sourceLanguage, fixture.target);
      expect(result.text).toBe(fixture.text);
      expect(result.status).toBe("verified");
    }
  });

  it("walkthrough lists fixture originals for both languages", () => {
    expect(fixtureWalkthrough("en").length).toBeGreaterThan(0);
    expect(fixtureWalkthrough("it").length).toBeGreaterThan(0);
  });
});
