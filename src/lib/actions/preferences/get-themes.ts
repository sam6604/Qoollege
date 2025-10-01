"use server";

import { tryCatch } from "@/lib/try-catch";

export interface Theme {
  category: string;
  theme: string;
  common_titles: string[];
  description: string;
  cip_codes: string[];
}

const themes = [
  {
    category: "Agriculture & Environment",
    theme: "Sustainable Agriculture & Food Systems",
    common_titles: [
      "sustainable agriculture",
      "agroecology",
      "crop science",
      "food science",
      "agricultural technology",
    ],
    description:
      "Programs covering modern sustainable farming, crop and soil science, food technology, ag‑business and agro‑ecology practices.",
    cip_codes: [
      "01.03*",
      "01.04*",
      "01.05*",
      "01.12*",
      "01.13*",
      "01.18*",
      "01.19*",
    ],
  },
  {
    category: "Agriculture & Environment",
    theme: "Animal & Veterinary Science",
    common_titles: [
      "animal science",
      "veterinary technology",
      "livestock management",
      "equine science",
      "pre‑veterinary",
    ],
    description:
      "Focuses on animal biology, livestock and companion‑animal care, veterinary technology and pre‑vet preparation.",
    cip_codes: ["01.09*", "01.10*", 51.0808, 51.2401],
  },
  {
    category: "Agriculture & Environment",
    theme: "Environmental Conservation & Forestry",
    common_titles: [
      "environmental science",
      "conservation",
      "forestry",
      "wildlife management",
      "fisheries",
    ],
    description:
      "Natural‑resource management, forestry, fisheries, wildlife biology and environmental conservation policy.",
    cip_codes: ["03.*"],
  },
  {
    category: "Architecture & Built Environment",
    theme: "Architecture & Urban Design",
    common_titles: [
      "architecture",
      "urban planning",
      "landscape architecture",
      "environmental design",
      "urban design",
    ],
    description:
      "Programs in architectural design, landscape architecture, urban and regional planning and built‑environment design theory.",
    cip_codes: ["04.*"],
  },
  {
    category: "Architecture & Built Environment",
    theme: "Construction & Built‑Environment Technologies",
    common_titles: [
      "construction technology",
      "building science",
      "HVAC technology",
      "surveying",
      "carpentry",
    ],
    description:
      "Civil and construction engineering technology, building systems, surveying, HVAC, and skilled construction trades.",
    cip_codes: ["15.02*", "46.*"],
  },
  {
    category: "Visual & Performing Arts",
    theme: "Graphic & UI/UX Design",
    common_titles: [
      "graphic design",
      "visual communication",
      "brand design",
      "user interface design",
      "user experience",
    ],
    description:
      "Visual communication and digital interface programs covering branding, typography, UI/UX, and interactive media.",
    cip_codes: [50.0402, 50.0499, 50.041],
  },
  {
    category: "Visual & Performing Arts",
    theme: "Animation, VFX & Game Art",
    common_titles: [
      "3D animation",
      "visual effects",
      "game art",
      "motion graphics",
      "character animation",
    ],
    description:
      "3‑D animation, visual effects, motion graphics and game‑art development programs.",
    cip_codes: [50.0411, 50.0412, 50.0413],
  },
  {
    category: "Visual & Performing Arts",
    theme: "Photography & Imaging",
    common_titles: [
      "photography",
      "digital imaging",
      "photojournalism",
      "commercial photography",
      "studio photography",
    ],
    description:
      "Captures still‑image creation—from studio and commercial photography to photojournalism and digital imaging technologies.",
    cip_codes: [50.0605, 50.0607],
  },
  {
    category: "Visual & Performing Arts",
    theme: "Fine Arts & Illustration",
    common_titles: [
      "fine arts",
      "painting",
      "sculpture",
      "drawing",
      "illustration",
    ],
    description:
      "Traditional studio arts and illustration programs covering drawing, painting, printmaking and sculpture.",
    cip_codes: [50.0702, 50.0703, 50.0706],
  },
  {
    category: "Visual & Performing Arts",
    theme: "Music Performance & Audio Production",
    common_titles: [
      "music performance",
      "audio engineering",
      "music technology",
      "vocal performance",
      "instrumental studies",
    ],
    description:
      "Programs in instrumental or vocal performance, music theory, composition, audio engineering and music production.",
    cip_codes: [50.0901, 50.0903, 50.0913],
  },
  {
    category: "Visual & Performing Arts",
    theme: "Theatre, Dance & Performing Arts",
    common_titles: [
      "theatre",
      "acting",
      "dance",
      "stage production",
      "performing arts",
    ],
    description:
      "Live performing‑arts programs including acting, dance, stagecraft, dramaturgy and production management.",
    cip_codes: [50.0501, 50.0301, 50.0506],
  },
  {
    category: "Media & Communications",
    theme: "Journalism & News Media",
    common_titles: [
      "journalism",
      "broadcast journalism",
      "news reporting",
      "photojournalism",
      "investigative journalism",
    ],
    description:
      "News‑gathering, reporting and media‑ethics programs for print, broadcast and digital journalism careers.",
    cip_codes: ["09.04*", "09.0701", "09.0702"],
  },
  {
    category: "Media & Communications",
    theme: "Advertising & Public Relations",
    common_titles: [
      "advertising",
      "public relations",
      "strategic communication",
      "brand communication",
      "media planning",
    ],
    description:
      "Persuasive communication disciplines covering advertising strategy, copywriting, account planning and PR campaigns.",
    cip_codes: ["09.0900", "09.0901", "09.0902"],
  },
  {
    category: "Media & Communications",
    theme: "Film & Broadcast Production",
    common_titles: [
      "film production",
      "cinematography",
      "television production",
      "audio production",
      "screenwriting",
    ],
    description:
      "Film, television and audio‑production programs covering cinematography, directing, producing and post‑production.",
    cip_codes: [50.0602, 10.0202, 10.0203],
  },
  {
    category: "Media & Communications",
    theme: "Digital Media Content",
    common_titles: [
      "digital media",
      "multimedia production",
      "social media content",
      "podcasting",
      "interactive media",
    ],
    description:
      "Creation and management of digital and interactive content for web, mobile and social media platforms.",
    cip_codes: ["09.0703", 10.0304, 10.0303],
  },
  {
    category: "Computer & IT",
    theme: "Computer Science & Theory",
    common_titles: [
      "computer science",
      "algorithms",
      "programming",
      "computational theory",
      "systems programming",
    ],
    description:
      "Foundational computer‑science programs focusing on algorithms, data structures, operating systems and theoretical CS.",
    cip_codes: [11.0101, 11.0201, 11.0501],
  },
  {
    category: "Computer & IT",
    theme: "Software Engineering",
    common_titles: [
      "software engineering",
      "software development",
      "full‑stack development",
      "application engineering",
      "software architecture",
    ],
    description:
      "Engineering discipline oriented to large‑scale software design, development methodologies, QA and DevOps.",
    cip_codes: [14.0903, 11.0701],
  },
  {
    category: "Computer & IT",
    theme: "Data Science & Artificial Intelligence",
    common_titles: [
      "data science",
      "machine learning",
      "artificial intelligence",
      "big data analytics",
      "data engineering",
    ],
    description:
      "Analytics‑driven programs covering statistics, machine learning, AI, data engineering and business intelligence.",
    cip_codes: [11.0102, 11.0802, 30.3001],
  },
  {
    category: "Computer & IT",
    theme: "Cybersecurity & Networks",
    common_titles: [
      "cybersecurity",
      "information security",
      "network security",
      "ethical hacking",
      "digital forensics",
    ],
    description:
      "Information assurance, ethical hacking, network defense and digital‑forensics programs protecting IT infrastructures.",
    cip_codes: [11.1003, 11.1006, 43.0109],
  },
  {
    category: "Computer & IT",
    theme: "IT, Cloud & DevOps",
    common_titles: [
      "information technology",
      "cloud computing",
      "systems administration",
      "DevOps",
      "IT management",
    ],
    description:
      "Systems administration, network infrastructure, cloud services, virtualization and DevOps practices.",
    cip_codes: [11.0901, 11.1001, 11.1002],
  },
  {
    category: "Engineering",
    theme: "Mechanical & Mechatronics Engineering",
    common_titles: [
      "mechanical engineering",
      "mechatronics",
      "manufacturing engineering",
      "robotics engineering",
      "automotive engineering",
    ],
    description:
      "Design and analysis of mechanical systems, mechatronics integration, manufacturing and robotics.",
    cip_codes: [14.1901, 14.4201, 15.0403],
  },
  {
    category: "Engineering",
    theme: "Electrical & Electronics Engineering",
    common_titles: [
      "electrical engineering",
      "electronics engineering",
      "communications engineering",
      "power systems",
      "embedded systems",
    ],
    description:
      "Circuits, power systems, telecommunications, embedded systems and electronics design.",
    cip_codes: [14.1001, 14.1004, 15.0303],
  },
  {
    category: "Engineering",
    theme: "Civil & Infrastructure Engineering",
    common_titles: [
      "civil engineering",
      "structural engineering",
      "transportation engineering",
      "geotechnical engineering",
      "infrastructure",
    ],
    description:
      "Planning, design and maintenance of civil infrastructure—structures, roads, bridges, geotechnical works.",
    cip_codes: [14.0801, 14.0804, 14.0805],
  },
  {
    category: "Engineering",
    theme: "Chemical & Materials Engineering",
    common_titles: [
      "chemical engineering",
      "materials engineering",
      "nanotechnology",
      "polymer engineering",
      "process engineering",
    ],
    description:
      "Design of chemical processes and advanced materials, including polymers, nanomaterials and energy systems.",
    cip_codes: [14.0701, 14.1801],
  },
  {
    category: "Engineering",
    theme: "Biomedical Engineering",
    common_titles: [
      "biomedical engineering",
      "bioengineering",
      "medical devices",
      "biomechanics",
      "tissue engineering",
    ],
    description:
      "Applies engineering principles to healthcare—medical devices, biomaterials, biomechanics and prosthetics.",
    cip_codes: [14.0501],
  },
  {
    category: "Business & Management",
    theme: "Business Administration & Management",
    common_titles: [
      "business administration",
      "general management",
      "operations management",
      "organizational leadership",
      "human resource management",
    ],
    description:
      "Broad managerial programs covering strategy, operations, HR and organizational leadership.",
    cip_codes: [52.0201, 52.0401, 52.1001],
  },
  {
    category: "Business & Management",
    theme: "Finance, Accounting & Banking",
    common_titles: [
      "finance",
      "accounting",
      "banking",
      "investment",
      "actuarial science",
    ],
    description:
      "Corporate finance, accounting, banking operations, investments and actuarial modeling.",
    cip_codes: [52.0301, 52.0801, 52.1401],
  },
  {
    category: "Business & Management",
    theme: "Marketing, Advertising & Sales",
    common_titles: [
      "marketing",
      "digital marketing",
      "advertising",
      "sales management",
      "brand management",
    ],
    description:
      "Marketing strategy, consumer behavior, advertising, digital campaigns and sales leadership.",
    cip_codes: [52.1402, "09.0903", 52.1801],
  },
  {
    category: "Business & Management",
    theme: "Supply Chain, Logistics & Operations",
    common_titles: [
      "supply chain management",
      "logistics",
      "operations research",
      "procurement",
      "quality management",
    ],
    description:
      "End‑to‑end supply chain design, logistics operations, procurement, and continuous improvement.",
    cip_codes: [52.0203, 52.0408, "49.*"],
  },
  {
    category: "Business & Management",
    theme: "Entrepreneurship & Innovation",
    common_titles: [
      "entrepreneurship",
      "venture creation",
      "small business management",
      "innovation management",
      "start‑up",
    ],
    description:
      "Programs fostering entrepreneurial mindset, venture creation, innovation and small‑business operations.",
    cip_codes: [52.0701, 52.0601],
  },
  {
    category: "Hospitality & Personal Services",
    theme: "Hospitality & Hotel Management",
    common_titles: [
      "hospitality management",
      "hotel administration",
      "resort management",
      "hospitality operations",
      "event management",
    ],
    description:
      "Management of hotels, resorts, events and hospitality operations.",
    cip_codes: [52.0901],
  },
  {
    category: "Hospitality & Personal Services",
    theme: "Travel & Tourism Operations",
    common_titles: [
      "travel and tourism",
      "tourism management",
      "destination marketing",
      "tour operations",
      "travel services",
    ],
    description:
      "Tourism planning, destination marketing, travel services and tour‑operations management.",
    cip_codes: [52.1902, 49.0105],
  },
  {
    category: "Hospitality & Personal Services",
    theme: "Culinary Arts & Pastry",
    common_titles: [
      "culinary arts",
      "chef training",
      "professional cooking",
      "baking and pastry",
      "culinary management",
    ],
    description:
      "Professional culinary skills, baking and pastry arts, kitchen management and gastronomy.",
    cip_codes: [12.0503, 12.0504],
  },
  {
    category: "Hospitality & Personal Services",
    theme: "Cosmetology & Personal Care",
    common_titles: [
      "cosmetology",
      "esthetician",
      "hair styling",
      "barbering",
      "spa management",
    ],
    description:
      "Personal‑care services including cosmetology, esthetics, barbering and salon/spa operations.",
    cip_codes: [12.0401, 12.0413],
  },
  {
    category: "Health & Medicine",
    theme: "Nursing & Patient Care",
    common_titles: [
      "nursing",
      "registered nurse",
      "practical nursing",
      "patient care",
      "nurse practitioner",
    ],
    description:
      "Patient‑care disciplines encompassing registered nursing, practical nursing and advanced nursing practice.",
    cip_codes: [51.3801, 51.3901],
  },
  {
    category: "Health & Medicine",
    theme: "Allied Health Technologies",
    common_titles: [
      "medical laboratory science",
      "respiratory therapy",
      "radiography",
      "physical therapy assistant",
      "occupational therapy assistant",
    ],
    description:
      "Diagnostic, therapeutic and support health technologies such as imaging, lab science and rehab tech.",
    cip_codes: [51.0901, 51.0803, 51.0806, 51.0809],
  },
  {
    category: "Health & Medicine",
    theme: "Public Health & Health Policy",
    common_titles: [
      "public health",
      "epidemiology",
      "health administration",
      "health policy",
      "global health",
    ],
    description:
      "Population health, epidemiology, health policy, health informatics and administration programs.",
    cip_codes: [51.2201, 51.0701, 51.1102],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Psychology & Behavioral Sciences",
    common_titles: [
      "psychology",
      "behavioral science",
      "counseling psychology",
      "clinical psychology",
      "social psychology",
    ],
    description:
      "Scientific study of human behavior, cognition and mental health.",
    cip_codes: ["42.*"],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Languages, Literature & Cultural Studies",
    common_titles: [
      "foreign languages",
      "linguistics",
      "literature",
      "English studies",
      "cultural studies",
    ],
    description:
      "Study of languages, linguistics, literature and global cultural traditions.",
    cip_codes: ["05.*", "16.*", "23.*", 24.0101],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "History & Heritage Studies",
    common_titles: [
      "history",
      "historical studies",
      "archaeology",
      "museum studies",
      "heritage conservation",
    ],
    description:
      "Historical inquiry, heritage conservation, archaeology and museum practice.",
    cip_codes: ["54.*", 30.2101],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Economics & Public Policy",
    common_titles: [
      "economics",
      "public policy",
      "international relations",
      "political economy",
      "development studies",
    ],
    description:
      "Economic theory, policy analysis, political science and international relations.",
    cip_codes: [45.0601, 45.1001, 45.0901, 44.0401],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Sociology & Human Services",
    common_titles: [
      "sociology",
      "social work",
      "community services",
      "human services",
      "anthropology",
    ],
    description:
      "Social structures, community development, social work practice and human services delivery.",
    cip_codes: [45.1101, 44.0701, 45.0201, 45.0801],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Law & Legal Studies",
    common_titles: [
      "law",
      "legal studies",
      "paralegal",
      "juris doctor",
      "legal administration",
    ],
    description:
      "Legal theory, practice and administration, including JD and paralegal training.",
    cip_codes: ["22.*"],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Criminal Justice & Homeland Security",
    common_titles: [
      "criminal justice",
      "law enforcement",
      "homeland security",
      "forensic science",
      "public safety",
    ],
    description:
      "Law‑enforcement administration, criminology, homeland security and forensic science programs.",
    cip_codes: [43.0104, 43.0107, 43.0302, 43.0401],
  },
  {
    category: "Social Sciences & Humanities",
    theme: "Human Development, Nutrition & Family Studies",
    common_titles: [
      "human development",
      "family studies",
      "nutrition",
      "dietetics",
      "apparel merchandising",
    ],
    description:
      "Programs on human growth, family dynamics, nutrition science and consumer sciences.",
    cip_codes: ["19.*"],
  },
  {
    category: "Science & Mathematics",
    theme: "Biological Sciences & Biotechnology",
    common_titles: [
      "biology",
      "microbiology",
      "genetics",
      "biotechnology",
      "biochemistry",
    ],
    description:
      "Life‑science disciplines including molecular biology, genetics and applied biotechnology.",
    cip_codes: ["26.*"],
  },
  {
    category: "Science & Mathematics",
    theme: "Mathematics & Applied Statistics",
    common_titles: [
      "mathematics",
      "applied mathematics",
      "statistics",
      "actuarial mathematics",
      "mathematical sciences",
    ],
    description:
      "Pure and applied mathematics, statistical science and numerical analysis.",
    cip_codes: ["27.*"],
  },
  {
    category: "Science & Mathematics",
    theme: "Physical Sciences",
    common_titles: [
      "physics",
      "chemistry",
      "earth science",
      "astronomy",
      "geology",
    ],
    description:
      "Physics, chemistry, astronomy, earth and geosciences and related laboratory sciences.",
    cip_codes: ["40.*"],
  },
  {
    category: "Science & Mathematics",
    theme: "Applied Science Technologies",
    common_titles: [
      "laboratory technology",
      "industrial science",
      "chemical technology",
      "physics technology",
      "scientific instrumentation",
    ],
    description:
      "Science‑based technical programs supporting labs, industrial processes and applied research.",
    cip_codes: ["41.*"],
  },
  {
    category: "Interdisciplinary & General Studies",
    theme: "Liberal Arts & General Studies",
    common_titles: [
      "liberal arts",
      "general studies",
      "humanities",
      "associate of arts",
      "interdisciplinary arts",
    ],
    description:
      "Broad interdisciplinary programs giving students flexible foundation across arts and sciences.",
    cip_codes: [24.0102, 30.9999],
  },
  {
    category: "Interdisciplinary & General Studies",
    theme: "Interdisciplinary / Integrated Studies",
    common_titles: [
      "interdisciplinary studies",
      "integrated studies",
      "customized degree",
      "multidisciplinary studies",
      "independent studies",
    ],
    description:
      "Self‑designed or integrative programs spanning multiple disciplines for customized learning paths.",
    cip_codes: [30.0, 30.9998],
  },
  {
    category: "Interdisciplinary & General Studies",
    theme: "Military Leadership & Defense Studies",
    common_titles: [
      "military science",
      "ROTC",
      "defense studies",
      "military leadership",
      "naval science",
    ],
    description:
      "Officer training and defense‑studies programs preparing students for military leadership roles.",
    cip_codes: ["28.*", "29.*"],
  },
  {
    category: "Trades & Applied Technologies",
    theme: "Skilled Trades & Industrial Technologies",
    common_titles: [
      "welding technology",
      "machining",
      "HVAC",
      "automotive technology",
      "industrial maintenance",
    ],
    description:
      "Hands‑on technical trades such as welding, machining, HVAC/R, automotive repair and industrial maintenance.",
    cip_codes: ["47.*", "48.*"],
  },
  {
    category: "Trades & Applied Technologies",
    theme: "Built‑Environment Technologies",
    common_titles: [
      "construction technology",
      "building inspection",
      "plumbing technology",
      "electrical technology",
      "carpentry",
    ],
    description:
      "Technical skills for constructing, inspecting and maintaining buildings and infrastructure.",
    cip_codes: ["46.*", 15.0201],
  },
  {
    category: "Transportation & Logistics",
    theme: "Transportation, Aviation & Logistics Operations",
    common_titles: [
      "aviation",
      "pilot training",
      "aviation maintenance",
      "maritime operations",
      "logistics operations",
    ],
    description:
      "Aviation flight, aircraft maintenance, maritime transportation and logistics operations programs.",
    cip_codes: ["49.*"],
  },
  {
    category: "Education",
    theme: "Teacher Preparation & Instructional Technology",
    common_titles: [
      "teacher education",
      "elementary education",
      "secondary education",
      "special education",
      "instructional technology",
    ],
    description:
      "Teacher certification, curriculum design, instructional technology and educational leadership.",
    cip_codes: ["13.*"],
  },
  {
    category: "Sport & Recreation",
    theme: "Sport, Fitness & Recreation Management",
    common_titles: [
      "kinesiology",
      "sports management",
      "exercise science",
      "recreation management",
      "coaching",
    ],
    description:
      "Exercise science, sports administration, recreation and coaching programs.",
    cip_codes: ["31.*", 13.1314],
  },
];

export async function getThemes() {
  // const result = await tryCatch(
  //   (async () => {
  //     const response = await fetch(
  //       `${process.env.NEXT_PUBLIC_API_URL}/api/v1/themes/new`,
  //       {
  //         cache: "force-cache", // Cache themes data as it doesn't change often
  //         next: {
  //           revalidate: 3600, // Revalidate every hour
  //         },
  //       }
  //     );

  //     if (!response.ok) {
  //       throw new Error("Failed to fetch themes");
  //     }

  //     const themesData = await response.json();
  //     return themesData as Theme[];
  //   })()
  // );

  // if (result.error) {
  //   console.error("Error fetching themes:", result.error);
  //   return { success: false, error: result.error.message, data: [] };
  // }

  return { success: true, data: themes || [] };
}
