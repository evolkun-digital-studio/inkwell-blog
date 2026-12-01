import type { Lang, PageKey, SitePage } from "./schema";

/**
 * Starting text for the editable pages. Admins change everything in Admin → Pages;
 * this is only inserted when a page does not exist yet.
 */
type Seed = Omit<SitePage, "id" | "updatedAt" | "updatedBy">;
const L = (en: string, nl: string, fr: string) => ({ en, nl, fr });
const none = L("", "", "");
const site = () => process.env.NEXT_PUBLIC_SITE_NAME || "PlaySphereWorld";
const noValues: Record<Lang, { title: string; text: string }[]> = { en: [], nl: [], fr: [] };
const contact = { email: null, phone: null, address: null, mapEmbedUrl: null };

export const DEFAULT_PAGES: Record<PageKey, Seed> = {
  about: {
    title: L("A slower kind of reading.", "Een rustiger manier van lezen.", "Une lecture plus lente."),
    intro: L(
      "We're a small, independent team writing about the things that make everyday life a little richer.",
      "We zijn een klein, onafhankelijk team dat schrijft over wat het dagelijks leven net wat rijker maakt.",
      "Nous sommes une petite équipe indépendante qui écrit sur ce qui rend la vie de tous les jours un peu plus riche.",
    ),
    content: L(
      `<h2>Our mission</h2><p>${site()} is a free place to read. No accounts, no paywall, no noise — just carefully made stories in English, Dutch and French.</p><p>We publish fewer pieces, and we take our time with each one: we check our facts, credit our sources and write in our own words.</p>`,
      `<h2>Onze missie</h2><p>${site()} is een gratis plek om te lezen. Geen accounts, geen betaalmuur, geen ruis — alleen zorgvuldig gemaakte verhalen in het Engels, Nederlands en Frans.</p><p>We publiceren minder, en we nemen voor elk stuk de tijd: we controleren feiten, vermelden bronnen en schrijven in onze eigen woorden.</p>`,
      `<h2>Notre mission</h2><p>${site()} est un endroit gratuit pour lire. Pas de compte, pas de paywall, pas de bruit — seulement des histoires soignées en anglais, néerlandais et français.</p><p>Nous publions moins, et nous prenons notre temps pour chaque texte : nous vérifions les faits, citons nos sources et écrivons avec nos propres mots.</p>`,
    ),
    metaTitle: L("About us", "Over ons", "À propos"),
    metaDescription: L(
      "Meet the small, independent team behind the stories — what we write about and why reading here is always free.",
      "Maak kennis met het kleine, onafhankelijke team achter de verhalen — waarover we schrijven en waarom lezen hier altijd gratis is.",
      "Découvrez la petite équipe indépendante derrière nos histoires — nos sujets et pourquoi la lecture est toujours gratuite ici.",
    ),
    values: {
      en: [
        { title: "Free for everyone", text: "Every story is open to every reader. No sign-up, ever." },
        { title: "Written with care", text: "Original writing, checked facts and credited sources." },
        { title: "Three languages", text: "Stories for readers in English, Dutch and French." },
        { title: "Quiet by design", text: "No ads, no trackers, no pop-ups between you and the page." },
      ],
      nl: [
        { title: "Gratis voor iedereen", text: "Elk verhaal is open voor elke lezer. Nooit registreren." },
        { title: "Met zorg geschreven", text: "Originele teksten, gecontroleerde feiten en vermelde bronnen." },
        { title: "Drie talen", text: "Verhalen voor lezers in het Engels, Nederlands en Frans." },
        { title: "Bewust rustig", text: "Geen advertenties, trackers of pop-ups tussen jou en de pagina." },
      ],
      fr: [
        { title: "Gratuit pour tous", text: "Chaque histoire est ouverte à chaque lecteur. Jamais d'inscription." },
        { title: "Écrit avec soin", text: "Des textes originaux, des faits vérifiés et des sources citées." },
        { title: "Trois langues", text: "Des histoires pour les lecteurs en anglais, néerlandais et français." },
        { title: "Calme par principe", text: "Ni publicité, ni traceurs, ni pop-ups entre vous et la page." },
      ],
    },
    ...contact,
  },
  "privacy-policy": {
    title: L("Privacy policy", "Privacybeleid", "Politique de confidentialité"),
    intro: L(
      "What we collect when you read, like, comment or write to us — and what we don't.",
      "Wat we verzamelen als je leest, liket, reageert of ons schrijft — en wat niet.",
      "Ce que nous collectons lorsque vous lisez, aimez, commentez ou nous écrivez — et ce que nous ne collectons pas.",
    ),
    content: L(
      `<h2>Reading is anonymous</h2><p>You never need an account. We don't use advertising or analytics trackers.</p><h2>Cookies and local storage</h2><p>We set one functional cookie with a random ID so you can like a story once. Your theme choice and saved stories are kept only in your own browser.</p><h2>Comments</h2><p>When you comment we store the name and text you enter. Comments are shown after an editor approves them.</p><h2>Contact form</h2><p>Messages sent through the contact form (name, email address, subject and message) are stored so our team can reply. We delete them when they are no longer needed.</p><h2>Images and embeds</h2><p>Some photos are served by image providers such as Unsplash, Pexels or Pixabay, and the contact page may show a map. These services can see your IP address when your browser loads them.</p><h2>Your rights</h2><p>You can ask us to see, correct or delete any personal data we hold about you. Use the contact page and we'll respond within 30 days.</p>`,
      `<h2>Lezen is anoniem</h2><p>Je hebt nooit een account nodig. We gebruiken geen advertentie- of analysetrackers.</p><h2>Cookies en lokale opslag</h2><p>We plaatsen één functionele cookie met een willekeurige ID, zodat je een verhaal één keer kunt liken. Je themakeuze en bewaarde verhalen blijven alleen in je eigen browser.</p><h2>Reacties</h2><p>Als je reageert, bewaren we de naam en tekst die je invult. Reacties verschijnen nadat een redacteur ze heeft goedgekeurd.</p><h2>Contactformulier</h2><p>Berichten via het contactformulier (naam, e-mailadres, onderwerp en bericht) bewaren we zodat ons team kan antwoorden. We verwijderen ze als ze niet meer nodig zijn.</p><h2>Afbeeldingen en embeds</h2><p>Sommige foto's komen van aanbieders als Unsplash, Pexels of Pixabay, en de contactpagina kan een kaart tonen. Deze diensten zien je IP-adres wanneer je browser ze laadt.</p><h2>Je rechten</h2><p>Je kunt ons vragen je persoonsgegevens in te zien, te corrigeren of te verwijderen. Gebruik de contactpagina; we antwoorden binnen 30 dagen.</p>`,
      `<h2>La lecture est anonyme</h2><p>Vous n'avez jamais besoin de compte. Nous n'utilisons ni publicité ni traceurs d'analyse.</p><h2>Cookies et stockage local</h2><p>Nous déposons un seul cookie fonctionnel avec un identifiant aléatoire pour que vous puissiez aimer une histoire une fois. Votre thème et vos histoires enregistrées restent dans votre navigateur.</p><h2>Commentaires</h2><p>Lorsque vous commentez, nous enregistrons le nom et le texte saisis. Les commentaires s'affichent après validation par un éditeur.</p><h2>Formulaire de contact</h2><p>Les messages envoyés via le formulaire (nom, e-mail, sujet et message) sont conservés pour que l'équipe puisse répondre. Nous les supprimons lorsqu'ils ne sont plus nécessaires.</p><h2>Images et contenus intégrés</h2><p>Certaines photos sont servies par Unsplash, Pexels ou Pixabay, et la page de contact peut afficher une carte. Ces services voient votre adresse IP lorsque votre navigateur les charge.</p><h2>Vos droits</h2><p>Vous pouvez demander à consulter, corriger ou supprimer vos données personnelles. Écrivez-nous via la page de contact ; nous répondons sous 30 jours.</p>`,
    ),
    metaTitle: L("Privacy policy", "Privacybeleid", "Politique de confidentialité"),
    metaDescription: L(
      "How we handle your data: anonymous reading, one functional cookie, comments, the contact form and your rights.",
      "Hoe we met je gegevens omgaan: anoniem lezen, één functionele cookie, reacties, het contactformulier en je rechten.",
      "Comment nous traitons vos données : lecture anonyme, un cookie fonctionnel, commentaires, formulaire de contact et vos droits.",
    ),
    values: noValues,
    ...contact,
  },
  disclaimer: {
    title: L("Disclaimer", "Disclaimer", "Avertissement"),
    intro: L(
      "Please read this before acting on anything you find here.",
      "Lees dit voordat je iets doet met wat je hier leest.",
      "Merci de lire ceci avant d'agir sur la base de nos contenus.",
    ),
    content: L(
      `<h2>For information only</h2><p>Our stories are written to inform and inspire. They are not professional medical, legal or financial advice. Talk to a qualified professional about your own situation.</p><h2>Accuracy</h2><p>We work hard to get things right and correct mistakes when we find them, but we can't guarantee that every detail is complete or up to date.</p><h2>Writing tools</h2><p>Our editors sometimes use AI tools to help draft, translate or check articles. Every published story is reviewed by a person.</p><h2>External links</h2><p>We link to other websites for context. We're not responsible for their content or privacy practices.</p><h2>Translations</h2><p>When a story exists in several languages, small differences can occur. The original language version is leading.</p>`,
      `<h2>Alleen ter informatie</h2><p>Onze verhalen zijn bedoeld om te informeren en te inspireren. Ze zijn geen professioneel medisch, juridisch of financieel advies. Bespreek je eigen situatie met een deskundige.</p><h2>Juistheid</h2><p>We doen ons best om alles correct te hebben en verbeteren fouten zodra we ze vinden, maar we kunnen niet garanderen dat elk detail volledig of actueel is.</p><h2>Schrijfhulpmiddelen</h2><p>Onze redacteuren gebruiken soms AI-hulpmiddelen bij het schrijven, vertalen of controleren. Elk gepubliceerd verhaal wordt door een mens nagekeken.</p><h2>Externe links</h2><p>We linken naar andere websites voor context. We zijn niet verantwoordelijk voor hun inhoud of privacybeleid.</p><h2>Vertalingen</h2><p>Als een verhaal in meerdere talen bestaat, kunnen kleine verschillen voorkomen. De versie in de oorspronkelijke taal is leidend.</p>`,
      `<h2>À titre informatif</h2><p>Nos histoires visent à informer et à inspirer. Elles ne constituent pas un conseil médical, juridique ou financier. Consultez un professionnel qualifié pour votre situation.</p><h2>Exactitude</h2><p>Nous faisons de notre mieux et corrigeons les erreurs dès que nous les trouvons, sans pouvoir garantir que chaque détail soit complet ou à jour.</p><h2>Outils d'écriture</h2><p>Nos éditeurs utilisent parfois des outils d'IA pour rédiger, traduire ou vérifier. Chaque histoire publiée est relue par une personne.</p><h2>Liens externes</h2><p>Nous renvoyons vers d'autres sites pour le contexte. Nous ne sommes pas responsables de leur contenu ni de leur politique de confidentialité.</p><h2>Traductions</h2><p>Lorsqu'une histoire existe en plusieurs langues, de petites différences peuvent apparaître. La version d'origine fait foi.</p>`,
    ),
    metaTitle: L("Disclaimer", "Disclaimer", "Avertissement"),
    metaDescription: L(
      "Our stories are for information only — not professional advice. Read how we handle accuracy, AI tools, links and translations.",
      "Onze verhalen zijn alleen ter informatie — geen professioneel advies. Lees hoe we omgaan met juistheid, AI, links en vertalingen.",
      "Nos histoires sont informatives — pas un conseil professionnel. Exactitude, outils d'IA, liens et traductions : nos principes.",
    ),
    values: noValues,
    ...contact,
  },
  "contact-info": {
    title: L("Say hello", "Zeg hallo", "Dites bonjour"),
    intro: L(
      "A question, a correction or a story idea? We read every message.",
      "Een vraag, een correctie of een verhaalidee? We lezen elk bericht.",
      "Une question, une correction ou une idée d'histoire ? Nous lisons chaque message.",
    ),
    content: L(
      "<p>We usually reply within two working days. For corrections, please include the link to the story.</p>",
      "<p>We antwoorden meestal binnen twee werkdagen. Voeg bij een correctie de link naar het verhaal toe.</p>",
      "<p>Nous répondons généralement sous deux jours ouvrés. Pour une correction, indiquez le lien de l'histoire.</p>",
    ),
    metaTitle: L("Contact", "Contact", "Contact"),
    metaDescription: L(
      "Get in touch with our editorial team — questions, corrections and story ideas are always welcome.",
      "Neem contact op met de redactie — vragen, correcties en verhaalideeën zijn altijd welkom.",
      "Contactez notre rédaction — questions, corrections et idées d'histoires sont toujours les bienvenues.",
    ),
    values: noValues,
    ...contact,
  },
};

export const EMPTY_LOCALIZED = none;
