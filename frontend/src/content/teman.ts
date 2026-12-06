import type { Locale } from "@/lib/i18n";

// All copy for the simplified app: terms, home, calendar, profile and the call screen.
// Bahasa Melayu is the default language; every string exists in BM and English.

export type CoachMood = "idle" | "listening" | "thinking" | "speaking" | "reconnecting";

type TermsSection = { title: string; text: string };

export type TemanContent = {
  meta: { title: string; description: string };
  languageSwitch: { label: string; other: Locale; otherName: string };
  terms: {
    title: string;
    intro: string;
    version: string;
    sections: readonly TermsSection[];
    check: string;
    agree: string;
  };
  nav: { calendar: string; profile: string; back: string; home: string };
  home: {
    greeting: { morning: string; afternoon: string; evening: string; night: string };
    question: (name: string | null) => string;
    voice: { label: string; hint: string; listening: string; stop: string; stopHint: string; cancel: string; save: string };
    call: { label: string; hint: string };
    typeLabel: string;
    typePlaceholder: string;
    add: string;
    you: string;
    saved: string;
    openCalendar: string;
    next: string;
    nothingNext: string;
    upcoming: string;
    seeAll: string;
    emptyHint: string;
    nextStep: (title: string, minutes: number) => string;
    stepsDone: (done: number, total: number) => string;
    reminderTag: string;
    noDate: string;
    voiceUnsupported: string;
    thinking: string;
    offline: string;
    tooMany: string;
    safetyNote: string;
  };
  coach: {
    name: string;
    aiTag: string;
    moods: Record<CoachMood, string>;
    you: string;
    call: {
      label: string;
      notReady: string;
      noCredit: string;
      micBlocked: string;
      noMic: string;
      dropped: string;
      timeUp: string;
      end: string;
      mute: string;
      unmute: string;
      muted: string;
      ringing: string;
      connected: string;
      firstStep: string;
      due: string;
    };
  };
  calendar: {
    title: string;
    today: string;
    previous: string;
    next: string;
    emptyDay: string;
    noDate: string;
    addHint: string;
    due: string;
    reminder: string;
    steps: (done: number, total: number) => string;
    markDone: string;
    markTodo: string;
    deleteTask: string;
    deleteTaskConfirm: (title: string) => string;
    deleteReminder: string;
    loading: string;
    offline: string;
  };
  reminders: {
    banner: string;
    kinds: Record<"plan" | "checkin" | "custom", string>;
    snooze: string;
    dismiss: string;
  };
  profile: {
    title: string;
    nameLabel: string;
    namePlaceholder: string;
    languageLabel: string;
    languages: Record<"ms" | "en", string>;
    save: string;
    saved: string;
    voiceTitle: string;
    voiceText: string;
    voiceListen: string;
    voiceChosen: string;
    /** One line about each voice, shown under its name. Keys match lib/voice/voice-choice.ts. */
    voiceOptions: Record<"aina" | "siti" | "hakim" | "farid", string>;
    voiceSample: (name: string | null) => string;
    voiceFailed: string;
    dataTitle: string;
    dataText: string;
    exportData: string;
    deleteData: string;
    deleteConfirm: string;
    deleted: string;
    termsTitle: string;
    termsShow: string;
    termsHide: string;
    helpTitle: string;
    helpText: string;
    emergency: string;
    offline: string;
  };
};

export const temanContent: Record<Locale, TemanContent> = {
  ms: {
    meta: {
      title: "TEMAN, teman harian anda",
      description: "TEMAN membantu anda mengingat, merancang dan menyusun hari anda, dengan suara.",
    },
    languageSwitch: { label: "Tukar bahasa", other: "en", otherName: "English" },
    terms: {
      title: "Terma dan Syarat",
      intro: "Sila baca sebelum mula. Ia ringkas.",
      // TODO(decision): have these terms reviewed before public launch.
      version: "Versi 1 · 6 Disember 2026",
      sections: [
        {
          title: "Untuk siapa TEMAN",
          text: "TEMAN ialah aplikasi web untuk orang di Malaysia: orang dewasa dengan ADHD (18–59 tahun) yang sukar dengan tumpuan, masa, ingatan dan rutin harian, dan warga emas (60 tahun ke atas) yang mahu bantuan mengingat dan mengurus aktiviti harian.",
        },
        {
          title: "TEMAN ialah AI, bukan doktor",
          text: "TEMAN tidak mendiagnosis dan tidak memberi nasihat ubat atau rawatan. AI boleh tersilap, jadi semak semula tarikh dan masa yang penting.",
        },
        {
          title: "Data anda peribadi",
          text: "Tugasan, peringatan dan profil anda disimpan untuk anda sahaja dan tidak dikongsi dengan pengguna lain. Apa yang anda cakap atau taip dihantar kepada perkhidmatan AI supaya TEMAN boleh membalas. TEMAN tidak menyimpan rakaman suara. Anda boleh muat turun atau padam semua data anda bila-bila masa di Profil saya.",
        },
        {
          title: "Kecemasan",
          text: "TEMAN bukan perkhidmatan kecemasan. Jika anda atau orang lain dalam bahaya, hubungi 999.",
        },
      ],
      check: "Saya telah membaca dan faham terma ini.",
      agree: "Ya, saya setuju",
    },
    nav: { calendar: "Kalendar", profile: "Profil saya", back: "Kembali", home: "Laman utama" },
    home: {
      greeting: {
        morning: "Selamat pagi",
        afternoon: "Selamat tengah hari",
        evening: "Selamat petang",
        night: "Selamat malam",
      },
      question: (name) => (name ? `${name}, apa yang anda mahu ingat hari ini?` : "Apa yang anda mahu ingat hari ini?"),
      voice: {
        label: "Suara",
        hint: "Cakap, saya simpan",
        listening: "Saya sedang mendengar. Cakap sekarang.",
        stop: "Mendengar…",
        stopHint: "Ketuk untuk simpan",
        cancel: "Batal",
        save: "Simpan sekarang",
      },
      call: { label: "Panggil", hint: "Bercakap dengan TEMAN" },
      typeLabel: "Taip untuk TEMAN",
      typePlaceholder: "Atau taip di sini…",
      add: "Tambah",
      you: "Anda",
      saved: "Disimpan ke kalendar",
      openCalendar: "Buka kalendar",
      next: "Seterusnya",
      nothingNext: "Kalendar anda masih kosong.",
      upcoming: "Akan datang",
      seeAll: "Lihat kalendar",
      emptyHint: "Tekan Suara dan cakap apa yang perlu diingat. Saya simpan untuk anda.",
      nextStep: (title, minutes) => `Langkah seterusnya: ${title} · ${minutes} min`,
      stepsDone: (done, total) => `${done}/${total} langkah siap`,
      reminderTag: "Peringatan",
      noDate: "Tiada tarikh",
      voiceUnsupported: "Suara tidak tersedia dalam pelayar ini. Anda boleh menaip, atau cuba Chrome atau Edge.",
      thinking: "Sedang berfikir…",
      offline: "Saya tak dapat hubungi pelayan TEMAN sekarang. Cuba lagi sekejap lagi.",
      tooMany: "Jom rehat seminit, kemudian cuba lagi.",
      safetyNote: "TEMAN ialah AI. Ia tidak mendiagnosis. Dalam kecemasan, hubungi 999.",
    },
    coach: {
      name: "TEMAN",
      aiTag: "AI",
      moods: {
        idle: "Sedia bila anda sedia",
        listening: "Sedang mendengar…",
        thinking: "Sedang berfikir…",
        speaking: "Sedang bercakap… (cakap sahaja untuk menyampuk)",
        reconnecting: "Menyambung semula…",
      },
      you: "Anda",
      call: {
        label: "Panggilan dengan TEMAN",
        notReady: "TEMAN belum dapat menjawab panggilan. Suara panggilan belum disediakan lagi. Cuba Suara atau taip dahulu.",
        noCredit: "TEMAN tidak dapat menjawab sekarang: kredit panggilan sudah habis.",
        micBlocked: "Mikrofon disekat. Benarkan mikrofon untuk laman ini, kemudian panggil semula.",
        noMic: "Mikrofon tidak dijumpai. Sambungkan mikrofon (atau buka laman ini melalui https), kemudian panggil semula.",
        dropped: "Panggilan terputus. Tutup, kemudian panggil semula — TEMAN akan cuba laluan sandaran jika perlu.",
        timeUp: "Masa panggilan dah habis untuk kali ini. Terima kasih sebab berbual. Panggil semula bila-bila masa.",
        end: "Tamatkan panggilan",
        mute: "Senyap",
        unmute: "Buka mikrofon",
        muted: "Mikrofon anda disenyapkan.",
        ringing: "Memanggil…",
        connected: "Disambungkan",
        firstStep: "Langkah pertama",
        due: "Tarikh akhir",
      },
    },
    calendar: {
      title: "Kalendar",
      today: "Hari ini",
      previous: "Bulan sebelum",
      next: "Bulan seterusnya",
      emptyDay: "Tiada apa-apa pada hari ini.",
      noDate: "Belum ada tarikh",
      addHint: "Untuk menambah, tekan Suara atau Panggil di laman utama.",
      due: "Tarikh akhir",
      reminder: "Peringatan",
      steps: (done, total) => `${done} daripada ${total} langkah siap`,
      markDone: "Tanda siap",
      markTodo: "Tanda belum siap",
      deleteTask: "Padam",
      deleteTaskConfirm: (title) => `Padam "${title}" dari kalendar?`,
      deleteReminder: "Padam peringatan",
      loading: "Sedang memuatkan…",
      offline: "Tak dapat memuatkan kalendar. Cuba lagi sekejap lagi.",
    },
    reminders: {
      banner: "Peringatan",
      kinds: { plan: "Rancangan", checkin: "Semakan", custom: "Peringatan anda" },
      snooze: "Tunda 10 minit",
      dismiss: "Baik",
    },
    profile: {
      title: "Profil saya",
      nameLabel: "Nama panggilan",
      namePlaceholder: "Contoh: Aina",
      languageLabel: "Bahasa",
      languages: { ms: "Bahasa Melayu", en: "English" },
      save: "Simpan",
      saved: "Disimpan.",
      voiceTitle: "Suara TEMAN",
      voiceText: "Pilih suara yang anda suka. Tekan Dengar untuk cuba.",
      voiceListen: "Dengar",
      voiceChosen: "Dipilih",
      voiceOptions: {
        aina: "Wanita muda, mesra dan menenangkan",
        siti: "Wanita berumur, jelas dan tenang",
        hakim: "Lelaki dewasa, mesra dan jelas",
        farid: "Lelaki muda, sopan dan jelas",
      },
      voiceSample: (name) => `Hai${name ? ` ${name}` : ""}! Saya TEMAN. Esok pukul sembilan pagi, saya ingatkan awak, okey?`,
      voiceFailed: "Suara tak dapat dimainkan sekarang. Cuba lagi sekejap lagi.",
      dataTitle: "Data saya",
      dataText: "Data anda peribadi dan disimpan untuk anda sahaja.",
      exportData: "Muat turun data saya",
      deleteData: "Padam semua data saya",
      deleteConfirm: "Padam semua tugasan, peringatan dan profil anda? Ini tidak boleh dibatalkan.",
      deleted: "Semua data anda telah dipadam.",
      termsTitle: "Terma dan Syarat",
      termsShow: "Baca semula",
      termsHide: "Tutup",
      helpTitle: "Perlukan bantuan sekarang?",
      helpText: "Jika anda rasa tidak selamat, hubungi talian ini. Mereka sedia mendengar.",
      emergency: "Kecemasan: 999",
      offline: "Tak dapat hubungi pelayan TEMAN sekarang. Cuba lagi sekejap lagi.",
    },
  },
  en: {
    meta: {
      title: "TEMAN, your everyday companion",
      description: "TEMAN helps you remember, plan and organise your day, by voice.",
    },
    languageSwitch: { label: "Change language", other: "ms", otherName: "Bahasa Melayu" },
    terms: {
      title: "Terms and Conditions",
      intro: "Please read before you start. It's short.",
      // TODO(decision): have these terms reviewed before public launch.
      version: "Version 1 · 6 December 2026",
      sections: [
        {
          title: "Who TEMAN is for",
          text: "TEMAN is a web app for people in Malaysia: adults with ADHD (18–59) who find attention, time, memory and daily routines hard, and older adults (60 and above) who want help remembering and managing everyday activities.",
        },
        {
          title: "TEMAN is an AI, not a doctor",
          text: "TEMAN does not diagnose and does not give medication or treatment advice. AI can make mistakes, so double-check important dates and times.",
        },
        {
          title: "Your data is private",
          text: "Your tasks, reminders and profile are kept for you only and are not shared with other users. What you say or type is sent to an AI service so TEMAN can reply. TEMAN does not keep voice recordings. You can download or delete all your data at any time in My profile.",
        },
        {
          title: "Emergencies",
          text: "TEMAN is not an emergency service. If you or someone else is in danger, call 999.",
        },
      ],
      check: "I have read and understood these terms.",
      agree: "Yes, I agree",
    },
    nav: { calendar: "Calendar", profile: "My profile", back: "Back", home: "Home" },
    home: {
      greeting: {
        morning: "Good morning",
        afternoon: "Good afternoon",
        evening: "Good evening",
        night: "Good night",
      },
      question: (name) => (name ? `${name}, what do you want to remember today?` : "What do you want to remember today?"),
      voice: {
        label: "Voice",
        hint: "Speak, I'll save it",
        listening: "I'm listening. Speak now.",
        stop: "Listening…",
        stopHint: "Tap to save",
        cancel: "Cancel",
        save: "Save now",
      },
      call: { label: "Call", hint: "Talk with TEMAN" },
      typeLabel: "Type to TEMAN",
      typePlaceholder: "Or type here…",
      add: "Add",
      you: "You",
      saved: "Saved to your calendar",
      openCalendar: "Open calendar",
      next: "Next",
      nothingNext: "Your calendar is empty.",
      upcoming: "Coming up",
      seeAll: "See calendar",
      emptyHint: "Tap Voice and say what you need to remember. I'll save it for you.",
      nextStep: (title, minutes) => `Next step: ${title} · ${minutes} min`,
      stepsDone: (done, total) => `${done}/${total} steps done`,
      reminderTag: "Reminder",
      noDate: "No date",
      voiceUnsupported: "Voice isn't available in this browser. You can type instead, or try Chrome or Edge.",
      thinking: "Thinking…",
      offline: "I can't reach the TEMAN server right now. Let's try again in a moment.",
      tooMany: "Let's pause for a minute, then try again.",
      safetyNote: "TEMAN is an AI. It does not diagnose. In an emergency, call 999.",
    },
    coach: {
      name: "TEMAN",
      aiTag: "AI",
      moods: {
        idle: "Ready when you are",
        listening: "Listening…",
        thinking: "Thinking…",
        speaking: "Speaking… (just talk to interrupt)",
        reconnecting: "Reconnecting…",
      },
      you: "You",
      call: {
        label: "Call with TEMAN",
        notReady: "TEMAN can't pick up yet: the call voice isn't set up. Try Voice or type for now.",
        noCredit: "TEMAN can't pick up right now: the call credit has run out.",
        micBlocked: "Your microphone is blocked. Allow the mic for this site, then call again.",
        noMic: "No microphone found. Connect a mic (or open this site over https), then call again.",
        dropped: "The call dropped. Hang up and call again — TEMAN will try a backup path if needed.",
        timeUp: "That's the time limit for this call. Thanks for talking. Call again any time.",
        end: "End call",
        mute: "Mute",
        unmute: "Unmute",
        muted: "Your mic is muted.",
        ringing: "Calling…",
        connected: "Connected",
        firstStep: "First step",
        due: "Due",
      },
    },
    calendar: {
      title: "Calendar",
      today: "Today",
      previous: "Previous month",
      next: "Next month",
      emptyDay: "Nothing on this day.",
      noDate: "No date yet",
      addHint: "To add something, press Voice or Call on the home screen.",
      due: "Due",
      reminder: "Reminder",
      steps: (done, total) => `${done} of ${total} steps done`,
      markDone: "Mark done",
      markTodo: "Mark not done",
      deleteTask: "Delete",
      deleteTaskConfirm: (title) => `Delete "${title}" from your calendar?`,
      deleteReminder: "Delete reminder",
      loading: "Loading…",
      offline: "Couldn't load your calendar. Let's try again in a moment.",
    },
    reminders: {
      banner: "Reminder",
      kinds: { plan: "Plan", checkin: "Check-in", custom: "Your reminder" },
      snooze: "Snooze 10 min",
      dismiss: "OK",
    },
    profile: {
      title: "My profile",
      nameLabel: "What should TEMAN call you?",
      namePlaceholder: "For example: Aina",
      languageLabel: "Language",
      languages: { ms: "Bahasa Melayu", en: "English" },
      save: "Save",
      saved: "Saved.",
      voiceTitle: "TEMAN's voice",
      voiceText: "Pick the voice you like. Press Listen to try it.",
      voiceListen: "Listen",
      voiceChosen: "Chosen",
      voiceOptions: {
        aina: "Young woman, warm and calming",
        siti: "Older woman, clear and calm",
        hakim: "Adult man, friendly and clear",
        farid: "Young man, polite and clear",
      },
      voiceSample: (name) => `Hi${name ? ` ${name}` : ""}! I'm TEMAN. I'll remind you tomorrow at nine in the morning, okay?`,
      voiceFailed: "The voice can't play right now. Try again in a moment.",
      dataTitle: "My data",
      dataText: "Your data is private and kept for you only.",
      exportData: "Download my data",
      deleteData: "Delete all my data",
      deleteConfirm: "Delete all your tasks, reminders and profile? This can't be undone.",
      deleted: "All your data has been deleted.",
      termsTitle: "Terms and Conditions",
      termsShow: "Read again",
      termsHide: "Close",
      helpTitle: "Need help now?",
      helpText: "If you don't feel safe, call one of these lines. They are there to listen.",
      emergency: "Emergency: 999",
      offline: "I can't reach the TEMAN server right now. Let's try again in a moment.",
    },
  },
};
