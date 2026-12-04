export const LINK_HELP = "Щоб з'єднати Telegram з вебом, згенеруйте код у меню акаунта на сайті і надішліть сюди: /link КОД";

export const LINK_REPLY: Record<"linked" | "same_user" | "invalid" | "not_mergeable", string> = {
  not_mergeable: "Цей Telegram уже пов'язано з іншим входом, тож об'єднання не виконано. Зверніться до підтримки.",
  linked: "Готово ✅ Telegram з'єднано з вашим акаунтом. Поля і розмови тепер спільні з вебом.",
  same_user: "Цей Telegram уже з'єднано з вашим акаунтом.",
  invalid: "Код недійсний або минув. Згенеруйте новий код на сайті і надішліть /link ще раз.",
};
