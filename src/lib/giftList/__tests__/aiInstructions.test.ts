import { itemLimits } from '@/lib/itemInput';
import { writeInstructions } from '../aiInstructions';
import { readListFile } from '../listFile';

it('shows an example that the app can import without any problems', () => {
  const result = readListFile(writeInstructions([]));
  if (!result.success) throw new Error(result.error);
  expect(result.skipped).toEqual([]);
  expect(result.gifts.length).toBeGreaterThan(1);
  expect(result.gifts.flatMap(({ notes }) => notes)).toEqual([]);
});

it('states the app’s own limits', () => {
  const text = writeInstructions([]);
  for (const limit of [itemLimits.name, itemLimits.description, itemLimits.comment]) {
    expect(text).toContain(`${limit} characters`);
  }
});

it('lists the gifts already there by name, one on each line', () => {
  const text = writeInstructions(['Stoneware mug', 'Say "hi"\nto me']);
  expect(text).toContain('\n- Stoneware mug\n- Say "hi" to me\n');
  expect(text).toContain('already on my list');
});

it('says nothing about gifts already there when there are none', () => {
  expect(writeInstructions([])).not.toContain('already on my list');
});
