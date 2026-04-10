export type Speaker = "agent" | "ally";

export type DialogueLine = {
  speaker: Speaker;
  text: string;
};

/**
 * Post-rescue dialogue, shown when allyStatus transitions to "freed".
 *
 * 8 lines × ~1250ms each ≈ 10 seconds total.
 */
export const FREED_DIALOGUE: DialogueLine[] = [
  { speaker: "ally", text: "You... you actually came for me." },
  { speaker: "agent", text: "Every timeline. Every branch." },
  { speaker: "ally", text: "I thought reality had forgotten me." },
  { speaker: "agent", text: "I rewrote reality to find you." },
  { speaker: "ally", text: "How many branches did it take?" },
  { speaker: "agent", text: "As many as it needed." },
  { speaker: "ally", text: "Stay with me. In this timeline." },
  { speaker: "agent", text: "I'll commit to it. Forever." },
];

export const DIALOGUE_TICK_MS = 1250;
export const DIALOGUE_END_PAUSE_MS = 1800;
