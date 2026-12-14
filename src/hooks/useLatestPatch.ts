import { useEffect, useState } from "react";
import { fetchLatestPatchVersion } from "@/lib/content";

/** Versión del último parche publicado, leída del contenido compartido. */
export function useLatestPatch(fallback = "7.1") {
  const [version, setVersion] = useState(fallback);

  useEffect(() => {
    let active = true;
    fetchLatestPatchVersion()
      .then((latest) => {
        if (active && latest && latest !== "0.0") setVersion(latest);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return version;
}
