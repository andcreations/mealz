import * as React from 'react';
import classNames from 'classnames';
import { truncateNumber } from '@mealz/backend-shared';

import { useTranslations } from '../../i18n';
import {
  MacrosSummaryBoxTranslations,
} from './MacrosSummaryBox.translations';

export enum MacrosSummaryBoxType {
  Calories = 'calories',
  Carbs = 'carbs',
  Protein = 'protein',
  Fat = 'fat',
  Fiber = 'fiber',
  Other = 'other',
}

export interface MacrosSummaryBoxProps {
  type: MacrosSummaryBoxType;
  amount: number;
  goalFrom?: number;
  goalTo?: number;
  unit: string;
  details?: string;
}

export function MacrosSummaryBox(props: MacrosSummaryBoxProps) {
  const { type, unit, details } = props;
  const translate = useTranslations(MacrosSummaryBoxTranslations);

  const amount = truncateNumber(props.amount);
  const goalFrom = truncateNumber(props.goalFrom);
  const goalTo = truncateNumber(props.goalTo);

  let goalError = false;
  if (goalFrom && goalTo && amount > 0) {
    goalError = amount < goalFrom || amount > goalTo;
  }
  if (amount === 0) {
    goalError = true;
  }

  const goalStr = () => {
    if (goalFrom === goalTo) {
      return goalFrom.toString();
    }
    return `${goalFrom.toString()}-${goalTo.toString()}`;
  }

  const isType = (expectedType: MacrosSummaryBoxType) => {
    return type === expectedType;
  }
  const nameClassNames = classNames(
    'mealz-macros-summary-box-name',
    {
      'mealz-color-calories': isType(MacrosSummaryBoxType.Calories),
      'mealz-color-carbs': isType(MacrosSummaryBoxType.Carbs),
      'mealz-color-protein': isType(MacrosSummaryBoxType.Protein),
      'mealz-color-fat': isType(MacrosSummaryBoxType.Fat),
      'mealz-color-fiber': isType(MacrosSummaryBoxType.Fiber),
      'mealz-color-other': isType(MacrosSummaryBoxType.Other),
    },
  );
  const separatorClassNames = classNames(
    'mealz-macros-summary-separator',
    {
      'mealz-macros-summary-separator-calories':
        isType(MacrosSummaryBoxType.Calories),
      'mealz-macros-summary-separator-carbs':
        isType(MacrosSummaryBoxType.Carbs),
      'mealz-macros-summary-separator-protein':
        isType(MacrosSummaryBoxType.Protein),
      'mealz-macros-summary-separator-fat':
        isType(MacrosSummaryBoxType.Fat),
      'mealz-macros-summary-separator-fiber':
        isType(MacrosSummaryBoxType.Fiber),
    },
  );

  const hasGoal = !!goalFrom && !!goalTo;
  const hasDetails = !!details;
  const goalLabelClassName = classNames(
    'mealz-macros-summary-box-goal-label',
    { 'mealz-macros-summary-box-goal-label-error': goalError }
  );
  
  return (
    <div className='mealz-macros-summary-box'>
      <div className={nameClassNames}>
        { translate(type) }
      </div>
      <div className={separatorClassNames}></div>
      <div className='mealz-macros-summary-box-amount-container'>
        <span className='mealz-macros-summary-box-amount'>
          { truncateNumber(amount).toString() }
        </span>
        <span className='mealz-macros-summary-box-unit'>
          {unit}
        </span>
      </div>
      { hasGoal &&
        <>
          <div className={goalLabelClassName}>
            { translate('goal') }
          </div>
          <div className='mealz-macros-summary-box-goal-container'>
            <span className='mealz-macros-summary-box-goal'>
              { goalStr() }
            </span>
            <span className='mealz-macros-summary-box-unit'>
              { unit }
            </span>
          </div>
        </>
      }
      { hasDetails &&
        <div className='mealz-macros-summary-box-details'>
          { details }
        </div>
      }
    </div>
  );
}