import { describe, expect, it } from "vitest";
import { decodeItem, encodeItem, itemShareUrl, type SharedItem } from "./customItemShare";

const item: SharedItem = {
  name: "Filo del vacío",
  role: "Mid",
  tier: "S",
  type: "legendary",
  cost: 3200,
  color: "#F472B6",
};

describe("compartir objetos propios", () => {
  it("codifica y recupera el objeto", () => {
    const result = decodeItem(encodeItem(item));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.item).toEqual(item);
  });

  it("recorta nombres y conserva valores válidos", () => {
    const long = { ...item, name: "x".repeat(60) };
    const result = decodeItem(encodeItem(long));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.item.name).toHaveLength(40);
  });

  it("usa valores por defecto ante datos raros", () => {
    const token = encodeItem({ ...item, role: "Tanque", tier: "Z", type: "otro", cost: -5, color: "nope" });
    const result = decodeItem(token);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.item.role).toBe("Mid");
      expect(result.item.tier).toBe("A");
      expect(result.item.type).toBe("legendary");
      expect(result.item.cost).toBe(0);
      expect(result.item.color).toBe("#8B9CD6");
    }
  });

  it("rechaza enlaces que no son del hub", () => {
    expect(decodeItem("").ok).toBe(false);
    expect(decodeItem("abc.def").ok).toBe(false);
    expect(decodeItem("ci1.###").ok).toBe(false);
  });

  it("arma la URL de Meta objetos", () => {
    const url = itemShareUrl("https://hub.test", "/", item);
    expect(url.startsWith("https://hub.test/meta/items?item=ci1.")).toBe(true);
  });
});
