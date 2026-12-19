import { Injectable } from '@nestjs/common';
import { decode, encode } from '@mealz/backend-db';
import { ifDefined } from '@mealz/backend-shared';
import {
  AdHocIngredient,
  MealIngredient,
  Meal,
  MealWithoutId,
} from '@mealz/backend-meals-common';

import { AdHocIngredientV1, MealDetailsV1, MealIngredientV1 } from '../types';

@Injectable()
export class MealDetailsV1Mapper {
  private toAdHocIngredientV1(
    adHocIngredient?: AdHocIngredient,
  ): AdHocIngredientV1 | undefined {
    if (!adHocIngredient) {
      return;
    }
    return {
      name: adHocIngredient.name,
      caloriesPer100: adHocIngredient.caloriesPer100,
      carbsPer100: adHocIngredient.carbsPer100,
      proteinPer100: adHocIngredient.proteinPer100,
      fatPer100: adHocIngredient.fatPer100,
      fiberPer100: adHocIngredient.fiberPer100,
    }
  }

  private toIngredientV1(ingredient: MealIngredient): MealIngredientV1 {
    return {
      ...ifDefined<MealIngredientV1>(
        'ingredientId',
        ingredient.ingredientId,
      ),
      ...ifDefined<MealIngredientV1>(
        'adHocIngredient',
        this.toAdHocIngredientV1(ingredient.adHocIngredient),
      ),
      ...ifDefined<MealIngredientV1>(
        'enteredAmount',
        ingredient.enteredAmount,
      ),
    }
  }

  public toBuffer(meal: Meal): Buffer {
    const details: MealDetailsV1 = {
      ...ifDefined<MealDetailsV1>('calories', meal.calories),
      ingredients: meal.ingredients.map((ingredient) => {
        return this.toIngredientV1(ingredient);
      }),
    };
    const encoded = encode(details);
    return Buffer.from(encoded);
  }

  private fromAdHocIngredientV1(
    adHocIngredientV1?: AdHocIngredientV1,
  ): AdHocIngredient | undefined {
    if (!adHocIngredientV1) {
      return;
    }
    return {
      name: adHocIngredientV1.name,
      caloriesPer100: adHocIngredientV1.caloriesPer100,
      carbsPer100: adHocIngredientV1.carbsPer100,
      proteinPer100: adHocIngredientV1.proteinPer100,
      fatPer100: adHocIngredientV1.fatPer100,
      fiberPer100: adHocIngredientV1.fiberPer100,
    }
  }

  private fromMealIngredientV1(
    ingredientV1: MealIngredientV1,
  ): MealIngredient {
    return {
      ...ifDefined<MealIngredient>(
        'ingredientId',
        ingredientV1.ingredientId,
      ),
      ...ifDefined<MealIngredient>(
        'adHocIngredient',
        this.fromAdHocIngredientV1(ingredientV1.adHocIngredient),
      ),
      ...ifDefined<MealIngredient>(
        'enteredAmount',
        ingredientV1.enteredAmount,
      ),
    }
  }

  public fromBuffer(buffer: Buffer): MealWithoutId {
    const details = decode(buffer) as MealDetailsV1;
    return {
      ...ifDefined<Meal>('calories', details.calories),
      ingredients: details.ingredients.map((ingredient) => {
        return this.fromMealIngredientV1(ingredient);
      }),
    }
  }
}