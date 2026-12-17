import { plural } from "@/lib/format";

export const demoLength = (minutes: number) => (minutes % 60 ? `${minutes} minutes` : plural(minutes / 60, "hour"));
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
