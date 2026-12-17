import type { AlertLocale } from "@/modules/alerts/alerts.types";
import type { RejectionReason } from "@/modules/spray-rules";

export type AlertCopy = {
  title: (date: string) => string;
  window: (from: string, to: string, hours: number) => string;
  noWindow: (reason: string) => string;
  unavailable: string;
  source: (time: string, zone: string) => string;
  zone: (zone: string) => string;
  omitted: (count: number) => string;
  noReason: string;
  reasons: Record<RejectionReason, string>;
};

export const ALERT_COPY: Record<AlertLocale, AlertCopy> = {
  uk: {
    title: (date) => `Вікно обприскування на ${date}`,
    window: (from, to, hours) => `${from}–${to} (${hours} год)`,
    noWindow: (reason) => `вікна немає: ${reason}`,
    unavailable: "прогноз недоступний, спробуйте пізніше",
    source: (time, zone) => `Джерело: Open-Meteo, прогноз отримано о ${time} (${zone})`,
    zone: (zone) => `час поля: ${zone}`,
    omitted: (count) => `Ще полів, що не вмістились у повідомлення: ${count}`,
    noReason: "погодні умови не підходять",
    reasons: {
      wind_too_low: "занадто слабкий вітер",
      wind_too_high: "занадто сильний вітер",
      gusts_too_high: "занадто сильні пориви",
      too_cold: "занадто холодно",
      too_hot: "занадто спекотно",
      precipitation_nearby: "опади поруч за часом",
      humidity_too_low: "занадто низька вологість",
      delta_t_out_of_range: "дельта T поза межами",
      inversion_risk: "ризик температурної інверсії",
      insufficient_data: "недостатньо даних прогнозу",
    },
  },
  en: {
    title: (date) => `Spray window for ${date}`,
    window: (from, to, hours) => `${from}–${to} (${hours} h)`,
    noWindow: (reason) => `no window: ${reason}`,
    unavailable: "forecast unavailable, try later",
    source: (time, zone) => `Source: Open-Meteo, forecast fetched at ${time} (${zone})`,
    zone: (zone) => `field time: ${zone}`,
    omitted: (count) => `More fields did not fit in this message: ${count}`,
    noReason: "weather does not suit spraying",
    reasons: {
      wind_too_low: "wind too low",
      wind_too_high: "wind too high",
      gusts_too_high: "gusts too high",
      too_cold: "too cold",
      too_hot: "too hot",
      precipitation_nearby: "rain nearby in time",
      humidity_too_low: "humidity too low",
      delta_t_out_of_range: "Delta T out of range",
      inversion_risk: "temperature inversion risk",
      insufficient_data: "not enough forecast data",
    },
  },
};
