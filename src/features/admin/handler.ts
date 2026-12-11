/**
 * ADMIN PANELI — TARQATMA YUBORISH.
 *
 *   /admin → auditoriya → tuman → MFY → xabar → usul → tasdiq
 *
 * ── NIMA UCHUN BOTGA XODIM OQIMI QAYTDI ───────────────────────────────
 *
 * ⚠️ ESKI XODIM OQIMI (`bot/issues/*`) OLIB TASHLANGAN EDI va sababi
 * aniq: u FUQARONI boshi berk ko'chaga olib borardi — "Telegram
 * id'ingizni ma'muriyatga yuboring" degan xabar ko'rgan odam
 * ma'muriyatga yozmasdi, shunchaki botni tashlab ketardi. Ya'ni
 * muammo xodim oqimida emas, uning FUQARO YO'LIGA ARALASHIB
 * ketganida edi.
 *
 * ⚠️ BU OQIM BOSHQACHA: u faqat `/admin` buyrug'i bilan ochiladi,
 * buyruqlar ro'yxatida KO'RINMAYDI (`setMyCommands` ga qo'shilmagan)
 * va tanilmagan odam uchun oddiy "tushunmadim" javobini beradi. Fuqaro
 * oqimi umuman o'zgarmaydi.
 *
 * ── "BOT GURUHDA HECH NARSA YOZMAYDI" ─────────────────────────────────
 *
 * ⚠️ QOIDA KUCHDA QOLADI. Bu handler `privateChat` kompozeriga
 * ro'yxatdan o'tadi (`main.ts`), ya'ni guruhda UMUMAN ishlamaydi.
 * Tarqatmani esa bot emas, SERVER yuboradi (`common/telegram.ts`) va
 * guruhga ketgan e'lon kuzatuvga tushmaydi — `group-watch` bot yozgan
 * xabarni olmaydi (`ctx.from?.is_bot`). Ya'ni e'lon keyingi tahlilda
 * signalga aylanib ketmaydi.
 *
 * ── RUXSAT BOTDA TEKSHIRILMAYDI ───────────────────────────────────────
 *
 * ⚠️ HAR QADAMDA SERVER TEKSHIRADI: `telegramId` bo'yicha xodim
 * topiladi va `broadcast.send` huquqi o'qiladi. Botda "men adminman"
 * degan belgi SAQLANMAYDI — panelda huquq olib tashlangandan keyin
 * ham oqim davom etardi.
 */

import type { Composer } from "grammy";

import {
  adminBroadcast,
  adminBroadcastCancel,
  adminBroadcastList,
  adminMe,
  adminPreview,
  adminScheduleActive,
  adminScheduleCreate,
  adminScheduleList,
  adminTerritory,
  type BroadcastAudience,
  type BroadcastMode,
} from "../../shared/api";
import { formatDateTimeUz } from "../../shared/date";
import {
  adminAreaKeyboard,
  adminConfirmKeyboard,
  adminContentKeyboard,
  adminDaysKeyboard,
  adminMenu,
  adminModeKeyboard,
  adminOptionsKeyboard,
  adminRepeatKeyboard,
  adminSchedulePickKeyboard,
  adminSchedulesKeyboard,
  audienceKeyboard,
  mainMenu,
} from "../../shared/keyboards";
import {
  ADMIN_BUTTONS,
  ADMIN_TEXTS,
  AUDIENCE_LABELS,
  BROADCAST_STATUS_LABELS,
  MODE_LABELS,
  MENU_VALUES,
  REPEAT_LABELS,
  TEXTS,
  WEEKDAYS,
} from "../../shared/texts";
import { isAlive, type AdminDraft, type BotContext } from "../../shared/context";

export const registerAdmin = (bot: Composer<BotContext>): void => {
  // ═════════════════════════════════════════════════════════════════
  //  KIRISH
  // ═════════════════════════════════════════════════════════════════

  bot.command("admin", async (ctx) => {
    // ⚠️ FUQARO OQIMLARI TASHLANADI: xodim admin bo'limiga o'tyapti
    // va yarim qolgan murojaat qoralamasi unga xalaqit bermasligi
    // kerak.
    delete ctx.session.appeal;
    delete ctx.session.profile;
    delete ctx.session.staffLogin;

    const me = await adminMe(String(ctx.from!.id));

    if (!me.ok) {
      /**
       * ⚠️ 403 — ODATIY JAVOB, XATO EMAS: `/admin` ni istalgan fuqaro
       * yozishi mumkin. Shuning uchun bu yerda "xatolik yuz berdi"
       * emas, tushuntirish chiqadi va fuqaro menyusi QAYTARILADI.
       */
      delete ctx.session.admin;

      await ctx.reply(me.status === 403 ? ADMIN_TEXTS.DENIED : (me.error ?? TEXTS.ERROR_GENERIC), {
        parse_mode: "HTML",
        reply_markup: mainMenu(),
      });
      return;
    }

    ctx.session.admin = { step: "audience", startedAt: Date.now() };

    await ctx.reply(
      ADMIN_TEXTS.MENU({
        name: `${me.data!.firstName} ${me.data!.lastName}`.trim(),
        scope: me.data!.provinceWide
          ? "Butun viloyat"
          : (me.data!.districtName ?? "Tuman ko'rsatilmagan"),
      }),
      { parse_mode: "HTML", reply_markup: adminMenu() },
    );
  });

  // ═════════════════════════════════════════════════════════════════
  //  TUGMALAR — faqat admin oqimi FAOL bo'lganda
  // ═════════════════════════════════════════════════════════════════

  /**
   * ⚠️ `bot.on("message")`, `bot.hears` EMAS. Sabab: tarqatma mazmuni
   * ISTALGAN tur bo'lishi mumkin (surat, video, fayl, forward) va
   * `hears` faqat matnni ko'radi. Oqim faol bo'lmasa — `next()`, ya'ni
   * fuqaro oqimi butunlay tegilmaydi.
   */
  bot.on("message", async (ctx, next) => {
    const draft = ctx.session.admin;
    if (!isAlive(draft)) return next();

    const text = ctx.message.text?.trim() ?? "";

    // ⚠️ BUYRUQLAR O'TKAZILADI: `/start` oqim o'rtasida ham ishlashi
    // kerak (`appeal/handler.ts` dagi ayni qoida).
    if (text.startsWith("/")) {
      delete ctx.session.admin;
      return next();
    }

    // ⚠️ FUQARO MENYUSI BOSILSA — ADMIN OQIMI TASHLANADI: xodim
    // "Murojaat yuborish" ni bosgan bo'lsa, u fuqaro sifatida
    // yozmoqchi.
    if (MENU_VALUES.has(text)) {
      delete ctx.session.admin;
      return next();
    }

    if (text === ADMIN_BUTTONS.EXIT) {
      delete ctx.session.admin;
      await ctx.reply(ADMIN_TEXTS.EXITED, { reply_markup: mainMenu() });
      return;
    }

    if (text === ADMIN_BUTTONS.BACK) {
      await goBack(ctx, draft);
      return;
    }

    if (text === ADMIN_BUTTONS.BROADCAST) {
      draft.step = "audience";
      await ctx.reply(ADMIN_TEXTS.PICK_AUDIENCE, {
        parse_mode: "HTML",
        reply_markup: audienceKeyboard(),
      });
      return;
    }

    if (text === ADMIN_BUTTONS.HISTORY) {
      await showHistory(ctx);
      return;
    }

    if (text === ADMIN_BUTTONS.SCHEDULES) {
      await showSchedules(ctx, draft);
      return;
    }

    if (text === ADMIN_BUTTONS.SCHEDULE_TOGGLE) {
      await askSchedulePick(ctx, draft);
      return;
    }

    if (text === ADMIN_BUTTONS.STOP_LAST) {
      await stopLast(ctx);
      return;
    }

    switch (draft.step) {
      case "audience":
        return handleAudience(ctx, draft, text);
      case "district":
        return handleDistrict(ctx, draft, text);
      case "mahalla":
        return handleMahalla(ctx, draft, text);
      case "content":
        return handleContent(ctx, draft, text);
      case "mode":
        return handleMode(ctx, draft, text);
      case "options":
        return handleOptions(ctx, draft, text);
      case "repeat":
        return handleRepeat(ctx, draft, text);
      case "repeat_days":
        return handleRepeatDays(ctx, draft, text);
      case "repeat_times":
        return handleRepeatTimes(ctx, draft, text);
      case "schedule_pick":
        return handleSchedulePick(ctx, draft, text);
      case "confirm":
        return handleConfirm(ctx, draft, text);
      default:
        return next();
    }
  });
};

// ═══════════════════════════════════════════════════════════════════
//  1-QADAM: AUDITORIYA
// ═══════════════════════════════════════════════════════════════════

async function handleAudience(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  /**
   * ⚠️ LUG'AT, ZANJIRLI SHART EMAS: auditoriya qiymatlari
   * ko'paydi (6 ta) va ichma-ich shartlar o'qilmaydigan bo'lib
   * ketardi — yangi qiymat qo'shilganda esa oxirgi `null` ni
   * bosib o'tish oson.
   */
  const CHOICES: Record<string, BroadcastAudience> = {
    [ADMIN_BUTTONS.TO_CITIZENS]: "citizens",
    [ADMIN_BUTTONS.TO_ACTIVE]: "citizens_active",
    [ADMIN_BUTTONS.TO_GROUPS]: "groups",
    [ADMIN_BUTTONS.TO_CHANNELS]: "channels",
    [ADMIN_BUTTONS.TO_BOTH]: "both",
    [ADMIN_BUTTONS.TO_ALL]: "all",
  };

  const audience: BroadcastAudience | null = CHOICES[text] ?? null;

  if (!audience) {
    await ctx.reply(ADMIN_TEXTS.PICK_AUDIENCE, {
      parse_mode: "HTML",
      reply_markup: audienceKeyboard(),
    });
    return;
  }

  draft.audience = audience;
  await askDistrict(ctx, draft);
}

// ═══════════════════════════════════════════════════════════════════
//  2-QADAM: TUMAN
// ═══════════════════════════════════════════════════════════════════

/**
 * ⚠️ RO'YXAT SERVERDAN HAR SAFAR O'QILADI, botda keshlanmaydi: hudud
 * — SOZLAMA va panelda o'zgarishi mumkin (`appeal/handler.ts` dagi
 * kategoriya ro'yxati bilan ayni sabab).
 *
 * ⚠️ RO'YXAT XODIM QAMROVI BO'YICHA KESILGAN HOLDA KELADI: tuman
 * xodimi boshqa tumanlarni ko'rmaydi va "Butun viloyat" tugmasi ham
 * unga berilmaydi — bosilsa server 403 qaytarardi.
 */
async function askDistrict(ctx: BotContext, draft: AdminDraft): Promise<void> {
  const [me, territory] = await Promise.all([
    adminMe(String(ctx.from!.id)),
    adminTerritory(String(ctx.from!.id)),
  ]);

  if (!me.ok || !territory.ok) {
    await ctx.reply(territory.error ?? me.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: adminMenu(),
    });
    return;
  }

  const districts = territory.data?.districts ?? [];

  draft.step = "district";
  delete draft.districtId;
  delete draft.districtName;
  delete draft.mahallaId;
  delete draft.mahallaName;

  await ctx.reply(ADMIN_TEXTS.PICK_DISTRICT, {
    parse_mode: "HTML",
    reply_markup: adminAreaKeyboard(
      districts.map((district) => district.name),
      me.data!.provinceWide ? ADMIN_BUTTONS.ALL_PROVINCE : null,
    ),
  });
}

async function handleDistrict(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (text === ADMIN_BUTTONS.ALL_PROVINCE) {
    draft.step = "content";
    await ctx.reply(ADMIN_TEXTS.ASK_CONTENT, {
      parse_mode: "HTML",
      reply_markup: adminContentKeyboard(),
    });
    return;
  }

  const territory = await adminTerritory(String(ctx.from!.id));
  if (!territory.ok) {
    await ctx.reply(territory.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: adminMenu(),
    });
    return;
  }

  const district = (territory.data?.districts ?? []).find(
    (item) => item.name.trim().toLowerCase() === text.toLowerCase(),
  );

  // ⚠️ TOPILMASA RO'YXAT QAYTA KO'RSATILADI: oqim FAOL va matn shu
  // oqimga tegishli (`profile/handler.ts` dagi ayni qoida).
  if (!district) {
    await askDistrict(ctx, draft);
    return;
  }

  draft.districtId = district.id;
  draft.districtName = district.name;

  const mahallas = (territory.data?.mahallas ?? []).filter(
    (item) => item.districtId === district.id,
  );

  // ⚠️ MFY YO'Q BO'LSA QADAM O'TKAZIB YUBORILADI: bo'sh ro'yxat
  // ko'rsatish xodimni "nima bosay" degan holatga tushirardi.
  if (mahallas.length === 0) {
    draft.step = "content";
    await ctx.reply(ADMIN_TEXTS.ASK_CONTENT, {
      parse_mode: "HTML",
      reply_markup: adminContentKeyboard(),
    });
    return;
  }

  draft.step = "mahalla";

  await ctx.reply(ADMIN_TEXTS.PICK_MAHALLA(district.name), {
    parse_mode: "HTML",
    reply_markup: adminAreaKeyboard(
      mahallas.map((item) => item.name),
      ADMIN_BUTTONS.WHOLE_DISTRICT,
    ),
  });
}

// ═══════════════════════════════════════════════════════════════════
//  3-QADAM: MFY
// ═══════════════════════════════════════════════════════════════════

async function handleMahalla(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (text !== ADMIN_BUTTONS.WHOLE_DISTRICT) {
    const territory = await adminTerritory(String(ctx.from!.id));
    if (!territory.ok) {
      await ctx.reply(territory.error ?? TEXTS.ERROR_GENERIC, {
        reply_markup: adminMenu(),
      });
      return;
    }

    const mahalla = (territory.data?.mahallas ?? [])
      .filter((item) => item.districtId === draft.districtId)
      .find((item) => item.name.trim().toLowerCase() === text.toLowerCase());

    if (!mahalla) {
      const list = (territory.data?.mahallas ?? []).filter(
        (item) => item.districtId === draft.districtId,
      );

      await ctx.reply(ADMIN_TEXTS.PICK_MAHALLA(draft.districtName ?? ""), {
        parse_mode: "HTML",
        reply_markup: adminAreaKeyboard(
          list.map((item) => item.name),
          ADMIN_BUTTONS.WHOLE_DISTRICT,
        ),
      });
      return;
    }

    draft.mahallaId = mahalla.id;
    draft.mahallaName = mahalla.name;
  }

  draft.step = "content";

  await ctx.reply(ADMIN_TEXTS.ASK_CONTENT, {
    parse_mode: "HTML",
    reply_markup: adminContentKeyboard(),
  });
}

// ═══════════════════════════════════════════════════════════════════
//  4-QADAM: XABAR
// ═══════════════════════════════════════════════════════════════════

/**
 * XABARNI QABUL QILADI.
 *
 * ⚠️ IKKI YO'L:
 *   oddiy matn       → `mode: text`, matn serverda saqlanadi
 *   boshqa har narsa → manba (`chat.id`, `message_id`) eslab qolinadi
 *
 * ⚠️ BAYTLAR BOT ORQALI O'TMAYDI: 25 MB li video ham, surat ham
 * Telegram ichida qoladi — server faqat `copyMessage`/`forwardMessage`
 * chaqiradi. Aks holda bir xil fayl tarmoqdan ikki marta o'tardi
 * (`bot-citizens.controller.ts` dagi fayl qoidasi bilan ayni mantiq).
 *
 * ⚠️ MANBA XABARI SHU CHATDA QOLISHI KERAK: admin uni o'chirsa,
 * tarqatma ishlamay qoladi. Shuning uchun tasdiq ekrani darhol
 * ko'rsatiladi va yuborish uzoq kutilmaydi.
 */
async function handleContent(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  const message = ctx.message;

  // ⚠️ BO'LMASLIGI KERAK (handler `message` ga ulangan), lekin
  // TypeScript uni ixtiyoriy deb biladi — tekshiruvsiz qolsa,
  // `undefined` ustidan o'qish ish vaqtida yiqilardi.
  if (!message) return;

  /**
   * ⚠️ FORWARD QILINGAN MATN HAM "NUSXA" YO'LIDAN KETADI: uning
   * formatlashi (qalin matn, havolalar, emoji) matn sifatida qayta
   * yozilganda YO'QOLARDI. `forward_origin` borligi aynan shuni
   * bildiradi.
   */
  const isForwarded = "forward_origin" in message && Boolean(message.forward_origin);
  const isPlainText = Boolean(message.text) && !isForwarded;

  if (isPlainText) {
    if (text.length < 3) {
      await ctx.reply(ADMIN_TEXTS.NEED_CONTENT, {
        reply_markup: adminContentKeyboard(),
      });
      return;
    }

    draft.mode = "text";
    draft.message = text;
    delete draft.fromChatId;
    delete draft.sourceMessageId;

    await askOptions(ctx, draft);
    return;
  }

  draft.fromChatId = String(ctx.chat!.id);
  draft.sourceMessageId = String(message.message_id);
  delete draft.message;

  draft.step = "mode";

  await ctx.reply(ADMIN_TEXTS.PICK_MODE, {
    parse_mode: "HTML",
    reply_markup: adminModeKeyboard(),
  });
}

// ═══════════════════════════════════════════════════════════════════
//  5-QADAM: USUL
// ═══════════════════════════════════════════════════════════════════

async function handleMode(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  const mode: BroadcastMode | null =
    text === ADMIN_BUTTONS.MODE_COPY
      ? "copy"
      : text === ADMIN_BUTTONS.MODE_FORWARD
        ? "forward"
        : null;

  if (!mode) {
    await ctx.reply(ADMIN_TEXTS.PICK_MODE, {
      parse_mode: "HTML",
      reply_markup: adminModeKeyboard(),
    });
    return;
  }

  draft.mode = mode;
  await askOptions(ctx, draft);
}

// ════════════════════════════════════════════════════════════════
//  5-QADAM: SOZLAMALAR
// ════════════════════════════════════════════════════════════════

/**
 * ⚠️ QADASH FAQAT CHAT AUDITORIYASIDA: shaxsiy chatda
 * Telegram uni rad etadi va hisobotda yolg'on "xato" paydo
 * bo'lardi. Tugma ham ko'rsatilmaydi — bosib bo'lmaydigan
 * tugma "nega ishlamadi" degan savol tug'dirardi.
 */
const canPin = (draft: AdminDraft): boolean =>
  draft.audience !== "citizens" && draft.audience !== "citizens_active";

async function askOptions(ctx: BotContext, draft: AdminDraft): Promise<void> {
  draft.step = "options";

  await ctx.reply(ADMIN_TEXTS.PICK_OPTIONS, {
    parse_mode: "HTML",
    reply_markup: adminOptionsKeyboard({
      silent: draft.silent ?? false,
      pinMessage: draft.pinMessage ?? false,
      canPin: canPin(draft),
    }),
  });
}

/**
 * ⚠️ TUGMA BOSILGANDA KLAVIATURA QAYTA CHIZILADI: holat
 * tugmaning O'ZIDA yozilgan ("Ovozsiz: yoqilgan") va u
 * yangilanmasa, xodim nima yoqilganini bilmasdi.
 */
async function handleOptions(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (text === ADMIN_BUTTONS.OPT_DONE) {
    await askRepeat(ctx, draft);
    return;
  }

  if (
    text === ADMIN_BUTTONS.OPT_SILENT_ON ||
    text === ADMIN_BUTTONS.OPT_SILENT_OFF
  ) {
    draft.silent = !(draft.silent ?? false);
  } else if (
    text === ADMIN_BUTTONS.OPT_PIN_ON ||
    text === ADMIN_BUTTONS.OPT_PIN_OFF
  ) {
    draft.pinMessage = !(draft.pinMessage ?? false);
  }

  await askOptions(ctx, draft);
}


// ════════════════════════════════════════════════════════════════════
//  6-QADAM: TAKRORLANISH
// ════════════════════════════════════════════════════════════════════

/**
 * ⚠️ TASDIQDAN OLDIN SO'RALADI: tasdiqlash matni takrorlanishni
 * KO'RSATISHI kerak ("har kuni 09:00 da"). Tasdiqdan keyin
 * so'ralsa, xodim "Yuborish" ni bosib bo'lgandan keyin yana savol
 * ko'rardi — va o'shanda xabar allaqachon ketgan bo'lardi.
 */
async function askRepeat(ctx: BotContext, draft: AdminDraft): Promise<void> {
  draft.step = "repeat";

  await ctx.reply(ADMIN_TEXTS.PICK_REPEAT, {
    parse_mode: "HTML",
    reply_markup: adminRepeatKeyboard(),
  });
}

async function handleRepeat(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (text === ADMIN_BUTTONS.REPEAT_ONCE) {
    /*
     * ⚠️ TOZALANADI, SAQLANMAYDI: xodim avval "har kuni" ni
     * tanlab, keyin "bir marta" ga qaytsa, eski vaqtlar qolib
     * ketardi — va tasdiq ekranida "har kuni" deb turardi.
     */
    delete draft.repeat;
    delete draft.times;
    delete draft.weekdays;
    delete draft.minute;

    await showConfirm(ctx, draft);
    return;
  }

  if (text === ADMIN_BUTTONS.REPEAT_HOURLY) {
    draft.repeat = "hourly";
    draft.step = "repeat_times";

    await ctx.reply(ADMIN_TEXTS.ASK_MINUTE, {
      parse_mode: "HTML",
      reply_markup: adminContentKeyboard(),
    });
    return;
  }

  if (text === ADMIN_BUTTONS.REPEAT_DAILY) {
    draft.repeat = "daily";
    draft.weekdays = [];
    draft.step = "repeat_times";

    await ctx.reply(ADMIN_TEXTS.ASK_TIMES, {
      parse_mode: "HTML",
      reply_markup: adminContentKeyboard(),
    });
    return;
  }

  if (text === ADMIN_BUTTONS.REPEAT_WEEKLY) {
    draft.repeat = "weekly";
    draft.weekdays = draft.weekdays ?? [];

    await askRepeatDays(ctx, draft);
    return;
  }

  await askRepeat(ctx, draft);
}

/**
 * HAFTA KUNLARI.
 *
 * ⚠️ KUNLAR VAQTDAN OLDIN SO'RALADI: "payshanba 09:00" degan
 * tartib odam o'ylaganidek va teskarisida xodim vaqtni yozib
 * bo'lib, keyin kunlarni tanlashga qaytardi.
 */
async function askRepeatDays(ctx: BotContext, draft: AdminDraft): Promise<void> {
  draft.step = "repeat_days";

  const picked = WEEKDAYS.filter((day) =>
    (draft.weekdays ?? []).includes(day.value),
  ).map((day) => day.label);

  await ctx.reply(ADMIN_TEXTS.PICK_DAYS(picked), {
    parse_mode: "HTML",
    reply_markup: adminDaysKeyboard(draft.weekdays ?? []),
  });
}

async function handleRepeatDays(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (text === ADMIN_BUTTONS.REPEAT_DAYS_DONE) {
    if ((draft.weekdays ?? []).length === 0) {
      await ctx.reply(ADMIN_TEXTS.NEED_DAYS, {
        reply_markup: adminDaysKeyboard([]),
      });
      return;
    }

    draft.step = "repeat_times";

    await ctx.reply(ADMIN_TEXTS.ASK_TIMES, {
      parse_mode: "HTML",
      reply_markup: adminContentKeyboard(),
    });
    return;
  }

  /*
   * ⚠️ `✅` OLIB TASHLANADI: tanlangan kun tugmasida belgi
   * turadi va matn o'sha belgi bilan keladi — u tozalanmasa,
   * kunni QAYTA bosib o'chirib bo'lmasdi.
   */
  const clean = text.replace(/^\u2705\s*/, "").trim().toLowerCase();

  const day = WEEKDAYS.find((item) => item.label.toLowerCase() === clean);

  if (!day) {
    await askRepeatDays(ctx, draft);
    return;
  }

  const current = draft.weekdays ?? [];

  draft.weekdays = current.includes(day.value)
    ? current.filter((value) => value !== day.value)
    : [...current, day.value];

  await askRepeatDays(ctx, draft);
}

/**
 * VAQTLARNI O'QIYDI.
 *
 * ⚠️ VERGUL BILAN BIR NECHTA: "ertalab va kechqurun" degan talab
 * eng ko'p uchraydiganlardan va ikki alohida qoida bilan hal
 * qilinsa, matnni tahrirlagan odam bittasini unutardi.
 *
 * ⚠️ BOTDA TEKSHIRILADI, LEKIN SERVER BARIBIR TEKSHIRADI
 * (`validateRepeat`): bu yerdagisi faqat xodimga darhol aytish
 * uchun — u serverning o'rnini BOSMAYDI.
 */
async function handleRepeatTimes(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (draft.repeat === "hourly") {
    const minute = Number(text.replace(/[^\d]/g, ""));

    if (!Number.isInteger(minute) || minute < 0 || minute > 59 || text.trim() === "") {
      await ctx.reply(ADMIN_TEXTS.BAD_MINUTE, {
        parse_mode: "HTML",
        reply_markup: adminContentKeyboard(),
      });
      return;
    }

    draft.minute = minute;
    draft.times = [];

    await showConfirm(ctx, draft);
    return;
  }

  const parts = text
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const times: string[] = [];

  for (const part of parts) {
    const match = /^(\d{1,2})[:.](\d{2})$/.exec(part);
    if (!match) {
      await ctx.reply(ADMIN_TEXTS.BAD_TIMES, {
        parse_mode: "HTML",
        reply_markup: adminContentKeyboard(),
      });
      return;
    }

    const hours = Number(match[1]);
    const minutes = Number(match[2]);

    if (hours > 23 || minutes > 59) {
      await ctx.reply(ADMIN_TEXTS.BAD_TIMES, {
        parse_mode: "HTML",
        reply_markup: adminContentKeyboard(),
      });
      return;
    }

    /*
     * ⚠️ YAGONA SHAKLDA SAQLANADI (`09:00`): odam "9:0" yoki
     * "9.00" deb yozishi mumkin va server `"HH:MM"` ni kutadi.
     * Normallashtirilmasa, qoida JIMGINA ishlamay qolardi.
     */
    const normalized = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

    // ⚠️ TAKROR TASHLANADI: "09:00, 09:00" server tomonidan rad
    // etilardi va xodim sababini tushunmasdi.
    if (!times.includes(normalized)) times.push(normalized);
  }

  if (times.length === 0 || times.length > 12) {
    await ctx.reply(ADMIN_TEXTS.BAD_TIMES, {
      parse_mode: "HTML",
      reply_markup: adminContentKeyboard(),
    });
    return;
  }

  draft.times = times.sort();
  delete draft.minute;

  await showConfirm(ctx, draft);
}

/**
 * QOIDANI ODAM O'QIYDIGAN SATRGA AYLANTIRADI.
 *
 * ⚠️ BITTA JOYDA: ayni satr tasdiq ekranida ham, ro'yxatda ham,
 * "qo'shildi" xabarida ham kerak — uch joyda yozilsa, bittasi
 * albatta eskirardi.
 */
function describeRepeat(data: {
  repeat?: "hourly" | "daily" | "weekly";
  times?: string[];
  weekdays?: number[];
  minute?: number | null;
}): string {
  if (!data.repeat) return "Bir marta";

  if (data.repeat === "hourly") {
    return `Har soat :${String(data.minute ?? 0).padStart(2, "0")} da`;
  }

  const times = (data.times ?? []).join(", ");

  if (data.repeat === "weekly") {
    const days = WEEKDAYS.filter((day) => (data.weekdays ?? []).includes(day.value))
      .map((day) => day.short)
      .join(", ");

    return `${days} — ${times}`;
  }

  return `Har kuni ${times}`;
}

// ════════════════════════════════════════════════════════════════════
//  TAKRORIY QOIDALAR — RO'YXAT VA TO'XTATISH
// ════════════════════════════════════════════════════════════════════

/**
 * ⚠️ ID'LAR SESSIYAGA YOZILADI: botda `cuid` ni qo'lda yozib
 * bo'lmaydi va ro'yxat TARTIB RAQAMI bilan ko'rsatiladi
 * (`AdminDraft.scheduleIds` izohi).
 */
async function showSchedules(ctx: BotContext, draft: AdminDraft): Promise<void> {
  const result = await adminScheduleList(String(ctx.from!.id));

  if (!result.ok) {
    await ctx.reply(result.error ?? TEXTS.ERROR_GENERIC, { reply_markup: adminMenu() });
    return;
  }

  const items = result.data ?? [];

  draft.scheduleIds = items.map((item) => item.id);

  if (items.length === 0) {
    await ctx.reply(ADMIN_TEXTS.SCHEDULES_EMPTY, {
      parse_mode: "HTML",
      reply_markup: adminSchedulesKeyboard(false),
    });
    return;
  }

  await ctx.reply(
    ADMIN_TEXTS.SCHEDULES(
      items.map((item, index) => ({
        index: index + 1,
        repeat: describeRepeat(item),
        audience: AUDIENCE_LABELS[item.audience] ?? item.audience,
        area: item.mahalla?.name ?? item.district?.name ?? "Butun viloyat",
        next: item.nextRunAt ? formatDateTimeUz(item.nextRunAt) : "—",
        active: item.isActive,
        runCount: item.runCount,
        preview: item.text,
        error: item.lastError,
      })),
    ),
    { parse_mode: "HTML", reply_markup: adminSchedulesKeyboard(true) },
  );
}

async function askSchedulePick(ctx: BotContext, draft: AdminDraft): Promise<void> {
  /*
   * ⚠️ RO'YXAT QAYTA O'QILADI: eski indekslar qolib ketsa, xodim
   * "2" ni bosib, BOSHQA qoidani to'xtatib qo'yardi — qoida
   * panelda ham o'chirilgan bo'lishi mumkin.
   */
  const result = await adminScheduleList(String(ctx.from!.id));

  const items = result.data ?? [];
  draft.scheduleIds = items.map((item) => item.id);

  if (items.length === 0) {
    await ctx.reply(ADMIN_TEXTS.SCHEDULES_EMPTY, {
      parse_mode: "HTML",
      reply_markup: adminSchedulesKeyboard(false),
    });
    return;
  }

  draft.step = "schedule_pick";

  await ctx.reply(ADMIN_TEXTS.PICK_SCHEDULE, {
    parse_mode: "HTML",
    reply_markup: adminSchedulePickKeyboard(items.length),
  });
}

async function handleSchedulePick(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  const index = Number(text.trim());
  const ids = draft.scheduleIds ?? [];

  if (!Number.isInteger(index) || index < 1 || index > ids.length) {
    await askSchedulePick(ctx, draft);
    return;
  }

  const id = ids[index - 1]!;

  /*
   * ⚠️ HOLAT SERVERDAN O'QILADI, BOTDA EMAS: qoida panelda
   * to'xtatilgan bo'lishi mumkin va botdagi eski holat bo'yicha
   * "yoqish" yuborilsa, u teskarisini qilardi.
   */
  const list = await adminScheduleList(String(ctx.from!.id));
  const current = (list.data ?? []).find((item) => item.id === id);

  if (!current) {
    await askSchedulePick(ctx, draft);
    return;
  }

  const result = await adminScheduleActive(
    String(ctx.from!.id),
    id,
    !current.isActive,
  );

  if (!result.ok) {
    await ctx.reply(result.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: adminSchedulesKeyboard(true),
    });
    return;
  }

  draft.step = "audience";

  await ctx.reply(
    ADMIN_TEXTS.SCHEDULE_TOGGLED({
      active: result.data!.isActive,
      next: result.data!.nextRunAt ? formatDateTimeUz(result.data!.nextRunAt) : "—",
    }),
    { parse_mode: "HTML", reply_markup: adminMenu() },
  );
}

// ═══════════════════════════════════════════════════════════════════
//  7-QADAM: TASDIQ
// ═══════════════════════════════════════════════════════════════════

/**
 * ⚠️ AUDITORIYA HAJMI YUBORISHDAN OLDIN SO'RALADI: "1 240 kishiga
 * yuboriladi" degan son hudud noto'g'ri tanlanganini TO'XTATADI.
 * Usiz xato faqat yuborilgandan KEYIN bilinardi — qaytarib
 * bo'lmaydigan paytda.
 */
async function showConfirm(ctx: BotContext, draft: AdminDraft): Promise<void> {
  const size = await adminPreview(String(ctx.from!.id), {
    audience: draft.audience!,
    districtId: draft.districtId,
    mahallaId: draft.mahallaId,
    /*
     * ⚠️ 30 KUN — PANELDAGI STANDART BILAN AYNI: botda
     * sonni so'rash yana bitta qadam bo'lardi va u oqimni
     * uzaytirardi. O'zgartirish kerak bo'lsa — panelda.
     */
    activeDays: draft.audience === "citizens_active" ? 30 : undefined,
  });

  if (!size.ok) {
    await ctx.reply(size.error ?? TEXTS.ERROR_GENERIC, { reply_markup: adminMenu() });
    return;
  }

  draft.citizens = size.data!.citizens;
  draft.groups = size.data!.groups;
  draft.channels = size.data!.channels;

  // ⚠️ BO'SH AUDITORIYAGA YUBORISHGA RUXSAT BERILMAYDI: natija "0
  // yuborildi" bo'lardi va xodim buni xato deb o'ylardi.
  if (size.data!.total === 0) {
    draft.step = "audience";

    await ctx.reply(ADMIN_TEXTS.EMPTY_AUDIENCE, {
      parse_mode: "HTML",
      reply_markup: audienceKeyboard(),
    });
    return;
  }

  draft.step = "confirm";

  await ctx.reply(
    ADMIN_TEXTS.CONFIRM({
      audience: AUDIENCE_LABELS[draft.audience!] ?? draft.audience!,
      area: areaLabel(draft),
      mode: MODE_LABELS[draft.mode!] ?? draft.mode!,
      citizens: size.data!.citizens,
      groups: size.data!.groups,
      channels: size.data!.channels,
      silent: draft.silent ?? false,
      pinMessage: draft.pinMessage ?? false,
      preview: draft.message ?? null,
      /*
       * ⚠️ TAKRORLANISH TASDIQDA KO'RSATILADI: "har kuni" degan
       * tanlov bir marta bosiladi, xabar esa OYLAB ketadi —
       * aytilmasa, xodim buni faqat ertasi kuni sezardi.
       */
      repeat: draft.repeat ? describeRepeat(draft) : null,
    }),
    { parse_mode: "HTML", reply_markup: adminConfirmKeyboard() },
  );
}

async function handleConfirm(
  ctx: BotContext,
  draft: AdminDraft,
  text: string,
): Promise<void> {
  if (text !== ADMIN_BUTTONS.CONFIRM) {
    await showConfirm(ctx, draft);
    return;
  }

  /**
   * ⚠️ MAZMUN BIR JOYDA YIG'ILADI: takroriy va bir martalik
   * tarqatma AYNI maydonlarni yuboradi va ikki joyda qo'lda
   * ko'chirilsa, yangi imkoniyat bittasida tushib qolardi
   * (`BotBroadcastDto` dagi ayni qaror).
   */
  const content = {
    audience: draft.audience!,
    mode: draft.mode!,
    message: draft.message,
    fromChatId: draft.fromChatId,
    sourceMessageId: draft.sourceMessageId,
    districtId: draft.districtId,
    mahallaId: draft.mahallaId,
    activeDays: draft.audience === "citizens_active" ? 30 : undefined,
    silent: draft.silent ?? false,
    pinMessage: draft.pinMessage ?? false,
  };

  const total = (draft.citizens ?? 0) + (draft.groups ?? 0) + (draft.channels ?? 0);

  // ── TAKRORIY QOIDA ──────────────────────────────────────────────
  if (draft.repeat) {
    const created = await adminScheduleCreate(String(ctx.from!.id), {
      ...content,
      repeat: draft.repeat,
      times: draft.times ?? [],
      weekdays: draft.weekdays ?? [],
      minute: draft.minute ?? 0,
    });

    if (!created.ok) {
      /*
       * ⚠️ HOLAT TOZALANMAYDI: server vaqtincha yiqilgan bo'lsa,
       * xodim xabarni QAYTA yozmasligi kerak — u shunchaki
       * yana «Yuborish» ni bosadi.
       */
      await ctx.reply(created.error ?? TEXTS.ERROR_GENERIC, {
        reply_markup: adminConfirmKeyboard(),
      });
      return;
    }

    ctx.session.admin = { step: "audience", startedAt: Date.now() };

    await ctx.reply(
      ADMIN_TEXTS.SCHEDULE_CREATED({
        repeat: describeRepeat(created.data!),
        next: created.data!.nextRunAt
          ? formatDateTimeUz(created.data!.nextRunAt)
          : "—",
        total,
      }),
      { parse_mode: "HTML", reply_markup: adminMenu() },
    );
    return;
  }

  const result = await adminBroadcast(String(ctx.from!.id), content);

  if (!result.ok) {
    /**
     * ⚠️ HOLAT TOZALANMAYDI: server vaqtincha yiqilgan bo'lsa, xodim
     * xabarni QAYTA yozmasligi kerak — u shunchaki yana "Yuborish"
     * ni bosadi (`appeal/handler.ts` dagi ayni qoida).
     */
    await ctx.reply(result.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: adminConfirmKeyboard(),
    });
    return;
  }

  ctx.session.admin = { step: "audience", startedAt: Date.now() };

  await ctx.reply(ADMIN_TEXTS.STARTED(total), {
    parse_mode: "HTML",
    reply_markup: adminMenu(),
  });
}

// ═══════════════════════════════════════════════════════════════════
//  TARIX
// ═══════════════════════════════════════════════════════════════════

async function showHistory(ctx: BotContext): Promise<void> {
  const result = await adminBroadcastList(String(ctx.from!.id), 5);

  if (!result.ok) {
    await ctx.reply(result.error ?? TEXTS.ERROR_GENERIC, { reply_markup: adminMenu() });
    return;
  }

  const items = result.data?.items ?? [];

  if (items.length === 0) {
    await ctx.reply(ADMIN_TEXTS.HISTORY_EMPTY, { reply_markup: adminMenu() });
    return;
  }

  await ctx.reply(
    ADMIN_TEXTS.HISTORY(
      items.map((item) => ({
        at: formatDateTimeUz(item.createdAt),
        audience: AUDIENCE_LABELS[item.audience] ?? item.audience,
        area: item.mahalla?.name ?? item.district?.name ?? "Butun viloyat",
        status: BROADCAST_STATUS_LABELS[item.status] ?? item.status,
        sent: item.sent,
        failed: item.failed,
        blocked: item.blocked,
        total: item.total,
        preview: item.text,
      })),
    ),
    {
      parse_mode: "HTML",
      /*
       * ⚠️ TO'XTATISH TUGMASI FAQAT ISHLAYOTGANI BO'LSA:
       * tugagan tarqatmani to'xtatib bo'lmaydi va doimiy turadigan
       * tugma "bosdim, ishlamadi" degan holatni hosil qilardi.
       */
      reply_markup: items.some(
        (item) =>
          item.status === "sending" ||
          item.status === "pending" ||
          item.status === "scheduled",
      )
        ? adminMenu().text(ADMIN_BUTTONS.STOP_LAST).resized()
        : adminMenu(),
    },
  );
}

/**
 * OXIRGI ISHLAYOTGAN TARQATMANI TO'XTATADI.
 *
 * ⚠️ "OXIRGISI" — BOTDA ID YO'Q: xodimdan `cuid` ni
 * yozishni so'rash mumkin emas. Ro'yxatda esa odatda bitta
 * ishlayotgan tarqatma bo'ladi — ko'pi bilan ikkitasi, va
 * eng oxirgisi aynan hozir yuborilayotgani.
 *
 * ⚠️ YUBORILGANLARNI QAYTARIB BO'LMAYDI va bot buni
 * ochiq aytadi: to'xtatish faqat QOLGANLARINI to'xtatadi.
 */
async function stopLast(ctx: BotContext): Promise<void> {
  const result = await adminBroadcastList(String(ctx.from!.id), 5);

  const live = (result.data?.items ?? []).find(
    (item) =>
      item.status === "sending" ||
      item.status === "pending" ||
      item.status === "scheduled",
  );

  if (!live) {
    await ctx.reply(ADMIN_TEXTS.NOTHING_TO_STOP, {
      parse_mode: "HTML",
      reply_markup: adminMenu(),
    });
    return;
  }

  const stopped = await adminBroadcastCancel(String(ctx.from!.id), live.id);

  if (!stopped.ok) {
    await ctx.reply(stopped.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: adminMenu(),
    });
    return;
  }

  await ctx.reply(ADMIN_TEXTS.STOPPED(live.sent), {
    parse_mode: "HTML",
    reply_markup: adminMenu(),
  });
}

// ═══════════════════════════════════════════════════════════════════
//  Ichki
// ═══════════════════════════════════════════════════════════════════

const areaLabel = (draft: AdminDraft): string =>
  draft.mahallaName ?? draft.districtName ?? "Butun viloyat";

/**
 * BIR QADAM ORTGA.
 *
 * ⚠️ KERAK, CHUNKI OQIM UZUN: xodim tumanni noto'g'ri tanlab,
 * boshidan boshlashga majbur bo'lmasligi kerak — ayniqsa xabar
 * allaqachon forward qilingan bo'lsa (uni qayta topish kerak
 * bo'lardi).
 */
async function goBack(ctx: BotContext, draft: AdminDraft): Promise<void> {
  switch (draft.step) {
    case "district":
      draft.step = "audience";
      await ctx.reply(ADMIN_TEXTS.PICK_AUDIENCE, {
        parse_mode: "HTML",
        reply_markup: audienceKeyboard(),
      });
      return;

    case "mahalla":
      await askDistrict(ctx, draft);
      return;

    case "content":
      if (draft.districtId) {
        await handleDistrict(ctx, draft, draft.districtName ?? "");
        return;
      }
      await askDistrict(ctx, draft);
      return;

    case "options":
      draft.step = "content";
      await ctx.reply(ADMIN_TEXTS.ASK_CONTENT, {
        parse_mode: "HTML",
        reply_markup: adminContentKeyboard(),
      });
      return;

    /*
     * ⚠️ TASDIQDAN TAKRORLANISHGA QAYTILADI, MATNGA EMAS: xodim
     * odatda "har kuni" ni noto'g'ri tanlaganini tasdiq ekranida
     * ko'radi va butun matnni qayta yozishga majbur
     * bo'lmasligi kerak — ayniqsa xabar forward qilingan
     * bo'lsa (uni qayta topish kerak bo'lardi).
     */
    case "confirm":
      await askRepeat(ctx, draft);
      return;

    case "repeat":
      await askOptions(ctx, draft);
      return;

    case "repeat_days":
      await askRepeat(ctx, draft);
      return;

    case "repeat_times":
      if (draft.repeat === "weekly") {
        await askRepeatDays(ctx, draft);
        return;
      }
      await askRepeat(ctx, draft);
      return;

    case "schedule_pick":
      await showSchedules(ctx, draft);
      return;

    case "mode":
      draft.step = "content";
      await ctx.reply(ADMIN_TEXTS.ASK_CONTENT, {
        parse_mode: "HTML",
        reply_markup: adminContentKeyboard(),
      });
      return;

    default:
      await ctx.reply(ADMIN_TEXTS.CANCELLED, { reply_markup: adminMenu() });
  }
}
