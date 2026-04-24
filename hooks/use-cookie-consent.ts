import { useCallback, useEffect, useState } from "react";

type CookieConsent = "accepted" | "declined" | null;

const STORAGE_KEY = "kincare_cookie_consent";

export default function useCookieConsent() {
  const [consent, setConsent] = useState<CookieConsent>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "accepted" || raw === "declined") {
      setConsent(raw);
    } else {
      setConsent(null);
    }
  }, []);

  const accept = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, "accepted");
    }
    setConsent("accepted");
  }, []);

  const decline = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, "declined");
    }
    setConsent("declined");
  }, []);

  return {
    consent,
    accept,
    decline,
    hasResponded: consent !== null,
  };
}
