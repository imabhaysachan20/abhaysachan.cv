export type PillarId =
  | 'backend'
  | 'distributed'
  | 'ai'
  | 'systems'
  | 'fullstack'
  | 'cs';

export type ProjectKind = 'implementation' | 'experiment' | 'poc';

export interface SocialLink {
  id: string;
  label: string;
  handle: string;
  href: string;
}

export interface ProjectItem {
  id: string;
  index: string;
  title: string;
  kind: ProjectKind;
  pillars: PillarId[];
  stack: string[];
  concepts: string[];
  pipelineSteps: string[];
  note: string;
  observations?: string[];
  repoUrl?: string;
  liveUrl?: string;
  extraRepos?: { label: string; url: string }[];
  interactiveTarget?: {
    sectionId: string;
    tab?: 'ring' | 'k6' | 'tree';
    label: string;
  };
}

export interface PillarItem {
  id: PillarId;
  code: string;
  title: string;
  role: 'central' | 'foundation';
  headline: string;
  topics: string[];
}

export type TechTier = 'built' | 'worked' | 'exploring';

export interface TechGroup {
  tier: TechTier;
  label: string;
  description: string;
  items: string[];
}

export type CuriosityLens = 'past' | 'present' | 'universe';

export interface CuriositySubject {
  id: string;
  title: string;
  lens: CuriosityLens;
  icon:
  | 'landmark'
  | 'trending-up'
  | 'sigma'
  | 'orbit'
  | 'brain'
  | 'book-open'
  | 'globe'
  | 'lightbulb'
  | 'scroll-text'
  | 'film'
  | 'atom'
  | 'crown';
  topics: string[];
}

export interface RabbitHole {
  id: string;
  question: string;
  lens: CuriosityLens;
  relatedSubjects: string[];
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  lens: 'systems' | CuriosityLens;
  subject: string;
}

export interface ExplorationItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  path: string;
  tags: string[];
}

export const PROFILE = {
  name: 'Abhay Sachan',
  domain: 'abhaysachan.cv',
  education: 'Computer Science Engineering, IET Lucknow',
  tagline:
    'I ask "why?" until things hit first principles — then usually go build a proof of concept to see what breaks under load.',
  bio: 'Software engineer with a CSE background from IET Lucknow. Mostly drawn to backend systems, distributed design, AI agents, and low-level internals — plus finance, number theory, and random intellectual rabbit holes that have zero career ROI.',
  links: [
    {
      id: 'github',
      label: 'GitHub',
      handle: 'imabhaysachan20',
      href: 'https://github.com/imabhaysachan20',
    },
    {
      id: 'x',
      label: 'X',
      handle: '@imabhaysachan',
      href: 'https://x.com/imabhaysachan',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      handle: 'abhay-sachan',
      href: 'https://www.linkedin.com/in/abhay-sachan-629256269/',
    },
    {
      id: 'email',
      label: 'Email',
      handle: 'imabhaysachan@gmail.com',
      href: 'mailto:imabhaysachan@gmail.com',
    },
  ] satisfies SocialLink[],
  obsessions: [
    'Distributed systems and system design',
    'AI agents, agentic workflows, and MCP',
    'Tree algorithms, graph theory, and mathematical properties',
    'Understanding how systems behave under real-world load',
    'Financial markets, economics, and investing',
    'Mathematics — especially number theory and prime distributions',
  ],
};

export const PILLARS: PillarItem[] = [
  {
    id: 'backend',
    code: '01',
    title: 'Backend Engineering',
    role: 'central',
    headline: 'Node.js · PostgreSQL · Redis · APIs · Queues · Databases',
    topics: [
      'Express.js, middleware architecture, and REST APIs',
      'JWT, session management, auth flows, and rate limiting',
      'Background queues with BullMQ and Redis',
      'Presigned URL file upload systems (Supabase Storage / S3)',
      'PostgreSQL indexing, transactions, and connection pool tuning',
    ],
  },
  {
    id: 'distributed',
    code: '02',
    title: 'Distributed Systems & System Design',
    role: 'central',
    headline: 'Consistency · Replication · Sharding · Caching · Scalability',
    topics: [
      'Consistent hashing with virtual nodes & binary search lookup',
      'Nginx reverse proxies, PM2 clustering & systemd supervision',
      'k6 load testing, latency percentiles & bottleneck debugging',
      'Studying replication, partitioning, sharding & CAP theorem',
    ],
  },
  {
    id: 'ai',
    code: '03',
    title: 'AI & Agentic Engineering',
    role: 'central',
    headline: 'LLMs · RAG · Agents · MCP · Vector Databases · AWS Bedrock',
    topics: [
      'Strands Agents SDK, AWS Bedrock & AWS AgentCore',
      'Amazon Titan Text Embeddings V2 & ChromaDB vector retrieval',
      'Model Context Protocol (MCP) & agent tool calling',
      'Exploring Graph RAG, Text-to-SQL & local LLM inference',
    ],
  },
  {
    id: 'systems',
    code: '04',
    title: 'Systems Programming',
    role: 'foundation',
    headline: 'C/C++ · OS Internals · Concurrency · Linux · Memory Management',
    topics: [
      'C/C++ pointers, memory layout & manual memory management',
      'Win32 SetWindowsHookExW & Node.js N-API thread-safe callbacks',
      'Exploring Linux internals, syscalls, concurrency & kernel concepts',
      'Inspecting behavior with GDB, strace, perf & Wireshark',
    ],
  },
  {
    id: 'fullstack',
    code: '05',
    title: 'Full-Stack Development',
    role: 'foundation',
    headline: 'React · Next.js · TypeScript · Node.js · PostgreSQL',
    topics: [
      'React, Next.js App Router, SSR/CSR & TypeScript',
      'Real-time collaborative editing with Yjs & Liveblocks',
      'Electron desktop capture workflows',
      'Tailwind CSS, Prisma, Supabase, Clerk & Stripe',
    ],
  },
  {
    id: 'cs',
    code: '06',
    title: 'Computer Science & Mathematics',
    role: 'foundation',
    headline: 'DSA · Graph Theory · OS · DBMS · Networks · Number Theory',
    topics: [
      'Trees, BST/AVL, Heaps, DSU, Segment Trees & Fenwick Trees (BIT)',
      'Tree diameter, centroid, LCA, Dijkstra, topological sort & SCC',
      'Operating systems, DBMS internals, TCP/IP & compilers',
      'Number theory, combinatorics, probability & prime distributions',
    ],
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'url-shortener',
    index: '01',
    title: 'URL Shortener — System Design Experiment',
    kind: 'experiment',
    pillars: ['backend', 'distributed'],
    stack: ['Node.js', 'PostgreSQL', 'AWS EC2 (t3.micro)', 'Nginx', 'PM2', 'systemd', 'k6'],
    concepts: ['k6 load testing', 'PM2 clustering', 'DB connection pooling', 'Reverse proxy'],
    pipelineSteps: [
      'Deployed Node.js + PostgreSQL behind an Nginx reverse proxy on AWS EC2 (t3.micro)',
      'Managed worker processes via PM2 and systemd',
      'Ran k6 load sweeps across 10, 25, 50, and 100 virtual users (VUs)',
      'Profiled Node.js clustering vs PostgreSQL idle connection saturation',
    ],
    observations: [
      'At 100 VUs for 30s: ~6,496 req/s, avg 14.13 ms, median 10.88 ms, max 740.3 ms',
      'Discovered PM2 clustering did not scale linearly under load',
      'Tracked down excessive idle DB connections and tested 1 DB connection per Node worker',
    ],
    note: 'Built to take system design out of architecture diagrams and actually measure what breaks under load on a t3.micro.',
    interactiveTarget: {
      sectionId: 'engineering-lab',
      tab: 'k6',
      label: 'Inspect k6 run',
    },
  },
  {
    id: 'consistent-hashing',
    index: '02',
    title: 'Consistent Hashing — Node.js PoC',
    kind: 'poc',
    pillars: ['distributed', 'backend', 'cs'],
    stack: ['Node.js', 'JavaScript'],
    concepts: ['Hash ring', '100 virtual nodes/server', 'Upper-bound binary search', 'Key mapping'],
    pipelineSteps: [
      'Hash each physical server across 100 virtual node replicas onto the ring',
      'Keep virtual node positions sorted for O(log N) lookups',
      'Route any incoming key using a binary search upper-bound function with wrap-around',
      'Add or remove servers while minimizing key movement across the ring',
    ],
    note: 'Node.js proof-of-concept implementing a 100-replica-per-server hash ring and upper-bound binary search routing.',
    interactiveTarget: {
      sectionId: 'engineering-lab',
      tab: 'ring',
      label: 'Try live ring',
    },
  },
  {
    id: 'stealth-coding-assistant',
    index: '03',
    title: 'Stealth Coding Assistant',
    kind: 'implementation',
    pillars: ['ai', 'backend', 'fullstack'],
    stack: ['Electron', 'OpenAI Vision', 'Supabase Storage', 'Redis', 'BullMQ'],
    concepts: ['Presigned URLs', 'Queue-based workers', 'Base64 conversion', 'Vision inference'],
    pipelineSteps: [
      'Electron desktop app captures screen context as an image',
      'Uploads image directly using a Supabase Storage presigned URL',
      'Enqueues processing job into Redis via BullMQ',
      'Background worker downloads image, converts to Base64, and calls OpenAI Vision',
    ],
    note: 'Desktop capture coupled with an asynchronous Redis/BullMQ worker pipeline so multimodal inference stays off the client thread.',
  },
  {
    id: 'agentic-kb',
    index: '04',
    title: 'Agentic AI, RAG & Multi-Agent Experiments',
    kind: 'experiment',
    pillars: ['ai', 'backend'],
    stack: ['Strands Agents SDK', 'AWS Bedrock', 'Titan Embeddings V2', 'ChromaDB', 'MCP', 'AgentCore', 'FastAPI'],
    concepts: ['RAG', 'Multi-agent orchestration', 'Tool calling', 'Graph retrieval & Text-to-SQL'],
    pipelineSteps: [
      'Embed documents with Amazon Titan Text Embeddings V2 into ChromaDB (RAG-Agent)',
      'Coordinate multi-step workflows and graph flows via Strands Agents SDK & AWS Bedrock',
      'Deploy agent endpoints using FastAPI, Docker, and AWS AgentCore (deployagent)',
      'Experiment with MCP tools, session memory on S3, and Text-to-SQL patterns',
    ],
    note: 'Hands-on repository series exploring Strands Agents, RAG ingestion, multi-agent graph flows, and AgentCore deployment.',
    repoUrl: 'https://github.com/imabhaysachan20/learning-strands',
    extraRepos: [
      { label: 'multi-agent-orchestration', url: 'https://github.com/imabhaysachan20/multi-agent-orchestration' },
      { label: 'RAG-Agent', url: 'https://github.com/imabhaysachan20/RAG-Agent' },
      { label: 'deployagent', url: 'https://github.com/imabhaysachan20/deployagent' },
    ],
  },
  {
    id: 'pharma-sentry',
    index: '05',
    title: 'Pharma_Sentry — Pharmacovigilance AI Platform',
    kind: 'implementation',
    pillars: ['ai', 'backend'],
    stack: ['Python', 'AI Agents', 'openFDA', 'Backend API', 'Tests'],
    concepts: ['Adverse event intake', 'PII redaction', 'openFDA lookups', 'Clinical safety triage'],
    pipelineSteps: [
      'Automated adverse event intake pipeline in Python backend',
      'PII redaction pass before clinical evaluation',
      'openFDA drug label lookups paired with pharmasentry-agent triage',
    ],
    note: 'AI-powered pharmacovigilance platform for automated adverse event intake, PII redaction, openFDA label lookups, and clinical safety triage.',
    repoUrl: 'https://github.com/imabhaysachan20/Pharma_Sentry',
  },
  {
    id: 'windows-keyboard-hook',
    index: '06',
    title: 'Windows Low-Level Keyboard Hook',
    kind: 'experiment',
    pillars: ['systems', 'backend'],
    stack: ['C / C++', 'Windows API', 'Node.js N-API'],
    concepts: ['SetWindowsHookExW', 'Native Node.js Addons', 'Thread-safe callbacks', 'Win32 hooks'],
    pipelineSteps: [
      'C/C++ native addon installs a low-level Windows keyboard hook via SetWindowsHookExW',
      'Win32 hook captures OS-level key events on a native thread',
      'Thread-safe N-API callbacks marshal events safely across the V8/Node boundary',
      'JavaScript listeners react to native keyboard events in the Node event loop',
    ],
    note: 'Low-level systems experiment bridging the Windows API directly into Node.js through N-API thread-safe callbacks.',
  },
  {
    id: 'number-theory-lib',
    index: '07',
    title: 'Number-Theory-Library (C++)',
    kind: 'implementation',
    pillars: ['cs', 'systems'],
    stack: ['C++'],
    concepts: ['Number theory', 'Reusable C++ headers', 'Algorithmic math'],
    pipelineSteps: [
      'Organized reusable C++ number theory primitives under include/',
      'Paired implementations with worked examples under examples/',
    ],
    note: 'C++ number theory library reflecting ongoing curiosity around primes, modular arithmetic, and mathematical properties.',
    repoUrl: 'https://github.com/imabhaysachan20/Number-Theory-Library',
  },
  {
    id: 'collab-editor',
    index: '08',
    title: 'AI-Based Real-Time Collaborative Rich Text Editor',
    kind: 'implementation',
    pillars: ['fullstack', 'backend', 'ai'],
    stack: ['React', 'Node.js', 'TypeScript', 'Yjs', 'Liveblocks'],
    concepts: ['CRDT state sync', 'Real-time collaboration', 'Rich text editing'],
    pipelineSteps: [
      'React rich-text editor binds local edits to Yjs shared CRDT types',
      'Liveblocks + Node.js synchronize concurrent document updates and presence',
      'Conflict-free merges keep remote collaborators consistent in real time',
    ],
    note: 'Collaborative document editor exploring CRDT-backed concurrent editing with Yjs and Liveblocks.',
    repoUrl: 'https://github.com/imabhaysachan20/ai-rich-text-collaborative-editor',
    extraRepos: [
      { label: 'yjss (Yjs demo)', url: 'https://github.com/imabhaysachan20/yjss' },
    ],
  },
  {
    id: 'ecommerce-app',
    index: '09',
    title: 'E-commerce Store (Next.js + TypeScript)',
    kind: 'implementation',
    pillars: ['fullstack', 'backend'],
    stack: ['React / Next.js', 'TypeScript', 'Supabase', 'Prisma', 'Clerk', 'Stripe'],
    concepts: ['Full-stack TypeScript', 'Relational modeling', 'Auth boundaries', 'Checkout flow'],
    pipelineSteps: [
      'Next.js + TypeScript frontend handles catalog browsing and cart state',
      'Clerk manages user authentication and protected routes',
      'Prisma ORM models products and orders persisted on Supabase / PostgreSQL',
      'Stripe handles payment checkout',
    ],
    note: 'Full-stack TypeScript commerce build connecting Next.js, Prisma/Supabase, Clerk, and Stripe.',
    repoUrl: 'https://github.com/imabhaysachan20/e-commerce-store-nextjs-typescript',
    liveUrl: 'https://e-commerce-store-nextjs-typescript.vercel.app',
  },
  {
    id: 'finboard',
    index: '10',
    title: 'Finboard — Financial Dashboard',
    kind: 'implementation',
    pillars: ['fullstack'],
    stack: ['JavaScript', 'React / Next.js', 'Vercel'],
    concepts: ['Financial UI', 'Market data presentation', 'Responsive dashboard'],
    pipelineSteps: [
      'Built interactive financial dashboard interface',
      'Deployed live on Vercel',
    ],
    note: 'Financial dashboard experiment intersecting software engineering and market analysis.',
    repoUrl: 'https://github.com/imabhaysachan20/finboard',
    liveUrl: 'https://finboard-groww-assignment-rose.vercel.app',
  },
  {
    id: 'laserpen',
    index: '11',
    title: 'Laserpen — Global Laser Pen Utility',
    kind: 'experiment',
    pillars: ['fullstack', 'systems'],
    stack: ['JavaScript'],
    concepts: ['Desktop / screen utility', 'Open-source tooling'],
    pipelineSteps: [
      'Open-source global laser pen utility project in JavaScript',
    ],
    note: 'Open-source global laser pen utility project.',
    repoUrl: 'https://github.com/imabhaysachan20/laserpen',
  },
];

export const TECH_TIERS: TechGroup[] = [
  {
    tier: 'built',
    label: 'Built with',
    description: 'Technologies used directly when building applications and systems.',
    items: [
      'React',
      'Next.js',
      'TypeScript',
      'JavaScript',
      'Node.js',
      'Express',
      'PostgreSQL',
      'MongoDB',
      'Prisma',
      'Supabase',
      'Redis',
      'C++',
      'Python',
      'Electron',
      'Docker',
      'AWS EC2',
      'Nginx',
      'Git',
    ],
  },
  {
    tier: 'worked',
    label: 'Worked with',
    description: 'Tools used in experiments, PoCs, integrations, or specific subsystems.',
    items: [
      'Java',
      'Firebase',
      'Firestore',
      'Clerk',
      'Stripe',
      'Cloudinary',
      'BullMQ',
      'Yjs',
      'Liveblocks',
      'AWS S3',
      'AWS IAM',
      'AWS Bedrock',
      'Strands SDK',
      'AgentCore',
      'ChromaDB',
      'Titan Embeddings',
      'k6',
      'Wireshark',
      'PM2',
      'systemd',
      'Vercel',
      'Cloudflare Workers',
      'Databricks',
    ],
  },
  {
    tier: 'exploring',
    label: 'Exploring',
    description: 'Active rabbit holes and deeper internals currently being studied.',
    items: [
      'MCP',
      'Multi-agent systems',
      'Advanced RAG',
      'Graph RAG',
      'Graph databases',
      'Text-to-SQL agents',
      'Kafka',
      'Linux internals',
      'Kernel programming',
      'Low-level systems programming',
      'Local LLM inference',
      'Advanced distributed systems',
      'Concurrency',
      'OS internals',
    ],
  },
];

export const CURIOSITY_LENSES: {
  id: CuriosityLens;
  label: string;
  subtitle: string;
}[] = [
    {
      id: 'past',
      label: 'Understanding the past',
      subtitle: 'History, civilizations, wars, and economic evolution',
    },
    {
      id: 'present',
      label: 'Understanding the present',
      subtitle: 'Markets, businesses, geopolitics, and human behaviour',
    },
    {
      id: 'universe',
      label: 'Understanding the universe',
      subtitle: 'Mathematics, physics, philosophy, and fundamental science',
    },
  ];

export const CURIOSITY_SUBJECTS: CuriositySubject[] = [
  {
    id: 'math',
    title: 'Mathematics',
    lens: 'universe',
    icon: 'sigma',
    topics: [
      'Riemann Hypothesis & prime number distribution',
      'Ramanujan and mathematical conjectures',
      'Number theory, combinatorics & graph theory',
      'Probability, expected value & mathematical paradoxes',
    ],
  },
  {
    id: 'finance',
    title: 'Economics & Finance',
    lens: 'present',
    icon: 'trending-up',
    topics: [
      'Overnight MIBOR, US Treasury yields & bond markets',
      'Interest rates, monetary policy & global economic systems',
      'Stock market analysis, compounding & long-term wealth creation',
      'Corporate financial statements, working capital, cash flows & valuation',
    ],
  },
  {
    id: 'philosophy',
    title: 'Philosophy & First Principles',
    lens: 'universe',
    icon: 'book-open',
    topics: [
      'Understanding mathematical truth & how knowledge is established',
      'First-principles reasoning — asking "why?" rather than memorizing',
      'Epistemology, logic, skepticism & abstract questions',
      'Consciousness, free will & thought experiments',
    ],
  },
  {
    id: 'physics',
    title: 'Physics & Astronomy',
    lens: 'universe',
    icon: 'orbit',
    topics: [
      'Gravitational waves',
      'Astrophysics, cosmology & scientific discoveries',
      'Quantum mechanics & the nature of time',
      'Unsolved scientific problems',
    ],
  },
  {
    id: 'history',
    title: 'History & Civilizations',
    lens: 'past',
    icon: 'landmark',
    topics: [
      'Roman Empire, Ancient Greece & Egyptian Civilization',
      'Indian History, Medieval History & forgotten empires',
      'Rise and fall of civilizations & history of money and trade',
      'Military history, World Wars & alternate history',
    ],
  },
  {
    id: 'psychology',
    title: 'Psychology & Decision-Making',
    lens: 'present',
    icon: 'brain',
    topics: [
      'Cognitive biases & behavioral economics',
      'Why markets and groups behave irrationally',
      'Psychology of money, habits & learning',
      'Human decision-making under uncertainty',
    ],
  },
  {
    id: 'geopolitics',
    title: 'Geopolitics',
    lens: 'present',
    icon: 'globe',
    topics: [
      'International relations & global power dynamics',
      'Superpower competition, sanctions & energy politics',
      'Geography, borders, natural resources & national economies',
    ],
  },
  {
    id: 'entrepreneurship',
    title: 'Entrepreneurship & Business',
    lens: 'present',
    icon: 'lightbulb',
    topics: [
      'Building products & understanding business fundamentals',
      'Company building, corporate strategy & market dynamics',
      'Venture capital, private equity & business ownership',
    ],
  },
  {
    id: 'game-theory',
    title: 'Game Theory',
    lens: 'present',
    icon: 'crown',
    topics: [
      'Strategic incentives & multi-agent coordination',
      'Expected value & decision theory under risk',
      'The economics of conflict and cooperation',
    ],
  },
  {
    id: 'literature',
    title: 'Essays & Reading',
    lens: 'past',
    icon: 'scroll-text',
    topics: [
      'Philosophy, historical non-fiction & economic literature',
      'Intellectual biographies & interdisciplinary essays',
      'Popular science & long-form writing',
    ],
  },
  {
    id: 'storytelling',
    title: 'Documentaries & Media',
    lens: 'past',
    icon: 'film',
    topics: [
      'History documentaries & long-form storytelling',
      'Science communication & financial education',
      'Internet culture & digital media',
    ],
  },
  {
    id: 'science',
    title: 'Science & Discovery',
    lens: 'universe',
    icon: 'atom',
    topics: [
      'Unsolved conjectures & limits of human knowledge',
      'Ancient engineering & lost civilizations',
      'How scientific understanding compounds over centuries',
    ],
  },
];

export const RABBIT_HOLES: RabbitHole[] = [
  {
    id: 'rh-1',
    question: 'Why do primes distribute the way they do — and what does the Riemann Hypothesis really say?',
    lens: 'universe',
    relatedSubjects: ['Mathematics', 'Philosophy & First Principles'],
  },
  {
    id: 'rh-2',
    question: 'How do Overnight MIBOR, US Treasury yields, and central bank rates ripple through real businesses?',
    lens: 'present',
    relatedSubjects: ['Economics & Finance', 'Geopolitics'],
  },
  {
    id: 'rh-3',
    question: 'Working capital, cash flows, and why profitable-looking companies can still run out of cash',
    lens: 'present',
    relatedSubjects: ['Economics & Finance', 'Entrepreneurship & Business'],
  },
  {
    id: 'rh-4',
    question: 'Origins of money — how shared trust scaled across empires and trade routes',
    lens: 'past',
    relatedSubjects: ['History & Civilizations', 'Economics & Finance'],
  },
  {
    id: 'rh-5',
    question: 'How mathematical truth differs from empirical science — and how knowledge gets established',
    lens: 'universe',
    relatedSubjects: ['Philosophy & First Principles', 'Mathematics', 'Science & Discovery'],
  },
  {
    id: 'rh-6',
    question: 'Why markets behave irrationally even when individual actors think they are optimizing',
    lens: 'present',
    relatedSubjects: ['Psychology & Decision-Making', 'Economics & Finance', 'Game Theory'],
  },
  {
    id: 'rh-7',
    question: 'Gravitational waves — how we measure ripples smaller than a proton across space-time',
    lens: 'universe',
    relatedSubjects: ['Physics & Astronomy', 'Science & Discovery'],
  },
  {
    id: 'rh-8',
    question: 'How empires collapse and why institutions decay slowly, then all at once',
    lens: 'past',
    relatedSubjects: ['History & Civilizations', 'Geopolitics'],
  },
];

export const BOOKSHELF: BookItem[] = [
  {
    id: 'bk-gombrich',
    title: 'A Little History of the World',
    author: 'E.H. Gombrich',
    lens: 'past',
    subject: 'History & Civilizations',
  },
  {
    id: 'bk-sophie',
    title: "Sophie's World",
    author: 'Jostein Gaarder',
    lens: 'universe',
    subject: 'Philosophy & First Principles',
  },
  {
    id: 'bk-alex-xu',
    title: 'System Design Interview',
    author: 'Alex Xu',
    lens: 'systems',
    subject: 'Distributed Systems',
  },
  {
    id: 'bk-psych-money',
    title: 'The Psychology of Money',
    author: 'Morgan Housel',
    lens: 'present',
    subject: 'Economics & Finance',
  },
  {
    id: 'bk-frankl',
    title: "Man's Search for Meaning",
    author: 'Viktor E. Frankl',
    lens: 'universe',
    subject: 'Philosophy & Psychology',
  },
];

export const EXPLORATIONS: ExplorationItem[] = [
  {
    id: 'centeroid',
    title: 'Tree centroid',
    subtitle: 'Balance & decomposition',
    description:
      'Interactive tree simulation exploring Prüfer sequences, random attachment, lopsided trees, even-split (2 centroids), and caterpillar spines.',
    path: '/explorations/centeroid/index.html',
    tags: ['Tree centroid', 'Prüfer sequence', 'Decomposition'],
  },
  {
    id: 'diameter_tree',
    title: 'Tree diameter',
    subtitle: 'Graph simulation',
    description:
      'Random tree generator and diameter simulation across Prüfer, attachment, bounded-degree (max 3), and caterpillar topologies.',
    path: '/explorations/diameter_tree/index.html',
    tags: ['Tree diameter', 'Graph simulation', '3D string view'],
  },
  {
    id: 'tree_offset',
    title: 'Deterministic Tree Walk',
    subtitle: 'Branching factor, bias & node probabilities',
    description:
      'Interactive walk simulator exploring downward vs undirected walks, tree depth, branching bias, and per-node probability distributions.',
    path: '/explorations/tree_offset/index.html',
    tags: ['Random walk', 'Probability', 'Tree depth'],
  },
];
