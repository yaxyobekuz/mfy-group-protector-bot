/**
 * KLAVIATURALAR.
 *
 * ⚠️ ODDIY KLAVIATURA ISHLATILADI (`Keyboard`), inline EMAS. Sabab:
 * oddiy klaviatura doimiy ko'rinib turadi va fuqaro uni har xabardan
 * keyin qaytadan chaqirishi kerak emas. Bundan tashqari joylashuv va
 * telefon ulashish FAQAT oddiy klaviaturada mavjud
 * (`request_location`, `request_contact`) — inline tugma buni qila
 * olmaydi.
 *
 * ⚠️ BUNING NARXI BOR va u bilinadi: oddiy tugma — MATNLI XABAR,
 * ya'ni bizga faqat NOM qaytadi, `id` emas. Shuning uchun kategoriya
 * va hudud NOM BO'YICHA va faqat FAOLLAR orasidan topiladi
 * (`appeal/handler.ts`): klaviatura MIJOZDA qoladi va ro'yxat shu
 * orada o'zgargan bo'lishi mumkin.
 */

import { InlineKeyboard, Keyboard } from "grammy";

import { ADMIN_BUTTONS, BUTTONS, WEEKDAYS } from "./texts";

/** Asosiy menyu. */
export const mainMenu = (): Keyboard =>
  new Keyboard()
    .text(BUTTONS.SUBMIT_ISSUE)
    .row()
    .text(BUTTONS.MY_ISSUES)
    .text(BUTTONS.PROFILE)
    .row()
    .text(BUTTONS.HELP)
    .resized();

/** Matn yozish bosqichi — faqat bekor qilish. */
export const cancelKeyboard = (): Keyboard =>
  new Keyboard().text(BUTTONS.CANCEL).resized();

/**
 * AI TAKLIFI.
 *
 * ⚠️ IKKALA YO'L HAM OCHIQ: taklif — QAROR EMAS va fuqaro uni rad
 * etib, ro'yxatdan o'zi tanlay oladi (CLAUDE.md — "mobil AI: taklif,
 * qaror emas").
 */
export const suggestionKeyboard = (): Keyboard =>
  new Keyboard()
    .text(BUTTONS.AI_ACCEPT)
    .row()
    .text(BUTTONS.AI_PICK)
    .row()
    .text(BUTTONS.CANCEL)
    .resized();

/**
 * Ro'yxatdan tanlash (kategoriya, tuman, MFY).
 *
 * ⚠️ IKKI USTUNDA: nomlar uzun ("Yo'l va infratuzilma") va bir
 * ustunda ro'yxat ekranni to'ldirib yuborardi.
 *
 * ⚠️ "BEKOR QILISH" HAR DOIM OXIRIDA, alohida qatorda: u ro'yxat
 * tugmalari orasiga tushib, tasodifan bosilmasligi kerak.
 */
export const listKeyboard = (names: string[], perRow = 2): Keyboard => {
  const keyboard = new Keyboard();

  for (let index = 0; index < names.length; index += perRow) {
    for (let column = 0; column < perRow; column += 1) {
      const name = names[index + column];
      if (name) keyboard.text(name);
    }
    keyboard.row();
  }

  return keyboard.text(BUTTONS.CANCEL).resized();
};

/** Surat/video bosqichi. */
export const mediaKeyboard = (hasFiles: boolean): Keyboard =>
  new Keyboard()
    // ⚠️ FAYL BOR-YO'QLIGIGA QARAB BOSHQA TUGMA: fayl yo'q bo'lsa
    // "tayyor" so'zi "nima tayyor?" degan savol tug'dirardi.
    .text(hasFiles ? BUTTONS.DONE : BUTTONS.SKIP)
    .row()
    .text(BUTTONS.CANCEL)
    .resized();

/**
 * JOYLASHUV.
 *
 * ⚠️ `requestLocation` — TELEGRAM'NING O'Z TUGMASI: u aniq
 * koordinata beradi va fuqarodan manzilni yozishni talab qilmaydi.
 * Qo'lda yozilgan manzil ham qabul qilinadi (hamma ham joylashuvini
 * ulashishni istamaydi).
 */
export const locationKeyboard = (): Keyboard =>
  new Keyboard()
    .requestLocation("📍 Joylashuvni yuborish")
    .row()
    .text(BUTTONS.CANCEL)
    .resized();

export const areaConfirmInline = (): InlineKeyboard =>
  new InlineKeyboard()
    .text("✅ Tasdiqlash", "ap:area:ok")
    .text("✏️ O'zgartirish", "ap:area:edit");

export const districtsInline = (
  districts: { id: string; name: string }[],
): InlineKeyboard => {
  const kb = new InlineKeyboard();
  for (let i = 0; i < districts.length; i += 2) {
    const left = districts[i];
    const right = districts[i + 1];
    if (left) kb.text(left.name, `ap:d:${left.id}`);
    if (right) kb.text(right.name, `ap:d:${right.id}`);
    kb.row();
  }
  return kb;
};

export const mahallasInline = (
  mahallas: { id: string; name: string }[],
  page: number,
  pageSize = 10,
  hasSearch = false,
): InlineKeyboard => {
  const kb = new InlineKeyboard();
  const totalPages = Math.max(1, Math.ceil(mahallas.length / pageSize));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const slice = mahallas.slice(safePage * pageSize, (safePage + 1) * pageSize);

  for (let i = 0; i < slice.length; i += 2) {
    const left = slice[i];
    const right = slice[i + 1];
    if (left) kb.text(left.name, `ap:m:${left.id}`);
    if (right) kb.text(right.name, `ap:m:${right.id}`);
    kb.row();
  }

  if (totalPages > 1) {
    if (safePage > 0) kb.text("⬅️ Oldingi", `ap:mp:${safePage - 1}`);
    kb.text(`${safePage + 1}/${totalPages}`, "ap:noop");
    if (safePage < totalPages - 1) kb.text("Keyingi ➡️", `ap:mp:${safePage + 1}`);
    kb.row();
  }

  kb.text("🔙 Tuman tanlash", "ap:area:edit");
  if (hasSearch) kb.text("🔄 Hammasini ko'rsatish", "ap:mclear");
  return kb;
};

/** Bayroqlar — bosilgani belgilanadi, qayta bosilsa olib tashlanadi. */
export const flagsKeyboard = (selected: {
  hazard?: boolean;
  longStanding?: boolean;
  repeat?: boolean;
}): Keyboard =>
  new Keyboard()
    // ⚠️ BELGI TUGMA MATNIDA KO'RSATILMAYDI: matn o'zgarsa, uni
    // nom bo'yicha tanib bo'lmay qolardi (`texts.ts` izohi). Holat
    // javob xabarida aytiladi.
    .text(BUTTONS.FLAG_HAZARD)
    .row()
    .text(BUTTONS.FLAG_LONG)
    .text(BUTTONS.FLAG_REPEAT)
    .row()
    .text(BUTTONS.DONE)
    .row()
    .text(BUTTONS.CANCEL)
    .resized();

/** Oxirgi tasdiq. */
export const reviewKeyboard = (): Keyboard =>
  new Keyboard().text(BUTTONS.SEND).row().text(BUTTONS.CANCEL).resized();

/** Telefon so'rash — Telegram o'zi ulashadi. */
export const phoneKeyboard = (): Keyboard =>
  new Keyboard()
    .requestContact("📞 Raqamni ulashish")
    .row()
    .text(BUTTONS.CANCEL)
    .resized();

/**
 * PROFIL MENYUSI.
 *
 * ⚠️ BU TUGMALAR `BUTTONS` GA QO'SHILMAYDI: ular faqat profil
 * ekranida ko'rinadi va asosiy menyu to'plamiga (`MENU_VALUES`)
 * tushsa, murojaat oqimini tashlab yuborardi. Shuning uchun alohida
 * e'lon.
 */
export const PROFILE_BUTTONS = {
  SET_AREA: "🏘 Hududni ko'rsatish",
  SET_PHONE: "📞 Telefon raqam",
} as const;

export const profileMenu = (): Keyboard =>
  new Keyboard()
    .text(PROFILE_BUTTONS.SET_AREA)
    .row()
    .text(PROFILE_BUTTONS.SET_PHONE)
    .row()
    .text(BUTTONS.SUBMIT_ISSUE)
    .row()
    .text(BUTTONS.MY_ISSUES)
    .text(BUTTONS.HELP)
    .resized();

/* ══════════════════════════════════════════════════════════════════════
 * ADMIN PANELI
 * ══════════════════════════════════════════════════════════════════════
 *
 * ⚠️ ADMIN KLAVIATURASI FUQARO MENYUSINI ALMASHTIRADI, ustiga
 * qo'shilmaydi: bitta ekranda ikki rol tugmalari turgan bo'lsa, xodim
 * "Murojaat yuborish" ni bosib, fuqaro oqimiga tushib ketardi — va
 * tarqatma matni murojaat bo'lib panelga tushardi.
 */

export const adminMenu = (): Keyboard =>
  new Keyboard()
    .text(ADMIN_BUTTONS.BROADCAST)
    .row()
    /*
     * ⚠️ TAKRORIYLAR TARIXDAN YUQORIDA: tarix — "nima
     * yuborildi" degan o'tmish, takroriylar esa "nima
     * yuboriladi" degan KELAJAK. Pastda qolsa, xodim ertalab
     * chiqadigan e'lonni tekshirish uchun ro'yxatni aylanib
     * yurardi.
     */
    .text(ADMIN_BUTTONS.SCHEDULES)
    .row()
    .text(ADMIN_BUTTONS.HISTORY)
    .row()
    .text(ADMIN_BUTTONS.EXIT)
    .resized();

/**
 * TAKRORLANISH TANLOVI.
 *
 * ⚠️ "BIR MARTA" ENG YUQORIDA: tarqatmaning aksariyati bir
 * martalik va takroriy tanlov birinchi turganda xodim uni
 * bexosdan bosib qo'yardi — xabar esa oylab ketardi.
 */
export const adminRepeatKeyboard = (): Keyboard =>
  new Keyboard()
    .text(ADMIN_BUTTONS.REPEAT_ONCE)
    .row()
    .text(ADMIN_BUTTONS.REPEAT_DAILY)
    .text(ADMIN_BUTTONS.REPEAT_WEEKLY)
    .row()
    .text(ADMIN_BUTTONS.REPEAT_HOURLY)
    .row()
    .text(ADMIN_BUTTONS.BACK)
    .text(ADMIN_BUTTONS.EXIT)
    .resized();

/**
 * HAFTA KUNLARI — YOQIB/O'CHIRILADIGAN TUGMALAR.
 *
 * ⚠️ TANLANGANI TUGMADA BELGILANADI (`✅`): Telegram'da
 * "belgilangan tugma" tushunchasi yo'q va holat ko'rinmasa, xodim
 * nimani bosganini eslab qolishi kerak bo'lardi
 * (`adminOptionsKeyboard` bilan ayni qaror).
 *
 * ⚠️ YORLIQ `WEEKDAYS` DAN, QO'LDA YOZILMAYDI: kun nomlari
 * yagona manbada va ikki joyda yozilsa, bittasi eskirardi.
 */
export const adminDaysKeyboard = (selected: number[]): Keyboard => {
  const keyboard = new Keyboard();

  WEEKDAYS.forEach((day, index) => {
    keyboard.text(
      selected.includes(day.value) ? `✅ ${day.label}` : day.label,
    );
    // ⚠️ IKKI USTUN: yetti kun bitta ustunda ekranning yarmini
    // egallab, «Kunlar tanlandi» tugmasi pastga tushib ketardi.
    if (index % 2 === 1) keyboard.row();
  });

  return keyboard
    .row()
    .text(ADMIN_BUTTONS.REPEAT_DAYS_DONE)
    .row()
    .text(ADMIN_BUTTONS.BACK)
    .text(ADMIN_BUTTONS.EXIT)
    .resized();
};

/**
 * TAKRORIY QOIDALAR RO'YXATI OSTIDAGI TUGMALAR.
 *
 * ⚠️ TUGMA FAQAT QOIDA BORIDA: bo'sh ro'yxat ostida turgan
 * "to'xtatish" tugmasi bosiladi-yu, hech narsa bo'lmasdi.
 */
export const adminSchedulesKeyboard = (hasAny: boolean): Keyboard => {
  const keyboard = new Keyboard();

  if (hasAny) keyboard.text(ADMIN_BUTTONS.SCHEDULE_TOGGLE).row();

  return keyboard
    .text(ADMIN_BUTTONS.BROADCAST)
    .row()
    .text(ADMIN_BUTTONS.EXIT)
    .resized();
};

/**
 * QOIDANI TARTIB RAQAMI BO'YICHA TANLASH.
 *
 * ⚠️ RAQAM, `cuid` EMAS: xodimdan 25 belgili id ni yozishni
 * so'rash mumkin emas (`AdminDraft.scheduleIds` izohi).
 */
export const adminSchedulePickKeyboard = (count: number): Keyboard => {
  const keyboard = new Keyboard();

  for (let index = 1; index <= count; index += 1) {
    keyboard.text(String(index));
    if (index % 4 === 0) keyboard.row();
  }

  return keyboard.row().text(ADMIN_BUTTONS.BACK).text(ADMIN_BUTTONS.EXIT).resized();
};

/**
 * ⚠️ "IKKALASIGA" ALOHIDA QATORDA: u eng keng qamrovli tanlov va
 * qo'shni tugma bilan yonma-yon turganda tasodifan bosilardi.
 */
/**
 * AUDITORIYA TANLOVI.
 *
 * ⚠️ HAR TUGMA O'Z QATORIDA: ikki ustunli joylashuvda
 * "MFY guruhlariga" va "MFY kanallariga" yonma-yon tushib, xodim
 * shoshilinchda adashardi — kanalga yuborilgan e'lonni esa
 * o'chirib bo'lmaydi.
 *
 * ⚠️ "HAMMAGA" ENG PASTDA: u eng kuchli amal va ro'yxat
 * boshida tursa, tasodifan bosilishi osonroq bo'lardi.
 */
export const audienceKeyboard = (): Keyboard =>
  new Keyboard()
    .text(ADMIN_BUTTONS.TO_CITIZENS)
    .row()
    .text(ADMIN_BUTTONS.TO_ACTIVE)
    .row()
    .text(ADMIN_BUTTONS.TO_GROUPS)
    .row()
    .text(ADMIN_BUTTONS.TO_CHANNELS)
    .row()
    .text(ADMIN_BUTTONS.TO_BOTH)
    .row()
    .text(ADMIN_BUTTONS.TO_ALL)
    .row()
    .text(ADMIN_BUTTONS.EXIT)
    .resized();

/**
 * SOZLAMALAR — YOQIB/O'CHIRILADIGAN TUGMALAR.
 *
 * ⚠️ TUGMA HOLATNI O'ZIDA KO'RSATADI: Telegram'da
 * "belgilangan" tugma tushunchasi yo'q va holat matnda
 * bo'lmasa, xodim nimani yoqqanini eslab qolishi kerak bo'lardi.
 *
 * ⚠️ QADASH FAQAT CHAT AUDITORIYASIDA KO'RSATILADI:
 * shaxsiy chatda Telegram uni rad etadi va hisobotda yolg'on
 * "xato" paydo bo'lardi.
 */
export const adminOptionsKeyboard = (state: {
  silent: boolean;
  pinMessage: boolean;
  canPin: boolean;
}): Keyboard => {
  const keyboard = new Keyboard()
    .text(state.silent ? ADMIN_BUTTONS.OPT_SILENT_ON : ADMIN_BUTTONS.OPT_SILENT_OFF)
    .row();

  if (state.canPin) {
    keyboard
      .text(state.pinMessage ? ADMIN_BUTTONS.OPT_PIN_ON : ADMIN_BUTTONS.OPT_PIN_OFF)
      .row();
  }

  return keyboard
    .text(ADMIN_BUTTONS.OPT_DONE)
    .row()
    .text(ADMIN_BUTTONS.BACK)
    .resized();
};

/**
 * Hudud ro'yxati — birinchi tugma "hammasi".
 *
 * ⚠️ `allLabel` BERILMASA KO'RSATILMAYDI: tuman qamrovli xodimda
 * "Butun viloyat" tugmasi bo'lmasligi kerak — u bosilsa server 403
 * qaytarardi va xodim sababini tushunmasdi.
 */
export const adminAreaKeyboard = (
  names: string[],
  allLabel: string | null,
): Keyboard => {
  const keyboard = new Keyboard();

  if (allLabel) keyboard.text(allLabel).row();

  for (let index = 0; index < names.length; index += 2) {
    const left = names[index];
    const right = names[index + 1];

    if (left) keyboard.text(left);
    if (right) keyboard.text(right);
    keyboard.row();
  }

  return keyboard.text(ADMIN_BUTTONS.BACK).text(ADMIN_BUTTONS.EXIT).resized();
};

/** Xabar kutilayotgan bosqich — faqat ortga/chiqish. */
export const adminContentKeyboard = (): Keyboard =>
  new Keyboard().text(ADMIN_BUTTONS.BACK).text(ADMIN_BUTTONS.EXIT).resized();

export const adminModeKeyboard = (): Keyboard =>
  new Keyboard()
    .text(ADMIN_BUTTONS.MODE_COPY)
    .row()
    .text(ADMIN_BUTTONS.MODE_FORWARD)
    .row()
    .text(ADMIN_BUTTONS.BACK)
    .text(ADMIN_BUTTONS.EXIT)
    .resized();

/**
 * ⚠️ TASDIQ TUGMASI YAKKA QATORDA: tarqatma qaytarib bo'lmaydigan
 * amal va u "ortga" tugmasi bilan yonma-yon turmasligi kerak.
 */
export const adminConfirmKeyboard = (): Keyboard =>
  new Keyboard()
    .text(ADMIN_BUTTONS.CONFIRM)
    .row()
    .text(ADMIN_BUTTONS.BACK)
    .text(ADMIN_BUTTONS.EXIT)
    .resized();
