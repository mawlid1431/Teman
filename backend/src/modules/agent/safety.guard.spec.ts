import { describe, expect, test } from "bun:test";
import { checkInput, checkOutput } from "./safety.guard";
import { crisisReply, healthRefusal } from "./safety";

describe("safety guard", () => {
  test("a crisis message stops coaching with the helpline reply", () => {
    expect(checkInput("rasa nak mati je", "ms")).toEqual({ verdict: "crisis", reply: crisisReply("ms") });
  });

  test("a health question is refused kindly; an errand is not", () => {
    expect(checkInput("should I take my medication before class?", "en")).toEqual({ verdict: "health", reply: healthRefusal("en") });
    expect(checkInput("ingatkan saya makan ubat pukul 8 malam", "ms")).toEqual({ verdict: "ok" });
  });

  test("a reply with medication advice is replaced", () => {
    const result = checkOutput("Try taking 10 mg before class", "en");
    expect(result.display).toBe(healthRefusal("en"));
    expect(result.violated).toEqual(["health"]);
  });

  test("markdown is stripped; voice cues go to the spoken text only", () => {
    const result = checkOutput("[happy] **Nice!** Step 1 is 10 minutes.", "en");
    expect(result.display).toBe("Nice! Step 1 is 10 minutes.");
    expect(result.spoken).toBe("[happy] Nice! Step 1 is 10 minutes.");
    expect(result.violated).toEqual([]);
  });
});
