import type { Bot } from "grammy";
import type { BotContext } from "../../shared/context";
import { sendThreadEvent } from "../../shared/api";

export function registerCommentReplies(bot: Bot<BotContext>) {
  bot.on("message:text", async (ctx, next) => {
    const msg = ctx.message;
    if (!msg.from || msg.from.is_bot || msg.sender_chat) return next();
    const senderId = String(msg.from.id);
    const start = ctx.chat.type === "private" && msg.text.match(/^\/start reply_([A-Za-z0-9_-]{1,56})$/);
    if (start) {
      const response = await sendThreadEvent("open-thread", { senderId, commentId: start[1]! });
      if (!response.data?.matched)
        await ctx.reply("Havola ochilmadi. Faqat murojaat muallifi javob bera oladi.");
      return;
    }
    const original = msg.reply_to_message;
    if (original?.from?.id !== ctx.me.id) return next();
    const response = await sendThreadEvent("receive", {
      senderId,
      chatId: String(ctx.chat.id),
      replyTo: String(original.message_id),
      messageId: String(msg.message_id),
      text: msg.text,
    });
    if (!response.ok && ctx.chat.type === "private") {
      await ctx.reply("Javob saqlanmadi. Iltimos, qayta urinib ko‘ring.");
      return;
    }
    if (!response.data?.matched) return next();
    if (ctx.chat.type === "private")
      await ctx.reply("Javobingiz murojaatga qo‘shildi va mas’ulga yetkazildi.");
  });
}
