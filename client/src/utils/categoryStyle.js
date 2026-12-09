import {
  Apple, Carrot, Milk, Egg, Wheat, Droplet, Beef, Fish, Coffee, CupSoda, Cookie, Candy, IceCreamCone, Snowflake,
  Croissant, Soup, Shirt, Footprints, Watch, Gem, Sparkles, Bath, SprayCan, Smartphone, Headphones, Laptop,
  Sofa, CookingPot, ToyBrick, Baby, Dumbbell, BookOpen, PawPrint, Pill, ShoppingBasket,
} from 'lucide-react'

// First match wins, so specific words come before general ones.
const ICONS = [
  [/ice ?cream/, IceCreamCone], [/frozen/, Snowflake], [/masala|spice|dry fruit/, Soup], [/fruit/, Apple], [/veg/, Carrot], [/dairy|milk/, Milk], [/\begg/, Egg],
  [/atta|rice|\bdals?\b|flour|grain/, Wheat], [/\boils?\b|ghee/, Droplet], [/meat|chicken|mutton/, Beef], [/fish|seafood/, Fish],
  [/\btea\b|coffee/, Coffee], [/drink|juice|beverage/, CupSoda], [/biscuit|cookie|snack|munch/, Cookie], [/sweet|choco|candy/, Candy],
  [/bakery|bread|breakfast/, Croissant], [/packaged|instant/, Soup],
  [/shoe|footwear/, Footprints], [/watch/, Watch], [/jewel/, Gem], [/apparel|fashion|cloth|shirt|\bmens?\b|women/, Shirt],
  [/beauty|makeup|skin|cosmetic/, Sparkles], [/bath|body|groom|personal/, Bath], [/clean|household|detergent|home care/, SprayCan],
  [/mobile|phone/, Smartphone], [/audio|headphone|electronic/, Headphones], [/computer|laptop/, Laptop],
  [/kitchen|cook/, CookingPot], [/home|furniture|decor/, Sofa], [/toy|game/, ToyBrick], [/baby|kid/, Baby],
  [/sport|fitness|gym/, Dumbbell], [/book|stationery/, BookOpen], [/\bpet/, PawPrint], [/health|pharma|medic/, Pill],
]

// One theme for every tile, driven by the global primary color.
const THEME = { tile: 'from-primary-soft to-primary-light', icon: 'text-primary' }

export const categoryStyle = (name = '') => ({
  Icon: ICONS.find(([re]) => re.test(name.toLowerCase()))?.[1] || ShoppingBasket,
  ...THEME,
})