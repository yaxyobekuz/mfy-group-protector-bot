import type { Composer } from "grammy";

import {
  analyzeBody,
  citizenStart,
  createAppeal,
  getCategories,
  getTerritoryCached,
  updateCitizenProfile,
  uploadFile,
  type Category,
  type CitizenProfile,
} from "../../shared/api";
import { formatDateTimeUz } from "../../shared/date";
import {
  areaConfirmInline,
  cancelKeyboard,
  districtsInline,
  flagsKeyboard,
  listKeyboard,
  locationKeyboard,
  mahallasInline,
  mainMenu,
  mediaKeyboard,
  phoneKeyboard,
  reviewKeyboard,
  suggestionKeyboard,
} from "../../shared/keyboards";
import { BUTTONS, MENU_VALUES, TEXTS } from "../../shared/texts";
import {
  identityOf,
  isAlive,
  type AppealDraft,
  type BotContext,
} from "../../shared/context";

const BODY_MIN = 10;
const BODY_MAX = 2000;
const ADDRESS_MIN = 3;
const ADDRESS_MAX = 300;
const MAX_ATTACHMENTS = 5;
const AI_MIN_CONFIDENCE = 0.5;
const MAHALLA_PAGE_SIZE = 10;
const PENDING = "pending:__band_qilingan__";

const hasValidFullName = (profile: Pick<CitizenProfile, "firstName" | "lastName">): boolean => {
  const fn = profile.firstName?.trim() ?? "";
  const ln = profile.lastName?.trim() ?? "";
  return fn.length >= 2 && fn.toLowerCase() !== "fuqaro" && ln.length >= 2;
};

const formatFullName = (first?: string | null, last?: string | null): string =>
  [first?.trim(), last?.trim()].filter(Boolean).join(" ");

export const registerAppeal = (bot: Composer<BotContext>): void => {
  bot.hears(BUTTONS.SUBMIT_ISSUE, async (ctx) => {
    delete ctx.session.profile;

    const profileRes = await citizenStart(identityOf(ctx));
    if (!profileRes.ok || !profileRes.data) {
      await ctx.reply(profileRes.error ?? TEXTS.ERROR_GENERIC, {
        reply_markup: mainMenu(),
      });
      return;
    }

    const profile = profileRes.data;
    const draft: AppealDraft = {
      step: "body",
      attachments: [],
      startedAt: Date.now(),
      fullName: formatFullName(profile.firstName, profile.lastName) || undefined,
      phone: profile.phone ?? undefined,
      districtId: profile.districtId ?? undefined,
      districtName: profile.districtName ?? undefined,
      mahallaId: profile.mahallaId ?? undefined,
      mahallaName: profile.mahallaName ?? undefined,
    };
    ctx.session.appeal = draft;

    await advanceProfileSteps(ctx, draft, profile);
  });

  bot.callbackQuery(/^ap:/, async (ctx) => {
    const data = ctx.callbackQuery.data;
    if (data === "ap:noop") {
      await ctx.answerCallbackQuery();
      return;
    }

    const draft = ctx.session.appeal;
    if (!isAlive(draft)) {
      await ctx.answerCallbackQuery({
        text: "Jarayon eskirgan. «📝 Murojaat yuborish» ni qaytadan bosing.",
        show_alert: true,
      });
      return;
    }

    if (data === "ap:area:ok") {
      if (!draft.districtId || !draft.mahallaId) {
        await ctx.answerCallbackQuery({ text: "Hudud to'liq emas." });
        await askDistrict(ctx, draft, true);
        return;
      }
      await ctx.answerCallbackQuery({ text: "Hudud tasdiqlandi" });
      await ctx
        .editMessageText(
          TEXTS.AREA_SAVED(draft.districtName ?? "", draft.mahallaName ?? ""),
          { parse_mode: "HTML" },
        )
        .catch(() => undefined);
      await askBody(ctx, draft);
      return;
    }

    if (data === "ap:area:edit") {
      await ctx.answerCallbackQuery();
      await askDistrict(ctx, draft, true);
      return;
    }

    if (data.startsWith("ap:d:")) {
      const districtId = data.slice(5);
      const territory = await getTerritoryCached();
      if (!territory.ok || !territory.data) {
        await ctx.answerCallbackQuery({ text: "Hududlar yuklanmadi", show_alert: true });
        return;
      }
      const district = territory.data.districts.find((d) => d.id === districtId);
      if (!district) {
        await ctx.answerCallbackQuery({ text: "Tuman topilmadi", show_alert: true });
        return;
      }

      draft.districtId = district.id;
      draft.districtName = district.name;
      delete draft.mahallaId;
      delete draft.mahallaName;
      draft.mahallaPage = 0;
      delete draft.mahallaSearch;
      draft.step = "mahalla";

      await ctx.answerCallbackQuery();
      await showMahallaPicker(ctx, draft, true);
      return;
    }

    if (data.startsWith("ap:mp:")) {
      const page = Number(data.slice(6));
      if (!Number.isInteger(page) || page < 0 || !draft.districtId) {
        await ctx.answerCallbackQuery();
        return;
      }
      draft.mahallaPage = page;
      await ctx.answerCallbackQuery();
      await showMahallaPicker(ctx, draft, true);
      return;
    }

    if (data === "ap:mclear") {
      delete draft.mahallaSearch;
      draft.mahallaPage = 0;
      await ctx.answerCallbackQuery();
      await showMahallaPicker(ctx, draft, true);
      return;
    }

    if (data.startsWith("ap:m:")) {
      const mahallaId = data.slice(5);
      const territory = await getTerritoryCached();
      if (!territory.ok || !territory.data) {
        await ctx.answerCallbackQuery({ text: "Hududlar yuklanmadi", show_alert: true });
        return;
      }
      const mahalla = territory.data.mahallas.find(
        (m) => m.id === mahallaId && m.districtId === draft.districtId,
      );
      if (!mahalla || !draft.districtId) {
        await ctx.answerCallbackQuery({ text: "MFY topilmadi", show_alert: true });
        return;
      }

      const saved = await updateCitizenProfile(identityOf(ctx), {
        districtId: draft.districtId,
        mahallaId: mahalla.id,
      });
      if (!saved.ok) {
        await ctx.answerCallbackQuery({
          text: saved.error ?? "Saqlashda xatolik",
          show_alert: true,
        });
        return;
      }

      draft.mahallaId = mahalla.id;
      draft.mahallaName = mahalla.name;
      delete draft.mahallaSearch;
      delete draft.mahallaPage;

      await ctx.answerCallbackQuery({ text: "Saqlandi" });
      await ctx
        .editMessageText(
          TEXTS.AREA_SAVED(draft.districtName ?? "", mahalla.name),
          { parse_mode: "HTML" },
        )
        .catch(() => undefined);
      await askBody(ctx, draft);
      return;
    }

    await ctx.answerCallbackQuery();
  });

  bot.on("message:contact", async (ctx, next) => {
    const draft = ctx.session.appeal;
    if (!isAlive(draft) || draft.step !== "phone") return next();
    await savePhoneAndContinue(ctx, draft, ctx.message.contact.phone_number);
  });

  bot.on(["message:photo", "message:video"], async (ctx) => {
    const draft = ctx.session.appeal;
    if (!isAlive(draft) || draft.step !== "media") {
      await ctx.reply(TEXTS.UNKNOWN, { reply_markup: mainMenu() });
      return;
    }

    const photo = ctx.message.photo?.at(-1);
    const fileId = photo?.file_id ?? ctx.message.video?.file_id;
    if (!fileId) {
      await ctx.reply(TEXTS.MEDIA_WRONG_TYPE, {
        reply_markup: mediaKeyboard(draft.attachments.length > 0),
      });
      return;
    }

    await acceptFile(ctx, draft, fileId, ctx.message.media_group_id);
  });

  bot.on("message:document", async (ctx) => {
    const draft = ctx.session.appeal;
    if (!isAlive(draft) || draft.step !== "media") {
      await ctx.reply(TEXTS.UNKNOWN, { reply_markup: mainMenu() });
      return;
    }

    await acceptFile(
      ctx,
      draft,
      ctx.message.document.file_id,
      ctx.message.media_group_id,
    );
  });

  bot.on("message:location", async (ctx) => {
    const draft = ctx.session.appeal;
    if (!isAlive(draft) || draft.step !== "location") {
      await ctx.reply(TEXTS.UNKNOWN, { reply_markup: mainMenu() });
      return;
    }

    draft.lat = ctx.message.location.latitude;
    draft.lng = ctx.message.location.longitude;

    await ctx.reply(TEXTS.LOCATION_SAVED);
    await askMedia(ctx, draft);
  });

  bot.on("message:text", async (ctx, next) => {
    const text = ctx.message.text.trim();
    if (text.startsWith("/")) return next();
    if (MENU_VALUES.has(text)) return next();

    const draft = ctx.session.appeal;
    if (!isAlive(draft)) return next();

    switch (draft.step) {
      case "fullname":
        return handleFullName(ctx, draft, text);
      case "phone":
        return savePhoneAndContinue(ctx, draft, text);
      case "area_confirm":
        return handleAreaConfirmText(ctx, draft, text);
      case "district":
        return handleDistrictText(ctx, draft, text);
      case "mahalla":
        return handleMahallaSearchText(ctx, draft, text);
      case "body":
        return handleBody(ctx, draft, text);
      case "category":
        return handleCategory(ctx, draft, text);
      case "location":
        return handleLocationStep(ctx, draft, text);
      case "media":
        return handleMediaStep(ctx, draft, text);
      case "flags":
        return handleFlags(ctx, draft, text);
      case "review":
        return handleReview(ctx, draft, text);
      default:
        return next();
    }
  });
};

async function advanceProfileSteps(
  ctx: BotContext,
  draft: AppealDraft,
  profile: CitizenProfile,
): Promise<void> {
  draft.fullName = formatFullName(profile.firstName, profile.lastName) || undefined;
  draft.phone = profile.phone ?? undefined;
  draft.districtId = profile.districtId ?? undefined;
  draft.districtName = profile.districtName ?? undefined;
  draft.mahallaId = profile.mahallaId ?? undefined;
  draft.mahallaName = profile.mahallaName ?? undefined;

  if (!hasValidFullName(profile)) {
    draft.step = "fullname";
    await ctx.reply(TEXTS.ASK_FULLNAME, {
      parse_mode: "HTML",
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  if (!profile.phone) {
    draft.step = "phone";
    await ctx.reply(TEXTS.APPEAL_ASK_PHONE, {
      parse_mode: "HTML",
      reply_markup: phoneKeyboard(),
    });
    return;
  }

  if (
    profile.districtId &&
    profile.districtName &&
    profile.mahallaId &&
    profile.mahallaName
  ) {
    draft.step = "area_confirm";
    await ctx.reply(
      TEXTS.AREA_CONFIRM(profile.districtName, profile.mahallaName),
      {
        parse_mode: "HTML",
        reply_markup: areaConfirmInline(),
      },
    );
    return;
  }

  await askDistrict(ctx, draft, false);
}

async function handleFullName(
  ctx: BotContext,
  draft: AppealDraft,
  raw: string,
): Promise<void> {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "";
  const lastName = parts.slice(1).join(" ");

  if (
    parts.length < 2 ||
    firstName.length < 2 ||
    lastName.length < 2 ||
    firstName.length > 128 ||
    lastName.length > 128
  ) {
    await ctx.reply(TEXTS.FULLNAME_INVALID, {
      parse_mode: "HTML",
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  const saved = await updateCitizenProfile(identityOf(ctx), {
    firstName,
    lastName,
  });

  if (!saved.ok || !saved.data) {
    await ctx.reply(saved.error ?? TEXTS.FULLNAME_INVALID, {
      parse_mode: "HTML",
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  await ctx.reply(TEXTS.FULLNAME_SAVED(firstName, lastName), {
    parse_mode: "HTML",
  });

  await advanceProfileSteps(ctx, draft, saved.data);
}

async function savePhoneAndContinue(
  ctx: BotContext,
  draft: AppealDraft,
  raw: string,
): Promise<void> {
  const saved = await updateCitizenProfile(identityOf(ctx), { phone: raw.trim() });

  if (!saved.ok || !saved.data) {
    await ctx.reply(saved.error ?? TEXTS.PHONE_INVALID, {
      parse_mode: "HTML",
      reply_markup: phoneKeyboard(),
    });
    return;
  }

  await ctx.reply(TEXTS.APPEAL_PHONE_SAVED(saved.data.phone ?? raw.trim()), {
    parse_mode: "HTML",
    reply_markup: cancelKeyboard(),
  });

  await advanceProfileSteps(ctx, draft, saved.data);
}

async function handleAreaConfirmText(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  const low = text.toLowerCase();
  if (low.includes("tasdiq") && draft.districtId && draft.mahallaId) {
    await ctx.reply(
      TEXTS.AREA_SAVED(draft.districtName ?? "", draft.mahallaName ?? ""),
      { parse_mode: "HTML" },
    );
    await askBody(ctx, draft);
    return;
  }
  if (low.includes("o'zgar") || low.includes("ozgar")) {
    await askDistrict(ctx, draft, false);
    return;
  }

  await ctx.reply(
    TEXTS.AREA_CONFIRM(draft.districtName ?? "", draft.mahallaName ?? ""),
    {
      parse_mode: "HTML",
      reply_markup: areaConfirmInline(),
    },
  );
}

async function askDistrict(
  ctx: BotContext,
  draft: AppealDraft,
  editExisting: boolean,
): Promise<void> {
  const territory = await getTerritoryCached();
  if (!territory.ok || !territory.data || territory.data.districts.length === 0) {
    await ctx.reply(territory.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  draft.step = "district";
  delete draft.mahallaSearch;
  delete draft.mahallaPage;

  const kb = districtsInline(territory.data.districts);
  if (editExisting) {
    const edited = await ctx
      .editMessageText(TEXTS.PICK_DISTRICT_INLINE, {
        parse_mode: "HTML",
        reply_markup: kb,
      })
      .then(() => true)
      .catch(() => false);
    if (edited) return;
  }

  await ctx.reply(TEXTS.PICK_DISTRICT_INLINE, {
    parse_mode: "HTML",
    reply_markup: kb,
  });
}

async function handleDistrictText(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  const territory = await getTerritoryCached();
  if (!territory.ok || !territory.data) {
    await ctx.reply(territory.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  const needle = text.trim().toLowerCase();
  const exact = territory.data.districts.find(
    (d) => d.name.trim().toLowerCase() === needle,
  );
  const partial =
    exact ??
    territory.data.districts.find((d) =>
      d.name.trim().toLowerCase().includes(needle),
    );

  if (partial) {
    draft.districtId = partial.id;
    draft.districtName = partial.name;
    delete draft.mahallaId;
    delete draft.mahallaName;
    draft.mahallaPage = 0;
    delete draft.mahallaSearch;
    draft.step = "mahalla";
    await showMahallaPicker(ctx, draft, false);
    return;
  }

  await askDistrict(ctx, draft, false);
}

async function showMahallaPicker(
  ctx: BotContext,
  draft: AppealDraft,
  editExisting: boolean,
): Promise<void> {
  if (!draft.districtId) {
    await askDistrict(ctx, draft, editExisting);
    return;
  }

  const territory = await getTerritoryCached();
  if (!territory.ok || !territory.data) {
    await ctx.reply(territory.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  const all = territory.data.mahallas.filter(
    (m) => m.districtId === draft.districtId,
  );
  const query = draft.mahallaSearch?.trim() ?? "";
  const list = query
    ? all.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()))
    : all;

  const totalPages = Math.max(1, Math.ceil(list.length / MAHALLA_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, draft.mahallaPage ?? 0), totalPages - 1);
  draft.mahallaPage = safePage;

  const msg =
    list.length > 0
      ? TEXTS.PICK_MAHALLA_INLINE(
          draft.districtName ?? "",
          safePage + 1,
          totalPages,
          query || null,
        )
      : TEXTS.MAHALLA_EMPTY_SEARCH(draft.districtName ?? "", query);

  const kb = mahallasInline(list, safePage, MAHALLA_PAGE_SIZE, Boolean(query));

  if (editExisting) {
    const edited = await ctx
      .editMessageText(msg, { parse_mode: "HTML", reply_markup: kb })
      .then(() => true)
      .catch(() => false);
    if (edited) return;
  }

  await ctx.reply(msg, { parse_mode: "HTML", reply_markup: kb });
}

async function handleMahallaSearchText(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  if (!draft.districtId) {
    await askDistrict(ctx, draft, false);
    return;
  }

  const territory = await getTerritoryCached();
  if (!territory.ok || !territory.data) {
    await ctx.reply(territory.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  const districtMahallas = territory.data.mahallas.filter(
    (m) => m.districtId === draft.districtId,
  );
  const needle = text.trim().toLowerCase();
  const exact = districtMahallas.find(
    (m) => m.name.trim().toLowerCase() === needle,
  );

  if (exact) {
    const saved = await updateCitizenProfile(identityOf(ctx), {
      districtId: draft.districtId,
      mahallaId: exact.id,
    });
    if (!saved.ok) {
      await ctx.reply(saved.error ?? TEXTS.ERROR_GENERIC, {
        reply_markup: cancelKeyboard(),
      });
      return;
    }
    draft.mahallaId = exact.id;
    draft.mahallaName = exact.name;
    delete draft.mahallaSearch;
    delete draft.mahallaPage;
    await ctx.reply(
      TEXTS.AREA_SAVED(draft.districtName ?? "", exact.name),
      { parse_mode: "HTML" },
    );
    await askBody(ctx, draft);
    return;
  }

  draft.mahallaSearch = text.trim();
  draft.mahallaPage = 0;
  await showMahallaPicker(ctx, draft, false);
}

async function askBody(ctx: BotContext, draft: AppealDraft): Promise<void> {
  draft.step = "body";
  await ctx.reply(TEXTS.ASK_BODY(BODY_MIN, BODY_MAX), {
    parse_mode: "HTML",
    reply_markup: cancelKeyboard(),
  });
}

async function acceptFile(
  ctx: BotContext,
  draft: AppealDraft,
  fileId: string,
  mediaGroupId: string | undefined,
): Promise<void> {
  if (draft.attachments.length >= MAX_ATTACHMENTS) {
    if (mediaGroupId && ctx.session.lastMediaGroupId === mediaGroupId) return;
    if (mediaGroupId) ctx.session.lastMediaGroupId = mediaGroupId;

    await ctx.reply(TEXTS.MEDIA_LIMIT(MAX_ATTACHMENTS), {
      reply_markup: mediaKeyboard(true),
    });
    return;
  }

  const slot = `${PENDING}:${Date.now()}:${Math.random()}`;
  draft.attachments.push(slot);

  const result = await uploadFile(identityOf(ctx), fileId);
  const at = draft.attachments.indexOf(slot);

  if (!result.ok) {
    if (at !== -1) draft.attachments.splice(at, 1);
    await ctx.reply(TEXTS.MEDIA_REJECTED(result.error ?? TEXTS.MEDIA_WRONG_TYPE), {
      reply_markup: mediaKeyboard(draft.attachments.length > 0),
    });
    return;
  }

  if (at === -1) return;
  draft.attachments[at] = result.data!.token;

  if (mediaGroupId && ctx.session.lastMediaGroupId === mediaGroupId) return;
  if (mediaGroupId) ctx.session.lastMediaGroupId = mediaGroupId;

  await ctx.reply(TEXTS.MEDIA_ADDED(readyAttachments(draft).length, MAX_ATTACHMENTS), {
    reply_markup: mediaKeyboard(true),
  });
}

const readyAttachments = (draft: AppealDraft): string[] =>
  draft.attachments.filter((token) => !token.startsWith(PENDING));

async function handleBody(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  if (text.length < BODY_MIN) {
    await ctx.reply(TEXTS.BODY_TOO_SHORT(BODY_MIN), { reply_markup: cancelKeyboard() });
    return;
  }

  if (text.length > BODY_MAX) {
    await ctx.reply(TEXTS.BODY_TOO_LONG(BODY_MAX, text.length), {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  draft.body = text;
  await ctx.reply(TEXTS.AI_THINKING);

  const analysis = await analyzeBody(identityOf(ctx), text);
  const suggestion = analysis.ok ? analysis.data?.suggestion : null;

  if (suggestion && suggestion.confidence >= AI_MIN_CONFIDENCE) {
    draft.step = "category";
    draft.categoryId = suggestion.categoryId;
    draft.categoryName = suggestion.categoryName;
    draft.categoryOrg = suggestion.orgName;
    draft.categorySla = suggestion.slaHours;
    draft.analysisToken = analysis.data?.token ?? undefined;

    await ctx.reply(
      TEXTS.AI_SUGGESTION(
        suggestion.categoryName,
        suggestion.parentName,
        suggestion.orgName,
      ),
      {
        parse_mode: "HTML",
        reply_markup: suggestionKeyboard(),
      },
    );
    return;
  }

  await askCategoryList(ctx, draft);
}

async function askCategoryList(ctx: BotContext, draft: AppealDraft): Promise<void> {
  const categories = await getCategories();

  if (!categories.ok) {
    await ctx.reply(categories.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  const list = categories.data ?? [];
  if (list.length === 0) {
    delete ctx.session.appeal;
    await ctx.reply(TEXTS.NO_CATEGORIES, { reply_markup: mainMenu() });
    return;
  }

  draft.step = "category";
  delete draft.categoryId;
  delete draft.categoryName;
  delete draft.parentId;
  delete draft.analysisToken;

  const roots = list.filter((category) => !category.parentId);
  await ctx.reply(TEXTS.PICK_CATEGORY, {
    parse_mode: "HTML",
    reply_markup: listKeyboard(roots.map((category) => category.name)),
  });
}

async function askSubcategories(
  ctx: BotContext,
  draft: AppealDraft,
  parent: Category,
  children: Category[],
): Promise<void> {
  draft.step = "category";
  draft.parentId = parent.id;
  await ctx.reply(TEXTS.PICK_SUBCATEGORY(parent.name), {
    parse_mode: "HTML",
    reply_markup: listKeyboard(children.map((category) => category.name)),
  });
}

async function handleCategory(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  if (text === BUTTONS.AI_ACCEPT && draft.categoryId) {
    await askLocation(ctx, draft);
    return;
  }

  if (text === BUTTONS.AI_PICK) {
    await askCategoryList(ctx, draft);
    return;
  }

  const categories = await getCategories();
  if (!categories.ok) {
    await ctx.reply(categories.error ?? TEXTS.ERROR_GENERIC);
    return;
  }

  const list = categories.data ?? [];
  const scope = draft.parentId
    ? list.filter((category) => category.parentId === draft.parentId)
    : list.filter((category) => !category.parentId);

  const matched = findByName(scope, text);
  if (!matched) {
    await ctx.reply(TEXTS.CATEGORY_NOT_FOUND, {
      reply_markup: listKeyboard(scope.map((c) => c.name)),
    });
    return;
  }

  if (matched.hasChildren) {
    const children = list.filter((category) => category.parentId === matched.id);
    if (children.length > 0) {
      await askSubcategories(ctx, draft, matched, children);
      return;
    }
  }

  draft.categoryId = matched.id;
  draft.categoryName = matched.name;
  draft.categoryOrg = matched.orgName;
  draft.categorySla = matched.slaHours;
  delete draft.parentId;

  await askLocation(ctx, draft);
}

const findByName = (list: Category[], text: string): Category | undefined => {
  const needle = text.trim().toLowerCase();
  return list.find((item) => item.name.trim().toLowerCase() === needle);
};

async function askLocation(ctx: BotContext, draft: AppealDraft): Promise<void> {
  draft.step = "location";
  await ctx.reply(TEXTS.ASK_LOCATION, {
    parse_mode: "HTML",
    reply_markup: locationKeyboard(),
  });
}

async function handleLocationStep(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  const trimmed = text.trim();
  if (trimmed.length < ADDRESS_MIN) {
    await ctx.reply(TEXTS.ADDRESS_TOO_SHORT, {
      parse_mode: "HTML",
      reply_markup: locationKeyboard(),
    });
    return;
  }

  if (trimmed.length > ADDRESS_MAX) {
    await ctx.reply(TEXTS.ADDRESS_TOO_LONG(ADDRESS_MAX), {
      reply_markup: locationKeyboard(),
    });
    return;
  }

  draft.address = trimmed;
  await ctx.reply(TEXTS.ADDRESS_SAVED(trimmed), { parse_mode: "HTML" });
  await askMedia(ctx, draft);
}

async function askMedia(ctx: BotContext, draft: AppealDraft): Promise<void> {
  draft.step = "media";
  await ctx.reply(TEXTS.ASK_MEDIA(MAX_ATTACHMENTS), {
    parse_mode: "HTML",
    reply_markup: mediaKeyboard(draft.attachments.length > 0),
  });
}

async function handleMediaStep(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  if (text === BUTTONS.SKIP || text === BUTTONS.DONE) {
    await askFlags(ctx, draft);
    return;
  }

  await ctx.reply(TEXTS.ASK_MEDIA(MAX_ATTACHMENTS), {
    parse_mode: "HTML",
    reply_markup: mediaKeyboard(draft.attachments.length > 0),
  });
}

async function askFlags(ctx: BotContext, draft: AppealDraft): Promise<void> {
  draft.step = "flags";
  await ctx.reply(TEXTS.ASK_FLAGS, {
    parse_mode: "HTML",
    reply_markup: flagsKeyboard({
      hazard: draft.isHazard,
      longStanding: draft.isLongStanding,
      repeat: draft.isRepeatAppeal,
    }),
  });
}

async function handleFlags(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  const toggle = (current: boolean | undefined, label: string): boolean => {
    const next = !current;
    void ctx.reply(next ? TEXTS.FLAG_ON(label) : TEXTS.FLAG_OFF(label));
    return next;
  };

  switch (text) {
    case BUTTONS.FLAG_HAZARD:
      draft.isHazard = toggle(draft.isHazard, "Xavfli");
      return;
    case BUTTONS.FLAG_LONG:
      draft.isLongStanding = toggle(draft.isLongStanding, "Uzoq davom etyapti");
      return;
    case BUTTONS.FLAG_REPEAT:
      draft.isRepeatAppeal = toggle(draft.isRepeatAppeal, "Takroriy murojaat");
      return;
    case BUTTONS.DONE:
      await showReview(ctx, draft);
      return;
    default:
      await ctx.reply(TEXTS.ASK_FLAGS, {
        parse_mode: "HTML",
        reply_markup: flagsKeyboard({
          hazard: draft.isHazard,
          longStanding: draft.isLongStanding,
          repeat: draft.isRepeatAppeal,
        }),
      });
  }
}

async function showReview(ctx: BotContext, draft: AppealDraft): Promise<void> {
  draft.step = "review";

  const flags: string[] = [];
  if (draft.isHazard) flags.push("Xavfli");
  if (draft.isLongStanding) flags.push("Uzoq davom etyapti");
  if (draft.isRepeatAppeal) flags.push("Takroriy");

  const place =
    draft.address ??
    (draft.lat !== undefined && draft.lng !== undefined
      ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}`
      : null);

  const area = [draft.districtName, draft.mahallaName].filter(Boolean).join(", ") || null;

  await ctx.reply(
    TEXTS.REVIEW({
      fullName: draft.fullName ?? null,
      phone: draft.phone ?? null,
      area,
      category: draft.categoryName ?? "—",
      body: draft.body ?? "",
      photos: readyAttachments(draft).length,
      place,
      flags,
      org: draft.categoryOrg ?? null,
      slaHours: draft.categorySla ?? 0,
    }),
    { parse_mode: "HTML", reply_markup: reviewKeyboard() },
  );
}

async function handleReview(
  ctx: BotContext,
  draft: AppealDraft,
  text: string,
): Promise<void> {
  if (text !== BUTTONS.SEND) {
    await showReview(ctx, draft);
    return;
  }

  if (!draft.categoryId || !draft.body || !draft.districtId || !draft.mahallaId) {
    delete ctx.session.appeal;
    await ctx.reply(TEXTS.ERROR_GENERIC, { reply_markup: mainMenu() });
    return;
  }

  await ctx.reply(TEXTS.SENDING);

  const result = await createAppeal(identityOf(ctx), {
    categoryId: draft.categoryId,
    body: draft.body,
    districtId: draft.districtId,
    mahallaId: draft.mahallaId,
    lat: draft.lat,
    lng: draft.lng,
    address: draft.address,
    isHazard: draft.isHazard,
    isLongStanding: draft.isLongStanding,
    isRepeatAppeal: draft.isRepeatAppeal,
    attachments: readyAttachments(draft),
    analysisToken: draft.analysisToken,
  });

  if (!result.ok) {
    await ctx.reply(result.error ?? TEXTS.ERROR_GENERIC, {
      reply_markup: reviewKeyboard(),
    });
    return;
  }

  delete ctx.session.appeal;

  await ctx.reply(
    TEXTS.SENT({
      publicNo: result.data!.publicNo,
      org: result.data!.orgName,
      due: result.data!.dueAt ? formatDateTimeUz(result.data!.dueAt) : null,
    }),
    { parse_mode: "HTML", reply_markup: mainMenu() },
  );
}
