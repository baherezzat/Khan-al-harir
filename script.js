"use strict";

/*
  KHAN AL HARIR — OFFICIAL QR MENU
  --------------------------------
  Current categories, dishes, images, and EGP prices load from the restaurant's
  public QR menu. The legacy list below is retained only as a photography reference.
*/
const PAGE_SIZE = 12;
const MENU_REFRESH_INTERVAL_MS = 2 * 60 * 1000;
const MENU_REFRESH_MIN_GAP_MS = 30 * 1000;
const MENU_CACHE_KEY = "khan-official-menu-v1";
const QUICK_MENU_URL = "data/menu-quick-view.json";
const MENU_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MENU_REQUEST_RETRIES = 2;
// The Cloudflare Worker serves the site and the menu/image APIs from the same origin.
const menuServiceOrigin = "";
const menuBundleUrl = `${menuServiceOrigin}/api/menu`;

let menuCategories = [
  { id: "offers", label: "Offers", ar: "العروض" },
  { id: "shawarma-sandwiches", label: "Shawarma sandwiches", ar: "ساندوتش شاورما" },
  { id: "shawarma-meals", label: "Shawarma meals", ar: "وجبات شاورما" },
  { id: "western-meals", label: "Western meals", ar: "وجبات الغربي" },
  { id: "western-sandwiches", label: "Western sandwiches", ar: "ساندوتش غربي" },
  { id: "burgers", label: "Burgers", ar: "برجر" },
  { id: "broasted", label: "Broasted chicken", ar: "دجاج بروستد" },
  { id: "shawaya", label: "Shawaya chicken", ar: "دجاج شواية" },
  { id: "charcoal-chicken", label: "Charcoal-grilled chicken", ar: "فراخ مشوية على الفحم" },
  { id: "casseroles", label: "Casseroles", ar: "طواجن" },
  { id: "meat-grills", label: "Meat grills", ar: "مشويات اللحوم" },
  { id: "grilled-sandwiches", label: "Grilled sandwiches", ar: "ساندوتش مشاوي" },
  { id: "grilled-meals", label: "Grilled meals", ar: "وجبات مشاوي" },
  { id: "trays", label: "Trays", ar: "صواني" },
  { id: "addons", label: "Add-ons", ar: "إضافات" },
  { id: "pies", label: "Pies", ar: "فطائر" },
  { id: "appetizers", label: "Appetizers", ar: "المقبلات" },
  { id: "soups", label: "Soups", ar: "الشوربات" },
  { id: "desserts", label: "Desserts", ar: "الحلويات" },
  { id: "drinks", label: "Cold drinks", ar: "المشروبات الباردة" }
];

const legacyMenuItems = [
  // Offers
  { id: "offer-arabi", name: "Arabi Offer", arabic: "عرض عربي", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-arabi.webp" },
  { id: "offer-maria", name: "Maria Offer", arabic: "عرض ماريا", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-maria.webp" },
  { id: "offer-fatta", name: "Fatta Offer", arabic: "عرض فتة", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-fatta.webp" },
  { id: "offer-burgers", name: "Burger Offer", arabic: "عرض برجر", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-burgers.webp" },
  { id: "offer-family", name: "Family Offer", arabic: "عرض عائلي", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-family.webp" },
  { id: "offer-khan-box", name: "Khan Box Offer", arabic: "عرض خان بوكس", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-khan-box.webp" },
  { id: "offer-broast-leg", name: "Broasted Leg Offer", arabic: "عرض بروستد أوراك", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-broast-leg.webp" },
  { id: "offer-broast-breast", name: "Broasted Breast Offer", arabic: "عرض بروستد صدور", category: "offers", description: "A published restaurant offer.", price: null, image: "assets/menu/offer-broast-breast.webp" },

  // Shawarma
  { id: "shawarma-arabi", name: "Shawarma Arabi", arabic: "شاورما عربي", category: "shawarma", description: "Shawarma Arabi from the published restaurant menu.", price: null, image: "assets/menu/shawarma-arabi.webp" },
  { id: "shawarma-saj", name: "Shawarma Saj", arabic: "شاورما صاج", category: "shawarma", description: "Shawarma saj from the published restaurant menu.", price: null, image: "assets/menu/shawarma-saj.webp" },
  { id: "shawarma-kaiser", name: "Shawarma Kaiser", arabic: "شاورما كايزر", category: "shawarma", description: "Shawarma kaiser from the published restaurant menu.", price: null, image: "assets/menu/shawarma-kaiser.webp" },
  { id: "shawarma-french", name: "Shawarma French", arabic: "شاورما فرنساوي", category: "shawarma", description: "French-style shawarma from the published menu.", price: null, image: "assets/menu/shawarma-french.webp" },
  { id: "shawarma-falafel", name: "Shawarma Falafel", arabic: "شاورما فلافل", category: "shawarma", description: "Shawarma falafel from the published restaurant menu.", price: null, image: "assets/menu/shawarma-falafel.webp" },
  { id: "shawarma-fatta", name: "Shawarma Fatta", arabic: "فتة شاورما", category: "shawarma", description: "Shawarma fatta from the published restaurant menu.", price: null, image: "assets/menu/shawarma-fatta.webp" },
  { id: "shawarma-extra", name: "Shawarma Extra", arabic: "شاورما اكسترا", category: "shawarma", description: "Shawarma Extra from the published restaurant menu.", price: null, image: "assets/menu/shawarma-extra.webp" },
  { id: "shawarma-extra-meal", name: "Shawarma Extra Meal", arabic: "وجبة شاورما اكسترا", category: "shawarma", description: "A shawarma meal from the published restaurant menu.", price: null, image: "assets/menu/shawarma-extra-meal.webp" },
  { id: "shawarma-extra-fatta", name: "Shawarma Extra Fatta", arabic: "فتة شاورما اكسترا", category: "shawarma", description: "Shawarma Extra fatta from the published menu.", price: null, image: "assets/menu/shawarma-extra-fatta.webp" },
  { id: "shawarma-extra-food", name: "Shawarma Extra Food", arabic: "شاورما اكسترا فود", category: "shawarma", description: "Shawarma Extra Food from the published menu.", price: null, image: "assets/menu/shawarma-extra-food.webp" },
  { id: "shawarma-double", name: "Double Shawarma", arabic: "شاورما دبل", category: "shawarma", description: "Double shawarma from the published restaurant menu.", price: null, image: "assets/menu/shawarma-double.webp" },
  { id: "quarter-kilo-shawarma", name: "Quarter Kilo Shawarma", arabic: "ربع كيلو شاورما", category: "shawarma", description: "Quarter-kilo shawarma as named on the published menu.", price: null, image: "assets/menu/quarter-kilo.webp" },
  { id: "half-kilo-shawarma", name: "Half Kilo Shawarma", arabic: "نصف كيلو شاورما", category: "shawarma", description: "Half-kilo shawarma as named on the published menu.", price: null, image: "assets/menu/half-kilo.webp" },
  { id: "kilo-shawarma", name: "Kilo Shawarma", arabic: "كيلو شاورما", category: "shawarma", description: "Kilo shawarma as named on the published menu.", price: null, image: "assets/menu/kilo-shawarma.webp" },
  { id: "shawarma-cake", name: "Shawarma Cake", arabic: "تورتة شاورما", category: "shawarma", description: "Shawarma cake from the published restaurant menu.", price: null, image: "assets/menu/shawarma-cake.webp" },
  { id: "maria", name: "Maria", arabic: "ماريا", category: "shawarma", description: "Maria from the published shawarma selection.", price: null, image: "assets/menu/maria.webp" },
  { id: "maria-cheese", name: "Maria Cheese", arabic: "ماريا بالجبنة", category: "shawarma", description: "Maria with cheese from the published menu.", price: null, image: "assets/menu/maria-cheese.webp" },
  { id: "maria-charcoal", name: "Maria Charcoal", arabic: "ماريا على الفحم", category: "shawarma", description: "Maria Charcoal from the published restaurant menu.", price: null, image: "assets/menu/maria-charcoal.webp" },

  // Appetizers
  { id: "hummus", name: "Hummus", arabic: "حمص", category: "appetizers", description: "Hummus from the published appetizer selection.", price: null, image: "assets/menu/hummus.webp" },
  { id: "hummus-beiruti", name: "Hummus Beiruti", arabic: "حمص بيروتي", category: "appetizers", description: "Hummus Beiruti from the published appetizer menu.", price: null, image: "assets/menu/hummus-beiruti.webp" },
  { id: "hummus-meat", name: "Hummus with Meat", arabic: "حمص باللحمة", category: "appetizers", description: "Hummus with meat, as listed on the published menu.", price: null, image: "assets/menu/hummus-meat.webp" },
  { id: "hummus-chicken", name: "Hummus with Chicken", arabic: "حمص بالفراخ", category: "appetizers", description: "Hummus with chicken, as listed on the published menu.", price: null, image: "assets/menu/hummus-chicken.webp" },
  { id: "hummus-beef-shawarma", name: "Hummus with Beef Shawarma", arabic: "حمص بشاورما اللحمة", category: "appetizers", description: "Hummus with beef shawarma from the published menu.", price: null, image: "assets/menu/hummus-beef-shawarma.webp" },
  { id: "mutabbal", name: "Mutabbal", arabic: "متبل", category: "appetizers", description: "Mutabbal from the published appetizer selection.", price: null, image: "assets/menu/mutabbal.webp" },
  { id: "baba-ganoush", name: "Baba Ganoush", arabic: "بابا غنوج", category: "appetizers", description: "Baba ganoush from the published appetizer menu.", price: null, image: "assets/menu/baba-ganoush.webp" },
  { id: "muhammara", name: "Muhammara", arabic: "محمرة", category: "appetizers", description: "Muhammara from the published appetizer selection.", price: null, image: "assets/menu/muhammara.webp" },
  { id: "fried-kibbeh", name: "Fried Kibbeh", arabic: "كبة مقلية", category: "appetizers", description: "Fried kibbeh from the published appetizer menu.", price: null, image: "assets/menu/fried-kibbeh.webp" },
  { id: "raw-kibbeh", name: "Raw Kibbeh", arabic: "كبة نية", category: "appetizers", description: "Raw kibbeh from the published appetizer menu.", price: null, image: "assets/menu/raw-kibbeh.webp" },

  // Sides and bread
  { id: "fries", name: "Fries", arabic: "بطاطس", category: "sides", description: "Fries from the published side-dish selection.", price: null, image: "assets/menu/fries.webp" },
  { id: "cheddar-fries", name: "Cheddar Fries", arabic: "بطاطس بالشيدر", category: "sides", description: "Cheddar fries from the published side-dish menu.", price: null, image: "assets/menu/cheddar-fries.webp" },
  { id: "rice", name: "Rice", arabic: "أرز", category: "sides", description: "Rice from the published side-dish selection.", price: null, image: "assets/menu/rice.webp" },
  { id: "rice-nuts", name: "Rice with Nuts", arabic: "أرز بالمكسرات", category: "sides", description: "Rice with nuts, as listed on the published menu.", price: null, image: "assets/menu/rice-nuts.webp" },
  { id: "coleslaw", name: "Coleslaw", arabic: "كول سلو", category: "sides", description: "Coleslaw from the published side-dish selection.", price: null, image: "assets/menu/coleslaw.webp" },
  { id: "garlic-sauce", name: "Garlic Sauce", arabic: "ثوم", category: "sides", description: "Garlic sauce from the published side-dish menu.", price: null, image: "assets/menu/garlic-sauce.webp" },
  { id: "spicy-garlic", name: "Spicy Garlic Sauce", arabic: "ثوم حار", category: "sides", description: "Spicy garlic sauce from the published menu.", price: null, image: "assets/menu/spicy-garlic.webp" },
  { id: "mayonnaise", name: "Mayonnaise", arabic: "مايونيز", category: "sides", description: "Mayonnaise from the published side-dish menu.", price: null, image: "assets/menu/mayonnaise.webp" },
  { id: "tahina", name: "Tahina", arabic: "طحينة", category: "sides", description: "Tahina from the published side-dish selection.", price: null, image: "assets/menu/tahina.webp" },
  { id: "pickles", name: "Pickles", arabic: "مخلل", category: "sides", description: "Pickles from the published side-dish selection.", price: null, image: "assets/menu/pickles.webp" },
  { id: "daqous", name: "Daqous", arabic: "دقوس", category: "sides", description: "Daqous from the published side-dish selection.", price: null, image: "assets/menu/daqous.webp" },
  { id: "yogurt-cucumber", name: "Yogurt with Cucumber", arabic: "زبادي بالخيار", category: "sides", description: "Yogurt with cucumber from the published menu.", price: null, image: "assets/menu/yogurt-cucumber.webp" },
  { id: "bread-bag", name: "Bread Bag", arabic: "كيس خبز", category: "sides", description: "A bread bag as named on the published menu.", price: null, image: "assets/menu/bread-bag.webp" },
  { id: "saj-bread", name: "Saj Bread", arabic: "خبز صاج", category: "sides", description: "Saj bread from the published bread selection.", price: null, image: "assets/menu/saj-bread.webp" },
  { id: "oven-bread", name: "Oven Bread", arabic: "خبز فرن", category: "sides", description: "Oven bread from the published bread selection.", price: null, image: "assets/menu/oven-bread.webp" },
  { id: "toasted-bread", name: "Toasted Bread", arabic: "خبز محمص", category: "sides", description: "Toasted bread from the published bread selection.", price: null, image: "assets/menu/toasted-bread.webp" },
  { id: "grilled-muhammara-bread", name: "Grilled Muhammara Bread", arabic: "خبز محمرة مشوي", category: "sides", description: "Grilled muhammara bread from the published menu.", price: null, image: "assets/menu/grilled-muhammara-bread.webp" },
  { id: "cheese-borak", name: "Cheese Borak", arabic: "بوراك جبنة", category: "sides", description: "Cheese borak from the published restaurant menu.", price: null, image: "assets/menu/cheese-borak.webp" },
  { id: "meat-borak", name: "Meat Borak", arabic: "بوراك لحمة", category: "sides", description: "Meat borak from the published restaurant menu.", price: null, image: "assets/menu/meat-borak.webp" },
  { id: "vine-leaves", name: "Vine Leaves", arabic: "ورق عنب", category: "sides", description: "Vine leaves from the published restaurant menu.", price: null, image: "assets/menu/vine-leaves.webp" },

  // Soups
  { id: "lentil-soup", name: "Lentil Soup", arabic: "شوربة عدس", category: "soups", description: "Lentil soup from the published soup selection.", price: null, image: "assets/menu/lentil-soup.webp" },
  { id: "orzo-soup", name: "Orzo Soup", arabic: "شوربة لسان عصفور", category: "soups", description: "Orzo soup from the published soup selection.", price: null, image: "assets/menu/orzo-soup.webp" },
  { id: "plain-cream-soup", name: "Plain Cream Soup", arabic: "شوربة كريمة سادة", category: "soups", description: "Plain cream soup from the published soup selection.", price: null, image: "assets/cream-soup-illustrative.webp", illustrative: true },
  { id: "chicken-cream-soup", name: "Chicken Cream Soup", arabic: "شوربة كريمة بالفراخ", category: "soups", description: "Chicken cream soup from the published soup selection.", price: null, image: "assets/cream-soup-illustrative.webp", illustrative: true },
  { id: "chicken-mushroom-cream-soup", name: "Chicken and Mushroom Cream Soup", arabic: "شوربة كريمة بالفراخ والمشروم", category: "soups", description: "Chicken and mushroom cream soup from the published menu.", price: null, image: "assets/cream-soup-illustrative.webp", illustrative: true },
  { id: "mushroom-cream-soup", name: "Mushroom Cream Soup", arabic: "شوربة كريمة بالمشروم", category: "soups", description: "Mushroom cream soup from the published soup selection.", price: null, image: "assets/cream-soup-illustrative.webp", illustrative: true },

  // Salads
  { id: "fattoush", name: "Fattoush", arabic: "فتوش", category: "salads", description: "Fattoush from the published salad selection.", price: null, image: "assets/menu/fattoush.webp" },
  { id: "tabbouleh", name: "Tabbouleh", arabic: "تبولة", category: "salads", description: "Tabbouleh from the published salad selection.", price: null, image: "assets/menu/tabbouleh.webp" },
  { id: "green-salad", name: "Green Salad", arabic: "سلطة خضراء", category: "salads", description: "Green salad from the published salad selection.", price: null, image: "assets/menu/green-salad.webp" },
  { id: "arugula-salad", name: "Arugula Salad", arabic: "سلطة جرجير", category: "salads", description: "Arugula salad from the published salad selection.", price: null, image: "assets/menu/arugula-salad.webp" },
  { id: "caesar-salad", name: "Caesar Salad", arabic: "سلطة سيزر", category: "salads", description: "Caesar salad from the published salad selection.", price: null, image: "assets/menu/caesar-salad.webp" },
  { id: "grilled-salad", name: "Grilled Salad", arabic: "سلطة مشوية", category: "salads", description: "Grilled salad from the published salad selection.", price: null, image: "assets/menu/grilled-salad.webp" },

  // Grills and family trays
  { id: "meat-kofta", name: "Meat Kofta", arabic: "كفتة لحم", category: "grills", description: "Meat kofta from the published grill selection.", price: null, image: "assets/menu/meat-kofta.webp" },
  { id: "chicken-kofta", name: "Chicken Kofta", arabic: "كفتة فراخ", category: "grills", description: "Chicken kofta from the published grill selection.", price: null, image: "assets/menu/chicken-kofta.webp" },
  { id: "kebab", name: "Kebab", arabic: "كباب", category: "grills", description: "Kebab from the published grill selection.", price: null, image: "assets/menu/kebab.webp" },
  { id: "grilled-kibbeh", name: "Grilled Kibbeh", arabic: "كبة مشوية", category: "grills", description: "Grilled kibbeh from the published grill menu.", price: null, image: "assets/menu/grilled-kibbeh.webp" },
  { id: "kibbeh-skewer", name: "Kibbeh Skewer", arabic: "سيخ كبة", category: "grills", description: "Kibbeh skewer from the published grill selection.", price: null, image: "assets/menu/kibbeh-skewer.webp" },
  { id: "eggplant-kofta", name: "Eggplant Kofta", arabic: "كفتة بالباذنجان", category: "grills", description: "Eggplant kofta from the published grill menu.", price: null, image: "assets/menu/eggplant-kofta.webp" },
  { id: "izmirli-kofta", name: "Izmirli Kofta", arabic: "كفتة ازميرلي", category: "grills", description: "Izmirli kofta from the published grill menu.", price: null, image: "assets/menu/izmirli-kofta.webp" },
  { id: "khashkhash-kofta", name: "Khashkhash Kofta", arabic: "كفتة خشخاش", category: "grills", description: "Khashkhash kofta from the published grill menu.", price: null, image: "assets/menu/khashkhash-kofta.webp" },
  { id: "grilled-lamb-chops", name: "Grilled Lamb Chops", arabic: "ريش ضاني مشوية", category: "grills", description: "Grilled lamb chops from the published grill menu.", price: null, image: "assets/menu/grilled-lamb-chops.webp" },
  { id: "grilled-lamb-slices", name: "Grilled Lamb Slices", arabic: "شرحات غنم مشوية", category: "grills", description: "Grilled lamb slices from the published grill menu.", price: null, image: "assets/menu/grilled-lamb-slices.webp" },
  { id: "grilled-makhasi", name: "Grilled Makhasi", arabic: "مخاصي مشوية", category: "grills", description: "Grilled makhasi from the published grill menu.", price: null, image: "assets/menu/grilled-makhasi.webp" },
  { id: "grilled-kawali", name: "Grilled Kawali", arabic: "كوالي مشوية", category: "grills", description: "Grilled kawali from the published grill menu.", price: null, image: "assets/menu/grilled-kawali.webp" },
  { id: "sujuk", name: "Sujuk", arabic: "سجق", category: "grills", description: "Sujuk from the published grill selection.", price: null, image: "assets/menu/sujuk.webp" },
  { id: "liver", name: "Liver", arabic: "كبدة", category: "grills", description: "Liver from the published grill selection.", price: null, image: "assets/menu/liver.webp" },
  { id: "heart", name: "Heart", arabic: "قلب", category: "grills", description: "Heart from the published grill selection.", price: null, image: "assets/menu/heart.webp" },
  { id: "mixed-grill", name: "Mixed Grill", arabic: "مشاوي مشكلة", category: "grills", description: "Mixed grill from the published grill selection.", price: null, image: "assets/menu/mixed-grill.webp" },
  { id: "kofta-meal", name: "Kofta Meal", arabic: "وجبة كفتة", category: "grills", description: "A kofta meal from the published restaurant menu.", price: null, image: "assets/menu/kofta-meal.webp" },
  { id: "kebab-meal", name: "Kebab Meal", arabic: "وجبة كباب", category: "grills", description: "A kebab meal from the published restaurant menu.", price: null, image: "assets/menu/kebab-meal.webp" },
  { id: "kebab-meal-2", name: "Kebab Meal 2", arabic: "وجبة كباب 2", category: "grills", description: "A published kebab meal selection.", price: null, image: "assets/menu/kebab-meal-2.webp" },
  { id: "shish-kofta-meal", name: "Shish and Kofta Meal", arabic: "وجبة شيش وكفتة", category: "grills", description: "A shish and kofta meal from the published menu.", price: null, image: "assets/menu/shish-kofta-meal.webp" },
  { id: "mixed-grill-meal-3", name: "Mixed Grill Meal 3", arabic: "وجبة مشاوي مشكلة 3", category: "grills", description: "A published mixed-grill meal.", price: null, image: "assets/menu/mixed-grill-meal-3.webp" },
  { id: "mixed-grill-meal-4", name: "Mixed Grill Meal 4", arabic: "وجبة مشاوي مشكلة 4", category: "grills", description: "A published mixed-grill meal.", price: null, image: "assets/menu/mixed-grill-meal-4.webp" },
  { id: "friends-tray", name: "Friends Tray", arabic: "صينية الأصدقاء", category: "grills", description: "Friends Tray from the published family-tray selection.", price: null, image: "assets/menu/friends-tray.webp" },
  { id: "khan-tray", name: "Khan Tray", arabic: "صينية خان", category: "grills", description: "Khan Tray from the published family-tray selection.", price: null, image: "assets/menu/khan-tray.webp" },
  { id: "mansaf-leg", name: "Mansaf Leg", arabic: "منسف فخذة", category: "grills", description: "Mansaf leg from the published family-tray selection.", price: null, image: "assets/menu/mansaf-leg.webp" },
  { id: "mansaf-shoulder", name: "Mansaf Shoulder", arabic: "منسف كتف", category: "grills", description: "Mansaf shoulder from the published family-tray menu.", price: null, image: "assets/menu/mansaf-shoulder.webp" },
  { id: "izmirli-meal", name: "Izmirli Meal", arabic: "وجبة ازميرلي", category: "grills", description: "An Izmirli meal from the published restaurant menu.", price: null, image: "assets/menu/izmirli-meal.webp" },

  // Grilled and Western sandwiches and burgers
  { id: "kofta-sandwich", name: "Kofta Sandwich", arabic: "ساندوتش كفتة", category: "sandwiches", description: "A kofta sandwich from the published menu.", price: null, image: "assets/menu/kofta-sandwich.webp" },
  { id: "chicken-kofta-sandwich", name: "Chicken Kofta Sandwich", arabic: "ساندوتش كفتة فراخ", category: "sandwiches", description: "A chicken kofta sandwich from the published menu.", price: null, image: "assets/menu/chicken-kofta-sandwich.webp" },
  { id: "kebab-sandwich", name: "Kebab Sandwich", arabic: "ساندوتش كباب", category: "sandwiches", description: "A kebab sandwich from the published menu.", price: null, image: "assets/menu/kebab-sandwich.webp" },
  { id: "shish-sandwich", name: "Shish Sandwich", arabic: "ساندوتش شيش", category: "sandwiches", description: "A shish sandwich from the published menu.", price: null, image: "assets/menu/shish-sandwich.webp" },
  { id: "shish-extra-sandwich", name: "Shish Extra Sandwich", arabic: "ساندوتش شيش اكسترا", category: "sandwiches", description: "A Shish Extra sandwich from the published menu.", price: null, image: "assets/menu/shish-extra-sandwich.webp" },
  { id: "izmirli-sandwich", name: "Izmirli Sandwich", arabic: "ساندوتش ازميرلي", category: "sandwiches", description: "An Izmirli sandwich from the published menu.", price: null, image: "assets/menu/izmirli-sandwich.webp" },
  { id: "maajouqa-meal", name: "Maajouqa Meal", arabic: "وجبة معجوقة", category: "sandwiches", description: "A Maajouqa meal from the published restaurant menu.", price: null, image: "assets/menu/maajouqa-meal.webp" },
  { id: "sujuk-sandwich", name: "Sujuk Sandwich", arabic: "ساندوتش سجق", category: "sandwiches", description: "A sujuk sandwich from the published menu.", price: null, image: "assets/menu/sujuk-sandwich.webp" },
  { id: "liver-sandwich", name: "Liver Sandwich", arabic: "ساندوتش كبدة", category: "sandwiches", description: "A liver sandwich from the published menu.", price: null, image: "assets/menu/liver-sandwich.webp" },
  { id: "heart-sandwich", name: "Heart Sandwich", arabic: "ساندوتش قلب", category: "sandwiches", description: "A heart sandwich from the published menu.", price: null, image: "assets/menu/heart-sandwich.webp" },
  { id: "makhasi-sandwich", name: "Makhasi Sandwich", arabic: "ساندوتش مخاصي", category: "sandwiches", description: "A makhasi sandwich from the published menu.", price: null, image: "assets/menu/makhasi-sandwich.webp" },
  { id: "crispy", name: "Crispy", arabic: "كرسبي", category: "sandwiches", description: "Crispy from the published sandwich selection.", price: null, image: "assets/menu/crispy.webp" },
  { id: "crispy-spicy", name: "Crispy Spicy", arabic: "كرسبي سبايسي", category: "sandwiches", description: "Crispy Spicy from the published sandwich selection.", price: null, image: "assets/menu/crispy-spicy.webp" },
  { id: "zinger-burger", name: "Zinger Burger", arabic: "زنجر برجر", category: "sandwiches", description: "Zinger burger from the published sandwich menu.", price: null, image: "assets/menu/zinger-burger.webp" },
  { id: "mexicano", name: "Mexicano", arabic: "مكسيكانو", category: "sandwiches", description: "Mexicano from the published sandwich selection.", price: null, image: "assets/menu/mexicano.webp" },
  { id: "fransisco", name: "Fransisco", arabic: "فرانسيسكو", category: "sandwiches", description: "Fransisco from the published sandwich selection.", price: null, image: "assets/menu/fransisco.webp" },
  { id: "fajita", name: "Fajita", arabic: "فاهيتا", category: "sandwiches", description: "Fajita from the published sandwich selection.", price: null, image: "assets/menu/fajita.webp" },
  { id: "toshka-charcoal", name: "Toshka Charcoal", arabic: "توشكا على الفحم", category: "sandwiches", description: "Toshka Charcoal from the published sandwich menu.", price: null, image: "assets/menu/toshka-charcoal.webp" },
  { id: "chicken-supreme", name: "Chicken Supreme", arabic: "تشيكن سوبريم", category: "sandwiches", description: "Chicken Supreme from the published sandwich menu.", price: null, image: "assets/menu/chicken-supreme.webp" },
  { id: "chicken-scallop", name: "Chicken Scallop", arabic: "تشيكن سكالوب", category: "sandwiches", description: "Chicken Scallop from the published sandwich menu.", price: null, image: "assets/menu/chicken-scallop.webp" },

  // Chicken and broasted
  { id: "shish-tawook", name: "Shish Tawook", arabic: "شيش طاووق", category: "chicken", description: "Shish tawook from the published chicken selection.", price: null, image: "assets/menu/shish-tawook.webp" },
  { id: "charcoal-chicken", name: "Charcoal Chicken", arabic: "فرخة على الفحم", category: "chicken", description: "Charcoal chicken from the published chicken menu.", price: null, image: "assets/menu/charcoal-chicken.webp" },
  { id: "charcoal-chicken-plate", name: "Charcoal Chicken Plate", arabic: "طبق فرخة على الفحم", category: "chicken", description: "A charcoal chicken plate from the published menu.", price: null, image: "assets/menu/charcoal-chicken-plate.webp" },
  { id: "charcoal-chicken-bread", name: "Charcoal Chicken with Bread", arabic: "فرخة على الفحم بالخبز", category: "chicken", description: "Charcoal chicken with bread from the published menu.", price: null, image: "assets/menu/charcoal-chicken-bread.webp" },
  { id: "half-roast-chicken", name: "Half Roast Chicken", arabic: "نصف فرخة شواية", category: "chicken", description: "Half roast chicken as named on the published menu.", price: null, image: "assets/menu/half-roast-chicken.webp" },
  { id: "whole-roast-chicken", name: "Whole Roast Chicken", arabic: "فرخة شواية كاملة", category: "chicken", description: "Whole roast chicken as named on the published menu.", price: null, image: "assets/menu/whole-roast-chicken.webp" },
  { id: "grilled-chicken", name: "Grilled Chicken", arabic: "فراخ مشوية", category: "chicken", description: "Grilled chicken from the published chicken menu.", price: null, image: "assets/menu/grilled-chicken.webp" },
  { id: "chicken-mansaf", name: "Chicken Mansaf", arabic: "منسف فراخ", category: "chicken", description: "Chicken mansaf from the published restaurant menu.", price: null, image: "assets/menu/chicken-mansaf.webp" },
  { id: "broasted-chicken", name: "Broasted Chicken", arabic: "فرخة بروستد", category: "chicken", description: "Broasted chicken from the published chicken menu.", price: null, image: "assets/menu/broasted-chicken.webp" },
  { id: "half-broasted", name: "Half Broasted Chicken", arabic: "نصف فرخة بروستد", category: "chicken", description: "Half broasted chicken as named on the published menu.", price: null, image: "assets/menu/half-broasted.webp" },
  { id: "rizo-plain", name: "Plain Crispy Chicken Rizo", arabic: "ريزو كرسبي فراخ سادة", category: "chicken", description: "Plain crispy chicken rizo from the published menu.", price: null, image: "assets/menu/rizo-plain.webp" },
  { id: "rizo-bbq", name: "BBQ Crispy Chicken Rizo", arabic: "ريزو كرسبي فراخ باربكيو", category: "chicken", description: "BBQ crispy chicken rizo from the published menu.", price: null, image: "assets/menu/rizo-bbq.webp" },
  { id: "rizo-cheddar", name: "Cheddar Crispy Chicken Rizo", arabic: "ريزو كرسبي فراخ شيدر", category: "chicken", description: "Cheddar crispy chicken rizo from the published menu.", price: null, image: "assets/menu/rizo-cheddar.webp" },
  { id: "rizo-ranch", name: "Ranch Crispy Chicken Rizo", arabic: "ريزو كرسبي فراخ رانش", category: "chicken", description: "Ranch crispy chicken rizo from the published menu.", price: null, image: "assets/menu/rizo-ranch.webp" },
  { id: "kaiser-box", name: "Kaiser Box", arabic: "كايزر بوكس", category: "chicken", description: "Kaiser Box from the published chicken selection.", price: null, image: "assets/menu/kaiser-box.webp" },

  // Desserts
  { id: "kunafa-cheese", name: "Kunafa with Cheese", arabic: "كنافة بالجبنة", category: "desserts", description: "Kunafa with cheese from the published dessert list.", price: null, image: "assets/kunafa-illustrative.webp", illustrative: true },
  { id: "kunafa-cream", name: "Kunafa with Cream", arabic: "كنافة بالكريمة", category: "desserts", description: "Kunafa with cream from the published dessert list.", price: null, image: "assets/kunafa-illustrative.webp", illustrative: true },
  { id: "nutella-cream-kunafa", name: "Nutella Cream Kunafa", arabic: "كنافة نوتيلا بالكريمة", category: "desserts", description: "Nutella cream kunafa from the published dessert list.", price: null, image: "assets/kunafa-illustrative.webp", illustrative: true },
  { id: "pistachio-cream-kunafa", name: "Cream Kunafa with Pistachio", arabic: "كنافة بالكريمة والفستق", category: "desserts", description: "Cream kunafa with pistachio from the published dessert list.", price: null, image: "assets/kunafa-illustrative.webp", illustrative: true },

  // Cold drinks
  { id: "bottled-water", name: "Dasani Egypt", arabic: "مياه داساني مصر", category: "drinks", description: "Dasani drinking water from Egypt, served chilled.", descriptionAr: "مياه داساني للشرب من مصر، تُقدّم باردة.", price: null, image: "assets/dasani-egypt-official-3840.webp", official: true },
  { id: "ayran", name: "Ayran", arabic: "عيران", category: "drinks", description: "Refreshing Ayran yogurt drink, served chilled.", descriptionAr: "مشروب عيران منعش بالزبادي، يُقدّم باردًا.", price: null, image: "assets/ayran-official-3840.webp", official: true },
  { id: "v7-cola", name: "V7 Cola", arabic: "ڤي 7 كولا", category: "drinks", description: "V7 Cola from the published cold-drinks list.", price: null, image: "assets/v7-card-official-cola-3840.webp", official: true },
  { id: "v-cola-diet", name: "V Cola Diet", arabic: "ڤي كولا دايت", category: "drinks", description: "V Cola Diet from the published cold-drinks list.", price: null, image: "assets/v7-card-official-diet-cola-3840.webp", official: true },
  { id: "v-cola-blueberry", name: "V Cola Blueberry", arabic: "ڤي كولا توت أزرق", category: "drinks", description: "Blueberry V Cola from the published cold-drinks list.", price: null, image: "assets/v7-card-official-blueberry-3840.webp", official: true },
  { id: "v-cola-pink-lemonade", name: "V Cola Pink Lemonade", arabic: "ڤي كولا بينك ليمون", category: "drinks", description: "Pink lemonade V Cola from the published drinks list.", price: null, image: "assets/v7-card-official-pink-lemonade-3840.webp", official: true },
  { id: "v-cola-lemon", name: "V Cola Lemon", arabic: "ڤي كولا ليمون", category: "drinks", description: "Lemon V Cola from the published cold-drinks list.", price: null, image: "assets/v7-card-official-lemon-3840.webp", official: true },
  { id: "v-cola-pomegranate", name: "V Cola Pomegranate", arabic: "ڤي كولا رمان", category: "drinks", description: "Pomegranate V Cola from the published drinks list.", price: null, image: "assets/v7-card-official-pomegranate-3840.webp", official: true }
];

const menuSource = window.KHAN_MENU_SOURCE || {};
menuCategories = [];
let menuItems = [];

let categoryLabels = Object.fromEntries(menuCategories.map(category => [category.id, category.label]));
let categoryLabelsAr = Object.fromEntries(menuCategories.map(category => [category.id, category.ar]));
let officialBranchInfo = null;

const staticTextAr = new Map(Object.entries({
  "Skip to main content": "انتقل إلى المحتوى الرئيسي",
  "Menu": "المنيو",
  "About": "عن المطعم",
  "Latest videos": "أحدث الفيديوهات",
  "Contact": "تواصل معنا",
  "View the menu": "شاهد المنيو",
  "Explore the dishes": "اكتشف أطباقنا",
  "Our table in New Cairo": "سفرتنا في القاهرة الجديدة",
  "A feast for the eyes": "وليمة تسرّ العين",
  "Find the Banafseg branch": "اعثر على فرع البنفسج",
  "Syrian & Middle Eastern cuisine": "مطبخ سوري وشرق أوسطي",
  "New Cairo": "القاهرة الجديدة",
  "Authentic Halaby": "نكهات أصيلة",
  "flavors,": "بطابع حلبي،",
  "made with love.": "محضّرة بحب.",
  "From shawarma and charcoal grills to mezze and kunafa—there is always room for one more at the table.": "من الشاورما والمشاوي على الفحم إلى المقبلات والكنافة—دائمًا هناك مكان لشخص آخر على السفرة.",
  "Illustrative photography": "صور توضيحية",
  "The house favorite": "المفضلة في المطعم",
  "Shawarma": "شاورما",
  "Explore 18 dishes ↗": "اكتشف 18 طبقًا ↗",
  "From the coals": "من على الفحم",
  "Charcoal & grills": "الفحم والمشاوي",
  "Explore the grill ↗": "اكتشف المشاوي ↗",
  "Made for sharing": "معدّة للمشاركة",
  "Mezze": "مقبلات",
  "Start with a small plate ↗": "ابدأ بطبق صغير ↗",
  "Behind every plate": "خلف كل طبق",
  "Syrian kitchen": "المطبخ السوري",
  "See how we cook ↗": "شاهد كيف نطبخ ↗",
  "Served ice-cold": "تُقدَّم مثلجة",
  "Explore the drinks ↗": "اكتشف المشروبات ↗",
  "The menu": "المنيو",
  "Come hungry.": "تعال جائعًا.",
  "Leave happy.": "وارحل سعيدًا.",
  "A love letter to Halaby food—charcoal grills, fragrant spices, warm bread, generous mezze, and recipes made to bring people together.": "رسالة حب إلى المطبخ الحلبي؛ مشاوي على الفحم، وتوابل عطرة، وخبز دافئ، ومقبلات سخية، ووصفات تجمع الأحبة حول السفرة.",
  "Clear": "مسح",
  "No dishes found": "لم نعثر على أطباق",
  "Try another search or browse the full menu.": "جرّب بحثًا آخر أو تصفّح المنيو كاملًا.",
  "Reset filters": "إعادة ضبط الفلاتر",
  "Show more dishes": "عرض أطباق أخرى",
  "View the official QR menu": "شاهد منيو QR الرسمي",
  "Search the menu": "ابحث في المنيو",
  "The current restaurant menu": "منيو المطعم الحالي",
  "Explore.": "اكتشف.",
  "Find your next favorite.": "اكتشف طبقك المفضل القادم.",
  "Browse every current category, dish, and EGP price from Khan Al Harir’s official QR menu.": "تصفّح جميع الأقسام والأطباق والأسعار الحالية بالجنيه المصري من منيو QR الرسمي لخان الحرير.",
  "View the": "شاهد",
  "full menu": "المنيو كاملًا",
  "Prices load directly from the restaurant’s official menu.": "تُحمّل الأسعار مباشرة من منيو المطعم الرسمي.",
  "At the table": "على السفرة",
  "A taste of Syria,": "مذاق من سوريا،",
  "at home in New Cairo.": "في قلب القاهرة الجديدة.",
  "Khan Al Harir brings the generous spirit of a Syrian table to El Tagamo3. Shawarma, charcoal-grilled meats, colorful mezze, warm bread, and sweets all invite you to slow down and share.": "يقدّم خان الحرير روح الضيافة السورية الأصيلة إلى التجمع. الشاورما والمشاوي على الفحم والمقبلات الملوّنة والخبز الدافئ والحلويات تدعوك للتمهّل والمشاركة.",
  "Come for a quick sandwich, gather over a mixed grill, or take dinner home. The menu offers both everyday favorites and generous meals for a full table.": "تعال لسندوتش سريع، أو اجتمع حول طبق مشاوي مشكلة، أو خذ العشاء إلى بيتك. يقدم المنيو اختيارات يومية محبوبة ووجبات سخية لسفرة كاملة.",
  "Syrian & Middle Eastern restaurant": "مطعم سوري وشرق أوسطي",
  "From the kitchen": "من المطبخ",
  "A feast for the eyes.": "وليمة تسرّ العين.",
  "Loading the reel…": "جارٍ تحميل الريل…",
  "Turn sound on": "تشغيل الصوت",
  "Turn sound off": "كتم الصوت",
  "Watch on Facebook": "شاهد على فيسبوك",
  "Friends Tray": "صينية الأصدقاء",
  "Shawarma Saj": "شاورما صاج",
  "Hummus & pita": "حمص وخبز",
  "Charcoal Chicken": "فراخ على الفحم",
  "Kunafa": "كنافة",
  "Lentil Soup": "شوربة عدس",
  "Cold drinks": "مشروبات باردة",
  "Restaurant listing photo": "صورة من قائمة المطعم",
  "Generated 4K photo": "صورة مولّدة بدقة 4K",
  "Illustrative photo": "صورة توضيحية",
  "Illustrative artwork": "رسم توضيحي",
  "Menu lineup visual": "صورة تشكيلة المنيو",
  "V Cola drinks": "مشروبات ڤي كولا",
  "Official product photos": "صور المنتجات الرسمية",
  "Find your way to the Khan": "طريقك إلى خان الحرير",
  "Your table": "سفرتك",
  "is in New Cairo.": "في القاهرة الجديدة.",
  "Open in Google Maps": "أفتح خريطة موقع المطعم",
  "Branch": "الفرع",
  "Banafseg, First Settlement": "البنفسج، التجمع الأول",
  "Mall 24, Banafseg Service Area,": "مول 24، منطقة خدمات البنفسج،",
  "Villa 10, Dr. Ahmed Okasha Street,": "فيلا 10، شارع د. أحمد عكاشة،",
  "New Cairo, Egypt": "القاهرة الجديدة، مصر",
  "Delivery hotline": "الخط الساخن للتوصيل",
  "Branch phone": "هاتف الفرع",
  "Opening hours": "مواعيد العمل",
  "Every day: 9:00 AM – 4:00 AM": "يوميًا: من ٩:٠٠ صباحًا حتى ٤:٠٠ صباحًا",
  "Khan Al Harir. Menu items, categories, and EGP prices load only from the official QR menu.": "خان الحرير. تُحمّل أصناف المنيو والأقسام والأسعار بالجنيه المصري فقط من منيو QR الرسمي.",
  "Availability and prices may change when the official QR menu is updated.": "قد يتغير التوفر والأسعار عند تحديث منيو QR الرسمي.",
  "Follow Khan Al Harir": "تابع خان الحرير",
  "Stay close to our Halaby table, latest dishes, offers, and restaurant moments.": "خليك قريب من سفرتنا الحلبية، وأحدث الأطباق والعروض ولحظات المطعم.",
  "Facebook": "فيسبوك",
  "Instagram": "إنستجرام",
  "TikTok": "تيك توك",
  "WhatsApp": "واتساب"
}));

const attributeTextAr = new Map(Object.entries({
  "Khan Al Harir, back to home": "خان الحرير، العودة إلى الرئيسية",
  "Main navigation": "التنقل الرئيسي",
  "Mobile navigation": "التنقل على الهاتف",
  "Open navigation": "فتح قائمة التنقل",
  "Close navigation": "إغلاق قائمة التنقل",
  "Explore the menu by cuisine": "استكشف المنيو حسب نوع المطبخ",
  "Search the menu": "ابحث في المنيو",
  "Search shawarma, kofta, كنافة…": "ابحث عن شاورما، كفتة، كنافة…",
  "Clear menu search": "مسح بحث المنيو",
  "Filter menu by category": "تصفية المنيو حسب القسم",
  "Footer navigation": "تنقل التذييل",
  "Back to top": "العودة إلى أعلى الصفحة",
  "Food photo viewer": "عارض صور الطعام",
  "Close photo viewer": "إغلاق عارض الصور",
  "Previous photo": "الصورة السابقة",
  "Next photo": "الصورة التالية",
  "Khan Al Harir Facebook reel": "ريل خان الحرير على فيسبوك",
  "Play video": "تشغيل الفيديو",
  "Turn sound on": "تشغيل الصوت",
  "Turn sound off": "كتم الصوت",
  "Khan Al Harir social media": "حسابات خان الحرير على وسائل التواصل",
  "Open Khan Al Harir on Facebook": "افتح صفحة خان الحرير على فيسبوك",
  "Open Khan Al Harir on Instagram": "افتح صفحة خان الحرير على إنستجرام",
  "Open Khan Al Harir on TikTok": "افتح صفحة خان الحرير على تيك توك",
  "Chat with Khan Al Harir on WhatsApp": "تواصل مع خان الحرير على واتساب"
}));

const galleryCaptionsAr = new Map(Object.entries({
  "Friends Tray": "صينية الأصدقاء",
  "Shawarma Saj": "شاورما صاج",
  "Hummus and pita": "حمص وخبز",
  "Charcoal Chicken": "فراخ على الفحم",
  "Kunafa": "كنافة",
  "Lentil Soup": "شوربة عدس",
  "V Cola drinks": "مشروبات ڤي كولا"
}));

const arabicMenuDescriptions = {
  offers: "من العروض الحالية المنشورة في منيو المطعم الرسمي.",
  "shawarma-sandwiches": "من تشكيلة ساندوتشات الشاورما الحالية.",
  "shawarma-meals": "من تشكيلة وجبات الشاورما الحالية.",
  "western-meals": "من تشكيلة الوجبات الغربية الحالية.",
  "western-sandwiches": "من تشكيلة الساندوتشات الغربية الحالية.",
  burgers: "من تشكيلة البرجر الحالية.",
  broasted: "من تشكيلة الدجاج البروستد الحالية.",
  shawaya: "من تشكيلة دجاج الشواية الحالية.",
  "charcoal-chicken": "من تشكيلة الدجاج المشوي على الفحم الحالية.",
  casseroles: "من تشكيلة الطواجن الحالية.",
  "meat-grills": "من تشكيلة مشويات اللحوم الحالية.",
  "grilled-sandwiches": "من تشكيلة ساندوتشات المشاوي الحالية.",
  "grilled-meals": "من تشكيلة وجبات المشاوي الحالية.",
  trays: "من تشكيلة الصواني الحالية.",
  addons: "من قائمة الإضافات الحالية.",
  pies: "من تشكيلة الفطائر الحالية.",
  appetizers: "من تشكيلة المقبلات المنشورة لدى المطعم.",
  soups: "من تشكيلة الشوربات المنشورة لدى المطعم.",
  desserts: "من قائمة الحلويات المنشورة لدى المطعم.",
  drinks: "من قائمة المشروبات الباردة المنشورة لدى المطعم."
};

let menuLoadState = "loading";
let failedCategoryCount = 0;
let lastMenuRefreshAt = 0;
let lastMenuSignature = "";
let menuRefreshInFlight = false;
let menuSyncUnavailable = false;

function categorySlug(category) {
  const english = category?.title?.en || `category-${category?.id || "menu"}`;
  return english.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function asPrice(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function productPriceRange(product) {
  const basePrice = asPrice(product.price);
  const optionPrices = (product.attributes || [])
    .filter(attribute => Number(attribute.override_price) === 1)
    .flatMap(attribute => attribute.values || [])
    .map(value => asPrice(value.price))
    .filter(Number.isFinite);
  const prices = [basePrice, ...optionPrices].filter(Number.isFinite);
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;
}

function productPriceOptions(product) {
  const seen = new Set();
  return (product.attributes || [])
    .filter(attribute => Number(attribute.override_price) === 1)
    .flatMap(attribute => attribute.values || [])
    .map(value => ({
      label: value.title?.en || value.title?.ar || "Option",
      labelAr: value.title?.ar || value.title?.en || "اختيار",
      price: asPrice(value.price)
    }))
    .filter(option => {
      if (!Number.isFinite(option.price)) return false;
      const key = `${option.label}|${option.labelAr}|${option.price}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function productCustomizationGroups(product) {
  const mapValue = value => ({
    id: String(value.id),
    label: value.title?.en || value.title?.ar || "Option",
    labelAr: value.title?.ar || value.title?.en || "اختيار",
    price: asPrice(value.price) ?? 0,
    image: value.image || null
  });
  const attributes = (product.attributes || []).map(group => ({
    id: `attribute-${group.id}`,
    kind: "attribute",
    label: group.title?.en || group.title?.ar || "Choose",
    labelAr: group.title?.ar || group.title?.en || "اختر",
    required: Number(group.required) === 1,
    multiSelect: Number(group.multi_select) === 1,
    overridePrice: Number(group.override_price) === 1,
    values: (group.values || []).map(mapValue)
  }));
  const addons = (product.addons || [])
    .filter(group => Number(group.is_active ?? 1) === 1)
    .map(group => ({
      id: `addon-${group.id}`,
      kind: "addon",
      label: group.title?.en || group.title?.ar || "Extras",
      labelAr: group.title?.ar || group.title?.en || "إضافات",
      required: false,
      multiSelect: Number(group.multi_select) === 1,
      overridePrice: false,
      values: (group.values || []).map(mapValue)
    }));
  return [...attributes, ...addons].filter(group => group.values.length);
}

function enhancedMenuImage(source, mode = "cover", width) {
  if (!source) return "assets/image-fallback.svg";
  try {
    const url = new URL(source, window.location.href);
    if (url.protocol === "https:" && url.hostname === "dashboard.iconapp.site") {
      const size = width ? `&width=${width}` : "";
      return `${menuServiceOrigin}/api/menu-image?v=4&mode=${mode}${size}&src=${encodeURIComponent(url.href)}`;
    }
  } catch {}
  return source;
}

function productToMenuItem(product, category, directSource = false) {
  const range = productPriceRange(product);
  const basePrice = asPrice(product.discounted_price) ?? asPrice(product.price);
  const priceOptions = productPriceOptions(product);
  const originalImage = product.images?.[0]?.image || category.image || "assets/image-fallback.svg";
  return {
    id: `official-${product.id}`,
    name: product.title?.en || product.title?.ar || "Menu item",
    arabic: product.title?.ar || product.title?.en || "صنف من المنيو",
    description: product.description?.en || "From Khan Al Harir's official QR menu.",
    descriptionAr: product.description?.ar || "من منيو خان الحرير الرسمي.",
    category: categorySlug(category),
    price: basePrice,
    oldPrice: asPrice(product.discounted_price) !== null ? asPrice(product.price) : null,
    priceMin: range?.min ?? basePrice,
    priceMax: range?.max ?? basePrice,
    priceOptions,
    customizationGroups: productCustomizationGroups(product),
    priceStatus: Number.isFinite(basePrice) ? "verified" : "unverified",
    image: directSource ? originalImage : enhancedMenuImage(originalImage),
    originalImage,
    illustrative: false,
    official: true
  };
}

function officialMenuSignature(items, categories = menuCategories) {
  return JSON.stringify([categories.map(category => [category.id, category.label, category.ar]), items.map(item => [
    item.id,
    item.name,
    item.arabic,
    item.description,
    item.descriptionAr,
    item.category,
    item.image,
    item.price,
    item.oldPrice,
    item.priceMin,
    item.priceMax,
    item.priceOptions.map(option => [option.label, option.labelAr, option.price]),
    (item.customizationGroups || []).map(group => [
      group.id,
      group.label,
      group.labelAr,
      group.required,
      group.multiSelect,
      group.overridePrice,
      group.values.map(value => [value.id, value.label, value.labelAr, value.price])
    ])
  ])]);
}

function updateMenuSourceMessage() {
  const element = document.getElementById("menuSource");
  if (!element) return;
  element.textContent = currentLanguage === "ar"
    ? "المطبخ الحلبي حكاية من النكهات العريقة والكرم الذي يجمع الأحبة حول السفرة."
    : "Halaby cuisine is a story of timeless flavors and generous tables that bring loved ones together.";
  const notice = document.getElementById("menuSyncNotice");
  if (notice) {
    notice.hidden = !menuSyncUnavailable;
    notice.textContent = currentLanguage === "ar"
      ? "نعرض آخر نسخة محفوظة من المنيو ونحدّثها تلقائيًا. يرجى تأكيد الأسعار مع المطعم."
      : "Showing the latest saved menu while it updates automatically. Please confirm prices with the restaurant.";
  }
}

function readOfficialMenuCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(MENU_CACHE_KEY) || "null");
    if (!cached || !Array.isArray(cached.categories) || !Array.isArray(cached.items)) return null;
    if (!cached.categories.length || !cached.items.length) return null;
    if (!Number.isFinite(cached.savedAt) || Date.now() - cached.savedAt > MENU_CACHE_MAX_AGE_MS) return null;
    cached.items = cached.items.map(item => {
      const originalImage = item.originalImage || item.image || "assets/image-fallback.svg";
      const image = item.image === originalImage ? originalImage : enhancedMenuImage(originalImage);
      return { ...item, originalImage, image };
    });
    return cached;
  } catch (_) {
    return null;
  }
}

function writeOfficialMenuCache(categories, items, branch, sourceFetchedAt) {
  try {
    localStorage.setItem(MENU_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      sourceFetchedAt: sourceFetchedAt || new Date().toISOString(),
      categories: categories.map(({ id, label, ar, sourceId }) => ({ id, label, ar, sourceId })),
      items,
      branch: branch || null
    }));
  } catch (_) {
    // A full menu still works when storage is disabled or full.
  }
}

function defaultMenuCategory(categories = menuCategories, items = menuItems) {
  const available = categories.filter(category => items.some(item => item.category === category.id));
  const offers = available.find(category => /عروض|offers?/i.test(`${category.ar || ""} ${category.label || ""}`));
  return (offers || available[0])?.id || "all";
}

function applyOfficialMenu(categories, items, { preserveView = false } = {}) {
  const previousCategory = state.category;
  const previousVisible = state.visible;
  menuCategories = categories;
  categoryLabels = Object.fromEntries(menuCategories.map(category => [category.id, category.label]));
  categoryLabelsAr = Object.fromEntries(menuCategories.map(category => [category.id, category.ar]));
  menuItems = items;
  lastMenuSignature = officialMenuSignature(items);
  menuLoadState = "loaded";
  state.category = preserveView && !state.defaultCategoryPending && (previousCategory === "all" || (menuCategories.some(category => category.id === previousCategory) && items.some(item => item.category === previousCategory)))
    ? previousCategory
    : defaultMenuCategory(categories, items);
  state.defaultCategoryPending = false;
  state.visible = preserveView ? Math.max(PAGE_SIZE, previousVisible) : PAGE_SIZE;
}

function wait(milliseconds) {
  return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

async function fetchJSON(url) {
  let lastError;
  for (let attempt = 0; attempt <= MENU_REQUEST_RETRIES; attempt += 1) {
    try {
      const isMenuBundle = url === menuBundleUrl;
      const response = await fetch(url, { cache: isMenuBundle ? "default" : "no-store", signal: AbortSignal.timeout(isMenuBundle ? 15000 : 12000), headers: { Accept: "application/json" } });
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === MENU_REQUEST_RETRIES) throw new Error(`Menu request failed (${response.status})`);
        const retryAfterHeader = response.headers.get("Retry-After");
        const retryAfterSeconds = retryAfterHeader === null ? NaN : Number(retryAfterHeader);
        const retryDelay = Number.isFinite(retryAfterSeconds)
          ? Math.min(retryAfterSeconds * 1000, 5000)
          : 600 * (2 ** attempt);
        await wait(retryDelay);
        continue;
      }
      const payload = await response.json();
      if (!payload?.status) throw new Error(payload?.msg || "Menu response was not successful");
      return payload.data;
    } catch (error) {
      lastError = error;
      if (attempt === MENU_REQUEST_RETRIES) break;
      await wait(600 * (2 ** attempt));
    }
  }
  throw lastError || new Error("Menu request failed");
}

async function fetchOfficialMenuBundle(apiBase, branchId) {
  try {
    const bundle = await fetchJSON(menuBundleUrl);
    if (Array.isArray(bundle?.categories)) return bundle;
  } catch (error) {
    // With a saved menu on screen, never fan out ~35 browser requests to the
    // official API: it rate-limits (429) and the whole refresh fails anyway.
    if (menuItems.length) throw error;
  }

  const [categories, branch] = await Promise.all([
    fetchJSON(`${apiBase}/branches/${branchId}/categories`),
    fetchJSON(`${apiBase}/branches/khan-al-harir`).catch(() => null)
  ]);
  return { categories: categories.map(category => ({ ...category, products: null })), branch, directSource: true };
}

const dayLabels = {
  saturday: ["Saturday", "السبت"],
  sunday: ["Sunday", "الأحد"],
  monday: ["Monday", "الاثنين"],
  tuesday: ["Tuesday", "الثلاثاء"],
  wednesday: ["Wednesday", "الأربعاء"],
  thursday: ["Thursday", "الخميس"],
  friday: ["Friday", "الجمعة"]
};

function formatOfficialTime(value) {
  const [hours = 0, minutes = 0] = String(value || "00:00").split(":").map(Number);
  const date = new Date(2020, 0, 1, hours, minutes);
  return new Intl.DateTimeFormat(currentLanguage === "ar" ? "ar-EG" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  }).format(date);
}

function renderOfficialHours() {
  const summary = document.getElementById("openingHoursSummary");
  if (!summary || !officialBranchInfo) return;
  const hours = officialBranchInfo.working_hours || officialBranchInfo.workingHours || [];
  if (!hours.length) return;

  const signatures = hours.map(entry => entry.is_open_24_hours
    ? "24"
    : `${entry.from || ""}-${entry.to || ""}`);
  const allDaysMatch = signatures.every(signature => signature === signatures[0]);
  const formatRange = entry => {
    if (entry.is_open_24_hours) return currentLanguage === "ar" ? "مفتوح ٢٤ ساعة" : "Open 24 hours";
    const from = formatOfficialTime(entry.from);
    const to = formatOfficialTime(entry.to);
    return currentLanguage === "ar" ? `من ${from} حتى ${to}` : `${from} – ${to}`;
  };

  if (allDaysMatch) {
    summary.textContent = currentLanguage === "ar"
      ? `يوميًا: ${formatRange(hours[0])}`
      : `Every day: ${formatRange(hours[0])}`;
  } else {
    summary.innerHTML = hours.map(entry => {
      const labels = dayLabels[entry.day] || [entry.day, entry.day];
      const day = currentLanguage === "ar" ? labels[1] : labels[0];
      return `<span class="hours-row"><b>${escapeHTML(day)}</b><span>${escapeHTML(formatRange(entry))}</span></span>`;
    }).join("");
  }
}

function applyOfficialBranchInfo(branch) {
  if (!branch || !Array.isArray(branch.working_hours || branch.workingHours)) return;
  officialBranchInfo = branch;
  renderOfficialHours();
}

function showMenuSnapshot(snapshot, preserveView = false) {
  if (menuItems.length || !snapshot) return false;
  applyOfficialMenu(snapshot.categories, snapshot.items, { preserveView });
  applyOfficialBranchInfo(snapshot.branch);
  if (snapshot.isQuickSnapshot) menuSyncUnavailable = true;
  updateMenuSourceMessage();
  renderMenu();
  return true;
}

async function loadOfficialMenu({ preserveView = false, initialSnapshot = null } = {}) {
  if (menuRefreshInFlight) {
    // Another refresh is already running: still show the saved menu right away.
    showMenuSnapshot(initialSnapshot);
    return;
  }
  const { apiBase, branchId } = menuSource;
  if (!apiBase || !branchId) {
    menuLoadState = "error";
    updateMenuSourceMessage();
    renderMenu();
    return;
  }

  menuRefreshInFlight = true;
  lastMenuRefreshAt = Date.now();
  const cachedMenu = initialSnapshot || readOfficialMenuCache();
  if (showMenuSnapshot(cachedMenu, preserveView)) preserveView = true;
  try {
    const bundle = await fetchOfficialMenuBundle(apiBase, branchId);
    if (bundle.stale && menuItems.length && (!cachedMenu || (Date.parse(cachedMenu.sourceFetchedAt || "") || cachedMenu.savedAt || 0) > Date.parse(bundle.fetchedAt))) {
      menuSyncUnavailable = true;
      updateMenuSourceMessage();
      return;
    }
    const categories = bundle.categories;
    applyOfficialBranchInfo(bundle.branch);
    const nextCategories = categories.map(category => ({
      id: categorySlug(category),
      label: category.title?.en || category.title?.ar || "Menu",
      ar: category.title?.ar || category.title?.en || "المنيو",
      sourceId: category.id,
      source: category
    }));

    const loadedItems = [];
    const failedCategoryIds = new Set();
    failedCategoryCount = 0;
    for (let offset = 0; offset < nextCategories.length; offset += 6) {
      const batch = nextCategories.slice(offset, offset + 6);
      const results = await Promise.allSettled(batch.map(async category => {
        if (category.source.productsUnavailable) throw new Error("Bundled category is temporarily unavailable");
        const bundledProducts = category.source.products;
        const products = Array.isArray(bundledProducts)
          ? bundledProducts
          : (await fetchJSON(`${apiBase}/branches/${branchId}/categories/${category.sourceId}/products`)).products || [];
        return products.map(product => productToMenuItem(product, category.source, bundle.directSource));
      }));
      results.forEach((result, index) => {
        if (result.status === "fulfilled") loadedItems.push(...result.value);
        else {
          failedCategoryCount += 1;
          failedCategoryIds.add(batch[index].id);
        }
      });
    }

    if (failedCategoryIds.size) throw new Error("Menu update is incomplete");
    const nextSignature = officialMenuSignature(loadedItems, nextCategories);
    const menuChanged = nextSignature !== lastMenuSignature;
    applyOfficialMenu(nextCategories, loadedItems, { preserveView });
    menuSyncUnavailable = Boolean(bundle.stale);
    if (!failedCategoryCount) writeOfficialMenuCache(nextCategories, loadedItems, officialBranchInfo, bundle.fetchedAt);
    updateMenuSourceMessage();
    if (menuChanged || !preserveView) renderMenu();
  } catch (error) {
    menuSyncUnavailable = true;
    updateMenuSourceMessage();
    if (menuItems.length) {
      console.warn("Official menu background refresh failed", error);
      return;
    }
    console.error("Official menu load failed", error);
    menuItems = [];
    menuLoadState = "error";
    updateMenuSourceMessage();
    renderMenu();
  } finally {
    menuRefreshInFlight = false;
  }
}

async function startMenu() {
  // Claim the refresh window first, so a focus/visibility event fired while the
  // saved menu downloads cannot start a second refresh that skips it.
  lastMenuRefreshAt = Date.now();
  let initialSnapshot = readOfficialMenuCache();
  if (!initialSnapshot) {
    try {
      const response = await fetch(QUICK_MENU_URL, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("Quick menu unavailable");
      const saved = await response.json();
      if (!Number.isFinite(Date.parse(saved.sourceFetchedAt)) ||
        !Array.isArray(saved.categories) || !saved.categories.length ||
        !Array.isArray(saved.items) || !saved.items.length) throw new Error("Invalid quick menu");
      initialSnapshot = {
        ...saved,
        isQuickSnapshot: true,
        items: saved.items.map(item => ({ ...item, image: enhancedMenuImage(item.originalImage) }))
      };
    } catch {
      // A failed snapshot request must not prevent the official menu from loading.
    }
  }
  return loadOfficialMenu({ initialSnapshot });
}

function refreshOfficialMenuIfStale() {
  if (Date.now() - lastMenuRefreshAt < MENU_REFRESH_MIN_GAP_MS) return;
  loadOfficialMenu({ preserveView: true });
}

function preferredLanguage() {
  try {
    const saved = localStorage.getItem("khan-language");
    if (saved === "ar" || saved === "en") return saved;
  } catch (_) {
    // Storage can be unavailable in privacy modes; Arabic remains the default.
  }
  return "ar";
}

let currentLanguage = preferredLanguage();
const staticTextNodes = [];

function updateHeroClock(now = new Date()) {
  const clock = document.getElementById("heroLiveClock");
  const dateElement = document.getElementById("heroLiveDate");
  const timeElement = document.getElementById("heroLiveTime");
  if (!clock || !dateElement || !timeElement) return;

  const isArabic = currentLanguage === "ar";
  const locale = isArabic ? "ar-EG" : "en-GB";
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Africa/Cairo"
  });
  const timeFormatter = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Africa/Cairo"
  });

  dateElement.textContent = dateFormatter.format(now);
  timeElement.textContent = timeFormatter.format(now);
  timeElement.dateTime = now.toISOString();
  clock.setAttribute("aria-label", isArabic
    ? `توقيت القاهرة: ${dateElement.textContent}، ${timeElement.textContent}`
    : `Cairo time: ${dateElement.textContent}, ${timeElement.textContent}`);
}

function currentCategoryLabel(category) {
  return currentLanguage === "ar" ? categoryLabelsAr[category] : categoryLabels[category];
}

// index.html ships in Arabic (the default language), so the English for each
// static text is looked up in reverse. Where one Arabic text stands for more
// than one English text, its parent element names the English in data-i18n-en.
const staticTextEn = new Map();
const ambiguousStaticTextAr = new Set();
staticTextAr.forEach((arabic, english) => {
  if (staticTextEn.has(arabic)) ambiguousStaticTextAr.add(arabic);
  else staticTextEn.set(arabic, english);
});

function initializeStaticTranslations() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent || parent.closest("script, style, #menuGrid, #categoryFilters, #menuCount")) continue;
    const key = node.nodeValue.trim();
    let english;
    let arabic;
    if (staticTextAr.has(key)) {
      english = key;
      arabic = staticTextAr.get(key);
    } else if (staticTextEn.has(key) && !parent.closest('[lang="ar"]:not(html)')) {
      // Text marked lang="ar" is an Arabic accent kept in both languages.
      arabic = key;
      english = (ambiguousStaticTextAr.has(key) && parent.dataset.i18nEn) || staticTextEn.get(key);
    } else continue;
    const leading = node.nodeValue.match(/^\s*/)?.[0] || "";
    const trailing = node.nodeValue.match(/\s*$/)?.[0] || "";
    staticTextNodes.push({ node, en: `${leading}${english}${trailing}`, ar: `${leading}${arabic}${trailing}` });
  }
}

function translateStaticContent(language) {
  staticTextNodes.forEach(entry => { entry.node.nodeValue = language === "ar" ? entry.ar : entry.en; });
  document.querySelectorAll("[aria-label], [placeholder]").forEach(element => {
    ["aria-label", "placeholder"].forEach(attribute => {
      if (!element.hasAttribute(attribute)) return;
      const dataKey = `i18n${attribute === "aria-label" ? "AriaLabel" : "Placeholder"}`;
      if (!element.dataset[dataKey]) element.dataset[dataKey] = element.getAttribute(attribute);
      const english = element.dataset[dataKey];
      element.setAttribute(attribute, language === "ar" ? (attributeTextAr.get(english) || english) : english);
    });
  });
}

function setLanguage(language, persist = true) {
  currentLanguage = language === "ar" ? "ar" : "en";
  const isArabic = currentLanguage === "ar";
  document.documentElement.lang = currentLanguage;
  document.documentElement.dir = isArabic ? "rtl" : "ltr";
  document.title = isArabic ? "خان الحرير | مطعم سوري في القاهرة الجديدة" : "Khan Al Harir خان الحرير | Syrian Restaurant in New Cairo";
  document.querySelector('meta[name="description"]').content = isArabic
    ? "اكتشف منيو خان الحرير الحلبي والسوري الحالي مع الأسعار الرسمية بالجنيه المصري في القاهرة الجديدة."
    : "Explore Khan Al Harir’s current Halaby and Syrian menu with official EGP prices in New Cairo.";
  translateStaticContent(currentLanguage);
  updateHeroClock();
  document.getElementById("creatorMadeBy").textContent = isArabic ? "تم صنعه بواسطة" : "Created by";
  document.getElementById("creatorContact").textContent = isArabic ? "عاوز موقع لمشروعك؟ تواصل معنا" : "Want a website for your business? Get in touch";
  updateMenuSourceMessage();
  renderOfficialHours();

  const languageToggle = document.getElementById("languageToggle");
  languageToggle.setAttribute("aria-pressed", String(isArabic));
  languageToggle.setAttribute("aria-label", isArabic ? "Switch to English" : "Switch to Arabic");
  languageToggle.querySelector(".language-toggle-icon").textContent = isArabic ? "EN" : "ع";
  languageToggle.querySelector(".language-toggle-label").textContent = isArabic ? "English" : "العربية";
  menuToggle.setAttribute("aria-label", mobileNav.hidden
    ? (isArabic ? "فتح قائمة التنقل" : "Open navigation")
    : (isArabic ? "إغلاق قائمة التنقل" : "Close navigation"));

  renderMenu();
  if (menuDetail?.open && menuDetailItemId) {
    const openItem = menuItems.find(item => item.id === menuDetailItemId);
    if (openItem) populateMenuDetail(openItem);
  }
  if (lightbox.open) updateLightbox(galleryIndex);
  updateCartLanguage();
  renderCart();
  updateReelLabels();
  if (persist) {
    try { localStorage.setItem("khan-language", currentLanguage); } catch (_) { /* optional preference */ }
  }
}

const state = { category: "all", query: "", visible: PAGE_SIZE, defaultCategoryPending: true };
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktopMedia = window.matchMedia("(min-width: 900px)");

const menuGrid = document.getElementById("menuGrid");
const menuCount = document.getElementById("menuCount");
const menuSearch = document.getElementById("menuSearch");
const clearSearch = document.getElementById("clearSearch");
const categoryFilters = document.getElementById("categoryFilters");
const emptyState = document.getElementById("emptyState");
const showMore = document.getElementById("showMore");
const resetFilters = document.getElementById("resetFilters");
const siteHeader = document.getElementById("siteHeader");
const menuToggle = document.getElementById("menuToggle");
const mobileNav = document.getElementById("mobileNav");
const languageToggle = document.getElementById("languageToggle");

languageToggle.addEventListener("click", () => {
  setLanguage(currentLanguage === "ar" ? "en" : "ar");
});

function escapeHTML(value) {
  return String(value).replace(/[&<>'"]/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[character]);
}

function normalizeText(value) {
  return String(value)
    .normalize("NFKD")
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .trim();
}

function filteredItems() {
  const query = normalizeText(state.query);
  return menuItems.filter(item => {
    if (!query) return true;
    const searchable = normalizeText(`${item.name} ${item.arabic} ${item.description} ${item.descriptionAr} ${arabicMenuDescriptions[item.category]} ${categoryLabels[item.category]} ${categoryLabelsAr[item.category]}`);
    return searchable.includes(query);
  });
}

function priceDetails(item) {
  return { price: item.price, status: item.priceStatus || (Number.isFinite(item.price) ? "verified" : "unverified") };
}

function formatPrice(item) {
  const details = priceDetails(item);
  if (details.status === "variable") {
    return currentLanguage === "ar" ? "السعر حسب الاختيار" : "Price varies by selection";
  }
  if (Array.isArray(item.priceOptions) && item.priceOptions.length > 1) {
    const locale = currentLanguage === "ar" ? "ar-EG" : "en-EG";
    const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    return item.priceOptions.map(option => {
      const label = currentLanguage === "ar" ? option.labelAr : option.label;
      const price = currentLanguage === "ar"
        ? `${formatter.format(option.price)} ج.م`
        : `${formatter.format(option.price)} EGP`;
      return `${label}: ${price}`;
    }).join(" · ");
  }
  if (Number.isFinite(item.priceMin) && Number.isFinite(item.priceMax) && item.priceMin !== item.priceMax) {
    const locale = currentLanguage === "ar" ? "ar-EG" : "en-EG";
    const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    return currentLanguage === "ar"
      ? `${formatter.format(item.priceMin)}–${formatter.format(item.priceMax)} ج.م`
      : `${formatter.format(item.priceMin)}–${formatter.format(item.priceMax)} EGP`;
  }
  return typeof details.price === "number" && Number.isFinite(details.price)
    ? currentLanguage === "ar"
      ? `${new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(details.price)} ج.م`
      : `${new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 }).format(details.price)} EGP`
    : currentLanguage === "ar" ? "السعر غير متاح حاليًا" : "Price currently unavailable";
}

function formatCurrency(price) {
  const locale = currentLanguage === "ar" ? "ar-EG" : "en-EG";
  const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(price);
  return currentLanguage === "ar" ? `${value} ج.م` : `${value} EGP`;
}

function menuCard(item) {
  const isArabic = currentLanguage === "ar";
  const displayName = isArabic ? item.arabic : item.name;
  const description = isArabic ? (item.descriptionAr || arabicMenuDescriptions[item.category]) : (item.description || "From the current online menu.");
  const hasAddons = item.customizationGroups?.some(group => group.kind === "addon");
  const optionsBadge = hasAddons
    ? (isArabic ? "+ إضافات متاحة" : "+ Extras available")
    : (isArabic ? "اختيارات متاحة" : "Options available");
  const originalImage = item.originalImage || item.image;
  const thumbnail = item.image === originalImage ? originalImage : enhancedMenuImage(originalImage, "cover", 480);
  const responsiveImage = thumbnail === originalImage ? "" :
    `srcset="${[240, 480, 720].map(width => `${escapeHTML(enhancedMenuImage(originalImage, "cover", width))} ${width}w`).join(", ")}" sizes="(max-width: 599px) clamp(98px, 30vw, 140px), (max-width: 899px) 44vw, (max-width: 1279px) 30vw, 270px"`;
  return `
    <article class="menu-card" data-item-id="${escapeHTML(item.id)}" tabindex="0" role="button" aria-label="${escapeHTML(isArabic ? `عرض تفاصيل ${displayName}` : `View details for ${displayName}`)}">
      <div class="menu-card-media">
        <img src="${escapeHTML(thumbnail)}" ${responsiveImage} data-original-src="${escapeHTML(thumbnail === originalImage ? "" : item.originalImage || "")}" alt="${escapeHTML(displayName)}" width="480" height="360" loading="lazy" decoding="async">
        ${item.customizationGroups?.length ? `<span class="menu-card-options-badge">${optionsBadge}</span>` : ""}
      </div>
      <div class="menu-card-body">
        <p class="menu-card-category">${escapeHTML(currentCategoryLabel(item.category))}</p>
        <div class="menu-card-title-row">
          <h3>${escapeHTML(displayName)}</h3>
          <p class="menu-card-arabic" lang="ar" dir="rtl">${isArabic ? "" : escapeHTML(item.arabic)}</p>
        </div>
        <p class="menu-card-description">${escapeHTML(description)}</p>
        <div class="menu-card-footer">
          <p class="menu-card-price" data-price-status="${escapeHTML(priceDetails(item).status)}">${formatPrice(item)}</p>
          <span class="menu-card-view">${isArabic ? "عرض التفاصيل" : "View details"} <span aria-hidden="true">↗</span></span>
        </div>
      </div>
    </article>`;
}

function renderCategories() {
  const allButton = `<button type="button" data-category="all">${currentLanguage === "ar" ? "كل الأطباق" : "All dishes"}</button>`;
  categoryFilters.innerHTML = allButton + menuCategories.map(category => {
    const count = menuItems.filter(item => item.category === category.id).length;
    const countLabel = currentLanguage === "ar" ? `${count} طبقًا` : `${count} dishes`;
    return `<button type="button" data-category="${category.id}">${escapeHTML(currentCategoryLabel(category.id))} <span class="sr-only">(${countLabel})</span></button>`;
  }).join("");
  categoryFilters.querySelectorAll("button[data-category]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.category === state.category));
  });
}

// Drawing all ~300 dishes at once freezes weaker phones, so only the first
// sections are drawn up front and the rest as the visitor approaches them.
const EAGER_DISHES = 8;
const pendingMenuSections = new Map(); // category id -> dishes not drawn yet
const drawnMenuCategories = new Set(); // stay drawn when the menu re-renders
const menuSectionObserver = "IntersectionObserver" in window
  ? new IntersectionObserver(entries => {
    const near = entries.filter(entry => entry.isIntersecting);
    if (near.length) drawMenuThrough(near[near.length - 1].target.dataset.menuCategory);
  }, { rootMargin: "1200px 0px" })
  : null;

// Draws every waiting section up to and including the category (or all of
// them), so nothing above the visitor changes height afterwards.
function drawMenuThrough(categoryId) {
  if (categoryId && !pendingMenuSections.has(categoryId)) return;
  for (const [id, dishes] of [...pendingMenuSections]) {
    const section = [...menuGrid.children].find(child => child.dataset.menuCategory === id);
    const grid = section.querySelector(".menu-grid");
    grid.innerHTML = dishes.map(menuCard).join("");
    grid.classList.remove("is-pending");
    menuSectionObserver?.unobserve(section);
    pendingMenuSections.delete(id);
    if (!state.query.trim()) drawnMenuCategories.add(id);
    if (id === categoryId) return;
  }
}

function watchPendingMenuSections() {
  menuSectionObserver?.disconnect();
  if (!menuSectionObserver) return drawMenuThrough();
  [...menuGrid.children].forEach(section => {
    if (pendingMenuSections.has(section.dataset.menuCategory)) menuSectionObserver.observe(section);
  });
}

// Links to content below the menu need its final height before they scroll.
document.addEventListener("click", event => {
  const id = event.target.closest?.('a[href^="#"]')?.getAttribute("href").slice(1);
  const target = id && document.getElementById(id);
  if (target && menuGrid.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) drawMenuThrough();
}, true);
window.addEventListener("beforeprint", () => drawMenuThrough());

function renderMenu() {
  const matches = filteredItems();
  const visibleItems = matches;
  let drawnDishes = 0;
  pendingMenuSections.clear();
  menuGrid.innerHTML = menuCategories.map(category => {
    const dishes = visibleItems.filter(item => item.category === category.id);
    if (!dishes.length) return "";
    const draw = drawnDishes < EAGER_DISHES || drawnMenuCategories.has(category.id);
    if (draw) drawnDishes += dishes.length;
    else pendingMenuSections.set(category.id, dishes);
    return `<section class="menu-category-section" data-menu-category="${escapeHTML(category.id)}" aria-labelledby="menu-heading-${escapeHTML(category.id)}">
      <h3 class="menu-category-heading" id="menu-heading-${escapeHTML(category.id)}">${escapeHTML(currentCategoryLabel(category.id))}</h3>
      <div class="menu-grid${draw ? "" : " is-pending"}" style="--dishes: ${dishes.length}">${draw ? dishes.map(menuCard).join("") : ""}</div>
    </section>`;
  }).join("");
  watchPendingMenuSections();
  emptyState.hidden = menuLoadState === "loading" || matches.length !== 0;
  menuGrid.hidden = matches.length === 0;
  clearSearch.hidden = state.query.length === 0;

  menuCount.textContent = currentLanguage === "ar" ? `${matches.length} طبقًا` : `${matches.length} dishes`;
  showMore.hidden = true;
  const title = document.getElementById("currentCategoryTitle");
  title.hidden = !state.query.trim();
  title.textContent = currentLanguage === "ar" ? "نتائج البحث" : "Search results";
  renderCategories();
  requestAnimationFrame(updateActiveMenuCategory);
}

// Category buttons navigate a continuous menu; scrolling never forces a return.
function updateActiveMenuCategory() {
  if (menuGrid.hidden || state.query.trim()) return;
  const sections = [...menuGrid.querySelectorAll("[data-menu-category]")];
  if (!sections.length) return;
  const bar = document.querySelector(".category-wrap");
  const line = siteHeader.getBoundingClientRect().height + bar.getBoundingClientRect().height + 64;
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= line) active = section;
    else break;
  }
  setActiveMenuCategory(active.dataset.menuCategory);
}

function setActiveMenuCategory(category) {
  state.category = category;
  categoryFilters.querySelectorAll("button[data-category]").forEach(button => {
    const selected = button.dataset.category === category;
    const changed = button.getAttribute("aria-pressed") !== String(selected);
    button.setAttribute("aria-pressed", String(selected));
    if (selected && changed) {
      const rect = button.getBoundingClientRect();
      const viewport = categoryFilters.getBoundingClientRect();
      if (rect.left < viewport.left || rect.right > viewport.right) {
        categoryFilters.scrollLeft += rect.left - viewport.left - (viewport.width - rect.width) / 2;
      }
    }
  });
}

let menuScrollFrame = false;
window.addEventListener("scroll", () => {
  if (menuScrollFrame) return;
  menuScrollFrame = true;
  requestAnimationFrame(() => {
    menuScrollFrame = false;
    updateActiveMenuCategory();
  });
}, {passive: true});
window.addEventListener("resize", updateActiveMenuCategory, {passive: true});

function selectMenuCategory(category) {
  chooseCategory(category, true);
}

function chooseCategory(category, shouldScroll = false) {
  state.defaultCategoryPending = false;
  const hadQuery = Boolean(state.query);
  state.query = "";
  menuSearch.value = "";
  if (hadQuery) renderMenu();
  const sections = [...menuGrid.querySelectorAll("[data-menu-category]")];
  const target = category === "all" ? sections[0] : sections.find(section => section.dataset.menuCategory === category);
  if (!target) return;
  drawMenuThrough(target.dataset.menuCategory);
  setActiveMenuCategory(category);
  if (shouldScroll) {
    const offset = siteHeader.getBoundingClientRect().height + document.querySelector(".category-wrap").getBoundingClientRect().height + 12;
    window.scrollTo({top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset), behavior: prefersReducedMotion.matches ? "instant" : "smooth"});
  }
}

categoryFilters.addEventListener("click", event => {
  const button = event.target.closest("button[data-category]");
  if (button) selectMenuCategory(button.dataset.category);
});

menuSearch.addEventListener("input", () => {
  state.query = menuSearch.value;
  state.visible = PAGE_SIZE;
  renderMenu();
});

clearSearch.addEventListener("click", () => {
  state.query = "";
  menuSearch.value = "";
  state.visible = PAGE_SIZE;
  renderMenu();
  menuSearch.focus();
});

resetFilters.addEventListener("click", () => {
  state.query = "";
  state.category = defaultMenuCategory();
  state.visible = PAGE_SIZE;
  menuSearch.value = "";
  renderMenu();
  menuSearch.focus();
});

// Clicking any menu card opens a focused, bilingual dish detail dialog.
const menuDetail = document.getElementById("menuDetail");
const menuDetailImage = document.getElementById("menuDetailImage");
const menuDetailCategory = document.getElementById("menuDetailCategory");
const menuDetailName = document.getElementById("menuDetailName");
const menuDetailSecondary = document.getElementById("menuDetailSecondary");
const menuDetailDescription = document.getElementById("menuDetailDescription");
const menuDetailOptions = document.getElementById("menuDetailOptions");
const menuDetailPriceLabel = document.getElementById("menuDetailPriceLabel");
const menuDetailPrice = document.getElementById("menuDetailPrice");
let menuDetailItemId = null;
let menuDetailOpener = null;

function customizationOptionMarkup(item, group, groupIndex, value, valueIndex) {
  const isArabic = currentLanguage === "ar";
  const inputType = group.multiSelect ? "checkbox" : "radio";
  const inputName = `custom-${item.id}-${group.id}`;
  const isDefault = !group.multiSelect && ((group.required && valueIndex === 0) || (!group.required && valueIndex === -1));
  const label = isArabic ? value.labelAr : value.label;
  const priceText = value.price > 0
    ? `${group.overridePrice ? "" : "+"}${formatCurrency(value.price)}`
    : (isArabic ? "بدون زيادة" : "No extra charge");
  const image = value.image
    ? `<img src="${escapeHTML(item.image === item.originalImage ? value.image : enhancedMenuImage(value.image, "original"))}" alt="" width="48" height="48" loading="lazy">`
    : "";
  return `<label class="customization-option">
    <input type="${inputType}" name="${escapeHTML(inputName)}" value="${escapeHTML(value.id)}"
      data-group-index="${groupIndex}" data-price="${value.price}" data-override-price="${group.overridePrice ? "true" : "false"}"
      ${isDefault ? "checked" : ""}>
    ${image}
    <span class="customization-option-copy"><b>${escapeHTML(label)}</b><small>${escapeHTML(priceText)}</small></span>
    <span class="customization-check" aria-hidden="true"></span>
  </label>`;
}

function renderMenuCustomizations(item) {
  const groups = item.customizationGroups || [];
  if (!groups.length) {
    menuDetailOptions.hidden = true;
    menuDetailOptions.innerHTML = "";
    return;
  }
  const isArabic = currentLanguage === "ar";
  menuDetailOptions.hidden = false;
  menuDetailOptions.innerHTML = `<div class="customization-intro">
      <b>${isArabic ? "خصص طبقك" : "Customize your dish"}</b>
      <span>${isArabic ? "الخيارات والأسعار من منيو QR الرسمي" : "Options and prices from the official QR menu"}</span>
    </div>${groups.map((group, groupIndex) => {
      const label = isArabic ? group.labelAr : group.label;
      const guidance = group.required
        ? (isArabic ? "مطلوب" : "Required")
        : group.multiSelect
          ? (isArabic ? "اختر ما تريد" : "Choose any")
          : (isArabic ? "اختياري" : "Optional");
      const noExtra = !group.required && !group.multiSelect
        ? customizationOptionMarkup(item, group, groupIndex, {
            id: "none",
            label: "No extra",
            labelAr: "بدون إضافة",
            price: 0,
            image: null
          }, -1)
        : "";
      return `<fieldset class="customization-group" data-group-index="${groupIndex}">
        <legend><span>${escapeHTML(label)}</span><small>${escapeHTML(guidance)}</small></legend>
        <div class="customization-list">${noExtra}${group.values.map((value, valueIndex) => customizationOptionMarkup(item, group, groupIndex, value, valueIndex)).join("")}</div>
      </fieldset>`;
    }).join("")}`;
}

function updateCustomizedPrice(item) {
  let basePrice = Number.isFinite(item.price) ? item.price : 0;
  let additions = 0;
  menuDetailOptions.querySelectorAll("input:checked").forEach(input => {
    const price = Number(input.dataset.price) || 0;
    if (input.dataset.overridePrice === "true" && input.value !== "none") basePrice = price;
    else additions += price;
  });
  menuDetailPrice.textContent = formatCurrency(basePrice + additions);
  menuDetailPrice.dataset.priceStatus = "verified";
}

function populateMenuDetail(item) {
  const isArabic = currentLanguage === "ar";
  const displayName = isArabic ? item.arabic : item.name;
  const secondaryName = isArabic ? item.name : item.arabic;
  const description = isArabic
    ? (item.descriptionAr || arabicMenuDescriptions[item.category])
    : (item.description || "From the current online menu.");
  delete menuDetailImage.dataset.originalTried;
  delete menuDetailImage.dataset.fallbackApplied;
  menuDetailImage.classList.remove("has-fallback");
  const directImage = item.image === item.originalImage;
  menuDetailImage.dataset.originalSrc = directImage ? "" : item.originalImage || "";
  menuDetailImage.src = directImage ? item.image : enhancedMenuImage(item.originalImage || item.image, "contain");
  menuDetailImage.alt = isArabic ? `صورة ${displayName}` : `${displayName} dish`;
  menuDetailCategory.textContent = currentCategoryLabel(item.category);
  menuDetailName.textContent = displayName;
  menuDetailSecondary.textContent = secondaryName;
  menuDetailSecondary.lang = isArabic ? "en" : "ar";
  menuDetailSecondary.dir = isArabic ? "ltr" : "rtl";
  menuDetailDescription.textContent = description;
  menuItemNote.value = "";
  renderMenuCustomizations(item);
  if (item.customizationGroups?.length) {
    menuDetailPriceLabel.textContent = isArabic ? "الإجمالي حسب اختياراتك" : "Total with your selections";
    updateCustomizedPrice(item);
  } else {
    menuDetailPriceLabel.textContent = isArabic ? "السعر" : "Price";
    menuDetailPrice.textContent = formatPrice(item);
    menuDetailPrice.dataset.priceStatus = priceDetails(item).status;
  }
  menuDetail.setAttribute("aria-label", isArabic ? `تفاصيل ${displayName}` : `${displayName} details`);
  document.getElementById("menuDetailClose").setAttribute("aria-label", isArabic ? "إغلاق تفاصيل الطبق" : "Close dish details");
}

function openMenuDetail(itemId, opener) {
  const item = menuItems.find(candidate => candidate.id === itemId);
  if (!item) return;
  menuDetailItemId = itemId;
  menuDetailOpener = opener;
  populateMenuDetail(item);
  menuDetail.showModal();
  document.body.classList.add("is-locked");
}

menuGrid.addEventListener("click", event => {
  const card = event.target.closest(".menu-card");
  if (card) openMenuDetail(card.dataset.itemId, card);
});

menuGrid.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest(".menu-card");
  if (!card) return;
  event.preventDefault();
  openMenuDetail(card.dataset.itemId, card);
});

menuDetailOptions.addEventListener("change", () => {
  const item = menuItems.find(candidate => candidate.id === menuDetailItemId);
  if (item) updateCustomizedPrice(item);
});

document.getElementById("menuDetailClose").addEventListener("click", () => menuDetail.close());
menuDetail.addEventListener("click", event => { if (event.target === menuDetail) menuDetail.close(); });
menuDetail.addEventListener("close", () => {
  document.body.classList.remove("is-locked");
  menuDetailOpener?.focus({ preventScroll: true });
  menuDetailItemId = null;
});

// Shopping cart and four-step WhatsApp checkout. The browser stores the draft;
// final submission remains customer-controlled until production order storage is connected.
const CART_STORAGE_KEY = "khan-cart-session-v2";
const CUSTOMER_STORAGE_KEY = "khan-customer-v1";
// Discard persistent drafts left by earlier visits on a shared browser.
for (const key of ["khan-cart-v1"]) {
  try { localStorage.removeItem(key); } catch (_) { /* storage may be unavailable */ }
}
const RESTAURANT_WHATSAPP = "201155075861";
const cartDialog = document.getElementById("cartDialog");
const cartTrigger = document.getElementById("cartTrigger");
const cartCount = document.getElementById("cartCount");
const cartItems = document.getElementById("cartItems");
const cartEmpty = document.getElementById("cartEmpty");
const cartTotal = document.getElementById("cartTotal");
const cartFoot = document.getElementById("cartFoot");
const checkoutBack = document.getElementById("checkoutBack");
const checkoutNext = document.getElementById("checkoutNext");
const checkoutError = document.getElementById("checkoutError");
const confirmError = document.getElementById("confirmError");
const deliveryFields = document.getElementById("deliveryFields");
const pickupFields = document.getElementById("pickupFields");
const deliveryFeeNote = document.getElementById("deliveryFeeNote");
const menuItemNote = document.getElementById("menuItemNote");
let checkoutStep = 1;
let cart = readStoredJSON(CART_STORAGE_KEY, []);
cart = sanitizeCart(cart);

function sanitizeCart(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(line => line && typeof line === "object"
    && typeof line.signature === "string"
    && typeof line.name === "string" && typeof line.arabic === "string"
    && typeof line.image === "string"
    && Number.isFinite(line.unitPrice) && line.unitPrice > 0
    && Number.isSafeInteger(line.quantity) && line.quantity > 0
    && Array.isArray(line.selections) && line.selections.every(selection =>
      selection && typeof selection.label === "string" && typeof selection.labelAr === "string"))
    .map(line => ({ ...line, note: typeof line.note === "string" ? line.note : "" }));
}

function readStoredJSON(key, fallback) {
  try {
    const storage = key === CUSTOMER_STORAGE_KEY ? localStorage : sessionStorage;
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch (_) { return fallback; }
}

function saveCart() {
  try { sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch (_) { /* storage is optional */ }
}

function cartQuantity() { return cart.reduce((sum, line) => sum + line.quantity, 0); }
function cartSubtotal() { return cart.reduce((sum, line) => sum + (line.unitPrice * line.quantity), 0); }

function collectSelection(item) {
  let unitPrice = Number.isFinite(item.price) ? item.price : 0;
  let additions = 0;
  const selections = [];
  menuDetailOptions.querySelectorAll("input:checked").forEach(input => {
    if (input.value === "none") return;
    const group = item.customizationGroups?.[Number(input.dataset.groupIndex)];
    const value = group?.values?.find(option => String(option.id) === input.value);
    if (!group || !value) return;
    const price = Number(value.price) || 0;
    if (group.overridePrice) unitPrice = price;
    else additions += price;
    selections.push({
      group: group.label, groupAr: group.labelAr,
      label: value.label, labelAr: value.labelAr,
      price, overridePrice: Boolean(group.overridePrice)
    });
  });
  return { selections, unitPrice: unitPrice + additions };
}

function addCurrentItemToCart() {
  const item = menuItems.find(candidate => candidate.id === menuDetailItemId);
  if (!item) return;
  const missingIndex = (item.customizationGroups || []).findIndex((group, index) =>
    group.required && !Array.from(menuDetailOptions.querySelectorAll("input:checked"))
      .some(input => Number(input.dataset.groupIndex) === index && input.value !== "none"));
  if (missingIndex !== -1) {
    menuDetailPriceLabel.textContent = currentLanguage === "ar"
      ? "اختر الإضافات المطلوبة أولًا" : "Please select all required options first";
    menuDetailOptions.querySelectorAll("fieldset")[missingIndex]?.querySelector("input")?.focus();
    return;
  }
  const { selections, unitPrice } = collectSelection(item);
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    menuDetailPriceLabel.textContent = currentLanguage === "ar" ? "لا يمكن طلب هذا الصنف حاليًا" : "This item cannot be ordered right now";
    return;
  }
  const note = menuItemNote.value.trim();
  const signature = JSON.stringify([item.id, selections.map(selection => [selection.group, selection.label]), note]);
  const existing = cart.find(line => line.signature === signature);
  if (existing) {
    existing.quantity += 1;
    existing.unitPrice = unitPrice;
  }
  else cart.push({
    signature, itemId: item.id, name: item.name, arabic: item.arabic, image: item.image,
    unitPrice, selections, note, quantity: 1
  });
  saveCart();
  renderCart();
  menuDetail.close();
  window.setTimeout(() => openCart(1), 0);
}

function cartLineMarkup(line, index) {
  const isArabic = currentLanguage === "ar";
  const name = isArabic ? line.arabic : line.name;
  const selections = line.selections.map(selection => isArabic ? selection.labelAr : selection.label).filter(Boolean).join("، ");
  const meta = [selections, line.note ? `${isArabic ? "ملاحظة" : "Note"}: ${line.note}` : ""].filter(Boolean).join(" · ");
  return `<article class="cart-line" data-cart-index="${index}">
    <img src="${escapeHTML(line.image)}" alt="" width="72" height="72">
    <div class="cart-line-copy">
      <div class="cart-line-title"><b>${escapeHTML(name)}</b><strong>${formatCurrency(line.unitPrice * line.quantity)}</strong></div>
      ${meta ? `<p class="cart-line-meta">${escapeHTML(meta)}</p>` : ""}
      <div class="cart-line-actions">
        <div class="quantity-control" aria-label="${isArabic ? "الكمية" : "Quantity"}"><button type="button" data-cart-action="decrease" aria-label="${isArabic ? "تقليل الكمية" : "Decrease quantity"}">−</button><span>${line.quantity}</span><button type="button" data-cart-action="increase" aria-label="${isArabic ? "زيادة الكمية" : "Increase quantity"}">+</button></div>
        <button class="cart-remove" type="button" data-cart-action="remove">${isArabic ? "حذف" : "Remove"}</button>
      </div>
    </div>
  </article>`;
}

function renderCart() {
  if (!cartItems) return;
  cartCount.textContent = String(cartQuantity());
  cartItems.innerHTML = cart.map(cartLineMarkup).join("");
  const empty = cart.length === 0;
  cartEmpty.hidden = !empty;
  document.getElementById("orderNote").hidden = empty;
  document.querySelector(".order-note").hidden = empty;
  cartTotal.textContent = formatCurrency(cartSubtotal());
  deliveryFeeNote.textContent = document.querySelector('input[name="fulfilment"]:checked')?.value === "delivery"
    ? (currentLanguage === "ar" ? "رسوم التوصيل يؤكدها المطعم" : "Delivery fee confirmed by restaurant") : "";
  if (checkoutStep === 4) renderOrderReview();
}

function setCheckoutStep(step) {
  resetOrderThanks();
  checkoutStep = Math.max(1, Math.min(4, step));
  document.querySelectorAll(".checkout-panel").forEach(panel => { panel.hidden = Number(panel.dataset.panel) !== checkoutStep; });
  document.getElementById("checkoutSuccess").hidden = true;
  cartFoot.hidden = false;
  document.querySelectorAll("#checkoutProgress li").forEach(item => {
    const number = Number(item.dataset.step);
    item.classList.toggle("is-active", number === checkoutStep);
    item.classList.toggle("is-done", number < checkoutStep);
  });
  checkoutBack.hidden = checkoutStep === 1;
  checkoutNext.textContent = checkoutStep === 4
    ? (currentLanguage === "ar" ? "تأكيد وفتح واتساب" : "Confirm & open WhatsApp")
    : (currentLanguage === "ar" ? "متابعة" : "Continue");
  checkoutError.hidden = true;
  confirmError.hidden = true;
  if (checkoutStep === 4) renderOrderReview();
}

function openCart(step = checkoutStep) {
  setCheckoutStep(step);
  if (!cartDialog.open) cartDialog.showModal();
  document.body.classList.add("is-locked");
}

function selectedFulfilment() { return document.querySelector('input[name="fulfilment"]:checked')?.value || "pickup"; }
function selectedPayment() { return document.querySelector('input[name="payment"]:checked')?.value || "Cash"; }

function customerData() {
  return {
    name: document.getElementById("customerName").value.trim(),
    phone: document.getElementById("customerPhone").value.trim(),
    fulfilment: selectedFulfilment(), branch: document.getElementById("pickupBranch").value,
    pickupTime: pickupTimeLabel(),
    area: document.getElementById("deliveryArea").value.trim(), street: document.getElementById("deliveryStreet").value.trim(),
    floor: document.getElementById("deliveryFloor").value.trim(), apartment: document.getElementById("deliveryApartment").value.trim(),
    landmark: document.getElementById("deliveryLandmark").value.trim(), map: document.getElementById("deliveryMap").value.trim(),
    payment: selectedPayment(), orderNote: document.getElementById("orderNote").value.trim()
  };
}

function saveCustomerDraft() {
  const { orderNote, pickupTime, ...details } = customerData();
  try { localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(details)); } catch (_) { /* optional */ }
}

function validEgyptianPhone(value) {
  const digits = value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
    .replace(/\D/g, "").replace(/^0020/, "0").replace(/^20/, "0");
  return /^01[0125]\d{8}$/.test(digits);
}

function validateDetails() {
  const data = customerData();
  let message = "";
  if (!data.name) message = currentLanguage === "ar" ? "اكتب اسمك من فضلك." : "Please enter your name.";
  else if (!validEgyptianPhone(data.phone)) message = currentLanguage === "ar" ? "اكتب رقم موبايل مصري صحيحًا من 11 رقمًا." : "Enter a valid 11-digit Egyptian mobile number.";
  else if (data.fulfilment === "delivery" && (!data.area || !data.street)) message = currentLanguage === "ar" ? "اكتب المنطقة والشارع ورقم العمارة للتوصيل." : "Enter the delivery area, street, and building number.";
  else if (pickupScheduleInvalid()) message = currentLanguage === "ar" ? "اختر تاريخ ووقت استلام قادمًا بتوقيت القاهرة." : "Choose a future pickup date and time in Cairo time.";
  checkoutError.textContent = message;
  checkoutError.hidden = !message;
  if (!message) saveCustomerDraft();
  return !message;
}

function cairoLocalMinute(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const value = type => parts.find(part => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

function pickupScheduleInvalid() {
  if (selectedFulfilment() !== "pickup" || document.getElementById("pickupTime").value !== "scheduled") return false;
  const input = document.getElementById("pickupDateTime");
  return !input.value || !input.validity.valid || input.value <= cairoLocalMinute();
}

function pickupTimeLabel() {
  const value = document.getElementById("pickupTime").value;
  if (value !== "scheduled") return value;
  const date = document.getElementById("pickupDateTime").value.replace("T", " ");
  return `${date} (${currentLanguage === "ar" ? "بتوقيت القاهرة — بانتظار تأكيد المطعم" : "Cairo time — subject to restaurant confirmation"})`;
}

function updatePickupSchedule() {
  const scheduled = document.getElementById("pickupTime").value === "scheduled";
  document.getElementById("pickupScheduleField").hidden = !scheduled;
  document.getElementById("pickupDateTime").min = cairoLocalMinute();
}

function isRestaurantOpenNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const time = Number(parts.find(part => part.type === "hour").value) * 60 + Number(parts.find(part => part.type === "minute").value);
  const day = parts.find(part => part.type === "weekday").value.toLowerCase();
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const previousDay = days[(days.indexOf(day) + 6) % 7];
  const hours = officialBranchInfo?.working_hours || officialBranchInfo?.workingHours;
  // Retain the last verified daily schedule until live branch information arrives.
  if (!Array.isArray(hours) || !hours.length) return time >= 9 * 60 || time < 4 * 60;
  return hours.some(entry => {
    const entryDay = String(entry.day).toLowerCase();
    if (entryDay !== day && entryDay !== previousDay) return false;
    if (Number(entry.is_open_24_hours) === 1) return entryDay === day;
    const parse = value => {
      const match = /^(\d{2}):(\d{2})/.exec(String(value || ""));
      return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
    };
    const from = parse(entry.from), to = parse(entry.to);
    if (!Number.isFinite(from) || !Number.isFinite(to)) return false;
    if (from > to) return entryDay === day ? time >= from : time < to;
    return entryDay === day && time >= from && time < to;
  });
}

function renderOrderReview() {
  const data = customerData();
  const isArabic = currentLanguage === "ar";
  const list = cart.map(line => {
    const name = isArabic ? line.arabic : line.name;
    const extras = line.selections.map(selection => isArabic ? selection.labelAr : selection.label).filter(Boolean).join("، ");
    return `<li><b>${line.quantity} × ${escapeHTML(name)}</b> — ${formatCurrency(line.unitPrice * line.quantity)}${extras ? `<br><small>${escapeHTML(extras)}</small>` : ""}</li>`;
  }).join("");
  const deliveryAddress = [data.area, data.street, data.floor && `${isArabic ? "الدور" : "Floor"} ${data.floor}`, data.apartment && `${isArabic ? "شقة" : "Apt"} ${data.apartment}`, data.landmark].filter(Boolean).join("، ");
  document.getElementById("orderReview").innerHTML = `
    <div class="review-block"><h3>${isArabic ? "الطلب" : "Order"}</h3><ul>${list}</ul></div>
    <div class="review-block"><h3>${isArabic ? "الاستلام" : "Fulfilment"}</h3><p>${data.fulfilment === "delivery" ? (isArabic ? `توصيل: ${escapeHTML(deliveryAddress)}` : `Delivery: ${escapeHTML(deliveryAddress)}`) : (isArabic ? `استلام من ${escapeHTML(data.branch)} — ${escapeHTML(data.pickupTime)}` : `Pickup from ${escapeHTML(data.branch)} — ${escapeHTML(data.pickupTime)}`)}</p></div>
    <div class="review-block"><h3>${isArabic ? "العميل والدفع" : "Customer & payment"}</h3><p>${escapeHTML(data.name)} · ${escapeHTML(data.phone)}<br>${escapeHTML(data.payment)}</p></div>
    <div class="review-total"><span>${isArabic ? "إجمالي الأصناف" : "Items total"}</span><strong>${formatCurrency(cartSubtotal())}</strong></div>
    ${data.fulfilment === "delivery" ? `<p class="hours-notice">${isArabic ? "رسوم التوصيل والإجمالي النهائي يؤكدهما المطعم على واتساب." : "The restaurant confirms the delivery fee and final total on WhatsApp."}</p>` : ""}`;
}

function createOrderNumber() {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => alphabet[byte & 31]).join("");
}

function buildWhatsAppMessage(orderNumber) {
  const data = customerData();
  const isArabic = true;
  const formatArabicCurrency = amount => `${new Intl.NumberFormat("ar-EG", {maximumFractionDigits: 2}).format(amount)} ج.م`;
  const payment = data.payment === "Card on collection" ? "فيزا" : "نقدًا";
  const branch = data.branch === "Banafseg, First Settlement" ? "البنفسج، التجمع الأول" : data.branch;
  const pickupTime = data.pickupTime
    .replace("As soon as possible", "في أقرب وقت").replace(/In (30|45|60) minutes/g, "بعد $1 دقيقة")
    .replace("Cairo time — subject to restaurant confirmation", "بتوقيت القاهرة — بانتظار تأكيد المطعم");
  const lines = cart.map(line => {
    const name = isArabic ? line.arabic : line.name;
    const extras = line.selections.map(selection => isArabic ? selection.labelAr : selection.label).filter(Boolean).join("، ");
    return `- ${line.quantity} × ${name}${extras ? ` (${extras})` : ""} = ${formatArabicCurrency(line.unitPrice * line.quantity)}${line.note ? `\n  ${isArabic ? "ملاحظة" : "Note"}: ${line.note}` : ""}`;
  }).join("\n");
  const address = [data.area, data.street, data.floor && `${isArabic ? "الدور" : "Floor"} ${data.floor}`, data.apartment && `${isArabic ? "شقة" : "Apt"} ${data.apartment}`, data.landmark].filter(Boolean).join("، ");
  const now = new Intl.DateTimeFormat(isArabic ? "ar-EG" : "en-EG", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }).format(new Date());
  return `🔔 طلب جديد #${orderNumber}\n📦 النوع: ${data.fulfilment === "delivery" ? "توصيل 🛵" : "استلام من المطعم 🏪"}\n${data.fulfilment === "delivery" ? `📍 العنوان: ${address}\n${data.map ? `🗺️ الموقع: ${data.map}\n` : ""}🚚 رسوم التوصيل: يؤكدها المطعم\n` : `🏬 الفرع: ${branch}\n🕐 وقت الاستلام: ${pickupTime}\n`}👤 الاسم: ${data.name}\n📞 الموبايل: ${data.phone}\n🍽️ الطلب:\n${lines}\n${data.orderNote ? `📝 ملاحظات الطلب: ${data.orderNote}\n` : ""}💰 إجمالي الأصناف: ${formatArabicCurrency(cartSubtotal())}\n💳 وسيلة الدفع: ${payment}\n🕐 وقت الطلب: ${now}\n\nيرجى تأكيد الطلب${data.fulfilment === "delivery" ? " ورسوم التوصيل والإجمالي النهائي" : " ووقت الاستلام"}.`;
}

function confirmOrder() {
  if (!cart.length) return;
  if (pickupScheduleInvalid()) {
    setCheckoutStep(2);
    validateDetails();
    return;
  }
  if (!document.getElementById("confirmAccuracy").checked) {
    confirmError.textContent = currentLanguage === "ar" ? "أكد أنك راجعت الطلب وبيانات التواصل." : "Please confirm that you reviewed the order and contact details.";
    confirmError.hidden = false;
    return;
  }
  if (!isRestaurantOpenNow()) {
    confirmError.textContent = currentLanguage === "ar" ? "المطعم مغلق الآن. راجع مواعيد العمل المعروضة في الموقع." : "The restaurant is currently closed. Please check the opening hours shown on the website.";
    confirmError.hidden = false;
    return;
  }
  checkoutNext.disabled = true;
  const orderNumber = createOrderNumber();
  const url = `https://wa.me/${RESTAURANT_WHATSAPP}?text=${encodeURIComponent(buildWhatsAppMessage(orderNumber))}`;
  const link = document.getElementById("whatsappOrderLink");
  link.href = url;
  link.textContent = currentLanguage === "ar" ? "فتح واتساب وإرسال الطلب" : "Open WhatsApp and send order";
  document.getElementById("successOrderNumber").textContent = currentLanguage === "ar" ? `رقم الطلب: ${orderNumber}` : `Order number: ${orderNumber}`;
  document.querySelectorAll(".checkout-panel").forEach(panel => { panel.hidden = true; });
  document.getElementById("checkoutSuccess").hidden = false;
  cartFoot.hidden = true;
  checkoutNext.disabled = false;
  clearSubmittedDraft();
  window.location.assign(url);
}

function clearSubmittedDraft() {
  cart = [];
  try {
    sessionStorage.removeItem(CART_STORAGE_KEY);
  } catch (_) { /* the in-memory draft is still cleared */ }
  document.querySelectorAll("#orderNote, #menuItemNote")
    .forEach(input => { input.value = ""; });
  document.getElementById("pickupTime").value = "As soon as possible";
  document.getElementById("pickupDateTime").value = "";
  updatePickupSchedule();
  saveCustomerDraft();
  document.getElementById("confirmAccuracy").checked = false;
  document.getElementById("orderReview").replaceChildren();
  checkoutStep = 1;
  renderCart();
}

function updateFulfilmentFields() {
  const delivery = selectedFulfilment() === "delivery";
  deliveryFields.hidden = !delivery;
  pickupFields.hidden = delivery;
  document.querySelector('input[name="payment"][value="Card on collection"]').closest("label").hidden = delivery;
  if (delivery && selectedPayment() === "Card on collection") document.querySelector('input[name="payment"][value="Cash"]').checked = true;
  renderCart();
}

let orderThanksTimer = null;
function resetOrderThanks() {
  window.clearTimeout(orderThanksTimer);
  orderThanksTimer = null;
  document.getElementById("orderThanks").hidden = true;
  cartDialog.classList.remove("is-thanking");
}

function showOrderThanks() {
  if (document.getElementById("checkoutSuccess").hidden) return;
  resetOrderThanks();
  const ar = currentLanguage === "ar";
  document.getElementById("orderThanksTitle").textContent = ar
    ? "شكرًا لطلبك من مطعمنا" : "Thank you for ordering from our restaurant!";
  document.getElementById("orderThanksMessage").textContent = ar
    ? "نتمنى لك وجبة سعيدة" : "We wish you a delicious meal.";
  document.getElementById("checkoutSuccess").hidden = true;
  document.getElementById("orderThanks").hidden = false;
  cartDialog.classList.add("is-thanking");
  orderThanksTimer = window.setTimeout(() => cartDialog.close(), 4000);
}

function updateCartLanguage() {
  if (!cartDialog) return;
  const ar = currentLanguage === "ar";
  cartTrigger.setAttribute("aria-label", ar ? "فتح عربة التسوق" : "Open shopping cart");
  cartTrigger.querySelector(".cart-trigger-label").textContent = ar ? "السلة" : "Cart";
  document.querySelector("#cartTitle").textContent = ar ? "عربة التسوق" : "Your cart";
  document.querySelector(".cart-head .eyebrow").textContent = ar ? "طلب أونلاين" : "Online order";
  document.getElementById("cartClose").setAttribute("aria-label", ar ? "إغلاق عربة التسوق" : "Close shopping cart");
  const progress = ar ? ["السلة", "البيانات", "الدفع", "التأكيد"] : ["Cart", "Details", "Payment", "Confirm"];
  document.querySelectorAll("#checkoutProgress b").forEach((element, index) => { element.textContent = progress[index]; });
  document.getElementById("checkoutProgress").setAttribute("aria-label", ar ? "خطوات إتمام الطلب" : "Checkout progress");
  checkoutBack.textContent = ar ? "رجوع" : "Back";
  document.getElementById("cartAddMore").textContent = ar ? "إضافة طلب آخر" : "Add more items";
  document.getElementById("menuAddToCart").textContent = ar ? "أضف للسلة" : "Add to cart";
  document.querySelector(".item-note > span").textContent = ar ? "طلب خاص" : "Special request";
  menuItemNote.placeholder = ar ? "مثال: بدون بصل" : "For example: no onions";
  document.querySelector("#cartEmpty h3").textContent = ar ? "السلة فارغة" : "Your cart is empty";
  document.querySelector("#cartEmpty p").textContent = ar ? "اختر طبقًا من المنيو لبدء طلبك." : "Choose a dish from the menu to begin your order.";
  document.getElementById("cartBrowse").textContent = ar ? "تصفح المنيو" : "Browse menu";
  document.querySelector(".order-note > span").textContent = ar ? "ملاحظات الطلب" : "Order notes";
  document.getElementById("orderNote").placeholder = ar ? "أي شيء يجب أن يعرفه المطعم؟" : "Anything the restaurant should know?";
  document.querySelector(".fulfilment-choice legend").textContent = ar ? "كيف تريد استلام طلبك؟" : "How would you like your order?";
  const fulfilmentLabels = document.querySelectorAll(".fulfilment-choice label");
  fulfilmentLabels[0].querySelector("b").textContent = ar ? "استلام من المطعم" : "Pickup";
  fulfilmentLabels[0].querySelector("small").textContent = ar ? "الاستلام من فرع البنفسج" : "Collect from Banafseg branch";
  fulfilmentLabels[1].querySelector("b").textContent = ar ? "توصيل" : "Delivery";
  fulfilmentLabels[1].querySelector("small").textContent = ar ? "الرسوم يؤكدها المطعم" : "Fee confirmed by the restaurant";
  const fieldLabels = ar
    ? ["الاسم", "رقم الموبايل المصري", "الفرع", "وقت الاستلام", "المنطقة", "الشارع ورقم العمارة", "الدور", "الشقة", "علامة مميزة", "رابط Google Maps (اختياري)"]
    : ["Name", "Egyptian mobile number", "Branch", "Pickup time", "Area", "Street and building", "Floor", "Apartment", "Landmark", "Google Maps link (optional)"];
  document.querySelectorAll(".checkout-fields label > span").forEach((element, index) => { element.textContent = fieldLabels[index]; });
  document.getElementById("deliveryArea").placeholder = ar ? "المنطقة / الحي" : "Area / district";
  document.getElementById("deliveryStreet").placeholder = ar ? "الشارع، رقم العمارة" : "Street, building number";
  const pickupOptions = document.getElementById("pickupTime").options;
  [
    ar ? "في أقرب وقت" : "As soon as possible",
    ar ? "خلال ٣٠ دقيقة" : "In 30 minutes",
    ar ? "خلال ٤٥ دقيقة" : "In 45 minutes",
    ar ? "خلال ٦٠ دقيقة" : "In 60 minutes",
    ar ? "اختار اليوم والساعة" : "Choose a date and time"
  ].forEach((label, index) => { if (pickupOptions[index]) pickupOptions[index].textContent = label; });
  document.getElementById("pickupScheduleLabel").textContent = ar ? "تاريخ ووقت الاستلام (بتوقيت القاهرة)" : "Pickup date and time (Cairo time)";
  document.getElementById("pickupScheduleNote").textContent = ar ? "الموعد الذي تختاره يخضع لتأكيد المطعم." : "Requested time is subject to restaurant confirmation.";
  document.getElementById("hoursNotice").textContent = ar ? "تُستقبل الطلبات خلال مواعيد عمل المطعم المعروضة في الموقع." : "Orders are accepted during the restaurant opening hours shown on the website.";
  document.querySelector(".payment-choice legend").textContent = ar ? "طريقة الدفع" : "Payment method";
  const paymentLabels = document.querySelectorAll(".payment-choice label");
  paymentLabels[0].querySelector("b").textContent = ar ? "نقدًا" : "Cash";
  paymentLabels[0].querySelector("small").textContent = ar ? "الدفع عند التوصيل أو الاستلام" : "Pay on delivery or pickup";
  paymentLabels[1].querySelector("b").textContent = ar ? "بطاقة في المطعم" : "Card at the restaurant";
  paymentLabels[1].querySelector("small").textContent = ar ? "للاستلام فقط وبعد التأكيد" : "Available for pickup only; confirmation required";
  document.querySelector(".checkout-safety b").textContent = ar ? "لا نجمع بيانات بطاقات على الموقع." : "No online card details are collected.";
  document.querySelector(".checkout-safety p").textContent = ar ? "يؤكد المطعم التوفر ورسوم التوصيل وطريقة الدفع عبر واتساب." : "The restaurant confirms availability, delivery fee, and payment method on WhatsApp.";
  document.querySelector(".confirm-check span").textContent = ar ? "راجعت الطلب وبيانات التواصل." : "I checked my order and contact details.";
  document.querySelector(".privacy-note").textContent = ar ? "تُحفظ بيانات التواصل على متصفحك لتسهيل الطلب القادم. تُفرّغ السلة عند تأكيد وفتح واتساب؛ يجب إرسال الرسالة ليصل الطلب للمطعم." : "Contact details are saved in your browser for your next order. The cart clears when you confirm and open WhatsApp; send the message for the restaurant to receive your order.";
  document.querySelector("#checkoutSuccess .eyebrow").textContent = ar ? "الطلب جاهز للإرسال" : "Order prepared";
  document.querySelector("#checkoutSuccess h3").textContent = ar ? "أرسله إلى المطعم" : "Send it to the restaurant";
  document.getElementById("orderSentButton").textContent = ar ? "أرسلت الطلب على واتساب" : "I sent the order on WhatsApp";
  document.querySelectorAll("#checkoutSuccess p")[2].textContent = ar ? "لا يصل الطلب إلى المطعم حتى تضغط إرسال في واتساب ويؤكده المطعم." : "Your order is not received until you press Send in WhatsApp and the restaurant confirms it.";
  document.querySelector(".cart-total > span").textContent = ar ? "الإجمالي" : "Total";
  setCheckoutStep(checkoutStep);
}

document.getElementById("menuAddToCart").addEventListener("click", addCurrentItemToCart);
cartTrigger.addEventListener("click", () => openCart(1));
function continueShopping() {
  cartDialog.close();
  document.body.classList.remove("is-locked");
  chooseCategory(state.category, true);
}
document.getElementById("cartAddMore").addEventListener("click", continueShopping);

document.getElementById("cartClose").addEventListener("click", () => cartDialog.close());
document.getElementById("cartBrowse").addEventListener("click", () => { cartDialog.close(); document.getElementById("menu").scrollIntoView({ behavior: "smooth" }); });
cartDialog.addEventListener("click", event => { if (event.target === cartDialog) cartDialog.close(); });
cartDialog.addEventListener("close", () => {
  document.body.classList.remove("is-locked");
  resetOrderThanks();
});
document.getElementById("orderSentButton").addEventListener("click", showOrderThanks);
cartItems.addEventListener("click", event => {
  const button = event.target.closest("button[data-cart-action]");
  const lineElement = event.target.closest("[data-cart-index]");
  if (!button || !lineElement) return;
  const index = Number(lineElement.dataset.cartIndex);
  const action = button.dataset.cartAction;
  if (!cart[index]) return;
  if (action === "increase") cart[index].quantity += 1;
  if (action === "decrease") cart[index].quantity -= 1;
  if (action === "remove" || cart[index].quantity <= 0) cart.splice(index, 1);
  saveCart(); renderCart();
});
document.querySelectorAll('input[name="fulfilment"]').forEach(input => input.addEventListener("change", updateFulfilmentFields));
document.getElementById("pickupTime").addEventListener("change", updatePickupSchedule);
document.getElementById("pickupDateTime").addEventListener("focus", updatePickupSchedule);
document.querySelectorAll("#customerName, #customerPhone, #pickupBranch, #pickupTime, #deliveryArea, #deliveryStreet, #deliveryFloor, #deliveryApartment, #deliveryLandmark, #deliveryMap, #orderNote").forEach(input => input.addEventListener("change", saveCustomerDraft));
checkoutBack.addEventListener("click", () => setCheckoutStep(checkoutStep - 1));
checkoutNext.addEventListener("click", () => {
  if (checkoutStep === 1) {
    if (!cart.length) return;
    setCheckoutStep(2);
  } else if (checkoutStep === 2) {
    if (validateDetails()) setCheckoutStep(3);
  } else if (checkoutStep === 3) setCheckoutStep(4);
  else confirmOrder();
});

const savedCustomer = readStoredJSON(CUSTOMER_STORAGE_KEY, {});
Object.entries({ customerName: savedCustomer.name, customerPhone: savedCustomer.phone, deliveryArea: savedCustomer.area, deliveryStreet: savedCustomer.street, deliveryFloor: savedCustomer.floor, deliveryApartment: savedCustomer.apartment, deliveryLandmark: savedCustomer.landmark, deliveryMap: savedCustomer.map }).forEach(([id, value]) => {
  if (value && document.getElementById(id)) document.getElementById(id).value = value;
});
if (["pickup", "delivery"].includes(savedCustomer.fulfilment)) {
  const input = document.querySelector(`input[name="fulfilment"][value="${savedCustomer.fulfilment}"]`);
  if (input) input.checked = true;
}
updateFulfilmentFields();

document.querySelectorAll("[data-category-link]").forEach(button => {
  button.addEventListener("click", () => chooseCategory(button.dataset.categoryLink, true));
});

// Mobile navigation: Escape, focus wrapping, and focus restoration are supported.
let navReturnFocus = null;
let navHideTimer = null;

function openMobileNav() {
  if (desktopMedia.matches) return;
  window.clearTimeout(navHideTimer);
  navReturnFocus = document.activeElement;
  mobileNav.hidden = false;
  document.body.classList.add("is-locked");
  siteHeader.classList.add("is-open");
  menuToggle.setAttribute("aria-expanded", "true");
  menuToggle.setAttribute("aria-label", currentLanguage === "ar" ? "إغلاق قائمة التنقل" : "Close navigation");
  requestAnimationFrame(() => {
    mobileNav.classList.add("is-open");
    mobileNav.querySelector("a")?.focus({ preventScroll: true });
  });
}

function closeMobileNav(restoreFocus = true) {
  if (mobileNav.hidden) return;
  window.clearTimeout(navHideTimer);
  mobileNav.classList.remove("is-open");
  siteHeader.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", currentLanguage === "ar" ? "فتح قائمة التنقل" : "Open navigation");
  document.body.classList.remove("is-locked");
  navHideTimer = window.setTimeout(() => { mobileNav.hidden = true; }, prefersReducedMotion.matches ? 0 : 250);
  if (restoreFocus && navReturnFocus instanceof HTMLElement) navReturnFocus.focus({ preventScroll: true });
}

menuToggle.addEventListener("click", () => {
  if (menuToggle.getAttribute("aria-expanded") === "true") closeMobileNav();
  else openMobileNav();
});

mobileNav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => closeMobileNav(false)));
desktopMedia.addEventListener("change", event => { if (event.matches) closeMobileNav(false); });

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !mobileNav.hidden) {
    event.preventDefault();
    closeMobileNav();
    return;
  }
  if (event.key !== "Tab" || mobileNav.hidden || desktopMedia.matches) return;
  const focusable = [menuToggle, ...mobileNav.querySelectorAll("a[href], button:not([disabled])")];
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

// Lazy Facebook Reel player: preload near the section, autoplay muted at 50%,
// pause off-screen, and retain explicit play/sound/fallback controls.
const reelShowcase = document.getElementById("facebookReel");
const reelPoster = document.getElementById("reelPoster");
const reelPlay = document.getElementById("reelPlay");
const reelSound = document.getElementById("reelSound");
const reelFallback = document.getElementById("reelFallback");
let facebookReelPlayer = null;
let reelInView = false;
let reelSdkRequested = false;
let reelFallbackTimer = null;

function updateReelLabels() {
  if (!reelShowcase) return;
  const isArabic = currentLanguage === "ar";
  const soundOn = reelSound.getAttribute("aria-pressed") === "true";
  const soundLabel = soundOn
    ? (isArabic ? "كتم الصوت" : "Turn sound off")
    : (isArabic ? "تشغيل الصوت" : "Turn sound on");
  reelSound.setAttribute("aria-label", soundLabel);
  reelSound.querySelector("span").textContent = soundLabel;
  reelPlay.setAttribute("aria-label", isArabic ? "تشغيل الفيديو" : "Play video");
  reelShowcase.querySelector(".reel-frame").setAttribute("aria-label", isArabic ? "ريل خان الحرير على فيسبوك" : "Khan Al Harir Facebook reel");
  reelFallback.firstChild.nodeValue = isArabic ? "شاهد على فيسبوك " : "Watch on Facebook ";
}

function showReelFallback() {
  if (facebookReelPlayer) return;
  reelPoster.querySelector("span").textContent = currentLanguage === "ar" ? "تعذر تحميل الريل هنا" : "The reel could not load here";
  reelPoster.classList.add("has-error");
  reelFallback.hidden = false;
  reelPlay.hidden = true;
}

function tryReelPlayback() {
  if (!facebookReelPlayer || !reelInView) return;
  try {
    facebookReelPlayer.mute();
    reelSound.setAttribute("aria-pressed", "false");
    updateReelLabels();
    const result = facebookReelPlayer.play();
    reelPlay.hidden = true;
    if (result && typeof result.catch === "function") result.catch(() => { reelPlay.hidden = false; });
  } catch (_) {
    reelPlay.hidden = false;
  }
}

function connectFacebookReel(message) {
  if (message?.type !== "video" || facebookReelPlayer) return;
  facebookReelPlayer = message.instance;
  window.clearTimeout(reelFallbackTimer);
  reelShowcase.classList.add("is-ready");
  reelSound.hidden = false;
  reelFallback.hidden = true;
  try {
    facebookReelPlayer.subscribe("startedPlaying", () => { reelPlay.hidden = true; });
    facebookReelPlayer.subscribe("paused", () => { if (reelInView) reelPlay.hidden = false; });
  } catch (_) { /* older player versions may not expose instance events */ }
  tryReelPlayback();
}

function loadFacebookReel() {
  if (reelSdkRequested || !reelShowcase) return;
  reelSdkRequested = true;
  window.fbAsyncInit = function facebookReady() {
    window.FB.init({ xfbml: false, version: "v24.0" });
    window.FB.Event.subscribe("xfbml.ready", connectFacebookReel);
    window.FB.XFBML.parse(reelShowcase);
  };
  const sdk = document.createElement("script");
  sdk.id = "facebook-jssdk";
  sdk.async = true;
  sdk.defer = true;
  sdk.crossOrigin = "anonymous";
  sdk.src = `https://connect.facebook.net/${currentLanguage === "ar" ? "ar_AR" : "en_US"}/sdk.js`;
  sdk.onerror = showReelFallback;
  document.head.appendChild(sdk);
  reelFallbackTimer = window.setTimeout(showReelFallback, 15000);
}

if (reelShowcase && "IntersectionObserver" in window) {
  const reelPreloader = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    loadFacebookReel();
    reelPreloader.disconnect();
  }, { rootMargin: "600px 0px", threshold: 0.01 });
  reelPreloader.observe(reelShowcase);

  const reelVisibility = new IntersectionObserver(entries => {
    const entry = entries[0];
    reelInView = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.5);
    if (reelInView) tryReelPlayback();
    else if (facebookReelPlayer) {
      try { facebookReelPlayer.pause(); } catch (_) { /* player may still be initializing */ }
    }
  }, { threshold: [0, 0.5, 0.75] });
  reelVisibility.observe(reelShowcase);
} else if (reelShowcase) {
  loadFacebookReel();
}

reelPlay?.addEventListener("click", () => {
  if (!facebookReelPlayer) { showReelFallback(); return; }
  try {
    const result = facebookReelPlayer.play();
    reelPlay.hidden = true;
    if (result && typeof result.catch === "function") result.catch(() => { reelPlay.hidden = false; });
  } catch (_) { reelPlay.hidden = false; }
});

reelSound?.addEventListener("click", () => {
  if (!facebookReelPlayer) return;
  const turnOn = reelSound.getAttribute("aria-pressed") !== "true";
  try {
    if (turnOn) facebookReelPlayer.unmute();
    else facebookReelPlayer.mute();
    reelSound.setAttribute("aria-pressed", String(turnOn));
    updateReelLabels();
  } catch (_) { /* controls stay muted when the player blocks sound */ }
});

// Native dialog gallery with wraparound previous/next controls.
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxCaption = document.getElementById("lightboxCaption");
const galleryItems = [...document.querySelectorAll(".gallery-item")];
let galleryIndex = 0;
let galleryOpener = null;

function updateLightbox(index) {
  galleryIndex = (index + galleryItems.length) % galleryItems.length;
  const item = galleryItems[galleryIndex];
  const thumbnail = item.querySelector("img");
  lightboxImage.src = item.dataset.full;
  lightboxImage.alt = thumbnail?.alt || (currentLanguage === "ar" ? "صورة طعام" : "Food photo");
  const caption = item.dataset.caption || "Khan Al Harir food photography";
  lightboxCaption.textContent = currentLanguage === "ar"
    ? (galleryCaptionsAr.get(caption) || "صور أطعمة خان الحرير")
    : caption;
}

function openLightbox(index, opener) {
  galleryOpener = opener;
  updateLightbox(index);
  lightbox.showModal();
  document.body.classList.add("is-locked");
}

galleryItems.forEach((item, index) => item.addEventListener("click", () => openLightbox(index, item)));
document.getElementById("lightboxClose").addEventListener("click", () => lightbox.close());
document.getElementById("lightboxPrev").addEventListener("click", () => updateLightbox(galleryIndex - 1));
document.getElementById("lightboxNext").addEventListener("click", () => updateLightbox(galleryIndex + 1));
lightbox.addEventListener("click", event => { if (event.target === lightbox) lightbox.close(); });
lightbox.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") { event.preventDefault(); updateLightbox(galleryIndex - 1); }
  if (event.key === "ArrowRight") { event.preventDefault(); updateLightbox(galleryIndex + 1); }
});
lightbox.addEventListener("close", () => {
  document.body.classList.remove("is-locked");
  galleryOpener?.focus({ preventScroll: true });
});

// One local fallback covers every static or dynamically rendered food image.
document.addEventListener("error", event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || image.dataset.fallbackApplied) return;
  image.removeAttribute("srcset");
  if (image.dataset.originalSrc && !image.dataset.originalTried) {
    image.dataset.originalTried = "true";
    image.src = image.dataset.originalSrc;
    return;
  }
  image.dataset.fallbackApplied = "true";
  image.src = "assets/image-fallback.svg";
  image.classList.add("has-fallback");
}, true);

// On slow connections the cover photo comes first: the other large photos
// wait for it instead of sharing the connection with it.
function loadPhotosAfterHero() {
  document.querySelectorAll("img[data-after-hero-src]").forEach(image => {
    if (image.dataset.afterHeroSrcset) image.srcset = image.dataset.afterHeroSrcset;
    image.src = image.dataset.afterHeroSrc;
    image.removeAttribute("data-after-hero-src");
    image.removeAttribute("data-after-hero-srcset");
  });
}
const heroImage = document.querySelector(".hero-image");
if (heroImage.complete) loadPhotosAfterHero();
else ["load", "error"].forEach(type => heroImage.addEventListener(type, loadPhotosAfterHero, { once: true }));

// Header state and active desktop navigation.
function updateHeader() {
  siteHeader.classList.toggle("is-scrolled", window.scrollY > 24);
}
window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

const navSections = [...document.querySelectorAll("#menu, #about, #gallery, #contact")];
if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    document.querySelectorAll(".desktop-nav a").forEach(link => {
      const active = link.getAttribute("href") === `#${visible.target.id}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }, { rootMargin: "-25% 0px -60% 0px", threshold: [0, 0.1, 0.3] });
  navSections.forEach(section => sectionObserver.observe(section));
}

// Reveal content only when it can be observed; no-JS visitors see everything.
if ("IntersectionObserver" in window && !prefersReducedMotion.matches) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  document.querySelectorAll(".cuisine-tile, .section-heading, .order-inner, .about-image-wrap, .about-copy, .reel-showcase, .contact-grid > *").forEach((element, index) => {
    // Content already on screen at load is shown as-is: hiding it to fade it
    // in would only delay the first paint (and the cuisine photos).
    const rect = element.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;
    element.classList.add("reveal-prep");
    element.style.transitionDelay = `${(index % 3) * 45}ms`;
    revealObserver.observe(element);
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
initializeStaticTranslations();
setLanguage(currentLanguage, false);
window.setInterval(updateHeroClock, 1000);
startMenu();
window.setInterval(refreshOfficialMenuIfStale, MENU_REFRESH_INTERVAL_MS);
window.addEventListener("focus", refreshOfficialMenuIfStale);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshOfficialMenuIfStale();
});

