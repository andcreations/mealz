import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import Form from 'react-bootstrap/Form';
import classNames from 'classnames';
import {
  calculateFact,
  AdHocIngredient,
  parseAdHocIngredient,
  toAdHocIngredientStr,
} from '@mealz/backend-ingredients-shared';
import { GWIngredient } from '@mealz/backend-ingredients-gateway-api';

import { INGREDIENT_LANGUAGE, AD_HOC_UNIT } from '../../../common';
import { 
  ifEnterKey,
  Key,
  mapKey,
  parsePositiveInteger,
  focusRef,
  stopBubble,
} from '../../../utils';
import { logErrorEvent } from '../../../event-log';
import { useTranslations } from '../../../i18n';
import { usePatchState, useService } from '../../../hooks';
import { MealPlannerIngredient } from '../../types';
import {
  getCaloriesPer100,
  getCarbsPer100,
  getProteinPer100,
  getFatPer100,
  IngredientsCrudService,
  IngredientsSearch,
} from '../../../ingredients';
import { IngredientsDropdown } from './IngredientsDropdown';
import { IngredientPickerTranslations } from './IngredientPicker.translations';
import { MaterialIcon } from '../../../components';
import { eventType } from '../../event-log';

enum Focus { Amount, Name };

const SEARCH_LIMIT = 24;
const DEFAULT_AMOUNT = '100';
const DEFAULT_AMOUNT_UNIT = 'g';
const AMOUNT_PATTERN = '^([0-9]+)$';

const UNIT_CAROUSEL = ['kcal', 'g'];
const UNIT_MAPPING: Record<string, string> = { k: 'kcal', g: 'g' };

export interface IngredientPickerProps {
  ingredient?: MealPlannerIngredient;
  onPickIngredient: (
    ingredient: GWIngredient,
    amount: string,
  ) => void;
  onPickAdHocIngredient: (
    ingredient: AdHocIngredient,
    amount: string,
  ) => void;
  onDeleteIngredient: () => void;
  onCancel: () => void;
}

interface IngredientPickerState {
  // Identifier of the selected full ingredient
  ingredientId?: string;

  // Indicates if an ingredient has been selected by pressing enter,
  // selecting from the dropdown or passed in the properties
  ingredientSelected: boolean;

  // Entered ingredient name.
  name: string;

  // Entered amount.
  amount: string;
  amountError?: string;

  // Unit of the amount.
  amountUnit: string;

  // Element which currently has focus
  focus: Focus;

  // Dropdown properties
  dropdownVisible: boolean;
  dropdownIndex: number;
  dropdownIngredients: GWIngredient[];
}

export function IngredientPicker(props: IngredientPickerProps) {
  // format calories and macros
  const formatAmount = (amount: number) => {
    const reminder = amount % 1;
    return reminder >= 0.1 ? amount.toFixed(1) : amount.toFixed(0);
  };

  const ingredientStateFromProps = (): Pick<IngredientPickerState,
    'ingredientId' | 'ingredientSelected' | 'name' | 'amount' | 'amountUnit'
  > => {
    const { ingredient } = props;
    const amount = ingredient?.enteredAmount ?? DEFAULT_AMOUNT;

    const adHocIngredient = ingredient?.adHocIngredient;
    if (adHocIngredient) {
      return {
        ingredientId: undefined,
        ingredientSelected: true,
        name: toAdHocIngredientStr(adHocIngredient, formatAmount),
        amount,
        amountUnit: AD_HOC_UNIT,
      };
    }
    const fullIngredient = ingredient?.fullIngredient;
    return {
      ingredientId: fullIngredient?.id,
      ingredientSelected: !!fullIngredient,
      name: fullIngredient?.name[INGREDIENT_LANGUAGE] ?? '',
      amount,
      amountUnit: fullIngredient?.unitPer100 ?? DEFAULT_AMOUNT_UNIT,
    }
  };

  const [state, setState] = useState<IngredientPickerState>({
    ...ingredientStateFromProps(),
    focus: Focus.Name,
    dropdownVisible: false,
    dropdownIndex: 0,
    dropdownIngredients: [],
  });
  const patchState = usePatchState(setState);
  const translate = useTranslations(IngredientPickerTranslations);
  const ingredientsCrudService = useService(IngredientsCrudService);
  const ingredientsSearch = useService(IngredientsSearch);

  // initialize state
  useEffect(
    () => {
      const ingredientState = ingredientStateFromProps();
      patchState({
        ...ingredientState,
        dropdownIngredients: search(ingredientState.name),
      });
    },
    [props.ingredient],
  );

  // set the focus
  useEffect(
    () => {
      switch (state.focus) {
        case Focus.Amount:
          focusRef(amount.ref, { select: true });
          break;
        case Focus.Name:
          focusRef(name.ref);
          break;
      }
    },
    [state.focus],
  );

  // select an ingredient
  const selectIngredientByIndex = (index: number) => {
    const ingredient = state.dropdownIngredients[index];
    if (!ingredient) {
      logErrorEvent(eventType('ingredient-not-found-when-selecting-by-index'));
      return;
    }

    patchState({
      ingredientSelected: true,
      amount: state.amount ?? DEFAULT_AMOUNT,
      focus: Focus.Amount,
      dropdownVisible: false,
      ingredientId: ingredient.id,
      name: ingredient.name[INGREDIENT_LANGUAGE],
    });
  };
  const selectIngredientByEnter = () => {
    const isAdHoc = !!parseAdHocIngredient(state.name);
    if (isAdHoc) {
      patchState({
        ingredientSelected: true,
        amount: DEFAULT_AMOUNT,
        focus: Focus.Amount,
      });
      return;
    }
    selectIngredientByIndex(state.dropdownIndex);
  }

  // ingredient
  const ingredient = {
    full: () : GWIngredient | undefined => {
      return state.ingredientId
        ? ingredientsCrudService.getByIdOrThrow(state.ingredientId)
        : undefined;
    },
    adHoc: (): AdHocIngredient | undefined => {
      return parseAdHocIngredient(state.name);
    },
    has: () : boolean => {
      return (
        ingredient.full() !== undefined ||
        ingredient.adHoc() !== undefined
      );
    },
    unitPer100: () : string => {
      return state.amountUnit;
    },
    caloriesPer100: () : number | undefined => {
      const adHocIngredient = ingredient.adHoc();
      if (adHocIngredient) {
        return adHocIngredient.caloriesPer100;
      }

      const fullIngredient = ingredient.full();
      if (fullIngredient) {
        return getCaloriesPer100(fullIngredient);
      }
    },
    carbsPer100: () : number | undefined => {
      const adHocIngredient = ingredient.adHoc();
      if (adHocIngredient) {
        return adHocIngredient.carbsPer100;
      }
      const fullIngredient = ingredient.full();
      if (fullIngredient) {
        return getCarbsPer100(fullIngredient);
      }
    },
    proteinPer100: () : number | undefined => {
      const adHocIngredient = ingredient.adHoc();
      if (adHocIngredient) {
        return adHocIngredient.proteinPer100;
      }
      const fullIngredient = ingredient.full();
      if (fullIngredient) {
        return getProteinPer100(fullIngredient);
      }
    },
    fatPer100: () : number | undefined => {
      const adHocIngredient = ingredient.adHoc();
      if (adHocIngredient) {
        return adHocIngredient.fatPer100;
      }
      const fullIngredient = ingredient.full();
      if (fullIngredient) {
        return getFatPer100(fullIngredient);
      }
    },
  };

  // search
  const search = (name: string): GWIngredient[] => {
    return ingredientsSearch.search(name, SEARCH_LIMIT);
  }

  // amount
  const amount = {
    ref: useRef(null),

    visible: () => {
      // We don't show the amount when a user is selecting an ingredient.
      return ingredient.has() && state.focus !== Focus.Name;
    },

    isEmpty: () => {
      return !state.amount.length;
    },

    value: (): number | undefined => {
      const amount = state.amount
        ? parsePositiveInteger(state.amount)
        : undefined;
      return isNaN(amount) ? undefined : amount;
    },

    valueInGrams: (): string | undefined => {
      const value = amount.value();
      if (value === undefined) {
        return undefined;
      }

      // calculate grams if the unit is kcal
      if (state.amountUnit === 'kcal') {
        const caloriesPer100 = ingredient.caloriesPer100();
        if (!caloriesPer100) {
          return undefined;
        }
        const grams = amount.value() / caloriesPer100 * 100;
        return grams.toFixed(0);
      }

      // return the value as it is if the unit is grams
      return value.toFixed(0);
    },

    isValid: () : boolean => {
      // Empty amount is fine. It means that the amount will be calculated.
      if (!state.amount.length) {
        return true;
      }
      const value = amount.value();
      return value !== undefined && value > 0;
    },

    onFocus: () => {
      patchState({
        focus: Focus.Amount,
        dropdownVisible: false,
      });
    },

    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const amountStr = event.target.value;

      // Empty amount is fine. It means that the amount will be calculated.
      if (amountStr.length === 0) {
        patchState({ 
          amount: '',
          amountError: undefined,
        });
        return;
      }

      // match the amount pattern
      const match = amountStr.match(AMOUNT_PATTERN);
      if (!match) {
        patchState({ amountError: translate('invalid-amount') });
        return;
      }

      // update the amount
      patchState({ 
        amount: match[1],
        amountError: undefined,
      });
    },

    onEnter: () => {
      if (!ingredient.has() || !amount.isValid()) {
        return;
      }
      if (ingredient.adHoc()) {
        props.onPickAdHocIngredient(
          ingredient.adHoc(),
          amount.valueInGrams() ?? '',
        );
      }
      else {
        props.onPickIngredient(
          ingredient.full(),
          amount.valueInGrams() ?? '',
        );
      }
    },

    changeUnit: () => {
      const currentIndex = UNIT_CAROUSEL.indexOf(state.amountUnit);
      const nextIndex = (currentIndex + 1) % UNIT_CAROUSEL.length;
      const nextUnit = UNIT_CAROUSEL[nextIndex];
      patchState({
        amountUnit: nextUnit,
      });
    },
  };

  // name
  const name = {
    ref: useRef(null),

    onFocus: () => {
      patchState({
        focus: Focus.Name,
        dropdownVisible: true,
      });
    },

    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const name = event.target.value;

      const adHocIngredient = parseAdHocIngredient(name);
      if (adHocIngredient) {
        patchState({
          ingredientId: undefined,
          name,
          dropdownVisible: false,
          dropdownIngredients: [],
        });
        return;
      }

      const dropdownIngredients = search(name);
      const dropdownIndex = 0;
      patchState({
        ingredientId: dropdownIngredients[dropdownIndex]?.id,
        name,
        dropdownVisible: true,
        dropdownIndex,
        dropdownIngredients,
      });
    },

    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      switch (mapKey(event)) {
        case Key.Enter:
          stopBubble(event);
          selectIngredientByEnter();
          return;
        case Key.ArrowDown:
          stopBubble(event);
          const length = state.dropdownIngredients.length;
          patchState({
            dropdownIndex: Math.min(state.dropdownIndex + 1, length - 1)
          });
          return;
        case Key.ArrowUp:
          stopBubble(event);
          patchState({
            dropdownIndex: Math.max(state.dropdownIndex - 1, 0),
          });
          return;
      }
    }
  };

  // details
  const details = {
    classNames: () => classNames(
      'mealz-ingredient-picker-ingredient-details-label',
      { 'mealz-error': !ingredient.has() || !amount.isValid() },
    ),

    adHocLabel: (): React.ReactNode | undefined => {
      const adHoc = ingredient.adHoc();
      if (!adHoc) {
        return undefined;
      }

      const calories = adHoc.caloriesPer100;
      const carbs = adHoc.carbsPer100;
      const protein = adHoc.proteinPer100;
      const fat = adHoc.fatPer100;
      const fiber = adHoc.fiberPer100;

      return (
        <div className='mealz-ingredient-picker-ad-hoc-details'>
          <div className='mealz-ingredient-picker-ad-hoc-details-label'>
            { translate('ad-hoc') }
          </div>
          <div className='mealz-color-calories'>
            { formatAmount(calories) } kcal
          </div>
          { carbs > 0 &&
            <>
              <div className='mealz-ingredient-picker-details-separator'>
                ·
              </div>
              <div className='mealz-color-carbs'>
                { formatAmount(carbs) } g
              </div>
            </>
          }
          { protein > 0 &&
            <>
            <div className='mealz-ingredient-picker-details-separator'>
              ·
            </div>
              <div className='mealz-color-protein'>
                { formatAmount(protein) } g
              </div>
            </>
          }
          { fat > 0 &&
            <>
              <div className='mealz-ingredient-picker-details-separator'>
                ·
              </div>
              <div className='mealz-color-fat'>
                { formatAmount(fat) } g
              </div>
            </>
          }
          { fiber > 0 &&
            <>
              <div className='mealz-ingredient-picker-details-separator'>
                ·
              </div>
              <div className='mealz-color-fiber'>
                { formatAmount(fiber) } g
              </div>
            </>
          }
        </div>
      );
    },
    
    label: (): string | React.ReactNode => {
      const isAdHoc = !!ingredient.adHoc();
      if (state.focus === Focus.Name) {
        // Always show ad-hoc ingredients to let the user know
        // if they properly entered an ad-hoc ingredient.
        if (isAdHoc) {
          return details.adHocLabel();
        }
        return '';
      }

      if (!ingredient.has()) {
        return translate('unknown-ingredient');
      }
      if (amount.isEmpty()) {
        return translate('blank-amount-to-calculate');
      }
      if (!amount.isValid()) {
        return translate('invalid-amount');
      }

      const calories = ingredient.caloriesPer100();
      if (!calories) {
        return '';
      }

      return isAdHoc
        ? details.adHocLabel()
        : translate(
            'full-ingredient-details',
            calories.toFixed(0),
          );
    },
  };

  // amount details
  const amountDetails = {
    visible: () => {
      return ingredient.has() && amount.value() !== undefined;
    },

    value: () => {
      // calculate calories if the unit is grams
      if (state.amountUnit === 'g') {
        const calculatedCalories = calculateFact(
          amount.value(),
          ingredient.caloriesPer100(),
        );
        return `${calculatedCalories.toFixed(0)}`;
      }

      // calculate grams if the unit is kcal
      const caloriesPer100 = ingredient.caloriesPer100();
      if (!caloriesPer100) {
        return '';
      }

      const grams = amount.value() * caloriesPer100 / 100;
      return grams.toFixed(0);
    },

    unit: () => {
      if (state.amountUnit === 'kcal') {
        return 'g';
      }
      return 'kcal';
    },
  };

  // dropdown
  const dropdown = {
    visible: () => {
      return (
        state.focus === Focus.Name &&
        state.name.length > 0 &&
        !ingredient.adHoc()
      );
    },
  };

  const onClear = () => {
    patchState({
      focus: Focus.Name,
      amount: DEFAULT_AMOUNT,
      name: '',
      ingredientId: undefined,
      dropdownVisible: false,
      dropdownIndex: 0,
      dropdownIngredients: [],
    });
  };

  return (
    <>
      <div className='mealz-ingredient-picker'>
        { amount.visible() &&
          <>
            <div className='mealz-ingredient-picker-amount'>
              <div className='mealz-ingredient-picker-amount-value'>
                <Form.Control
                  type='text'
                  inputMode='decimal'
                  pattern={AMOUNT_PATTERN}
                  placeholder='…'
                  ref={amount.ref}
                  value={state.amount ?? ''}
                  onFocus={amount.onFocus}
                  onChange={amount.onChange}
                  onKeyDown={ifEnterKey(amount.onEnter)}
                  enterKeyHint='done'
                />
              </div>
              <div className='mealz-ingredient-picker-amount-unit'>
                { ingredient.unitPer100() }
              </div>
            </div>

            { amountDetails.visible() &&
              <div className='mealz-ingredient-picker-amount-details'>
                <div className='mealz-ingredient-picker-amount-calories'>
                  { amountDetails.value() }
                </div>
                <div className='mealz-ingredient-picker-amount-calories-unit'>
                  { amountDetails.unit() }
                </div>
              </div>
            }
          </>
        }

        <div className='mealz-ingredient-picker-name'>
          <Form.Control
            type='text'
            placeholder={translate('type-to-pick-ingredient')}
            ref={name.ref}
            value={state.name}
            onFocus={name.onFocus}
            onChange={name.onChange}
            onKeyDown={name.onKeyDown}
          />
          <div className='mealz-ingredient-picker-name-clear-icon'>
            <MaterialIcon
              
              icon='close'
              onClick={onClear}
            />
          </div>
        </div>

        <div className='mealz-ingredient-picker-ingredient-details'>
          <div className={details.classNames()}>
            { details.label() }
          </div>
          { dropdown.visible() &&
            <IngredientsDropdown
              ingredients={state.dropdownIngredients}
              selectedIndex={state.dropdownIndex}
              onSelect={selectIngredientByIndex}
            />
          }
        </div>

        <div className='mealz-ingredient-separator'/>

        <div className='mealz-ingredient-picker-icons-left'>
        </div>

        <div className='mealz-ingredient-picker-icons-right'>
          <MaterialIcon
            className='mealz-ingredient-picker-icon'
            icon='swap_horiz'
            onClick={amount.changeUnit}
          />
          <div className='mealz-ingredient-picker-details-wide-separator'>
            ·
          </div>
          <MaterialIcon
            className='mealz-ingredient-picker-icon'
            icon='delete'
            onClick={props.onDeleteIngredient}
          />
          <div className='mealz-ingredient-picker-details-wide-separator'>
            ·
          </div>
          <div
            className='mealz-ingredient-picker-accept'
            onClick={amount.onEnter}
          >
            { translate('accept') }
            <div
              className='mealz-ingredient-picker-accept-click-area'
              onClick={amount.onEnter}
            />
          </div>
        </div>
      </div>
      <div
        className='mealz-ingredient-picker-overlay'
        onClick={props.onCancel}
      />
    </>
  );
}