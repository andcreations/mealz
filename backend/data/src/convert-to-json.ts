import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import * as YAML from 'yaml';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';

import { Log } from './log';
import { 
  YamlFacts,
  YamlIngredient,
  YamlIngredients,
  YamlName,
  YamlProduct,
} from './ingredients';
import { IngredientDetailsV1 } from './ingredients/v1';
import {
  GWFactId,
  GWFactPer100,
  GWFactUnit,
  GWIngredient,
  GWIngredientType,
  GWUnitPer100,
} from './gateway-ingredients';

type GWIngredientWithoutId = Omit<GWIngredient, 'id'>;

function validateIngredients(
  rawIngredients: any,
  filePath: string,
): YamlIngredients {
  const instance = plainToInstance(YamlIngredients, rawIngredients);
  const errors = validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    throw new Error(
      `Invalid file ${filePath}: ${JSON.stringify(errors)}`,
    );
  }

  return instance;
}

function populateMissingFields(
  ingredientsFile: YamlIngredients
): YamlIngredients {
  const commonTags = ingredientsFile.tags;
  const ingredients = ingredientsFile.ingredients.map(ingredient => {
    return {
      ...ingredient,
      facts: {
        ...ingredient.facts,
        fat: {
          ...ingredient.facts.fat,
          monounsaturated: ingredient.facts.fat.monounsaturated ?? 0,
          polyunsaturated: ingredient.facts.fat.polyunsaturated ?? 0,
        },
      },
      ...(commonTags ? { tags: commonTags } : {}),
    };
  });
  return {
    ...ingredientsFile,
    ingredients,
  };
}

function mergeIngredients(files: YamlIngredients[]): YamlIngredients {
  const equals = (a: YamlIngredient, b: YamlIngredient) => {
    return a.name.en === b.name.en || a.name.pl === b.name.pl;
  };

  const mergedIngredients: YamlIngredient[] = [];
  for (const file of files) {
    for (const ingredient of file.ingredients) {
      const existing = mergedIngredients.find(itr => equals(itr, ingredient));
      if (existing) {
        throw new Error(`Duplicate ingredient ${ingredient.name.en}`);
      }
      mergedIngredients.push(ingredient);
    }
  }
  return {
    ingredients: mergedIngredients,
  };
}

function readIngredients(dir: string): YamlIngredients {
  let allIngredients: YamlIngredients = {
    ingredients: [],
  };

  const ymlFiles = fs.readdirSync(dir).filter((file) => {
    return file.endsWith('.yml') && !file.startsWith('.');
  });
  ymlFiles.forEach(ymlFile => {
    const filePath = path.join(dir, ymlFile);
    Log.info(`Reading ${filePath}`);
    const content = fs.readFileSync(filePath, 'utf8');
    const raw = YAML.parse(content);
    const validatedIngredients = validateIngredients(raw, filePath);
    const ingredients = populateMissingFields(validatedIngredients);
    allIngredients = mergeIngredients([allIngredients, ingredients]);
  });

  return allIngredients;
}

function convertToJson(
  ingredientsFile: YamlIngredients,
): GWIngredientWithoutId[] {
  const convertName = (name: YamlName): IngredientDetailsV1['name'] => {
    return {
      en: name.en,
      pl: name.pl,
    };
  };

  const convertType = (type: string): GWIngredientType => {
    if (type === 'generic') {
      return GWIngredientType.Generic;
    }
    if (type === 'product') {
      return GWIngredientType.Product;
    }
    throw new Error(`Invalid type ${type}`);
  };

  const convertUnit = (unit: string): GWUnitPer100 => {
    if (unit === 'g') {
      return GWUnitPer100.Grams;
    }
    if (unit === 'ml') {
      return GWUnitPer100.Milliliters;
    }
    throw new Error(`Invalid per 100 unit ${unit}`);
  }

  const convertFacts = (
    facts: YamlFacts,
    factor100: number,
  ): GWFactPer100[] => {
    const round = (value: number) => parseFloat(value.toFixed(2))
    const per100 = (amount: number) => round(amount * factor100);
    return [
      {
        id: GWFactId.Calories,
        unit: GWFactUnit.Kcal,
        amount: per100(facts.calories),
      },
      {
        id: GWFactId.Carbs,
        unit: GWFactUnit.Grams,
        amount: per100(facts.carbs),
      },
      {
        id: GWFactId.Sugars,
        unit: GWFactUnit.Grams,
        amount: per100(facts.sugars),
      },
      ...(facts.fiber
        ? [
          {
            id: GWFactId.Fiber,
            unit: GWFactUnit.Grams,
            amount: per100(facts.fiber),
          }
        ]
        : []
      ),
      {
        id: GWFactId.Protein,
        unit: GWFactUnit.Grams,
        amount: per100(facts.protein),
      },
      {
        id: GWFactId.TotalFat,
        unit: GWFactUnit.Grams,
        amount: per100(facts.fat.total),
      },
      {
        id: GWFactId.SaturatedFat,
        unit: GWFactUnit.Grams,
        amount: per100(facts.fat.saturated),
      },
      {
        id: GWFactId.MonounsaturatedFat,
        unit: GWFactUnit.Grams,
        amount: per100(facts.fat.monounsaturated),
      },
      {
        id: GWFactId.PolyunsaturatedFat,
        unit: GWFactUnit.Grams,
        amount: per100(facts.fat.polyunsaturated),
      },
    ];
  };

  const convertProduct = (
    product: YamlProduct,
  ): IngredientDetailsV1['product'] => {
    return {
      brand: product.brand,
    }
  }

  const json: GWIngredientWithoutId[] = [];
  for (const ingredient of ingredientsFile.ingredients) {
    const factor100 = 100 / ingredient.weight;

    json.push({
      name: convertName(ingredient.name),
      type: convertType(ingredient.type),
      unitPer100: convertUnit(ingredient.unit),
      factsPer100: convertFacts(ingredient.facts, factor100),
      ...(ingredient.product
        ? { product: convertProduct(ingredient.product) }
        : {}
      ),
      isHidden: ingredient.hidden,
      ...(ingredient.tags ? { tags: ingredient.tags } : {}),
    });
  }

  json.sort((a, b) => a.name.en.localeCompare(b.name.en));
  return json;
}

function run() {
  const ingredients = readIngredients('ingredients');
  const json = convertToJson(ingredients);

  const dstDir = '../sqlite/ingredients';  
  if (!fs.existsSync(dstDir)) {
    fs.mkdirSync(dstDir);
  }
  const dstFile = path.join(dstDir, 'ingredients.json');
  Log.info(`Writing ${dstFile}`);
  fs.writeFileSync(dstFile, JSON.stringify(json, null, 2));
}

run();