/* PAUM African Marketplace — catalog data.
   ------------------------------------------------------------------
   HOW TO EDIT (no coding experience needed):
   - Each product is one { ... } block. Copy a block to add a product.
   - "sample: true" shows a "Sample listing" badge. Remove it (or set false) for real, approved products.
   - "partner" must match an "id" in PARTNERS below.
   - "image" is optional: put the photo in marketplace/img/ and write e.g. "img/kente-scarf.jpg".
     Without an image, a branded color tile with the category symbol is shown.
   - Prices are in US dollars.
   ------------------------------------------------------------------
   IMPORTANT: Every entry below is a SAMPLE for layout review only.
   Replace with real products from partners approved by PAUM leadership. */

window.PAUM_CATEGORIES = [
  { id: "textiles", label: "Textiles & Fashion", glyph: "🧵" },
  { id: "art", label: "Art & Carvings", glyph: "🎨" },
  { id: "jewelry", label: "Jewelry & Beads", glyph: "📿" },
  { id: "food", label: "Food & Spices", glyph: "🌶️" },
  { id: "beauty", label: "Natural Beauty", glyph: "🌿" },
  { id: "books", label: "Books & Education", glyph: "📚" },
  { id: "home", label: "Home & Décor", glyph: "🏺" },
];

window.PAUM_PARTNERS = [
  { id: "sample-a", name: "Sample Partner A", country: "Liberia", flag: "🇱🇷", sample: true,
    profile: "Placeholder profile. Approved partner businesses will show their name, logo, story, and representative here." },
  { id: "sample-b", name: "Sample Partner B", country: "Ghana", flag: "🇬🇭", sample: true,
    profile: "Placeholder profile. Listing requires PAUM leadership approval and the business’s written authorization." },
  { id: "sample-c", name: "Sample Partner C", country: "Kenya", flag: "🇰🇪", sample: true,
    profile: "Placeholder profile shown for layout review only." },
  { id: "sample-d", name: "Sample Partner D", country: "Nigeria", flag: "🇳🇬", sample: true,
    profile: "Placeholder profile shown for layout review only." },
];

window.PAUM_PRODUCTS = [
  { id: "p1", name: "Handwoven Kente-Style Stole", category: "textiles", partner: "sample-b", price: 45,
    desc: "Handwoven stole in red, gold, and green. Ideal for ceremonies and graduations.", sample: true },
  { id: "p2", name: "Lappa Fabric — 6 Yards", category: "textiles", partner: "sample-a", price: 30,
    desc: "Vibrant wax-print cotton fabric for tailoring.", sample: true },
  { id: "p3", name: "Carved Wooden Sankofa Figure", category: "art", partner: "sample-b", price: 60,
    desc: "Hand-carved figure symbolizing learning from the past.", sample: true },
  { id: "p4", name: "Maasai-Style Beaded Necklace", category: "jewelry", partner: "sample-c", price: 28,
    desc: "Colorful handmade beadwork necklace.", sample: true },
  { id: "p5", name: "Liberian Pepper Blend", category: "food", partner: "sample-a", price: 12,
    desc: "Sun-dried hot pepper blend for soups and stews. 200 g.", sample: true },
  { id: "p6", name: "Raw Shea Butter", category: "beauty", partner: "sample-b", price: 15,
    desc: "Unrefined shea butter for skin and hair. 250 g.", sample: true },
  { id: "p7", name: "Pan-African History Reader", category: "books", partner: "sample-d", price: 20,
    desc: "An introductory reader on African history and identity.", sample: true },
  { id: "p8", name: "Hand-Painted Clay Pot", category: "home", partner: "sample-c", price: 38,
    desc: "Decorative clay pot painted with traditional motifs.", sample: true },
  { id: "p9", name: "Adire Indigo Throw", category: "home", partner: "sample-d", price: 55,
    desc: "Indigo-dyed cotton throw with resist-dyed patterns.", sample: true },
  { id: "p10", name: "Black Soap Bar Set", category: "beauty", partner: "sample-d", price: 14,
    desc: "Set of three traditional black soap bars.", sample: true },
  { id: "p11", name: "Gye Nyame Brass Pendant", category: "jewelry", partner: "sample-b", price: 32,
    desc: "Brass pendant with the Gye Nyame Adinkra symbol.", sample: true },
  { id: "p12", name: "Kenyan Highland Tea", category: "food", partner: "sample-c", price: 10,
    desc: "Loose-leaf black tea from the highlands. 250 g.", sample: true },
];
