/**
 * Suggest categories for a listing from words in its title, description and
 * details. A plain keyword list (no AI): if a listing says "tote", suggest
 * "bags". Category names are lowercase, matching how categories are stored.
 */
const KEYWORDS: Record<string, string[]> = {
  bags: ['bag', 'tote', 'purse', 'pouch', 'backpack', 'clutch', 'messenger', 'crossbody', 'wallet', 'duffel', 'satchel', 'handbag'],
  tops: ['t-shirt', 'tee', 'shirt', 'blouse', 'tank top', 'camisole', 'cami', 'sweater', 'pullover', 'crop top', 'tunic'],
  dresses: ['dress', 'gown', 'sundress', 'pinafore'],
  skirts: ['skirt'],
  pants: ['pants', 'trousers', 'shorts', 'leggings', 'jeans', 'joggers', 'overalls'],
  outerwear: ['jacket', 'coat', 'vest', 'cardigan', 'hoodie', 'blazer', 'parka', 'poncho'],
  baby: ['baby', 'infant', 'newborn', 'babywearing', 'sling', 'carrier', 'bib', 'onesie', 'romper'],
  kids: ['kids', 'kid', 'child', 'children', 'toddler', 'girls', 'boys'],
  accessories: ['hat', 'beanie', 'scarf', 'mittens', 'gloves', 'socks', 'headband', 'scrunchie', 'bucket hat', 'cowl', 'shawl', 'belt'],
  home: ['pillow', 'cushion', 'blanket', 'quilt', 'apron', 'placemat', 'tablecloth', 'curtain', 'potholder', 'coaster', 'table runner'],
  toys: ['toy', 'plush', 'stuffed', 'doll', 'amigurumi', 'stuffie'],
  lingerie: ['bra', 'underwear', 'lingerie', 'bralette', 'knickers'],
  swimwear: ['swimsuit', 'swimwear', 'bikini'],
  unisex: ['unisex'],
  womens: ['women', 'womens', "women's", 'ladies'],
  mens: ['men', 'mens', "men's", 'menswear'],
  'in the hoop': ['in the hoop', 'ith'],
  applique: ['applique', 'appliqué'],
  'freestanding lace': ['freestanding lace', 'fsl'],
  monogram: ['monogram', 'font', 'alphabet'],
  'beginner friendly': ['beginner', 'beginners', 'beginner-friendly', 'easy', 'first project'],
};

const CRAFT_CATEGORY: Record<string, string> = { sewing: 'sewing', knitting: 'knitting', crochet: 'crochet', embroidery: 'machine embroidery' };

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MATCHERS = Object.entries(KEYWORDS).map(([category, words]) => ({
  category,
  // Whole words, allowing a plural "s"/"es" (bag/bags, dress/dresses).
  re: new RegExp(`\\b(?:${words.map(escape).join('|')})(?:e?s)?\\b`, 'i'),
}));

export function suggestCategories(
  text: { title?: string; description?: string; details?: string; craft?: string | null },
  alreadyChosen: string[],
  limit = 6
): string[] {
  const haystack = [text.title, text.title, text.description, text.details].filter(Boolean).join(' \n ');
  const chosen = new Set(alreadyChosen.map(c => c.trim().toLowerCase()));
  const out: string[] = [];
  const craft = CRAFT_CATEGORY[text.craft ?? 'sewing'];
  if (craft && haystack.trim() && !chosen.has(craft)) out.push(craft);
  if (haystack.trim()) {
    for (const { category, re } of MATCHERS) {
      if (!chosen.has(category) && re.test(haystack)) out.push(category);
    }
  }
  return out.slice(0, limit);
}
