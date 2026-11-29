// frontend/src/hooks/usePromotions.js
import { useEffect, useState } from "react";
import { api } from "../lib/api";

const EMPTY = { show: false, sponsored: [], rotating: [] };

// Banner content for the current viewer. show=false for members of a licensed company
// (see backend app/services/promotions.py); on any error the banner simply stays hidden.
export default function usePromotions() {
  const [data, setData] = useState(EMPTY);

  useEffect(() => {
    let alive = true;
    api
      .get("/promotions/banner")
      .then((d) => alive && setData(d || EMPTY))
      .catch(() => alive && setData(EMPTY));
    return () => {
      alive = false;
    };
  }, []);

  return data;
}
