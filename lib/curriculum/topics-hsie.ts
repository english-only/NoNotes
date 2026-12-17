import type { CatalogueTopic } from "./types";

/** HSIE topic trees: history, legal studies, economics and business. */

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

export const hsieTopics: Record<string, CatalogueTopic[]> = {
  "modern-history": [
    T(
      "investigating-modern-history",
      "Investigating modern history",
      "Learn how historians build an account from sources, and how to test one.",
      "Year 11 — Investigating modern history",
      [
        ["MH-1A", "Distinguish primary and secondary sources."],
        ["MH-1B", "Evaluate a source for reliability and usefulness."],
        ["MH-1C", "Explain how context shapes a historian's interpretation."],
      ],
    ),
    T(
      "the-shaping-of-the-modern-world",
      "The shaping of the modern world",
      "Study a period of rapid change and the forces that produced it.",
      "Year 11 — The shaping of the modern world",
      [
        ["MH-2A", "Explain a turning point with evidence."],
        ["MH-2B", "Analyse the interaction of ideas, economics and power."],
        ["MH-2C", "Assess the contribution of an individual to change."],
      ],
    ),
    T(
      "the-modern-world",
      "The modern world",
      "Investigate a theme across states, movements and technology.",
      "Year 11 — The modern world",
      [
        ["MH-3A", "Compare two states' responses to a shared pressure."],
        ["MH-3B", "Explain how a movement used media or propaganda."],
        ["MH-3C", "Argue for the most significant cause of an event."],
      ],
    ),
    T(
      "power-and-authority-1919-1946",
      "Power and authority in the modern world, 1919–1946",
      "Study how states gained and held power in the crisis decades.",
      "Year 12 — Core",
      [
        ["MH-4A", "Explain how a regime built and kept control."],
        ["MH-4B", "Analyse the causes and consequences of a dictatorship."],
        ["MH-4C", "Use sources to evaluate a claim about political power."],
        ["MH-4D", "Assess the role of fear, consent and coercion."],
      ],
    ),
    T(
      "national-studies",
      "National studies",
      "Study one nation through a period of change and assess the change.",
      "Year 12 — National study",
      [
        ["MH-5A", "Explain the political, social and economic change in the nation."],
        ["MH-5B", "Assess the significance of a leader or movement."],
        ["MH-5C", "Evaluate different interpretations of the change."],
      ],
    ),
    T(
      "peace-and-conflict",
      "Peace and conflict",
      "Study the causes, conduct and settlement of a conflict.",
      "Year 12 — Peace and conflict",
      [
        ["MH-6A", "Analyse the causes of a conflict."],
        ["MH-6B", "Assess the effect of a conflict on civilians."],
        ["MH-6C", "Evaluate the success of a peace settlement."],
        ["MH-6D", "Use a range of sources to support an account."],
      ],
    ),
    T(
      "change-in-the-modern-world",
      "Change in the modern world",
      "Study how a force changed the world, and how historians have judged it.",
      "Year 12 — Change in the modern world",
      [
        ["MH-7A", "Explain the significance of a change over time."],
        ["MH-7B", "Assess the role of technology or ideas in the change."],
        ["MH-7C", "Construct an argument from evidence and historiography."],
      ],
    ),
  ],

  "history-extension": [
    T(
      "constructing-history",
      "Constructing history",
      "Study how history is made, argued about and revised.",
      "Core — Constructing history",
      [
        ["HE-1A", "Explain how a historian's method shapes a conclusion."],
        ["HE-1B", "Distinguish the events from the representations of them."],
        ["HE-1C", "Evaluate the role of theory in a historical reading."],
        ["HE-1D", "Write a response that shows awareness of historiography."],
      ],
    ),
    T(
      "historiography",
      "Historiography",
      "Compare schools of historical thought and their presuppositions.",
      "Core — Historiography",
      [
        ["HE-2A", "Summarise a historian's argument fairly."],
        ["HE-2B", "Compare two historians on the same event."],
        ["HE-2C", "Explain what changed in a later interpretation and why."],
      ],
    ),
    T(
      "sources-and-debate",
      "Sources and debate",
      "Work with contested evidence and argue a position without erasing the counter-case.",
      "Core — Debates",
      [
        ["HE-3A", "Evaluate a source's provenance and bias."],
        ["HE-3B", "Use one source against its own intended purpose."],
        ["HE-3C", "Represent a counter-argument before answering it."],
      ],
    ),
    T(
      "case-study",
      "Case study",
      "Study a historical controversy in depth and take a defended position.",
      "Case study",
      [
        ["HE-4A", "Define the question the case study must answer."],
        ["HE-4B", "Select the most telling evidence."],
        ["HE-4C", "Test an interpretation against the evidence."],
        ["HE-4D", "Present a judgement with its uncertainties."],
      ],
    ),
    T(
      "the-history-project",
      "The history project",
      "Design and produce an independent investigation with a clear question.",
      "Major work",
      [
        ["HE-5A", "Frame a question that can be answered with history."],
        ["HE-5B", "Plan the research and the argument."],
        ["HE-5C", "Produce a sustained written analysis."],
        ["HE-5D", "Acknowledge what the evidence does not settle."],
      ],
    ),
    T(
      "reflecting-on-practice",
      "Reflecting on practice",
      "Explain your process: the decisions, dead ends and revisions behind the work.",
      "Reflection",
      [
        ["HE-6A", "Describe the method you actually used."],
        ["HE-6B", "Explain a decision that changed the argument."],
        ["HE-6C", "State what you would do differently."],
      ],
    ),
  ],

  "legal-studies": [
    T(
      "the-legal-system",
      "The legal system",
      "Study the sources, institutions and principles of law in Australia.",
      "Core — The legal system",
      [
        ["LS-1A", "Explain the hierarchy of courts and the sources of law."],
        ["LS-1B", "Describe how a precedent or statute is made and changed."],
        ["LS-1C", "Evaluate a method of dispute resolution."],
        ["LS-1D", "Distinguish civil and criminal matters."],
      ],
    ),
    T(
      "the-individual-and-the-law",
      "The individual and the law",
      "Study rights, duties and the limits of legal protection for an individual.",
      "Core — The individual and the law",
      [
        ["LS-2A", "Explain a right and the law that protects it."],
        ["LS-2B", "Analyse a conflict between rights."],
        ["LS-2C", "Evaluate whether the law is accessible to an individual."],
      ],
    ),
    T(
      "law-in-practice",
      "Law in practice",
      "Follow a legal process and evaluate how well it achieves its purpose.",
      "Core — Law in practice",
      [
        ["LS-3A", "Describe the stages of a civil or criminal process."],
        ["LS-3B", "Explain a reform and its effect."],
        ["LS-3C", "Evaluate the role of discretion in the outcome."],
      ],
    ),
    T(
      "crime",
      "Crime",
      "Study the nature, causes and responses to criminal behaviour.",
      "Year 12 — Crime",
      [
        ["LS-4A", "Explain a category of crime and its elements."],
        ["LS-4B", "Analyse the sentencing process and its aims."],
        ["LS-4C", "Evaluate a law reform or prevention strategy."],
        ["LS-4D", "Use a case to illustrate the law in action."],
      ],
    ),
    T(
      "human-rights",
      "Human rights",
      "Study the development and protection of human rights and a contemporary challenge.",
      "Year 12 — Human rights",
      [
        ["LS-5A", "Explain the international and domestic protection of a right."],
        ["LS-5B", "Analyse a contemporary human rights issue."],
        ["LS-5C", "Evaluate the role of law reform in protecting rights."],
      ],
    ),
    T(
      "options-consumers-and-family",
      "Option study: consumers and family",
      "Study the rights and obligations in consumer and family relationships.",
      "Year 12 — Options",
      [
        ["LS-6A", "Explain the legal protections for a consumer."],
        ["LS-6B", "Analyse the resolution of a family law dispute."],
        ["LS-6C", "Evaluate a reform in the option area."],
      ],
    ),
    T(
      "world-order",
      "World order",
      "Study how international law and institutions respond to global conflict.",
      "Year 12 — Options",
      [
        ["LS-7A", "Explain the role of an international institution."],
        ["LS-7B", "Analyse a response to a breach of world order."],
        ["LS-7C", "Evaluate the effectiveness of international law."],
      ],
    ),
  ],

  economics: [
    T(
      "introduction-to-economics",
      "Introduction to economics",
      "Use scarcity, opportunity cost and the circular flow to explain choices.",
      "Year 11 — Introduction",
      [
        ["ECO-1A", "Explain scarcity and opportunity cost with an example."],
        ["ECO-1B", "Trace a change through the circular flow of income."],
        ["ECO-1C", "Distinguish microeconomic and macroeconomic questions."],
      ],
    ),
    T(
      "consumers-and-business",
      "Consumers and business",
      "Study how households and firms make decisions under constraints.",
      "Year 11 — Consumers and business",
      [
        ["ECO-2A", "Explain how a consumer chooses between two goods."],
        ["ECO-2B", "Analyse how a firm increases productivity."],
        ["ECO-2C", "Evaluate a social responsibility claim."],
      ],
    ),
    T(
      "markets",
      "Markets",
      "Model supply, demand and elasticity, and explain equilibrium change.",
      "Year 11 — Markets",
      [
        ["ECO-3A", "Shift a supply or demand curve and explain the new equilibrium."],
        ["ECO-3B", "Interpret price elasticity of demand."],
        ["ECO-3C", "Analyse a price floor, subsidy or tax."],
        ["ECO-3D", "Evaluate a market failure and a policy response."],
      ],
    ),
    T(
      "labour-markets",
      "Labour markets",
      "Explain wages, employment and the forces that shape work.",
      "Year 11 — Labour markets",
      [
        ["ECO-4A", "Explain how demand and supply set a wage."],
        ["ECO-4B", "Analyse a change in the labour market."],
        ["ECO-4C", "Evaluate a labour market policy."],
      ],
    ),
    T(
      "financial-markets",
      "Financial markets",
      "Study interest rates, the financial system and financial regulation.",
      "Year 11 — Financial markets",
      [
        ["ECO-5A", "Explain the role of the RBA in interest rates."],
        ["ECO-5B", "Analyse a change in a financial market."],
        ["ECO-5C", "Evaluate a financial regulation."],
      ],
    ),
    T(
      "the-global-economy",
      "The global economy",
      "Study trade, exchange rates, foreign investment and globalisation.",
      "Year 12 — Global economy",
      [
        ["ECO-6A", "Explain a benefit and a cost of international trade."],
        ["ECO-6B", "Analyse a change in the exchange rate."],
        ["ECO-6C", "Evaluate a trade policy."],
        ["ECO-6D", "Assess the effect of globalisation on an economy."],
      ],
    ),
    T(
      "economic-issues",
      "Economic issues",
      "Analyse growth, unemployment, inflation, income distribution and the environment.",
      "Year 12 — Economic issues",
      [
        ["ECO-7A", "Explain the causes of inflation."],
        ["ECO-7B", "Analyse the costs of unemployment."],
        ["ECO-7C", "Evaluate a policy response to an economic issue."],
      ],
    ),
    T(
      "economic-policies-and-management",
      "Economic policies and management",
      "Study fiscal, monetary, microeconomic and supply-side policy.",
      "Year 12 — Policy",
      [
        ["ECO-8A", "Explain how fiscal policy affects the economy."],
        ["ECO-8B", "Analyse the transmission of a monetary decision."],
        ["ECO-8C", "Evaluate a policy mix for a stated objective."],
      ],
    ),
  ],

  "business-studies": [
    T(
      "nature-of-business",
      "Nature of business",
      "Study what a business does, how it is structured and what shapes it.",
      "Year 11 — Nature of business",
      [
        ["BUS-1A", "Compare forms of business ownership."],
        ["BUS-1B", "Explain the roles of the functions in a business."],
        ["BUS-1C", "Analyse an external influence on a business."],
      ],
    ),
    T(
      "business-management",
      "Business management",
      "Study how management structure, leadership and culture affect performance.",
      "Year 11 — Business management",
      [
        ["BUS-2A", "Compare two organisational structures."],
        ["BUS-2B", "Explain a leadership style in a given case."],
        ["BUS-2C", "Analyse the effect of culture on a team."],
      ],
    ),
    T(
      "business-planning",
      "Business planning",
      "Build the case for a business idea and plan its first year.",
      "Year 11 — Business planning",
      [
        ["BUS-3A", "Assess a business opportunity with evidence."],
        ["BUS-3B", "Prepare a simple financial forecast."],
        ["BUS-3C", "Identify and mitigate a risk."],
      ],
    ),
    T(
      "operations",
      "Operations",
      "Study how a business produces goods or services efficiently and safely.",
      "Year 12 — Operations",
      [
        ["BUS-4A", "Explain a cost, quality or inventory strategy."],
        ["BUS-4B", "Analyse a supply chain decision."],
        ["BUS-4C", "Evaluate an operations improvement."],
        ["BUS-4D", "Assess a compliance or safety obligation."],
      ],
    ),
    T(
      "marketing",
      "Marketing",
      "Study how a business segments a market and builds a position.",
      "Year 12 — Marketing",
      [
        ["BUS-5A", "Segment a market and justify the choice."],
        ["BUS-5B", "Apply the marketing mix to a product."],
        ["BUS-5C", "Evaluate a marketing strategy."],
      ],
    ),
    T(
      "finance",
      "Finance",
      "Study sources of funds, budgets and financial statements.",
      "Year 12 — Finance",
      [
        ["BUS-6A", "Compare sources of internal and external finance."],
        ["BUS-6B", "Interpret a simple profit and cash-flow statement."],
        ["BUS-6C", "Evaluate a financial decision."],
      ],
    ),
    T(
      "human-resources",
      "Human resources",
      "Study recruitment, development and the employment relationship.",
      "Year 12 — Human resources",
      [
        ["BUS-7A", "Explain the human resource cycle."],
        ["BUS-7B", "Analyse a recruitment or training decision."],
        ["BUS-7C", "Evaluate a response to an industrial dispute."],
      ],
    ),
  ],
};
