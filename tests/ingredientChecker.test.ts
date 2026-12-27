import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyIngredient, isRecognizedIngredientKeyword, sanitizeJapaneseOcrText, splitIngredientList, translateJapaneseIngredient } from '../src/utils/ingredientChecker.ts';

test('classifies Japanese haram terms', () => {
  assert.equal(classifyIngredient('豚肉').status, 'haram');
  assert.equal(classifyIngredient('みりん').status, 'haram');
});

test('classifies Japanese uncertain and plant terms', () => {
  assert.equal(classifyIngredient('ゼラチン').status, 'shubhah');
  assert.equal(classifyIngredient('植物油').status, 'halal');
});

test('splits Japanese OCR ingredient text', () => {
  assert.deepEqual(
    splitIngredientList('原材料名：砂糖、植物油、ゼラチン、水'),
    ['砂糖', '植物油', 'ゼラチン', '水'],
  );
});

test('removes English text and ASCII characters from OCR output', () => {
  assert.equal(
    sanitizeJapaneseOcrText('原材料名：砂糖、植物油\nIngredients: sugar, oil\n豚肉'),
    '原材料名：砂糖、植物油\n豚肉',
  );
});

test('translates common Japanese ingredients locally', () => {
  assert.equal(translateJapaneseIngredient('砂糖'), 'sugar');
  assert.equal(translateJapaneseIngredient('ゼラチン'), 'gelatin');
  assert.equal(translateJapaneseIngredient('主あめ'), 'maltose syrup');
});

test('flags every supplied shubhah keyword locally', () => {
  const shubhahIngredients = [
    '乳化剤',
    'ショートニング',
    'マーガリン',
    '醤油',
    '味噌',
    '酢',
    '醸造酢',
    '発酵調味料',
    'アミノ酸',
    '生クリーム',
    'チーズ',
    'ブイヨン',
    '加工油脂',
    '混合油脂',
  ];

  for (const ingredient of shubhahIngredients) {
    assert.equal(classifyIngredient(ingredient).status, 'shubhah', ingredient);
  }
});

test('flags explicit pork and alcohol ingredients as haram', () => {
  for (const ingredient of ['豚肉', '豚脂', 'ラード', 'みりん', '日本酒']) {
    assert.equal(classifyIngredient(ingredient).status, 'haram', ingredient);
  }
});

test('distinguishes recognized keywords from OCR gibberish', () => {
  assert.equal(isRecognizedIngredientKeyword('ゼラチン'), true);
  assert.equal(isRecognizedIngredientKeyword('砂糖'), true);
  assert.equal(isRecognizedIngredientKeyword('詳細口計表示'), false);
});
