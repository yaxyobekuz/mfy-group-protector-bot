import { InlineKeyboard, type Composer } from "grammy";
import {
  botStaffLogin,
  botStaffLogout,
  botStaffMe,
  type BotStaffProfile,
} from "../../shared/api";
import { mainMenu } from "../../shared/keyboards";
import { TEXTS } from "../../shared/texts";
import { isAlive, type BotContext } from "../../shared/context";

const ADMIN_COMMANDS_RE = /^\/(cancel|start|help|xodim|xodim_chiqish|admin)(\s|$)/i;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const roleLabel = (role: string): string => {
  switch (role) {
    case "owner":
      return "Tizim egasi";
    case "admin":
      return "Administrator";
    case "operator":
      return "Tuman operatori";
    case "viewer":
      return "Kuzatuvchi";
    default:
      return role;
  }
};

const formatDirectionsLine = (user: BotStaffProfile): string => {
  if (!user.assignedCategories || user.assignedCategories.length === 0) return "";
  const names = user.assignedCategories.map((c) => c.name).join(", ");
  return `📋 <b>Yo'nalish:</b> ${escapeHtml(names)}`;
};

const clearOtherWizards = (ctx: BotContext): void => {
  delete ctx.session.appeal;
  delete ctx.session.profile;
  delete ctx.session.admin;
};

const linkedCardKeyboard = (): InlineKeyboard =>
  new InlineKeyboard()
    .text("🔄 Boshqa akkauntga kirish", "staff:relogin")
    .row()
    .text("🚪 Chiqish (uzish)", "staff:logout");

const postLoginKeyboard = (): InlineKeyboard =>
  new InlineKeyboard().text("🚪 Chiqish", "staff:logout");

export const registerStaff = (bot: Composer<BotContext>): void => {
  bot.command("xodim", async (ctx) => {
    if (ctx.chat?.type !== "private" || !ctx.from) return;

    clearOtherWizards(ctx);
    delete ctx.session.staffLogin;

    const me = await botStaffMe(String(ctx.from.id));
    if (!me.ok) {
      await ctx.reply(me.error ?? TEXTS.ERROR_GENERIC, { reply_markup: mainMenu() });
      return;
    }

    if (me.data?.linked && me.data.user) {
      const u = me.data.user;
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;
      const lines = [
        `👤 <b>${escapeHtml(fullName)}</b>`,
        `🔑 <b>Login:</b> <code>${escapeHtml(u.username)}</code>`,
        `🛡 <b>Rol:</b> ${escapeHtml(roleLabel(u.role))}`,
        `📍 <b>Hudud:</b> ${escapeHtml(u.districtName ?? "Viloyat miqyosida")}`,
      ];
      const dirLine = formatDirectionsLine(u);
      if (dirLine) lines.push(dirLine);
      lines.push("", "🔔 <b>Bildirishnomalar faol</b>");

      await ctx.reply(lines.join("\n"), {
        parse_mode: "HTML",
        reply_markup: linkedCardKeyboard(),
      });
      return;
    }

    ctx.session.staffLogin = {
      step: "awaiting_username",
      startedAt: Date.now(),
    };
    await ctx.reply("👤 Xodim loginini kiriting:\n(Bekor qilish: /cancel)");
  });

  bot.command("xodim_chiqish", async (ctx) => {
    if (ctx.chat?.type !== "private" || !ctx.from) return;

    delete ctx.session.staffLogin;
    const res = await botStaffLogout(String(ctx.from.id));
    if (!res.ok) {
      await ctx.reply(res.error ?? TEXTS.ERROR_GENERIC, { reply_markup: mainMenu() });
      return;
    }

    await ctx.reply(
      "✅ Akkaunt Telegramdan uzildi. Xodim bildirishnomalari to'xtatildi.",
      { reply_markup: mainMenu() },
    );
  });

  bot.callbackQuery("staff:relogin", async (ctx) => {
    if (ctx.chat?.type !== "private" || !ctx.from) return;
    await ctx.answerCallbackQuery().catch(() => undefined);

    clearOtherWizards(ctx);
    ctx.session.staffLogin = {
      step: "awaiting_username",
      startedAt: Date.now(),
    };
    await ctx.reply("👤 Xodim loginini kiriting:\n(Bekor qilish: /cancel)");
  });

  bot.callbackQuery("staff:logout", async (ctx) => {
    if (ctx.chat?.type !== "private" || !ctx.from) return;
    await ctx.answerCallbackQuery().catch(() => undefined);

    delete ctx.session.staffLogin;
    const res = await botStaffLogout(String(ctx.from.id));
    if (!res.ok) {
      await ctx.reply(res.error ?? TEXTS.ERROR_GENERIC, { reply_markup: mainMenu() });
      return;
    }

    await ctx.reply(
      "✅ Akkaunt Telegramdan uzildi. Xodim bildirishnomalari to'xtatildi.",
      { reply_markup: mainMenu() },
    );
  });

  bot.on("message:text", async (ctx, next) => {
    if (ctx.chat?.type !== "private" || !ctx.from) return next();

    const draft = ctx.session.staffLogin;
    if (!isAlive(draft)) {
      if (draft) delete ctx.session.staffLogin;
      return next();
    }

    const rawText = ctx.message.text;

    if (draft.step === "awaiting_username") {
      if (rawText.startsWith("/")) {
        delete ctx.session.staffLogin;
        return next();
      }
      const username = rawText.trim().toLowerCase();
      if (username.length < 2 || /\s/.test(username)) {
        await ctx.reply(
          "⚠️ Login noto'g'ri formatda. Qayta kiriting:\n(Bekor qilish: /cancel)",
        );
        return;
      }

      ctx.session.staffLogin = {
        step: "awaiting_password",
        username,
        startedAt: Date.now(),
      };
      await ctx.reply(
        "🔑 Parolingizni kiriting:\n(Xavfsizlik uchun xabaringiz darhol o'chiriladi)",
      );
      return;
    }

    if (draft.step === "awaiting_password") {
      if (ADMIN_COMMANDS_RE.test(rawText.trim())) {
        delete ctx.session.staffLogin;
        return next();
      }

      // Immediately delete user's password message from Telegram chat
      await ctx.api.deleteMessage(ctx.chat.id, ctx.message.message_id).catch(() => {});

      const username = draft.username ?? "";
      delete ctx.session.staffLogin;

      const res = await botStaffLogin({
        username,
        password: rawText,
        telegramId: String(ctx.from.id),
      });

      if (!res.ok || !res.data) {
        await ctx.reply(res.error ?? "Login yoki parol noto'g'ri.", {
          reply_markup: mainMenu(),
        });
        return;
      }

      const u = res.data;
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;
      const lines = [
        "✅ <b>Muvaffaqiyatli kirdingiz!</b>",
        "",
        `👤 ${escapeHtml(fullName)}`,
        `🔑 @${escapeHtml(u.username)}`,
        `🛡 ${escapeHtml(roleLabel(u.role))} · ${escapeHtml(u.districtName ?? "Viloyat")}`,
      ];
      const dirLine = formatDirectionsLine(u);
      if (dirLine) lines.push(dirLine);
      lines.push(
        "",
        "🔔 Endi sizga biriktirilgan yangi murojaatlar va muhim xabarlar shu yerga keladi.",
        "Uzish uchun: /xodim_chiqish",
      );

      await ctx.reply(lines.join("\n"), {
        parse_mode: "HTML",
        reply_markup: postLoginKeyboard(),
      });
      return;
    }

    return next();
  });
};
