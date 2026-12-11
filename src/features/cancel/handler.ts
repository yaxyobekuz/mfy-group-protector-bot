import type { Composer } from "grammy";
import { mainMenu } from "../../shared/keyboards";
import { BUTTONS, TEXTS } from "../../shared/texts";
import type { BotContext } from "../../shared/context";

export const registerCancel = (bot: Composer<BotContext>): void => {
  const cancelFlow = async (ctx: BotContext): Promise<void> => {
    delete ctx.session.appeal;
    delete ctx.session.profile;
    delete ctx.session.admin;
    delete ctx.session.staffLogin;

    await ctx.reply(TEXTS.CANCELLED, { reply_markup: mainMenu() });
  };

  bot.command("cancel", cancelFlow);
  bot.hears(BUTTONS.CANCEL, cancelFlow);
};
