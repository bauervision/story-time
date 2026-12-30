// Story Time shared data + pretend AI. Loaded by v2.html via <script src="../data.js">.
window.DATA = (() => {
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // --- pretend accounts -------------------------------------------------
  const ACCOUNTS = {
    "demo@storytime.app": { name: "Demo Writer" },
  };

  // --- sample workspace ---------------------------------------------------
  function workspaceFor(accountIdx) {
    if (accountIdx === 3) {
      return [{ id: uid(), title: "My novel", characters: [], plotPoints: [], links: [], ideas: [], checks: [], branches: [] }];
    }
    return [
      {
        id: uid(), title: "The Salt Road", branches: [], links: [], checks: [], ideas: [],
        characters: [
          { id: uid(), name: "Maren", role: "smuggler", want: "enough money to leave", fear: "being known", voice: "terse, trades in questions", pressure: "goes quiet, then leaves", never: "sell a passenger to the harbor guard", traits: ["quick", "guarded", "funny"], arc: "learns that being known is worth the risk", relationships: [{ to: "the guard captain", note: "old debt" }] },
          { id: uid(), name: "Tomas", role: "her brother", want: "to do right", fear: "being the reason", voice: "long sentences, apologetic", pressure: "talks it through", never: "raise a hand", traits: ["steady", "guilt-prone"], arc: "", relationships: [] },
        ],
        plotPoints: [
          { id: "pp1", title: "The crossing", summary: "Maren takes a stranger across the salt flats at night.", draft: "The flats glittered like a spilled jar. Maren counted the stars twice — a habit Tomas said was fear wearing practical clothes." },
          { id: "pp2", title: "The stranger's offer", summary: "The stranger offers more than coin.", draft: "" },
        ],
      },
      {
        id: uid(), title: "Untitled story", branches: [], links: [], checks: [], ideas: [],
        characters: [], plotPoints: [],
      },
    ];
  }

  // --- pretend character check ---------------------------------------------
  function checkCharacter({ character, text }) {
    return new Promise(resolve => setTimeout(() => {
      const t = (text || "").toLowerCase();
      const reasons = [], consider = [];
      let score = 0;
      const never = (character.never || "").toLowerCase().trim();
      if (never && t.includes(never.split(" ")[0]) && never.length > 3) {
        reasons.push("This crosses a line they set for themselves: “would never " + character.never + "”.");
        score -= 2;
      }
      const fear = (character.fear || "").toLowerCase().trim();
      if (fear && (t.includes("brave") || t.includes("dare") || t.includes("face"))) consider.push("This plays straight into their fear (" + character.fear + "). Is that the scene you mean?");
      if (character.want && t.includes(character.want.toLowerCase().split(" ")[0])) { score += 1; reasons.push("This serves what they want: " + character.want); }
      if (t.includes("forgive") || t.includes("sacrifice") || t.includes("stay")) { score += 1; reasons.push("Softer than their usual pressure move (" + (character.pressure || "unknown under stress") + ")."); }
      if (!character.never && !character.fear && !character.want) consider.push("They have no want, fear, or lines on file yet — add a few traits first for a sharper answer.");
      const verdict = score <= -2 ? "out-of-character" : score <= 0 ? "unsure" : score === 1 ? "tension" : "in-character";
      resolve({ verdict, reasons, consider });
    }, 450));
  }

  return {
    get account() {
      try { return JSON.parse(localStorage.getItem("storytime:v2:account")) || null; } catch (e) { return null; }
    },
    accounts: ACCOUNTS,
    workspaceFor,
    checkCharacter,
  };
})();
