/**
 * BOT KONTEKSTI VA SESSIYA.
 *
 * ── SESSIYA XOTIRADA ─────────────────────────────────────────────────
 *
 * ⚠️ XOTIRADA SAQLANADI va bu ATAYLAB. Sessiyada faqat murojaat
 * oqimining YARIM YO'LI turadi (matn yozildi, surat hali yuborilmadi)
 * va u bir necha daqiqa yashaydi. Bot qayta ishga tushsa, fuqaro
 * oqimni qaytadan boshlaydi — bu yo'qotish emas.
 *
 * Bazaga yozilsa: har xabarda ikkita qo'shimcha so'rov (o'qish +
 * yozish) va botda baza ulanishi paydo bo'lardi — `api.ts` dagi
 * "botda Prisma yo'q" qaroriga qarshi.
 *
 * ⚠️ SESSIYADA `citizenId` SAQLANMAYDI. Fuqaro har so'rovda
 * `telegramId` bo'yicha SERVERDA topiladi: id botda turganda, bot
 * qayta ishga tushganda oqim uzilardi — va eng muhimi, bot aytgan
 * id ga ishonish begona fuqaro nomidan yozish yo'li bo'lardi
 * (`bot-citizens.controller.ts` izohi).
 *
 * ⚠️ `userId` BO'YICHA, chat bo'yicha EMAS: oqim shaxsiy chatda
 * kechadi va u yerda ikkisi bir xil, lekin kalit sifatida odam
 * aniqroq.
 */

import type { Context, SessionFlavor } from "grammy";

/**
 * Oqim qaysi bosqichda turibdi.
 *
 * ⚠️ `phone` ENG BIRINCHI QADAM va faqat KERAK BO'LGANDA paydo
 * bo'ladi (fuqaroda raqam yo'q bo'lsa). Oxirida so'ralsa, odam butun
 * matnni yozib, surat qo'yib, joyini ko'rsatib bo'lgandan keyin
 * "raqam kerak" degan to'siqqa urilardi — va ko'pchiligi o'sha yerda
 * tashlab ketardi.
 */
export type AppealStep =
  | "fullname"
  | "phone"
  | "area_confirm"
  | "district"
  | "mahalla"
  | "body"
  | "category"
  | "location"
  | "media"
  | "flags"
  | "review";

/**
 * MUROJAAT QORALAMASI.
 *
 * ⚠️ FAYLLAR IMZOLANGAN TOKEN sifatida saqlanadi, yo'l sifatida
 * EMAS: serverga mijoz aytgan yo'l yuborilsa, u boshqa faylni
 * ko'rsatishi mumkin edi. Token — serverning O'Z imzosi.
 */
export interface AppealDraft {
  step: AppealStep;
  fullName?: string;
  phone?: string;
  districtId?: string;
  districtName?: string;
  mahallaId?: string;
  mahallaName?: string;
  mahallaPage?: number;
  mahallaSearch?: string;

  body?: string;

  categoryId?: string;
  categoryName?: string;
  categoryOrg?: string | null;
  categorySla?: number;

  /**
   * TANLANGAN ASOSIY YO'NALISH — IKKINCHI QADAM UCHUN.
   *
   * ⚠️ QIDIRUVNI TORAYTIRADI: ikkinchi qadamda faqat shu
   * yo'nalishning bolalari qaraladi. Butun ro'yxatdan qidirilsa,
   * bir xil nomli kichik yo'nalish noto'g'ri otaga tushib ketardi.
   *
   * ⚠️ YAKUNIY TANLOVDAN KEYIN TOZALANADI: u qolib ketsa, keyingi
   * murojaatda birinchi qadam o'rniga kichik yo'nalishlar ro'yxati
   * ochilardi.
   */
  parentId?: string;

  /** AI taklifi imzosi — `sourceMeta.ai` ga yoziladi. */
  analysisToken?: string;

  /** Yuklangan fayllarning imzolangan havolalari. */
  attachments: string[];

  lat?: number;
  lng?: number;
  address?: string;

  isHazard?: boolean;
  isLongStanding?: boolean;
  isRepeatAppeal?: boolean;

  /** Oqim boshlangan vaqt — eskirgan holatni tashlash uchun. */
  startedAt: number;
}

/** Profil tahrirlash oqimi. */
export interface ProfileDraft {
  step: "district" | "mahalla" | "phone";
  /** Tuman tanlangach MFY ro'yxatini filtrlash uchun. */
  districtId?: string;
  districtName?: string;
  startedAt: number;
}

/**
 * ADMIN TARQATMA OQIMI.
 *
 * ⚠️ FUQARO OQIMLARIDAN BUTUNLAY ALOHIDA MAYDON: bitta sessiyada
 * ikkisi aralashsa, xodim tarqatma matnini yozib turib, u MUROJAAT
 * bo'lib panelga tushib ketardi.
 *
 * ⚠️ HOLATDA RUXSAT SAQLANMAYDI: har qadamda server `telegramId`
 * bo'yicha xodimni qayta topadi va huquqini tekshiradi. Sessiyada
 * "men adminman" degan belgi tursa, panelda huquq olib tashlangandan
 * keyin ham oqim davom etardi.
 */
export interface AdminDraft {
  step:
    | "audience"
    | "district"
    | "mahalla"
    | "content"
    | "mode"
    | "options"
    /**
     * ⚠️ TAKRORLANISH SOZLAMADAN KEYIN, TASDIQDAN OLDIN: u
     * auditoriya va matnga bog'liq emas, lekin tasdiqlash matni
     * uni KO'RSATISHI kerak ("har kuni 09:00 da"). Tasdiqdan
     * keyin so'ralsa, xodim "yuborish" ni bosib bo'lgandan keyin
     * yana savol ko'rardi.
     */
    | "repeat"
    | "repeat_days"
    | "repeat_times"
    /** Takroriy qoidani to'xtatish/yoqish uchun tanlov. */
    | "schedule_pick"
    | "confirm";

  /**
   * ⚠️ SERVER ENUMI BILAN KO'ZGU (`shared/api.ts`):
   * qiymat qo'shilib bu yerga yozilmasa, bot uni saqlay olmasdi
   * va tanlov JIMGINA yo'qolardi.
   */
  audience?:
    | "citizens"
    | "citizens_active"
    | "groups"
    | "channels"
    /** ⚠️ Botda tanlanmaydi, lekin tur serverniki bilan AYNI
     * bo'lishi shart — aks holda qiymat tushib qolardi. */
    | "chats"
    | "both"
    | "all";

  districtId?: string;
  districtName?: string;
  mahallaId?: string;
  mahallaName?: string;

  /** Matnli tarqatma uchun. */
  message?: string;

  /**
   * ⚠️ UZATILADIGAN XABAR MANBASI — ADMINNING SHAXSIY CHATI. Telegram
   * `forwardMessage`/`copyMessage` dan aynan shu juftlikni talab
   * qiladi; baytlar bot orqali O'TMAYDI.
   */
  fromChatId?: string;
  sourceMessageId?: string;

  mode?: "text" | "forward" | "copy";

  /** Tasdiq ekranida ko'rsatilgan sonlar — qayta so'ramaslik uchun. */
  citizens?: number;
  groups?: number;
  /** ⚠️ Kanal alohida: guruh soniga qo'shilsa, xodim
   * kanallarga ham ketayotganini bilmasdi. */
  channels?: number;

  /** ⚠️ Tungi tarqatma uchun — bildirishnomasiz. */
  silent?: boolean;
  /** ⚠️ Faqat guruh va kanalda ishlaydi. */
  pinMessage?: boolean;

  /**
   * TAKRORLANISH.
   *
   * ⚠️ `undefined` — "BIR MARTA", alohida `"once"` qiymati YO'Q:
   * server enumida bunday qiymat yo'q va uni botda o'ylab
   * chiqarish "bir marta takrorlanadigan qoida" degan ma'nosiz
   * yozuvga olib borardi.
   */
  repeat?: "hourly" | "daily" | "weekly";
  /** `"HH:MM"` — Toshkent vaqti. */
  times?: string[];
  /** 0 = yakshanba … 6 = shanba. */
  weekdays?: number[];
  /** Har soatning qaysi daqiqasida — `hourly` uchun. */
  minute?: number;

  /**
   * RO'YXATDA KO'RSATILGAN QOIDALARNING ID'LARI.
   *
   * ⚠️ BOTDA `cuid` NI QO'LDA YOZIB BO'LMAYDI: xodimdan 25
   * belgili id ni so'rash mumkin emas, shuning uchun ro'yxat
   * TARTIB RAQAMI bilan ko'rsatiladi va raqam shu massivga
   * indeks bo'ladi.
   *
   * ⚠️ RO'YXAT HAR SAFAR QAYTA O'QILADI: eski indekslar qolib
   * ketsa, xodim "2" ni bosib, BOSHQA qoidani to'xtatib
   * qo'yardi.
   */
  scheduleIds?: string[];

  startedAt: number;
}

export interface StaffLoginDraft {
  step: "awaiting_username" | "awaiting_password";
  username?: string;
  startedAt: number;
}

export interface SessionData {
  /**
   * ⚠️ FAQAT BITTA OQIM: fuqaro bir vaqtda ikki murojaat yozmaydi.
   * Yangi oqim boshlanganda eskisi tashlanadi.
   */
  appeal?: AppealDraft;
  profile?: ProfileDraft;
  admin?: AdminDraft;
  staffLogin?: StaffLoginDraft;

  /**
   * MEDIA GURUHI (albom) BELGISI.
   *
   * ⚠️ TELEGRAM ALBOMNI BITTA XABAR SIFATIDA YUBORMAYDI: har surat
   * ALOHIDA `message` bo'lib keladi, faqat `media_group_id` ularni
   * bog'laydi. Shuning uchun har suratga alohida "qabul qilindi"
   * yozilsa, 10 suratli albom 10 ta xabar chiqarardi. Bu yerda
   * oxirgi guruh id'si eslab qolinadi va takroriy javob
   * YOZILMAYDI.
   */
  lastMediaGroupId?: string;
}

export type BotContext = Context & SessionFlavor<SessionData>;

export const initialSession = (): SessionData => ({ });

/**
 * Oqim qancha vaqtdan keyin eskirgan deb hisoblanadi.
 *
 * ⚠️ MUDDAT KERAK: fuqaro matn yozib, botni tashlab ketishi mumkin.
 * Bir hafta o'tib kelib biror narsa yozsa, u yarim qolgan oqimning
 * keyingi qadami bo'lib ketardi — holat esa allaqachon ma'nosiz
 * edi.
 *
 * ⚠️ MINI-ILOVADAGIDAN UZUNROQ (60 daqiqa): botda oqim ko'p
 * qadamli va fuqaro surat olish uchun ko'chaga chiqib kelishi
 * mumkin.
 */
export const DRAFT_TTL_MS = 60 * 60 * 1000;

/** Oqim hali tirikmi. */
export const isAlive = <T extends { startedAt: number }>(
  draft: T | undefined,
): draft is T => draft !== undefined && Date.now() - draft.startedAt < DRAFT_TTL_MS;

/** Botga yozgan odamning Telegram profili — har so'rovda yuboriladi. */
export const identityOf = (ctx: BotContext) => ({
  telegramId: String(ctx.from!.id),
  firstName: ctx.from!.first_name,
  lastName: ctx.from!.last_name,
  username: ctx.from!.username,
  languageCode: ctx.from!.language_code,
});
