/**
 * The Manan curriculum catalogue (SPEC §19, R3-11).
 *
 * 24 course identities, 23 selectable, 30 seeded syllabus versions. Every
 * topic name, summary and content point here is written by Manan, not copied
 * from a syllabus document. The official document is linked, never bundled.
 *
 * Counts are asserted in `catalogue.test.ts`; a change to any of them is a
 * deliberate decision, not an edit.
 */

import type {
  CatalogueCourse,
  CatalogueStats,
  CatalogueSyllabusVersion,
  CatalogueTopic,
} from "./types";

import { englishTopics } from "./topics-english";
import { hsieTopics } from "./topics-hsie";
import { mathematicsTopics } from "./topics-maths";
import { scienceTopics } from "./topics-science";
import { tasTopics } from "./topics-tas";

const TOPICS: Record<string, CatalogueTopic[]> = {
  ...englishTopics,
  ...mathematicsTopics,
  ...scienceTopics,
  ...hsieTopics,
  ...tasTopics,
};

const CHECKED_AT = "2026-12-13";

const SRC = {
  S1: "https://curriculum.nsw.edu.au/learning-areas/english/english-standard-11-12-2024/overview",
  S2: "https://curriculum.nsw.edu.au/learning-areas/english/english-advanced-11-12-2024/overview",
  S3: "https://curriculum.nsw.edu.au/learning-areas/english/english-extension-11-12-2024/overview",
  S4: "https://curriculum.nsw.edu.au/learning-areas/mathematics/mathematics-standard-11-12-2024/overview",
  S5: "https://curriculum.nsw.edu.au/learning-areas/mathematics/mathematics-advanced-11-12-2024/overview",
  S6: "https://curriculum.nsw.edu.au/learning-areas/mathematics/mathematics-extension-1-11-12-2024/overview",
  S7: "https://curriculum.nsw.edu.au/learning-areas/mathematics/mathematics-extension-2-11-12-2024/overview",
  S8: "https://curriculum.nsw.edu.au/learning-areas/science/biology-11-12-2025/overview",
  S9: "https://curriculum.nsw.edu.au/learning-areas/science/chemistry-11-12-2025/overview",
  S10: "https://curriculum.nsw.edu.au/learning-areas/science/physics-11-12-2025/overview",
  S11: "https://curriculum.nsw.edu.au/learning-areas/hsie/modern-history-11-12-2024/overview",
  S12: "https://curriculum.nsw.edu.au/learning-areas/hsie/history-extension-11-12-2024/overview",
  S13: "https://curriculum.nsw.edu.au/learning-areas/hsie/legal-studies-11-12-2025/overview",
  S14: "https://curriculum.nsw.edu.au/learning-areas/hsie/economics-11-12-2025/overview",
  S15: "https://curriculum.nsw.edu.au/learning-areas/hsie/business-studies-11-12-2026/overview",
  S16: "https://www.nsw.gov.au/education-and-training/nesa/curriculum/tas/engineering-studies-stage-6-2011",
  S17: "https://curriculum.nsw.edu.au/learning-areas/tas/graphics-and-multimedia-technology-11-12-2026/overview",
  S18: "https://curriculum.nsw.edu.au/learning-areas/tas/enterprise-computing-11-12-2022/overview",
  S19: "https://curriculum.nsw.edu.au/learning-areas/tas/software-engineering-11-12-2022/overview",
  S20: "https://www.nsw.gov.au/education-and-training/nesa/curriculum/science/science-extension-stage-6-2017",
  S21: "https://www.nsw.gov.au/education-and-training/nesa/curriculum/tas/food-technology-stage-6-2013",
  S22: "https://www.nsw.gov.au/education-and-training/nesa/curriculum/tas/industrial-technology-stage-6-2013",
  S23: "https://curriculum.nsw.edu.au/learning-areas/tas/engineering-studies-11-12-2026/overview",
  S24: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-english/english-standard-2017",
  S25: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-english/english-advanced-2017",
  S26: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-english/english-extension-2017",
  S27: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-mathematics/mathematics-standard-2017",
  S28: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-mathematics/mathematics-advanced-2017",
  S29: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-mathematics/mathematics-extension-1-2017",
  S30: "https://educationstandards.nsw.edu.au/wps/portal/nesa/11-12/stage-6-learning-areas/stage-6-mathematics/mathematics-extension-2-2017",
} as const;

type VersionInput = Omit<CatalogueSyllabusVersion, "checkedAt" | "sourceUrl"> & {
  source: keyof typeof SRC;
};

const versionRows: VersionInput[] = [
  // Current and next cohort — 21 documents.
  {
    id: "english-standard-2024",
    courseSlugs: ["english-standard"],
    title: "English Standard (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote: null,
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S1",
    isDerived: false,
  },
  {
    id: "english-advanced-2024",
    courseSlugs: ["english-advanced"],
    title: "English Advanced (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote: null,
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S2",
    isDerived: false,
  },
  {
    id: "english-extension-2024",
    courseSlugs: ["english-extension-1", "english-extension-2"],
    title: "English Extension (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote:
      "Shared document. Extension 1 begins in Year 11; Extension 2 is Year 12 only.",
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S3",
    isDerived: false,
  },
  {
    id: "mathematics-standard-2024",
    courseSlugs: ["mathematics-standard-1", "mathematics-standard-2"],
    title: "Mathematics Standard (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote:
      "Shared document. Standard 1 and Standard 2 share the Year 11 course and split in Year 12.",
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S4",
    isDerived: false,
  },
  {
    id: "mathematics-advanced-2024",
    courseSlugs: ["mathematics-advanced"],
    title: "Mathematics Advanced (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote: null,
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S5",
    isDerived: false,
  },
  {
    id: "mathematics-extension-1-2024",
    courseSlugs: ["mathematics-extension-1"],
    title: "Mathematics Extension 1 (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote: null,
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S6",
    isDerived: false,
  },
  {
    id: "mathematics-extension-2-2024",
    courseSlugs: ["mathematics-extension-2"],
    title: "Mathematics Extension 2 (2024)",
    year: 2024,
    implementationYear: 2027,
    implementationNote: "Year 12 only.",
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S7",
    isDerived: false,
  },
  {
    id: "biology-2025",
    courseSlugs: ["biology"],
    title: "Biology (2025)",
    year: 2025,
    implementationYear: 2027,
    implementationNote: null,
    firstHscYear: 2028,
    lastHscYear: null,
    status: "current",
    source: "S8",
    isDerived: false,
  },
  {
    id: "chemistry-2025",
    courseSlugs: ["chemistry"],
    title: "Chemistry (2025)",
    year: 2025,
    implementationYear: 2028,
    implementationNote: "Starts a year later than Biology and Physics.",
    firstHscYear: 2029,
    lastHscYear: null,
    status: "current",
    source: "S9",
    isDerived: false,
  },
  {
    id: "physics-2025",
    courseSlugs: ["physics"],
    title: "Physics (2025)",
    year: 2025,
    implementationYear: 2027,
    implementationNote: null,
    firstHscYear: 2028,
    lastHscYear: null,
    status: "current",
    source: "S10",
    isDerived: false,
  },
  {
    id: "modern-history-2024",
    courseSlugs: ["modern-history"],
    title: "Modern History (2024)",
    year: 2024,
    implementationYear: 2027,
    implementationNote: null,
    firstHscYear: 2028,
    lastHscYear: null,
    status: "current",
    source: "S11",
    isDerived: false,
  },
  {
    id: "history-extension-2024",
    courseSlugs: ["history-extension"],
    title: "History Extension (2024)",
    year: 2024,
    implementationYear: 2026,
    implementationNote: "Year 12 only; begins in Term 4 2026.",
    firstHscYear: 2027,
    lastHscYear: null,
    status: "current",
    source: "S12",
    isDerived: false,
  },
  {
    id: "legal-studies-2025",
    courseSlugs: ["legal-studies"],
    title: "Legal Studies (2025)",
    year: 2025,
    implementationYear: 2027,
    implementationNote: null,
    firstHscYear: 2028,
    lastHscYear: null,
    status: "current",
    source: "S13",
    isDerived: false,
  },
  {
    id: "economics-2025",
    courseSlugs: ["economics"],
    title: "Economics (2025)",
    year: 2025,
    implementationYear: 2027,
    implementationNote: null,
    firstHscYear: 2028,
    lastHscYear: null,
    status: "current",
    source: "S14",
    isDerived: false,
  },
  {
    id: "business-studies-2026",
    courseSlugs: ["business-studies"],
    title: "Business Studies (2026)",
    year: 2026,
    implementationYear: 2028,
    implementationNote: null,
    firstHscYear: 2029,
    lastHscYear: null,
    status: "current",
    source: "S15",
    isDerived: false,
  },
  {
    id: "engineering-studies-2011",
    courseSlugs: ["engineering-studies"],
    title: "Engineering Studies (2011)",
    year: 2011,
    implementationYear: 2012,
    implementationNote:
      "In force until the final HSC of this document; replaced by the 2026 syllabus from 2028.",
    firstHscYear: 2013,
    lastHscYear: 2028,
    status: "current",
    source: "S16",
    isDerived: false,
  },
  {
    id: "enterprise-computing-2022",
    courseSlugs: ["enterprise-computing"],
    title: "Enterprise Computing (2022)",
    year: 2022,
    implementationYear: 2024,
    implementationNote: "Separate document and HSC examination.",
    firstHscYear: 2025,
    lastHscYear: null,
    status: "current",
    source: "S18",
    isDerived: false,
  },
  {
    id: "software-engineering-2022",
    courseSlugs: ["software-engineering"],
    title: "Software Engineering (2022)",
    year: 2022,
    implementationYear: 2024,
    implementationNote: "Separate document and HSC examination.",
    firstHscYear: 2025,
    lastHscYear: null,
    status: "current",
    source: "S19",
    isDerived: false,
  },
  {
    id: "science-extension-2017",
    courseSlugs: ["science-extension"],
    title: "Science Extension (2017)",
    year: 2017,
    implementationYear: 2018,
    implementationNote: "Year 12 only; begins in Term 4 2018.",
    firstHscYear: 2019,
    lastHscYear: null,
    status: "current",
    source: "S20",
    isDerived: false,
  },
  {
    id: "food-technology-2013",
    courseSlugs: ["food-technology"],
    title: "Food Technology (2013)",
    year: 2013,
    implementationYear: 2013,
    implementationNote:
      "The source gives no implementation year. The document year is used; the first HSC year is derived.",
    firstHscYear: 2014,
    lastHscYear: null,
    status: "current",
    source: "S21",
    isDerived: true,
  },
  {
    id: "industrial-technology-2013",
    courseSlugs: ["industrial-technology"],
    title: "Industrial Technology (2013)",
    year: 2013,
    implementationYear: 2013,
    implementationNote:
      "The source gives no implementation year. The document year is used; the first HSC year is derived. In force to the final 2028 HSC.",
    firstHscYear: 2014,
    lastHscYear: 2028,
    status: "current",
    source: "S22",
    isDerived: true,
  },

  // Future documents — 2 rows.
  {
    id: "engineering-studies-2026",
    courseSlugs: ["engineering-studies"],
    title: "Engineering Studies (2026)",
    year: 2026,
    implementationYear: 2028,
    implementationNote:
      "Replaces the 2011 document. Offered from 2028; first HSC 2029.",
    firstHscYear: 2029,
    lastHscYear: null,
    status: "future",
    source: "S23",
    isDerived: false,
  },
  {
    id: "graphics-and-multimedia-technology-2026",
    courseSlugs: ["graphics-and-multimedia-technology"],
    title: "Graphics and Multimedia Technology (2026)",
    year: 2026,
    implementationYear: 2028,
    implementationNote:
      "No course number is published yet. The course is not selectable in 1.0.",
    firstHscYear: 2029,
    lastHscYear: null,
    status: "future",
    source: "S17",
    isDerived: false,
  },

  // Previous cohort — 7 superseded 2017 documents.
  {
    id: "english-standard-2017",
    courseSlugs: ["english-standard"],
    title: "English Standard (2017)",
    year: 2017,
    implementationYear: 2018,
    implementationNote: "Begins in Term 1 2018. Final HSC 2026.",
    firstHscYear: 2019,
    lastHscYear: 2026,
    status: "superseded",
    source: "S24",
    isDerived: false,
  },
  {
    id: "english-advanced-2017",
    courseSlugs: ["english-advanced"],
    title: "English Advanced (2017)",
    year: 2017,
    implementationYear: 2018,
    implementationNote: "Begins in Term 1 2018. Final HSC 2026.",
    firstHscYear: 2019,
    lastHscYear: 2026,
    status: "superseded",
    source: "S25",
    isDerived: false,
  },
  {
    id: "english-extension-2017",
    courseSlugs: ["english-extension-1", "english-extension-2"],
    title: "English Extension (2017)",
    year: 2017,
    implementationYear: 2018,
    implementationNote:
      "Shared document. Extension 2 is Year 12 only. Final HSC 2026.",
    firstHscYear: 2019,
    lastHscYear: 2026,
    status: "superseded",
    source: "S26",
    isDerived: false,
  },
  {
    id: "mathematics-standard-2017",
    courseSlugs: ["mathematics-standard-1", "mathematics-standard-2"],
    title: "Mathematics Standard (2017)",
    year: 2017,
    implementationYear: 2018,
    implementationNote:
      "Shared document. Begins in Term 1 2018. Final HSC 2026.",
    firstHscYear: 2019,
    lastHscYear: 2026,
    status: "superseded",
    source: "S27",
    isDerived: false,
  },
  {
    id: "mathematics-advanced-2017",
    courseSlugs: ["mathematics-advanced"],
    title: "Mathematics Advanced (2017)",
    year: 2017,
    implementationYear: 2019,
    implementationNote: "Begins in Term 1 2019. Final HSC 2026.",
    firstHscYear: 2020,
    lastHscYear: 2026,
    status: "superseded",
    source: "S28",
    isDerived: false,
  },
  {
    id: "mathematics-extension-1-2017",
    courseSlugs: ["mathematics-extension-1"],
    title: "Mathematics Extension 1 (2017)",
    year: 2017,
    implementationYear: 2019,
    implementationNote: "Begins in Term 1 2019. Final HSC 2026.",
    firstHscYear: 2020,
    lastHscYear: 2026,
    status: "superseded",
    source: "S29",
    isDerived: false,
  },
  {
    id: "mathematics-extension-2-2017",
    courseSlugs: ["mathematics-extension-2"],
    title: "Mathematics Extension 2 (2017)",
    year: 2017,
    implementationYear: 2019,
    implementationNote: "Year 12 only; begins in Term 4 2019. Final HSC 2026.",
    firstHscYear: 2020,
    lastHscYear: 2026,
    status: "superseded",
    source: "S30",
    isDerived: false,
  },
];

export const SYLLABUS_VERSIONS: CatalogueSyllabusVersion[] = versionRows.map(
  ({ source, ...row }) => ({
    ...row,
    sourceUrl: SRC[source],
    checkedAt: CHECKED_AT,
  }),
);

type CourseInput = Omit<CatalogueCourse, "topics" | "syllabusVersionIds"> & {
  syllabusVersionIds: string[];
};

const courseRows: CourseInput[] = [
  {
    slug: "english-standard",
    title: "English Standard",
    kla: "English",
    nesaCode: "15130",
    preliminaryCode: "11130",
    color: "indigo",
    selectable: true,
    syllabusVersionIds: ["english-standard-2024", "english-standard-2017"],
    description:
      "The core English course: a wide range of texts, close reading, and writing that holds an argument.",
  },
  {
    slug: "english-advanced",
    title: "English Advanced",
    kla: "English",
    nesaCode: "15140",
    preliminaryCode: "11140",
    color: "plum",
    selectable: true,
    syllabusVersionIds: ["english-advanced-2024", "english-advanced-2017"],
    description:
      "Literature at greater depth: textual conversations, critical reading and controlled composition.",
  },
  {
    slug: "english-extension-1",
    title: "English Extension 1",
    kla: "English",
    nesaCode: "15160",
    preliminaryCode: "11160",
    color: "rose",
    selectable: true,
    syllabusVersionIds: ["english-extension-2024", "english-extension-2017"],
    description:
      "An elective-driven course for students who want to test how texts build worlds and values.",
  },
  {
    slug: "english-extension-2",
    title: "English Extension 2",
    kla: "English",
    nesaCode: "15170",
    preliminaryCode: null,
    color: "clay",
    selectable: true,
    syllabusVersionIds: ["english-extension-2024", "english-extension-2017"],
    description:
      "A major work of your own making, with research, drafting and a critical reflection.",
  },
  {
    slug: "mathematics-standard-1",
    title: "Mathematics Standard 1",
    kla: "Mathematics",
    nesaCode: "15232",
    preliminaryCode: "11232",
    color: "teal",
    selectable: true,
    syllabusVersionIds: [
      "mathematics-standard-2024",
      "mathematics-standard-2017",
    ],
    description:
      "Practical mathematics for work and life, with the option of a school-based examination.",
  },
  {
    slug: "mathematics-standard-2",
    title: "Mathematics Standard 2",
    kla: "Mathematics",
    nesaCode: "15236",
    preliminaryCode: "11236",
    color: "teal",
    selectable: true,
    syllabusVersionIds: [
      "mathematics-standard-2024",
      "mathematics-standard-2017",
    ],
    description:
      "Applied mathematics with financial, statistical and network modelling, examined for the ATAR.",
  },
  {
    slug: "mathematics-advanced",
    title: "Mathematics Advanced",
    kla: "Mathematics",
    nesaCode: "15255",
    preliminaryCode: "11255",
    color: "indigo",
    selectable: true,
    syllabusVersionIds: [
      "mathematics-advanced-2024",
      "mathematics-advanced-2017",
    ],
    description:
      "Functions, calculus and statistics, built for students who need mathematics as a foundation.",
  },
  {
    slug: "mathematics-extension-1",
    title: "Mathematics Extension 1",
    kla: "Mathematics",
    nesaCode: "15250",
    preliminaryCode: "11250",
    color: "slate",
    selectable: true,
    syllabusVersionIds: [
      "mathematics-extension-1-2024",
      "mathematics-extension-1-2017",
    ],
    description:
      "A harder mathematics course: proof, vectors, combinatorics and further calculus.",
  },
  {
    slug: "mathematics-extension-2",
    title: "Mathematics Extension 2",
    kla: "Mathematics",
    nesaCode: "15260",
    preliminaryCode: null,
    color: "slate",
    selectable: true,
    syllabusVersionIds: [
      "mathematics-extension-2-2024",
      "mathematics-extension-2-2017",
    ],
    description:
      "The most demanding mathematics course: complex numbers, mechanics and rigorous proof.",
  },
  {
    slug: "biology",
    title: "Biology",
    kla: "Science",
    nesaCode: "15030",
    preliminaryCode: "11030",
    color: "moss",
    selectable: true,
    syllabusVersionIds: ["biology-2025"],
    description:
      "Cells, heredity, ecosystems and disease, with an emphasis on evidence and explanation.",
  },
  {
    slug: "chemistry",
    title: "Chemistry",
    kla: "Science",
    nesaCode: "15050",
    preliminaryCode: "11050",
    color: "saffron",
    selectable: true,
    syllabusVersionIds: ["chemistry-2025"],
    description:
      "Structure, reactions, equilibrium and analysis: the particles behind what you can see.",
  },
  {
    slug: "physics",
    title: "Physics",
    kla: "Science",
    nesaCode: "15330",
    preliminaryCode: "11310",
    color: "teal",
    selectable: true,
    syllabusVersionIds: ["physics-2025"],
    description:
      "Motion, forces, fields and the quantum world, taught through models and their evidence.",
  },
  {
    slug: "modern-history",
    title: "Modern History",
    kla: "HSIE",
    nesaCode: "15270",
    preliminaryCode: "11270",
    color: "clay",
    selectable: true,
    syllabusVersionIds: ["modern-history-2024"],
    description:
      "Power, conflict and change in the modern world, argued from sources and interpretations.",
  },
  {
    slug: "history-extension",
    title: "History Extension",
    kla: "HSIE",
    nesaCode: "15280",
    preliminaryCode: null,
    color: "plum",
    selectable: true,
    syllabusVersionIds: ["history-extension-2024"],
    description:
      "How history is constructed and contested, plus an independent investigation.",
  },
  {
    slug: "legal-studies",
    title: "Legal Studies",
    kla: "HSIE",
    nesaCode: "15220",
    preliminaryCode: "11220",
    color: "slate",
    selectable: true,
    syllabusVersionIds: ["legal-studies-2025"],
    description:
      "Law as a system and as experience: rights, crime, human rights and contemporary reform.",
  },
  {
    slug: "economics",
    title: "Economics",
    kla: "HSIE",
    nesaCode: "15110",
    preliminaryCode: "11110",
    color: "moss",
    selectable: true,
    syllabusVersionIds: ["economics-2025"],
    description:
      "Markets, policy and the global economy, with models applied to current decisions.",
  },
  {
    slug: "business-studies",
    title: "Business Studies",
    kla: "HSIE",
    nesaCode: "15040",
    preliminaryCode: "11040",
    color: "saffron",
    selectable: true,
    syllabusVersionIds: ["business-studies-2026"],
    description:
      "How businesses plan, operate and market, studied through real firms and decisions.",
  },
  {
    slug: "engineering-studies",
    title: "Engineering Studies",
    kla: "TAS",
    nesaCode: "15120",
    preliminaryCode: "11120",
    color: "indigo",
    selectable: true,
    syllabusVersionIds: [
      "engineering-studies-2011",
      "engineering-studies-2026",
    ],
    description:
      "Materials, mechanics and manufacturing, with engineering practice at its centre.",
  },
  {
    slug: "graphics-and-multimedia-technology",
    title: "Graphics and Multimedia Technology",
    kla: "TAS",
    nesaCode: null,
    preliminaryCode: null,
    color: "rose",
    selectable: false,
    syllabusVersionIds: ["graphics-and-multimedia-technology-2026"],
    description:
      "Design and production across print, screen and interactive media. New course; not selectable in 1.0.",
  },
  {
    slug: "enterprise-computing",
    title: "Enterprise Computing",
    kla: "TAS",
    nesaCode: "15175",
    preliminaryCode: "11175",
    color: "teal",
    selectable: true,
    syllabusVersionIds: ["enterprise-computing-2022"],
    description:
      "Data, systems, networks and security inside a real organisation.",
  },
  {
    slug: "software-engineering",
    title: "Software Engineering",
    kla: "TAS",
    nesaCode: "15365",
    preliminaryCode: "11345",
    color: "slate",
    selectable: true,
    syllabusVersionIds: ["software-engineering-2022"],
    description:
      "Design and build software: requirements, code, testing, security and the project.",
  },
  {
    slug: "science-extension",
    title: "Science Extension",
    kla: "Science",
    nesaCode: "15345",
    preliminaryCode: null,
    color: "moss",
    selectable: true,
    syllabusVersionIds: ["science-extension-2017"],
    description:
      "An independent science investigation for Year 12, from question to report.",
  },
  {
    slug: "food-technology",
    title: "Food Technology",
    kla: "TAS",
    nesaCode: "15180",
    preliminaryCode: "11180",
    color: "saffron",
    selectable: true,
    syllabusVersionIds: ["food-technology-2013"],
    description:
      "Food science, safety and product development, from nutrient to manufactured product.",
  },
  {
    slug: "industrial-technology",
    title: "Industrial Technology",
    kla: "TAS",
    nesaCode: "15200",
    preliminaryCode: "11200",
    color: "clay",
    selectable: true,
    syllabusVersionIds: ["industrial-technology-2013"],
    description:
      "A design-and-make course built on industry practice, materials and safety.",
  },
];

export const COURSES: CatalogueCourse[] = courseRows.map((course) => ({
  ...course,
  topics: TOPICS[course.slug] ?? [],
}));

export const CATALOGUE_STATS: CatalogueStats = {
  courseIdentities: COURSES.length,
  selectable: COURSES.filter((course) => course.selectable).length,
  syllabusVersions: SYLLABUS_VERSIONS.length,
  current: SYLLABUS_VERSIONS.filter((row) => row.status === "current").length,
  superseded: SYLLABUS_VERSIONS.filter((row) => row.status === "superseded")
    .length,
  future: SYLLABUS_VERSIONS.filter((row) => row.status === "future").length,
};

export function catalogueStats(): CatalogueStats {
  return { ...CATALOGUE_STATS };
}

export function getCourse(slug: string): CatalogueCourse | undefined {
  return COURSES.find((course) => course.slug === slug);
}

export function listSelectableCourses(): CatalogueCourse[] {
  return COURSES.filter((course) => course.selectable);
}

export function syllabusVersionById(
  id: string,
): CatalogueSyllabusVersion | undefined {
  return SYLLABUS_VERSIONS.find((row) => row.id === id);
}

export function syllabusVersionsForCourse(
  slug: string,
): CatalogueSyllabusVersion[] {
  return SYLLABUS_VERSIONS.filter((row) => row.courseSlugs.includes(slug));
}

export function topicSeedsForCourse(slug: string): CatalogueTopic[] {
  return getCourse(slug)?.topics ?? [];
}

const ENGLISH_OR_MATHEMATICS = /^(english|mathematics)-/;

/**
 * The document a course uses for a cohort. A course whose document begins
 * later still returns that document, so the picker can say when it starts;
 * use `cohortSupport` to decide whether the learner may add it.
 */
export function currentSyllabusForCourse(
  slug: string,
  cohortYear: number,
): CatalogueSyllabusVersion | undefined {
  const versions = syllabusVersionsForCourse(slug);
  if (versions.length === 0) return undefined;

  if (ENGLISH_OR_MATHEMATICS.test(slug) && cohortYear <= 2026) {
    const previous = versions
      .filter((row) => row.status === "superseded")
      .filter(
        (row) =>
          row.firstHscYear <= cohortYear &&
          (row.lastHscYear === null || cohortYear <= row.lastHscYear),
      )
      .sort((a, b) => b.year - a.year);
    if (previous[0]) return previous[0];
    const anyPrevious = versions
      .filter((row) => row.status === "superseded")
      .sort((a, b) => b.year - a.year)[0];
    if (anyPrevious) return anyPrevious;
  }

  const forward = versions
    .filter((row) => row.status !== "superseded")
    .filter((row) => row.firstHscYear <= cohortYear)
    .sort((a, b) => b.firstHscYear - a.firstHscYear);
  if (forward[0]) return forward[0];

  return versions
    .filter((row) => row.status !== "superseded")
    .sort((a, b) => a.firstHscYear - b.firstHscYear)[0];
}

export type CohortSupport = {
  supported: boolean;
  availableFrom: number | null;
  message: string;
};

export function cohortSupport(
  slug: string,
  cohortYear: number,
): CohortSupport {
  const course = getCourse(slug);
  if (!course) {
    return { supported: false, availableFrom: null, message: "Unknown course." };
  }
  if (!course.selectable) {
    return {
      supported: false,
      availableFrom: null,
      message:
        "This course has no published course number yet. It is not available in 1.0.",
    };
  }
  const version = currentSyllabusForCourse(slug, cohortYear);
  if (!version) {
    return {
      supported: false,
      availableFrom: null,
      message: "No syllabus document is recorded for this course.",
    };
  }
  if (version.firstHscYear > cohortYear) {
    return {
      supported: false,
      availableFrom: version.firstHscYear,
      message: `Available from HSC ${version.firstHscYear}. The ${version.year} document applies.`,
    };
  }
  return {
    supported: true,
    availableFrom: version.firstHscYear,
    message: `${version.year} document. First HSC ${version.firstHscYear}.`,
  };
}

/** Convenience for the first-run screen and the course repository. */
export function courseSeed(slug: string, cohortYear: number) {
  const course = getCourse(slug);
  if (!course) return null;
  const version = currentSyllabusForCourse(slug, cohortYear);
  return {
    slug: course.slug,
    title: course.title,
    nesaCode: course.nesaCode,
    preliminaryCode: course.preliminaryCode,
    color: course.color,
    selectable: course.selectable,
    syllabusVersionId: version?.id ?? null,
    topics: course.topics.map((topic) => ({
      title: topic.title,
      summary: topic.summary,
      moduleTitle: topic.module,
      contentPoints: topic.points,
    })),
  };
}
