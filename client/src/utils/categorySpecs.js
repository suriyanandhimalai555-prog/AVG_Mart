// src/utils/categorySpecs.js
// Suggested "Specifications" (typed details) for each category / sub category.
// The admin sees these as one-click chips on the Add Category form.

export const BASE_SPEC_SUGGESTIONS = ['Brand Name', 'Model Number', 'Material', 'Warranty', 'Country of Origin']

const CATEGORY_SPEC_MAP = {
  // 1. Masala & Dry Fruits
  'masala & dry fruits': ['Net Weight', 'Shelf Life', 'Ingredients', 'Storage Instructions', 'FSSAI / Quality Grade'],
  'whole spices': ['Net Weight', 'Spice Type', 'Aroma / Grade', 'Shelf Life', 'Storage Instructions'],
  'spice powders & masala mixes': ['Net Weight', 'Spice Blend / Recipe', 'Ingredients', 'Shelf Life', 'Storage Instructions'],
  'dry fruits & nuts': ['Net Weight', 'Nut / Fruit Variety', 'Grade / Size', 'Shelf Life', 'Storage Instructions'],
  'healthy seeds & trail mixes': ['Net Weight', 'Seed / Mix Variety', 'Ingredients', 'Shelf Life', 'Dietary Info'],
  'dates & gift boxes': ['Net Weight', 'Date Variety', 'Box / Pack Contents', 'Shelf Life', 'Occasion'],

  // 2. Groceries
  'groceries': ['Net Weight / Volume', 'Shelf Life', 'Ingredients', 'Storage Instructions', 'Dietary Type'],
  'rice, atta & flours': ['Net Weight', 'Grain / Flour Type', 'Processing Type', 'Shelf Life', 'Cooking / Storage Tip'],
  'dals & pulses': ['Net Weight', 'Pulse / Dal Type', 'Grade / Quality', 'Shelf Life', 'Storage Instructions'],
  'cooking oils & ghee': ['Volume / Pack Size', 'Oil / Ghee Type', 'Extraction Method', 'Shelf Life', 'Smoke Point / Usage'],
  'salt, sugar & jaggery': ['Net Weight', 'Type / Form', 'Purity / Grade', 'Shelf Life', 'Storage Instructions'],
  'snacks, biscuits & noodles': ['Net Weight', 'Flavor / Variant', 'Ingredients', 'Shelf Life', 'Dietary / Veg Info'],
  'tea, coffee & sauces': ['Net Weight / Volume', 'Flavor / Roast / Blend', 'Ingredients', 'Shelf Life', 'Brewing / Serving Note'],

  // 3. Men's Clothing
  "men's clothing": ['Fabric / Material', 'Fit Type', 'Pattern', 'Sleeve / Neck Style', 'Occasion', 'Care Instructions'],
  't-shirts & casual shirts': ['Fabric / Material', 'Fit Type', 'Pattern', 'Sleeve Length', 'Collar / Neck Style', 'Care Instructions'],
  'formal shirts & office wear': ['Fabric / Material', 'Fit Type', 'Pattern', 'Sleeve Length', 'Collar Style', 'Care Instructions'],
  'jeans & casual trousers': ['Fabric / Material', 'Fit Type', 'Rise / Waist Style', 'Stretchability', 'Wash / Care Instructions'],
  'formal trousers & chinos': ['Fabric / Material', 'Fit Type', 'Pleat / Rise Style', 'Occasion', 'Care Instructions'],
  'track pants, joggers & shorts': ['Fabric / Material', 'Fit Type', 'Length', 'Pockets / Waistband', 'Care Instructions'],
  'ethnic & traditional wear': ['Fabric / Material', 'Work / Embroidery', 'Set Contents', 'Occasion', 'Care Instructions'],
  'jackets, hoodies & sweaters': ['Fabric / Material', 'Closure / Hood Type', 'Warmth / Lining', 'Occasion', 'Care Instructions'],

  // 4. Women's Clothing
  "women's clothing": ['Fabric / Material', 'Work / Pattern', 'Fit / Silhouette', 'Occasion', 'Care Instructions'],
  'sarees & blouse pieces': ['Fabric / Material', 'Saree Length & Blouse Piece', 'Work / Weave / Print', 'Occasion', 'Care Instructions'],
  'kurtis, kurtas & salwar suits': ['Fabric / Material', 'Kurta / Suit Style', 'Sleeve / Neck Style', 'Work / Print', 'Care Instructions'],
  'lehengas & festive wear': ['Fabric / Material', 'Work / Embroidery', 'Set Contents (Lehenga/Choli/Dupatta)', 'Occasion', 'Care Instructions'],
  'tops, t-shirts & shirts': ['Fabric / Material', 'Fit Type', 'Sleeve / Neck Style', 'Pattern', 'Care Instructions'],
  'dresses & jumpsuits': ['Fabric / Material', 'Length (Mini/Midi/Maxi)', 'Sleeve / Neck Style', 'Occasion', 'Care Instructions'],
  'jeans, trousers & palazzos': ['Fabric / Material', 'Fit / Flare Type', 'Rise / Waist Style', 'Care Instructions'],
  'leggings, skirts & dupattas': ['Fabric / Material', 'Length / Style', 'Pattern / Work', 'Care Instructions'],
  'jackets, sweaters & shawls': ['Fabric / Material', 'Style / Weave', 'Occasion', 'Care Instructions'],
  'maternity wear': ['Fabric / Material', 'Fit / Bump Support', 'Feeding Access', 'Care Instructions'],

  // 5. Kids Clothing
  'kids': ['Age Group', 'Fabric / Material', 'Gender', 'Pattern / Print', 'Care Instructions'],
  "boys' t-shirts, shirts & jeans": ['Age Group', 'Fabric / Material', 'Fit / Style', 'Pattern', 'Care Instructions'],
  "boys' shorts & track pants": ['Age Group', 'Fabric / Material', 'Length', 'Care Instructions'],
  "boys' ethnic & party wear": ['Age Group', 'Fabric / Material', 'Set Contents', 'Occasion', 'Care Instructions'],
  "girls' frocks, dresses & tops": ['Age Group', 'Fabric / Material', 'Length / Style', 'Pattern', 'Care Instructions'],
  "girls' jeans, leggings & skirts": ['Age Group', 'Fabric / Material', 'Fit / Style', 'Care Instructions'],
  "girls' ethnic & party wear": ['Age Group', 'Fabric / Material', 'Set Contents', 'Occasion', 'Care Instructions'],
  'baby & toddler clothes': ['Age / Month Range', 'Fabric / Material', 'Closure Type', 'Care Instructions'],
  "kids' nightwear & innerwear": ['Age Group', 'Fabric / Material', 'Pack Count', 'Care Instructions'],
  "kids' sweaters & jackets": ['Age Group', 'Fabric / Material', 'Warmth Level', 'Care Instructions'],

  // 6. Skin Care
  'skin care': ['Skin Type', 'Key Ingredients', 'Volume / Net Weight', 'Concern Addressed', 'Shelf Life', 'Usage Time'],
  'face wash & cleansers': ['Skin Type', 'Key Ingredients', 'Volume / Net Weight', 'Form (Gel/Foam/Cream)', 'Shelf Life'],
  'face creams & moisturizers': ['Skin Type', 'Key Ingredients', 'Volume / Net Weight', 'Texture / Finish', 'Shelf Life'],
  'face serums & oils': ['Skin Type', 'Active Ingredients', 'Volume', 'Target Concern', 'Shelf Life'],
  'sunscreens': ['SPF / PA Rating', 'Skin Type', 'Volume', 'Finish (Matte/Dewy)', 'Water Resistance'],
  'face masks, scrubs & toners': ['Skin Type', 'Key Ingredients', 'Volume / Net Weight', 'Application Frequency', 'Shelf Life'],
  'lip balms & under-eye care': ['Key Ingredients', 'Net Weight / Volume', 'Flavor / Tint', 'Target Concern', 'Shelf Life'],

  // 7. Makeup & Beauty
  'makeup & beauty': ['Finish', 'Coverage / Pigmentation', 'Skin Tone / Shade', 'Net Weight / Volume', 'Waterproof / Long-Wear'],
  'face makeup': ['Finish (Matte/Dewy/Natural)', 'Coverage Level', 'Skin Type', 'Net Weight / Volume', 'SPF'],
  'lip makeup': ['Finish (Matte/Gloss/Satin)', 'Transfer-Proof / Long-Lasting', 'Net Weight', 'Shade Family'],
  'eye makeup': ['Finish / Formula', 'Smudge / Water Resistant', 'Net Weight / Volume', 'Applicator Type'],
  'nail polish & nail removers': ['Finish / Formula', 'Volume', 'Quick-Dry / Acetone-Free', 'Shade / Variant'],
  'makeup brushes, sponges & mirrors': ['Bristle / Sponge Material', 'Pack Count / Piece Count', 'Use Area', 'Care Instructions'],

  // 8. Fragrances & Grooming
  'fragrances & grooming': ['Fragrance / Scent Notes', 'Volume / Pack Count', 'Gender / Target User', 'Longevity / Strength', 'Skin / Hair Type'],
  'perfumes & body sprays': ['Fragrance Notes', 'Concentration (EDP/EDT/Mist/Attar)', 'Volume', 'Gender / Target User', 'Longevity'],
  'shaving & beard care': ['Skin / Beard Type', 'Key Ingredients', 'Volume / Pack Count', 'Scent / Formula'],
  'hair styling & hair care': ['Hair Type', 'Hold Level / Finish', 'Key Ingredients', 'Volume / Net Weight', 'Wash-Out Type'],

  // 9. Bath & Body
  'bath & body': ['Skin / Hair Type', 'Key Ingredients', 'Volume / Net Weight', 'Fragrance', 'Shelf Life'],
  'soaps & body wash': ['Skin Type', 'Key Ingredients', 'Volume / Weight', 'Fragrance', 'Shelf Life'],
  'shampoo & conditioner': ['Hair Type', 'Hair Concern', 'Volume', 'Key Ingredients', 'Sulfates / Paraben Info'],
  'body lotions & body butter': ['Skin Type', 'Key Ingredients', 'Volume / Net Weight', 'Absorption / Texture'],
  'hand wash & hand sanitizers': ['Volume', 'Fragrance / Formula', 'Pack Count', 'Usage Type'],
  'talcum powder & foot care': ['Net Weight / Volume', 'Fragrance / Ingredients', 'Target Concern'],
  'sanitary pads & intimate hygiene': ['Pack Count', 'Size / Flow Level', 'Top Sheet / Material', 'Wings / Scent'],

  // 10. Electronics
  'electronics': ['Brand Name', 'Model Number', 'Power / Rating', 'Connectivity', 'Warranty', 'In the Box'],
  'mobile accessories': ['Compatible Models', 'Connector / Port Type', 'Output / Wattage', 'Cable Length / Capacity', 'Warranty'],
  'earphones, headphones & speakers': ['Connectivity (Wired/Bluetooth/TWS)', 'Battery Life', 'Driver Size / Output', 'Noise Cancellation / Mic', 'Warranty'],
  'smartwatches & fitness bands': ['Display Type & Size', 'Battery Life', 'Water Resistance Rating', 'Sensors & Features', 'Compatible OS', 'Warranty'],
  'computer & laptop accessories': ['Compatibility', 'Connectivity (Wired/Wireless)', 'Key Features / DPI', 'Cable Length', 'Warranty'],
  'small home & personal appliances': ['Power Consumption (Wattage)', 'Voltage', 'Cord / Runtime', 'Safety Features', 'Warranty'],

  // 11. Sports Store
  'sports store': ['Sport / Activity', 'Material', 'Weight / Dimensions', 'Skill Level', 'In the Box'],
  'gym & fitness equipment': ['Equipment Type', 'Weight / Resistance Level', 'Material', 'Dimensions', 'Max Load / Usage'],
  'cricket gear': ['Player Type / Age Group', 'Material (Willow/Leather/PU)', 'Weight / Size', 'Handedness', 'In the Box'],
  'badminton, tennis & table tennis': ['Sport Type', 'Weight / Grip Size / Tension', 'Material', 'Pack Count', 'In the Box'],
  'football, basketball & outdoor games': ['Sport / Ball Size', 'Outer Material', 'Bladder / Construction', 'Surface Type'],
  'sports shoes & activewear': ['Activity / Sport', 'Upper / Fabric Material', 'Sole / Closure Type', 'Gender', 'Care Instructions'],

  // 12. Spiritual Store
  'spiritual store': ['Material', 'Dimensions / Weight', 'Deity / Purpose', 'Pack Count', 'Care Instructions'],
  'puja items & accessories': ['Material (Brass/Copper/Steel/Clay)', 'Dimensions / Weight', 'Usage / Ritual', 'Pack Count'],
  'incense & fragrances': ['Fragrance / Aroma', 'Burn Time', 'Pack Count / Weight', 'Form (Stick/Cone/Camphor/Cup)'],
  'kumkum, haldi, chandan & vibhuti': ['Net Weight', 'Form / Purity', 'Usage', 'Packaging Type'],
  'rudraksha, prayer beads (malas) & sacred threads': ['Bead Count / Size', 'Material / Mukhi', 'Length / Wearing Style', 'Certification / Authenticity Note'],
  'spiritual books, wall frames & vastu items': ['Language / Subject', 'Material & Frame Type', 'Dimensions', 'Placement / Vastu Note'],

  // 13. Sexual Wellness
  'sexual wellness': ['Pack Count', 'Material / Ingredients', 'Texture / Formula', 'Flavor / Variant', 'Discreet Packaging'],
  'condoms': ['Pack Count', 'Material (Latex/Non-Latex)', 'Texture / Ribs / Dots', 'Thickness / Fit', 'Flavor / Lubricant'],
  'lubricants & massage oils': ['Base (Water/Silicone/Oil)', 'Volume', 'Flavor / Fragrance', 'Condom Compatibility'],
  'intimate wipes & hygiene sprays': ['Pack Count / Volume', 'pH Balance', 'Key Ingredients', 'Fragrance-Free / Mild'],
  'sexual wellness devices & accessories': ['Material (Body-Safe Silicone/ABS)', 'Power / Charging Type', 'Water Resistance', 'Modes / Noise Level', 'Warranty'],
  'stamina & wellness supplements': ['Pack Count / Dosage Form', 'Key Ingredients', 'Serving Size', 'Shelf Life', 'Usage Directions'],

  // 14. Baby Care
  'baby care': ['Age / Month Range', 'Material / Ingredients', 'Pack Count / Volume', 'Safety / Dermatologist Tested', 'Shelf Life'],
  'diapers & baby wipes': ['Baby Weight / Size', 'Pack Count', 'Absorption / Wetness Indicator', 'Material / Fragrance'],
  'rash creams & baby powder': ['Net Weight / Volume', 'Key Ingredients', 'Age Group', 'Shelf Life'],
  'baby soap, shampoo & body lotion': ['Volume / Weight', 'Key Ingredients', 'Tear-Free / Mild Formula', 'Age Group'],
  'baby massage oil': ['Volume', 'Key Ingredients (Coconut/Olive/Almond)', 'Age Group', 'Shelf Life'],
  'feeding bottles, sippers & breast pumps': ['Capacity (ml)', 'Material (BPA-Free PP/Glass/Silicone)', 'Nipple Flow / Age Group', 'Power / Manual Type'],
  'baby food & infant formula': ['Stage / Age Group', 'Net Weight', 'Main Ingredients', 'Preparation & Storage', 'Shelf Life'],
  'baby towels, bibs & blankets': ['Age Group', 'Fabric / Material', 'Dimensions', 'Pack Count', 'Care Instructions'],
  'rattles, teethers & baby toys': ['Recommended Age', 'Material (BPA-Free)', 'Educational / Sensory Feature', 'Care Instructions'],

  // 15. Stationery
  'stationery': ['Pack Count', 'Material', 'Size / Dimensions', 'Color / Ink Type', 'Usage'],
  'pens, pencils & markers': ['Tip Size / Nib', 'Ink / Lead Color', 'Pack Count', 'Grip / Body Type'],
  'notebooks, diaries & registers': ['Page Count', 'Ruling (Ruled/Unruled/Grid/Blank)', 'Size (A4/A5/Long)', 'Binding & Cover Type'],
  'erasers, sharpeners, rulers & geometry boxes': ['Pack Count', 'Material', 'Measurement / Tool Set', 'Design / Theme'],
  'files, folders & sticky notes': ['Size / Sheet Count', 'Material', 'Pack Count', 'Fastener / Adhesive Type'],
  'staplers, scissors, glue & tape': ['Size / Capacity', 'Material', 'Pack Count', 'Usage Type'],
  'drawing & craft supplies': ['Pack / Shade Count', 'Material / Medium', 'Age Group', 'Non-Toxic Info'],
  'printing & a4 paper': ['Paper Size (A4/A3/Legal)', 'GSM (Thickness)', 'Ream / Sheet Count', 'Brightness / Finish'],

  // 16. Bag & Luggages
  'bag & luggages': ['Material', 'Capacity / Dimensions', 'Compartments / Pockets', 'Closure Type', 'Water Resistance', 'Warranty'],
  'school & college backpacks': ['Capacity (Litres)', 'Material', 'Laptop Sleeve Size', 'Compartments', 'Water Resistance', 'Warranty'],
  'laptop bags & office bags': ['Max Laptop Size (Inches)', 'Material', 'Carry Style (Backpack/Messenger/Sleeve)', 'Compartments', 'Warranty'],
  'travel trolley bags & suitcases': ['Size (Cabin/Medium/Large) & Litres', 'Shell / Material (Hard/Soft)', 'Wheel Type (Spinner/4-Wheel)', 'Lock Type (TSA/Number)', 'Warranty'],
  'duffel bags & gym bags': ['Capacity (Litres)', 'Material', 'Shoe / Wet Pocket', 'Strap Type', 'Warranty'],
  'handbags, tote bags & sling bags': ['Material', 'Dimensions', 'Compartments / Closure', 'Strap Type', 'Occasion'],
  'wallets, purses & card holders': ['Material', 'Card Slots & Compartments', 'RFID Protection', 'Closure / Orientation'],
  'travel pouches & luggage locks': ['Pack Count / Dimensions', 'Material', 'Lock / Zipper Type', 'Use Case'],

  // 17. Jewellery
  'jewellery': ['Metal / Base Material', 'Plating / Finish', 'Stone / Gem Type', 'Occasion', 'Care Instructions'],
  'gold, silver & diamond jewellery': ['Purity / Hallmark (22K/18K/925 Sterling)', 'Gross / Net Weight', 'Gemstone / Diamond Details', 'Certification'],
  'necklaces, chains & pendants': ['Metal / Base Material', 'Chain Length', 'Plating / Finish', 'Clasp Type', 'Occasion'],
  'earrings & jhumkas': ['Metal / Base Material', 'Style (Stud/Drop/Jhumka/Hoops)', 'Plating / Finish', 'Weight', 'Occasion'],
  'bangles, bracelets & kadas': ['Metal / Base Material', 'Size / Diameter', 'Plating / Finish', 'Pack Count'],
  'rings & toe rings': ['Metal / Base Material', 'Ring Size / Adjustable', 'Plating / Finish', 'Stone / Design'],
  'mangalsutras & anklets (payals)': ['Metal / Base Material', 'Length', 'Plating / Finish', 'Bead / Pendant Style'],
  'bridal & traditional jewellery sets': ['Metal / Base Material', 'Set Pieces Included', 'Work (Temple/Kundan/Polki/Oxidized)', 'Occasion'],
  'jewellery boxes & organizers': ['Outer & Lining Material', 'Dimensions', 'Compartments / Mirror', 'Lock Type'],

  // 18. Protein & Nutrition
  'protein & nutrition': ['Net Weight / Serving Count', 'Flavor', 'Serving Size', 'Key Ingredients / Macros', 'Dietary Preference', 'Shelf Life'],
  'whey protein & plant protein': ['Net Weight', 'Protein Source (Whey Isolate/Concentrate/Plant)', 'Protein per Serving (g)', 'Servings per Container', 'Flavor'],
  'mass gainers & weight loss shakes': ['Net Weight', 'Calories / Macros per Serving', 'Serving Count', 'Flavor', 'Usage Timing'],
  'pre-workout, creatine & bcaa': ['Net Weight / Servings', 'Active Ingredient & Dose', 'Flavor', 'Usage Timing'],
  'multivitamins & daily supplements': ['Pack Count / Capsules or Tablets', 'Key Vitamins / Minerals', 'Serving Size', 'Dietary / Veg Info', 'Shelf Life'],
  'protein bars, peanut butter & healthy oats': ['Net Weight / Pack Count', 'Flavor / Variant', 'Protein / Fiber Highlight', 'Shelf Life'],
  'energy drinks & electrolyte powders': ['Net Weight / Volume / Sachets', 'Flavor', 'Key Electrolytes / Ingredients', 'Serving Count'],

  // 19. Automotive Store
  'automotive store': ['Vehicle Compatibility (Car/Bike/Universal)', 'Material', 'Dimensions / Specification', 'Installation Type', 'Warranty'],
  'car & bike cleaning': ['Volume / Pack Count', 'Surface Compatibility', 'Formula / Key Features', 'Usage Instructions'],
  'engine oil, coolants & lubricants': ['Volume', 'Viscosity Grade (e.g. 5W-30 / 10W-40)', 'Oil Type (Synthetic/Mineral)', 'Engine Type (Petrol/Diesel/Bike)'],
  'car interior accessories': ['Vehicle Compatibility', 'Material', 'Piece Count', 'Color / Trim Fit', 'Installation Type'],
  'car & bike tech': ['Power Input / Output', 'Connectivity / Mount Type', 'Compatibility', 'Key Features', 'Warranty'],
  'helmets, riding gloves & bike covers': ['Size / Head Circumference', 'Safety Standard / Material', 'Visor / Padding / Waterproofing', 'Fit Type'],
  'lights, bulbs, wipers & basic tool kits': ['Vehicle / Socket / Wiper Size', 'Wattage / Lumens / Piece Count', 'Material', 'Warranty'],

  // 20. Health & Wellness
  'health & wellness': ['Pack Count / Volume', 'Usage / Application Area', 'Key Ingredients / Features', 'Shelf Life', 'Safety / Directions'],
  'first aid & medical supplies': ['Pack Count / Size', 'Sterile / Medicated Info', 'Usage Area', 'Shelf Life'],
  'health monitors & devices': ['Measurement / Display Type', 'Power Source / Battery', 'Memory / Accuracy', 'Warranty', 'In the Box'],
  'pain relief & ortho supports': ['Target Body Part', 'Size (S/M/L/XL/Universal)', 'Material / Compression Level', 'Side (Left/Right/Universal)'],
  'ayurvedic & herbal remedies': ['Pack Count / Volume', 'Key Herbal Ingredients', 'Form (Syrup/Tablet/Churna/Oil)', 'Dosage / Usage', 'Shelf Life'],
  'eye care, ear care & masks': ['Pack Count / Volume', 'Usage / Filtration Level', 'Key Ingredients / Material', 'Safety / Directions'],

  // 21. Men's Footwear
  "men's footwear": ['Outer Material', 'Sole Material', 'Closure Type', 'Occasion', 'Toe Shape', 'Care Instructions'],
  'casual shoes': ['Outer Material', 'Sole Material', 'Closure Type (Lace-up/Slip-on)', 'Style (Sneaker/Canvas/Slip-on)', 'Care Instructions'],
  'formal shoes': ['Outer Material (Leather/PU)', 'Sole Material', 'Style (Oxford/Derby/Loafer/Lace-up)', 'Toe Shape', 'Care Instructions'],
  'sports & running shoes': ['Activity (Running/Gym/Walking)', 'Upper Material', 'Sole / Cushioning Tech', 'Closure Type', 'Care Instructions'],
  'sandals & floaters': ['Upper Material', 'Sole Material', 'Closure Type (Velcro/Buckle)', 'Occasion', 'Care Instructions'],
  'flip-flops & home slippers': ['Material', 'Sole Type', 'Strap Type', 'Indoor / Outdoor Use', 'Care Instructions'],
  'ethnic footwear': ['Style (Mojari/Jutti/Kolhapuri)', 'Outer Material', 'Work / Embroidery', 'Sole Material', 'Occasion'],
  'boots': ['Boot Type (Chelsea/Ankle/Hiking)', 'Outer Material', 'Sole Material', 'Water Resistance', 'Care Instructions'],
  'shoe care & accessories': ['Product Type (Polish/Brush/Insole/Lace/Socks)', 'Pack Count', 'Size / Length', 'Material', 'Shelf Life / Usage'],

  // 22. Women's Footwear
  "women's footwear": ['Outer Material', 'Sole Material', 'Heel Type & Height', 'Closure Type', 'Occasion', 'Care Instructions'],
  'flats & ballerinas': ['Style (Ballerina/Belly/Flat Sandal/Slip-on)', 'Outer Material', 'Sole Material', 'Occasion', 'Care Instructions'],
  'heels': ['Heel Type (Block/Stiletto/Kitten/Platform)', 'Heel Height (inches)', 'Outer Material', 'Closure Type', 'Occasion'],
  'wedges': ['Wedge Height (inches)', 'Outer Material', 'Sole Material', 'Closure Type', 'Occasion'],
  'casual shoes & sneakers': ['Style (Sneaker/Canvas/Slip-on)', 'Outer Material', 'Sole Material', 'Closure Type', 'Care Instructions'],
  'sports & walking shoes': ['Activity (Running/Gym/Walking)', 'Upper Material', 'Sole / Cushioning Tech', 'Closure Type', 'Care Instructions'],
  'foot care & shoe accessories': ['Product Type (Heel Cushion/Insole/Socks/Shoe Bag)', 'Pack Count', 'Size / Material', 'Usage'],

  // 23. Kids' Footwear
  "kids' footwear": ['Age Group', 'Outer & Sole Material', 'Closure Type', 'Gender', 'Occasion', 'Care Instructions'],
  "boys' casual shoes & sneakers": ['Age Group', 'Outer Material', 'Sole Material', 'Closure Type (Velcro/Lace-up)', 'Care Instructions'],
  "boys' sandals & floaters": ['Age Group', 'Upper Material', 'Sole Material', 'Closure Type', 'Care Instructions'],
  "boys' sports & school shoes": ['Age Group', 'Upper Material', 'Sole Material', 'Colour Rule (School Black/White)', 'Closure Type'],
  "girls' casual shoes & sneakers": ['Age Group', 'Outer Material', 'Sole Material', 'Closure Type', 'Care Instructions'],
  "girls' sandals, flats & bellies": ['Age Group', 'Style (Sandal/Flat/Belly)', 'Upper Material', 'Closure Type', 'Care Instructions'],
  "girls' party & ethnic footwear": ['Age Group', 'Style / Embellishment', 'Outer Material', 'Occasion', 'Care Instructions'],
  "girls' school shoes": ['Age Group', 'Upper Material', 'Sole Material', 'Colour Rule (School Black/White)', 'Closure Type'],
  "kids' flip-flops & crocs / clogs": ['Age Group', 'Material (EVA/Rubber)', 'Style (Flip-Flop/Clog)', 'Sole Type', 'Care Instructions'],
  'baby & toddler shoes': ['Age / Month Range', 'Sole Type (Soft-sole)', 'Upper Material', 'Closure Type', 'Care Instructions'],
  "kids' socks & shoe accessories": ['Age Group', 'Pack Count', 'Material', 'Product Type (Socks/Laces/Insoles)'],
}

// Names that exist under more than one main category. Looked up as "main > sub" first.
const SCOPED_SPEC_MAP = {
  "men's clothing > innerwear & nightwear": ['Fabric / Material', 'Pack Count', 'Fit / Waistband Type', 'Product Type (Brief/Boxer/Vest/Pyjama)', 'Care Instructions'],
  "women's clothing > innerwear & nightwear": ['Fabric / Material', 'Support / Padding / Fit', 'Pack Count', 'Product Type (Bra/Panty/Camisole/Nightie)', 'Care Instructions'],
  "women's footwear > ethnic footwear": ['Style (Jutti/Mojari/Kolhapuri/Embroidered Sandal)', 'Outer Material', 'Work / Embroidery', 'Occasion'],
  "men's footwear > ethnic footwear": ['Style (Mojari/Jutti/Kolhapuri)', 'Outer Material', 'Work / Embroidery', 'Sole Material', 'Occasion'],
  "women's footwear > casual shoes & sneakers": ['Style (Sneaker/Canvas/Slip-on)', 'Outer Material', 'Sole Material', 'Closure Type', 'Care Instructions'],
  "women's footwear > flip-flops & home slippers": ['Material', 'Sole Type', 'Strap Type', 'Indoor / Outdoor Use', 'Care Instructions'],
  "women's footwear > boots": ['Boot Type (Ankle/Knee-high)', 'Heel Height (inches)', 'Outer Material', 'Sole Material', 'Care Instructions'],
}

const normalizeKey = (s = '') =>
  String(s).trim().toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ')

// "Whole Spices (cardamom, cloves)" -> "whole spices"
const stripNote = (k) => k.replace(/\s*\([^)]*\)\s*$/, '').trim()

const lookup = (map, key) => map[key] || map[stripNote(key)] || null

export const getSuggestedSpecs = (categoryName = '', parentCategoryName = '') => {
  const combined = [...BASE_SPEC_SUGGESTIONS]
  const addSpecs = (list) => {
    if (!Array.isArray(list)) return
    for (const item of list) {
      if (!combined.some((x) => x.toLowerCase() === item.toLowerCase())) combined.push(item)
    }
  }

  const subKey = normalizeKey(categoryName)
  const mainKey = normalizeKey(parentCategoryName)

  // main category specs first, then the more specific sub category specs
  if (mainKey) addSpecs(lookup(CATEGORY_SPEC_MAP, mainKey))
  if (subKey) {
    const scoped = mainKey ? lookup(SCOPED_SPEC_MAP, `${mainKey} > ${subKey}`) : null
    addSpecs(scoped || lookup(CATEGORY_SPEC_MAP, subKey))
  }

  // Fuzzy fallback for custom names
  const text = `${mainKey} ${subKey}`
  if (/shoe|footwear|sandal|slipper|boot|heel|sneaker|loafer|flip-flop|clog|crocs/.test(text)) {
    addSpecs(['Outer Material', 'Sole Material', 'Closure Type', 'Heel / Sole Type', 'Occasion', 'Care Instructions'])
  }
  if (/mobile|phone|laptop|tv|camera|charger|cable|electronic|appliance|speaker|headphone|watch/.test(text)) {
    addSpecs(['Model Number', 'Connectivity', 'Power / Battery', 'Compatibility', 'Warranty', 'In the Box'])
  }
  if (/shirt|pant|jeans|saree|kurti|dress|cloth|wear|jacket|hoodie|t-shirt|frock|ethnic/.test(text)) {
    addSpecs(['Fabric / Material', 'Fit Type', 'Pattern / Work', 'Occasion', 'Care Instructions'])
  }
  if (/masala|spice|rice|dal|oil|ghee|food|snack|tea|coffee|grocery|flour|atta/.test(text)) {
    addSpecs(['Net Weight / Volume', 'Ingredients', 'Shelf Life', 'Storage Instructions', 'Dietary Info'])
  }
  if (/cream|serum|face|skin|makeup|lipstick|perfume|shampoo|soap|lotion|hair|beauty/.test(text)) {
    addSpecs(['Key Ingredients', 'Skin / Hair Type', 'Volume / Net Weight', 'Finish / Shade', 'Shelf Life'])
  }
  if (/protein|vitamin|supplement|fitness|gym|health|medicine|ayurvedic|first aid/.test(text)) {
    addSpecs(['Serving Size / Pack Count', 'Key Ingredients', 'Usage Directions', 'Shelf Life', 'Warranty'])
  }

  return combined
}
