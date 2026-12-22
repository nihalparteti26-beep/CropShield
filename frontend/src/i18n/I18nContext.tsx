import React, { createContext, useContext, useState } from "react";
import { Language } from "../types";
import { TRANSLATIONS } from "./translations";

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key: string) => key,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem("cropshield_lang");
    if (saved === "hi" || saved === "malwi" || saved === "en") return saved;
    return "en";
  });

  const setLang = (next: Language) => {
    setLangState(next);
    localStorage.setItem("cropshield_lang", next);
  };

  const t = (key: string): string => {
    return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
