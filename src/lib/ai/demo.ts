// Placeholder AI used when no API key is configured, so every feature can be clicked through.

const T = {
  en: {
    intro: (t: string, k: string) => `Few topics come up in conversations as often as ${t.toLowerCase()}. Yet most of what we read about ${k || "it"} is either too vague to act on or too technical to enjoy. This guide sits in between: practical, honest and short enough to finish with your coffee.`,
    h: ["Why it matters now", "What most people get wrong", "A simple way to start", "What to expect after a month"],
    p: [
      "The context has changed faster than our habits. Tools are cheaper, expectations are higher, and the gap between people who adapt and people who wait is widening every quarter.",
      "The biggest mistake is treating it as a one-time project. It works far better as a small weekly routine — fifteen focused minutes beat a lost weekend.",
      "Pick one outcome you care about, measure where you are today, and change a single variable. Write down what happened. Repeat next week.",
      "You won't see a revolution. You will see fewer bad days, clearer decisions and a growing list of things that simply work.",
    ],
    outro: "Start small, stay curious, and give yourself permission to iterate. That's the whole secret.",
    note: "(Demo text — connect an AI key for real content.)",
  },
  nl: {
    intro: (t: string, k: string) => `Weinig onderwerpen komen zo vaak terug als ${t.toLowerCase()}. Toch is het meeste wat we over ${k || "dit onderwerp"} lezen te vaag om mee te werken of te technisch om leuk te zijn. Deze gids zit daar precies tussenin.`,
    h: ["Waarom het nu belangrijk is", "Wat de meeste mensen fout doen", "Een eenvoudige manier om te beginnen", "Wat je na een maand kunt verwachten"],
    p: [
      "De wereld verandert sneller dan onze gewoontes. Tools worden goedkoper, verwachtingen hoger, en de kloof tussen wie zich aanpast en wie afwacht groeit elk kwartaal.",
      "De grootste fout is het als eenmalig project zien. Het werkt veel beter als kleine wekelijkse routine — vijftien geconcentreerde minuten zijn beter dan een verloren weekend.",
      "Kies één resultaat dat je belangrijk vindt, meet waar je nu staat en verander één ding. Schrijf op wat er gebeurde. Herhaal volgende week.",
      "Je ziet geen revolutie. Wel minder slechte dagen, duidelijkere beslissingen en een groeiende lijst dingen die gewoon werken.",
    ],
    outro: "Begin klein, blijf nieuwsgierig en geef jezelf ruimte om bij te sturen. Dat is het hele geheim.",
    note: "(Demotekst — koppel een AI-sleutel voor echte inhoud.)",
  },
  fr: {
    intro: (t: string, k: string) => `Peu de sujets reviennent aussi souvent que ${t.toLowerCase()}. Pourtant, la plupart de ce qu'on lit sur ${k || "le sujet"} est soit trop vague pour agir, soit trop technique pour être agréable. Ce guide se situe entre les deux.`,
    h: ["Pourquoi c'est important maintenant", "Ce que la plupart des gens font mal", "Une façon simple de commencer", "À quoi s'attendre après un mois"],
    p: [
      "Le contexte change plus vite que nos habitudes. Les outils sont moins chers, les attentes plus élevées, et l'écart entre ceux qui s'adaptent et ceux qui attendent se creuse.",
      "La plus grosse erreur est de le traiter comme un projet ponctuel. Une petite routine hebdomadaire fonctionne bien mieux — quinze minutes concentrées valent mieux qu'un week-end perdu.",
      "Choisissez un résultat qui compte pour vous, mesurez votre point de départ et changez une seule variable. Notez ce qui s'est passé. Recommencez la semaine suivante.",
      "Pas de révolution en vue, mais moins de mauvais jours, des décisions plus claires et une liste croissante de choses qui fonctionnent.",
    ],
    outro: "Commencez petit, restez curieux et autorisez-vous à ajuster. C'est tout le secret.",
    note: "(Texte de démo — connectez une clé IA pour un vrai contenu.)",
  },
} as const;

type L = keyof typeof T;
const lang = (l?: string): L => (l === "nl" || l === "fr" ? l : "en");

function articleMarkdown(a: Record<string, string>) {
  const t = T[lang(a.language)];
  const topic = a.topic || "Writing better content";
  const parts = [`# ${topic}`, "", t.intro(topic, a.keyword ?? ""), ""];
  const sections = a.outline ? a.outline.split("\n").map((s) => s.replace(/^[-#*\d.\s]+/, "").trim()).filter(Boolean) : t.h;
  sections.forEach((h, i) => parts.push(`## ${h}`, "", t.p[i % t.p.length], ""));
  parts.push(`> ${t.outro}`, "", `*${t.note}*`);
  return parts.join("\n");
}

function outline(a: Record<string, string>) {
  const t = T[lang(a.language)];
  return t.h.map((h) => `- ${h}`).join("\n");
}

export async function* demoStream(kind: string, args: Record<string, string>) {
  const text = kind === "outline" ? outline(args) : articleMarkdown(args);
  const tokens = text.split(/(\s+)/);
  for (const tok of tokens) {
    await new Promise((r) => setTimeout(r, 8));
    yield tok;
  }
}

export function demoComplete(kind: string, a: Record<string, string>): string {
  const l = lang(a.language);
  const text = a.text ?? "";
  switch (kind) {
    case "transform": {
      const action = a.action;
      if (action === "shorten") return text.split(/(?<=[.!?])\s+/).slice(0, Math.max(1, Math.ceil(text.split(/(?<=[.!?])\s+/).length / 2))).join(" ");
      if (action === "expand") return `${text} ${T[l].p[0]}`;
      if (action === "translate") return `[${(a.target ?? "en").toUpperCase()} demo] ${text}`;
      if (action === "grammar") return text.replace(/\s+/g, " ").replace(/\bi\b/g, "I").trim();
      return `${text} ${T[l].note}`;
    }
    case "rewrite-sentences": {
      const sentences: string[] = JSON.parse(a.sentences ?? "[]");
      return JSON.stringify(sentences.map((s) => ({ original: s, rewritten: demoRephrase(s, l) })));
    }
    case "meta": {
      const title = a.title || "Untitled story";
      const base = title.replace(/[^\p{L}\p{N}\s]/gu, "").trim();
      return JSON.stringify({
        titles: [title, `${base}: A Practical Guide`, `What Nobody Tells You About ${base}`, `${base} in 5 Simple Steps`, `Why ${base} Matters in 2027`],
        subtitle: T[l].p[0].split(".")[0] + ".",
        metaDescription: `${base} — ${T[l].p[2]}`.slice(0, 155),
        slug: base.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60),
        tags: ["Writing", "Productivity", "Guide", "Tips", "Lifestyle"],
        faq: [
          { q: `What is ${base}?`, a: T[l].p[0] },
          { q: "How do I get started?", a: T[l].p[2] },
          { q: "How long until I see results?", a: T[l].p[3] },
        ],
      });
    }
    case "translate-article":
      return JSON.stringify({
        title: `[${(a.target ?? "").toUpperCase()}] ${a.title ?? ""}`,
        subtitle: a.subtitle ? `[${(a.target ?? "").toUpperCase()}] ${a.subtitle}` : "",
        content: `<p><em>${T[lang(a.target)].note}</em></p>${a.content ?? ""}`,
      });
    case "alt":
      return a.prompt ? a.prompt.slice(0, 120) : "Illustration for the article";
    default:
      return text;
  }
}

const SWAP: Record<string, string> = {
  happily: "cheerfully", eating: "enjoying", drinking: "sipping", like: "just as", normal: "ordinary", human: "person",
  wonder: "ask yourself", whether: "if", former: "earlier", shocked: "stunned", after: "following", cheaper: "more affordable",
  higher: "greater", gap: "distance", widening: "growing", every: "each", quarter: "season", simply: "just", discovered: "found",
  replace: "swap", favourite: "beloved", favorite: "beloved", expensive: "costly", mysterious: "odd", rethink: "reconsider",
  important: "essential", because: "since", quickly: "fast", often: "frequently", really: "truly", many: "plenty of", most: "the majority of",
  is: "remains", are: "remain", very: "highly", big: "large", small: "little", good: "solid", bad: "poor", start: "begin", help: "support",
};

/** Demo-only paraphraser: reorders clauses and swaps common words so overlap drops. Real AI does a full rewrite. */
function demoRephrase(s: string, l: string) {
  const end = /[.!?…]$/.test(s) ? s.slice(-1) : ".";
  const body = s.replace(/[.!?…]$/, "");
  let clauses = body.split(/,\s*/);
  if (clauses.length > 1) clauses = [...clauses.slice(1), clauses[0]];
  let out = clauses.join(", ");
  if (l === "en") out = out.replace(/\b([A-Za-z]+)\b/g, (w) => {
    const r = SWAP[w.toLowerCase()];
    return r ? (w[0] === w[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r) : w;
  });
  else out = out.split(" ").reverse().slice(0, 3).reverse().join(" ") + " — " + out.split(" ").slice(0, -3).join(" ");
  return out.charAt(0).toUpperCase() + out.slice(1) + end;
}
