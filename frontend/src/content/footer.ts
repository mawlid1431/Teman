import type { FooterLinkKey, InfoPageKey } from "@/config/site";
import type { Locale } from "@/lib/i18n";

// Footer and the pages it opens. Bahasa Melayu is the default; every string also exists in English.
// No prices, careers, blog or social accounts: those are not part of TEMAN.

type Section = { title: string; text: string };
type FaqItem = { question: string; answer: string };

export type FooterContent = {
  label: string;
  tagline: string;
  columns: readonly { title: string; links: readonly FooterLinkKey[] }[];
  labels: Record<FooterLinkKey, string>;
  rights: string;
  eventLabel: string;
  disclaimer: string;
  languageLabel: string;
  otherLanguage: string;
  qr: {
    show: string;
    copy: string;
    copied: string;
    close: string;
    failed: string;
    drawFailed: string;
    caption: string;
  };
  pages: Record<Exclude<InfoPageKey, "help" | "terms">, { title: string; intro: string; sections: readonly Section[] } & { items?: readonly FaqItem[]; version?: string; helpLink?: string; emergency?: string }>;
  faqItems: readonly FaqItem[];
};

const columns = {
  ms: [
    { title: "Produk", links: ["home", "calendar", "profile"] },
    { title: "Syarikat", links: ["about", "contact"] },
    { title: "Sumber", links: ["faq", "help", "privacy", "terms"] },
  ],
  en: [
    { title: "Product", links: ["home", "calendar", "profile"] },
    { title: "Company", links: ["about", "contact"] },
    { title: "Resources", links: ["faq", "help", "privacy", "terms"] },
  ],
} as const satisfies Record<Locale, FooterContent["columns"]>;

const ms: FooterContent = {
  label: "Kaki laman",
  tagline: "Selangkah demi selangkah.",
  columns: columns.ms,
  labels: {
    home: "Laman utama",
    calendar: "Kalendar",
    profile: "Profil saya",
    faq: "Soalan lazim",
    about: "Perihal",
    help: "Bantuan",
    contact: "Hubungi",
    privacy: "Dasar privasi",
    terms: "Terma dan syarat",
  },
  rights: "© 2026 TEMAN",
  eventLabel: "Dibina untuk",
  disclaimer: "TEMAN ialah AI. Ia tidak mendiagnosis dan tidak memberi nasihat ubat. Dalam kecemasan, hubungi 999.",
  languageLabel: "Tukar bahasa",
  otherLanguage: "English",
  qr: {
    show: "Tunjuk kod QR",
    copy: "Salin pautan",
    copied: "Pautan disalin",
    close: "Tutup",
    failed: "Tidak dapat menyalin. Pautan ada di bawah kod.",
    drawFailed: "Kod tidak dapat dilukis. Pautan ada di bawah.",
    caption: "Halaman ini, sekarang",
  },
  faqItems: [
    {
      question: "Perlukah saya ada diagnosis ADHD?",
      answer: "Tidak. TEMAN membantu sesiapa yang sukar untuk bermula, merancang atau mengingat, sama ada sudah didiagnosis atau belum.",
    },
    {
      question: "Adakah TEMAN doktor atau ahli terapi?",
      answer: "Bukan. TEMAN ialah teman AI. Ia tidak mendiagnosis dan tidak memberi nasihat ubat atau rawatan.",
    },
    {
      question: "Bahasa apa yang digunakan?",
      answer: "Bahasa Melayu, English, atau campuran yang anda biasa guna. Tukar bahasa di Profil saya, atau di kaki laman.",
    },
    {
      question: "Apa jadi jika saya terlepas satu langkah?",
      answer: "Tiada apa-apa yang memalukan. TEMAN menyambut anda kembali dan mencadangkan satu langkah kecil. Tiada senarai yang memarahi anda.",
    },
    {
      question: "Adakah suara saya disimpan?",
      answer: "Tidak. TEMAN tidak menyimpan rakaman suara. Apa yang anda cakap atau taip dihantar kepada perkhidmatan AI supaya TEMAN boleh membalas, dan apa yang anda minta disimpan sebagai tugasan atau peringatan.",
    },
    {
      question: "Boleh saya padam data saya?",
      answer: "Ya. Di Profil saya anda boleh muat turun data anda, atau padam semuanya.",
    },
    {
      question: "Ini bukan kecemasan, kan?",
      answer: "Betul. Jika anda atau orang lain dalam bahaya, hubungi 999. Halaman Bantuan ada talian sokongan yang disemak.",
    },
  ],
  pages: {
    faq: {
      title: "Soalan lazim",
      intro: "Jawapan ringkas tentang TEMAN. Jika anda perlukan orang sebenar, buka Bantuan.",
      sections: [],
    },
    about: {
      title: "Perihal",
      intro: "TEMAN ialah teman harian dengan suara, untuk orang di Malaysia.",
      sections: [
        {
          title: "Apa itu TEMAN",
          text: "TEMAN membantu anda mengingat, merancang dan menyusun hari anda. Anda boleh cakap atau taip. TEMAN sentiasa dilabel sebagai AI.",
        },
        {
          title: "Untuk siapa",
          text: "Untuk orang dewasa di Malaysia yang sukar dengan tumpuan, masa, ingatan dan rutin harian, dan untuk warga emas yang mahu bantuan mengingat serta mengurus aktiviti harian. Anda tidak perlu ada diagnosis untuk menggunakannya.",
        },
        {
          title: "Apa yang anda boleh buat",
          text: "Di laman utama, tekan Suara untuk sebut sesuatu dan TEMAN menyimpannya. Tekan Panggil untuk bercakap. Kalendar menyimpan tugasan dan peringatan. Profil saya menyimpan nama, bahasa, suara pilihan, dan data anda.",
        },
        {
          title: "Apa yang TEMAN tidak buat",
          text: "TEMAN tidak mendiagnosis, tidak memberi nasihat ubat, dan bukan perkhidmatan kecemasan. AI boleh tersilap, jadi semak semula tarikh dan masa yang penting.",
        },
      ],
    },
    privacy: {
      title: "Dasar privasi",
      intro: "Cara TEMAN mengendalikan data anda. Ia mengikut apa yang aplikasi ini benar-benar simpan.",
      // TODO(decision): have this notice reviewed before public launch.
      version: "Versi 1 · 6 Disember 2026",
      sections: [
        {
          title: "Dalam pelayar ini",
          text: "Pelayar anda menyimpan satu id rawak supaya tugasan anda tidak bercampur dengan orang lain. Ia bukan nama anda. Pelayar juga mengingati bahawa anda sudah setuju dengan terma, dan suara TEMAN yang anda pilih.",
        },
        {
          title: "Pada pelayan",
          text: "TEMAN menyimpan nama panggilan, bahasa, tugasan, langkah, dan peringatan. Tiada medan untuk diagnosis, ubat, atau sejarah perubatan. Data ini untuk anda sahaja dan tidak dikongsi dengan pengguna lain.",
        },
        {
          title: "Suara dan AI",
          text: "TEMAN tidak menyimpan rakaman suara. Apa yang anda cakap atau taip dihantar kepada perkhidmatan AI supaya TEMAN boleh membalas. Versi ini tidak menggunakan kamera.",
        },
        {
          title: "Muat turun dan padam",
          text: "Di Profil saya anda boleh muat turun data anda, atau padam semuanya. Padam tidak boleh dibatalkan.",
        },
        {
          title: "Kecemasan",
          text: "TEMAN bukan perkhidmatan kecemasan. Jika anda atau orang lain dalam bahaya, hubungi 999.",
        },
      ],
    },
    contact: {
      title: "Hubungi",
      intro: "TEMAN ialah projek hackathon. Tiada peti masuk sokongan awam.",
      helpLink: "Buka halaman Bantuan",
      emergency: "Hubungi 999",
      sections: [
        {
          title: "Dalam aplikasi",
          text: "Untuk mengingat sesuatu, kembali ke laman utama dan tekan Suara atau Panggil.",
        },
        {
          title: "Jika anda perlukan orang sebenar",
          text: "TEMAN bukan perkhidmatan kecemasan. Jika anda atau orang lain dalam bahaya, hubungi 999. Untuk talian sokongan yang disemak, buka halaman Bantuan.",
        },
        {
          title: "Projek ini",
          text: "Dibina untuk ATOX x TAMAPUSC Malaysia AI Hackathon 2026. Tiada alamat pejabat untuk dihubungi.",
        },
      ],
    },
  },
};

const en: FooterContent = {
  label: "Footer",
  tagline: "One small step at a time.",
  columns: columns.en,
  labels: {
    home: "Home",
    calendar: "Calendar",
    profile: "My profile",
    faq: "FAQ",
    about: "About",
    help: "Help",
    contact: "Contact",
    privacy: "Privacy",
    terms: "Terms and conditions",
  },
  rights: "© 2026 TEMAN",
  eventLabel: "Built for",
  disclaimer: "TEMAN is an AI. It does not diagnose and does not give medication advice. In an emergency, call 999.",
  languageLabel: "Change language",
  otherLanguage: "Bahasa Melayu",
  qr: {
    show: "Show QR code",
    copy: "Copy link",
    copied: "Link copied",
    close: "Close",
    failed: "Couldn't copy. The link is under the code.",
    drawFailed: "The code couldn't be drawn. The link is below.",
    caption: "This page, right now",
  },
  faqItems: [
    {
      question: "Do I need an ADHD diagnosis?",
      answer: "No. TEMAN helps anyone who finds it hard to start, plan or remember, whether or not they have a diagnosis.",
    },
    {
      question: "Is TEMAN a doctor or a therapist?",
      answer: "No. TEMAN is an AI companion. It does not diagnose and does not give medication or treatment advice.",
    },
    {
      question: "Which languages does it use?",
      answer: "Bahasa Melayu, English, or the mix you already use. Change language in My profile, or in the footer.",
    },
    {
      question: "What if I miss a step?",
      answer: "Nothing unkind. TEMAN welcomes you back and suggests one small step. There is no list meant to scold you.",
    },
    {
      question: "Is my voice stored?",
      answer: "No. TEMAN does not keep voice recordings. What you say or type is sent to an AI service so TEMAN can reply, and what you ask for is saved as a task or a reminder.",
    },
    {
      question: "Can I delete my data?",
      answer: "Yes. In My profile you can download your data, or delete all of it.",
    },
    {
      question: "This isn't an emergency service, is it?",
      answer: "Right. If you or someone else is in danger, call 999. The Help page lists support lines that have been checked.",
    },
  ],
  pages: {
    faq: {
      title: "FAQ",
      intro: "Short answers about TEMAN. If you need a real person, open Help.",
      sections: [],
    },
    about: {
      title: "About",
      intro: "TEMAN is an everyday voice companion for people in Malaysia.",
      sections: [
        {
          title: "What TEMAN is",
          text: "TEMAN helps you remember, plan and organise your day. You can speak or type. TEMAN is always labelled as an AI.",
        },
        {
          title: "Who it is for",
          text: "Adults in Malaysia who find attention, time, memory and daily routines hard, and older adults who want help remembering and managing everyday activities. You do not need a diagnosis to use it.",
        },
        {
          title: "What you can do",
          text: "On the home screen, press Voice to say something and TEMAN saves it. Press Call to talk. The calendar keeps tasks and reminders. My profile keeps your name, language, chosen voice, and your data.",
        },
        {
          title: "What TEMAN does not do",
          text: "TEMAN does not diagnose, does not give medication advice, and is not an emergency service. AI can make mistakes, so double-check important dates and times.",
        },
      ],
    },
    privacy: {
      title: "Privacy",
      intro: "How TEMAN handles your data. It matches what this app actually stores.",
      // TODO(decision): have this notice reviewed before public launch.
      version: "Version 1 · 6 December 2026",
      sections: [
        {
          title: "In this browser",
          text: "Your browser stores a random id so your tasks stay separate from other people's. It is not your name. The browser also remembers that you accepted the terms, and which TEMAN voice you picked.",
        },
        {
          title: "On the server",
          text: "TEMAN stores your nickname, language, tasks, steps and reminders. There are no fields for a diagnosis, medication or medical history. This data is for you only and is not shared with other users.",
        },
        {
          title: "Voice and AI",
          text: "TEMAN does not keep voice recordings. What you say or type is sent to an AI service so TEMAN can reply. This version does not use the camera.",
        },
        {
          title: "Download and delete",
          text: "In My profile you can download your data, or delete all of it. Delete can't be undone.",
        },
        {
          title: "Emergencies",
          text: "TEMAN is not an emergency service. If you or someone else is in danger, call 999.",
        },
      ],
    },
    contact: {
      title: "Contact",
      intro: "TEMAN is a hackathon project. There is no public support inbox.",
      helpLink: "Open the Help page",
      emergency: "Call 999",
      sections: [
        {
          title: "In the app",
          text: "To remember something, go back to the home screen and press Voice or Call.",
        },
        {
          title: "If you need a real person",
          text: "TEMAN is not an emergency service. If you or someone else is in danger, call 999. For checked support lines, open the Help page.",
        },
        {
          title: "This project",
          text: "Built for the ATOX x TAMAPUSC Malaysia AI Hackathon 2026. There is no office address to contact.",
        },
      ],
    },
  },
};

export const footerContent: Record<Locale, FooterContent> = { ms, en };
