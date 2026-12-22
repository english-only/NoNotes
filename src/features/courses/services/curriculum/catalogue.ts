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

import { SYLLABUS_VERSIONS } from "./syllabus-versions";
export { SYLLABUS_VERSIONS } from "./syllabus-versions";

const TOPICS: Record<string, CatalogueTopic[]> = {
  ...englishTopics,
  ...mathematicsTopics,
  ...scienceTopics,
  ...hsieTopics,
  ...tasTopics,
};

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
