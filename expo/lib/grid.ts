import { useWindowDimensions } from "react-native";

import { READABLE_WIDTH } from "./layout";
import { space } from "./theme";

/** Two products side by side on a phone, more on a wide screen, inside the readable column. */
export function useProductGrid() {
  const { width } = useWindowDimensions();
  const column = Math.min(width, READABLE_WIDTH);
  const columns = column >= 560 ? 3 : 2;
  const gap = space.item;
  const tile = Math.floor((column - space.inset * 2 - gap * (columns - 1)) / columns);
  return { columns, gap, tile };
}
