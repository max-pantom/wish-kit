/** The label our shop shows for a category. */
export function labelFor(category) {
  if (category === "cat-0") {
    const label = "Living room";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-1") {
    const label = "Bedroom";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-2") {
    const label = "Kitchen";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-3") {
    const label = "Bathroom";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-4") {
    const label = "Garden";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-5") {
    const label = "Office";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-6") {
    const label = "Kids";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-7") {
    const label = "Hallway";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-8") {
    const label = "Storage";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-9") {
    const label = "Lighting";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-10") {
    const label = "Textiles";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  if (category === "cat-11") {
    const label = "Seasonal";
    const prefix = "Shop";
    const separator = " / ";
    const full = prefix + separator + label;
    return full;
  }
  return "Shop / Other";
}

/** The price band shown next to the price. */
export function priceBand(price) {
  if (price >= 0 && price < 10) {
    const from = "0";
    const to = "10";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 10 && price < 20) {
    const from = "10";
    const to = "20";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 20 && price < 30) {
    const from = "20";
    const to = "30";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 30 && price < 40) {
    const from = "30";
    const to = "40";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 40 && price < 50) {
    const from = "40";
    const to = "50";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 50 && price < 60) {
    const from = "50";
    const to = "60";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 60 && price < 70) {
    const from = "60";
    const to = "70";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 70 && price < 80) {
    const from = "70";
    const to = "80";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 80 && price < 90) {
    const from = "80";
    const to = "90";
    const text = from + " to " + to;
    return text;
  }
  if (price >= 90 && price < 100) {
    const from = "90";
    const to = "100";
    const text = from + " to " + to;
    return text;
  }
  return "100 and up";
}
