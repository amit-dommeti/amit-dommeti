export function architectureUrl(project) {
  const file = project.repo === "relationship-copilot"
    ? "architecture-diagrams.md"
    : "architecture.md";
  return "https://github.com/amit-dommeti/" + project.repo + "/blob/main/docs/" + file;
}

export const projects = [
  {
    id: "settle",
    repo: "settle",
    name: "Settle",
    category: "Adaptive MIDI",
    demo: "?tour=1",
    question: "Same hands. <em>New key.</em>",
    story:
      "I wanted to play synth in Ableton over my Rekordbox sets without hunting for notes. Settle checks the key with a local AI model, then maps my pads to the new scale.",
    title: "When should the pads stay put?",
    change:
      "I mixed two minor-key loops and my detector heard a third key, D major. I trained a second detector on 12,288 synthetic pitch patterns. Now both must agree three times before the pads change. On 3,072 held-out patterns, requiring agreement blocked 55 wrong calls and 54 correct ones. I’m willing to wait a few beats to avoid a wrong note.",
    validation:
      "Ask DJs to mark the beat when they’d start playing over each incoming track. How often do the pads switch too soon, and how many beats do DJs lose waiting?",
    notes: "model.md",
    image: "night-shift.jpg",
    caption:
      "In the full demo, try A, D, G and K on both tracks. The A pad moves from F♯ to D. A note you’re holding keeps its pitch until you release it.",
  },
  {
    id: "guide",
    repo: "fintech-ai-native-pm-guide",
    name: "Fintech AI Native PM Guide",
    category: "AI evaluation",
    demo: "#lab/eval",
    question: "When should AI <em>step aside?</em>",
    story:
      "AI picks a support team for each message. Raise the minimum score and people check more messages first. Can you get all 100 to the right team with 90 minutes of staff time?",
    title: "Start with one customer. Then try 100.",
    change:
      "My first version opened with a chart. I changed it to one customer reporting a withdrawal they never made. Readers choose which team can help. The lab then follows that same message as they adjust the score. At 92 a person checks it, and the team still finishes within 90 minutes.",
    validation:
      "Give a team a fresh batch with more urgent requests. Can they spot when their cutoff stops working and explain what to change before rollout?",
    notes: "decisions.md",
    image: "guide.jpg",
    caption:
      "Start with a customer message and five product decisions. Then choose from 17 essential lessons and 19 optional deep dives.",
  },
  {
    id: "roomedit",
    repo: "roomedit",
    name: "Roomedit",
    category: "Interior design",
    demo: "",
    question: "Keep the chair <em>or the lamp?</em>",
    story:
      "You have $300 for a reading nook. The velvet chair and brass lamp cost $362.77 together. Can you keep your favorite and come in under budget with one swap?",
    title: "Keep the picture and the price together.",
    change:
      "It’s easy to fall for a room and then spend hours hunting for a chair that looks close enough. I gave each piece one product ID. It connects the illustration to the retail listing and price, so a swap updates all three. The tradeoff is a smaller catalog. The artwork is approximate, and prices can change.",
    validation:
      "Ask someone to pick a chair, then cut the budget by 20%. Can they keep their favorite piece, find a cheaper pairing and verify the price at the store?",
    notes: "decisions.md",
    image: "roomedit.jpg",
    caption:
      "Try four styles on a sample room or your own photo. Enter the usable floor space to see which purchases fit the suggested layout.",
  },
  {
    id: "motorlist",
    repo: "motorlist",
    name: "Motorlist",
    category: "Car shopping",
    demo: "?fees=1000#DEMO-001",
    question: "Is this RAV4 still <em>a steal?</em>",
    story:
      "I kept seeing the same car at different prices. Motorlist counts it once. Add $1,000 in fees to this sample quote to see how much to negotiate.",
    title: "Give each car one vote.",
    change:
      "A single car advertised by three sites can skew a comparison. I grouped offers by vehicle ID and left the car being priced out of its own benchmark. For this example, five other RAV4s set a $44,000 median. The top rating requires at least 8% and $3,000 off, plus a price below sticker.",
    validation:
      "Show buyers two conflicting quotes for one car. Can they spot the duplicate and name a counteroffer they’d feel comfortable making?",
    notes: "decisions.md",
    image: "shortlist.jpg",
    caption:
      "Motorlist compares fictional listings and shows the evidence behind each price.",
  },
  {
    id: "copilot",
    repo: "relationship-copilot",
    name: "Relationship Copilot",
    category: "Personal CRM",
    demo: "?tour=1",
    question: "Would you send <em>this message?</em>",
    story:
      "I built a weekly shortlist to keep in touch with former teammates. This draft is for Maya. Fix the greeting and pick a day to see the checks clear.",
    title: "Leave the last step to the writer.",
    change:
      "A private note helps me remember what to say. It can also end up in the message by mistake. I added a check for eight consecutive words copied from saved notes, alongside a name check and a placeholder warning. Common phrases can trigger a warning, so the writer decides what to keep.",
    validation:
      "Give writers a mix of clean drafts and planted mistakes. How many real errors do they catch, and how often do the warnings get in the way?",
    notes: "CASE_STUDY.md",
    image: "demo.jpg",
    caption:
      "The weekly shortlist explains who came up and why. The demo uses fictional contacts.",
  },
  {
    id: "planner",
    repo: "idea-to-app-agent",
    name: "Idea-to-App Agent",
    category: "Product planning",
    demo: "?tour=1",
    question: "What would you cut <em>to ship in a week?</em>",
    story:
      "A photographer needs a faster way to quote a shoot. Adding deposits pushes a seven-day pilot to day nine. Pick a feature to defer and see what you can still learn.",
    title: "Protect the reason for the pilot.",
    change:
      "An early version could save two days by cutting the calculator from a quoting app. I changed the planner to preserve the top two priorities and show two alternatives when possible. Each option makes a different experiment possible, even if both get you to the same date.",
    validation:
      "Give five photographers a past job to quote. Can at least three get a sendable price in under five minutes without correcting the math?",
    notes: "SHOWCASE.md",
    image: "scope-cuts.jpg",
    caption:
      "The public demo uses a hand-written brief. The local app also supports AI-generated plans.",
  },
];
