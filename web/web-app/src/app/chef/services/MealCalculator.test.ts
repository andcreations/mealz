import {
  GWIngredientType,
  GWIngredient,
  GWFactId,
  GWFactUnit,
  GWUnitPer100,
  GWFactPer100,
} from '@mealz/backend-ingredients-gateway-api';
import { AdHocIngredient } from '@mealz/backend-ingredients-shared';

import { I18nService } from '../../i18n';
import { INVALID_AMOUNT } from '../const';
import { CollapseToOneIngredientResult, MealPlannerIngredient, MealSummaryResult } from '../types';
import { MealCalculator } from './MealCalculator';

const factKcal = (id: GWFactId, amount: number): GWFactPer100 => {
  return { id, unit: GWFactUnit.Kcal, amount };
}
const factGrams = (id: GWFactId, amount: number): GWFactPer100 => {
  return { id, unit: GWFactUnit.Grams, amount };
}

const APPLE: GWIngredient = {
  id: 'apple',
  name: {
    en: 'Apple',
  },
  type: GWIngredientType.Generic,
  unitPer100: GWUnitPer100.Grams,
  factsPer100: [
    factKcal(GWFactId.Calories, 100),
    factGrams(GWFactId.Carbs, 15),
    factGrams(GWFactId.Sugars, 10),
    factGrams(GWFactId.Fiber, 2),
    factGrams(GWFactId.Protein, 4),
    factGrams(GWFactId.TotalFat, 6),
    factGrams(GWFactId.SaturatedFat, 4),
    factGrams(GWFactId.MonounsaturatedFat, 3),
    factGrams(GWFactId.PolyunsaturatedFat, 1),
  ],
};
const ROLLED_OATS: GWIngredient = {
  id: 'rolled-oat',
  name: {
    en: 'Rolled oats',
  },
  type: GWIngredientType.Generic,
  unitPer100: GWUnitPer100.Grams,
  factsPer100: [
    factKcal(GWFactId.Calories, 200),
    factGrams(GWFactId.Carbs, 12),
    factGrams(GWFactId.Sugars, 8),
    factGrams(GWFactId.Fiber, 10),
    factGrams(GWFactId.Protein, 16),
    factGrams(GWFactId.TotalFat, 8),
    factGrams(GWFactId.SaturatedFat, 6),
    factGrams(GWFactId.MonounsaturatedFat, 4),
    factGrams(GWFactId.PolyunsaturatedFat, 2),    
  ],
};

const PEAR: AdHocIngredient = {
  name: 'Pear',
  caloriesPer100: 80,
};
const COCONUT_MILK: AdHocIngredient = {
  name: 'Coconut milk',
  caloriesPer100: 240,
};
const PROTEIN_BAR: AdHocIngredient = {
  name: 'Protein bar',
  caloriesPer100: 200,
  carbsPer100: 10,
  proteinPer100: 20,
  fatPer100: 5,
  fiberPer100: 5,
};
const PEANUT_BUTTER: AdHocIngredient = {
  name: 'Peanut butter',
  caloriesPer100: 600,
  carbsPer100: 30,
  proteinPer100: 20,
  fatPer100: 40,
  fiberPer100: 6,
};

const fullIngredient = (
  fullIngredient: GWIngredient,
  enteredAmount: string,
  calculatedAmount?: number,
): MealPlannerIngredient => {
  return { fullIngredient, enteredAmount, calculatedAmount };
}

const adHocIngredient = (
  adHocIngredient: AdHocIngredient,
  enteredAmount: string,
  calculatedAmount?: number,
): MealPlannerIngredient => {
  return { adHocIngredient, enteredAmount, calculatedAmount };
}

describe('MealCalculator.calculateAmounts', () => {
  const NO_CALORIES_NO_AMOUNTS = 'Please enter calories to calculate amounts';

  let i18nService: jest.Mocked<I18nService>;
  let mealCalculator: MealCalculator;

  beforeEach(() => {
    i18nService = {
      translate: jest.fn(),
    } as any;
    i18nService.translate.mockReturnValue(NO_CALORIES_NO_AMOUNTS);
    mealCalculator = new MealCalculator(i18nService);
  });

  const runTest = (
    input: {
      ingredients: MealPlannerIngredient[],
      calories: number | undefined,
      expected: {
        error: string | null,
        ingredients: MealPlannerIngredient[],
      },
    },
  ) => {
    const result = mealCalculator.calculateAmounts(
      input.calories,
      input.ingredients,
    );
    expect(result).toEqual(input.expected);
  }

  test('One full ingredient with calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100'),
      ],
      calories: 50,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '100', 100),
        ],
      },
    });
  });

  test('One full ingredient without calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100'),
      ],
      calories: undefined,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '100', 100),
        ],
      }
    });
  });

  test('Two full ingredients with calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100'),
        fullIngredient(ROLLED_OATS, '25'),
      ],
      calories: 75,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '100', 100),
          fullIngredient(ROLLED_OATS, '25', 25),
        ],
      },
    });
  });

  test('Two full ingredients without calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100'),
        fullIngredient(ROLLED_OATS, '25'),
      ],
      calories: undefined,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '100', 100),
          fullIngredient(ROLLED_OATS, '25', 25),
        ],
      },
    });
  });

  test('Two full ingredients with enough calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100'),
        fullIngredient(ROLLED_OATS, ''),
      ],
      calories: 300,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '100', 100),
          fullIngredient(ROLLED_OATS, '', 100),
        ],
      },
    });
  });  

  test('Two full ingredients with not enough calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100'),
        fullIngredient(ROLLED_OATS, ''),
      ],
      calories: 50,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '100', 100),
          fullIngredient(ROLLED_OATS, '', 0),
        ],
      },
    });
  });

  test('One ad-hoc ingredient with calories', () => {
    runTest({
      ingredients: [
        adHocIngredient(PEAR, '100'),
      ],
      calories: 80,
      expected: {
        error: null,
        ingredients: [
          adHocIngredient(PEAR, '100', 100),
        ],
      },
    });
  });

  test('Two ad-hoc ingredients with calories', () => {
    runTest({
      ingredients: [
        adHocIngredient(PEAR, '100'),
        adHocIngredient(COCONUT_MILK, '50'),
      ],
      calories: 80,
      expected: {
        error: null,
        ingredients: [
          adHocIngredient(PEAR, '100', 100),
          adHocIngredient(COCONUT_MILK, '50', 50),
        ],
      },
    });
  });

  test('One full, one ad-hoc ingredient with calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '150'),
        adHocIngredient(PEAR, '180'),
      ],
      calories: 80,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '150', 150),
          adHocIngredient(PEAR, '180', 180),
        ],
      },
    });
  });

  test('One full, one ad-hoc ingredient with enough calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '50'),
        adHocIngredient(COCONUT_MILK, ''),
      ],
      calories: 290,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '50', 50),
          adHocIngredient(COCONUT_MILK, '', 100),
        ],
      },
    });
  });

  test('One full, one ad-hoc ingredient without enough calories', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '50'),
        adHocIngredient(COCONUT_MILK, ''),
      ],
      calories: 40,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(APPLE, '50', 50),
          adHocIngredient(COCONUT_MILK, '', 0),
        ],
      },
    });
  });    

  test('Two ingredients without amount and with enough calories', () => {
    runTest({
      ingredients: [
        adHocIngredient(PEAR, ''),
        adHocIngredient(COCONUT_MILK, ''),
      ],
      calories: 480,
      expected: {
        error: null,
        ingredients: [
          adHocIngredient(PEAR, '', 300),
          adHocIngredient(COCONUT_MILK, '', 100),
        ],
      },
    });
  });

  test('Ad-hoc ingredient without amount and without calories', () => {
    runTest({
      ingredients: [
        adHocIngredient(PEAR, ''),
      ],
      calories: undefined,
      expected: {
        error: NO_CALORIES_NO_AMOUNTS,
        ingredients: [
          adHocIngredient(PEAR, '', INVALID_AMOUNT),
        ],
      },
    });
  });

  test('An ingredient without amount and without calories', () => {
    runTest({
      ingredients: [
        fullIngredient(ROLLED_OATS, '70'),
        adHocIngredient(PEAR, '80'),
        adHocIngredient(COCONUT_MILK, ''),
      ],
      calories: undefined,
      expected: {
        error: NO_CALORIES_NO_AMOUNTS,
        ingredients: [
          fullIngredient(ROLLED_OATS, '70', 70),
          adHocIngredient(PEAR, '80', 80),
          adHocIngredient(COCONUT_MILK, '', INVALID_AMOUNT),
        ],
      },
    });
  }); 
  
  test('An empty ingredient with calories', () => {
    runTest({
      ingredients: [
        fullIngredient(ROLLED_OATS, '110'),
        adHocIngredient(PEAR, '60'),
        {}
      ],
      calories: 240,
      expected: {
        error: null,
        ingredients: [
          fullIngredient(ROLLED_OATS, '110', 110),
          adHocIngredient(PEAR, '60', 60),
          {},
        ],
      },
    });
  });
});

describe('MealCalculator.summarize', () => {
  let i18nService: jest.Mocked<I18nService>;
  let mealCalculator: MealCalculator;

  beforeEach(() => {
    i18nService = {
      translate: jest.fn(),
    } as any;
    mealCalculator = new MealCalculator(i18nService);
  });

  const runTest = (
    input: {
      ingredients: MealPlannerIngredient[],
      expected: MealSummaryResult,
    },
  ) => {
    const result = mealCalculator.summarize(input.ingredients);
    expect(result).toEqual(input.expected);
  };

  test('No ingredients', () => {
    runTest({
      ingredients: [],
      expected: {
        total: {
          calories: 0,
          carbs: 0,
          sugars: 0,
          fiber: 0,
          protein: 0,
          totalFat: 0,
          saturatedFat: 0,
          monounsaturatedFat: 0,
          polyunsaturatedFat: 0,
          grams: 0,
        },
        hasFullIngredients: false,
        hasAdHocIngredients: false,
      },
    })
  });

  test('One full ingredient', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '200', 200),
      ],
      expected: {
        total: {
          calories: 200,
          carbs: 30,
          sugars: 20,
          fiber: 4,
          protein: 8,
          totalFat: 12,
          saturatedFat: 8,
          monounsaturatedFat: 6,
          polyunsaturatedFat: 2,
          grams: 200,
        },
        hasFullIngredients: true,
        hasAdHocIngredients: false,
      },
    })
  });

  test('Two full ingredients', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '100', 100),
        fullIngredient(ROLLED_OATS, '50', 50),
      ],
      expected: {
        total: {
          calories: 100 + 100,
          carbs: 15 + 6,
          sugars: 10 + 4,
          fiber: 2 + 5,
          protein: 4 + 8,
          totalFat: 6 + 4,
          saturatedFat: 4 + 3,
          monounsaturatedFat: 3 + 2,
          polyunsaturatedFat: 1 + 1,
          grams: 150,
        },
        hasFullIngredients: true,
        hasAdHocIngredients: false,
      },
    })
  });
  
  test('One ad-hoc ingredient', () => {
    runTest({
      ingredients: [
        adHocIngredient(PEAR, '80', 80)
      ],
      expected: {
        total: {
          calories: 64,
          carbs: 0,
          sugars: 0,
          fiber: 0,
          protein: 0,
          totalFat: 0,
          saturatedFat: 0,
          monounsaturatedFat: 0,
          polyunsaturatedFat: 0,
          grams: 80,
        },
        hasFullIngredients: false,
        hasAdHocIngredients: true,
      },
    })
  });

  test('Two ad-hoc ingredients', () => {
    runTest({
      ingredients: [
        adHocIngredient(PEAR, '80', 80),
        adHocIngredient(COCONUT_MILK, '25', 25),
      ],
      expected: {
        total: {
          calories: 64 + 60,
          carbs: 0,
          sugars: 0,
          fiber: 0,
          protein: 0,
          totalFat: 0,
          saturatedFat: 0,
          monounsaturatedFat: 0,
          polyunsaturatedFat: 0,
          grams: 105,
        },
        hasFullIngredients: false,
        hasAdHocIngredients: true,
      },
    })
  });

  test('One full, one ad-hoc ingredient', () => {
    runTest({
      ingredients: [
        fullIngredient(APPLE, '75', 75),
        adHocIngredient(COCONUT_MILK, '25', 25),
      ],
      expected: {
        total: {
          calories: 75 + 60,
          carbs: 11.25,
          sugars: 7.5,
          fiber: 1.5,
          protein: 3,
          totalFat: 4.5,
          saturatedFat: 3,
          monounsaturatedFat: 2.25,
          polyunsaturatedFat: 0.75,
          grams: 100,
        },
        hasFullIngredients: true,
        hasAdHocIngredients: true,
      },
    })
  });

  test('One ad-hoc ingredients with macros', () => {
    runTest({
      ingredients: [
        adHocIngredient(PROTEIN_BAR, '80', 80),
      ],
      expected: {
        total: {
          calories: 160,
          carbs: 8,
          sugars: 0,
          fiber: 4,
          protein: 16,
          totalFat: 4,
          saturatedFat: 0,
          monounsaturatedFat: 0,
          polyunsaturatedFat: 0,          
          grams: 80,
        },
        hasFullIngredients: false,
        hasAdHocIngredients: true,
      },
    })
  });

  test('Two ad-hoc ingredients with macros', () => {
    runTest({
      ingredients: [
        adHocIngredient(PROTEIN_BAR, '80', 80),
        adHocIngredient(PEANUT_BUTTER, '100', 100),
      ],
      expected: {
        total: {
          calories: 160 + 600,
          carbs: 8 + 30,
          sugars: 0,
          fiber: 4 + 6,
          protein: 16 + 20,
          totalFat: 4 + 40,
          saturatedFat: 0,
          monounsaturatedFat: 0,
          polyunsaturatedFat: 0,          
          grams: 80 + 100,
        },
        hasFullIngredients: false,
        hasAdHocIngredients: true,
      },
    })
  }); 

  test('One full, one ad-hoc ingredients with macros', () => {
    runTest({
      ingredients: [
        adHocIngredient(PROTEIN_BAR, '80', 80),
        fullIngredient(APPLE, '100', 100),
      ],
      expected: {
        total: {
          calories: 160 + 100,
          carbs: 8 + 15,
          sugars: 0 + 10,
          fiber: 4 + 2,
          protein: 16 + 4,
          totalFat: 4 + 6,
          saturatedFat: 0 + 4,
          monounsaturatedFat: 0 + 3,
          polyunsaturatedFat: 0 + 1,          
          grams: 80 + 100,
        },
        hasFullIngredients: true,
        hasAdHocIngredients: true,
      },
    })
  });
});

describe('MealCalculator.collapseToOneIngredient', () => {
  let i18nService: jest.Mocked<I18nService>;
  let mealCalculator: MealCalculator;

  beforeEach(() => {
    i18nService = {
      translate: jest.fn(),
    } as any;
    i18nService.translate.mockReturnValue('error');
    mealCalculator = new MealCalculator(i18nService);
  });

  const runTest = (
    input: {
      calories: number | undefined,
      ingredients: MealPlannerIngredient[],
      expected: CollapseToOneIngredientResult,
    },
  ) => {
    const result = mealCalculator.collapseToOneIngredient(
      input.calories,
      input.ingredients,
      'Collapsed ingredient',
    );
    expect(result).toEqual(input.expected);
  };

  test('returns collapsed false when calculateAmounts returns error', () => {
    const ingredients = [
      adHocIngredient(PEAR, ''),
    ];
    runTest({
      calories: undefined,
      ingredients,
      expected: {
        ingredients,
        collapsed: false,
      },
    });
  });

  test('returns collapsed false when total amount is zero', () => {
    const ingredients = [
      adHocIngredient(PEAR, '0'),
    ];
    runTest({
      calories: 100,
      ingredients,
      expected: {
        ingredients,
        collapsed: false,
      },
    });
  });

  test('single full ingredient', () => {
    runTest({
      calories: 500,
      ingredients: [
        fullIngredient(APPLE, '100'),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 100,
            carbsPer100: 15,
            proteinPer100: 4,
            fatPer100: 6,
          },
          enteredAmount: '100',
          calculatedAmount: 100,
        }],
        collapsed: true,
      },
    });
  });

  test('two full ingredients with equal amounts', () => {
    runTest({
      calories: 500,
      ingredients: [
        fullIngredient(APPLE, '100'),
        fullIngredient(ROLLED_OATS, '100'),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 150,
            carbsPer100: 13,
            proteinPer100: 10,
            fatPer100: 7,
          },
          enteredAmount: '200',
          calculatedAmount: 200,
        }],
        collapsed: true,
      },
    });
  });

  test('single ad-hoc ingredient with macros', () => {
    runTest({
      calories: 500,
      ingredients: [
        adHocIngredient(PROTEIN_BAR, '80'),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 200,
            carbsPer100: 10,
            proteinPer100: 20,
            fatPer100: 5,
          },
          enteredAmount: '80',
          calculatedAmount: 80,
        }],
        collapsed: true,
      },
    });
  });

  test('two ad-hoc ingredients with equal amounts', () => {
    runTest({
      calories: 500,
      ingredients: [
        adHocIngredient(PROTEIN_BAR, '50'),
        adHocIngredient(PEANUT_BUTTER, '50'),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 400,
            carbsPer100: 20,
            proteinPer100: 20,
            fatPer100: 22,
          },
          enteredAmount: '100',
          calculatedAmount: 100,
        }],
        collapsed: true,
      },
    });
  });

  test('ad-hoc ingredient without macros defaults to zero', () => {
    runTest({
      calories: 500,
      ingredients: [
        adHocIngredient(PEAR, '100'),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 80,
            carbsPer100: 0,
            proteinPer100: 0,
            fatPer100: 0,
          },
          enteredAmount: '100',
          calculatedAmount: 100,
        }],
        collapsed: true,
      },
    });
  });

  test('mixed full and ad-hoc ingredients', () => {
    runTest({
      calories: 500,
      ingredients: [
        fullIngredient(APPLE, '100'),
        adHocIngredient(PROTEIN_BAR, '100'),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 150,
            carbsPer100: 12,
            proteinPer100: 12,
            fatPer100: 5,
          },
          enteredAmount: '200',
          calculatedAmount: 200,
        }],
        collapsed: true,
      },
    });
  });

  test('ingredients without amount get calculated from calories', () => {
    // APPLE 100g = 100 cal. Remaining = 200 cal.
    // ROLLED_OATS caloriesPer100 = 200, so amount = 100g.
    // Total: 200g, same per100 as equal-amounts test.
    runTest({
      calories: 300,
      ingredients: [
        fullIngredient(APPLE, '100'),
        fullIngredient(ROLLED_OATS, ''),
      ],
      expected: {
        ingredients: [{
          adHocIngredient: {
            name: 'Collapsed ingredient',
            caloriesPer100: 150,
            carbsPer100: 13,
            proteinPer100: 10,
            fatPer100: 7,
          },
          enteredAmount: '200',
          calculatedAmount: 200,
        }],
        collapsed: true,
      },
    });
  });
});