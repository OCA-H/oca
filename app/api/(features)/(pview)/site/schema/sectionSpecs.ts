// What each editable section of the site holds, in one place: the server validates saves against
// these specs, and the admin panel builds its forms from them. To make another section editable,
// add its spec here, its defaults in services/siteDefaults.ts, and read it where the page renders.
// No server-only imports: the admin panel (a client component) imports this file too.
// The About, Gallery, Directory and OCA Connect pages' sections are in pageSections.ts, merged in below.

import { PAGE_SECTION_KEYS, PAGE_SECTION_SPECS } from "./pageSections";

export type FieldType = "text" | "textarea" | "image" | "video" | "file" | "link" | "select" | "number" | "email" | "emails";

/** What a "file" field takes: a PDF, or an MP3 recording. */
export type FileKindName = "document" | "audio";

/** Shows a field or list only while another field of the same entry has this value, e.g. a post's kind is "video". */
export interface ShowWhen {
  field: string;
  equals: string;
}

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Longest text accepted, or the largest number. */
  max?: number;
  /** Smallest number accepted. */
  min?: number;
  /** Numbers only: refuse fractions. */
  integer?: boolean;
  hint?: string;
  placeholder?: string;
  /** Select choices; `icon` names an admin panel icon shown beside the label when `segmented`. */
  options?: { value: string; label: string; icon?: string }[];
  /** Selects only: show the choices side by side as buttons, for a choice that shapes the rest of the form. */
  segmented?: boolean;
  /** "third": a third of the row, so three short fields sit side by side. Default: half (text areas, images: whole). */
  size?: "third";
  /** Starts a new block of the editor under this heading, for sections with many fields. */
  heading?: string;
  /** Only shown, checked (required included) and saved while this holds; otherwise saved empty. */
  showWhen?: ShowWhen;
  /** "file" fields only: what may be uploaded. Default: a PDF. */
  fileKind?: FileKindName;
}

/** A repeating group inside a section: event cards, notices, posts. */
export interface ListSpec {
  key: string;
  label: string;
  /** "Event", "Notice": what one entry is called in the editor. */
  itemLabel: string;
  /** The field that names an entry in the collapsed list. */
  titleField: string;
  hint?: string;
  min: number;
  max: number;
  fields: FieldSpec[];
  /** Lists inside each entry, e.g. an album's photos. One level deep: these have no lists of their own. */
  lists?: ListSpec[];
  /** For a list inside an entry: only shown, checked and saved while this holds; otherwise saved empty. */
  showWhen?: ShowWhen;
  /** Drawn inside the block of fields with this heading (the section's, or its entry's), instead of after them all. */
  inBlock?: string;
  /** "grid": photo tiles, several uploaded at once, for lists of an image and short text fields. Default: folding entries. */
  layout?: "grid";
}

export interface SectionSpec {
  key: SiteSectionKey;
  /** Which group of the admin menu the section is under. */
  page: "home" | "about" | "gallery" | "events" | "directory" | "connect" | "membership" | "settings";
  label: string;
  description: string;
  /** Where the section sits on its page, for "View on site". Settings that are not on a page have none. */
  href?: string;
  fields: FieldSpec[];
  lists: ListSpec[];
}

export const SITE_SECTION_KEYS = {
  homeTicker: "home.ticker",
  homeEvents: "home.events",
  homeNotices: "home.notices",
  homeSpotlight: "home.spotlight",
  homeHangout: "home.hangout",
  homeSocial: "home.social",
  homeGallery: "home.gallery",
  aboutCommittee: "about.committee",
  eventsDinner: "events.dinner",
  eventsGolf: "events.golf",
  eventsLunch: "events.lunch",
  eventsSports: "events.sports",
  membershipFee: "membership.fee",
  settingsEmails: "settings.emails",
  settingsContact: "settings.contact",
  ...PAGE_SECTION_KEYS,
} as const;

export type SiteSectionKey = (typeof SITE_SECTION_KEYS)[keyof typeof SITE_SECTION_KEYS];

/** A section's saved content: plain fields, plus one array per list. */
export type SectionValue = string | number;
export type SectionItem = { [key: string]: SectionValue | SectionItem[] };
export type SectionData = Record<string, SectionValue | SectionItem[]>;

// ---------- Home page content, as the sections render it ----------

export interface HomeTickerItem {
  /** The bold start of the line, e.g. "New notice:". */
  label: string;
  text: string;
}

/** The scrolling "● LIVE" strip under the hero. Today's birthdays are added to it automatically. */
export interface HomeTickerContent {
  badge: string;
  items: HomeTickerItem[];
}

export interface HomeEventItem {
  image: string;
  imageAlt: string;
  dateChip: string;
  caption: string;
  date: string;
  title: string;
  desc: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface HomeEventsContent {
  eyebrow: string;
  title: string;
  intro: string;
  items: HomeEventItem[];
}

/** The icon beside a key detail on a notice's own page. */
export type NoticeFactIcon = "cal" | "pin" | "vote" | "doc" | "people";

/** A key detail on a notice's own page: "When", "Sunday, 30 November 2025 · 10:30 am". */
export interface HomeNoticeFact {
  icon: NoticeFactIcon;
  label: string;
  text: string;
}

/** A PDF attached to a notice. */
export interface HomeNoticeDocument {
  /** The PDF's address. */
  file: string;
  /** "Balance sheet, 31 March 2026"; empty: "The notice (PDF)", or "Document 2" among several. */
  title: string;
  /** Its Download button's text; empty: "Download the notice", or "Download" among several. */
  label: string;
}

export interface HomeNoticeItem {
  image: string;
  imageAlt: string;
  date: string;
  title: string;
  /** "NOTICE", "MINUTES", "LETTER": the tag on its card on the Newsletters page. */
  tag: string;
  // The notice's own page, /news/<slug>. Notices saved before it existed have none of these,
  // so the page reads every one of them as possibly missing (see the news helper).
  /** The end of its address; empty: made from the title. */
  slug?: string;
  /** "Election, Accounts": more tags beside `tag` on its page. */
  extraTags?: string;
  /** A line about it, for search engines and link previews. */
  summary?: string;
  /** Paragraphs, separated by blank lines; **bold** and *italics* allowed. */
  body?: string;
  facts?: HomeNoticeFact[];
  /** The agenda, one item per line. */
  agenda?: string;
  /** "Santosh Kalyani (Batch of 1990), President, OCA 2023–25". */
  sign?: string;
  /** The button at the end of its page, to `href`. */
  actionLabel?: string;
  href: string;
  /** The PDFs attached to it, each shown on its page with its own Download button. */
  documents?: HomeNoticeDocument[];
}

export interface HomeNoticesContent {
  eyebrow: string;
  title: string;
  intro: string;
  updatedLabel: string;
  items: HomeNoticeItem[];
}

export interface HomeSpotlightContent {
  eyebrow: string;
  title: string;
  intro: string;
  image: string;
  imageAlt: string;
  pill: string;
  headline: string;
  body: string;
  linkLabel: string;
  linkHref: string;
}

export interface HomeHangoutPhoto {
  image: string;
  imageAlt: string;
}

export interface HomeHangoutPost {
  type: "photo" | "video";
  /** Photo posts: one or more photos, shown as a slideshow inside the card. */
  images: HomeHangoutPhoto[];
  /** Video posts: the uploaded video's address. */
  video: string;
  /**
   * Video posts: the cover picture shown until the video is played, so the video itself downloads
   * only for visitors who press play. Taken from the video when it is uploaded; empty on posts saved before.
   */
  poster: string;
  /** Video posts: how long the video runs, e.g. "2:14". */
  duration: string;
  name: string;
  batch: string;
  caption: string;
  time: string;
}

export interface HomeHangoutContent {
  eyebrow: string;
  title: string;
  intro: string;
  highlight: string;
  posts: HomeHangoutPost[];
}

export interface HomeCause {
  status: "featured" | "muted";
  image: string;
  imageAlt: string;
  badge: string;
  title: string;
  desc: string;
  /** Code of the fund whose paid contributions fill the bar; empty matches the fund labelled like the title. */
  fund: string;
  /** Rupees given outside the website (cheques, transfers), added to the online total. */
  offlineRaised: number;
  /** Typed-in figures, shown only when no fund matches. */
  progress: number;
  raised: string;
  goal: string;
  href: string;
  ctaHref: string;
}

export interface HomeSocialContent {
  eyebrow: string;
  title: string;
  intro: string;
  causes: HomeCause[];
}

export interface HomeGalleryPhoto {
  image: string;
  caption: string;
}

export interface HomeGalleryAlbum {
  name: string;
  /** When the album is from, e.g. "Nov 2025". */
  time: string;
  /** A line about the album, shown on the Photographs page. */
  desc: string;
  photos: HomeGalleryPhoto[];
}

export interface HomeGalleryContent {
  eyebrow: string;
  title: string;
  intro: string;
  albums: HomeGalleryAlbum[];
}

// ---------- Executive Committee ----------

export interface CommitteeTermBearer {
  image: string;
  imageAlt: string;
  /** Shown while the photo loads, or instead of it; left empty, they come from the name. */
  initials: string;
  name: string;
  role: string;
  /** A note under the role, e.g. "(till July 2020)". */
  roleSub: string;
  batch: string;
  profession: string;
  email: string;
}

export type CommitteeTermMember = Omit<CommitteeTermBearer, "image" | "imageAlt" | "initials">;

export interface CommitteeTermItem {
  /** "2025 – 2027": the jump link, and the heading unless `title` is set. */
  period: string;
  title: string;
  eyebrow: string;
  pill: string;
  officeBearers: CommitteeTermBearer[];
  members: CommitteeTermMember[];
}

/**
 * Every committee term, the current one first: the Executive Committee page shows them all, and the
 * home page the current term's office bearers under its own eyebrow and heading.
 */
export interface CommitteeContent {
  eyebrow: string;
  title: string;
  terms: CommitteeTermItem[];
}

// ---------- Event pages ----------

/** The banner at the top of an event page. */
export interface EventHero {
  eyebrow: string;
  title: string;
  lead: string;
  image: string;
  imageAlt: string;
}

/** /annual-dinner: banner, key facts and the "Choose your pass" heading. Pass prices are not here. */
export interface EventDinnerContent extends EventHero {
  date: string;
  dateDetail: string;
  venue: string;
  venueDetail: string;
  priceFact: string;
  priceDetail: string;
  passesEyebrow: string;
  passesTitle: string;
  passesIntro: string;
}

/** /golf-tournament: banner, key facts and the "Choose your pass" heading. Pass prices are not here. */
export interface EventGolfContent extends EventHero {
  date: string;
  dateDetail: string;
  time: string;
  timeDetail: string;
  priceFact: string;
  priceDetail: string;
  passesEyebrow: string;
  passesTitle: string;
  passesIntro: string;
}

/** /annual-lunch: banner and key facts. */
export interface EventLunchContent extends EventHero {
  date: string;
  dateDetail: string;
  time: string;
  timeDetail: string;
  venue: string;
  venueDetail: string;
}

/** /sports: the tournament banner and key facts, and the sponsorship appeal further down. */
export interface EventSportsContent extends EventHero {
  posterChip: string;
  date: string;
  dateDetail: string;
  venue: string;
  venueDetail: string;
  sponsorEyebrow: string;
  sponsorTitle: string;
  sponsorAmount: string;
  sponsorImage: string;
  sponsorImageAlt: string;
}

// ---------- Membership ----------

export interface MembershipFeeContent {
  /** The one-time Life Membership fee in whole rupees: what the form shows and CCAvenue charges. */
  fee: number;
}

// ---------- Settings, read by the server only ----------

export interface EmailSettingsContent {
  /** Comma-separated addresses copied on every email the website sends, except password resets. */
  registrationCc: string;
}

/** How members reach the Association: shown in the footer, on the pages, and in every email. */
export interface ContactDetailsContent {
  /** "The OCA Secretariat": who the email and phone reach, and who signs the emails. */
  name: string;
  email: string;
  /** As it is shown, e.g. "011-23748666"; the call link is made from its digits. */
  phone: string;
  address: string;
  /** Social profiles for the footer; an empty one hides its icon. */
  facebook: string;
  x: string;
  instagram: string;
  youtube: string;
  linkedin: string;
}

/** "011-23748666" → "tel:01123748666": the digits, and a leading + if there is one. */
export const phoneHref = (phone: string): string => `tel:${phone.trim().startsWith("+") ? "+" : ""}${phone.replace(/\D/g, "")}`;

/** Everything the home page reads from the database. */
export interface HomeContent {
  ticker: HomeTickerContent;
  events: HomeEventsContent;
  notices: HomeNoticesContent;
  spotlight: HomeSpotlightContent;
  hangout: HomeHangoutContent;
  social: HomeSocialContent;
  gallery: HomeGalleryContent;
  committee: CommitteeContent;
}

// ---------- Specs ----------

const IMAGE_HINT = "Upload a JPG, PNG or WebP, or paste an image address.";
const VIDEO_HINT = "Upload an MP4, MOV or WebM video, up to 20 MB.";
const ALT_HINT = "Describes the image for screen readers and search engines.";
const LINK_HINT = "A page on this site (/annual-dinner) or a full address (https://…).";
const SOCIAL_HINT = "The full address of the page (https://…). Leave empty to hide its icon in the footer.";

/** Eyebrow, heading and intro: every section opens with them. */
const sectionHead = (introMax = 400): FieldSpec[] => [
  { key: "eyebrow", label: "Eyebrow", type: "text", max: 60, hint: "The small line above the heading." },
  { key: "title", label: "Heading", type: "text", max: 120, required: true },
  { key: "intro", label: "Intro", type: "textarea", max: introMax },
];

const image = (label = "Image"): FieldSpec[] => [
  { key: "image", label, type: "image", required: true, hint: IMAGE_HINT },
  { key: "imageAlt", label: "Image description", type: "text", max: 200, hint: ALT_HINT },
];

/** An event page's banner: heading, intro and its image. */
const eventHero = (imageLabel: string): FieldSpec[] => [
  { key: "eyebrow", label: "Eyebrow", type: "text", max: 60, heading: "Banner", hint: "The small line above the heading." },
  { key: "title", label: "Heading", type: "text", max: 120, required: true },
  { key: "lead", label: "Intro", type: "textarea", max: 400 },
  ...image(imageLabel),
];

/** One of the boxes under an event's banner: the big line, and the small one under it. */
const eventFact = (key: string, label: string, example: string, detailExample: string): FieldSpec[] => [
  {
    key,
    label,
    type: "text",
    max: 40,
    required: true,
    placeholder: example,
    ...(key === "date" && { heading: "Key facts", hint: "The big line in the box." }),
  },
  { key: `${key}Detail`, label: `${label} detail`, type: "text", max: 80, placeholder: detailExample, hint: "The small line under it." },
];

export const SECTION_SPECS: SectionSpec[] = [
  {
    key: SITE_SECTION_KEYS.homeTicker,
    page: "home",
    label: "Live ticker",
    description: "The scrolling “● LIVE” strip under the banner at the top of the home page.",
    href: "/#top",
    fields: [{ key: "badge", label: "Badge", type: "text", max: 20, required: true, placeholder: "● LIVE", hint: "The tag at the start of the strip." }],
    lists: [
      {
        key: "items",
        label: "Ticker lines",
        itemLabel: "Line",
        titleField: "text",
        hint: "The lines scroll past one after another. When members have their birthday today, a line saying so is added after the second line automatically.",
        min: 1,
        max: 10,
        fields: [
          { key: "label", label: "Bold start", type: "text", max: 40, placeholder: "New notice:", hint: "Shown in bold before the text. Leave empty for none." },
          { key: "text", label: "Text", type: "text", max: 200, required: true, placeholder: "OCA – AGM 2025 Reminder & Balance Sheet posted Nov 19, 2025" },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.homeEvents,
    page: "home",
    label: "Upcoming Events",
    description: "The event cards near the top of the home page.",
    href: "/#events",
    fields: sectionHead(),
    lists: [
      {
        key: "items",
        label: "Events",
        itemLabel: "Event",
        titleField: "title",
        hint: "The first event is shown larger, as the featured event.",
        min: 1,
        max: 6,
        fields: [
          ...image(),
          { key: "dateChip", label: "Date badge", type: "text", max: 40, placeholder: "18 DEC 2026", hint: "Shown on the image." },
          { key: "caption", label: "Image caption", type: "text", max: 60, placeholder: "Annual Dinner" },
          { key: "date", label: "Date line", type: "text", max: 80, placeholder: "Friday, 18 December 2026" },
          { key: "title", label: "Title", type: "text", max: 150, required: true },
          { key: "desc", label: "Description", type: "textarea", max: 300 },
          { key: "ctaLabel", label: "Button text", type: "text", max: 40, placeholder: "View Details →" },
          { key: "ctaHref", label: "Button link", type: "link", hint: LINK_HINT },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.homeNotices,
    page: "home",
    label: "News & Notices",
    description: "The OCA Notice Board carousel: AGM notices, elections and updates.",
    href: "/#notices",
    fields: [
      ...sectionHead(),
      { key: "updatedLabel", label: "Updated badge", type: "text", max: 60, placeholder: "Updated Nov 19, 2025", hint: "Leave empty to hide it." },
    ],
    lists: [
      {
        key: "items",
        label: "Notices",
        itemLabel: "Notice",
        titleField: "title",
        min: 1,
        max: 12,
        fields: [
          ...image(),
          { key: "date", label: "Date", type: "text", max: 60, placeholder: "November 19, 2025" },
          { key: "title", label: "Title", type: "text", max: 150, required: true },
          { key: "tag", label: "Kind of notice", type: "text", max: 20, placeholder: "NOTICE", hint: "The tag on its card on the Newsletters page, e.g. NOTICE, MINUTES or LETTER. Left empty: NOTICE." },
          // Its own page, which "Read more" on its card opens.
          {
            key: "slug",
            label: "Page address",
            type: "text",
            max: 80,
            heading: "Its page",
            placeholder: "agm-mom-2023",
            hint: "The end of the notice's address: /news/agm-mom-2023. Lowercase letters, numbers and dashes. Left empty: made from the title. Changing it breaks links already shared.",
          },
          { key: "extraTags", label: "More tags", type: "text", max: 80, placeholder: "Election, Accounts", hint: "Shown beside the kind of notice at the top of its page. Separate them with commas." },
          { key: "summary", label: "Summary", type: "textarea", max: 300, hint: "A line about the notice, for search engines and link previews." },
          { key: "body", label: "Text", type: "textarea", max: 5000, hint: "Leave a blank line between paragraphs. Wrap words in **double stars** for bold, or *single stars* for italics." },
          { key: "agenda", label: "Agenda", type: "textarea", max: 2000, hint: "One item per line, numbered on the page. Leave empty to hide it." },
          { key: "sign", label: "Signed by", type: "text", max: 150, placeholder: "Santosh Kalyani (Batch of 1990), President, OCA 2023–25", hint: "Leave empty to hide it." },
          { key: "actionLabel", label: "Button text", type: "text", max: 40, placeholder: "Become a member", hint: "A button at the end of the page, to the link below. Left empty: “Read more”." },
          { key: "href", label: "Button link", type: "link", hint: `${LINK_HINT} Leave empty to hide the button.` },
        ],
        lists: [
          {
            key: "facts",
            label: "Key details",
            itemLabel: "Detail",
            titleField: "label",
            hint: "Shown under the text: when, where, the election, the quorum.",
            min: 0,
            max: 6,
            inBlock: "Its page",
            fields: [
              {
                key: "icon",
                label: "Icon",
                type: "select",
                required: true,
                options: [
                  { value: "cal", label: "Calendar" },
                  { value: "pin", label: "Place" },
                  { value: "vote", label: "Election" },
                  { value: "doc", label: "Document" },
                  { value: "people", label: "People" },
                ],
              },
              { key: "label", label: "Label", type: "text", max: 40, required: true, placeholder: "When" },
              { key: "text", label: "Detail", type: "text", max: 300, required: true, placeholder: "Sunday, 30 November 2025 · 10:30 am" },
            ],
          },
          {
            key: "documents",
            label: "Attached documents",
            itemLabel: "Document",
            titleField: "title",
            hint: "The PDFs that go with the notice: the notice itself, a balance sheet, a nomination form. Each is shown on its page with its own Download button, in this order.",
            min: 0,
            max: 6,
            fields: [
              { key: "file", label: "The document (PDF)", type: "file", fileKind: "document", required: true, hint: "Upload a PDF (up to 25 MB), or paste the address of one already online." },
              { key: "title", label: "Document title", type: "text", max: 100, placeholder: "Minutes of the AGM, 23 April 2023" },
              { key: "label", label: "Download button text", type: "text", max: 40, placeholder: "Download the minutes", hint: "Left empty: “Download the notice”, or “Download” when there are several." },
            ],
          },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.homeSpotlight,
    page: "home",
    label: "Columban Newsmakers",
    description: "In the spotlight: the Columban the Association is celebrating.",
    href: "/#spotlight",
    fields: [
      ...sectionHead(),
      ...image("Poster"),
      { key: "pill", label: "Tag", type: "text", max: 60, placeholder: "News Makers · Achievers" },
      { key: "headline", label: "Headline", type: "text", max: 150, required: true },
      { key: "body", label: "Story", type: "textarea", max: 1000 },
      { key: "linkLabel", label: "Link text", type: "text", max: 60, placeholder: "See more News Makers →" },
      { key: "linkHref", label: "Link", type: "link", hint: `${LINK_HINT} Leave empty to hide the link.` },
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.homeHangout,
    page: "home",
    label: "OCA Hangout",
    description: "Photos and videos from the community, in a sliding carousel.",
    href: "/#hangout",
    fields: [
      ...sectionHead(300),
      { key: "highlight", label: "Words to highlight", type: "text", max: 60, hint: "Words from the intro to show in gold, e.g. “posted live”." },
    ],
    lists: [
      {
        key: "posts",
        label: "Posts",
        itemLabel: "Post",
        titleField: "caption",
        min: 1,
        max: 16,
        fields: [
          {
            key: "type",
            label: "Post type",
            type: "select",
            required: true,
            segmented: true,
            hint: "Photos: one or more pictures, shown as a slideshow in the card. Video: a single clip.",
            options: [
              { value: "photo", label: "Photos", icon: "image" },
              { value: "video", label: "Video", icon: "video" },
            ],
          },
          {
            key: "video",
            label: "Video",
            type: "video",
            required: true,
            heading: "Media",
            hint: VIDEO_HINT,
            showWhen: { field: "type", equals: "video" },
          },
          {
            key: "poster",
            label: "Cover picture",
            type: "image",
            hint: "Shown until the video is played, so visitors download the video only if they press play. Taken from the video when you upload it; upload another picture to change it.",
            showWhen: { field: "type", equals: "video" },
          },
          {
            key: "duration",
            label: "Video length",
            type: "text",
            max: 10,
            required: true,
            size: "third",
            placeholder: "2:14",
            hint: "Filled in from the upload; shown on the video.",
            showWhen: { field: "type", equals: "video" },
          },
          { key: "caption", label: "Caption", type: "textarea", max: 280, heading: "Details", placeholder: "What’s happening in this post? (optional)" },
          { key: "name", label: "Posted by", type: "text", max: 80, size: "third", placeholder: "R. Kapoor" },
          { key: "batch", label: "Batch", type: "text", max: 30, size: "third", placeholder: "Batch '88" },
          { key: "time", label: "When", type: "text", max: 40, size: "third", placeholder: "2 days ago" },
        ],
        lists: [
          {
            key: "images",
            label: "Photos",
            itemLabel: "Photo",
            titleField: "imageAlt",
            hint: "JPG, PNG or WebP, up to 10 MB each. The first photo is the cover; use the arrows to reorder.",
            min: 1,
            max: 10,
            showWhen: { field: "type", equals: "photo" },
            inBlock: "Media",
            layout: "grid",
            fields: [
              { key: "image", label: "Photo", type: "image", required: true },
              { key: "imageAlt", label: "Description", type: "text", max: 200, hint: ALT_HINT },
            ],
          },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.homeSocial,
    page: "home",
    label: "OCA Social Conscience",
    description: "The causes Columbans can support, with the featured fund’s progress: on the home page, and on the OCA Social Conscience and Teachers Benevolent Fund pages.",
    href: "/#give",
    fields: sectionHead(),
    lists: [
      {
        key: "causes",
        label: "Causes",
        itemLabel: "Cause",
        titleField: "title",
        min: 1,
        max: 6,
        fields: [
          {
            key: "status",
            label: "Display",
            type: "select",
            required: true,
            options: [
              { value: "featured", label: "Featured: progress bar and Contribute button" },
              { value: "muted", label: "Muted: a short note (suspended, coming soon)" },
            ],
          },
          { key: "badge", label: "Badge", type: "text", max: 40, placeholder: "Featured Cause" },
          ...image(),
          { key: "title", label: "Title", type: "text", max: 120, required: true },
          { key: "desc", label: "Note", type: "textarea", max: 400, hint: "Shown on muted causes. On the OCA Social Conscience page it is also shown under featured causes." },
          {
            key: "fund",
            label: "Fund code",
            type: "text",
            max: 30,
            placeholder: "tbf",
            hint: "Featured causes only. The bar adds up paid contributions to this fund (Contribution heads). Leave empty to use the fund named like the title.",
          },
          {
            key: "offlineRaised",
            label: "Raised offline (₹)",
            type: "number",
            min: 0,
            integer: true,
            hint: "Cheques and bank transfers not paid on the website; added to the online total.",
          },
          { key: "goal", label: "Goal", type: "text", max: 40, placeholder: "₹2,00,00,000" },
          { key: "progress", label: "Progress (%)", type: "number", min: 0, max: 100, hint: "Only used when no fund matches." },
          { key: "raised", label: "Raised", type: "text", max: 40, placeholder: "₹15,68,928", hint: "Only used when no fund matches." },
          { key: "ctaHref", label: "Contribute link", type: "link", hint: LINK_HINT },
          { key: "href", label: "About link", type: "link", hint: `${LINK_HINT} Leave empty to hide it.` },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.homeGallery,
    page: "home",
    label: "Our Gallery",
    description: "Photo albums: the home page’s slideshow, and the albums on the Photographs page (Gallery → Photographs).",
    href: "/#gallery",
    fields: sectionHead(),
    lists: [
      {
        key: "albums",
        label: "Albums",
        itemLabel: "Album",
        titleField: "name",
        hint: "Albums play in this order. Use the arrows to change it.",
        min: 1,
        max: 12,
        fields: [
          { key: "name", label: "Album name", type: "text", max: 60, required: true, placeholder: "Annual Lunch 2025" },
          { key: "time", label: "When", type: "text", max: 30, placeholder: "Nov 2025" },
          { key: "desc", label: "Description", type: "textarea", max: 300, hint: "A line about the album, shown on the Photographs page." },
        ],
        lists: [
          {
            key: "photos",
            label: "Photos",
            itemLabel: "Photo",
            titleField: "caption",
            min: 1,
            max: 40,
            fields: [
              { key: "image", label: "Photo", type: "image", required: true, hint: IMAGE_HINT },
              { key: "caption", label: "Caption", type: "text", max: 120, required: true, hint: "Shown on the photo, and read out by screen readers." },
            ],
          },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.aboutCommittee,
    page: "about",
    label: "Executive Committee",
    description: "Every committee term with its office bearers and members & patron, shown on the Executive Committee page. The current term’s office bearers also appear near the bottom of the home page.",
    href: "/executive-committee",
    fields: [
      { key: "eyebrow", label: "Eyebrow", type: "text", max: 60, heading: "Home page", hint: "The small line above the heading." },
      { key: "title", label: "Heading", type: "text", max: 120, required: true, placeholder: "Executive Committee, 2025 – 27", hint: "Above the current office bearers on the home page." },
    ],
    lists: [
      {
        key: "terms",
        label: "Terms",
        itemLabel: "Term",
        titleField: "period",
        hint: "The first term is the current committee, on both pages; the rest follow as previous committees, in this order.",
        min: 1,
        max: 20,
        fields: [
          { key: "period", label: "Term", type: "text", max: 30, required: true, placeholder: "2025 – 2027", hint: "Used in the jump links at the top of the page." },
          { key: "title", label: "Heading", type: "text", max: 120, placeholder: "Executive Committee of 2025 – 2027", hint: "Left empty, it is “Executive Committee of” and the term." },
          { key: "eyebrow", label: "Eyebrow", type: "text", max: 60, placeholder: "Current committee", hint: "Left empty: “Current committee” for the first term, “Previous committee” for the rest." },
          { key: "pill", label: "Badge", type: "text", max: 30, placeholder: "Current term", hint: "Left empty, the first term shows “Current term” and the rest none." },
        ],
        lists: [
          {
            key: "officeBearers",
            label: "Office bearers",
            itemLabel: "Office bearer",
            titleField: "name",
            hint: "Shown as cards for the current term (here and on the home page) and as a table for previous ones. Use the arrows to change the order.",
            min: 0,
            max: 6,
            fields: [
              // Optional: a bearer without a photo shows their initials instead.
              { key: "image", label: "Photo", type: "image", hint: `${IMAGE_HINT} Shown for the current term.` },
              { key: "imageAlt", label: "Image description", type: "text", max: 200, hint: ALT_HINT },
              { key: "initials", label: "Initials", type: "text", max: 4, placeholder: "SVK", hint: "Shown while the photo loads, or without one. Left empty, they come from the name." },
              { key: "name", label: "Name", type: "text", max: 100, required: true },
              { key: "batch", label: "Batch", type: "text", max: 60, placeholder: "Batch of 1983", hint: "Shown as typed, e.g. “Batch of 1983” or “Patron of the Association”." },
              { key: "role", label: "Role", type: "text", max: 60, required: true, placeholder: "PRESIDENT" },
              { key: "roleSub", label: "Role note", type: "text", max: 60, placeholder: "(till July 2020)", hint: "Optional, shown under the role." },
              { key: "profession", label: "Profession", type: "text", max: 60, placeholder: "Business" },
              { key: "email", label: "Email", type: "email", max: 200, hint: "Leave empty to show a dash." },
            ],
          },
          {
            key: "members",
            label: "Members & Patron",
            itemLabel: "Member",
            titleField: "name",
            hint: "Shown as a table under the office bearers. Use the arrows to change the order.",
            min: 0,
            max: 40,
            fields: [
              { key: "name", label: "Name", type: "text", max: 100, required: true },
              { key: "batch", label: "Batch", type: "text", max: 60, placeholder: "Batch of 1983", hint: "Shown as typed, e.g. “Batch of 1983” or “Patron of the Association”." },
              { key: "role", label: "Role", type: "text", max: 60, required: true, placeholder: "EC MEMBER" },
              { key: "roleSub", label: "Role note", type: "text", max: 60, placeholder: "(till July 2020)", hint: "Optional, shown under the role." },
              { key: "profession", label: "Profession", type: "text", max: 60, placeholder: "Business" },
              { key: "email", label: "Email", type: "email", max: 200, hint: "Leave empty to show a dash." },
            ],
          },
        ],
      },
    ],
  },
  {
    key: SITE_SECTION_KEYS.eventsDinner,
    page: "events",
    label: "Annual Dinner",
    description: "The Annual Dinner page: banner, date and venue, and the “Choose your pass” heading.",
    href: "/annual-dinner",
    fields: [
      ...eventHero("Poster"),
      ...eventFact("date", "Date", "18 December", "Friday, 2026"),
      ...eventFact("venue", "Venue", "Qutub Golf Course", "New Delhi"),
      { key: "priceFact", label: "Price box", type: "text", max: 40, placeholder: "₹2,500", hint: "Only the text in the box. Pass prices, and the \"at a glance\" box, follow the passes (Passes in the menu)." },
      { key: "priceDetail", label: "Price box detail", type: "text", max: 80, placeholder: "Passes from — limited numbers" },
      { key: "passesEyebrow", label: "Eyebrow", type: "text", max: 60, heading: "Choose your pass", placeholder: "Passes" },
      { key: "passesTitle", label: "Heading", type: "text", max: 120, required: true, placeholder: "Choose your pass" },
      { key: "passesIntro", label: "Intro", type: "textarea", max: 400 },
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.eventsGolf,
    page: "events",
    label: "Golf Tournament",
    description: "The Golf Tournament page: banner, date and time, and the “Choose your pass” heading.",
    href: "/golf-tournament",
    fields: [
      ...eventHero("Poster"),
      ...eventFact("date", "Date", "18 December", "Friday, 2026"),
      ...eventFact("time", "Time", "11:30 am", "Onwards"),
      { key: "priceFact", label: "Price box", type: "text", max: 40, placeholder: "₹10,000", hint: "Only the text in the box. Pass prices, and the \"at a glance\" box, follow the passes (Passes in the menu)." },
      { key: "priceDetail", label: "Price box detail", type: "text", max: 80, placeholder: "Single · Couple ₹12,500" },
      { key: "passesEyebrow", label: "Eyebrow", type: "text", max: 60, heading: "Choose your pass", placeholder: "Pass" },
      { key: "passesTitle", label: "Heading", type: "text", max: 120, required: true, placeholder: "Choose your pass" },
      { key: "passesIntro", label: "Intro", type: "textarea", max: 400 },
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.eventsLunch,
    page: "events",
    label: "Annual Lunch",
    description: "The Annual Lunch page: banner, date, time and venue.",
    href: "/annual-lunch",
    fields: [
      ...eventHero("Banner image"),
      ...eventFact("date", "Date", "14 December", "Sunday, 2025"),
      ...eventFact("time", "Time", "12 Noon", "Onwards"),
      ...eventFact("venue", "Venue", "St. Columba’s", "School Grounds, Ashoka Place, New Delhi – 110 001"),
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.eventsSports,
    page: "events",
    label: "OCA Sports",
    description: "The OCA Sports page: tournament banner, dates and venue, and the sponsorship appeal.",
    href: "/sports",
    fields: [
      ...eventHero("Tournament poster"),
      { key: "posterChip", label: "Poster tag", type: "text", max: 30, placeholder: "2022 EDITION", hint: "The small tag on the poster. Leave empty to hide it." },
      ...eventFact("date", "Dates", "5–12 November", "2022 Edition"),
      ...eventFact("venue", "Venue", "St. Columba’s", "School Grounds, Ashoka Place, New Delhi"),
      { key: "sponsorEyebrow", label: "Eyebrow", type: "text", max: 60, heading: "Sponsorship appeal", placeholder: "Support the Game" },
      { key: "sponsorTitle", label: "Heading", type: "text", max: 120, required: true, placeholder: "Brother Oman Memorial Interschool Cricket Tournament" },
      { key: "sponsorAmount", label: "Amount sought", type: "text", max: 40, required: true, placeholder: "₹1.50 Lacs" },
      { key: "sponsorImage", label: "Appeal image", type: "image", required: true, hint: IMAGE_HINT },
      { key: "sponsorImageAlt", label: "Image description", type: "text", max: 200, hint: ALT_HINT },
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.membershipFee,
    page: "membership",
    label: "Membership fee",
    description: "The one-time Life Membership fee: shown on the membership form and charged at checkout.",
    href: "/membership",
    fields: [
      {
        key: "fee",
        label: "Life Membership fee (₹)",
        type: "number",
        required: true,
        min: 1,
        max: 1000000,
        integer: true,
        hint: "Whole rupees. New applications are charged this from the moment you save; anyone already at the payment step pays the fee they were shown.",
      },
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.settingsEmails,
    page: "settings",
    label: "Email settings",
    description: "Who else receives a copy of the emails the website sends to members.",
    fields: [
      {
        key: "registrationCc",
        label: "CC on website emails",
        type: "emails",
        max: 1000,
        placeholder: "ocacentre@gmail.com, secretary@example.com",
        hint: "Copied on every email the website sends: membership welcomes, Annual Dinner and Golf Tournament passes, contribution thank-yous and Suggestion Box messages. “Get in touch” messages go only to the email under Contact details. Password reset emails are never copied, as their link lets anyone set the member's password. Separate addresses with commas; leave empty to copy no one.",
      },
    ],
    lists: [],
  },
  {
    key: SITE_SECTION_KEYS.settingsContact,
    page: "settings",
    label: "Contact details",
    description: "The email, phone and address shown in the footer, on every page that asks members to get in touch, and in the website's emails.",
    href: "/#contact",
    fields: [
      { key: "name", label: "Contact name", type: "text", max: 80, required: true, heading: "Contact", placeholder: "The OCA Secretariat", hint: "Who members reach, and who signs the website's emails." },
      { key: "email", label: "Email", type: "email", max: 255, required: true, placeholder: "info@oldcolumban.net", hint: "Shown on the site and in emails. Suggestion Box and “Get in touch” messages are sent here." },
      { key: "phone", label: "Phone", type: "text", max: 30, required: true, placeholder: "011-23748666", hint: "As it should read. Tapping it calls the digits." },
      { key: "address", label: "Address", type: "textarea", max: 200, required: true, placeholder: "St. Columba’s School, Ashoka Place, New Delhi – 110 001" },
      { key: "facebook", label: "Facebook", type: "link", heading: "Social media", placeholder: "https://www.facebook.com/…", hint: SOCIAL_HINT },
      { key: "x", label: "X (Twitter)", type: "link", placeholder: "https://x.com/…", hint: SOCIAL_HINT },
      { key: "instagram", label: "Instagram", type: "link", placeholder: "https://www.instagram.com/…", hint: SOCIAL_HINT },
      { key: "youtube", label: "YouTube", type: "link", placeholder: "https://www.youtube.com/@…", hint: SOCIAL_HINT },
      { key: "linkedin", label: "LinkedIn", type: "link", placeholder: "https://www.linkedin.com/…", hint: SOCIAL_HINT },
    ],
    lists: [],
  },
  // About, Gallery, Directory and OCA Connect pages: see pageSections.ts.
  ...PAGE_SECTION_SPECS,
];

export const sectionSpec = (key: string): SectionSpec | undefined => SECTION_SPECS.find((spec) => spec.key === key);
