/**
 * BOT MATNLARI — YAGONA MANBA.
 *
 * ⚠️ MATN KOD ICHIDA YOZILMAYDI. Sabab tugmalarda ko'rinadi: oddiy
 * klaviatura tugmasi — bu MATNLI XABAR va biz uni nom bo'yicha
 * taniymiz. Tugma matni ikki joyda yozilsa (klaviaturada va
 * tekshiruvda), ular ajralib ketganda tugma shunchaki ISHLAMAY
 * qoladi — xato ham chiqmaydi.
 *
 * ⚠️ TUGMA MATNLARI O'ZARO TAKRORLANMASLIGI KERAK. Bir xil satr
 * bo'lsa, bosilgan tugma boshqa oqimni ochib yuborardi.
 *
 * ⚠️ BOT FUQARO UCHUN. Bu yerda "xodim", "ruxsat", "hisobingiz
 * bog'lanmagan" degan matnlar YO'Q va bo'lmaydi: fuqaro botga
 * yozganida u allaqachon tanilgan va undan boshqa hech narsa talab
 * qilinmaydi (mini-ilova va mobil ilova bilan AYNI qoida).
 */

export const BUTTONS = {
  SUBMIT_ISSUE: "📝 Murojaat yuborish",
  MY_ISSUES: "📋 Murojaatlarim",
  PROFILE: "👤 Profilim",
  HELP: "ℹ️ Yordam",

  // ── Oqim ichidagi tugmalar ──────────────────────────────────────
  CANCEL: "❌ Bekor qilish",
  SKIP: "⏭ O'tkazib yuborish",
  DONE: "✅ Tayyor",
  SEND: "📨 Yuborish",

  // ⚠️ AI TAKLIFINI TASDIQLASH — ALOHIDA TUGMA: taklif QAROR emas,
  // fuqaroning O'ZI tasdiqlaydi (CLAUDE.md — "mobil AI: taklif,
  // qaror emas").
  AI_ACCEPT: "✅ Ha, shu yo'nalish",
  AI_PICK: "📂 Boshqa yo'nalish",

  // ⚠️ BAYROQLAR — TAXMIN, ustuvorlikni O'ZGARTIRMAYDI: panelda
  // faqat ko'rsatiladi (CLAUDE.md).
  FLAG_HAZARD: "⚠️ Xavfli",
  FLAG_LONG: "🕰 Uzoq davom etyapti",
  FLAG_REPEAT: "🔁 Takroriy murojaat",
} as const;

/** Tugma matnlari to'plami — menyu bosilganini aniqlash uchun. */
export const BUTTON_VALUES: ReadonlySet<string> = new Set(Object.values(BUTTONS));

/** Asosiy menyu tugmalari — oqimni TASHLAB KETADI. */
export const MENU_VALUES: ReadonlySet<string> = new Set<string>([
  BUTTONS.SUBMIT_ISSUE,
  BUTTONS.MY_ISSUES,
  BUTTONS.PROFILE,
  BUTTONS.HELP,
]);

/** Fuqaroga ko'rinadigan holat nomlari. */
export const STATUS_LABELS: Record<string, string> = {
  new: "🆕 Qabul qilindi",
  in_progress: "⏳ Bajarilmoqda",
  resolved: "✅ Hal qilindi",
  rejected: "❌ Rad etildi",
};

export const TEXTS = {
  // ── KIRISH ──────────────────────────────────────────────────────
  START: (name: string) =>
    [
      `Assalomu alaykum, ${name}!`,
      "",
      "Bu bot orqali <b>muammo va murojaatlaringizni</b> to'g'ridan-to'g'ri",
      "E Murojaat tizimiga yuborishingiz mumkin.",
      "",
      "Murojaatingiz ko'rib chiqiladi va <b>javob shu chatga</b> keladi.",
      "",
      "Boshlash uchun «📝 Murojaat yuborish» tugmasini bosing.",
    ].join("\n"),

  HELP: [
    "<b>Bot qanday ishlaydi</b>",
    "",
    "1️⃣ <b>Murojaat yuborish</b> — muammoni yozasiz, surat yoki video",
    "   qo'shasiz, joyini belgilaysiz. Murojaat shtab paneliga tushadi.",
    "",
    "2️⃣ <b>Murojaatlarim</b> — yuborganlaringiz va ularning holati:",
    "   qabul qilindi → bajarilmoqda → hal qilindi.",
    "",
    "3️⃣ <b>Profilim</b> — tuman va MFY ni ko'rsatsangiz, murojaat",
    "   to'g'ri hududga tezroq yetib boradi.",
    "",
    "<b>Javob qayerga keladi?</b>",
    "Shu chatga. Alohida hech qayerga qarashingiz shart emas.",
    "",
    "<i>Murojaatingiz uchun ball beriladi — reytingda ko'rinadi.</i>",
  ].join("\n"),

  // ── MUROJAAT: 1-QADAM, MATN ─────────────────────────────────────
  //
  // ⚠️ MATN BIRINCHI, YO'NALISH KEYIN: mini-ilovada yo'nalish
  // birinchi, chunki u yerda ekranda butun ro'yxat ko'rinadi. Botda
  // esa AI matndan yo'nalishni TAKLIF qila oladi va bu fuqarodan
  // 12 ta tugmani o'qishni talab qilmaydi.
  ASK_BODY: (min: number, max: number) =>
    [
      "<b>Muammoni batafsil yozing.</b>",
      "",
      "Nima bo'ldi, qayerda, qachondan beri davom etyapti?",
      "",
      `<i>${min}–${max} belgi.</i>`,
    ].join("\n"),

  BODY_TOO_SHORT: (min: number) =>
    `Matn juda qisqa. Kamida ${min} ta belgi yozing — qisqa matndan muammoni tushunib bo'lmaydi.`,

  /**
   * ⚠️ UZUN MATN KESILMAYDI, QAYTA YOZISH TAKLIF QILINADI: kesilsa
   * odam yozganining yarmi JIMGINA yo'qolardi va u buni bilmasdi.
   */
  BODY_TOO_LONG: (max: number, actual: number) =>
    [
      `Matn juda uzun: ${actual} ta belgi (eng ko'pi ${max}).`,
      "",
      "Eng muhim qismini qoldirib, qisqartirib yuboring.",
    ].join("\n"),

  // ── MUROJAAT: 2-QADAM, YO'NALISH ────────────────────────────────
  AI_THINKING: "🤖 Yo'nalish aniqlanmoqda…",

  /**
   * ⚠️ TAKLIF — QAROR EMAS: fuqaro uni tasdiqlaydi yoki o'zi
   * tanlaydi. Shuning uchun matn SAVOL shaklida va ikkala yo'l ham
   * ochiq turadi (CLAUDE.md — "odam qarori oqimdan chiqmaydi").
   */
  /**
   * ⚠️ ASOSIY YO'NALISH HAM KO'RSATILADI ("Kommunal xizmatlar →
   * Ichimlik suvi"): yakka "Ichimlik suvi" degan taklif kontekstsiz
   * qolardi va fuqaro uni "Tozalik" bilan adashtirishi mumkin edi.
   */
  AI_SUGGESTION: (category: string, parent: string | null, org: string | null) =>
    [
      "Murojaatingiz quyidagi yo'nalishga tegishli ko'rinadi:",
      "",
      parent
        ? `📂 ${escapeHtml(parent)} → <b>${escapeHtml(category)}</b>`
        : `📂 <b>${escapeHtml(category)}</b>`,
      org ? `🏛 ${escapeHtml(org)}` : null,
      "",
      "To'g'rimi?",
    ]
      .filter((line) => line !== null)
      .join("\n"),

  PICK_CATEGORY: "Murojaat <b>yo'nalishini</b> tanlang:",

  /**
   * IKKINCHI QADAM — KICHIK YO'NALISH.
   *
   * ⚠️ TANLANGAN ASOSIY YO'NALISH NOMI QAYTA KO'RSATILADI: fuqaro
   * ikki ekran o'tgandan keyin "men nimani bosgandim" degan savolga
   * tushib qolmasligi kerak. Telegram'da oldingi xabar ko'rinmay
   * ketishi mumkin.
   */
  PICK_SUBCATEGORY: (parent: string) =>
    [
      `📂 <b>${escapeHtml(parent)}</b>`,
      "",
      "Endi <b>aniqroq</b> yo'nalishni tanlang:",
    ].join("\n"),

  /**
   * ⚠️ KATEGORIYA YO'Q — OQIM BOSHLANMAYDI. Serverda `categoryId`
   * majburiy va kategoriyasiz so'rov baribir rad etilardi. Buni
   * oldindan aytish fuqaroni matn yozib, keyin xato olishdan
   * saqlaydi.
   */
  NO_CATEGORIES:
    "Hozircha murojaat yo'nalishlari sozlanmagan. Keyinroq urinib ko'ring.",

  CATEGORY_NOT_FOUND:
    "Bu yo'nalish topilmadi. Ro'yxatdagi tugmalardan birini tanlang.",

  // ── MUROJAAT: 3-QADAM, SURAT/VIDEO ──────────────────────────────
  //
  // ⚠️ FAYL — DALIL: "chiqindi uyumi" degan murojaatning asosi aynan
  // surat. Shuning uchun so'raladi, lekin MAJBURIY emas — ba'zi
  // muammoning surati bo'lmaydi (masalan, hujjat yuritish).
  ASK_MEDIA: (max: number) =>
    [
      "📷 <b>Surat yoki video yuboring.</b>",
      "",
      "Muammoni ko'rsatadigan surat murojaatni tezroq hal qilishga",
      "yordam beradi.",
      "",
      `<i>Eng ko'pi ${max} ta. Surat shart emas — «⏭ O'tkazib yuborish» ni bosing.</i>`,
    ].join("\n"),

  MEDIA_ADDED: (count: number, max: number) =>
    `✅ Qabul qilindi (${count}/${max}). Yana yuboring yoki «✅ Tayyor» ni bosing.`,

  MEDIA_LIMIT: (max: number) =>
    `Eng ko'pi ${max} ta fayl. «✅ Tayyor» ni bosing.`,

  /**
   * ⚠️ FAYL QABUL QILINMAGANDA SABAB AYTILADI: tur baytdan
   * aniqlanadi va `.pdf`/`.apk` rad etiladi. Jim tashlab yuborilsa,
   * fuqaro "yuborildi" deb o'ylardi.
   */
  MEDIA_REJECTED: (reason: string) => `⚠️ ${reason}`,

  MEDIA_WRONG_TYPE:
    "Faqat surat yoki video qabul qilinadi. Hujjat va boshqa fayllar ilova qilinmaydi.",

  // ── MUROJAAT: 4-QADAM, JOY ──────────────────────────────────────
  //
  // ⚠️ TELEGRAM'NING O'Z JOY TUGMASI ishlatiladi: u aniq koordinata
  // beradi va fuqarodan manzilni yozishni talab qilmaydi. Qo'lda
  // yozilgan manzil ham qabul qilinadi — hamma ham joylashuvini
  // ulashishni istamaydi.
  ASK_FULLNAME: [
    "👤 <b>Ism va familiyangizni kiriting</b>",
    "",
    "Masalan: <i>Alisher Valiyev</i>",
    "",
    "<i>Bu ma'lumot bir marta saqlanadi va keyingi murojaatlarda qayta so'ralmaydi.</i>",
  ].join("\n"),

  FULLNAME_INVALID: [
    "⚠️ Iltimos, <b>ism va familiyangizni</b> kamida ikki so'z bilan to'liq yozing.",
    "",
    "Masalan: <i>Alisher Valiyev</i>",
  ].join("\n"),

  FULLNAME_SAVED: (first: string, last: string) =>
    `✅ Saqlandi: <b>${escapeHtml(first)} ${escapeHtml(last)}</b>`,

  AREA_CONFIRM: (district: string, mahalla: string) =>
    [
      `📍 <b>Hududingiz:</b> ${escapeHtml(district)}, ${escapeHtml(mahalla)}`,
      "",
      "Murojaat shu hudud bo'yicha yuborilsinmi?",
    ].join("\n"),

  AREA_SAVED: (district: string, mahalla: string) =>
    `✅ Hudud: <b>${escapeHtml(district)}, ${escapeHtml(mahalla)}</b>`,

  PICK_DISTRICT_INLINE: "🏙 <b>Tuman yoki shaharni tanlang:</b>",

  PICK_MAHALLA_INLINE: (
    district: string,
    page: number,
    totalPages: number,
    search: string | null,
  ) =>
    [
      `🏘 <b>${escapeHtml(district)}</b> — mahallani (MFY) tanlang (${page}/${totalPages}-sahifa)`,
      search ? `🔎 Qidiruv: <b>${escapeHtml(search)}</b>` : null,
      "",
      "<i>Tez topish uchun mahalla nomidan bir necha harf yozib yuborishingiz ham mumkin.</i>",
    ]
      .filter((line) => line !== null)
      .join("\n"),

  MAHALLA_EMPTY_SEARCH: (district: string, search: string) =>
    [
      `🏘 <b>${escapeHtml(district)}</b> tumanida «${escapeHtml(search)}» bo'yicha mahalla topilmadi.`,
      "",
      "<i>Boshqa so'z yozing yoki «🔄 Hammasini ko'rsatish» tugmasini bosing.</i>",
    ].join("\n"),

  ASK_LOCATION: [
    "📍 <b>Aniq manzilni (ko'cha, uy, mo'ljal) yozing yoki Telegram lokatsiyasini yuboring.</b>",
    "",
    "Pastdagi «📍 Joylashuvni yuborish» tugmasini bosing —",
    "yoki manzilni matn bilan yozing (masalan: «Navoiy ko'chasi, 12-uy»).",
    "",
    "<i>Manzil yoki joylashuv ko'rsatish majburiy.</i>",
  ].join("\n"),

  ADDRESS_TOO_SHORT:
    "Manzil juda qisqa. Kamida 3 ta belgi yozing (masalan: Navoiy ko'chasi, 12-uy) yoki pastdagi tugma orqali lokatsiya yuboring.",

  LOCATION_SAVED: "📍 Joylashuv qabul qilindi.",
  ADDRESS_SAVED: (address: string) => `📍 Manzil: <b>${address}</b>`,

  ADDRESS_TOO_LONG: (max: number) =>
    `Manzil juda uzun (eng ko'pi ${max} ta belgi). Qisqaroq yozing.`,

  // ── MUROJAAT: 5-QADAM, BAYROQLAR VA TASDIQ ──────────────────────
  //
  // ⚠️ BAYROQLAR USTUVORLIKNI O'ZGARTIRMAYDI: ular TAXMIN va panelda
  // faqat ko'rsatiladi. Aks holda "shoshilinch" tugmasini har kim
  // bosib, navbat ma'nosini yo'qotardi (CLAUDE.md).
  ASK_FLAGS: [
    "Murojaatingizga tegishli belgilarni tanlang:",
    "",
    "<i>Belgilar navbatni o'zgartirmaydi — ular xodimga muammoni</i>",
    "<i>to'g'ri tushunishga yordam beradi.</i>",
    "",
    "Hech biri tegishli bo'lmasa — «✅ Tayyor».",
  ].join("\n"),

  FLAG_ON: (label: string) => `✅ Belgilandi: ${label}`,
  FLAG_OFF: (label: string) => `⬜️ Olib tashlandi: ${label}`,

  REVIEW: (data: {
    fullName?: string | null;
    phone?: string | null;
    area?: string | null;
    category: string;
    body: string;
    photos: number;
    place: string | null;
    flags: string[];
    org: string | null;
    slaHours: number;
  }) =>
    [
      "<b>Murojaatingizni tekshiring</b>",
      "",
      data.fullName ? `👤 Fuqaro: <b>${escapeHtml(data.fullName)}</b>` : null,
      data.phone ? `📞 Telefon: <b>${escapeHtml(data.phone)}</b>` : null,
      data.area ? `🏘 Hudud: <b>${escapeHtml(data.area)}</b>` : null,
      `📂 Yo'nalish: <b>${escapeHtml(data.category)}</b>`,
      data.org ? `🏛 Ijrochi: ${data.org}` : null,
      `⏱ Ko'rib chiqish muddati: ${data.slaHours} soat`,
      "",
      `📝 ${escapeHtml(truncate(data.body, 400))}`,
      "",
      data.photos > 0 ? `📷 Ilova: ${data.photos} ta fayl` : "📷 Ilova: yo'q",
      data.place ? `📍 ${escapeHtml(data.place)}` : "📍 Joy ko'rsatilmagan",
      data.flags.length > 0 ? `🏷 ${data.flags.join(", ")}` : null,
      "",
      "Hammasi to'g'ri bo'lsa — «📨 Yuborish».",
    ]
      .filter((line) => line !== null)
      .join("\n"),

  SENDING: "📨 Yuborilmoqda…",

  SENT: (data: { publicNo: string; org: string | null; due: string | null }) =>
    [
      "✅ <b>Murojaatingiz qabul qilindi</b>",
      "",
      `Raqam: <code>${data.publicNo}</code>`,
      data.org ? `Ijrochi: <b>${data.org}</b>` : null,
      data.due ? `Muddat: <b>${data.due}</b>` : null,
      "",
      "Javob shu chatga keladi.",
      "Holatini «📋 Murojaatlarim» bo'limida kuzatishingiz mumkin.",
    ]
      .filter((line) => line !== null)
      .join("\n"),

  CANCELLED: "Bekor qilindi.",

  // ── MUROJAATLARIM ───────────────────────────────────────────────
  APPEALS_EMPTY: [
    "Sizda hali murojaat yo'q.",
    "",
    "«📝 Murojaat yuborish» tugmasi orqali birinchisini yuboring.",
  ].join("\n"),

  APPEALS_HEADER: (counts: { all: number; open: number; resolved: number }) =>
    [
      "<b>📋 Murojaatlaringiz</b>",
      "",
      `Jami: <b>${counts.all}</b> · Jarayonda: <b>${counts.open}</b> · Hal qilingan: <b>${counts.resolved}</b>`,
    ].join("\n"),

  APPEAL_ITEM: (data: {
    publicNo: string;
    title: string;
    status: string;
    category: string;
    createdAt: string;
    place: string | null;
  }) =>
    [
      `<code>${data.publicNo}</code> — ${STATUS_LABELS[data.status] ?? data.status}`,
      `📂 ${escapeHtml(data.category)}`,
      `📝 ${escapeHtml(truncate(data.title, 100))}`,
      data.place ? `📍 ${escapeHtml(data.place)}` : null,
      `🗓 ${data.createdAt}`,
    ]
      .filter((line) => line !== null)
      .join("\n"),

  // ── PROFIL ──────────────────────────────────────────────────────
  PROFILE: (data: {
    name: string;
    phone: string | null;
    district: string | null;
    mahalla: string | null;
    points: number;
    stats: { total: number; open: number; resolved: number };
  }) =>
    [
      "<b>👤 Profilingiz</b>",
      "",
      `Ism: <b>${escapeHtml(data.name)}</b>`,
      `Telefon: ${data.phone ? `<b>${escapeHtml(data.phone)}</b>` : "<i>ko'rsatilmagan</i>"}`,
      `Tuman: ${data.district ? `<b>${escapeHtml(data.district)}</b>` : "<i>ko'rsatilmagan</i>"}`,
      `MFY: ${data.mahalla ? `<b>${escapeHtml(data.mahalla)}</b>` : "<i>ko'rsatilmagan</i>"}`,
      "",
      `⭐️ Ball: <b>${data.points}</b>`,
      `📋 Murojaat: <b>${data.stats.total}</b> (jarayonda ${data.stats.open}, hal qilingan ${data.stats.resolved})`,
      "",
      "<i>Tuman va MFY ni ko'rsatsangiz, murojaatingiz to'g'ri</i>",
      "<i>hududga tezroq yetib boradi.</i>",
    ].join("\n"),

  PROFILE_PICK_DISTRICT: "Tumaningizni tanlang:",
  PROFILE_PICK_MAHALLA: (district: string) =>
    `<b>${escapeHtml(district)}</b> — MFY ni tanlang:`,
  PROFILE_ASK_PHONE: [
    "📞 Telefon raqamingizni yuboring.",
    "",
    "Pastdagi tugmani bosing yoki raqamni yozing.",
    "",
    "<i>Raqam faqat murojaatingiz bo'yicha bog'lanish uchun kerak.</i>",
  ].join("\n"),

  PROFILE_SAVED: "✅ Profilingiz yangilandi.",

  /**
   * ⚠️ RAQAM NOTO'G'RI — SABAB AYTILADI. "Xatolik yuz berdi" degan
   * umumiy matn fuqaroga nima qilishni ko'rsatmasdi va u bir xil
   * noto'g'ri raqamni qayta-qayta yuborardi.
   */
  PHONE_INVALID: [
    "Raqam noto'g'ri ko'rinyapti. Namuna: <b>+998 90 123 45 67</b>",
    "",
    "<i>Pastdagi tugma orqali ulashish eng ishonchli yo'l.</i>",
  ].join("\n"),

  // ── MUROJAAT: TELEFON QADAMI ────────────────────────────────────
  //
  // ⚠️ SABAB AYTILADI, QURUQ TALAB QO'YILMAYDI. "Raqam majburiy"
  // degan gap odamni botdan qaytarardi; "xodim shu raqam orqali
  // bog'lanadi" esa nima uchun kerakligini tushuntiradi.
  APPEAL_ASK_PHONE: [
    "📞 <b>Avval telefon raqamingizni yuboring.</b>",
    "",
    "Murojaatingiz bo'yicha xodim siz bilan shu raqam orqali",
    "bog'lanadi — shuning uchun u majburiy.",
    "",
    "Pastdagi tugmani bosing yoki raqamni yozing.",
  ].join("\n"),

  APPEAL_PHONE_SAVED: (phone: string) =>
    `✅ Raqam saqlandi: <b>${escapeHtml(phone)}</b>`,

  // ── UMUMIY ──────────────────────────────────────────────────────
  UNKNOWN:
    "Tushunmadim. Pastdagi tugmalardan foydalaning yoki /start ni bosing.",

  ERROR_GENERIC: "Xatolik yuz berdi. Keyinroq qayta urinib ko'ring.",
} as const;

/* ══════════════════════════════════════════════════════════════════════
 * ADMIN PANELI — XODIM UCHUN
 * ══════════════════════════════════════════════════════════════════════
 *
 * ⚠️ BU MATNLAR `TEXTS` DAN ALOHIDA va bu ataylab: yuqoridagi to'plam
 * FUQARO uchun ("bu yerda xodim, ruxsat degan matnlar yo'q" — fayl
 * boshidagi izoh). Aralashtirilsa, fuqaro oqimiga xodim tili sizib
 * kirardi.
 *
 * ⚠️ TUGMALARI HAM ALOHIDA va `MENU_VALUES` GA QO'SHILMAYDI: ular
 * faqat admin oqimida ko'rinadi.
 */

export const ADMIN_BUTTONS = {
  BROADCAST: "📢 Xabar yuborish",
  HISTORY: "🗂 Oxirgi tarqatmalar",
  EXIT: "🚪 Chiqish",

  // ── Auditoriya ──────────────────────────────────────────────────
  //
  // ⚠️ KANAL GURUHDAN AJRATILGAN: kanalda e'lon yuzlab
  // obunachiga bir xabar bilan yetadi va uni o'chirib bo'lmaydi.
  // Bitta tugmada bo'lsa, xodim "guruhlarga yubordim" deb o'ylab,
  // rasmiy kanallarga ham tarqatgan bo'lardi.
  TO_CITIZENS: "👥 Bot foydalanuvchilariga",
  TO_ACTIVE: "⚡️ Faol foydalanuvchilarga",
  TO_GROUPS: "💬 MFY guruhlariga",
  TO_CHANNELS: "📡 MFY kanallariga",
  TO_BOTH: "📣 Fuqaro + guruh",
  TO_ALL: "🌍 Hammaga",

  // ── Hudud ───────────────────────────────────────────────────────
  ALL_PROVINCE: "🌐 Butun viloyat",
  WHOLE_DISTRICT: "🏙 Butun tuman",

  // ── Uzatish usuli ───────────────────────────────────────────────
  //
  // ⚠️ IKKI USUL — MIJOZ TALABI: "forward qilish orqali, asl holatda
  // ham yuborish". Forward manbani ko'rsatadi, nusxa esa botning o'z
  // xabari bo'lib ko'rinadi.
  MODE_FORWARD: "↪️ Uzatish (manba ko'rinadi)",
  MODE_COPY: "📄 Asl holatda (manbasiz)",

  // ── Sozlamalar ────────────────────────────────────────────────────────────
  //
  // ⚠️ TUGMA HOLATNI KO'RSATADI: "ovozsiz" deb yozilsa, xodim
  // uni bosish kerakmi yoki allaqachon yoqilganmi deb ikkilanardi.
  OPT_SILENT_ON: "🔕 Ovozsiz: yoqilgan",
  OPT_SILENT_OFF: "🔔 Ovozsiz: o'chiq",
  OPT_PIN_ON: "📌 Qadash: yoqilgan",
  OPT_PIN_OFF: "📌 Qadash: o'chiq",
  OPT_DONE: "➡️ Davom etish",

  CONFIRM: "✅ Yuborish",
  BACK: "⬅️ Ortga",

  /** ⚠️ Oxirgi tarqatmani to'xtatish — ro'yxat ostida. */
  STOP_LAST: "🛑 Oxirgisini to'xtatish",

  // ── Takrorlanish ────────────────────────────────────────────────
  //
  // ⚠️ "BIR MARTA" BIRINCHI VA STANDART: tarqatmaning aksariyati
  // bir martalik va takroriy tanlov birinchi turganda xodim uni
  // bexosdan bosib, xabar har kuni ketib qolardi.
  SCHEDULES: "🔁 Takroriy tarqatmalar",
  REPEAT_ONCE: "➡️ Bir marta yuborilsin",
  REPEAT_DAILY: "🔅 Har kuni",
  REPEAT_WEEKLY: "📅 Har hafta",
  REPEAT_HOURLY: "⏱ Har soat",
  REPEAT_DAYS_DONE: "➡️ Kunlar tanlandi",
  /** Qoidani to'xtatish yoki qayta yoqish — ro'yxat ostida. */
  SCHEDULE_TOGGLE: "⏸ Qoidani to'xtatish / yoqish",
} as const;

export const ADMIN_BUTTON_VALUES: ReadonlySet<string> = new Set(
  Object.values(ADMIN_BUTTONS),
);

export const ADMIN_TEXTS = {
  DENIED: [
    "Bu bo'lim faqat tizim xodimlari uchun.",
    "",
    "<i>Agar siz xodim bo'lsangiz, panelda Telegram hisobingiz",
    "bog'langanini tekshiring (Adminlar → tahrirlash → Telegram ID).</i>",
  ].join("\n"),

  MENU: (data: { name: string; scope: string }) =>
    [
      `<b>⚙️ Admin paneli</b> — ${escapeHtml(data.name)}`,
      `Qamrov: <b>${escapeHtml(data.scope)}</b>`,
      "",
      "Bu yerdan tuman yoki MFY kesimida xabar tarqatishingiz mumkin.",
      "",
      "<i>Fuqaro bo'limiga qaytish uchun «🚪 Chiqish».</i>",
    ].join("\n"),

  PICK_AUDIENCE: [
    "<b>Kimga yuboriladi?</b>",
    "",
    "👥 <b>Bot foydalanuvchilari</b> — shaxsiy chatga, har kimga alohida.",
    "⚡️ <b>Faol</b> — oxirgi 30 kunda botni ishlatganlar.",
    "💬 <b>MFY guruhlari</b> — guruh yozishmasiga, hamma ko'radi.",
    "📡 <b>MFY kanallari</b> — obunachilarga e'lon bo'lib chiqadi.",
    "",
    "<i>Guruhga yuborilgan xabarni o'chirib bo'lmaydi.</i>",
  ].join("\n"),

  /**
   * ⚠️ SOZLAMALAR ALOHIDA QADAM: ularni tasdiqlash matniga
   * qo'shib yuborish mumkin edi, lekin o'shanda ularni
   * O'ZGARTIRISH yo'li bo'lmasdi — xodim butun oqimni boshidan
   * boshlashi kerak bo'lardi.
   */
  PICK_OPTIONS: [
    "<b>Qo'shimcha sozlamalar</b>",
    "",
    "🔕 <b>Ovozsiz</b> — bildirishnoma kelmaydi (tungi xabar uchun).",
    "📌 <b>Qadash</b> — xabar guruh va kanal tepasiga mahkamlanadi.",
    "",
    "<i>Kerak bo'lmasa — «➡️ Davom etish».</i>",
  ].join("\n"),

  PICK_DISTRICT: "<b>Qaysi tuman?</b>",
  PICK_MAHALLA: (district: string) =>
    `<b>${escapeHtml(district)}</b> — MFY ni tanlang yoki butun tumanga yuboring:`,

  ASK_CONTENT: [
    "<b>Endi xabarni yuboring.</b>",
    "",
    "• Oddiy matn yozsangiz — u matn sifatida tarqatiladi.",
    "• Biror xabarni <b>forward</b> qilsangiz — uni asl holida yoki",
    "  manbasi bilan uzatish mumkin (surat, video, fayl ham bo'ladi).",
  ].join("\n"),

  PICK_MODE: [
    "<b>Qanday yuborilsin?</b>",
    "",
    "↪️ <b>Uzatish</b> — xabarda «Forwarded from …» yozuvi qoladi.",
    "📄 <b>Asl holatda</b> — manba ko'rinmaydi, xabar botdan kelgandek.",
  ].join("\n"),

  /**
   * ⚠️ TASDIQ EKRANIDA SON KO'RSATILADI. "1 240 kishiga yuboriladi"
   * degan raqam hudud noto'g'ri tanlanganini TO'XTATADI — usiz xato
   * faqat yuborilgandan KEYIN bilinardi.
   */
  CONFIRM: (data: {
    audience: string;
    area: string;
    mode: string;
    citizens: number;
    groups: number;
    channels: number;
    silent: boolean;
    pinMessage: boolean;
    preview: string | null;
    /**
     * ⚠️ TAKRORLANISH TASDIQDA KO'RSATILADI: "har kuni" degan
     * tanlov bir marta bosiladi, xabar esa OYLAB ketadi — va
     * guruhga yuborilganini o'chirib bo'lmaydi. Aytilmasa, xodim
     * buni faqat ertasi kuni sezardi.
     *
     * ⚠️ `null` — BIR MARTALIK: qator UMUMAN chiqmaydi. "Bir
     * marta" deb yozilsa, u har tasdiqda ko'rinib, muhim
     * qatorlarni ko'zdan yashirardi.
     */
    repeat?: string | null;
  }) =>
    [
      "<b>Tekshiring</b>",
      "",
      `Kimga: <b>${escapeHtml(data.audience)}</b>`,
      `Hudud: <b>${escapeHtml(data.area)}</b>`,
      `Usul: <b>${escapeHtml(data.mode)}</b>`,
      ...(data.repeat ? [`🔁 Takrorlanish: <b>${escapeHtml(data.repeat)}</b>`] : []),
      "",
      `👥 Fuqaro: <b>${data.citizens}</b>`,
      `💬 Guruh: <b>${data.groups}</b>`,
      // ⚠️ KANAL ALOHIDA QATOR: guruh soniga qo'shilsa, xodim
      // kanallarga ham ketayotganini bilmasdi.
      ...(data.channels > 0 ? [`📡 Kanal: <b>${data.channels}</b>`] : []),
      ...(data.silent || data.pinMessage
        ? [
            "",
            [data.silent ? "🔕 ovozsiz" : null, data.pinMessage ? "📌 qadaladi" : null]
              .filter(Boolean)
              .join(" · "),
          ]
        : []),
      ...(data.preview
        ? ["", "<b>Matn:</b>", `<i>${escapeHtml(truncate(data.preview, 400))}</i>`]
        : []),
      "",
      data.repeat
        ? "<i>Qoida to'xtatilmaguncha xabar belgilangan vaqtlarda qayta-qayta ketadi.</i>"
        : "<i>Yuborilgan xabarni qaytarib bo'lmaydi.</i>",
    ].join("\n"),

  EMPTY_AUDIENCE: [
    "Bu kesimda hech kim topilmadi.",
    "",
    "<i>Boshqa hudud yoki auditoriyani tanlab ko'ring.</i>",
  ].join("\n"),

  /**
   * ⚠️ "YUBORILDI" EMAS, "BOSHLANDI": tarqatma fon'da ketadi va
   * minglab xabar bir necha daqiqa davom etadi. "Yuborildi" deyilsa,
   * xodim darhol natija kutib, "ishlamadi" deb o'ylardi.
   */
  STARTED: (total: number) =>
    [
      "📨 <b>Tarqatma boshlandi.</b>",
      "",
      `Manzillar soni: <b>${total}</b>`,
      "",
      "<i>Natijani «🗂 Oxirgi tarqatmalar» dan ko'rishingiz mumkin.</i>",
    ].join("\n"),

  HISTORY_EMPTY: "Hali tarqatma yuborilmagan.",

  // ── Takroriy tarqatma ───────────────────────────────────────────

  /**
   * ⚠️ TAKRORIYLIK OQIBATI OCHIQ YOZILADI: "har kuni" degan
   * tanlov bir marta bosiladi, xabar esa OYLAB ketadi — va
   * guruhga yuborilganini o'chirib bo'lmaydi.
   */
  PICK_REPEAT: [
    "<b>Qachon yuborilsin?</b>",
    "",
    "➡️ <b>Bir marta</b> — hoziroq yuboriladi.",
    "🔅 <b>Har kuni</b> — siz ko'rsatgan vaqtlarda.",
    "📅 <b>Har hafta</b> — tanlangan kunlarda.",
    "⏱ <b>Har soat</b> — har soatning belgilangan daqiqasida.",
    "",
    "<i>Takroriy qoida to'xtatilmaguncha ishlaydi.</i>",
  ].join("\n"),

  PICK_DAYS: (selected: string[]) =>
    [
      "<b>Hafta kunlarini tanlang.</b>",
      "",
      selected.length > 0
        ? `Tanlandi: <b>${escapeHtml(selected.join(", "))}</b>`
        : "<i>Hali hech qaysi kun tanlanmagan.</i>",
      "",
      "<i>Bosish bilan qo'shiladi yoki olib tashlanadi. Tugatgach — «➡️ Kunlar tanlandi».</i>",
    ].join("\n"),

  /**
   * ⚠️ VAQT TOSHKENT BO'YICHA DEB AYTILADI: server `+5` ni
   * doimiy deb oladi va xodim chet elda bo'lsa, "9:00" boshqa
   * vaqtda chiqib, sababini hech kim topa olmasdi.
   */
  ASK_TIMES: [
    "<b>Soat nechada yuborilsin?</b>",
    "",
    "Vaqtni <b>SS:DD</b> ko'rinishida yozing — masalan <code>09:00</code>.",
    "Bir nechta bo'lsa, vergul bilan: <code>09:00, 18:30</code>.",
    "",
    "<i>Vaqt Toshkent bo'yicha.</i>",
  ].join("\n"),

  ASK_MINUTE: [
    "<b>Har soatning qaysi daqiqasida?</b>",
    "",
    "0 dan 59 gacha son yozing — masalan <code>0</code> (har soat 00 da).",
  ].join("\n"),

  BAD_TIMES: [
    "Vaqtni tushunmadim.",
    "",
    "<i>Masalan: <code>09:00</code> yoki <code>09:00, 18:30</code>.</i>",
  ].join("\n"),

  BAD_MINUTE: "0 dan 59 gacha son yozing — masalan <code>0</code>.",

  NEED_DAYS: "Kamida bitta hafta kunini tanlang.",

  /**
   * ⚠️ "YUBORILDI" EMAS, "QO'SHILDI": qoida kelajak uchun va
   * xabar HOZIR ketmaydi. "Yuborildi" deyilsa, xodim natijani
   * izlab, "ishlamadi" deb o'ylardi.
   */
  SCHEDULE_CREATED: (data: { repeat: string; next: string; total: number }) =>
    [
      "🔁 <b>Takroriy tarqatma qo'shildi.</b>",
      "",
      `Takrorlanish: <b>${escapeHtml(data.repeat)}</b>`,
      `Keyingi yuborish: <b>${escapeHtml(data.next)}</b>`,
      `Manzillar soni: <b>${data.total}</b>`,
      "",
      "<i>«🔁 Takroriy tarqatmalar» dan to'xtatish mumkin.</i>",
    ].join("\n"),

  SCHEDULES_EMPTY: [
    "Takroriy tarqatma yo'q.",
    "",
    "<i>Xabar yuborish oqimida «🔅 Har kuni» yoki «📅 Har hafta» ni tanlang.</i>",
  ].join("\n"),

  SCHEDULES: (
    items: {
      index: number;
      repeat: string;
      audience: string;
      area: string;
      next: string;
      active: boolean;
      runCount: number;
      preview: string | null;
      error: string | null;
    }[],
  ) =>
    [
      "<b>🔁 Takroriy tarqatmalar</b>",
      "",
      ...items.flatMap((item) => [
        `<b>${item.index}.</b> ${escapeHtml(item.repeat)} · ${escapeHtml(item.audience)} · ${escapeHtml(item.area)}`,
        item.active
          ? `   Keyingisi: <b>${escapeHtml(item.next)}</b>${item.runCount > 0 ? ` · ${item.runCount} marta yuborilgan` : ""}`
          : "   ⏸ <b>To'xtatilgan</b>",
        ...(item.error ? [`   ⚠️ ${escapeHtml(truncate(item.error, 120))}`] : []),
        ...(item.preview
          ? [`   <i>${escapeHtml(truncate(item.preview, 120))}</i>`]
          : []),
        "",
      ]),
    ].join("\n"),

  PICK_SCHEDULE: [
    "<b>Qaysi qoida?</b>",
    "",
    "<i>Tartib raqamini bosing — faol bo'lsa to'xtatiladi, to'xtatilgan bo'lsa qayta yoqiladi.</i>",
  ].join("\n"),

  SCHEDULE_TOGGLED: (data: { active: boolean; next: string }) =>
    data.active
      ? [
          "▶️ <b>Qoida yoqildi.</b>",
          "",
          `Keyingi yuborish: <b>${escapeHtml(data.next)}</b>`,
        ].join("\n")
      : [
          "⏸ <b>Qoida to'xtatildi.</b>",
          "",
          "<i>Xabar endi yuborilmaydi. Qayta yoqish mumkin.</i>",
        ].join("\n"),

  NOTHING_TO_STOP: [
    "To'xtatadigan tarqatma yo'q.",
    "",
    "<i>Hammasi allaqachon tugagan.</i>",
  ].join("\n"),

  /**
   * ⚠️ YUBORILGANLAR SONI AYTILADI: "to'xtatildi" degan
   * so'z xabar HECH KIMGA yetmagandek taassurot qoldirardi —
   * holbuki yuborilganini qaytarib bo'lmaydi.
   */
  STOPPED: (sent: number) =>
    [
      "🛑 <b>Tarqatma to'xtatilmoqda.</b>",
      "",
      `Allaqachon yuborilgan: <b>${sent}</b> ta xabar — ularni qaytarib bo'lmaydi.`,
      "",
      "<i>Qolganlariga yuborilmaydi.</i>",
    ].join("\n"),

  HISTORY: (
    items: {
      at: string;
      audience: string;
      area: string;
      status: string;
      sent: number;
      failed: number;
      blocked: number;
      total: number;
      preview: string | null;
    }[],
  ) =>
    [
      "<b>🗂 Oxirgi tarqatmalar</b>",
      "",
      ...items.flatMap((item) => [
        `${item.at} · <b>${escapeHtml(item.audience)}</b> · ${escapeHtml(item.area)}`,
        // ⚠️ BLOKLAGANLAR ALOHIDA: ular "xato" emas va bitta
        // songa qo'shilsa, xodim har tarqatmadan keyin qo'rqinchli
        // raqamni ko'rib, sababini izlab yurardi.
        `${escapeHtml(item.status)} — ${item.sent}/${item.total} yetdi${
          item.failed > 0 ? `, ${item.failed} xato` : ""
        }${item.blocked > 0 ? `, ${item.blocked} bloklagan` : ""}`,
        ...(item.preview ? [`<i>${escapeHtml(truncate(item.preview, 120))}</i>`] : []),
        "",
      ]),
    ].join("\n"),

  CANCELLED: "Tarqatma bekor qilindi.",
  EXITED: "Admin bo'limidan chiqdingiz.",

  NEED_CONTENT: "Avval xabarni yuboring yoki forward qiling.",
} as const;

/** Auditoriya nomlari — panel va botda AYNI atama ishlatiladi. */
export const AUDIENCE_LABELS: Record<string, string> = {
  citizens: "Bot foydalanuvchilari",
  citizens_active: "Faol foydalanuvchilar",
  groups: "MFY guruhlari",
  channels: "MFY kanallari",
  chats: "Tanlangan chatlar",
  both: "Fuqarolar va guruhlar",
  all: "Hammaga",
};

/**
 * TAKRORLANISH YORLIQLARI.
 *
 * ⚠️ PANELDAGI `REPEAT_LABELS` NING KO'ZGUSI (`admin/.../labels.ts`):
 * botda import yo'q — ikki mustaqil repo. Qiymat qo'shilsa,
 * IKKALASI ham tahrirlanadi.
 */
export const REPEAT_LABELS: Record<string, string> = {
  hourly: "Har soat",
  daily: "Har kuni",
  weekly: "Har hafta",
};

/**
 * HAFTA KUNLARI — `0` = YAKSHANBA.
 *
 * ⚠️ TARTIB DUSHANBADAN, LEKIN INDEKS O'ZGARMAYDI: O'zbekistonda
 * hafta dushanbadan boshlanadi, `Date.getUTCDay()` esa
 * yakshanbani `0` deb beradi — massiv tartibini o'zgartirib
 * indeksni ham surish eng ko'p xato qilinadigan joy bo'lardi.
 */
export const WEEKDAYS: { value: number; short: string; label: string }[] = [
  { value: 1, short: "Du", label: "Dushanba" },
  { value: 2, short: "Se", label: "Seshanba" },
  { value: 3, short: "Ch", label: "Chorshanba" },
  { value: 4, short: "Pa", label: "Payshanba" },
  { value: 5, short: "Ju", label: "Juma" },
  { value: 6, short: "Sh", label: "Shanba" },
  { value: 0, short: "Ya", label: "Yakshanba" },
];

export const MODE_LABELS: Record<string, string> = {
  text: "Matn",
  forward: "Uzatish (manba bilan)",
  copy: "Asl holatda",
};

export const BROADCAST_STATUS_LABELS: Record<string, string> = {
  scheduled: "🗓 Rejalashtirilgan",
  cancelled: "🛑 To'xtatilgan",
  draft: "✏️ Qoralama",
  pending: "⏳ Navbatda",
  sending: "📨 Yuborilmoqda",
  done: "✅ Tugadi",
  failed: "❌ Xato",
};

/**
 * ⚠️ HTML QALQONI: fuqaro matni `parse_mode: "HTML"` bilan
 * yuborilganda `<` belgisi xabarni BUZADI — Telegram butun xabarni
 * rad etadi va fuqaro javob ko'rmay qolardi. Matn bizniki emas,
 * shuning uchun har doim qalqondan o'tkaziladi.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Uzun matnni ko'rsatish uchun qisqartiradi (SAQLASHDA emas). */
export function truncate(value: string, max: number): string {
  const trimmed = value.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}
