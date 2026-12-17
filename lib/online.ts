import { useEffect, useState } from "react";
import { Platform } from "react-native";

/** Whether the browser says it is online. Native builds always report true. */
export function useOnline() {
  const [online, setOnline] = useState(() => Platform.OS !== "web" || typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}
