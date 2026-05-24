export const SUPPORT_WHATSAPP_LINK = "https://chat.whatsapp.com/FBcMKSuPmLU3bbMWyp19xp?mlu=3&s=sh&p=a";

export enum AdPlan {
  DIAMANTE_PLUS = "VIP DIAMANTE PLUS",
  DIAMANTE = "VIP DIAMANTE",
  TURBO = "VIP TURBO",
  FREE = "PLANO FREE"
}

export const PLAN_PRIORITY = {
  [AdPlan.DIAMANTE_PLUS]: 1,
  [AdPlan.DIAMANTE]: 2,
  [AdPlan.TURBO]: 3,
  [AdPlan.FREE]: 4
};
