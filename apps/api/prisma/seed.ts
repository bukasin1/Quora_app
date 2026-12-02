import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const DEMO_PASSWORD = 'Password123';
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

const CATEGORIES = [
  ['technology', 'Technology', 'Software, hardware and the internet'],
  ['science', 'Science', 'Physics, biology, space and research'],
  ['health', 'Health', 'Fitness, nutrition and wellbeing'],
  ['education', 'Education', 'Learning, teaching and careers'],
  ['entertainment', 'Entertainment', 'Film, music, games and books'],
  ['investing', 'Investing', 'Personal finance and markets'],
  ['others', 'Others', 'Everything else'],
] as const;

const USERS = [
  ['demo', 'Demo User', 'demo@quorum.dev', 'Curious about everything. This is the demo account.'],
  [
    'amaka',
    'Amaka Eze',
    'amaka@quorum.dev',
    'Frontend engineer in Lagos. React, TypeScript and a11y.',
  ],
  ['tunde', 'Tunde Bakare', 'tunde@quorum.dev', 'Backend developer, Postgres enthusiast.'],
  ['zainab', 'Zainab Musa', 'zainab@quorum.dev', 'Physiotherapist and weekend runner.'],
  ['kofi', 'Kofi Mensah', 'kofi@quorum.dev', 'Index-fund investor. Reads too many finance blogs.'],
] as const;

type Seed = {
  author: string;
  category: string;
  title: string;
  body: string;
  age: number;
  answers: { author: string; body: string; votes: string[]; accepted?: boolean }[];
  votes: string[];
};

const QUESTIONS: Seed[] = [
  {
    author: 'demo',
    category: 'technology',
    title: 'When should I reach for TanStack Query instead of useEffect for fetching?',
    body: 'I keep writing `useEffect` + `useState` to load data and end up handling loading, errors and refetching myself. At what point is a data-fetching library worth it?',
    age: 2,
    votes: ['amaka', 'tunde', 'kofi'],
    answers: [
      {
        author: 'amaka',
        body: 'Almost immediately. TanStack Query gives you:\n\n- caching and de-duplication of identical requests\n- background refetching when the window regains focus\n- loading and error states out of the box\n- mutations that can invalidate or optimistically update the cache\n\nA hand-rolled `useEffect` also has race conditions when props change quickly, which the library handles for you.',
        votes: ['demo', 'tunde', 'zainab'],
        accepted: true,
      },
      {
        author: 'tunde',
        body: 'If the data is server state (it lives in your API), use a query library. If it is purely client state such as a modal being open, plain React state is fine.',
        votes: ['kofi'],
      },
    ],
  },
  {
    author: 'tunde',
    category: 'technology',
    title: 'Is it safe to store a JWT in localStorage?',
    body: 'Many tutorials put the token in `localStorage`. Others say to use cookies. What are the trade-offs?',
    age: 5,
    votes: ['amaka', 'demo'],
    answers: [
      {
        author: 'amaka',
        body: 'Anything in `localStorage` can be read by any script on the page, so a single XSS bug leaks the token. An `HttpOnly`, `Secure`, `SameSite=Lax` cookie cannot be read by JavaScript. Pair it with CSRF protection (SameSite already covers most cases) and you are in a much better place.',
        votes: ['tunde', 'demo', 'kofi'],
      },
    ],
  },
  {
    author: 'zainab',
    category: 'health',
    title: 'How many rest days per week does a beginner runner need?',
    body: 'I started running three months ago and my knees ache after consecutive days.',
    age: 1,
    votes: ['demo'],
    answers: [
      {
        author: 'kofi',
        body: 'Most beginner plans use 3–4 running days with at least one rest day between hard runs. Knee pain that persists is worth getting checked by a physio.',
        votes: ['zainab'],
      },
    ],
  },
  {
    author: 'kofi',
    category: 'investing',
    title: 'What is the difference between an index fund and an ETF?',
    body: '',
    age: 8,
    votes: ['tunde', 'zainab', 'demo', 'amaka'],
    answers: [
      {
        author: 'tunde',
        body: 'An index fund is defined by its strategy (tracking an index); an ETF is defined by its wrapper (it trades on an exchange like a stock). Many ETFs are index funds, but mutual-fund index funds are priced once a day while ETFs trade throughout the day.',
        votes: ['kofi', 'demo'],
        accepted: true,
      },
    ],
  },
  {
    author: 'amaka',
    category: 'science',
    title: 'Why is the sky blue but sunsets are red?',
    body: 'I know it has something to do with scattering but I have never understood why the colour changes.',
    age: 3,
    votes: ['zainab', 'kofi'],
    answers: [],
  },
  {
    author: 'demo',
    category: 'education',
    title: 'What is the most effective way to learn a new programming language?',
    body: 'Tutorials, books, or building projects straight away?',
    age: 0.2,
    votes: [],
    answers: [],
  },
  {
    author: 'zainab',
    category: 'entertainment',
    title: 'Which African novels would you recommend to a new reader?',
    body: '',
    age: 6,
    votes: ['amaka'],
    answers: [
      {
        author: 'demo',
        body: '*Things Fall Apart* by Chinua Achebe, *Half of a Yellow Sun* by Chimamanda Ngozi Adichie, and *Homegoing* by Yaa Gyasi are all great places to start.',
        votes: ['zainab', 'amaka'],
      },
    ],
  },
];

async function main() {
  // Reset only the demo content so the seed can be re-run safely.
  const demoEmails = USERS.map((u) => u[2]);
  await prisma.user.deleteMany({ where: { email: { in: [...demoEmails] } } });

  for (const [index, [slug, name, description]] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { slug },
      create: { slug, name, description, position: index },
      update: { name, description, position: index },
    });
  }
  const categories = Object.fromEntries(
    (await prisma.category.findMany()).map((c) => [c.slug, c.id]),
  );

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const users: Record<string, string> = {};
  for (const [username, name, email, bio] of USERS) {
    const user = await prisma.user.create({
      data: {
        username,
        name,
        email,
        bio,
        passwordHash,
        emailVerifiedAt: daysAgo(30),
        createdAt: daysAgo(30),
      },
    });
    users[username] = user.id;
  }

  for (const q of QUESTIONS) {
    const createdAt = daysAgo(q.age);
    const question = await prisma.question.create({
      data: {
        title: q.title,
        body: q.body,
        categoryId: categories[q.category]!,
        authorId: users[q.author]!,
        createdAt,
        score: q.votes.length,
        answerCount: q.answers.length,
        votes: { create: q.votes.map((u) => ({ userId: users[u]!, value: 1 })) },
      },
    });
    for (const [i, a] of q.answers.entries()) {
      const answer = await prisma.answer.create({
        data: {
          body: a.body,
          questionId: question.id,
          authorId: users[a.author]!,
          createdAt: new Date(createdAt.getTime() + (i + 1) * 3_600_000),
          score: a.votes.length,
          votes: { create: a.votes.map((u) => ({ userId: users[u]!, value: 1 })) },
        },
      });
      if (a.accepted) {
        await prisma.question.update({
          where: { id: question.id },
          data: { acceptedAnswerId: answer.id },
        });
      }
    }
  }

  console.log(`Seeded demo data. Log in with demo@quorum.dev / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
