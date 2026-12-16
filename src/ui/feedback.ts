import type { Feedback } from "../core/quiz";

export type Tone = "good" | "info" | "warn" | "bad";

export function describeFeedback(fb: Feedback): { tone: Tone; text: string } | null {
  switch (fb.kind) {
    case "correct":
      if (fb.typedName) return { tone: "good", text: `✓ ${fb.typedName} counts as ${fb.slotName}` };
      if (fb.typo) return { tone: "good", text: `✓ ${fb.slotName} (check your spelling)` };
      return { tone: "good", text: `✓ ${fb.slotName}` };
    case "already_found":
      return { tone: "info", text: `Already found: ${fb.slotName}` };
    case "pending":
      return { tone: "info", text: "Press Enter to submit, or keep typing for a longer name" };
    case "group":
      return { tone: "info", text: `${fb.name} is a group. Name its ${fb.members} members.` };
    case "name_parts":
      return { tone: "info", text: `Name the ${fb.parts} parts of ${fb.name} separately.` };
    case "not_counted":
      return {
        tone: "info",
        text: `${fb.name} isn't counted here (${fb.reason === "inconstant" ? "inconstant muscle" : "extended set"}). You can turn it on in settings.`,
      };
    case "wrong_scope":
      return { tone: "warn", text: `${fb.name} is in the ${fb.regionName.toLowerCase()}, not this quiz` };
    case "ambiguous":
      return { tone: "warn", text: `Close to more than one muscle: ${fb.names.join(" or ")}. Check the spelling.` };
    case "no_match":
      return { tone: "bad", text: "Not recognized" };
    case "finished":
      return null;
  }
}
