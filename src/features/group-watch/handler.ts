/**
 * GURUH KUZATUVI — botning asosiy vazifasi.
 *
 * ── BOT GURUHDA KUZATUVCHI ────────────────────────────────────────────
 *
 * ⚠️ BOT GURUHDA HECH NARSA YOZMAYDI: javob bermaydi, reaksiya
 * qo'ymaydi, buyruqlarga javob qaytarmaydi. Guruhdagilar botning
 * o'qiyotganini sezmaydi ham. Xabar shunchaki serverga uzatiladi,
 * xulosani esa SERVER chiqaradi (AI, har 30 daqiqada).
 *
 * Sabab: bot yozgan har xabar o'zi ham guruh yozishmasiga tushadi va
 * keyingi tahlilda "guruhda muammo bor" degan signalga aylanib
 * ketardi — o'z aksini muammo deb topish.
 *
 * ── RO'YXAT QANDAY TO'PLANADI ─────────────────────────────────────────
 *
 * ⚠️ Telegram Bot API'da "men qaysi guruhlarda a'zoman" degan savolga
 * javob beradigan metod YO'Q (`getChats` faqat MTProto'da, ya'ni ODAM
 * nomidan ulanishda). Bot faqat O'ZIGA kelgan hodisadan biladi:
 *
 *   my_chat_member   → botning holati o'zgardi (ASOSIY manba)
 *   guruhdagi xabar  → ZAXIRA (hodisa o'tkazib yuborilgan bo'lsa)
 *
 * ⚠️ O'TMISHGA QARAMAYDI: bot bu kod joylashtirilishidan OLDIN a'zo
 * bo'lgan guruh ro'yxatga O'ZI tushmaydi — Telegram o'tgan
 * hodisalarni qayta yubormaydi. Shu sababli zaxira yo'l bor:
 * aksariyat guruhda kunda xabar bo'ladi, ya'ni ro'yxat o'zi to'lib
 * boradi.
 *
 * ── KANAL HAM KUZATILADI, LEKIN BOSHQA HODISA BILAN ───────────────────
 *
 * ⚠️ KANAL POSTI `message` EMAS, `channel_post`: Telegram ularni
 * ALOHIDA hodisa turi sifatida yuboradi. Faqat `message` tinglansa,
 * kanaldagi butun kuzatuv JIMGINA ishlamasdi — panelda "0 signal"
 * turardi va u "kanalda muammo yo'q" degan xulosaga o'xshardi
 * (`normalizeSignal` dagi `#102` tuzog'i bilan ayni shakldagi
 * nosozlik).
 *
 * ⚠️ KUZATUV IKKI TURDA AYNI, QALQON ESA FAQAT GURUHDA
 * (`shared/chat-type.ts`): kanalda zararli kontentni o'sha
 * kanalning O'Z admini yozadi, ya'ni o'chirish ma'nosini yo'qotadi.
 *
 * ⚠️ KANAL POSTIDA `ctx.from` YO'Q (muallif — kanalning o'zi,
 * `sender_chat`) va bu XATO EMAS: `senderTgId`/`senderName` bo'sh
 * qoladi, server esa ularni ixtiyoriy deb biladi. "Muallif
 * majburiy" deb tekshirilsa, har kanal posti tashlanib ketardi.
 */

import type { Composer } from "grammy";

import { captureMessage, recordMembership, touchGroup } from "../../shared/api";
import { forgetDeleteRight, setCachedDeleteRight } from "../guard/delete-failure";
import { WATCHED_CHAT_TYPES } from "../../shared/chat-type";
import type { BotContext } from "../../shared/context";

/**
 * RASMIY GURUHLAR KESHI — `chatId` → `{ isOfficial, at }`.
 *
 * ⚠️ KESH KERAK: faol guruhda daqiqada o'nlab xabar bo'lishi mumkin
 * va har biri uchun serverga "bu guruh rasmiymi" deb borish
 * so'rovlar sonini xabar soniga TENGLASHTIRARDI.
 *
 * ⚠️ MUDDATI QISQA (2 daqiqa): rasmiy belgi panelda istalgan payt
 * OLIB TASHLANISHI mumkin va o'shandan keyingi xabar yozilmasligi
 * kerak. Uzoq kesh "rozilik qaytarib olindi, lekin bot hali ham
 * o'qiyapti" degan holatni tug'dirardi — bu esa eng jiddiy xato.
 */
const OFFICIAL_CACHE_TTL_MS = 2 * 60 * 1000;
const officialCache = new Map<string, { isOfficial: boolean; at: number }>();

const readCache = (chatId: string): boolean | null => {
  const entry = officialCache.get(chatId);
  if (!entry) return null;

  if (Date.now() - entry.at > OFFICIAL_CACHE_TTL_MS) {
    officialCache.delete(chatId);
    return null;
  }

  return entry.isOfficial;
};

/**
 * A'ZOLAR SONI QACHON QAYTA O'QILADI — `chatId` → `at`.
 *
 * ⚠️ HAR XABARDA SO'RALMAYDI: `getChatMemberCount` — ALOHIDA Telegram
 * so'rovi va faol guruhda u xabarlar soniga tenglashardi. A'zolar
 * soni esa sekin o'zgaradi, ya'ni 6 soatlik aniqlik yetarli.
 *
 * ⚠️ SON — PANELDAGI "OBUNACHILAR" SANOG'INING MANBASI. Telegram'da
 * "bot qaysi guruhlarda, nechta odam bor" degan savolga javob
 * beradigan boshqa yo'l yo'q.
 */
const MEMBER_COUNT_TTL_MS = 6 * 60 * 60 * 1000;
const memberCountAt = new Map<string, number>();
const BOT_RIGHTS_TTL_MS = 6 * 60 * 60 * 1000;
const botRightsAt = new Map<string, number>();
const KICKED_BACKOFF_MS = 24 * 60 * 60 * 1000;
const kickedUntil = new Map<string, number>();

const isKickedError = (error: unknown): boolean => {
  const msg = (error as Error)?.message ?? String(error ?? "");
  return /403|bot was kicked|chat not found|not a member|forbidden/i.test(msg);
};

const isInKickedBackoff = (chatId: string): boolean => {
  const until = kickedUntil.get(chatId);
  if (!until) return false;
  if (Date.now() < until) return true;
  kickedUntil.delete(chatId);
  return false;
};

const markGroupKicked = (
  chatId: string,
  meta?: { type?: string; title?: string; username?: string },
): void => {
  kickedUntil.set(chatId, Date.now() + KICKED_BACKOFF_MS);
  officialCache.delete(chatId);
  setCachedDeleteRight(chatId, "not_member");
  void recordMembership({
    chatId,
    type: meta?.type ?? "supergroup",
    title: meta?.title,
    username: meta?.username,
    status: "kicked",
    canPostMessages: false,
    canInviteUsers: false,
    canDeleteMessages: false,
    canPinMessages: false,
  }).catch(() => {});
};

interface BotRightsPatch {
  status?: string;
  canPostMessages?: boolean;
  canInviteUsers?: boolean;
  canDeleteMessages?: boolean;
  canPinMessages?: boolean;
}

const readBotRights = async (
  ctx: BotContext,
  chatId: string,
  meta?: { type?: string; title?: string; username?: string },
): Promise<BotRightsPatch> => {
  if (isInKickedBackoff(chatId)) return {};
  const last = botRightsAt.get(chatId);
  if (last && Date.now() - last < BOT_RIGHTS_TTL_MS) return {};
  botRightsAt.set(chatId, Date.now());
  try {
    const me = await ctx.api.getChatMember(chatId, ctx.me.id);
    if (me.status === "administrator") {
      const canDel = Boolean(me.can_delete_messages);
      setCachedDeleteRight(chatId, canDel ? "ok" : "no_delete_right");
      return {
        status: me.status,
        canPostMessages: Boolean(me.can_post_messages),
        canInviteUsers: Boolean(me.can_invite_users),
        canDeleteMessages: canDel,
        canPinMessages: Boolean(me.can_pin_messages),
      };
    }
    if (me.status === "creator") {
      setCachedDeleteRight(chatId, "ok");
      return {
        status: me.status,
        canPostMessages: true,
        canInviteUsers: true,
        canDeleteMessages: true,
        canPinMessages: true,
      };
    }
    if (me.status === "kicked" || me.status === "left") {
      markGroupKicked(chatId, meta);
    } else {
      setCachedDeleteRight(chatId, "not_admin");
    }
    return {
      status: me.status,
      canPostMessages: false,
      canInviteUsers: false,
      canDeleteMessages: false,
      canPinMessages: false,
    };
  } catch (error) {
    if (isKickedError(error)) {
      markGroupKicked(chatId, meta);
      return {
        status: "kicked",
        canPostMessages: false,
        canInviteUsers: false,
        canDeleteMessages: false,
        canPinMessages: false,
      };
    }
    console.error(
      `[group-watch] ${chatId} bot huquqlari o'qilmadi: ${(error as Error).message}`,
    );
    return {};
  }
};

/**
 * A'zolar sonini QAYTARADI yoki `undefined` — muddati to'lmagan
 * bo'lsa yoki so'rov xato bersa.
 *
 * ⚠️ XATO YUTILADI: a'zolar soni — QO'SHIMCHA ma'lumot va u
 * olinmagani uchun kuzatuv to'xtamasligi kerak.
 */
const readMemberCount = async (
  ctx: BotContext,
  chatId: string,
  meta?: { type?: string; title?: string; username?: string },
): Promise<number | undefined> => {
  if (isInKickedBackoff(chatId)) return undefined;
  const last = memberCountAt.get(chatId);
  if (last && Date.now() - last < MEMBER_COUNT_TTL_MS) return undefined;

  memberCountAt.set(chatId, Date.now());

  try {
    return await ctx.api.getChatMemberCount(chatId);
  } catch (error) {
    if (isKickedError(error)) {
      markGroupKicked(chatId, meta);
      return undefined;
    }
    console.error(
      `[group-watch] ${chatId} a'zolar soni o'qilmadi: ${(error as Error).message}`,
    );
    return undefined;
  }
};

/**
 * A'zolar soni — HOLAT O'ZGARGANDA (`my_chat_member`).
 *
 * ⚠️ MUDDAT TEKSHIRILMAYDI: bu hodisa kamdan-kam bo'ladi (bot
 * qo'shildi/chiqarildi/admin bo'ldi) va aynan o'shanda son eng
 * ishonchli yangilanadi.
 *
 * ⚠️ BOT CHIQARILGAN BO'LSA SO'RALMAYDI: Telegram begona guruhning
 * a'zolar sonini bermaydi va so'rov baribir xato qaytarardi.
 */
const memberCountOf = async (
  ctx: BotContext,
  chatId: number,
  status: string,
): Promise<number | undefined> => {
  if (status === "left" || status === "kicked") return undefined;

  memberCountAt.set(String(chatId), Date.now());

  try {
    return await ctx.api.getChatMemberCount(chatId);
  } catch (error) {
    if (isKickedError(error)) {
      markGroupKicked(String(chatId));
      return undefined;
    }
    console.error(
      `[group-watch] ${chatId} a'zolar soni o'qilmadi: ${(error as Error).message}`,
    );
    return undefined;
  }
};

/**
 * Yuboriladigan matnning eng uzun uzunligi.
 *
 * ⚠️ CHEGARA BOTDA HAM BOR, serverda ham: guruhga uzun hujjat
 * tashlansa (4096 belgi), uni butunlay yuborish tarmoqni va
 * serverdagi validatsiyani keraksiz band qilardi. Server uni
 * baribir 2000 ga kesadi.
 */
const MAX_TEXT = 2000;

export const registerGroupWatch = (bot: Composer<BotContext>): void => {
  // ═════════════════════════════════════════════════════════════════
  //  1. BOTNING HOLATI O'ZGARDI — ro'yxatning asosiy manbasi
  // ═════════════════════════════════════════════════════════════════

  bot.on("my_chat_member", async (ctx) => {
    const chat = ctx.myChatMember.chat;
    if (!WATCHED_CHAT_TYPES.has(chat.type)) return;

    const member = ctx.myChatMember.new_chat_member;
    const chatId = String(chat.id);

    const result = await recordMembership({
      chatId,
      type: chat.type,
      // ⚠️ `title` kanal/guruhda bor, lekin TypeScript uni
      // ixtiyoriy deb biladi (`private` chatda yo'q) — shuning
      // uchun tekshiriladi.
      title: "title" in chat ? chat.title : undefined,
      username: "username" in chat ? chat.username : undefined,
      status: member.status,
      // ⚠️ HUQUQLAR FAQAT `administrator` DA MA'NOLI: oddiy
      // a'zoda Telegram bu maydonlarni bermaydi va `undefined` ni
      // `false` deb yuborish TO'G'RI — "huquqi bor" deb
      // ko'rsatib qo'ymaslik kerak.
      canPostMessages:
        member.status === "administrator" ? Boolean(member.can_post_messages) : false,
      canInviteUsers:
        member.status === "administrator" ? Boolean(member.can_invite_users) : false,
      // ⚠️ QALQON AYNAN SHUNGA BOG'LIQ: huquq yo'q bo'lsa bot
      // zararli xabarni o'chira olmaydi va panel buni KO'RSATISHI
      // kerak — aks holda "himoya yoqilgan" deb o'ylab yurilardi.
      canDeleteMessages:
        member.status === "administrator" ? Boolean(member.can_delete_messages) : false,
      canPinMessages:
        member.status === "administrator" ? Boolean(member.can_pin_messages) : false,
      memberCount: await memberCountOf(ctx, chat.id, member.status),
      addedByTgId: ctx.myChatMember.from?.id
        ? String(ctx.myChatMember.from.id)
        : undefined,
    });

    // ⚠️ KESH TOZALANADI: bot chiqarilgan yoki qayta qo'shilgan
    // bo'lsa, eski "rasmiy" qiymati bilan ishlashda davom etmasligi
    // kerak.
    officialCache.delete(chatId);

    // ⚠️ HUQUQ KESHI HAM TASHLANADI: admin huquqi endigina
    // berilgan bo'lsa, qalqon eski "huquq yo'q" xulosasi bilan
    // ishlashda davom etmasligi kerak.
    forgetDeleteRight(chatId);
    if (member.status === "kicked" || member.status === "left") {
      kickedUntil.set(chatId, Date.now() + KICKED_BACKOFF_MS);
      setCachedDeleteRight(chatId, "not_member");
    } else {
      kickedUntil.delete(chatId);
      setCachedDeleteRight(
        chatId,
        member.status === "creator"
          ? "ok"
          : member.status === "administrator"
            ? member.can_delete_messages
              ? "ok"
              : "no_delete_right"
            : "not_admin",
      );
    }
    memberCountAt.delete(chatId);
    botRightsAt.delete(chatId);

    if (!result.ok) {
      console.error(`[group-watch] ${chatId} reyestrga yozilmadi: ${result.error}`);
    }
  });

  // ═════════════════════════════════════════════════════════════════
  //  2. GURUH XABARI VA KANAL POSTI — kuzatuv
  // ═════════════════════════════════════════════════════════════════

  /**
   * ⚠️ IKKI HODISA, BITTA TANA. Telegram guruh xabarini `message`,
   * kanal postini `channel_post` deb yuboradi — lekin ikkisining
   * MAZMUNI bir xil (`Message`) va kuzatuv ikkisi uchun AYNI
   * bo'lishi kerak.
   *
   * ⚠️ NUSXALANMAYDI: ikki handler yozilsa, ularning biri albatta
   * eskirardi (masalan `MAX_TEXT` faqat bittasida o'zgarardi) va
   * kanal postlari jimgina boshqa qoidalar bilan yozilib ketardi.
   *
   * ⚠️ `ctx.msg` ISHLATILADI, `ctx.message` EMAS: grammY'da `msg`
   * ikkalasini ham qaytaradi va shu sababdan bu funksiya ikki
   * hodisa uchun ham ishlaydi.
   */
  const watchPost = async (
    ctx: BotContext,
    next: () => Promise<void>,
  ): Promise<void> => {
    const chat = ctx.chat;
    const post = ctx.msg;

    // Shaxsiy chat — boshqa oqim (murojaat yuborish).
    if (!chat || !post || !WATCHED_CHAT_TYPES.has(chat.type)) return next();

    const chatId = String(chat.id);

    // ⚠️ BOT YOZGAN XABAR TAHLIL QILINMAYDI: hisobot yoki boshqa
    // botning xabari "guruhda muammo bor" degan signalga aylanib
    // ketardi.
    //
    // ⚠️ KANAL POSTIDA `ctx.from` UMUMAN YO'Q (muallif —
    // kanalning o'zi) va o'shanda shart ishlamaydi — to'g'risi
    // ham shu: kanalning posti kuzatilishi KERAK.
    if (ctx.from?.is_bot) return;

    // ⚠️ MATN BO'LMASA YOZILMAYDI. Stiker, rasm, ovozli xabar va
    // xizmat xabarlari (kirdi/chiqdi) tahlilga hech narsa
    // bermaydi, lekin navbatni va AI hisobini shishirardi. Rasm
    // IZOHI (`caption`) esa matn — u olinadi.
    const text = (post.text ?? post.caption ?? "").trim();

    // ── REYESTR ─────────────────────────────────────────────────
    //
    // ⚠️ MATN BO'LMASA HAM REYESTR YANGILANADI: guruhda faqat
    // rasm tashiladigan bo'lsa ham u ro'yxatda ko'rinishi kerak
    // — aks holda admin uni rasmiy qilib belgilay olmasdi.
    let isOfficial = readCache(chatId);

    if (isOfficial === null) {
      const touched = await touchGroup({
        chatId,
        type: chat.type,
        title: "title" in chat ? chat.title : undefined,
        username: "username" in chat ? chat.username : undefined,
        // ⚠️ `undefined` BO'LISHI ODATIY: son 6 soatda bir marta
        // o'qiladi (`readMemberCount`) va server `undefined` ni
        // "o'zgarmadi" deb tushunadi.
        memberCount: await readMemberCount(ctx, chatId, {
          type: chat.type,
          title: "title" in chat ? chat.title : undefined,
          username: "username" in chat ? chat.username : undefined,
        }),
        ...(await readBotRights(ctx, chatId, {
          type: chat.type,
          title: "title" in chat ? chat.title : undefined,
          username: "username" in chat ? chat.username : undefined,
        })),
      });

      if (!touched.ok) {
        // ⚠️ SERVER YO'Q — JIM O'TKAZILADI. Guruhga xato xabari
        // YOZILMAYDI: bot u yerda kuzatuvchi va texnik xatoni
        // aholiga ko'rsatish mumkin emas.
        console.error(`[group-watch] ${chatId} touch: ${touched.error}`);
        return;
      }

      isOfficial = Boolean(touched.data?.isOfficial);
      officialCache.set(chatId, { isOfficial, at: Date.now() });
    }

    // ── KUZATUV ─────────────────────────────────────────────────
    //
    // ⚠️ FAQAT RASMIY GURUH/KANALDAN. Reyestrda bot tasodifan
    // qo'shilgan, test va umuman begona chatlar ham bor — ularning
    // yozishmasini o'qish mumkin emas. "Rasmiy" belgisi ma'muriyat
    // qo'lida va aynan shu KUZATUVGA ROZILIK ma'nosini bildiradi.
    if (!isOfficial || !text) return;

    // ⚠️ KANAL POSTINI UZATISH (FORWARD) — E'LON / YANGILIK:
    // Telegram kanaldan guruhga uzatilgan postlar (yangilik kanallari,
    // profilaktik plakatlar, reklama va virusli ogohlantirishlar)
    // mahalla fuqarosining murojaati emas — navbatga yozilmaydi.
    const forwardOrigin = "forward_origin" in post ? post.forward_origin : undefined;
    const legacyForwardChat =
      "forward_from_chat" in post
        ? (post as { forward_from_chat?: { type?: string } }).forward_from_chat
        : undefined;
    const isChannelForward = Boolean(
      ("is_automatic_forward" in post && post.is_automatic_forward) ||
        forwardOrigin?.type === "channel" ||
        legacyForwardChat?.type === "channel",
    );
    if (isChannelForward) return;

    const replyTo = post.reply_to_message;
    const replyToText = replyTo
      ? (replyTo.text ?? replyTo.caption ?? "").trim().slice(0, MAX_TEXT) || undefined
      : undefined;

    const sender = ctx.from;
    const senderName =
      [sender?.first_name, sender?.last_name].filter(Boolean).join(" ") ||
      sender?.username ||
      undefined;

    const captured = await captureMessage({
      chatId,
      messageId: String(post.message_id),
      senderTgId: sender?.id ? String(sender.id) : undefined,
      senderName,
      senderUsername: sender?.username || undefined,
      text: text.slice(0, MAX_TEXT),
      replyToText,
      replyToMessageId: replyTo?.message_id ? String(replyTo.message_id) : undefined,
      // ⚠️ Telegram `date` — SONIYADA. Server uni
      // `new Date(sentAt * 1000)` bilan o'qiydi; millisekund deb
      // yuborilsa sana 1970-yilga tushib qolardi.
      sentAt: post.date,
    });

    if (!captured.ok) {
      console.error(`[group-watch] ${chatId} xabar yuborilmadi: ${captured.error}`);
    }
  };

  bot.on("message", watchPost);

  /**
   * ⚠️ KANAL POSTI ALOHIDA RO'YXATDAN O'TADI: `bot.on("message")`
   * `channel_post` ni UMUMAN ushlamaydi. Bu qator bo'lmaganda
   * kanalda kuzatuv jimgina ishlamasdi — bot kanalda admin, panel
   * esa "0 signal" ko'rsatardi.
   *
   * ⚠️ TAHRIRLANGAN POST OLINMAYDI (`edited_channel_post` yo'q):
   * `GroupMessage` — `(chatId, messageId)` bo'yicha YAGONA va
   * tahrir eski matnni qayta yozardi; tahlil qilingan post esa
   * boshqa signal berib, panelda ikkinchi marta paydo bo'lardi.
   */
  bot.on("channel_post", watchPost);
};
