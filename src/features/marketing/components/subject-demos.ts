/**
 * Subject-specific demo copy for the landing selector and /subjects/[slug].
 *
 * Every example is written by Manan in its own words. Topic titles and summaries
 * come from the curriculum catalogue; no official syllabus text is copied.
 * This is server-only data so the full catalogue is never shipped to the client
 * bundle for the landing selector.
 */

import { getCourse } from "@/features/courses/services/curriculum/catalogue";

export type DemoSpeaker = "student" | "agent";

export type DemoTurn = {
  speaker: DemoSpeaker;
  text: string;
};

export type SubjectDemo = {
  slug: string;
  courseTitle: string;
  topicTitle: string;
  topicSlug: string;
  module: string;
  stuck: string;
  turns: DemoTurn[];
  nextStep: string;
  creditEstimate: number;
};

type DemoSeed = {
  topicSlug: string;
  stuck: string;
  turns: DemoTurn[];
  nextStep: string;
  creditEstimate: number;
};

const DEMO_SEEDS: Record<string, DemoSeed> = {
  biology: {
    topicSlug: "organisation-of-living-things",
    stuck:
      "I can label a villus in the diagram, but I freeze when a question asks me to explain why its shape matters.",
    turns: [
      {
        speaker: "student",
        text: "Can you just write the four-mark answer about exchange surfaces?",
      },
      {
        speaker: "agent",
        text: "I can, but let's use your own note first. Look at surface area to volume. What happens to that ratio as a cell gets larger?",
      },
      {
        speaker: "student",
        text: "It falls. So the centre of the cell can't get oxygen fast enough?",
      },
      {
        speaker: "agent",
        text: "Right. Now apply that to the villus: name two features and the function each one serves. Write four lines and I'll mark them against the rubric, quoting the part that earns each mark.",
      },
    ],
    nextStep:
      "Write the four-mark answer, then compare the agent's rubric notes with your teacher's feedback.",
    creditEstimate: 4,
  },
  "mathematics-advanced": {
    topicSlug: "differentiation",
    stuck:
      "I can differentiate, but I mix up maximum and minimum points when the question is an optimisation problem.",
    turns: [
      {
        speaker: "student",
        text: "What's the rule for telling a maximum from a minimum?",
      },
      {
        speaker: "agent",
        text: "Before I give you a rule, look at your working for f(x) = x³ − 3x. At the stationary points, what is the sign of the gradient just to the left and just to the right?",
      },
      {
        speaker: "student",
        text: "Left of x = −1 it's positive, right of it negative. So it goes up then down?",
      },
      {
        speaker: "agent",
        text: "That's a local maximum. Use the same sign check on the other point, then try the next optimisation question in Practice. I'll mark your setup before you finish the algebra.",
      },
    ],
    nextStep:
      "Try the next optimisation question and ask for a check on the sign test.",
    creditEstimate: 3,
  },
  "software-engineering": {
    topicSlug: "secure-software",
    stuck:
      "My function passes the sample case but a test fails on an empty list and I can't see why.",
    turns: [
      {
        speaker: "student",
        text: "Here is my loop. Why does it blow up when items is empty?",
      },
      {
        speaker: "agent",
        text: "Read the loop condition aloud. What does i <= items.length allow on the last pass, and what is items[i] when the list has no items?",
      },
      {
        speaker: "student",
        text: "It allows i to equal length, so items[length] is undefined. It should be i < items.length.",
      },
      {
        speaker: "agent",
        text: "Yes. Now look at the function boundary: which input check would make that failure obvious before the loop runs? Add it, then I'll generate three edge-case tests and mark your fix.",
      },
    ],
    nextStep: "Add the boundary check, then run the generated edge-case tests.",
    creditEstimate: 4,
  },
  "enterprise-computing": {
    topicSlug: "data-and-information",
    stuck:
      "I can write a SELECT query, but I don't understand why the customer's address repeats in every order row.",
    turns: [
      {
        speaker: "student",
        text: "Why is the address in the orders table wrong?",
      },
      {
        speaker: "agent",
        text: "Ask which table owns the fact. If a customer moves, how many order rows would you have to update in your current design?",
      },
      {
        speaker: "student",
        text: "Every order row. That means the address belongs with the customer, and orders should reference the customer ID.",
      },
      {
        speaker: "agent",
        text: "Exactly. Sketch the two tables with the foreign key, then write the join that lists each order with the customer's current suburb. I'll check the relationship before you normalise the rest.",
      },
    ],
    nextStep:
      "Draft the two tables and test the join against a sample query.",
    creditEstimate: 4,
  },
  chemistry: {
    topicSlug: "quantitative-chemistry",
    stuck:
      "I keep flipping the mole ratio in titration calculations, even when the equation is in front of me.",
    turns: [
      {
        speaker: "student",
        text: "Can you give me a shortcut for titration calculations?",
      },
      {
        speaker: "agent",
        text: "A shortcut won't fix the ratio. Write the balanced equation for the neutralisation you did in class. How many moles of hydroxide does one mole of your acid react with?",
      },
      {
        speaker: "student",
        text: "Two, so I multiply the acid moles by two... wait, the other way round for finding the base?",
      },
      {
        speaker: "agent",
        text: "Start from the equation: write moles of acid under the acid and moles of base under the base, then use the coefficients as the bridge. I'll generate three contrasting titration questions and mark your working step by step.",
      },
    ],
    nextStep:
      "Work through three titration questions and ask for a step-by-step mark.",
    creditEstimate: 4,
  },
  "modern-history": {
    topicSlug: "power-and-authority-1919-1946",
    stuck:
      "I know the events, but my essay paragraphs turn into a list instead of an argument about power.",
    turns: [
      {
        speaker: "student",
        text: "Can you rewrite my paragraph so it sounds like an essay?",
      },
      {
        speaker: "agent",
        text: "I won't rewrite it for you. Look at your topic sentence: what claim about power are you making? Say it in one sentence without naming a date.",
      },
      {
        speaker: "student",
        text: "That the government used fear to keep control, not just laws.",
      },
      {
        speaker: "agent",
        text: "That is a claim you can argue. Now choose one source from your notes that supports it and one that complicates it. I'll mark the paragraph on claim, evidence and explanation, and show where the list starts.",
      },
    ],
    nextStep:
      "Rewrite the paragraph around the claim, then ask for a rubric mark.",
    creditEstimate: 5,
  },
  "english-advanced": {
    topicSlug: "textual-conversations",
    stuck:
      "I can spot techniques, but my textual conversations essay reads like two separate analyses.",
    turns: [
      {
        speaker: "student",
        text: "Can you give me a thesis about the two texts?",
      },
      {
        speaker: "agent",
        text: "Your notes already compare one scene from each text. What does the later text keep from the earlier one, and what does it refuse?",
      },
      {
        speaker: "student",
        text: "It keeps the idea of ambition but turns the outsider into someone who chooses isolation.",
      },
      {
        speaker: "agent",
        text: "Make that your comparison: what is kept, what is changed and why it matters. Draft the topic sentence, then I'll mark it for the comparison rather than technique spotting.",
      },
    ],
    nextStep:
      "Draft the topic sentence and one comparative paragraph, then mark against the rubric.",
    creditEstimate: 5,
  },
};

export const LANDING_DEMO_SLUGS = [
  "biology",
  "mathematics-advanced",
  "software-engineering",
  "enterprise-computing",
  "chemistry",
  "modern-history",
] as const;

export function getSubjectDemo(slug: string): SubjectDemo | null {
  const course = getCourse(slug);
  if (!course) return null;

  const seed = DEMO_SEEDS[slug];
  if (seed) {
    const topic =
      course.topics.find((item) => item.slug === seed.topicSlug) ??
      course.topics[0];
    if (topic) {
      return {
        slug: course.slug,
        courseTitle: course.title,
        topicTitle: topic.title,
        topicSlug: topic.slug,
        module: topic.module,
        stuck: seed.stuck,
        turns: seed.turns,
        nextStep: seed.nextStep,
        creditEstimate: seed.creditEstimate,
      };
    }
  }

  const topic = course.topics[0];
  if (!topic) return null;
  const point = topic.points[0]?.text;

  return {
    slug: course.slug,
    courseTitle: course.title,
    topicTitle: topic.title,
    topicSlug: topic.slug,
    module: topic.module,
    stuck: `I can read the notes on ${topic.title}, but I freeze when a question asks me to apply it to a new example.`,
    turns: [
      {
        speaker: "student",
        text: `Can you just give me the answer for ${topic.title}?`,
      },
      {
        speaker: "agent",
        text: `Let's use your own notes first. For ${topic.title}, your summary says: ${topic.summary} What would you try first?`,
      },
      {
        speaker: "student",
        text: point
          ? `Maybe start with this point: ${point}`
          : "Maybe start with the worked example from class?",
      },
      {
        speaker: "agent",
        text: `Good start. Write your first step in your own words and I'll check it against the topic, then generate two practice questions that test the same idea from a different angle.`,
      },
    ],
    nextStep:
      "Write one short answer in your own words, then ask for a rubric mark and two follow-up questions.",
    creditEstimate: 4,
  };
}

export function getLandingDemos(): SubjectDemo[] {
  return LANDING_DEMO_SLUGS.map((slug) => getSubjectDemo(slug)).filter(
    (demo): demo is SubjectDemo => demo !== null,
  );
}
