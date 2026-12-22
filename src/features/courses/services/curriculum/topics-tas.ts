import type { CatalogueTopic } from "./types";

/** Technology topic trees: engineering, computing, food and industrial technology. */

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

export const tasTopics: Record<string, CatalogueTopic[]> = {
  "engineering-studies": [
    T(
      "engineering-fundamentals",
      "Engineering fundamentals",
      "Use the language, units and drawings that engineers share.",
      "Module 1",
      [
        ["ENG-1A", "Convert and use SI units correctly."],
        ["ENG-1B", "Read an engineering drawing and its views."],
        ["ENG-1C", "Identify the forces on a simple structure."],
      ],
    ),
    T(
      "engineered-products",
      "Engineered products",
      "Analyse a product: what it does, what it is made of and how it is made.",
      "Module 2",
      [
        ["ENG-2A", "Deconstruct a product into components."],
        ["ENG-2B", "Explain a material choice from its properties."],
        ["ENG-2C", "Describe a manufacturing process for a component."],
      ],
    ),
    T(
      "braking-systems",
      "Braking systems",
      "Study how a vehicle or machine slows down, and how a brake is designed.",
      "Module 3",
      [
        ["ENG-3A", "Explain the principle of a friction brake."],
        ["ENG-3B", "Compare two braking systems."],
        ["ENG-3C", "Calculate a braking force or distance."],
        ["ENG-3D", "Identify a failure mode and its control."],
      ],
    ),
    T(
      "biomedical-devices",
      "Biomedical devices",
      "Study engineering inside the body, where safety and materials are critical.",
      "Module 4",
      [
        ["ENG-4A", "Explain a biomedical device and its function."],
        ["ENG-4B", "Evaluate a material for biocompatibility."],
        ["ENG-4C", "Describe a test that proves a device is safe."],
      ],
    ),
    T(
      "communication-and-engineering",
      "Communication and engineering",
      "Study how engineered systems transmit and process information.",
      "Module 5",
      [
        ["ENG-5A", "Explain a signal path in a system."],
        ["ENG-5B", "Compare a wired and a wireless link."],
        ["ENG-5C", "Analyse a fault from a system diagram."],
      ],
    ),
    T(
      "engineering-mechanics",
      "Engineering mechanics",
      "Apply equilibrium and mechanics to a real structure or machine.",
      "Module 6",
      [
        ["ENG-6A", "Resolve forces and find a resultant."],
        ["ENG-6B", "Analyse a truss or beam for equilibrium."],
        ["ENG-6C", "Find a stress, strain or factor of safety."],
        ["ENG-6D", "Check whether a design will fail."],
      ],
    ),
    T(
      "materials",
      "Materials",
      "Select a material from its structure, properties and cost.",
      "Module 7",
      [
        ["ENG-7A", "Relate a material's structure to a property."],
        ["ENG-7B", "Select a material for a stated service."],
        ["ENG-7C", "Explain a treatment or finish."],
      ],
    ),
    T(
      "manufacturing-and-design",
      "Manufacturing and design",
      "Turn a design into a product through the right process and a safe plan.",
      "Module 8",
      [
        ["ENG-8A", "Select a process for a component."],
        ["ENG-8B", "Explain a quality control measure."],
        ["ENG-8C", "Assess a design with a lifecycle criterion."],
      ],
    ),
  ],

  "graphics-and-multimedia-technology": [
    T(
      "design-communication",
      "Design communication",
      "Use drawing, notation and layout to make a design understood.",
      "Foundation",
      [
        ["GMT-1A", "Read and produce a technical drawing."],
        ["GMT-1B", "Apply a layout grid and visual hierarchy."],
        ["GMT-1C", "Annotate a design for a production handover."],
      ],
    ),
    T(
      "digital-media-foundations",
      "Digital media foundations",
      "Work with pixels, vectors, colour and file formats deliberately.",
      "Foundation",
      [
        ["GMT-2A", "Choose raster or vector for a task."],
        ["GMT-2B", "Prepare a file for print or screen."],
        ["GMT-2C", "Explain a colour model and its limits."],
      ],
    ),
    T(
      "interactive-and-web-design",
      "Interactive and web design",
      "Design screens that are legible, accessible and easy to use.",
      "Multimedia",
      [
        ["GMT-3A", "Plan a screen flow for a task."],
        ["GMT-3B", "Apply a contrast and focus check."],
        ["GMT-3C", "Test a prototype with a user."],
      ],
    ),
    T(
      "time-based-media",
      "Time-based media",
      "Plan and edit moving image or audio for a purpose.",
      "Multimedia",
      [
        ["GMT-4A", "Write a short shot list or storyboard."],
        ["GMT-4B", "Edit a sequence for pace and clarity."],
        ["GMT-4C", "Fix a technical problem in a deliverable."],
      ],
    ),
    T(
      "product-design-and-production",
      "Product design and production",
      "Move from brief to prototype to finished artefact.",
      "Design project",
      [
        ["GMT-5A", "Interpret a brief and define constraints."],
        ["GMT-5B", "Produce and test a prototype."],
        ["GMT-5C", "Document the design decisions."],
      ],
    ),
    T(
      "professional-practice",
      "Professional practice",
      "Work to a deadline, a budget and the law.",
      "Industry",
      [
        ["GMT-6A", "Estimate the time and cost of a project."],
        ["GMT-6B", "Apply copyright and licensing correctly."],
        ["GMT-6C", "Deliver the file in the required format."],
      ],
    ),
  ],

  "enterprise-computing": [
    T(
      "enterprise-computing-fundamentals",
      "Enterprise computing fundamentals",
      "Study how a whole organisation uses data, systems and people.",
      "Core",
      [
        ["EC-1A", "Describe an enterprise system and its users."],
        ["EC-1B", "Model a business process as a flow."],
        ["EC-1C", "Explain the role of a policy in an enterprise."],
      ],
    ),
    T(
      "data-and-information",
      "Data and information",
      "Store, model and query data to support a decision.",
      "Data",
      [
        ["EC-2A", "Model a simple relational database."],
        ["EC-2B", "Write a query to answer a question."],
        ["EC-2C", "Evaluate a dataset for quality."],
        ["EC-2D", "Explain the privacy duty around personal data."],
      ],
    ),
    T(
      "networks-and-infrastructure",
      "Networks and infrastructure",
      "Study how devices, services and users connect securely.",
      "Infrastructure",
      [
        ["EC-3A", "Describe a network topology."],
        ["EC-3B", "Explain a control that protects a network."],
        ["EC-3C", "Analyse a service failure and its cause."],
      ],
    ),
    T(
      "programming-fundamentals",
      "Programming fundamentals",
      "Automate a business task with clear, testable code.",
      "Development",
      [
        ["EC-4A", "Write a program with sequence, selection and iteration."],
        ["EC-4B", "Test a program against cases, including edges."],
        ["EC-4C", "Explain a data structure choice."],
      ],
    ),
    T(
      "data-science",
      "Data science",
      "Find a pattern in enterprise data and communicate it honestly.",
      "Data",
      [
        ["EC-5A", "Clean a dataset and record the change."],
        ["EC-5B", "Choose a visualisation for a question."],
        ["EC-5C", "State the limits of a finding."],
      ],
    ),
    T(
      "cyber-security",
      "Cyber security",
      "Study threats, controls and the response to an incident.",
      "Security",
      [
        ["EC-6A", "Identify a threat and the asset at risk."],
        ["EC-6B", "Select a control and explain the trade-off."],
        ["EC-6C", "Write an incident response step."],
      ],
    ),
    T(
      "digital-innovation",
      "Digital innovation",
      "Assess a new technology for an enterprise and plan its adoption.",
      "Enterprise project",
      [
        ["EC-7A", "Evaluate a technology against a business need."],
        ["EC-7B", "Plan a pilot with a success measure."],
        ["EC-7C", "Identify the change a team must make."],
      ],
    ),
  ],

  "software-engineering": [
    T(
      "fundamentals-of-software-engineering",
      "Fundamentals of software engineering",
      "Study the lifecycle and what makes software correct, usable and maintainable.",
      "Core",
      [
        ["SWE-1A", "Compare a waterfall and an iterative lifecycle."],
        ["SWE-1B", "Write a requirement that can be tested."],
        ["SWE-1C", "Explain a quality attribute with an example."],
      ],
    ),
    T(
      "programming-fundamentals",
      "Programming fundamentals",
      "Write, read and debug structured code.",
      "Development",
      [
        ["SWE-2A", "Trace a program's state through a loop."],
        ["SWE-2B", "Write a function with a clear contract."],
        ["SWE-2C", "Find and fix a defect from a test failure."],
      ],
    ),
    T(
      "object-oriented-design",
      "Object-oriented design",
      "Model a problem with objects and classes that hold together.",
      "Design",
      [
        ["SWE-3A", "Design a class with a single responsibility."],
        ["SWE-3B", "Use inheritance and composition appropriately."],
        ["SWE-3C", "Draw and explain a class diagram."],
      ],
    ),
    T(
      "data-structures-and-algorithms",
      "Data structures and algorithms",
      "Choose a structure and an algorithm for the job.",
      "Development",
      [
        ["SWE-4A", "Compare two data structures for a task."],
        ["SWE-4B", "Trace a sort or search algorithm."],
        ["SWE-4C", "Estimate the cost of an algorithm."],
      ],
    ),
    T(
      "software-automation",
      "Software automation",
      "Automate a process with software that others can run.",
      "Automation",
      [
        ["SWE-5A", "Specify the inputs and outputs of an automation."],
        ["SWE-5B", "Handle an error path as well as the happy path."],
        ["SWE-5C", "Test the automation end to end."],
      ],
    ),
    T(
      "secure-software",
      "Secure software",
      "Build software that resists misuse and protects its data.",
      "Security",
      [
        ["SWE-6A", "Validate input at the boundary."],
        ["SWE-6B", "Explain a common vulnerability and its fix."],
        ["SWE-6C", "Protect a secret outside the source code."],
      ],
    ),
    T(
      "the-software-project",
      "The software project",
      "Plan, build and evaluate a software solution for a real user.",
      "Project",
      [
        ["SWE-7A", "Define the user and the problem."],
        ["SWE-7B", "Plan the build in testable increments."],
        ["SWE-7C", "Evaluate the result against the requirements."],
        ["SWE-7D", "Document the system for another developer."],
      ],
    ),
  ],

  "food-technology": [
    T(
      "food-nutrients",
      "Food nutrients",
      "Study what food provides and how the body uses it.",
      "Module 1",
      [
        ["FT-1A", "Classify the macronutrients and their roles."],
        ["FT-1B", "Explain a micronutrient deficiency."],
        ["FT-1C", "Evaluate a diet against a guideline."],
      ],
    ),
    T(
      "food-properties",
      "Food properties",
      "Explain how cooking and processing change a food's structure and sensory quality.",
      "Module 2",
      [
        ["FT-2A", "Explain a functional property of a food."],
        ["FT-2B", "Relate a cooking method to a change in the food."],
        ["FT-2C", "Test a sensory property fairly."],
      ],
    ),
    T(
      "food-safety",
      "Food safety",
      "Control biological and chemical hazards from purchase to plate.",
      "Module 3",
      [
        ["FT-3A", "Identify a hazard and its control point."],
        ["FT-3B", "Explain safe storage conditions."],
        ["FT-3C", "Respond correctly to a food safety incident."],
      ],
    ),
    T(
      "food-availability-and-selection",
      "Food availability and selection",
      "Study why people eat what they eat and how supply shapes choice.",
      "Module 4",
      [
        ["FT-4A", "Analyse a factor that affects food choice."],
        ["FT-4B", "Explain a food supply chain."],
        ["FT-4C", "Evaluate a food assistance or labelling policy."],
      ],
    ),
    T(
      "the-australian-food-industry",
      "The Australian food industry",
      "Study the sectors, roles and issues of the food industry.",
      "Module 5",
      [
        ["FT-5A", "Describe a sector of the industry."],
        ["FT-5B", "Explain a regulation that affects production."],
        ["FT-5C", "Analyse an issue facing the industry."],
      ],
    ),
    T(
      "food-manufacture",
      "Food manufacture",
      "Study processing, preservation and packaging at scale.",
      "Module 6",
      [
        ["FT-6A", "Explain a preservation method."],
        ["FT-6B", "Analyse a production flow."],
        ["FT-6C", "Evaluate a packaging choice."],
      ],
    ),
    T(
      "food-product-development",
      "Food product development",
      "Develop a food product from brief to tested prototype.",
      "Module 7",
      [
        ["FT-7A", "Define the product brief and market."],
        ["FT-7B", "Test and refine a prototype."],
        ["FT-7C", "Write a production and evaluation plan."],
      ],
    ),
    T(
      "contemporary-food-issues",
      "Contemporary food issues",
      "Analyse a current food issue and the competing interests in it.",
      "Module 8",
      [
        ["FT-8A", "Explain a contemporary food issue."],
        ["FT-8B", "Compare the interests of two stakeholders."],
        ["FT-8C", "Recommend a response with evidence."],
      ],
    ),
  ],

  "industrial-technology": [
    T(
      "industry-study",
      "Industry study",
      "Study one industry's structure, materials and working practices.",
      "Industry study",
      [
        ["IT-1A", "Describe the structure of the industry."],
        ["IT-1B", "Explain a regulation or standard it follows."],
        ["IT-1C", "Analyse an issue it faces."],
      ],
    ),
    T(
      "design-and-development",
      "Design and development",
      "Turn a need into a designed and tested product.",
      "Design",
      [
        ["IT-2A", "Write a design brief with constraints."],
        ["IT-2B", "Develop and compare options."],
        ["IT-2C", "Test the product against the brief."],
      ],
    ),
    T(
      "materials-and-processes",
      "Materials and processes",
      "Select and process materials safely and correctly.",
      "Production",
      [
        ["IT-3A", "Choose a material for a property."],
        ["IT-3B", "Explain a forming or joining process."],
        ["IT-3C", "Apply a finishing process."],
      ],
    ),
    T(
      "project-management",
      "Project management",
      "Plan a build in steps, with time, cost and quality controls.",
      "Production",
      [
        ["IT-4A", "Build a task plan with dependencies."],
        ["IT-4B", "Estimate materials and cost."],
        ["IT-4C", "Track progress and adjust the plan."],
      ],
    ),
    T(
      "workplace-safety",
      "Workplace safety",
      "Identify a hazard and control the risk before work starts.",
      "Workplace",
      [
        ["IT-5A", "Identify a hazard and its risk level."],
        ["IT-5B", "Apply the hierarchy of controls."],
        ["IT-5C", "Use a tool or machine safely."],
      ],
    ),
    T(
      "graphics-and-communication",
      "Graphics and communication",
      "Read and produce the drawings a workshop needs.",
      "Design",
      [
        ["IT-6A", "Read an orthographic drawing."],
        ["IT-6B", "Produce a sketch or drawing to scale."],
        ["IT-6C", "Annotate a drawing for manufacture."],
      ],
    ),
    T(
      "industry-practice",
      "Industry practice",
      "Work with the quality, legal and ethical standards of the industry.",
      "Industry",
      [
        ["IT-7A", "Apply a quality standard."],
        ["IT-7B", "Explain a legal obligation."],
        ["IT-7C", "Evaluate the product's impact."],
      ],
    ),
  ],
};
