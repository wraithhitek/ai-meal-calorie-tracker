// Food-101 class order. Approximate common portions: kcal, protein, carbohydrates, fat.
export const foods = `Apple pie|320 3 44 15
Baby back ribs|580 42 22 36
Baklava|230 4 26 13
Beef carpaccio|210 22 2 12
Beef tartare|270 26 3 17
Beet salad|180 5 22 8
Beignets|360 6 48 16
Bibimbap|560 24 80 16
Bread pudding|340 8 50 12
Breakfast burrito|510 23 46 26
Bruschetta|190 5 27 7
Caesar salad|340 12 19 24
Cannoli|290 7 32 15
Caprese salad|260 14 6 20
Carrot cake|420 5 55 20
Ceviche|180 24 12 4
Cheesecake|410 7 36 26
Cheese plate|350 20 9 26
Chicken curry|450 32 22 26
Chicken quesadilla|540 32 40 28
Chicken wings|430 36 8 28
Chocolate cake|390 5 52 18
Chocolate mousse|250 5 25 14
Churros|300 4 40 14
Clam chowder|240 10 23 12
Club sandwich|540 32 49 24
Crab cakes|310 21 16 18
Crème brûlée|330 5 27 22
Croque madame|560 31 37 32
Cupcake|270 3 38 12
Deviled eggs|150 7 1 13
Donut|260 4 32 13
Dumplings|320 15 38 12
Edamame|190 18 14 8
Eggs Benedict|580 26 33 38
Escargots|220 14 5 16
Falafel|330 13 32 17
Filet mignon|410 48 0 24
Fish and chips|820 38 86 36
Foie gras|260 7 3 24
French fries|360 4 47 17
French onion soup|320 14 30 16
French toast|390 12 54 14
Fried calamari|390 22 30 20
Fried rice|420 14 62 13
Frozen yogurt|180 5 32 4
Garlic bread|210 5 25 10
Gnocchi|420 12 72 9
Greek salad|280 9 16 20
Grilled cheese sandwich|410 16 36 22
Grilled salmon|360 38 2 22
Guacamole|160 2 9 13
Gyoza|310 14 34 13
Hamburger|550 30 43 29
Hot and sour soup|140 8 16 5
Hot dog|310 12 26 17
Huevos rancheros|450 21 42 22
Hummus|160 6 14 9
Ice cream|220 4 26 11
Lasagna|510 29 46 23
Lobster bisque|300 12 18 20
Lobster roll|470 25 37 25
Mac and cheese|480 19 50 23
Macarons|200 4 26 9
Miso soup|60 4 6 2
Mussels|270 30 10 12
Nachos|640 22 66 32
Omelette|320 22 4 24
Onion rings|410 6 48 22
Oysters|100 10 6 4
Pad Thai|680 27 88 24
Paella|550 27 74 16
Pancakes|390 10 64 10
Panna cotta|330 5 28 22
Peking duck|520 29 20 36
Pho|450 29 61 10
Pizza (2 slices)|560 24 68 21
Pork chop|360 40 2 21
Poutine|720 22 78 36
Prime rib|620 50 0 47
Pulled pork sandwich|550 31 55 23
Ramen|550 24 73 18
Ravioli|440 19 55 16
Red velvet cake|430 5 56 21
Risotto|480 13 66 18
Samosa|260 5 30 13
Sashimi|190 26 1 9
Scallops|230 27 7 10
Seaweed salad|110 3 14 5
Shrimp and grits|530 28 50 24
Spaghetti Bolognese|560 28 72 18
Spaghetti carbonara|680 28 70 32
Spring rolls|270 7 32 13
Steak|470 48 2 30
Strawberry shortcake|350 5 49 15
Sushi (8 pieces)|360 16 58 7
Tacos|440 24 41 20
Takoyaki|340 14 40 14
Tiramisu|410 7 40 24
Tuna tartare|240 25 8 12
Waffles|380 9 54 14
Avocado egg toast|420 18 40 21
Chicken quinoa bowl|560 46 58 16
Salmon & vegetables|500 40 36 22
Banana|105 1 27 0
Apple|95 0 25 0
Oatmeal|220 8 38 4
White rice|205 4 45 0
Grilled chicken|250 46 0 7
Vegetable thali|650 22 90 22
Chicken biryani|500 30 60 16
Masala dosa|350 8 45 15
Samosa|150 3 20 7`
  .split("\n")
  .map((row) => {
    const [name, nums] = row.split("|");
    const [kcal, protein, carbs, fat] = nums.split(" ").map(Number);
    return { name, kcal, protein, carbs, fat };
  });
