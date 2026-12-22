import type { CatalogueTopic } from "./types";

/** Mathematics topic trees. Standard 1 and 2 share Year 11 content, then diverge. */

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

export const mathematicsTopics: Record<string, CatalogueTopic[]> = {
  "mathematics-standard-1": [
    T(
      "formulas-and-equations",
      "Formulas and equations",
      "Rearrange and solve the formulas that appear in everyday and trade contexts.",
      "Algebra",
      [
        ["MS1-F1", "Substitute into a formula with consistent units."],
        ["MS1-F2", "Rearrange a linear formula for any variable."],
        ["MS1-F3", "Solve linear and simple quadratic equations."],
      ],
    ),
    T(
      "financial-mathematics",
      "Financial mathematics",
      "Work with wages, tax, interest and budgets as a consumer and a worker.",
      "Financial mathematics",
      [
        ["MS1-FIN1", "Calculate gross and net pay, including overtime and allowances."],
        ["MS1-FIN2", "Apply simple and compound interest to savings and loans."],
        ["MS1-FIN3", "Build and interpret a household budget."],
      ],
    ),
    T(
      "measurement-and-errors",
      "Measurement and errors",
      "Measure with the right precision and state the uncertainty in a result.",
      "Measurement",
      [
        ["MS1-M1", "Convert between metric units of length, area and volume."],
        ["MS1-M2", "Calculate perimeter, area and volume of composite shapes."],
        ["MS1-M3", "Report a measurement to a sensible precision."],
      ],
    ),
    T(
      "statistical-analysis",
      "Statistical analysis",
      "Summarise data honestly and choose a display that shows what matters.",
      "Statistics",
      [
        ["MS1-S1", "Describe a dataset with mean, median, mode and range."],
        ["MS1-S2", "Read and compare standard deviation as spread."],
        ["MS1-S3", "Choose a suitable graph and explain why."],
        ["MS1-S4", "Identify a misleading display and say what it hides."],
      ],
    ),
    T(
      "networks",
      "Networks and paths",
      "Use network diagrams to plan routes and find the shortest or most efficient path.",
      "Networks",
      [
        ["MS1-N1", "Build a network diagram from a practical problem."],
        ["MS1-N2", "Find and interpret the shortest path between two nodes."],
        ["MS1-N3", "Explain what a minimum spanning tree connects."],
      ],
    ),
    T(
      "rates-and-proportion",
      "Rates and proportion",
      "Work with ratio, rate and scale, including density, speed and medication doses.",
      "Algebra",
      [
        ["MS1-R1", "Simplify a ratio and divide a quantity in a given ratio."],
        ["MS1-R2", "Calculate speed, distance and time from a rate."],
        ["MS1-R3", "Use a scale bar to convert a drawing to a real measurement."],
      ],
    ),
  ],

  "mathematics-standard-2": [
    T(
      "formulas-and-equations",
      "Formulas and equations",
      "Rearrange, solve and check the equations that model real situations.",
      "Algebra",
      [
        ["MS2-F1", "Rearrange a formula for any variable."],
        ["MS2-F2", "Solve linear and quadratic equations."],
        ["MS2-F3", "Check a solution by substitution."],
      ],
    ),
    T(
      "financial-mathematics",
      "Financial mathematics",
      "Model money over time: interest, loans, repayments and inflation.",
      "Financial mathematics",
      [
        ["MS2-FIN1", "Compare simple and compound interest."],
        ["MS2-FIN2", "Use a formula to find a repayment or the term of a loan."],
        ["MS2-FIN3", "Interpret a credit card or phone plan statement."],
      ],
    ),
    T(
      "measurement",
      "Measurement",
      "Solve practical measurement problems in 2 and 3 dimensions.",
      "Measurement",
      [
        ["MS2-M1", "Calculate area and surface area of composite solids."],
        ["MS2-M2", "Calculate volume of prisms, cylinders and composite solids."],
        ["MS2-M3", "Use significant figures and percentage error."],
      ],
    ),
    T(
      "statistical-analysis",
      "Statistical analysis",
      "Analyse data from real studies and report uncertainty honestly.",
      "Statistics",
      [
        ["MS2-S1", "Calculate and interpret the standard deviation."],
        ["MS2-S2", "Relate a graph's shape to its mean and median."],
        ["MS2-S3", "Use a normal distribution to estimate a proportion."],
        ["MS2-S4", "Evaluate a statistical claim from a news report."],
      ],
    ),
    T(
      "networks",
      "Networks and paths",
      "Use networks for routing, scheduling and critical-path planning.",
      "Networks",
      [
        ["MS2-N1", "Find the shortest path through a network."],
        ["MS2-N2", "Find a minimum spanning tree and explain it."],
        ["MS2-N3", "Calculate the critical path for a project."],
        ["MS2-N4", "Interpret float time in a project schedule."],
      ],
    ),
    T(
      "types-of-relationships",
      "Types of relationships",
      "Model relationships with equations, graphs and tables of values.",
      "Algebra",
      [
        ["MS2-R1", "Recognise linear, quadratic, exponential and inverse relationships."],
        ["MS2-R2", "Match an equation to its graph and explain the key features."],
        ["MS2-R3", "Choose a model for a dataset and justify it."],
      ],
    ),
    T(
      "trigonometry",
      "Trigonometry",
      "Apply right and non-right trigonometry to measurement problems.",
      "Measurement",
      [
        ["MS2-T1", "Use sine, cosine and tangent in right triangles."],
        ["MS2-T2", "Use the sine and cosine rules for non-right triangles."],
        ["MS2-T3", "Apply bearings and angles of elevation to a problem."],
      ],
    ),
    T(
      "investments-and-loans",
      "Investments and loans",
      "Compare financial products and explain the cost of borrowing.",
      "Financial mathematics",
      [
        ["MS2-I1", "Compare two investment products over the same period."],
        ["MS2-I2", "Explain how the term and rate change total interest."],
        ["MS2-I3", "Interpret fees, charges and the comparison rate."],
      ],
    ),
  ],

  "mathematics-advanced": [
    T(
      "functions",
      "Functions and graphs",
      "Work with functions as objects: notation, domain, range and transformations.",
      "Functions",
      [
        ["MA-F1", "State the domain and range of a function."],
        ["MA-F2", "Apply transformations and describe their effect."],
        ["MA-F3", "Invert a function where the inverse exists."],
        ["MA-F4", "Solve equations and inequalities graphically."],
      ],
    ),
    T(
      "trigonometric-functions",
      "Trigonometric functions",
      "Extend trigonometry to the unit circle, identities and equations.",
      "Trigonometry",
      [
        ["MA-T1", "Use exact values and the unit circle."],
        ["MA-T2", "Prove and apply trigonometric identities."],
        ["MA-T3", "Solve trigonometric equations over a given interval."],
        ["MA-T4", "Sketch a trigonometric function with amplitude and period."],
      ],
    ),
    T(
      "differentiation",
      "Differentiation",
      "Use the derivative to describe rates, tangents and the shape of a curve.",
      "Calculus",
      [
        ["MA-D1", "Differentiate from first principles and by rule."],
        ["MA-D2", "Apply the product, quotient and chain rules."],
        ["MA-D3", "Find stationary points and classify them."],
        ["MA-D4", "Solve optimisation problems with a derivative."],
      ],
    ),
    T(
      "integration",
      "Integration",
      "Reverse differentiation and use the definite integral for area.",
      "Calculus",
      [
        ["MA-I1", "Find an antiderivative and evaluate a definite integral."],
        ["MA-I2", "Find the area between a curve and the x-axis."],
        ["MA-I3", "Find the area between two curves."],
        ["MA-I4", "Apply integration to a rate of change."],
      ],
    ),
    T(
      "exponential-and-logarithmic-functions",
      "Exponential and logarithmic functions",
      "Model growth and decay, and solve equations with logarithms.",
      "Functions",
      [
        ["MA-E1", "Sketch exponential and logarithmic graphs."],
        ["MA-E2", "Use log laws to solve an equation."],
        ["MA-E3", "Differentiate and integrate exponential functions."],
        ["MA-E4", "Solve a growth or decay problem."],
      ],
    ),
    T(
      "sequences-and-series",
      "Sequences and series",
      "Work with arithmetic and geometric patterns and their sums.",
      "Series and sequences",
      [
        ["MA-S1", "Find the nth term of an arithmetic or geometric sequence."],
        ["MA-S2", "Find the sum of a finite series."],
        ["MA-S3", "Find the limiting sum of a geometric series."],
        ["MA-S4", "Apply a series to a practical problem."],
      ],
    ),
    T(
      "probability",
      "Probability",
      "Count outcomes and compute probabilities, including conditional probability.",
      "Statistics",
      [
        ["MA-P1", "Use the addition and multiplication rules."],
        ["MA-P2", "Find a conditional probability."],
        ["MA-P3", "Use a tree diagram or two-way table."],
      ],
    ),
    T(
      "statistical-analysis",
      "Statistical analysis",
      "Describe and compare distributions, and interpret a correlation.",
      "Statistics",
      [
        ["MA-ST1", "Calculate and interpret z-scores."],
        ["MA-ST2", "Compare datasets with different spreads."],
        ["MA-ST3", "Interpret a correlation coefficient with caution."],
      ],
    ),
  ],

  "mathematics-extension-1": [
    T(
      "further-work-with-functions",
      "Further work with functions",
      "Handle piecewise, absolute-value and inverse functions with precision.",
      "Functions",
      [
        ["MX1-F1", "Sketch a function with absolute value."],
        ["MX1-F2", "Find and graph an inverse relation."],
        ["MX1-F3", "Solve inequalities involving a function."],
      ],
    ),
    T(
      "polynomials",
      "Polynomials",
      "Factor, divide and analyse polynomials, including their roots.",
      "Functions",
      [
        ["MX1-P1", "Use the remainder and factor theorems."],
        ["MX1-P2", "Find the roots of a polynomial and their multiplicity."],
        ["MX1-P3", "Relate the roots of a polynomial to its graph."],
      ],
    ),
    T(
      "inverse-functions",
      "Inverse functions and relations",
      "Test for an inverse and use the relationship between a function and its inverse.",
      "Functions",
      [
        ["MX1-I1", "Determine when an inverse is a function."],
        ["MX1-I2", "Sketch a function and its inverse."],
        ["MX1-I3", "Differentiate an inverse function."],
      ],
    ),
    T(
      "combinatorics",
      "Combinatorics",
      "Count arrangements and selections, with and without repetition.",
      "Combinatorics",
      [
        ["MX1-C1", "Apply the multiplication principle."],
        ["MX1-C2", "Count permutations and combinations."],
        ["MX1-C3", "Solve a counting problem with a restriction."],
      ],
    ),
    T(
      "binomial-theorem",
      "The binomial theorem",
      "Expand powers of a binomial and find a particular term.",
      "Combinatorics",
      [
        ["MX1-B1", "Expand a binomial power using the theorem."],
        ["MX1-B2", "Find a specified term in an expansion."],
        ["MX1-B3", "Use the binomial theorem in a proof."],
      ],
    ),
    T(
      "further-calculus",
      "Further calculus",
      "Differentiate and integrate a wider class of functions.",
      "Calculus",
      [
        ["MX1-CA1", "Differentiate trigonometric, exponential and logarithmic functions."],
        ["MX1-CA2", "Use the chain rule in a multi-step problem."],
        ["MX1-CA3", "Integrate with a substitution or by parts where required."],
      ],
    ),
    T(
      "vectors",
      "Vectors",
      "Represent and operate on vectors in two dimensions.",
      "Vectors",
      [
        ["MX1-V1", "Add, subtract and scale vectors."],
        ["MX1-V2", "Find the dot product and the angle between vectors."],
        ["MX1-V3", "Apply vectors to a geometry or motion problem."],
      ],
    ),
    T(
      "trigonometric-equations",
      "Further trigonometric equations",
      "Solve multi-angle and quadratic trigonometric equations.",
      "Trigonometry",
      [
        ["MX1-T1", "Solve an equation involving a double angle."],
        ["MX1-T2", "Use a t-formula or auxiliary angle where useful."],
        ["MX1-T3", "State all solutions in a given domain."],
      ],
    ),
  ],

  "mathematics-extension-2": [
    T(
      "complex-numbers",
      "Complex numbers",
      "Work with complex numbers in Cartesian and polar form.",
      "Complex numbers",
      [
        ["MX2-C1", "Perform arithmetic in Cartesian form."],
        ["MX2-C2", "Convert to polar form and use De Moivre's theorem."],
        ["MX2-C3", "Find the roots of a complex equation."],
        ["MX2-C4", "Interpret a locus in the complex plane."],
      ],
    ),
    T(
      "further-integration",
      "Further integration",
      "Integrate rational, trigonometric and inverse-trigonometric forms.",
      "Calculus",
      [
        ["MX2-I1", "Integrate a rational function by partial fractions."],
        ["MX2-I2", "Use a trigonometric substitution."],
        ["MX2-I3", "Find a volume of revolution."],
      ],
    ),
    T(
      "mechanics",
      "Mechanics",
      "Model motion under forces with calculus and vectors.",
      "Mechanics",
      [
        ["MX2-M1", "Set up an equation of motion from forces."],
        ["MX2-M2", "Solve a motion problem with resisted motion."],
        ["MX2-M3", "Analyse circular motion."],
      ],
    ),
    T(
      "vectors-in-space",
      "Vectors in three dimensions",
      "Extend vector algebra to 3D and apply it to lines and planes.",
      "Vectors",
      [
        ["MX2-V1", "Find a vector and dot product in 3D."],
        ["MX2-V2", "Find the equation of a line or plane."],
        ["MX2-V3", "Find distances and angles in 3D."],
      ],
    ),
    T(
      "proof",
      "Proof",
      "Use induction, contradiction and direct proof with clear structure.",
      "Proof",
      [
        ["MX2-P1", "Write a proof by mathematical induction."],
        ["MX2-P2", "Recognise when contradiction is the right method."],
        ["MX2-P3", "Check the logic of a proof for gaps."],
      ],
    ),
    T(
      "further-functions-and-graphs",
      "Further functions and graphs",
      "Analyse curves, inequalities and regions with advanced techniques.",
      "Functions",
      [
        ["MX2-F1", "Sketch a curve from its derivative and limits."],
        ["MX2-F2", "Solve an inequality involving a rational function."],
        ["MX2-F3", "Describe a region in the plane."],
      ],
    ),
    T(
      "polynomials-and-roots",
      "Polynomials and roots",
      "Use symmetric functions and root properties to solve polynomial problems.",
      "Functions",
      [
        ["MX2-PR1", "Relate coefficients to sums and products of roots."],
        ["MX2-PR2", "Solve a problem with a repeated root."],
        ["MX2-PR3", "Use a polynomial identity in a proof."],
      ],
    ),
  ],
};
