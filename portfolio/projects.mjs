export const projects = [
  {
    id: "guide",
    repo: "fintech-ai-native-pm-guide",
    name: "Fintech AI Native PM Guide",
    category: "AI evaluation",
    demo: "#lab/eval",
    question: "When should AI <em>step aside?</em>",
    story:
      "I built a field guide around real product decisions. Set the minimum score for AI to route card support messages. Can you avoid every routing error with only 90 minutes of human review?",
    title: "Count the work behind a perfect score.",
    change:
      "At a cutoff of 80, the model sends four messages to the wrong team. At 99, reviewers have more work than they can finish. I put the two costs side by side. In this exercise, each manual check takes two minutes, so the team can handle 45 messages. Even a perfect result on this sample still needs a fresh test.",
    validation:
      "Give a team a fresh batch with more urgent requests. Can they spot when their cutoff stops working and explain what to change before rollout?",
    notes: "decisions.md",
    image: "guide.jpg",
    caption:
      "The guide pairs fintech lessons with interactive labs and cases. Try the routing test on 100 simulated messages.",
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
    id: "settle",
    repo: "settle",
    name: "Settle",
    category: "Adaptive MIDI",
    demo: "?tour=1",
    question: "Same fingers. <em>Different key.</em>",
    story:
      "I wanted to play synth over a DJ set without hunting for the right notes. Play the phrase, switch to Paper Moon and try it again. The same four pads follow the music.",
    title: "Wait for the mix to settle.",
    change:
      "Two songs can overlap during a transition. Switching on the first guess could move the notes under my hands. Settle waits for three matching readings, then remaps new notes. A held note keeps its original pitch until release. The tradeoff is a short wait before the new scale is ready.",
    validation:
      "Compare one reading with three on a set of transitions tagged by a DJ. Count wrong switches and measure the delay before the first playable note.",
    notes: "analysis.md",
    image: "night-shift.jpg",
    caption:
      "Settle analyzes two original loops in the browser. The full demo plays the transition in 11 seconds.",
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
