export type ExperienceCategory = "industry" | "robotics" | "research" | "leadership";

export type ProjectCategory = "ai-vision" | "fullstack" | "tools";

export type AwardCategory = "award" | "publication" | "competition";

export type CertificateCategory =
  | "Cloud & AI"
  | "Programming & Data"
  | "Web & Training";

export interface ProfileLink {
  id:
    | "linkedin"
    | "github"
    | "codeforces"
    | "leetcode"
    | "hackerrank"
    | "bucc"
    | "email";
  label: string;
  handle: string;
  url: string;
}

export interface SiteIdentity {
  fullName: string;
  firstName: string;
  lastName: string;
  githubUsername: string;
  location: string;
  email: string;
  portfolioUrl: string;
  heroEyebrow: string;
  heroSubtitle: string;
  profiles: ProfileLink[];
}

export interface PrismRay {
  id: string;
  label: string;
  color: string;
  lightColor: string;
  href: string;
}

export interface HeroGatewayCard {
  id: string;
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  accent: string;
}

export interface EducationItem {
  id: string;
  institution: string;
  url?: string;
  degree: string;
  period: string;
  location: string;
  current: boolean;
}

export interface ExperienceItem {
  id: string;
  organization: string;
  url?: string;
  role: string;
  period: string;
  meta: string;
  category: ExperienceCategory;
  current: boolean;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  tags: string[];
  category: ProjectCategory;
  featured: boolean;
  repoUrl?: string;
  liveUrl?: string;
  liveLabel?: string;
  badge?: string;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
}

export interface CurrentFocusItem {
  id: string;
  title: string;
  description: string;
}

export interface AwardItem {
  id: string;
  title: string;
  context: string;
  description: string;
  category: AwardCategory;
  url: string;
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  url: string;
  category: CertificateCategory;
}

export interface VisitorCounterConfig {
  githubProfileBaseline: number;
  apiBaseUrl: string;
  namespace: string;
  key: string;
  sessionStorageKey: string;
  localStorageKey: string;
}

/**
 * Observed baseline from Mahir Dyan's GitHub profile view badge:
 * https://komarev.com/ghpvc/?username=Iamm3taphorical
 */
export const GITHUB_PROFILE_BASELINE = 2232;

export const VISITOR_COUNTER_CONFIG: VisitorCounterConfig = {
  githubProfileBaseline: GITHUB_PROFILE_BASELINE,
  apiBaseUrl: "https://abacus.jasoncameron.dev",
  namespace: "iamm3taphorical.github.io",
  key: "portfolio-visits",
  sessionStorageKey: "mahir_visit_counted",
  localStorageKey: "mahir_visit_highest_count",
};

export const SITE_IDENTITY: SiteIdentity = {
  fullName: "Mahir Dyan",
  firstName: "Mahir",
  lastName: "Dyan",
  githubUsername: "Iamm3taphorical",
  location: "Dhaka, Bangladesh",
  email: "mahirdyan30@gmail.com",
  portfolioUrl: "https://iamm3taphorical.github.io/",
  heroEyebrow: "HEY THERE, I AM",
  heroSubtitle: "CSE Student · Robotics, Computer Vision & Full-Stack Systems.",
  profiles: [
    {
      id: "linkedin",
      label: "LinkedIn",
      handle: "mahir-dyan-47b396310",
      url: "https://www.linkedin.com/in/mahir-dyan-47b396310/",
    },
    {
      id: "github",
      label: "GitHub",
      handle: "@Iamm3taphorical",
      url: "https://github.com/Iamm3taphorical",
    },
    {
      id: "codeforces",
      label: "Codeforces",
      handle: "mahir.dyan",
      url: "https://codeforces.com/profile/mahir.dyan",
    },
    {
      id: "leetcode",
      label: "LeetCode",
      handle: "gnkF6xnyA4",
      url: "https://leetcode.com/u/gnkF6xnyA4/",
    },
    {
      id: "hackerrank",
      label: "HackerRank",
      handle: "mahir_dyan",
      url: "https://www.hackerrank.com/profile/mahir_dyan",
    },
    {
      id: "bucc",
      label: "BUCC Profile",
      handle: "mahir-dyan-30",
      url: "https://www.bracucc.org/m/mahir-dyan-30",
    },
    {
      id: "email",
      label: "Email",
      handle: "mahirdyan30@gmail.com",
      url: "mailto:mahirdyan30@gmail.com",
    },
  ],
};

export const HERO_TYPING_ROLES: string[] = [
  "Computer Science & Engineering Student",
  "Robotics & AI Enthusiast",
  "Software Developer & System Builder",
  "Former IEEE CS Research Team Member",
  "AI Data Trainer @ SuperAnnotate",
  "Always Learning, Building, and Shipping",
];

export const PRISM_RAYS: PrismRay[] = [
  {
    id: "cse-student",
    label: "CSE Student",
    color: "#ff4d5e",
    lightColor: "#dc2626",
    href: "#education",
  },
  {
    id: "software-builder",
    label: "Software Builder",
    color: "#ff9a3c",
    lightColor: "#d97706",
    href: "#projects",
  },
  {
    id: "ai-machine-vision",
    label: "AI & Machine Vision",
    color: "#ffd84d",
    lightColor: "#ca8a04",
    href: "#projects",
  },
  {
    id: "robotics-controls",
    label: "Robotics & Controls",
    color: "#4ade80",
    lightColor: "#059669",
    href: "#experience",
  },
  {
    id: "ai-data-trainer",
    label: "AI Data Trainer",
    color: "#38bdf8",
    lightColor: "#0284c7",
    href: "#experience",
  },
  {
    id: "qa-associate",
    label: "QA Associate",
    color: "#6d7cff",
    lightColor: "#4f46e5",
    href: "#experience",
  },
  {
    id: "rd-executive",
    label: "R&D Senior Executive",
    color: "#c084fc",
    lightColor: "#7c3aed",
    href: "#experience",
  },
];

export const MARQUEE_ROLES: string[] = [
  "CSE Student",
  "Software Developer",
  "AI & Machine Vision",
  "Robotics & Controls",
  "AI Data Trainer",
  "QA Associate",
  "R&D Senior Executive",
  "IEEE Research Member",
  "Competitive Programmer",
  "System Builder",
];

export const HERO_GATEWAYS: HeroGatewayCard[] = [
  {
    id: "work",
    href: "#experience",
    eyebrow: "01 / Experience",
    title: "Work & Experience",
    description: "Industry internships, robotics teams, research, and leadership",
    accent: "#38bdf8",
  },
  {
    id: "projects",
    href: "#projects",
    eyebrow: "02 / Engineering",
    title: "Projects & Credentials",
    description: "AI/CV builds, full-stack systems, awards, and certificates",
    accent: "#c084fc",
  },
];

export const ABOUT_PARAGRAPHS: string[] = [
  "I am a Computer Science & Engineering student at BRAC University (Dhaka, Bangladesh) with practical experience across software development, robotics, embedded systems, AI quality assurance and data training, networking, and Python programming.",
  "I design algorithms, build full-stack applications, and integrate machine vision, control systems, and intelligent pipelines into real-world platforms—from autonomous underwater vehicles to flood prediction systems—combining technical engineering with leadership and research collaboration.",
  "My approach centers on clarity, modularity, collaboration, and long-term scalability.",
];

export const EDUCATION: EducationItem[] = [
  {
    id: "bracu",
    institution: "BRAC University",
    url: "https://www.bracu.ac.bd/",
    degree: "Bachelor of Science in Computer Science and Engineering (B.Sc. / B.Eng. in CSE)",
    period: "May 2023 – Present (Expected 2027)",
    location: "Dhaka, Bangladesh",
    current: true,
  },
  {
    id: "mgc",
    institution: "Mohammadpur Government College, Dhaka",
    degree: "Higher Secondary Certificate (Science)",
    period: "2020 – 2022",
    location: "Dhaka, Bangladesh",
    current: false,
  },
  {
    id: "dgbhs",
    institution: "Dhanmondi Government Boys' High School",
    degree: "Secondary School Certificate (Science)",
    period: "2017 – 2020",
    location: "Dhaka, Bangladesh",
    current: false,
  },
];

export const EXPERIENCES: ExperienceItem[] = [
  {
    id: "square-informatix",
    organization: "Square InformatiX Limited",
    url: "https://www.e-home2u.com/",
    role: "Intern, Network & Communication Department",
    period: "Aug 2026 – Nov 2026",
    meta: "Bangladesh · On-site",
    category: "industry",
    current: false,
    bullets: [
      "Completed an internship in the Network & Communication Department, gaining practical experience in enterprise networking, communication systems, and IT infrastructure.",
      "Supported day-to-day technical operations and developed a hands-on understanding of network and communication technologies.",
    ],
  },
  {
    id: "acme-ai",
    organization: "Acme AI",
    url: "https://www.acmeai.tech/",
    role: "Quality Assurance Associate",
    period: "Jun 2026 – Sep 2026",
    meta: "Dhaka, Bangladesh · Hybrid",
    category: "industry",
    current: false,
    bullets: [
      "Worked in quality assurance and analysis, contributing to the evaluation and improvement of AI-driven systems and outputs.",
      "Applied quality assurance standards and structured testing methodologies to identify issues and maintain output quality.",
      "Collaborated on quality evaluation workflows while developing practical experience in AI-focused quality assurance.",
    ],
  },
  {
    id: "superannotate",
    organization: "SME Careers by SuperAnnotate",
    url: "https://sme.careers/",
    role: "Data Trainer (Contract)",
    period: "Jun 2026 – Present",
    meta: "Contract · Remote",
    category: "industry",
    current: true,
    bullets: [
      "Training and supporting data annotation workflows for AI model development and evaluation.",
      "Applying data annotation standards to maintain consistency, accuracy, and quality across training datasets.",
      "Contributing to AI data preparation and evaluation workflows through structured annotation and quality-focused review.",
      "Previously joined as a Data Annotator Trainee (Jun 2026).",
    ],
  },
  {
    id: "bucc",
    organization: "BRAC University Computer Club (BUCC)",
    url: "https://www.bracucc.org/m/mahir-dyan-30",
    role: "Senior Executive, Research & Development Department",
    period: "Jun 2026 – Present",
    meta: "Dhaka, Bangladesh",
    category: "leadership",
    current: true,
    bullets: [
      "Managing member engagement, recruitment, and team coordination within the club.",
      "Contributing to research, technical initiatives, and development activities within the organization.",
      "Also served as Senior Executive of HR (May 2026 – Present) and Executive of HR (May 2025 – Present); previously a General Member of HR (2024 – May 2025).",
    ],
  },
  {
    id: "ieee-bracu",
    organization: "IEEE BRACU Student Branch",
    url: "https://ieeebracu.com/",
    role: "Secretariat Associate, Specialized Committee",
    period: "Jun 2026 – Present",
    meta: "Dhaka, Bangladesh",
    category: "research",
    current: true,
    bullets: [
      "Participating in technical events, research initiatives, and structured knowledge-sharing programs.",
      "Contributing to student research collaboration across various initiatives.",
      "Also a General Member of the branch since 2024.",
    ],
  },
  {
    id: "projukti-lipi",
    organization: "Projukti Lipi",
    role: "Co-Founder",
    period: "Aug 2025 – Feb 2026",
    meta: "Dhaka, Bangladesh",
    category: "leadership",
    current: false,
    bullets: [
      "Co-founded a student-led technology initiative promoting tech awareness and innovation among students.",
      "Led projects, community engagement, events, partnerships, and operational planning.",
      "Oversaw HR strategy while contributing to technical direction and streamlining workflows.",
    ],
  },
  {
    id: "bracu-duburi",
    organization: "BRACU Duburi",
    url: "https://bracuduburi.com/",
    role: "Junior Member, AI & Machine Vision",
    period: "Mar 2025 – Present",
    meta: "BRAC University · Hybrid",
    category: "robotics",
    current: true,
    bullets: [
      "Developing advanced vision systems and intelligent algorithms enabling an autonomous underwater vehicle (AUV) to navigate complex aquatic environments, identify objects, and make real-time decisions.",
      "Working with YOLO-based pipelines and OpenCV on the AI and Machine Vision sub-team.",
    ],
  },
  {
    id: "robu",
    organization: "Robotics Club of BRAC University (ROBU)",
    url: "https://www.facebook.com/BRACU.Robotics.Club/",
    role: "Executive, Human Resources Department",
    period: "Jun 2026 – Present",
    meta: "Dhaka, Bangladesh",
    category: "leadership",
    current: true,
    bullets: [
      "Supporting innovation-focused robotics projects by streamlining HR operations and promoting effective collaboration.",
      "Also listed as an Apprentice of the HR Department (Jun 2025 – Present); previously served as General Member of HR (Jun 2024 – Jun 2025).",
    ],
  },
  {
    id: "ieee-cs-bdc",
    organization: "IEEE Computer Society Bangladesh Chapter",
    url: "https://ieeecsbdc.org/Sacretariat-25",
    role: "Research Team Member",
    period: "2025 – 2026",
    meta: "SECRETARIAT EXCOM 2025 · Hybrid",
    category: "research",
    current: false,
    bullets: [
      "Selected for a national-level research and leadership role under the IEEE CS Bangladesh Chapter.",
      "Contributed to technical documentation, collaborative research, and innovation initiatives aligned with IEEE standards.",
      "Worked with a diverse executive team to support knowledge dissemination and large-scale technical programs.",
    ],
  },
  {
    id: "codealpha",
    organization: "CodeAlpha",
    url: "https://www.codealpha.tech/",
    role: "Python Programming Intern",
    period: "Jan 2026 – Apr 2026",
    meta: "Remote",
    category: "industry",
    current: false,
    bullets: [
      "Worked on real-world projects involving automation, data handling, and problem solving using core Python concepts.",
      "Strengthened practical skills in data structures, scripting, and applied programming.",
    ],
  },
  {
    id: "oshsharohi",
    organization: "OSHSHAROHI BRACU",
    url: "https://oshsharohi.netlify.app/",
    role: "Co-Team Lead",
    period: "Former role",
    meta: "BRAC University",
    category: "leadership",
    current: false,
    bullets: [
      "Led cross-division technical coordination across vehicle subsystems, aligning engineering workflows, timelines, and deliverables to ensure system-level integration and competition readiness.",
      "Drove leadership-level operational planning, risk mitigation, and decision-making across engineering and management units.",
    ],
  },
  {
    id: "bracu-alter",
    organization: "BRACU Alter",
    url: "https://www.facebook.com/profile.php?id=61557795005542",
    role: "Junior Member, AI & Control Systems",
    period: "Apr 2025 – Dec 2025",
    meta: "Hybrid",
    category: "robotics",
    current: false,
    bullets: [
      "Worked on the AI & Controls sub-team of BRAC University's official rescue robotics team under LASSET.",
      "Gained hands-on experience with ROS and simulated control/navigation in Gazebo; developed computer vision pipelines using OpenCV and trained YOLOv8 models for real-time detection.",
      "Explored the intersection of classical control theory and machine learning for autonomous systems in post-disaster scenarios.",
    ],
  },
  {
    id: "bracu-diganta",
    organization: "BRACU Diganta",
    url: "https://www.facebook.com/profile.php?id=61574161791951",
    role: "Junior Member, Avionics Systems",
    period: "2025",
    meta: "Dhaka, Bangladesh",
    category: "robotics",
    current: false,
    bullets: [
      "Learned avionics systems and embedded programming, working on sensor integration, communication modules, and flight data handling for UAVs.",
    ],
  },
  {
    id: "mgc-science-club",
    organization: "Mohammadpur Government College Science Club",
    role: "Human Resource and Strategic Planner",
    period: "2020 – 2022",
    meta: "Dhaka, Bangladesh",
    category: "leadership",
    current: false,
    bullets: [
      "Led member engagement strategies and organised science and technology outreach programs.",
    ],
  },
  {
    id: "qsdb",
    organization: "Quizzing Society of D.Boyzists",
    url: "https://www.facebook.com/QSDB2016",
    role: "General Member",
    period: "2018 – 2019",
    meta: "Dhaka, Bangladesh",
    category: "leadership",
    current: false,
    bullets: [
      "Participated as a general member in quizzing and knowledge-based activities focused on competitive quizzing and general knowledge.",
    ],
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: "signtutor",
    title: "SignTutor 1.0",
    subtitle: "AI-Powered ASL Tutor",
    description:
      "Real-time sign-language tutoring system built with webcam computer vision and Gemini-based AI feedback for corrective, privacy-first ASL learning.",
    tags: ["Computer Vision", "Gemini AI", "ASL"],
    category: "ai-vision",
    featured: true,
    repoUrl: "https://github.com/Iamm3taphorical/SignTutor-1.0",
    liveUrl: "https://www.kaggle.com/competitions/gemini-3/writeups/new-writeup-1765109533488",
    liveLabel: "Writeup",
  },
  {
    id: "footballverse-ai",
    title: "FootballVerse AI",
    subtitle: "AI Football Gaming Ecosystem",
    description:
      "Team leader for a BUCC project; led frontend UI development for a football gaming experience featuring a tactical coach, fan trivia, leaderboard, and CV-based goalkeeper interaction. Recognised as Best Game at BRACU Club Fair Summer 2026.",
    tags: ["Computer Vision", "Gaming AI", "Frontend Lead"],
    category: "ai-vision",
    featured: true,
    liveUrl: "https://lnkd.in/p/gie7B_4d",
    liveLabel: "Demo",
    badge: "Best Game · BRACU Club Fair Summer 2026",
  },
  {
    id: "freelance-pro",
    title: "Freelance Pro",
    subtitle: "Project Management System",
    description:
      "Full-stack dashboard built with Next.js, TypeScript, Tailwind CSS, and MySQL, featuring client management, payment tracking, and analytics reporting.",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "MySQL"],
    category: "fullstack",
    featured: true,
    repoUrl: "https://github.com/Iamm3taphorical/Freelance-Pro",
  },
  {
    id: "dse-smart-analytics",
    title: "DSE Smart Analytics",
    subtitle: "Market Analysis Platform",
    description:
      "Stock analysis and portfolio management platform for Dhaka Stock Exchange investors, integrating simulated real-time data, technical indicators, and AI-driven insights.",
    tags: ["FinTech", "Analytics", "AI Insights"],
    category: "fullstack",
    featured: true,
    repoUrl: "https://github.com/Iamm3taphorical/DSE-Smart-Analytics",
  },
  {
    id: "afms",
    title: "AI Flood Management System (AFMS)",
    subtitle: "AI Hackathon 2025",
    description:
      "Top 8 Finalist project with Team Null_Pointers_V3 combining flood-risk prediction with early SMS alerts to support community preparedness.",
    tags: ["AI Hackathon 2025", "Prediction", "SMS Alerts"],
    category: "ai-vision",
    featured: true,
    liveUrl: "https://www.linkedin.com/feed/update/urn:li:activity:7383522576943468545/",
    liveLabel: "Announcement",
    badge: "Top 8 Finalist · AI Hackathon 2025",
  },
  {
    id: "smart-attendance",
    title: "Smart Attendance and Identity System",
    description:
      "Privacy-focused face-recognition attendance and identity tracking system engineered for campus-level deployment.",
    tags: ["Face Recognition", "Python", "Computer Vision"],
    category: "ai-vision",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/smart-attendance-system",
  },
  {
    id: "codeapproach-advisor",
    title: "CodeApproach Advisor",
    subtitle: "AI Coding Strategy Tool",
    description:
      "LLM-powered assistant that recommends optimal problem-solving approaches and algorithm strategies for programming tasks.",
    tags: ["LLM", "Algorithms", "PartyRock"],
    category: "ai-vision",
    featured: false,
    liveUrl: "https://partyrock.aws/u/iamm3taphorical/oWvzUJXiY/CodeApproach-Advisor",
    liveLabel: "Demo",
  },
  {
    id: "object-detection-cli",
    title: "Real-Time Object Detection System",
    description:
      "Modular CLI-based real-time YOLOv8 detection system supporting webcam, video, and image streams.",
    tags: ["YOLOv8", "CLI", "Computer Vision"],
    category: "ai-vision",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/object-detection",
  },
  {
    id: "object-detection-pipeline",
    title: "Object Detection Pipeline (YOLOv8)",
    description:
      "Scalable image-processing pipeline using YOLOv8 with batch processing, configurable confidence thresholds, labeled outputs, and visualization grids.",
    tags: ["YOLOv8", "OpenCV", "Batch Pipeline"],
    category: "ai-vision",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/Object-Detection-using-YOLOv8",
  },
  {
    id: "bottle-detection",
    title: "Bottle Detection System",
    description:
      "Accessible computer vision pipeline integrating YOLOv8, OpenCV, and Matplotlib to visualize bounding boxes and detection outputs.",
    tags: ["YOLOv8", "OpenCV", "Matplotlib"],
    category: "ai-vision",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/yolo-opencv-bottle-detection",
  },
  {
    id: "fragment",
    title: "Fragment",
    subtitle: "Code Snippet Manager",
    description:
      "Local-first desktop application built with Electron, HTML, CSS, and JavaScript featuring multi-language syntax highlighting and snippet organization.",
    tags: ["Electron", "Desktop", "JavaScript"],
    category: "tools",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/fragment",
  },
  {
    id: "instabreaker",
    title: "InstaBreaker",
    subtitle: "Social Media Automation Tool",
    description:
      "Python automation tool using instagrapi for managing Instagram workflows, API handling, and rate-limiting considerations.",
    tags: ["Python", "Automation", "API"],
    category: "tools",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/InstaBreaker",
  },
  {
    id: "smart-calc",
    title: "Smart Calc",
    description:
      "Responsive browser-based calculator built with TypeScript, JavaScript, and CSS with core arithmetic logic.",
    tags: ["TypeScript", "CSS", "Web"],
    category: "fullstack",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/smart-calc",
  },
  {
    id: "portfolio-website",
    title: "Portfolio Website",
    description:
      "Interactive Next.js, TypeScript, Tailwind CSS, and Three.js portfolio engineered with optical prism shaders and static GitHub Pages deployment.",
    tags: ["Next.js", "Three.js", "TypeScript"],
    category: "fullstack",
    featured: false,
    repoUrl: "https://github.com/Iamm3taphorical/Iamm3taphorical.github.io",
    liveUrl: "https://iamm3taphorical.github.io/",
    liveLabel: "Live",
  },
];

export const FEATURED_PROJECTS: ProjectItem[] = PROJECTS.filter((p) => p.featured);
export const ADDITIONAL_PROJECTS: ProjectItem[] = PROJECTS.filter((p) => !p.featured);

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: "languages",
    category: "Programming Languages",
    items: ["Java", "Python", "C", "C++", "C#", "Rust", "Go"],
  },
  {
    id: "web-backend",
    category: "Web & Backend",
    items: [
      "HTML5",
      "CSS3",
      "JavaScript",
      "TypeScript",
      "React",
      "Next.js",
      "Node.js",
      "Express.js",
      "PHP",
      "REST APIs",
    ],
  },
  {
    id: "databases",
    category: "Databases",
    items: ["MongoDB", "MySQL", "PostgreSQL", "SQLite"],
  },
  {
    id: "ai-vision",
    category: "AI, Data & Computer Vision",
    items: [
      "OpenCV",
      "YOLOv8",
      "Generative AI",
      "scikit-learn",
      "Matplotlib",
      "CVAT",
    ],
  },
  {
    id: "robotics-embedded",
    category: "Robotics & Embedded Systems",
    items: [
      "ROS",
      "Arduino",
      "Embedded C",
      "Gazebo Sim",
      "Control Systems",
      "Autonomous Systems",
    ],
  },
  {
    id: "tools-devops",
    category: "Tools & DevOps",
    items: [
      "Git",
      "Docker",
      "Kubernetes",
      "Tailwind CSS",
      "Three.js",
      "Electron",
      "Postman",
      "CI/CD",
    ],
  },
  {
    id: "engineering",
    category: "Engineering & Collaboration",
    items: [
      "OOP",
      "Data Structures & Algorithms",
      "Modular Design",
      "Technical Documentation",
      "Leadership",
      "Team Coordination",
      "Technical Writing",
      "Community Management",
    ],
  },
];

export const CURRENT_FOCUS: CurrentFocusItem[] = [
  {
    id: "dsa-java",
    title: "Data Structures & Algorithms (Java)",
    description: "Production-grade implementations with structured documentation",
  },
  {
    id: "computer-vision",
    title: "Computer Vision",
    description: "YOLO + OpenCV pipelines for robotics applications",
  },
  {
    id: "robotics-integration",
    title: "Robotics Systems Integration",
    description: "Sensor fusion, control loops, and real-time pipelines",
  },
  {
    id: "fullstack-dev",
    title: "Full-Stack Development",
    description: "Dashboards, portfolio systems, and deployment fundamentals",
  },
  {
    id: "ai-training-eval",
    title: "AI Training & Evaluation",
    description: "Contributing to foundation model improvement via SME Careers / SuperAnnotate",
  },
  {
    id: "competitive-programming",
    title: "Competitive Programming",
    description: "Codeforces, LeetCode, HackerRank",
  },
  {
    id: "engineering-practices",
    title: "Engineering Practices",
    description: "Testing, CI/CD, modular architecture",
  },
  {
    id: "open-source-teaching",
    title: "Open Source & Teaching",
    description: "Well-documented learning repositories",
  },
];

export const AWARDS_AND_PUBLICATIONS: AwardItem[] = [
  {
    id: "footballverse-best-game",
    title: "Best Game — FootballVerse AI",
    context: "BRAC University Club Fair – Summer 2026",
    description:
      "Recognised as the Best Game among BUCC departmental entries for innovation, creativity, and technical execution.",
    category: "award",
    url: "https://lnkd.in/p/gie7B_4d",
  },
  {
    id: "ai-hackathon-2025",
    title: "Top 8 Finalist — AI Hackathon 2025",
    context: "Team Null_Pointers_V3",
    description:
      "Built an AI Flood Management System (AFMS) that predicts floods, sends early SMS alerts, and helps communities prepare.",
    category: "award",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7383522576943468545/",
  },
  {
    id: "bucc-syncup-article",
    title: "Published Author — BUCC SyncUp",
    context: "April 2026",
    description:
      "Article titled \"AI vs AI: The Future of Cyber Defence\", examining AI serving as both cyber attacker and defender.",
    category: "publication",
    url: "https://bucc-syncup.beehiiv.com/p/bucc-syncup-april-2026",
  },
  {
    id: "signtutor-kaggle-writeup",
    title: "Technical Write-up — SignTutor 1.0 on Kaggle",
    context: "Gemini 3 Competition",
    description:
      "Real-time, privacy-first ASL tutoring using webcam computer vision and Gemini for corrective feedback.",
    category: "publication",
    url: "https://www.kaggle.com/competitions/gemini-3/writeups/new-writeup-1765109533488",
  },
  {
    id: "nrc-participant",
    title: "Participant — National Robotics Championship (NRC)",
    context: "National Robotics Championship",
    description: "National-level robotics competition participation.",
    category: "competition",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7294717626667139074/",
  },
  {
    id: "traction-obhyudoy",
    title: "Participant — Traction Obhyudoy Robotics Competition",
    context: "Organised by ROBU",
    description:
      "Competed in Prompt Engineering and Pathfinder (LFR Robot Competition) organised by ROBU.",
    category: "competition",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7303056970465378306/",
  },
];

export const CERTIFICATES: CertificateItem[] = [
  {
    id: "aws-ml-foundations",
    title: "AWS Educate Machine Learning Foundations",
    issuer: "AWS",
    url: "https://www.credly.com/badges/8d1525e5-b4b1-4aca-a920-9b738e9d3a97",
    category: "Cloud & AI",
  },
  {
    id: "cisco-intro-cybersecurity",
    title: "Introduction to Cybersecurity",
    issuer: "Cisco",
    url: "https://www.credly.com/badges/fa73c9d9-fc1e-4a9e-9a66-a6e06055c06f",
    category: "Cloud & AI",
  },
  {
    id: "udacity-aws-genai",
    title: "Introducing Generative AI with AWS",
    issuer: "Udacity / AWS",
    url: "https://www.linkedin.com/posts/mahir-dyan-47b396310_generativeai-aws-udacity-activity-7348818799007096837-bnD8",
    category: "Cloud & AI",
  },
  {
    id: "udacity-aws-ai-practitioner",
    title: "AWS AI Practitioner Challenge",
    issuer: "Udacity / AWS",
    url: "https://www.udacity.com/certificate/e/9cadaf1e-27d7-11f1-94a3-ebf91126d6f9",
    category: "Cloud & AI",
  },
  {
    id: "datacamp-python",
    title: "Introduction to Python",
    issuer: "DataCamp",
    url: "https://www.datacamp.com/completed/statement-of-accomplishment/course/7fdf8c2cbef35ea686eece566e927d80f520a442",
    category: "Programming & Data",
  },
  {
    id: "datacamp-sql",
    title: "Introduction to SQL",
    issuer: "DataCamp",
    url: "https://www.datacamp.com/completed/statement-of-accomplishment/course/408df2cccd30757e5739d873ad4c57489083fda5",
    category: "Programming & Data",
  },
  {
    id: "udemy-java",
    title: "The Ultimate Java Programming Course",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-202c4400-2d22-47af-9593-de8905f02bcb/",
    category: "Programming & Data",
  },
  {
    id: "udemy-html-css",
    title: "HTML & CSS Web Projects Workshop",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-d24aba26-a13d-450c-914f-c68fba6777ce/",
    category: "Web & Training",
  },
  {
    id: "udemy-csharp",
    title: "C# Basics: From Zero to First Applications",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-34dd8bc7-d152-40c5-a6a9-6c8d07829a88/",
    category: "Programming & Data",
  },
  {
    id: "udemy-fullstack",
    title: "Full Stack Web Development Crash Course",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-356fc9d3-3ea7-4832-9d13-e98264b20dc6/",
    category: "Web & Training",
  },
  {
    id: "udemy-javascript",
    title: "Complete JavaScript Programming",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-3daee97a-2e58-46e5-bace-2ce882f3f55f/",
    category: "Programming & Data",
  },
  {
    id: "udemy-agentic-coding",
    title: "Agentic Coding with AI Tools",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-1506498b-e799-4bd5-9249-b6fbefb80f40/",
    category: "Cloud & AI",
  },
  {
    id: "udemy-python-web",
    title: "Python Web Developer Masterclass",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-17e7ee71-9cc1-451a-8647-4ff7573e8eee/",
    category: "Web & Training",
  },
  {
    id: "udemy-quantum-azure",
    title: "Quantum Computing with Microsoft Azure",
    issuer: "Udemy",
    url: "https://www.udemy.com/certificate/UC-e3d9d0d8-7aed-40f2-9e7e-a9192802e040/",
    category: "Cloud & AI",
  },
  {
    id: "ieeecs-mern",
    title: "MERN Stack Development Workshop",
    issuer: "IEEE CS BDC / Creative IT",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7294616348519743488/",
    category: "Web & Training",
  },
  {
    id: "agentx-step-1",
    title: "Agent X – AI Prompting Competition (Step 1)",
    issuer: "Agent X",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7338879893365026816/",
    category: "Cloud & AI",
  },
  {
    id: "agentx-ai-foundation",
    title: "AI+ Foundation Certification",
    issuer: "Agent X / AI CERTs",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7340074096891777024/",
    category: "Cloud & AI",
  },
  {
    id: "agentx-step-2-part-2",
    title: "Agent X Progress Milestone (Step 2 Part 2)",
    issuer: "Agent X",
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7344077871314821122/",
    category: "Cloud & AI",
  },
];
