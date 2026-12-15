// RAP Catering menu, from RAP_Catering_Menu_EN_USD.pdf (prices in USD).
// unit: "pc" = per piece, "100g" = per 100 g, "jar", "slice", "serving".
// img: filled from photos.js by id; dishes without a match use their group photo.
window.RAP_MENU = [
  { id: "ps", title: "Pizza sandwiches", note: "Our signature. Thin Neapolitan-style bread, baked on the day of your event and filled generously. Each sandwich is cut in half, so it's easy to eat standing. Priced per whole sandwich.", groups: [
    { title: "Hot pizza sandwiches", items: [
      ["ps-mortadella", "Mortadella & Truffle Honey", "Mortadella, stracciatella, truffle honey", 7.80, "pc", "250 g", "signature"],
      ["ps-chicken", "Chicken & Onion Marmalade", "Chicken, balsamic onion marmalade", 7.20, "pc", "250 g", "signature"],
      ["ps-beef", "Pulled Beef & Cheddar", "Slow-cooked beef, pickles, cheddar", 8.28, "pc", "295 g", "signature"],
      ["ps-caprese", "Caprese", "Tomatoes, fresh mozzarella, basil", 7.20, "pc", "250 g", "signature"],
    ]},
  ]},
  { id: "street", title: "Street food", note: "Mini burgers, hot dogs and tacos, sized for two or three bites.", groups: [
    { title: "Mini burgers", items: [
      ["mini-burger-classic", "Classic Mini Burger", "Beef patty, cheddar, cornichons, mustard sauce", 3.00, "pc", "180 g"],
      ["mini-burger-bacon", "Bacon Mini Burger", "Beef patty, bacon, cheddar, mustard sauce", 3.24, "pc", "160 g"],
      ["mini-burger-cherry", "Cherry Mini Burger", "Beef patty, cherry preserves, Gorgonzola", 3.60, "pc", "100 g", "signature"],
    ]},
    { title: "Burgers", items: [
      ["burger-cheese", "Cheeseburger", "Beef patty, cheddar, cornichons, mustard sauce", 3.96, "pc", "150 g"],
      ["burger-bacon", "Bacon Burger", "Beef patty, bacon, cheddar, mustard sauce", 4.20, "pc", "150 g"],
      ["burger-cherry", "Cherry Burger", "Beef patty, cherry preserves, Gorgonzola", 4.56, "pc", "150 g"],
    ]},
    { title: "Mini hot dogs", items: [
      ["mini-hotdog-classic", "Classic Mini Hot Dog", "Sausage, cucumber relish, Dijon mustard, crispy fried onions", 2.40, "pc", "100 g"],
      ["mini-hotdog-raspberry", "Raspberry Mini Hot Dog", "Sausage, raspberries, Gorgonzola, onion marmalade", 3.84, "pc", "100 g", "signature"],
      ["mini-hotdog-bacon", "Bacon Mini Hot Dog", "Sausage and bacon in a bun", 3.36, "pc", "100 g"],
    ]},
    { title: "Hot dogs", items: [
      ["hotdog-classic", "Classic Hot Dog", "Sausage, cucumber relish, Dijon mustard, crispy fried onions", 3.60, "pc", "160 g"],
      ["hotdog-raspberry", "Raspberry Hot Dog", "Sausage, raspberries, Gorgonzola, onion marmalade", 4.44, "pc", "160 g"],
      ["hotdog-bacon", "Bacon Hot Dog", "Sausage and bacon in a bun", 3.84, "pc", "150 g"],
    ]},
    { title: "Tacos", items: [
      ["taco-beef", "Slow-Cooked Beef Taco", "Corn tortilla, slow-cooked beef, onion, carrot and garlic", 2.16, "pc", "50 g"],
      ["taco-chicken", "Chicken Taco", "Corn tortilla, chicken, black pepper", 1.92, "pc", "50 g"],
      ["taco-shrimp", "Shrimp & Mango Taco", "Corn tortilla, shrimp and mango", 2.16, "pc", "50 g"],
      ["taco-tuna", "Tuna & Guacamole Taco", "Corn tortilla, tuna, avocado, lime", 2.16, "pc", "50 g"],
    ]},
  ]},
  { id: "pizza", title: "Pizza", note: "Served on trays and cut into squares. Guests just take a piece, no knife needed.", groups: [
    { title: "Pizza", items: [
      ["pizza-margherita", "Margherita", "Tomato sauce, mozzarella, basil", 6.00, "pc", "450 g"],
      ["pizza-pepperoni", "Pepperoni", "Pepperoni, mozzarella, tomato sauce", 6.60, "pc", "500 g"],
      ["pizza-meat", "Meat Lover’s Pizza", "Sliced chorizo sausages, ham, bacon, mozzarella, tomato sauce", 8.40, "pc", "550 g"],
      ["pizza-mortadella", "Mortadella & Stracciatella", "Mortadella, stracciatella, mozzarella, truffle honey", 7.80, "pc", "520 g"],
      ["pizza-pear", "Pear & Gorgonzola", "Pear, Gorgonzola, mozzarella", 7.20, "pc", "480 g"],
    ]},
  ]},
  { id: "bites", title: "Bites", note: "Canapés, skewers and mini pancakes, laid out in rows. One hand for the bite, the other for the glass.", groups: [
    { title: "Canapés", items: [
      ["canape-salmon", "Salmon & Avocado", "Lightly cured salmon, avocado, sesame", 2.34, "pc", "25 g"],
      ["canape-roastbeef", "Roast Beef & Wasabi", "Roast beef, wasabi cream with lemon and Dijon mustard", 2.16, "pc", "25 g"],
      ["canape-shrimp-mango", "Shrimp & Mango", "Shrimp, mango, sweet chili sauce", 1.56, "pc", "25 g"],
      ["canape-artichoke", "Artichoke & Olive", "Artichoke, olive, sun-dried tomato", 1.92, "pc", "35 g"],
      ["canape-herring", "Herring & Baby Potato", "Herring fillet, baby potato, Dijon mustard", 1.56, "pc", "45 g"],
      ["canape-cucumber", "Cucumber, Shrimp & Cream Cheese", "Cucumber, shrimp, cream cheese, sweet chili sauce", 1.56, "pc", "50 g"],
    ]},
    { title: "Skewers", items: [
      ["skewer-pear-prosciutto", "Pear, Prosciutto & Arugula", "Pear, prosciutto crudo, arugula", 2.28, "pc", "25 g"],
      ["skewer-camembert", "Camembert & Raspberry", "Camembert and raspberry on a skewer", 2.28, "pc", "30 g"],
      ["skewer-melon", "Prosciutto & Melon", "Melon, prosciutto crudo and honey on a skewer", 2.40, "pc", "30 g"],
      ["skewer-shrimp", "Shrimp with Mango Sauce", "Shrimp, mango and lime on a skewer", 1.80, "pc", "35 g"],
    ]},
    { title: "Prawn cracker bites", items: [
      ["cracker-shrimp", "Prawn Cracker with Shrimp", "Crispy prawn cracker, shrimp, avocado, lime", 2.16, "pc", "40 g"],
      ["cracker-crab", "Prawn Cracker with Crab", "Crispy prawn cracker, crab meat, avocado, lime", 8.28, "pc", "40 g"],
      ["cracker-caviar", "Prawn Cracker with Red Caviar", "Crispy prawn cracker, red caviar, avocado, lime", 5.40, "pc", "40 g", "signature"],
    ]},
    { title: "Mini pancakes & grissini", items: [
      ["pancake-caviar", "Mini Pancake with Red Caviar", "Wheat pancake, red caviar, cream cheese", 2.28, "pc", "20 g"],
      ["pancake-trout", "Mini Pancake with Trout", "Wheat pancake, lightly cured trout, cream cheese", 2.16, "pc", "25 g"],
      ["grissini", "Prosciutto Grissini", "Wheat breadstick, olive oil, prosciutto crudo", 1.68, "pc", "30 g"],
    ]},
    { title: "Profiteroles", items: [
      ["profiterole-salmon", "Salmon Profiterole", "Choux pastry, lightly cured salmon, cream cheese", 2.28, "pc", "30 g"],
      ["profiterole-pate", "Chicken Liver Pâté & Cherry Profiterole", "Choux pastry, chicken liver pâté with cream, cherry jam", 1.56, "pc", "30 g"],
    ]},
  ]},
  { id: "crostini", title: "Crostini & toasts", note: "Crisp bread with a generous topping. Easy to pick up from the tray without leaving the conversation.", groups: [
    { title: "Crostini", items: [
      ["crostini-coppa", "Coppa & Pear", "Crostini, dry-cured coppa, cream cheese, pear, honey", 2.16, "pc", "55 g"],
      ["crostini-brie-onion", "Brie & Onion Marmalade", "Crostini, Brie, balsamic onion marmalade", 2.04, "pc", "55 g"],
      ["crostini-veg", "Charcoal-Grilled Vegetables", "Crostini, eggplant, zucchini, bell pepper, olive oil", 1.80, "pc", "55 g"],
      ["crostini-cherry", "Soft Cheese & Cherry Jam", "Crostini, cream cheese, cherry jam", 1.92, "pc", "50 g"],
      ["crostini-apricot", "Brie, Apricot & Pistachio", "Crostini, Brie, apricot jam, pistachio", 1.80, "pc", "50 g"],
      ["crostini-strawberry", "Strawberry & Pistachio", "Crostini, soft cheese, strawberry, pistachio, balsamic dressing", 1.92, "pc", "50 g"],
      ["crostini-tomato", "Tomato & Stracciatella", "Crostini, fresh tomatoes, stracciatella", 1.80, "pc", "50 g"],
      ["crostini-mortadella", "Mortadella & Pesto", "Crostini, mortadella, cream cheese, basil pesto with Parmesan and pine nuts", 2.16, "pc", "55 g"],
    ]},
    { title: "Toasts", items: [
      ["toast-roastbeef", "Roast Beef with Horseradish Cream", "Crisp mini toast, roast beef, creamy horseradish sauce", 3.00, "pc", "60 g"],
      ["toast-pastrami", "Pastrami & Pickles", "Multigrain toast, pastrami, cornichons", 2.28, "pc", "50 g"],
      ["toast-salmon", "Salmon Tartare", "Toast, salmon tartare, cream cheese", 2.40, "pc", "60 g"],
      ["toast-tuna", "Seared Tuna & Guacamole", "Toast, tuna, avocado, lime", 2.28, "pc", "60 g"],
      ["toast-tartare", "Beef Tartare", "Crisp toast, beef tenderloin, black pepper", 2.40, "pc", "45 g", "signature"],
    ]},
  ]},
  { id: "cold", title: "Cold plates & salads", note: "Antipasti on sharing platters. Salads in individual bowls, each with a wooden fork.", groups: [
    { title: "Antipasti & cured meats", items: [
      ["anti-mortadella", "Mortadella", "Thinly sliced mortadella", 6.00, "100g"],
      ["anti-olives", "Olives", "", 4.32, "100g"],
      ["anti-artichokes", "Artichokes", "Artichokes in oil", 3.96, "100g"],
      ["anti-tomatoes", "Sun-Dried Tomatoes", "Sun-dried tomatoes", 3.48, "100g"],
      ["anti-prosciutto", "Prosciutto", "Dry-cured prosciutto crudo", 6.60, "100g"],
    ]},
    { title: "Cold dishes", items: [
      ["cold-vitello", "Vitello Tonnato", "Veal, tuna sauce with anchovies and capers", 7.20, "100g"],
      ["cold-peppers", "Ramiro Peppers Tonnato", "Roasted Ramiro peppers, tuna sauce with anchovies and capers", 3.60, "100g"],
      ["cold-roastbeef", "Roast Beef with Horseradish Cream", "Roast beef, creamy horseradish sauce", 5.88, "100g"],
      ["cold-pastrami", "Pastrami with Two Mustards", "Pastrami, Dijon and wholegrain mustard", 4.80, "100g"],
    ]},
    { title: "Salads", items: [
      ["salad-quinoa", "Spinach, Quinoa & Pomegranate", "Spinach, quinoa, sun-dried tomatoes, pomegranate, pecans, lemon and mustard dressing", 3.60, "100g"],
      ["salad-blueberry", "Spinach, Avocado & Blueberry", "Spinach, arugula, avocado, blueberries, feta, walnuts", 3.96, "100g"],
      ["salad-yuzu", "Green Salad with Yuzu", "Spinach, broccoli, avocado, cucumber, yuzu and honey dressing", 3.48, "100g"],
      ["salad-nicoise", "Niçoise Salad", "Tuna, egg, green beans, baby potatoes, lettuce, tomatoes, olives, mustard dressing", 3.60, "100g"],
      ["salad-caesar-chicken", "Chicken Caesar", "Romaine, chicken fillet, cherry tomatoes, Parmesan, croutons, Caesar dressing", 3.00, "100g"],
      ["salad-caesar-shrimp", "Shrimp Caesar", "Romaine, shrimp, cherry tomatoes, Parmesan, croutons, Caesar dressing", 3.60, "100g"],
    ]},
    { title: "Vegetables & hummus", items: [
      ["veg-beet-hummus", "Beet Hummus Jar", "Chickpeas, beetroot, tahini and lemon. Served with pita or vegetables", 4.56, "jar", "225 g"],
      ["veg-carrot", "Carrot Sticks with Hummus", "Carrots, chickpea hummus with tahini, lemon and garlic", 2.40, "100g"],
      ["veg-broccoli", "Broccoli with Peanut Sauce", "Broccoli, peanut butter, soy sauce, rice vinegar", 3.00, "100g"],
    ]},
  ]},
  { id: "sweet", title: "Desserts", note: "Cheesecakes, churros and desserts in little cups. Portions are small, so guests can try several.", groups: [
    { title: "Cheesecakes", items: [
      ["cheesecake-classic", "Classic Mini Cheesecake", "Cream cheese, cream, shortbread crust", 1.80, "pc", "40 g"],
      ["cheesecake-strawberry", "Strawberry Mini Cheesecake", "Cream cheese, strawberries, lemon, shortbread crust", 1.80, "pc", "40 g"],
      ["cheesecake-basque", "Basque Cheesecake with Raspberry", "Cream cheese, cream, raspberries", 2.16, "slice", "60 g", "signature"],
    ]},
    { title: "Cakes & bakes", items: [
      ["cake-honey", "Raspberry Honey Cake", "Honey cake layers, sour cream frosting and raspberries, on a skewer", 1.20, "pc", "30 g"],
      ["cake-brownie", "Sea Salt Brownie", "Dark chocolate, cocoa, sea salt flakes", 2.16, "slice", "50 g"],
      ["cake-almond", "Almond Cake", "Almond flour, sliced almonds, cream", 2.16, "slice", "50 g"],
      ["cake-canele", "Canelé", "Milk, butter, vanilla, rum", 1.44, "pc", "45 g"],
    ]},
    { title: "Churros", items: [
      ["churros-chocolate", "Churros with Chocolate Cream", "Crispy churros, dark chocolate cream", 1.80, "serving", "50 g"],
      ["churros-matcha", "Churros with Matcha Cream", "Crispy churros, matcha and white chocolate cream", 1.80, "serving", "50 g"],
    ]},
    { title: "Individual desserts", items: [
      ["dessert-pannacotta-mango", "Mango Panna Cotta", "Vanilla cream, mango", 1.92, "serving", "40 g"],
      ["dessert-pannacotta-cherry", "Cherry Panna Cotta", "Vanilla cream, cherries, lemon", 1.92, "serving", "40 g"],
      ["dessert-tiramisu", "Tiramisu", "Mascarpone, coffee sponge cake, cocoa", 2.16, "serving", "50 g"],
      ["dessert-mochi-mango", "Mango Mochi", "Rice dough, mango, cream cheese filling", 2.76, "pc", "60 g"],
      ["dessert-mochi-coconut", "Coconut Mochi", "Rice dough, coconut milk, shredded coconut, cream cheese filling", 2.76, "pc", "60 g"],
    ]},
  ]},
];

// Dishes with no meat, fish or seafood among the ingredients listed above. They get a green leaf and the menu filter.
// Built from the ingredient lists only: please check it against the real recipes (gelatin, anchovies in dressings, rennet).
// Left out on purpose: Caesar salads (dressing), panna cotta (gelatin).
window.RAP_NO_MEAT = [
  "ps-caprese", "pizza-margherita", "pizza-pear",
  "canape-artichoke", "skewer-camembert",
  "crostini-brie-onion", "crostini-veg", "crostini-cherry", "crostini-apricot", "crostini-strawberry", "crostini-tomato",
  "anti-olives", "anti-artichokes", "anti-tomatoes",
  "salad-quinoa", "salad-blueberry", "salad-yuzu", "veg-beet-hummus", "veg-carrot", "veg-broccoli",
  "cheesecake-classic", "cheesecake-strawberry", "cheesecake-basque",
  "cake-honey", "cake-brownie", "cake-almond", "cake-canele",
  "churros-chocolate", "churros-matcha", "dessert-tiramisu", "dessert-mochi-mango", "dessert-mochi-coconut",
];
