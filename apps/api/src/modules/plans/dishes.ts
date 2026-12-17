/**
 * Dish library for the rules-based meal planner. Macros are per base serving; the planner scales portions to
 * hit each slot's calorie budget.
 * tag: dietary class (vegan < veg < egg < fish < meat), slots: b=breakfast l=lunch d=dinner s=snack
 */
export type DietTag = 'vegan' | 'veg' | 'egg' | 'fish' | 'meat';
export interface Ingredient {
  item: string;
  qty: number;
  unit: string;
}
export interface Dish {
  name: string;
  slots: string;
  cuisine: string;
  tag: DietTag;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  prepMin: number;
  allergens: string[];
  ingredients: Ingredient[];
  cost: 'low' | 'medium' | 'high';
  keto?: boolean;
}

/** "item:qty:unit|item:qty:unit" → Ingredient[] (keeps the table compact and readable). */
const ing = (s: string): Ingredient[] =>
  s.split('|').map((p) => {
    const [item, qty, unit] = p.split(':');
    return { item, qty: Number(qty), unit };
  });

const D = (
  name: string, slots: string, cuisine: string, tag: DietTag, macros: [number, number, number, number], prepMin: number,
  allergens: string, ingredients: string, cost: Dish['cost'], keto = false,
): Dish => ({
  name, slots, cuisine, tag, kcal: macros[0], protein: macros[1], carbs: macros[2], fat: macros[3], prepMin,
  allergens: allergens ? allergens.split(',') : [], ingredients: ing(ingredients), cost, keto,
});

export const DISHES: Dish[] = [
  // Breakfast
  D('Overnight Oats with Berries', 'bs', 'western', 'veg', [420, 22, 58, 11], 5, 'dairy', 'Rolled oats:60:g|Greek yogurt:150:g|Milk:150:ml|Mixed berries:100:g|Chia seeds:10:g|Honey:10:g', 'low'),
  D('Vegan Protein Oats', 'b', 'western', 'vegan', [430, 25, 60, 10], 8, 'soy,nuts', 'Rolled oats:60:g|Soy milk:250:ml|Pea protein:25:g|Banana:1:pc|Peanut butter:10:g', 'low'),
  D('Masala Omelette with Toast', 'b', 'indian', 'egg', [450, 30, 35, 20], 12, 'eggs,gluten', 'Eggs:3:pc|Onion:40:g|Tomato:50:g|Green chilli:1:pc|Whole wheat bread:2:slice|Oil:5:ml', 'low'),
  D('Paneer Bhurji Wrap', 'bl', 'indian', 'veg', [520, 30, 45, 24], 15, 'dairy,gluten', 'Paneer:100:g|Whole wheat roti:2:pc|Onion:50:g|Tomato:60:g|Green peas:40:g|Oil:5:ml', 'medium'),
  D('Moong Dal Chilla', 'b', 'indian', 'vegan', [380, 22, 52, 8], 20, '', 'Moong dal:80:g|Onion:40:g|Tomato:40:g|Coriander:10:g|Mint chutney:30:g|Oil:5:ml', 'low'),
  D('Greek Yogurt Parfait', 'bs', 'mediterranean', 'veg', [350, 28, 40, 8], 5, 'dairy,nuts', 'Greek yogurt:250:g|Granola:40:g|Mixed berries:80:g|Almonds:10:g', 'medium'),
  D('Shakshuka with Pita', 'bd', 'middle_eastern', 'egg', [480, 26, 42, 22], 25, 'eggs,gluten,dairy', 'Eggs:3:pc|Tomato passata:200:g|Bell pepper:80:g|Onion:50:g|Whole wheat pita:1:pc|Olive oil:8:ml|Feta:20:g', 'low'),
  D('Foul Medames Bowl', 'bl', 'middle_eastern', 'vegan', [450, 20, 62, 12], 10, 'gluten', 'Fava beans (cooked):200:g|Tomato:60:g|Cucumber:60:g|Olive oil:10:ml|Lemon:0.5:pc|Whole wheat pita:1:pc', 'low'),
  D('Tofu Scramble on Toast', 'b', 'western', 'vegan', [420, 28, 36, 17], 12, 'soy,gluten', 'Firm tofu:180:g|Spinach:50:g|Whole grain bread:2:slice|Nutritional yeast:8:g|Olive oil:5:ml', 'low'),
  D('Smoked Salmon Bagel', 'b', 'western', 'fish', [480, 30, 52, 15], 5, 'gluten,dairy,fish', 'Whole grain bagel:1:pc|Smoked salmon:80:g|Light cream cheese:30:g|Cucumber:40:g', 'high'),
  D('Egg & Avocado Plate', 'b', 'western', 'egg', [520, 26, 9, 42], 10, 'eggs,dairy', 'Eggs:3:pc|Avocado:0.75:pc|Spinach:60:g|Butter:8:g|Cherry tomatoes:50:g', 'medium', true),
  D('Poha with Peanuts', 'b', 'indian', 'vegan', [400, 10, 62, 12], 15, 'nuts', 'Flattened rice:70:g|Peanuts:15:g|Onion:40:g|Green peas:40:g|Lemon:0.5:pc|Oil:6:ml', 'low'),
  D('Ginger Congee with Egg', 'b', 'asian', 'egg', [400, 20, 58, 9], 20, 'eggs,soy', 'Rice:60:g|Eggs:2:pc|Ginger:5:g|Spring onion:10:g|Soy sauce:10:ml', 'low'),
  D('Breakfast Burrito', 'bl', 'mexican', 'egg', [540, 32, 50, 22], 15, 'eggs,gluten,dairy', 'Whole wheat tortilla:1:pc|Eggs:3:pc|Black beans (cooked):80:g|Salsa:50:g|Cheddar:20:g', 'low'),
  // Lunch / dinner
  D('Chicken Tikka Rice Bowl', 'ld', 'indian', 'meat', [620, 48, 68, 14], 30, 'dairy', 'Chicken breast:160:g|Yogurt marinade:50:g|Basmati rice (dry):75:g|Cucumber raita:80:g|Salad:80:g', 'medium'),
  D('Rajma Chawal', 'ld', 'indian', 'vegan', [560, 22, 92, 10], 35, '', 'Kidney beans (cooked):200:g|Basmati rice (dry):70:g|Onion:60:g|Tomato:80:g|Oil:7:ml', 'low'),
  D('Dal Tadka with Roti', 'ld', 'indian', 'vegan', [520, 24, 78, 12], 30, 'gluten', 'Toor dal:80:g|Whole wheat roti:2:pc|Tomato:60:g|Spinach:60:g|Oil:7:ml', 'low'),
  D('Palak Paneer with Rice', 'ld', 'indian', 'veg', [600, 30, 55, 28], 30, 'dairy', 'Paneer:120:g|Spinach:200:g|Basmati rice (dry):60:g|Onion:50:g|Ghee:5:g', 'medium'),
  D('Coastal Fish Curry with Rice', 'ld', 'indian', 'fish', [580, 40, 62, 16], 30, 'fish', 'White fish:170:g|Light coconut milk:80:ml|Basmati rice (dry):70:g|Tomato:70:g|Curry spices:5:g', 'medium'),
  D('Egg Curry with Roti', 'ld', 'indian', 'egg', [540, 28, 48, 24], 25, 'eggs,gluten', 'Eggs:3:pc|Onion:60:g|Tomato:80:g|Whole wheat roti:2:pc|Oil:7:ml', 'low'),
  D('Chicken Shawarma Plate', 'ld', 'middle_eastern', 'meat', [640, 50, 60, 20], 30, 'gluten,dairy', 'Chicken thigh:170:g|Whole wheat pita:1:pc|Garlic yogurt sauce:50:g|Salad:120:g|Pickles:30:g', 'medium'),
  D('Falafel Hummus Bowl', 'ld', 'middle_eastern', 'vegan', [600, 22, 72, 24], 25, 'gluten', 'Baked falafel:150:g|Hummus:60:g|Bulgur (dry):60:g|Tabbouleh:100:g|Tahini:10:g', 'low'),
  D('Grilled Kofta with Freekeh', 'ld', 'middle_eastern', 'meat', [650, 45, 55, 26], 35, 'gluten', 'Lean beef mince:160:g|Freekeh (dry):60:g|Onion:40:g|Parsley:15:g|Salad:100:g', 'high'),
  D('Lentil Mujaddara', 'ld', 'middle_eastern', 'vegan', [540, 22, 84, 12], 40, '', 'Brown lentils (dry):70:g|Rice (dry):50:g|Onion:120:g|Olive oil:10:ml|Salad:100:g', 'low'),
  D('Greek Chicken Quinoa Bowl', 'ld', 'mediterranean', 'meat', [600, 48, 55, 20], 25, 'dairy', 'Chicken breast:160:g|Quinoa (dry):65:g|Cucumber:80:g|Tomato:80:g|Feta:25:g|Olive oil:8:ml', 'medium'),
  D('Baked Salmon with Potatoes', 'd', 'mediterranean', 'fish', [620, 42, 48, 27], 35, 'fish', 'Salmon fillet:160:g|Baby potatoes:250:g|Green beans:120:g|Olive oil:6:ml|Lemon:0.5:pc', 'high'),
  D('Chickpea Spinach Stew', 'ld', 'mediterranean', 'vegan', [500, 22, 68, 14], 30, 'gluten', 'Chickpeas (cooked):220:g|Spinach:120:g|Tomato passata:150:g|Whole grain bread:1:slice|Olive oil:8:ml', 'low'),
  D('Tuna Pasta Salad', 'l', 'mediterranean', 'fish', [580, 40, 66, 14], 15, 'gluten,fish', 'Whole wheat pasta (dry):75:g|Tuna in water:120:g|Cherry tomatoes:100:g|Olives:20:g|Olive oil:8:ml', 'medium'),
  D('Teriyaki Chicken Stir-Fry', 'ld', 'asian', 'meat', [610, 48, 70, 12], 25, 'soy', 'Chicken breast:160:g|Jasmine rice (dry):70:g|Mixed stir-fry veg:200:g|Teriyaki sauce:25:ml|Sesame seeds:5:g', 'medium'),
  D('Peanut Tofu Noodles', 'ld', 'asian', 'vegan', [560, 28, 70, 18], 20, 'soy,gluten,nuts', 'Firm tofu:160:g|Wholewheat noodles (dry):70:g|Bok choy:120:g|Bell pepper:80:g|Peanut sauce:20:g', 'low'),
  D('Shrimp Fried Rice', 'ld', 'asian', 'fish', [560, 36, 68, 14], 20, 'shellfish,eggs,soy', 'Shrimp:150:g|Rice (dry):70:g|Eggs:1:pc|Peas & carrots:120:g|Soy sauce:10:ml', 'high'),
  D('Beef & Broccoli', 'd', 'asian', 'meat', [600, 46, 58, 20], 25, 'soy', 'Lean beef strips:160:g|Broccoli:200:g|Brown rice (dry):65:g|Garlic-ginger sauce:25:ml', 'high'),
  D('Turkey Chili', 'ld', 'mexican', 'meat', [560, 46, 52, 16], 40, '', 'Lean turkey mince:160:g|Kidney beans (cooked):120:g|Chopped tomatoes:150:g|Bell pepper:80:g|Onion:50:g', 'medium'),
  D('Chicken Burrito Bowl', 'ld', 'mexican', 'meat', [650, 50, 72, 16], 25, 'dairy', 'Chicken breast:160:g|Brown rice (dry):65:g|Black beans (cooked):100:g|Sweetcorn:60:g|Salsa:60:g|Greek yogurt:40:g', 'medium'),
  D('Black Bean Tacos', 'ld', 'mexican', 'vegan', [560, 22, 80, 16], 20, '', 'Corn tortillas:3:pc|Black beans (cooked):180:g|Avocado:0.33:pc|Cabbage slaw:80:g|Salsa:50:g', 'low'),
  D('Steak & Avocado Salad', 'ld', 'western', 'meat', [560, 45, 12, 36], 20, 'dairy', 'Sirloin steak:170:g|Mixed greens:120:g|Avocado:0.5:pc|Parmesan:15:g|Olive oil:10:ml', 'high', true),
  D('Lemon Herb Chicken & Rice', 'ld', 'western', 'meat', [600, 50, 65, 14], 30, '', 'Chicken breast:170:g|Brown rice (dry):70:g|Broccoli:150:g|Olive oil:7:ml|Lemon:0.5:pc', 'medium'),
  D('Salmon Caesar (no croutons)', 'ld', 'western', 'fish', [580, 40, 8, 43], 15, 'fish,dairy,eggs', 'Salmon fillet:150:g|Romaine:150:g|Parmesan:15:g|Caesar dressing:25:g', 'high', true),
  D('Paneer Tikka Salad', 'ld', 'indian', 'veg', [520, 32, 14, 38], 20, 'dairy', 'Paneer:150:g|Bell pepper:80:g|Onion:40:g|Yogurt marinade:40:g|Cucumber:80:g', 'medium', true),
  D('Egg Fried Cauliflower Rice', 'ld', 'asian', 'egg', [440, 26, 14, 30], 15, 'eggs,soy', 'Cauliflower rice:250:g|Eggs:3:pc|Sesame oil:8:ml|Spring onion:15:g|Soy sauce:10:ml', 'low', true),
  D('Tempeh Buddha Bowl', 'ld', 'western', 'vegan', [580, 30, 62, 22], 20, 'soy', 'Tempeh:120:g|Quinoa (dry):60:g|Sweet potato:120:g|Kale:60:g|Tahini:15:g', 'medium'),
  // Snacks
  D('Protein Shake & Banana', 's', 'western', 'veg', [280, 28, 34, 4], 2, 'dairy', 'Whey protein:30:g|Milk:100:ml|Banana:1:pc', 'medium'),
  D('Roasted Chana', 's', 'indian', 'vegan', [220, 12, 30, 6], 1, '', 'Roasted chickpeas:55:g', 'low'),
  D('Cottage Cheese & Pineapple', 's', 'western', 'veg', [240, 24, 22, 6], 3, 'dairy', 'Cottage cheese:200:g|Pineapple:80:g', 'medium'),
  D('Hummus & Veggie Sticks', 's', 'middle_eastern', 'vegan', [230, 8, 22, 13], 5, '', 'Hummus:70:g|Carrots:80:g|Cucumber:80:g', 'low'),
  D('Boiled Eggs & Apple', 's', 'western', 'egg', [230, 14, 20, 10], 10, 'eggs', 'Eggs:2:pc|Apple:1:pc', 'low'),
  D('Trail Mix', 's', 'western', 'vegan', [260, 8, 22, 16], 1, 'nuts', 'Mixed nuts:30:g|Raisins:15:g', 'medium'),
  D('Salted Edamame', 's', 'asian', 'vegan', [200, 17, 14, 8], 5, 'soy', 'Edamame:150:g', 'low'),
  D('Cheese & Almonds', 's', 'western', 'veg', [280, 14, 4, 23], 1, 'dairy,nuts', 'Cheddar:30:g|Almonds:20:g', 'medium', true),
  D('Tuna Rice Cakes', 's', 'western', 'fish', [240, 24, 26, 4], 3, 'fish', 'Rice cakes:3:pc|Tuna in water:80:g', 'low'),
  D('Sprouts Chaat', 's', 'indian', 'vegan', [210, 13, 32, 3], 10, '', 'Moong sprouts:150:g|Onion:30:g|Tomato:40:g|Lemon:0.5:pc', 'low'),
];

const DIET_ALLOWED: Record<string, DietTag[]> = {
  vegan: ['vegan'],
  veg: ['vegan', 'veg'],
  eggetarian: ['vegan', 'veg', 'egg'],
  pescatarian: ['vegan', 'veg', 'egg', 'fish'],
  non_veg: ['vegan', 'veg', 'egg', 'fish', 'meat'],
  halal: ['vegan', 'veg', 'egg', 'fish', 'meat'],
  keto: ['vegan', 'veg', 'egg', 'fish', 'meat'],
};

export function dietAllows(diet: string, dish: Dish): boolean {
  if (!(DIET_ALLOWED[diet] ?? DIET_ALLOWED.non_veg).includes(dish.tag)) return false;
  // Vegan dishes are, by definition, free of dairy/eggs; veg class allows dairy only.
  if (diet === 'veg' && dish.allergens.includes('eggs')) return false;
  return true;
}
