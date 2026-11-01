export const SUPPORT_WHATSAPP_LINK = 'https://chat.whatsapp.com/FBcMKSuPmLU3bbMWyp19xp?mlu=3&s=sh&p=a';
export const TURNSTILE_SITE_KEY: string = (import.meta as any).env?.VITE_TURNSTILE_SITE_KEY || '';
export const DEMO_MODE: boolean = (import.meta as any).env?.VITE_DEMO_MODE === 'true';

export * from '../shared/plans';
