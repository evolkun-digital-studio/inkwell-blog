import type { DB } from "./index";
import { hashPassword } from "../lib/password";

type SeedPost = {
  slug: string; locale: "en" | "nl" | "fr"; group?: string; title: string; subtitle: string;
  author: string; pub?: string; cover: string; tags: string; featured?: boolean;
  staff?: boolean; claps: number; daysAgo: number; body: string[];
};

const p = (paras: string[]) =>
  paras.map((x) => (x.startsWith("<") ? x : `<p>${x}</p>`)).join("\n");

/** 
 * The first admin of an empty database. Override with ADMIN_LOGIN / ADMIN_PASSWORD in .env;
 * the login ID and password can be changed later in Admin → My account.
 */
export const FIRST_ADMIN = {
  username: "admin", name: "Site Admin", bio: "Runs this publication.",
  email: (process.env.ADMIN_LOGIN || "inkwell@admin").toLowerCase(),
  password: process.env.ADMIN_PASSWORD || "admin@123123",
};

/** Bylines for the demo articles (they are owned by the admin account; no extra logins are created). */
const SEED_BYLINES: Record<string, string> = {
  leila: "Leila Drouby", jaroslaw: "Jaroslaw Wasowski", sanne: "Sanne de Vries", camille: "Camille Laurent", matt: "Matt Lillywhite",
};

const SEED_PUBS = [
  { slug: "second-nature", name: "Second Nature", description: "Making health our second nature — without forgetting our first.", color: "#4E6B44" },
  { slug: "the-daily-draft", name: "The Daily Draft", description: "Short essays on writing, work and the web.", color: "#3B5BDB" },
  { slug: "patterns", name: "Patterns & Proofs", description: "Math, logic and the beauty of a good proof.", color: "#C2410C" },
];

const L = (en: string, nl: string, fr: string) => ({ en, nl, fr });
/** Demo categories (shared by all languages). Keyed by the first tag of each demo post. */
const SEED_CATEGORIES = [
  { slug: "health", icon: "leaf", color: "#4E6B44", tags: ["Lifestyle", "Gezondheid", "Santé"],
    name: L("Health & Food", "Gezondheid & voeding", "Santé & alimentation"),
    description: L("Small, honest changes for everyday wellbeing.", "Kleine, eerlijke veranderingen voor elke dag.", "De petits changements honnêtes pour le quotidien.") },
  { slug: "technology", icon: "cpu", color: "#4A3F6B", tags: ["AI", "IA"],
    name: L("Technology", "Technologie", "Technologie"),
    description: L("How new tools are changing work and life.", "Hoe nieuwe technologie werk en leven verandert.", "Comment les nouveaux outils changent le travail et la vie.") },
  { slug: "writing", icon: "feather", color: "#B9763A", tags: ["Writing"],
    name: L("Writing", "Schrijven", "Écriture"),
    description: L("The craft of putting words on a page.", "Het ambacht van woorden op papier.", "L'art de poser les mots sur la page.") },
  { slug: "science", icon: "sigma", color: "#5E5385", tags: ["Math"],
    name: L("Science & Puzzles", "Wetenschap & puzzels", "Sciences & énigmes"),
    description: L("Curious questions and elegant answers.", "Nieuwsgierige vragen en elegante antwoorden.", "Questions curieuses et réponses élégantes.") },
  { slug: "home-work", icon: "home", color: "#6B8F5E", tags: ["Werk"],
    name: L("Home & Work", "Wonen & werk", "Maison & travail"),
    description: L("Living and working well in small spaces.", "Goed wonen en werken op weinig ruimte.", "Bien vivre et travailler dans de petits espaces.") },
  { slug: "culture-travel", icon: "map", color: "#C08A3E", tags: ["Steden", "Voyage"],
    name: L("Culture & Travel", "Cultuur & reizen", "Culture & voyage"),
    description: L("Places, people and the stories between them.", "Plekken, mensen en de verhalen ertussen.", "Des lieux, des gens et les histoires entre eux.") },
];

const POSTS: SeedPost[] = [
  {
    slug: "i-became-a-nutritionist-and-stopped-eating-these-5-foods", locale: "en", group: "nutrition-5",
    title: "I Became a Nutritionist and Immediately Stopped Eating These 5 Foods",
    subtitle: "Five cheap swaps for bread, oil, milk, sauce, and meat updated my diet after nutrition school.",
    author: "leila", pub: "second-nature", cover: "/seed/cover-1.svg", tags: "Lifestyle,Health,Fitness,Nutrition,Wellness",
    staff: true, claps: 3000, daysAgo: 20,
    body: [
      "Nobody warned me that studying nutrition would turn grocery shopping into a full-time investigation.",
      "One day, you're happily eating your bread, drinking your milk, and frying your potatoes like a normal human being. Then you wonder whether your former self is shocked after nutrition school. The bread? Suspicious. Seed oils? Under investigation. The milk, sauces and meat? Suddenly, they all needed to explain themselves.",
      "But I didn't replace my favourite foods with expensive powders, mysterious green drinks, or anything that costs more than my electricity bill. I simply discovered five cheap swaps that made me rethink what I was eating every day.",
      "<h2>1. I swapped wheat bread with chickpea bread</h2>",
      "Chickpea flour is cheap, filling and higher in protein and fibre. A simple batter of chickpea flour, water, olive oil and salt bakes into a soft flatbread in twenty minutes.",
      "<h2>2. I swapped refined oils for olive oil</h2>",
      "Not because seed oils are poison — the evidence there is far more nuanced than social media suggests — but because olive oil made my home cooking simpler and tastier.",
      "<blockquote>Small, boring changes beat dramatic, temporary ones. Every single time.</blockquote>",
      "<h2>3. I swapped jarred sauces for a five-minute tomato base</h2>",
      "Most jarred sauces hide a surprising amount of sugar. A tin of tomatoes, garlic and a pinch of salt does the same job for less.",
      "The point isn't perfection. It's noticing what's on your plate and choosing, a little more often, what actually serves you.",
    ],
  },
  {
    slug: "ai-skills-before-2027", locale: "en", group: "ai-skills",
    title: "Learn These 5 AI Skills Before 2027",
    subtitle: "Grab your competitive advantage while everyone else is still copy-pasting prompts.",
    author: "jaroslaw", cover: "/seed/cover-2.svg", tags: "AI,Productivity,Careers,Technology",
    featured: true, claps: 1200, daysAgo: 18,
    body: [
      "For two decades, we measured a developer's value by how fast they could turn an idea into working code — and that measure has just stopped mattering.",
      "If you're using an AI assistant today, you know the feeling: code appears in minutes, but verification, integration and accountability for what the machine wrote eat up the rest of the day.",
      "<h2>1. Writing specifications, not prompts</h2>",
      "The best results come from people who can describe the outcome precisely: constraints, edge cases, and what 'done' looks like.",
      "<h2>2. Reviewing at speed</h2>",
      "Reading code critically is now the bottleneck. Train yourself to spot what is missing, not just what is wrong.",
      "<h2>3. Orchestrating agents</h2>",
      "Running several AI agents in parallel is becoming normal. The skill is splitting work so their outputs fit back together.",
      "<blockquote>This isn't less work — it's different work.</blockquote>",
      "In the next ten minutes, you'll see exactly how it's changing, which skills now decide careers, which don't — and how to start.",
    ],
  },
  {
    slug: "how-i-can-tell-you-are-secretly-using-chatgpt", locale: "en",
    title: "Here's How I Can Tell You're Secretly Using ChatGPT",
    subtitle: "The biggest giveaways aren't vocabulary or sentence structure.",
    author: "matt", pub: "the-daily-draft", cover: "/seed/cover-3.svg", tags: "Writing,AI,Content",
    claps: 12100, daysAgo: 60,
    body: [
      "Everyone thinks the tell is the word 'delve'. It isn't.",
      "The real giveaway is that the writing has no point of view. It summarises, balances, and concludes — but never risks anything.",
      "<h2>Specificity is the fingerprint of a human</h2>",
      "Real writers mention the café they were sitting in, the exact number on the invoice, the colleague who disagreed. AI-generated drafts float above details.",
      "Use AI to draft, by all means. Then put yourself back in: your stories, your numbers, your opinion. That's what readers come for.",
    ],
  },
  {
    slug: "if-x-to-the-x-equals-49", locale: "en",
    title: "If x^x = 49, then x = ?",
    subtitle: "In school mathematics, the unknown usually appears in one place. But in x^x = 49, x appears both as the base and the exponent.",
    author: "jaroslaw", pub: "patterns", cover: "/seed/cover-4.svg", tags: "Math,Education,Puzzles",
    staff: true, claps: 2000, daysAgo: 82,
    body: [
      "This is a classic entrance-exam puzzle, and it looks harmless until you try to isolate x.",
      "Taking logarithms gives x·ln(x) = ln(49). There is no algebraic way to solve this — you need the Lambert W function or a numerical method.",
      "<h2>A quick numerical estimate</h2>",
      "3^3 = 27 and 4^4 = 256, so x is between 3 and 4. Try 3.3: 3.3^3.3 ≈ 51.4. Try 3.28: about 49.4. So x ≈ 3.276.",
      "Sometimes the most useful mathematical skill is knowing when to stop looking for an exact formula.",
    ],
  },
  // Dutch
  {
    slug: "ik-werd-voedingsdeskundige-en-stopte-met-deze-5-producten", locale: "nl", group: "nutrition-5",
    title: "Ik werd voedingsdeskundige en stopte meteen met deze 5 producten",
    subtitle: "Vijf goedkope vervangers voor brood, olie, melk, saus en vlees na mijn opleiding.",
    author: "leila", pub: "second-nature", cover: "/seed/cover-1.svg", tags: "Gezondheid,Voeding,Lifestyle",
    staff: true, claps: 840, daysAgo: 19,
    body: [
      "Niemand had me gewaarschuwd dat een studie voeding van boodschappen doen een fulltime onderzoek zou maken.",
      "Ik verving mijn favoriete producten niet door dure poeders of mysterieuze groene drankjes. Ik ontdekte vijf goedkope ruilmiddelen die mijn kijk op mijn dagelijkse eten veranderden.",
      "<h2>1. Tarwebrood werd kikkererwtenbrood</h2>",
      "Kikkererwtenmeel is goedkoop, vullend en rijk aan eiwit en vezels. Water, olijfolie en zout erbij — en in twintig minuten heb je een zacht platbrood.",
      "<blockquote>Kleine, saaie veranderingen winnen het altijd van grote, tijdelijke.</blockquote>",
      "Het gaat niet om perfectie. Het gaat erom dat je opmerkt wat er op je bord ligt.",
    ],
  },
  {
    slug: "thuiswerken-in-een-klein-appartement", locale: "nl",
    title: "Thuiswerken in een klein appartement: wat echt werkt",
    subtitle: "Geen extra kamer? Met deze vier keuzes werd mijn woonkamer een rustige werkplek.",
    author: "sanne", cover: "/seed/cover-5.svg", tags: "Werk,Wonen,Productiviteit",
    featured: true, claps: 430, daysAgo: 7,
    body: [
      "Toen ik in 2020 thuis begon te werken, was mijn bureau de eettafel. Vier jaar later heb ik nog steeds geen werkkamer — maar wel een werkplek die werkt.",
      "<h2>Licht eerst, meubels later</h2>",
      "Zet je bureau haaks op het raam. Je ogen worden minder moe en je hebt geen schittering op je scherm.",
      "<h2>Een ritueel om af te sluiten</h2>",
      "Ik klap mijn laptop dicht en leg hem in een la. Klinkt simpel, maar het scheidt werk en thuis beter dan elke app.",
      "Een klein huis vraagt om duidelijke keuzes. Dat blijkt eigenlijk een voordeel.",
    ],
  },
  {
    slug: "waarom-nederlanders-zo-graag-fietsen", locale: "nl",
    title: "Waarom fietsen in Nederland nooit uit de mode raakt",
    subtitle: "Het is geen nostalgie — het is slimme stadsplanning.",
    author: "sanne", cover: "/seed/cover-6.svg", tags: "Steden,Mobiliteit,Cultuur",
    claps: 290, daysAgo: 30,
    body: [
      "Buitenlandse vrienden vragen me vaak waarom iedereen hier fietst, zelfs in de regen.",
      "Het antwoord is eenvoudig: we hebben het makkelijker gemaakt om te fietsen dan om te rijden. Vrijliggende fietspaden, slimme verkeerslichten en enorme fietsenstallingen bij stations.",
      "<blockquote>Gedrag volgt infrastructuur.</blockquote>",
      "Wie zijn stad fietsvriendelijker wil maken, hoeft geen cultuur te veranderen — alleen de straat.",
    ],
  },
  // French
  {
    slug: "devenue-nutritionniste-j-ai-arrete-ces-5-aliments", locale: "fr", group: "nutrition-5",
    title: "Devenue nutritionniste, j'ai immédiatement arrêté ces 5 aliments",
    subtitle: "Cinq alternatives bon marché pour le pain, l'huile, le lait, la sauce et la viande.",
    author: "leila", pub: "second-nature", cover: "/seed/cover-1.svg", tags: "Santé,Nutrition,Lifestyle",
    staff: true, claps: 960, daysAgo: 19,
    body: [
      "Personne ne m'avait prévenue que des études de nutrition transformeraient les courses en véritable enquête.",
      "Je n'ai pas remplacé mes aliments préférés par des poudres hors de prix. J'ai simplement trouvé cinq échanges bon marché qui ont changé ma façon de manger.",
      "<h2>1. Le pain de blé remplacé par du pain de pois chiches</h2>",
      "La farine de pois chiches est économique, rassasiante et riche en protéines. Avec de l'eau, de l'huile d'olive et du sel, on obtient une galette moelleuse en vingt minutes.",
      "<blockquote>Les petits changements ennuyeux battent toujours les grands changements temporaires.</blockquote>",
      "Le but n'est pas la perfection, mais l'attention portée à ce qu'il y a dans l'assiette.",
    ],
  },
  {
    slug: "cinq-competences-ia-avant-2027", locale: "fr", group: "ai-skills",
    title: "5 compétences en IA à maîtriser avant 2027",
    subtitle: "Prenez de l'avance pendant que les autres copient-collent encore des prompts.",
    author: "camille", cover: "/seed/cover-2.svg", tags: "IA,Carrière,Technologie",
    featured: true, claps: 510, daysAgo: 12,
    body: [
      "Pendant vingt ans, on a mesuré la valeur d'un développeur à sa vitesse d'écriture du code. Cette mesure vient de perdre son sens.",
      "<h2>1. Écrire des spécifications, pas des prompts</h2>",
      "Les meilleurs résultats viennent de ceux qui décrivent précisément le résultat attendu : contraintes, cas limites, définition du « terminé ».",
      "<h2>2. Relire vite et bien</h2>",
      "La relecture critique est devenue le goulot d'étranglement. Apprenez à repérer ce qui manque, pas seulement ce qui est faux.",
      "<blockquote>Ce n'est pas moins de travail — c'est un autre travail.</blockquote>",
    ],
  },
  {
    slug: "lyon-capitale-gastronomique", locale: "fr",
    title: "Lyon, capitale gastronomique : au-delà des bouchons",
    subtitle: "Une nouvelle génération de chefs réinvente la cuisine lyonnaise sans la trahir.",
    author: "camille", cover: "/seed/cover-6.svg", tags: "Voyage,Cuisine,Culture",
    claps: 220, daysAgo: 40,
    body: [
      "On vient à Lyon pour les quenelles et le saucisson brioché. On y revient pour ce qui se passe dans les petites cuisines de la Croix-Rousse.",
      "Les jeunes chefs y travaillent les produits de la région avec une légèreté nouvelle : moins de crème, plus de légumes, mais toujours la même générosité.",
      "<blockquote>La tradition n'est pas un musée, c'est une recette qu'on continue d'écrire.</blockquote>",
      "Réservez tôt, venez avec appétit, et laissez-vous surprendre.",
    ],
  },
];

export function readingTimeOf(html: string) {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export async function seedIfEmpty(db: DB) {
  if ((await db.users.countDocuments({}, { limit: 1 })) > 0) return;
  await seed(db);
}

export async function seed(db: DB) {
  const now = new Date();
  const id = () => crypto.randomUUID();
  const adminId = id();
  const a = FIRST_ADMIN;
  await db.users.insertOne({ _id: adminId, avatar: null, createdAt: now, username: a.username, name: a.name, email: a.email, bio: a.bio, role: "admin", passwordHash: hashPassword(a.password) });
  const pubIds: Record<string, string> = {};
  for (const pb of SEED_PUBS) {
    const _id = id();
    await db.publications.insertOne({ _id, ...pb });
    pubIds[pb.slug] = _id;
  }
  const catByTag = new Map<string, string>();
  for (const [i, c] of SEED_CATEGORIES.entries()) {
    const _id = id();
    const { tags, ...rest } = c;
    await db.categories.insertOne({ _id, ...rest, coverImage: null, coverAlt: null, order: i, createdAt: now, updatedAt: now });
    for (const t of tags) catByTag.set(t, _id);
  }
  const day = 86400000;
  for (const post of POSTS) {
    const content = p(post.body);
    const publishedAt = new Date(Date.now() - post.daysAgo * day);
    const postId = id();
    const likes = Math.round(post.claps / 12);
    await db.posts.insertOne({
      _id: postId,
      slug: post.slug, locale: post.locale, translationGroupId: post.group ?? null, title: post.title, subtitle: post.subtitle, content,
      coverImage: post.cover, coverAlt: post.title, coverCredit: null, status: "published",
      contentType: post.featured ? "guide" : post.pub ? "journal" : "newsroom", categoryId: catByTag.get(post.tags.split(",")[0]) ?? null, byline: SEED_BYLINES[post.author] ?? null,
      isFeatured: !!post.featured, isStaffPick: !!post.staff, originalityScore: 100,
      readingTime: Math.max(readingTimeOf(content), 4), metaTitle: null, metaDescription: null, focusKeyword: null,
      tags: post.tags, likes, views: post.claps * 7,
      publishedAt, scheduledAt: null, deletedAt: null, createdAt: publishedAt, updatedAt: publishedAt,
      authorId: adminId, publicationId: post.pub ? pubIds[post.pub] : null,
    });
    // anonymous demo likes, so recounting after a real like keeps the seeded totals
    if (likes) await db.likes.insertMany(Array.from({ length: likes }, (_, i) => ({ _id: id(), visitorId: `seed-${postId}-${i}`, postId, createdAt: publishedAt })));
  }
  await db.activity.insertOne({ _id: id(), userId: adminId, action: "seeded demo content", targetId: null, targetTitle: null, createdAt: now });
}
