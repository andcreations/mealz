import { Service } from '@andcreations/common';
import { GWIngredient } from '@mealz/backend-ingredients-gateway-api';

@Service()
export class IngredientsService {
  public groupIngredientsByTag(
    ingredients: GWIngredient[]
  ): Record<string, GWIngredient[]> {
    const groups: Record<string, GWIngredient[]> = {};
    ingredients.forEach(ingredient => {
      ingredient.tags?.forEach(tag => {
        groups[tag] = groups[tag] || [];
        groups[tag].push(ingredient);
      });
    });
    return groups;
  }
}