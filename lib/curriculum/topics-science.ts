import type { CatalogueTopic } from "./types";

/** Science topic trees, in teaching order and in Manan's own words. */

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

export const scienceTopics: Record<string, CatalogueTopic[]> = {
  biology: [
    T(
      "cells-as-the-basis-of-life",
      "Cells as the basis of life",
      "Study cell structure, membranes and the reactions that keep a cell alive.",
      "Module 1",
      [
        ["BIO-1A", "Compare prokaryotic and eukaryotic cell structure."],
        ["BIO-1B", "Explain how the cell membrane controls what enters and leaves."],
        ["BIO-1C", "Describe the role of enzymes in cellular reactions."],
        ["BIO-1D", "Relate surface area to volume to the need for transport systems."],
      ],
    ),
    T(
      "organisation-of-living-things",
      "Organisation of living things",
      "Trace how cells form tissues, organs and systems, and how plants and animals exchange materials.",
      "Module 2",
      [
        ["BIO-2A", "Describe the levels of organisation in a multicellular organism."],
        ["BIO-2B", "Compare transport systems in plants and mammals."],
        ["BIO-2C", "Explain how structure supports function in an exchange surface."],
      ],
    ),
    T(
      "biological-diversity",
      "Biological diversity",
      "Explain how selection, isolation and time produce the diversity of life.",
      "Module 3",
      [
        ["BIO-3A", "Describe evidence for evolution."],
        ["BIO-3B", "Explain natural selection with a worked example."],
        ["BIO-3C", "Relate adaptation to a specific environment."],
        ["BIO-3D", "Interpret a phylogenetic tree."],
      ],
    ),
    T(
      "ecosystem-dynamics",
      "Ecosystem dynamics",
      "Model energy flow, nutrient cycles and population change in an ecosystem.",
      "Module 4",
      [
        ["BIO-4A", "Trace energy through a food web."],
        ["BIO-4B", "Explain a nutrient cycle, including a human impact."],
        ["BIO-4C", "Predict a population change from a given pressure."],
        ["BIO-4D", "Evaluate a management strategy for an ecosystem."],
      ],
    ),
    T(
      "heredity",
      "Heredity",
      "Explain inheritance, meiosis and the molecular basis of traits.",
      "Module 5",
      [
        ["BIO-5A", "Model meiosis and its role in variation."],
        ["BIO-5B", "Solve a monohybrid and dihybrid cross."],
        ["BIO-5C", "Describe the relationship between DNA, genes and proteins."],
        ["BIO-5D", "Interpret a pedigree for a single-gene trait."],
      ],
    ),
    T(
      "genetic-change",
      "Genetic change",
      "Study mutation, genetic technologies and the inheritance of populations.",
      "Module 6",
      [
        ["BIO-6A", "Explain how a mutation can change a protein."],
        ["BIO-6B", "Describe a reproductive technology and its ethical issue."],
        ["BIO-6C", "Use the Hardy-Weinberg model to analyse a population."],
      ],
    ),
    T(
      "infectious-disease",
      "Infectious disease",
      "Explain how pathogens cause disease and how the body and society respond.",
      "Module 7",
      [
        ["BIO-7A", "Classify pathogens and describe one example of each."],
        ["BIO-7B", "Explain innate and adaptive immunity."],
        ["BIO-7C", "Analyse the spread of a disease with a model."],
        ["BIO-7D", "Evaluate a public health response."],
      ],
    ),
    T(
      "non-infectious-disease",
      "Non-infectious disease and disorders",
      "Study the causes, detection and management of non-infectious disease.",
      "Module 8",
      [
        ["BIO-8A", "Distinguish genetic, environmental and multifactorial causes."],
        ["BIO-8B", "Explain how a screening test is evaluated."],
        ["BIO-8C", "Describe a treatment and its mechanism."],
        ["BIO-8D", "Assess the reliability of a health claim."],
      ],
    ),
  ],

  chemistry: [
    T(
      "properties-and-structure-of-matter",
      "Properties and structure of matter",
      "Relate the properties of a substance to its particles and bonding.",
      "Module 1",
      [
        ["CHM-1A", "Use the periodic table to predict a trend in properties."],
        ["CHM-1B", "Relate bonding type to melting point and conductivity."],
        ["CHM-1C", "Explain a separation technique from the particles involved."],
        ["CHM-1D", "Write an isotope symbol and find its composition."],
      ],
    ),
    T(
      "quantitative-chemistry",
      "Introduction to quantitative chemistry",
      "Count particles, moles and concentrations and use them in calculations.",
      "Module 2",
      [
        ["CHM-2A", "Convert between mass, moles and particle number."],
        ["CHM-2B", "Use molar volume for a gas at a stated condition."],
        ["CHM-2C", "Calculate concentration after dilution."],
        ["CHM-2D", "Find the empirical formula of a compound from data."],
      ],
    ),
    T(
      "reactive-chemistry",
      "Reactive chemistry",
      "Predict and explain chemical reactions, including energy change.",
      "Module 3",
      [
        ["CHM-3A", "Predict a precipitation or displacement reaction."],
        ["CHM-3B", "Write and balance a net ionic equation."],
        ["CHM-3C", "Account for a reaction's enthalpy change."],
      ],
    ),
    T(
      "drivers-of-reactions",
      "Drivers of reactions",
      "Use collision theory and thermodynamics to explain why a reaction happens.",
      "Module 4",
      [
        ["CHM-4A", "Explain the effect of a catalyst on rate."],
        ["CHM-4B", "Use collision theory to explain a rate change."],
        ["CHM-4C", "Interpret an energy profile diagram."],
        ["CHM-4D", "Relate entropy and enthalpy to spontaneity."],
      ],
    ),
    T(
      "equilibrium-and-acid-reactions",
      "Equilibrium and acid reactions",
      "Model reversible reactions and the behaviour of acids and bases.",
      "Module 5",
      [
        ["CHM-5A", "Apply Le Chatelier's principle to an equilibrium."],
        ["CHM-5B", "Calculate an equilibrium constant and use it."],
        ["CHM-5C", "Distinguish strong and weak acids by behaviour."],
        ["CHM-5D", "Calculate the pH of a simple solution."],
      ],
    ),
    T(
      "acid-base-reactions",
      "Acid/base reactions",
      "Study neutralisation, buffers, titration and salt properties.",
      "Module 6",
      [
        ["CHM-6A", "Use a titration result to find an unknown concentration."],
        ["CHM-6B", "Explain how a buffer resists pH change."],
        ["CHM-6C", "Predict the pH of a salt solution from its ions."],
      ],
    ),
    T(
      "organic-chemistry",
      "Organic chemistry",
      "Name, draw and react the main families of carbon compounds.",
      "Module 7",
      [
        ["CHM-7A", "Name an organic compound from its structure."],
        ["CHM-7B", "Write an addition, substitution or condensation reaction."],
        ["CHM-7C", "Distinguish isomers by structure and properties."],
        ["CHM-7D", "Explain the role of a functional group."],
      ],
    ),
    T(
      "applying-chemical-ideas",
      "Applying chemical ideas",
      "Analyse a real chemical system and communicate the finding.",
      "Module 8",
      [
        ["CHM-8A", "Identify a substance using chemical or instrumental evidence."],
        ["CHM-8B", "Evaluate a chemical process for safety and yield."],
        ["CHM-8C", "Write a conclusion from experimental data."],
      ],
    ),
  ],

  physics: [
    T(
      "kinematics",
      "Kinematics",
      "Describe motion with equations, graphs and vectors.",
      "Module 1",
      [
        ["PHY-1A", "Distinguish scalar and vector quantities."],
        ["PHY-1B", "Use the equations of uniform acceleration."],
        ["PHY-1C", "Interpret a displacement–time and velocity–time graph."],
        ["PHY-1D", "Resolve a vector into components."],
      ],
    ),
    T(
      "dynamics",
      "Dynamics",
      "Explain motion with forces, momentum and energy.",
      "Module 2",
      [
        ["PHY-2A", "Apply Newton's three laws to a system."],
        ["PHY-2B", "Resolve forces on an incline."],
        ["PHY-2C", "Use conservation of momentum in a collision."],
        ["PHY-2D", "Analyse a system with a net work or energy change."],
      ],
    ),
    T(
      "waves-and-thermodynamics",
      "Waves and thermodynamics",
      "Model wave behaviour and energy transfer in physical systems.",
      "Module 3",
      [
        ["PHY-3A", "Use the wave equation and describe a wave property."],
        ["PHY-3B", "Explain superposition and standing waves."],
        ["PHY-3C", "Apply the laws of thermodynamics to a process."],
        ["PHY-3D", "Analyse heat transfer by conduction or radiation."],
      ],
    ),
    T(
      "electricity-and-magnetism",
      "Electricity and magnetism",
      "Analyse circuits and the magnetic effect of a current.",
      "Module 4",
      [
        ["PHY-4A", "Use Ohm's law and series and parallel rules."],
        ["PHY-4B", "Calculate power and energy in a circuit."],
        ["PHY-4C", "Describe the field around a current or magnet."],
        ["PHY-4D", "Apply the motor effect to a device."],
      ],
    ),
    T(
      "advanced-mechanics",
      "Advanced mechanics",
      "Model projectile, circular and orbital motion.",
      "Module 5",
      [
        ["PHY-5A", "Solve a projectile motion problem."],
        ["PHY-5B", "Analyse circular motion and centripetal force."],
        ["PHY-5C", "Apply Newton's law of gravitation to an orbit."],
      ],
    ),
    T(
      "electromagnetism",
      "Electromagnetism",
      "Link changing magnetic flux to induced current and design a device.",
      "Module 6",
      [
        ["PHY-6A", "Apply Faraday's and Lenz's laws to a change."],
        ["PHY-6B", "Explain the operation of a transformer."],
        ["PHY-6C", "Analyse an AC or DC generator."],
      ],
    ),
    T(
      "the-nature-of-light",
      "The nature of light",
      "Use wave and particle models to explain light phenomena.",
      "Module 7",
      [
        ["PHY-7A", "Analyse a double-slit interference pattern."],
        ["PHY-7B", "Use the photoelectric effect as evidence for photons."],
        ["PHY-7C", "Compare the wave and particle models."],
      ],
    ),
    T(
      "from-the-universe-to-the-atom",
      "From the universe to the atom",
      "Study models of the atom, the nucleus and the universe.",
      "Module 8",
      [
        ["PHY-8A", "Explain a model of the atom and its evidence."],
        ["PHY-8B", "Describe radioactivity and one application."],
        ["PHY-8C", "Explain evidence for the expanding universe."],
        ["PHY-8D", "Compare competing models of the universe."],
      ],
    ),
  ],

  "science-extension": [
    T(
      "foundations-of-scientific-thinking",
      "Foundations of scientific thinking",
      "Study what makes a claim scientific and how evidence becomes knowledge.",
      "Core",
      [
        ["SE-1A", "Explain the role of a hypothesis and a control."],
        ["SE-1B", "Distinguish correlation from causation with an example."],
        ["SE-1C", "Describe how a scientific claim is reviewed."],
      ],
    ),
    T(
      "research-methods",
      "Scientific research methods",
      "Choose a method, sample and instrument that can answer your question.",
      "Core",
      [
        ["SE-2A", "Select a method for a research question."],
        ["SE-2B", "Identify sources of random and systematic error."],
        ["SE-2C", "Justify a sample size and sampling method."],
        ["SE-2D", "Address an ethical issue in a study."],
      ],
    ),
    T(
      "data-analysis-and-evaluation",
      "Data analysis and evaluation",
      "Analyse data with appropriate statistics and report what it does and does not show.",
      "Core",
      [
        ["SE-3A", "Choose a statistic for a data type."],
        ["SE-3B", "Evaluate a result's significance and uncertainty."],
        ["SE-3C", "Recognise a misuse of statistics."],
      ],
    ),
    T(
      "the-research-project",
      "The scientific research project",
      "Plan and conduct an independent investigation with a defensible design.",
      "Project",
      [
        ["SE-4A", "Write a research proposal with a clear question."],
        ["SE-4B", "Record data and decisions transparently."],
        ["SE-4C", "Revise the method when the evidence requires it."],
        ["SE-4D", "Produce a report in the required scientific form."],
      ],
    ),
    T(
      "science-and-society",
      "Science and society",
      "Examine how science interacts with policy, ethics, economics and the public.",
      "Core",
      [
        ["SE-5A", "Analyse a scientific controversy and its stakeholders."],
        ["SE-5B", "Explain how a policy uses scientific evidence."],
        ["SE-5C", "Evaluate a media report of a scientific finding."],
      ],
    ),
    T(
      "communicating-science",
      "Communicating science",
      "Present a finding clearly to a named audience without overstating it.",
      "Core",
      [
        ["SE-6A", "Adapt a finding for an expert and a general audience."],
        ["SE-6B", "Use a visual to support a claim honestly."],
        ["SE-6C", "State a limitation without undermining a valid result."],
      ],
    ),
  ],
};
