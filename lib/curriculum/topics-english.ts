import type { CatalogueTopic } from "./types";

/**
 * English course topic trees, in syllabus order and in Manan's own words.
 * Four courses share two documents: Extension 1 and 2 read the same syllabus
 * but Extension 2 adds the major work.
 */

const T = (
  slug: string,
  title: string,
  summary: string,
  module: string,
  points: Array<[string, string]>,
): CatalogueTopic => ({
  slug,
  title,
  summary,
  module,
  points: points.map(([code, text]) => ({ code, text })),
});

export const englishTopics: Record<string, CatalogueTopic[]> = {
  "english-standard": [
    T(
      "reading-to-write",
      "Reading to write",
      "Read like a writer: notice how a text is built, then try the same moves in your own writing.",
      "Year 11 — Reading to write",
      [
        ["ES-R1", "Annotate a short text for structure, voice and point of view."],
        ["ES-R2", "Write an imitation that changes the subject but keeps the technique."],
        ["ES-R3", "Reflect on the choices you made and what they achieved."],
      ],
    ),
    T(
      "narratives-that-shape-our-world",
      "Narratives that shape our world",
      "Study how stories carry values, and how a composer can reinforce or question them.",
      "Year 11 — Narratives that shape our world",
      [
        ["ES-N1", "Identify the values a narrative assumes or defends."],
        ["ES-N2", "Compare two texts that tell a similar story for different purposes."],
        ["ES-N3", "Explain how form and voice shape the reader's judgement."],
      ],
    ),
    T(
      "texts-and-human-experiences",
      "Texts and human experiences",
      "Ask what a text says about being human, and how the choices of form make that meaning.",
      "Common module",
      [
        ["ES-H1", "Describe the individual and collective experiences a text explores."],
        ["ES-H2", "Link a technique to an emotional or social effect, with evidence."],
        ["ES-H3", "Write an extended response with a clear thesis and sequenced evidence."],
        ["ES-H4", "Use a related text to extend the argument, not repeat it."],
      ],
    ),
    T(
      "language-identity-and-culture",
      "Language, identity and culture",
      "Study how language positions people, and how texts can resist or reproduce a stereotype.",
      "Module A",
      [
        ["ES-A1", "Analyse the language choices that build a cultural identity."],
        ["ES-A2", "Explain how a text invites the reader to align with or question a view."],
        ["ES-A3", "Compose a response that evaluates the representation, not just describes it."],
      ],
    ),
    T(
      "close-study-of-literature",
      "Close study of literature",
      "Read one substantial text closely and build an argument about how it works as a whole.",
      "Module B",
      [
        ["ES-B1", "Trace a motif across the text and explain its development."],
        ["ES-B2", "Explain how structure shapes meaning, not only content."],
        ["ES-B3", "Support an interpretation with closely analysed quotations."],
      ],
    ),
    T(
      "craft-of-writing",
      "The craft of writing",
      "Draft, revise and polish short writing under exam conditions, for a named audience and purpose.",
      "Module C",
      [
        ["ES-C1", "Plan a piece in two minutes with a clear purpose and audience."],
        ["ES-C2", "Use one deliberate stylistic choice and explain it in a reflection."],
        ["ES-C3", "Edit for concision, tense control and sentence variety."],
      ],
    ),
  ],

  "english-advanced": [
    T(
      "reading-to-write",
      "Reading to write",
      "Build a bank of moves from demanding texts, then test them in your own composition.",
      "Year 11 — Reading to write",
      [
        ["EA-R1", "Analyse how a complex text manages pace and information."],
        ["EA-R2", "Compose in the same mode with a different subject and register."],
        ["EA-R3", "Evaluate the effect of your imitation with precise evidence."],
      ],
    ),
    T(
      "narratives-that-shape-our-world",
      "Narratives that shape our world",
      "Study how narrative form carries ideology, and how a reader can be positioned by it.",
      "Year 11 — Narratives that shape our world",
      [
        ["EA-N1", "Explain how narrative structure can naturalise a value."],
        ["EA-N2", "Compare texts from different periods on one idea."],
        ["EA-N3", "Argue for a reading using form, context and quotation."],
      ],
    ),
    T(
      "texts-and-human-experiences",
      "Texts and human experiences",
      "Interrogate what a text reveals about human motives, contradictions and collective life.",
      "Common module",
      [
        ["EA-H1", "Analyse paradox and inconsistency in a representation of experience."],
        ["EA-H2", "Connect a textual choice to a social or historical context."],
        ["EA-H3", "Sustain a complex thesis across an extended response."],
        ["EA-H4", "Integrate a related text into the argument with discrimination."],
      ],
    ),
    T(
      "textual-conversations",
      "Textual conversations",
      "Put two texts in dialogue and show what the later text keeps, changes and refuses.",
      "Module A",
      [
        ["EA-A1", "Map the parallels in plot, character and concern across two texts."],
        ["EA-A2", "Explain what a changed context does to the older text's values."],
        ["EA-A3", "Evaluate the later text's critique, not just its similarity."],
      ],
    ),
    T(
      "critical-study-of-literature",
      "Critical study of literature",
      "Construct and defend an interpretation of a whole text against other possible readings.",
      "Module B",
      [
        ["EA-B1", "Form a defensible reading of the text's central concern."],
        ["EA-B2", "Use structure and language as evidence for that reading."],
        ["EA-B3", "Acknowledge and answer a counter-reading."],
      ],
    ),
    T(
      "craft-of-writing",
      "The craft of writing",
      "Compose with control across modes, then justify your choices in a reflective statement.",
      "Module C",
      [
        ["EA-C1", "Adapt a model text's technique to a new purpose."],
        ["EA-C2", "Control register and sentence rhythm for effect."],
        ["EA-C3", "Explain technique and intention in a concise reflection."],
      ],
    ),
  ],

  "english-extension-1": [
    T(
      "texts-culture-and-value",
      "Texts, culture and value",
      "Ask how texts produce, transmit or challenge the values of a culture.",
      "Year 11 — Texts, culture and value",
      [
        ["EX1-T1", "Explain how a text encodes a cultural value."],
        ["EX1-T2", "Trace a value across texts from different contexts."],
        ["EX1-T3", "Evaluate the text's role in shaping a reader's worldview."],
      ],
    ),
    T(
      "research-and-inquiry",
      "Research and inquiry",
      "Pursue an independent question, select credible sources and present a reasoned finding.",
      "Year 11 — Research and inquiry",
      [
        ["EX1-R1", "Frame a research question narrow enough to answer."],
        ["EX1-R2", "Evaluate two sources for bias and usefulness."],
        ["EX1-R3", "Present a finding with evidence and a clear method."],
      ],
    ),
    T(
      "literary-worlds",
      "Literary worlds",
      "Study how a text builds a world with its own rules, and what that world makes possible.",
      "Common module — Literary worlds",
      [
        ["EX1-L1", "Describe the rules and limits of a constructed world."],
        ["EX1-L2", "Explain how form and language produce that world."],
        ["EX1-L3", "Argue for the world's significance to the reader."],
        ["EX1-L4", "Compose a critical response with sustained close analysis."],
      ],
    ),
    T(
      "elective-worlds-in-collision",
      "Elective: worlds in collision",
      "Study texts where worlds meet, clash or collapse, and what the collision reveals.",
      "Elective",
      [
        ["EX1-E1", "Identify the competing worlds in a text and their values."],
        ["EX1-E2", "Explain how the collision changes a character or a reader."],
        ["EX1-E3", "Compare two texts' treatment of the same collision."],
      ],
    ),
    T(
      "elective-mindscapes",
      "Elective: mindscapes",
      "Study interior worlds: memory, dream and perception as literary territory.",
      "Elective",
      [
        ["EX1-M1", "Analyse how a text represents interior experience."],
        ["EX1-M2", "Explain the relationship between inner and outer worlds."],
        ["EX1-M3", "Use form as evidence for the reading."],
      ],
    ),
    T(
      "critical-reading-and-response",
      "Critical reading and response",
      "Turn close reading into a controlled argument about a text's world.",
      "Critical study",
      [
        ["EX1-C1", "Plan an essay with a clear line of argument."],
        ["EX1-C2", "Select evidence that advances rather than illustrates."],
        ["EX1-C3", "Write an introduction that states a position."],
      ],
    ),
  ],

  "english-extension-2": [
    T(
      "the-major-work",
      "The major work",
      "Plan and produce an extended composition of your own, with a clear purpose and audience.",
      "Major work",
      [
        ["EX2-M1", "Define the concept, form and audience of the work."],
        ["EX2-M2", "Plan a structure that can carry the concept."],
        ["EX2-M3", "Produce a substantial draft to a deadline."],
        ["EX2-M4", "Keep a record of decisions and changes."],
      ],
    ),
    T(
      "research-and-investigation",
      "Research and investigation",
      "Investigate the field your work enters, and use what you find without copying it.",
      "Research",
      [
        ["EX2-R1", "Identify the tradition or genre the work responds to."],
        ["EX2-R2", "Evaluate sources for relevance, authority and bias."],
        ["EX2-R3", "Cite influences honestly and keep the work your own."],
      ],
    ),
    T(
      "composing-and-drafting",
      "Composing and drafting",
      "Build the work through deliberate drafts, testing form against intention.",
      "Composing",
      [
        ["EX2-C1", "Draft a section that tests the chosen voice."],
        ["EX2-C2", "Revise for structure before polishing sentences."],
        ["EX2-C3", "Get and use targeted feedback from a reader."],
      ],
    ),
    T(
      "critical-reflection",
      "Critical reflection",
      "Explain the work's concept, process and influences in a formal reflection.",
      "Reflection",
      [
        ["EX2-F1", "State the concept and the choices that serve it."],
        ["EX2-F2", "Analyse your own draft as a reader would."],
        ["EX2-F3", "Connect the work to its influences without overclaiming."],
      ],
    ),
    T(
      "editing-and-polishing",
      "Editing and polishing",
      "Edit at the level of structure, paragraph and sentence until the work reads as intended.",
      "Editing",
      [
        ["EX2-E1", "Cut material that does not serve the concept."],
        ["EX2-E2", "Proofread for grammar, punctuation and consistency."],
        ["EX2-E3", "Check the work against the assessment criteria."],
      ],
    ),
    T(
      "presenting-the-work",
      "Presenting the work",
      "Prepare the final submission and a short statement about the work's intent.",
      "Presentation",
      [
        ["EX2-P1", "Format the work to the required presentation standard."],
        ["EX2-P2", "Write a concise statement of intent."],
        ["EX2-P3", "Submit on time with all required components."],
      ],
    ),
  ],
};
