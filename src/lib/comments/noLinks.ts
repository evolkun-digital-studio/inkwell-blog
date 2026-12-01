const COUNTRY_TLDS = `
ac ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz
ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh es et eu fi fj fk fm fo fr
ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo
jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr
ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro
rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st su sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt
tv tw tz ua ug uk um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw
`;

const GENERIC_TLDS = `
academy agency app art asia auto baby band bank bar beauty best bid bio biz blog blue bo book boutique build business
buy cafe cam camp capital care careers cash casino center chat cheap church city claims cleaning click clinic cloud club dev
co coach codes coffee college community company computer consulting contact cool coop country coupon courses credit
creditcard crypto cz design digital direct directory discount doctor dog download education email energy engineer
engineering entertainment equipment estate events exchange expert exposed express fail faith family fans farm fashion
finance financial fit fitness flights florist flowers fm football forsale foundation fun furniture futbol fyi gallery
game games garden gay gent gift gifts gives glass global gold golf graphics green group guide guru hair hamburg health
healthcare help hiphop hockey holdings holiday home homes horse hospital host hosting house icu immo immobilien in
industries info ink institute insure international investments jobs juntos kaufen kids kim kitchen land lawyer lease
legal life lifeinsurance lighting limited limo link live llc loan loans ltd luxury maison management market marketing
markets mba media memorial men menu mobi moda moe money mortgage movie museum music name navy network news ninja
observer one online partners parts party pay pet photography photos pictures pink pizza place plumbing plus poker
press productions properties property pub racing realestate realty recipes red rehab reisen rent rentals repair report
restaurant review reviews rip rocks room run saas sale salon save school science services shoes shop shopping show
singles site ski social software solar solutions space sport sports store stream studio style supplies support surf
com net org systems tax taxi team tech technology tel tennis theater theatre tickets tips tires today tools top tours town
toys trade training travel university uno vacations ventures vet video villas vision vodka vote voting voyage watch
web website wiki win wine work works world wow xxx xyz yoga you zone
`;

const TLD_SET = new Set(`${COUNTRY_TLDS} ${GENERIC_TLDS}`.toLowerCase().split(/\s+/).filter(Boolean));
const TLD_PATTERN = [...TLD_SET].sort((a, b) => b.length - a.length).join("|");
const NATURAL_WORDS = new Set("a an and are as at be but by can for from i if in is it me my of on or our so the this to we with you your".split(" "));
const TECH_WORDS = new Set("angular babel bun deno eslint express jquery next node npm nuxt python react script typescript vite vue webpack".split(" "));
const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const DOMAIN_RE = new RegExp(
  `(?:^|[^a-z0-9@_-])((?:${LABEL}\\.)+(${TLD_PATTERN}))(?::\\d{1,5})?(?:[/?#][^\\s<>()]*)?(?![a-z0-9-])`,
  "i",
);
const OBFUSCATED_DOMAIN_RE = new RegExp(
  `(?:^|[^a-z0-9@_-])(${LABEL})(?:\\s+(?:dot|period)\\s+${LABEL})*\\s+(?:dot|period)\\s+(${TLD_PATTERN})(?::\\d{1,5})?(?:[/?#][^\\s<>()]*)?(?![a-z0-9-])`,
  "i",
);
const EMAIL_RE = /(?:^|[^a-z0-9._%+-])[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}(?:$|[^a-z0-9-])/i;
const IPV4_RE = /(?:^|[^\d.])(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?:$|[^\d.])/;
const IPV6_RE = /(?:^|[\s[(])(?:[a-f\d]{0,4}:){2,}[a-f\d:]{2,}(?:%[a-z\d]+)?(?:\]|$|[\s),])/i;
const SCHEME_RE = /(?:^|[^a-z0-9])(?:h\s*t\s*t\s*p\s*s?|f\s*t\s*p|w\s*s?s?|f\s*i\s*l*e|m\s*a\s*i\s*l\s*t\s*o|t\s*e\s*l|j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t|d\s*a\s*t\s*a)\s*:/i;
const OBFUSCATED_SCHEME_RE = /(?:^|[^a-z0-9])h\s*x\s*x\s*p\s*s?\s*:/i;
const SPACED_SCHEME_WORD_RE = /\b(?:h\s+t\s+t\s+p\s*s?|f\s+t\s+p|w\s+s\s+s?)\b/i;
const TECH_WORD_RE = new RegExp(`\\b(?:${[...TECH_WORDS].join("|")})\\.(?:js|ts|py)\\b`, "gi");

function normalize(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "")
    .replace(/[．。｡․﹒·]/g, ".")
    .replace(/&#(?:0*46|x0*2e);|&period;/gi, ".")
    .replace(/&#(?:0*58|x0*3a);|&colon;/gi, ":")
    .replace(/\[\s*\.\s*\]|\(\s*\.\s*\)|\{\s*\.\s*\}/g, ".")
    .replace(/\s*\.\s*/g, ".")
    .toLowerCase();
}

/**
 * Returns a detected link-like fragment, or null when the text contains no link.
 * The conservative TLD matcher deliberately checks domains without requiring a URL scheme.
 */
export function findLink(text: string): string | null {
  if (/<\s*\/?\s*a\b[^>]*>|(?:href|src)\s*=|\[[^\]]+\]\s*\([^)]*\)/i.test(text)) return "link markup";

  const normalized = normalize(text);
  if (SCHEME_RE.test(normalized) || OBFUSCATED_SCHEME_RE.test(normalized) || SPACED_SCHEME_WORD_RE.test(normalized)) return "URL scheme";
  if (/\bwww\./i.test(normalized)) return "www address";
  if (EMAIL_RE.test(normalized)) return "email address";
  if (IPV4_RE.test(normalized) || IPV6_RE.test(normalized)) return "IP address";
  const obfuscatedDomain = OBFUSCATED_DOMAIN_RE.exec(normalized);
  if (obfuscatedDomain && !NATURAL_WORDS.has(obfuscatedDomain[1].toLowerCase())) return obfuscatedDomain[0].trim();

  const withoutTechWords = normalized.replace(TECH_WORD_RE, " ");
  const match = DOMAIN_RE.exec(withoutTechWords);
  return match?.[1] ?? null;
}
